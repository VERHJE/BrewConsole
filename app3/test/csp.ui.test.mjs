import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, start, choosePhoto, photoShown } from './helpers.mjs';
import { seedLog } from './seed.ts';

// Audit 15 nov, P3-07: de app draait onder een Content-Security-Policy (meta-tag in index.html). Alle schermtests draaien
// daardoor al onder die CSP; deze test vangt daarnaast elke schending op, op alle schermen en met een foto (blob:).
let app, json, events;
before(async () => { app = await startApp(); ({ json, events } = await seedLog(3)); });
after(async () => { await app.close(); });

test('CSP: geen schendingen op alle schermen; de pagina heeft geen inline script, en een vreemd script draait niet', async () => {
  const { page, errors, close } = await open(app, '#/zakken/nieuw', { json, init: () => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  } });
  const html = await (await page.request.get(app.base)).text();
  assert.match(html, /script-src 'self'[;"]/, 'geen uitzondering voor inline scripts');
  assert.equal([...html.matchAll(/<script\b[^>]*>/g)].filter(m => !/\bsrc=/.test(m[0])).length, 0);
  // foto als blob:
  await page.fill('input[name=name]', 'Fotozak');
  await choosePhoto(page);
  await page.waitForSelector('text=Foto klaar');
  await page.click('button:text-is("Opslaan")');
  await photoShown(page, '.n-zak .n-foto img.photo');
  const bean = events.find(e => e.kind === 'bean.upsert').data.beanId;
  const cup = events.find(e => e.kind === 'brew.plan').data.brewId;
  for (const r of ['zetten', 'zakken', `zakken/${bean}`, `zakken/${bean}/nieuwe-zak`, 'logboek', `logboek/${cup}`, 'meer', 'meer/water', 'meer/voorkeuren', 'meer/gegevens', 'meer/sync', 'meer/over', `proeven/${cup}`]) {
    await page.goto(app.base + '#/' + r);
    await page.waitForSelector('#main h1');
    await page.waitForTimeout(150);
  }
  await page.goto(app.base + '#/zetten');
  await start(page);
  assert.deepEqual([await page.evaluate(() => window.__csp), errors], [[], []], 'schendingen');
  // en de CSP doet echt iets: een ingevoegd inline script draait niet
  const seen = await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__vreemd = 1'; document.head.appendChild(s); return window.__vreemd === 1; });
  assert.equal(seen, false, 'een vreemd inline script mag niet draaien');
  await page.waitForFunction(() => window.__csp.length > 0);
  errors.length = 0; // de geweigerde poging hierboven staat terecht in de console
  await close();
});
