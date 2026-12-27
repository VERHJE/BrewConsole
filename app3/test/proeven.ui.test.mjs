// Van een echte kop naar het proefscherm en terug. Wat er op het proefscherm zelf kan, staat in proefscherm.ui.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, addBean, brewToEnd, closeSheet } from './helpers.mjs';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

/** Een nieuwe zak, één kop tot het eind, en dan Proeven. */
async function fresh(name) {
  const w = await open(app, '#/zakken', { at: '2026-11-05T08:00:00Z' });
  await addBean(w.page, app.base, name);
  await w.page.click('button:text-is("Zet deze koffie")');
  await w.page.waitForSelector('.n-toneel.klaar');
  await brewToEnd(w.page);
  await w.page.click('.n-timer a:text-is("Proeven")');
  await w.page.waitForSelector('.n-proef h1');
  return w;
}
const strength = (page, label) => page.click(`[aria-label="Sterkte"] button[aria-label="${label}"]`);
const save = page => page.click('.n-proefvoet button:text-is("Bewaren")');

test('proeven: een onmogelijke waarde houdt het bewaren tegen, een komma mag, en het oordeel verandert het volgende advies', async () => {
  const { page, close } = await fresh('Oordeelzak');
  await strength(page, 'Iets slap');
  await page.click('button:has-text("Anders gezet?")');
  await page.fill('input[name=doseG]', '999');
  await page.waitForSelector('.n-fout:has-text("Koffie")');
  await closeSheet(page);
  await save(page);
  await page.waitForSelector('.n-blad .n-fout');
  await page.fill('input[name=doseG]', '');
  await page.locator('input[name=doseG]').pressSequentially('18,5'); // 18,5 werd ooit 185 (26 dec 2026)
  assert.equal(await page.inputValue('input[name=doseG]'), '18,5');
  assert.equal(await page.locator('.n-blad .n-fout').count(), 0);
  await page.fill('input[name=doseG]', '');
  await closeSheet(page);
  await save(page);
  await page.waitForSelector('.n-vandaag .n-regel:has-text("Bewaard.")');
  await page.click('button:text-is("Waarom?")');
  assert.match(await page.locator('.n-blad').innerText(), /sterker/i, 'het oordeel "iets slap" werkt door in het advies');
  await close();
});

test('proeven: alleen de sterkte invullen is genoeg; de rest blijft leeg en het logboek toont de sterkte', async () => {
  const { page, close } = await fresh('Snelzak');
  await strength(page, 'Precies goed');
  await save(page);
  await page.waitForSelector('.n-vandaag');
  await page.goto(app.base + '#/logboek');
  await page.waitForSelector('.n-koppen a:has-text("Snelzak"):has-text("precies goed")');
  await close();
});
