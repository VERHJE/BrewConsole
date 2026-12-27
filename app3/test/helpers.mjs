// Gedeeld door de schermtests: bouwt app3 naar een tijdelijke map, serveert hem en start Chromium (of WebKit, zie BROWSER).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { chromium, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIXED = '/opt/pw-browsers/chromium';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };

/**
 * Browser voor de schermtests: Chromium, of WebKit (de engine van Safari) met BC_BROWSER=webkit. In CI draait een kleine set
 * ook in WebKit, als aparte job in de Playwright-container (review 17 nov 2026, O1; 28 nov, O6; zie scripts/webkit-tests.mjs).
 */
export const BROWSER = process.env.BC_BROWSER === 'webkit' ? 'webkit' : 'chromium';

export async function startApp() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'app3-'));
  execFileSync('node', [path.join(ROOT, 'scripts/build-app3.mjs'), out], { stdio: 'pipe' });
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x').pathname;
    const file = path.join(out, u.endsWith('/') ? u + 'index.html' : u);
    if (!file.startsWith(out) || !fs.existsSync(file)) { res.writeHead(404).end('niet gevonden'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/app3/`;
  const browser = BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ executablePath: fs.existsSync(FIXED) ? FIXED : undefined, args: ['--no-sandbox'] });
  let stopped = false;
  const stopServer = () => new Promise(r => { if (stopped) return r(); stopped = true; server.closeAllConnections(); server.close(() => r()); });
  return {
    base, browser,
    /** Zet de testserver echt uit: daarna is de site onbereikbaar, zoals zonder netwerk (werkt ook in WebKit, zie pwa.ui.test.mjs). */
    stopServer,
    async close() { await browser.close(); await stopServer(); fs.rmSync(out, { recursive: true, force: true }); }
  };
}

export const PHONE = { width: 390, height: 844 };
export const PAD = { width: 1180, height: 820 };

/** Zet een logboek met koppen in de app via Back-up (zelfde route als een echte gebruiker). */
export async function importLog(page, base, json) {
  await page.goto(base + '#/meer/gegevens');
  await page.setInputFiles('input[type=file]', { name: 'seed.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.click('button:has-text("toevoegen")');
  await page.waitForSelector('.banner:has-text("nieuwe gebeurtenissen toegevoegd")');
}

/**
 * Een eigen venster op `hash`, met `json` in het logboek en de klok op `at` (hij loopt gewoon door; zo kan een test hem doorspoelen).
 * `close` controleert dat er geen paginafouten, verspringende maten of meldingen van de Content-Security-Policy waren.
 */
export async function open(app, hash, { json, at, viewport = PHONE, wait = '#main h1', init, initArg, ...rest } = {}) {
  const context = await app.browser.newContext({ viewport, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', serviceWorkers: 'block', reducedMotion: 'reduce', ...rest });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(12_000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to|ResizeObserver/i.test(m.text())) errors.push(m.text()); });
  // Iets dat van maat verandert terwijl het gemeten wordt: WebKit meldt dat zelf als paginafout, Chromium alleen in de pagina.
  await page.addInitScript(() => addEventListener('error', e => { if (/ResizeObserver/.test(e.message)) console.error(e.message); }));
  if (init) await page.addInitScript(init, initArg);
  if (at) await page.clock.install({ time: new Date(at) });
  if (json) await importLog(page, app.base, json);
  await page.goto(app.base + hash);
  await page.waitForSelector(wait);
  return { page, errors, close: async () => { assert.deepEqual(errors, []); await context.close(); } };
}

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Overtredingen van WCAG 2.1 A en AA op het hele scherm. `min`: zoveel regels moeten er minstens gegolden hebben (weinig op een bijna leeg scherm). */
export async function violations(page, min = 8) {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  assert.ok(r.passes.length > min, 'axe moet echt regels hebben uitgevoerd');
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}

/** Hoeveel het scherm breder is dan het venster: 0 = niets steekt uit. */
export const tooWide = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Wacht tot het blad (het venster over het scherm) echt weg is. */
export const noSheet = page => page.waitForSelector('.n-blad', { state: 'detached' });
export const closeSheet = async page => { await page.click('.n-bladkop button'); await noSheet(page); };

/** Voegt via het formulier een zak toe; eindigt op de zak zelf. */
export async function addBean(page, base, name, fields = {}) {
  await page.goto(base + '#/zakken/nieuw');
  await page.fill('input[name=name]', name);
  for (const [k, v] of Object.entries(fields)) await page.fill(`input[name=${k}]`, v);
  await page.click('button:text-is("Opslaan")');
  await page.waitForSelector(`.n-zak h1:has-text("${name}")`);
}

/** Zet op Vandaag het recept (en de brouwer) vast via Aanpassen. */
export async function pick(page, { technique, method, goal }) {
  await page.click('button:text-is("Aanpassen")');
  if (method) await page.click(`.n-keuze button:text-is("${method}")`);
  if (technique !== undefined) await page.selectOption('select[name=technique]', technique);
  if (goal !== undefined) await page.selectOption('select[name=goal]', goal);
  await closeSheet(page);
}
export const start = async page => { await page.click('button:text-is("Start met gieten")'); await page.waitForSelector('.n-timer'); };
export const clockSec = async page => { const [m, s] = (await page.locator('.n-klok').innerText()).split(':').map(Number); return m * 60 + s; };
/** Spoelt de nagebootste klok door tot de timer op `sec` staat; de timer rekent toch alles uit de tijd van dit moment. */
export async function until(page, sec) {
  for (let i = 0; i < 12; i++) { const left = sec - await clockSec(page); if (left <= 0) return; await page.clock.fastForward(left * 1000); await page.clock.runFor(300); }
  assert.fail(`timer kwam niet op ${sec} s`);
}
/** Laat de tijd lopen en tikt op Doorgelopen waar de timer daarop wacht, tot de kop klaar is. */
export async function finish(page) {
  for (let i = 0; i < 40 && !(await page.locator('.k-done').count()); i++) {
    await page.clock.fastForward(12_000); await page.clock.runFor(300);
    const tap = page.locator('button:text-is("Doorgelopen")');
    // De knop kan tussen kijken en tikken verdwijnen (de vorige tik wordt net opgeslagen): dan de volgende ronde opnieuw kijken.
    if (await tap.count()) await tap.click({ timeout: 3000 }).catch(() => {});
  }
  await page.waitForSelector('.k-done');
}
/** Van Vandaag tot en met de laatste tik op Doorgelopen, zoals bij een echte kop. */
export async function brewToEnd(page) {
  await start(page);
  await page.clock.runFor(3500); // het aftellen
  await finish(page);
}
/** Kiest een foto op het zakformulier. */
export async function choosePhoto(page, text = 'foto') {
  const buffer = await QRCode.toBuffer(text, { margin: 4, scale: 12 });
  await page.setInputFiles('input[name=photo]', { name: 'zak.png', mimeType: 'image/png', buffer });
}
/** Wacht tot de foto van een zak echt getekend is. */
export const photoShown = (page, sel) => page.waitForFunction(s => { const i = document.querySelector(s); return !!i && i.complete && i.naturalWidth > 0; }, sel);
