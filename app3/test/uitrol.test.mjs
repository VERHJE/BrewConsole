import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Audit 15 nov 2026, P2-01: bij een zip-upload leest Netlify netlify.toml niet. Omleidingen en headers moeten daarom in
// de publicatiemap staan, en op /app3/ (het adres tot 6 nov) moet een opruim-worker staan voor oude installaties.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('publicatie: _redirects, _headers en een opruim-worker op /app3/, buiten de voorraad van de worker', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'uitrol-'));
  try {
    execFileSync('node', [path.join(ROOT, 'scripts/build-app3.mjs'), out, '--root'], { stdio: 'pipe' });
    const redirects = fs.readFileSync(path.join(out, '_redirects'), 'utf8');
    assert.match(redirects, /^\/app3\/\*\s+\/:splat\s+301$/m, '/app3/… gaat naar /…');
    assert.match(redirects, /^\/app3\s+\/\s+301$/m, '/app3 zonder schuine streep ook');
    assert.ok(!/\s!\s*$|301!/m.test(redirects), 'geen geforceerde omleiding: het bestand /app3/sw.js moet winnen');

    const headers = fs.readFileSync(path.join(out, '_headers'), 'utf8');
    for (const p of ['/', '/index.html', '/sw.js', '/oud/sw.js', '/app3/sw.js']) {
      assert.match(headers, new RegExp(`^${p.replace(/[/.]/g, '\\$&')}\\n  Cache-Control: no-cache$`, 'm'), `no-cache voor ${p}`);
    }

    // De opruim-worker op /app3/ is dezelfde als op /oud/ en doet zijn werk.
    const cleanup = fs.readFileSync(path.join(out, 'app3/sw.js'), 'utf8');
    assert.equal(cleanup, fs.readFileSync(path.join(out, 'oud/sw.js'), 'utf8'));
    const log = [];
    const listeners = {};
    vm.runInNewContext(cleanup, {
      self: {
        addEventListener: (n, f) => { listeners[n] = f; }, skipWaiting: () => log.push('skip'),
        registration: { unregister: async () => { log.push('unregister'); } },
        clients: { matchAll: async () => [{ url: 'x', navigate: () => log.push('navigate') }] }
      },
      caches: { keys: async () => ['oud-app3'], delete: async k => { log.push('del:' + k); } }
    });
    listeners.install();
    let done;
    listeners.activate({ waitUntil: p => { done = p; } });
    await done;
    assert.deepEqual(log, ['skip', 'del:oud-app3', 'unregister', 'navigate']);

    // Niets hiervan in de voorraad van de echte worker: Netlify serveert _redirects en _headers niet (404 zou de installatie breken).
    const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
    for (const f of ['_redirects', '_headers', 'app3/sw.js']) assert.ok(!sw.includes(`"${f}"`), `${f} niet in de voorraad`);
    // De app zelf staat niet meer onder /app3/.
    assert.deepEqual(fs.readdirSync(path.join(out, 'app3')), ['sw.js']);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('netlify.toml herhaalt de omleidingen en headers niet (één bron: de build)', () => {
  const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8').replace(/^#.*$/gm, '');
  assert.ok(!/\[\[redirects\]\]|\[\[headers\]\]/.test(toml));
  assert.match(toml, /publish = "dist"/);
});

// Review 28 nov 2026, O4: de zip heet naar zijn versie en bevat de publicatie (in een lege map gebouwd).
test('npm run zip: brewconsole-<versie>.zip met index.html, sw.js, _headers en _redirects; de naam is de versie uit sw.js', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-test-'));
  try {
    const log = execFileSync(process.execPath, [path.join(ROOT, 'scripts/maak-zip.mjs'), out], { encoding: 'utf8' });
    const zips = fs.readdirSync(out).filter(f => /^brewconsole-[0-9a-f]{7}\.zip$/.test(f));
    assert.equal(zips.length, 1, log);
    const list = execFileSync('unzip', ['-Z1', path.join(out, zips[0])], { encoding: 'utf8' }).split('\n');
    for (const f of ['index.html', 'sw.js', '_headers', '_redirects', 'app.js', 'app.css', 'manifest.webmanifest']) assert.ok(list.includes(f), f);
    const sw = execFileSync('unzip', ['-p', path.join(out, zips[0]), 'sw.js'], { encoding: 'utf8' });
    assert.equal(zips[0], `brewconsole-${/const VERSION = '([0-9a-f]{12})'/.exec(sw)[1].slice(0, 7)}.zip`);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

// Review 28 nov 2026, O6: de WebKit-job draait in de Playwright-container; de versie moet die van het geïnstalleerde playwright zijn.
test('CI: de Playwright-container van de WebKit-job heeft dezelfde versie als playwright in node_modules; acties op v5', () => {
  const ci = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const tag = /mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-/.exec(ci)?.[1];
  const installed = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/playwright/package.json'), 'utf8')).version;
  assert.equal(tag, installed, 'bij een nieuwe playwright ook de container in ci.yml bijwerken');
  assert.doesNotMatch(ci, /actions\/(checkout|setup-node)@v4/);
});

// 29 nov 2026: de live site was gebouwd in een map met oude bestanden (13 foto's van de vorige app en netlify.toml). Die kwamen
// in de voorraad van de worker; netlify.toml geeft op Netlify een 404, dus de installatie mislukte en toestellen bleven oud.
const swVersion = dir => /const VERSION = '([0-9a-f]{12})'/.exec(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'))[1];
const swPrecache = dir => JSON.parse(/const PRECACHE = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'))[1]);
const runBuild = dir => execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-app3.mjs'), dir, '--root'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

test('build in een map met oude bestanden: die gaan niet in de worker, de versie blijft gelijk, en de build waarschuwt', () => {
  const clean = fs.mkdtempSync(path.join(os.tmpdir(), 'schoon-'));
  const dirty = fs.mkdtempSync(path.join(os.tmpdir(), 'vervuild-'));
  try {
    runBuild(clean);
    fs.mkdirSync(path.join(dirty, 'photos'));
    fs.writeFileSync(path.join(dirty, 'photos/home-hero.webp'), 'oud');
    fs.writeFileSync(path.join(dirty, 'netlify.toml'), '[build]');
    fs.writeFileSync(path.join(dirty, 'chunk-OUD12345.js'), 'oud');
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build-app3.mjs'), dirty, '--root'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /Let op: 3 bestanden .* komen niet uit deze build \(chunk-OUD12345\.js, netlify\.toml, photos\/home-hero\.webp\)/);
    assert.deepEqual(swPrecache(dirty), swPrecache(clean));
    assert.ok(!swPrecache(dirty).some(f => /photos|netlify|OUD/.test(f)));
    assert.equal(swVersion(dirty), swVersion(clean), 'dezelfde code geeft dezelfde versie, wat er ook in de map staat');
    for (const f of swPrecache(clean)) assert.ok(fs.existsSync(path.join(clean, f)), `${f} staat in de map`);
  } finally { fs.rmSync(clean, { recursive: true, force: true }); fs.rmSync(dirty, { recursive: true, force: true }); }
});

test('live:check: "gelijk" alleen als de versie klopt én elk bestand van de worker op de site staat', async () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  const http = await import('node:http');
  const server = http.createServer((req, res) => {
    const file = path.join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(site) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200).end(req.method === 'HEAD' ? undefined : fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const check = () => new Promise(resolve => {
    import('node:child_process').then(({ execFile }) => execFile(process.execPath, [path.join(ROOT, 'scripts/live-check.mjs'), url], { encoding: 'utf8' },
      (err, stdout) => resolve({ code: err ? err.code : 0, out: stdout })));
  });
  try {
    runBuild(site);
    const ok = await check();
    assert.equal(ok.code, 0, ok.out);
    assert.match(ok.out, /alle \d+ bestanden bereikbaar[\s\S]*gelijk/);
    // Zelfde versie, maar de worker noemt een bestand dat er niet is (zoals netlify.toml op 29 nov).
    const sw = path.join(site, 'sw.js');
    fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const PRECACHE = \[/, 'const PRECACHE = ["netlify.toml",'));
    const broken = await check();
    assert.equal(broken.code, 1, broken.out);
    assert.match(broken.out, /1 van de \d+ bestanden niet bereikbaar: netlify\.toml \(404\)\. De installatie mislukt/);
  } finally {
    await new Promise(r => server.close(r));
    fs.rmSync(site, { recursive: true, force: true });
  }
});
