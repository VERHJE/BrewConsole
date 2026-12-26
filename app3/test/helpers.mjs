// Gedeeld door de schermtests: bouwt app3 naar een tijdelijke map, serveert hem en start Chromium (of WebKit, zie BROWSER).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIXED = '/opt/pw-browsers/chromium';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };

/**
 * Kleurschema's waarin de schermtests draaien. De app heeft sinds 10 nov 2026 één thema dat niet van het schema van het
 * toestel afhangt; thema.ui.test.mjs bewijst dat in licht én donker. De andere tests draaien daarom één keer (opruimaudit
 * 15 nov, stap 3, besluit Jelle). Komen er ooit weer twee thema's, zet dan hier ['light', 'dark'] terug.
 */
export const SCHEMES = ['dark'];

/**
 * Browser voor de schermtests: Chromium, of WebKit (de engine van Safari) met BC_BROWSER=webkit. In CI draait een kleine set
 * ook in WebKit, als aparte job in de Playwright-container (review 17 nov 2026, O1; 28 nov, O6; zie scripts/webkit-tests.mjs).
 */
export const BROWSER = process.env.BC_BROWSER === 'webkit' ? 'webkit' : 'chromium';

/** Zonder eigen keuze het oude ontwerp; kiest een test zelf in Voorkeuren, dan blijft dat staan. */
const oudOntwerp = () => { try { if (localStorage.getItem('brewconsole.ontwerp') === null) localStorage.setItem('brewconsole.ontwerp', 'oud'); } catch { /* about:blank */ } };

/**
 * `ontwerp`: de schermtests van vóór de herbouw (docs/ontwerp/v60.md) testen de oude schermen Zetten en de timer, en die blijven tot
 * stap 5 bereikbaar via Voorkeuren. Daarom start elke test in het oude ontwerp; de tests van de nieuwe schermen vragen om 'nieuw'.
 */
export async function startApp({ ontwerp = 'oud' } = {}) {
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
  if (ontwerp === 'oud') {
    const context = browser.newContext.bind(browser), page = browser.newPage.bind(browser);
    browser.newContext = async o => { const c = await context(o); await c.addInitScript(oudOntwerp); return c; };
    browser.newPage = async o => { const p = await page(o); await p.addInitScript(oudOntwerp); return p; };
  }
  let stopped = false;
  const stopServer = () => new Promise(r => { if (stopped) return r(); stopped = true; server.closeAllConnections(); server.close(() => r()); });
  return {
    base, browser,
    /** Zet de testserver echt uit: daarna is de site onbereikbaar, zoals zonder netwerk (werkt ook in WebKit, zie pwa.ui.test.mjs). */
    stopServer,
    async close() { await browser.close(); await stopServer(); fs.rmSync(out, { recursive: true, force: true }); }
  };
}

/** Maakt een zak, plant een zetsel en tikt het met een nagebootste klok helemaal af. Laat de pagina op 'Proeven' staan. */
export async function brewToEnd(page, base, beanName) {
  await page.goto(base + '#/zakken/nieuw');
  await page.fill('input[name=name]', beanName);
  await page.fill('textarea[name=paste]', 'Notes: jasmine, peach');
  await page.click('text=Herken velden');
  await page.fill('input[name=name]', beanName);
  await page.click('button:has-text("Opslaan")');
  await page.waitForSelector(`.item:has-text("${beanName}")`);
  await page.goto(base + '#/zetten');
  await page.selectOption('select[name=bean]', { label: beanName });
  await page.click('.startbar button');
  await page.waitForSelector('.timer .clock');
  await page.clock.install({ time: new Date('2026-11-05T12:00:00Z') });
  await page.click('button:has-text("Start")');
  for (let i = 0; i < 14; i++) {
    if (await page.locator('a:has-text("Proeven")').count()) break;
    await page.clock.fastForward(40_000);
    const finish = page.locator('button:has-text("Alles doorgelopen")');
    // Een knop kan tussen kijken en klikken verdwijnen (de vorige tik wordt net opgeslagen en het scherm tekent opnieuw):
    // dan niet 30 seconden wachten maar in de volgende ronde opnieuw kijken.
    if (await finish.count() && await finish.click({ timeout: 3000 }).then(() => true, () => false)) break;
    const erdoor = page.locator('button:text-is("Doorgelopen")');
    if (await erdoor.count()) await erdoor.click({ timeout: 3000 }).catch(() => {});
  }
  await page.click('a:has-text("Proeven")');
  await page.waitForSelector('.progress');
}

/** Zet een logboek met koppen in de app via Meer → Gegevens (zelfde route als een echte gebruiker). */
export async function importLog(page, base, json) {
  await page.goto(base + '#/meer/gegevens');
  await page.setInputFiles('input[type=file]', { name: 'seed.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.click('button:has-text("toevoegen")');
  await page.waitForSelector('.banner:has-text("nieuwe gebeurtenissen toegevoegd")');
}
