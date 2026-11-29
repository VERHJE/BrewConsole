// Vergelijkt de versie op de live site met een verse build van deze code (review 28 nov 2026, O4).
// Gebruik: node scripts/live-check.mjs [adres]   (standaard het adres uit engine3/sync/wrangler.toml, ALLOW_ORIGIN)
// Uitkomst: "gelijk" (exitcode 0) of "loopt achter" / "anders" (exitcode 1). De versie is de hash van alle bestanden (sw.js).
// Daarnaast: is elk bestand dat de live worker vooraf ophaalt ook echt op de site? Eén ontbrekend bestand laat de installatie
// mislukken, en dan blijven toestellen op hun oude versie (29 nov 2026: netlify.toml stond in de lijst en gaf een 404).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = (process.argv[2] ?? /^ALLOW_ORIGIN\s*=\s*"([^"]+)"/m.exec(fs.readFileSync(path.join(ROOT, 'engine3/sync/wrangler.toml'), 'utf8'))?.[1] ?? '').replace(/\/+$/, '');
if (!site) { console.error('Geen adres: geef het mee, bijvoorbeeld node scripts/live-check.mjs https://….netlify.app'); process.exit(2); }

const versionIn = (text) => /const VERSION = '([0-9a-f]{12})'/.exec(text)?.[1] ?? null;
const precacheIn = (text) => { try { return JSON.parse(/const PRECACHE = (\[[^\]]*\])/.exec(text)?.[1] ?? '[]'); } catch { return []; } };

/** HTTP-status van een bestand op de site (HEAD); zonder werkende fetch (proxy) met curl. */
async function statusOf(file) {
  const url = `${site}/${file.split('/').map(encodeURIComponent).join('/')}`;
  try { return (await fetch(url, { method: 'HEAD', cache: 'no-store' })).status; } catch { /* hieronder met curl */ }
  try { return Number(execFileSync('curl', ['-sI', '-o', '/dev/null', '-w', '%{http_code}', url], { encoding: 'utf8' })); } catch { return 0; }
}

async function liveSw() {
  try {
    const r = await fetch(`${site}/sw.js`, { cache: 'no-store' });
    if (r.ok) return await r.text();
  } catch { /* bijvoorbeeld achter een proxy: hieronder met curl */ }
  return execFileSync('curl', ['-fsS', `${site}/sw.js`], { encoding: 'utf8' });
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brewconsole-live-'));
try {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-app3.mjs'), tmp, '--root'], { stdio: 'pipe' });
  const local = versionIn(fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8'));
  const liveText = await liveSw();
  const live = versionIn(liveText);
  const short = v => (v ? v.slice(0, 7) : 'onbekend');
  console.log(`live:   ${short(live)}  (${site})\nlokaal: ${short(local)}  (deze code)`);
  const list = precacheIn(liveText);
  const missing = [];
  for (const f of list) { const s = await statusOf(f); if (s < 200 || s >= 300) missing.push(`${f} (${s || 'geen antwoord'})`); }
  if (missing.length) console.log(`service worker: ${missing.length} van de ${list.length} bestanden niet bereikbaar: ${missing.join(', ')}. De installatie mislukt, dus toestellen blijven op hun oude versie. Upload de zip van npm run zip (gebouwd in een lege map).`);
  else console.log(`service worker: alle ${list.length} bestanden bereikbaar`);
  if (live && live === local && !missing.length) { console.log('gelijk: de live site draait deze versie'); process.exit(0); }
  if (live !== local) console.log('anders: de live site draait een andere versie (upload de zip van deze code, of de code is nieuwer dan de site)');
  process.exit(1);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
