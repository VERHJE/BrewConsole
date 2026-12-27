import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, violations } from './helpers.mjs';
import { seedLog } from './seed.ts';

let app, json;
before(async () => { app = await startApp(); json = (await seedLog(2)).json; });
after(async () => { await app.close(); });

test('eerste start: welkomstkaart; doorgaan zonder zak blijft onthouden; axe schoon', async () => {
  const { page, close } = await open(app, '#/zetten', { wait: '.welkom' });
  assert.equal(await page.locator('h1').innerText(), 'Welkom bij Brew Console');
  assert.equal(await page.locator('.welkom-steps li').count(), 3);
  assert.equal(await page.locator('.n-knop, .n-recept').count(), 0, 'nog geen recept');
  assert.equal(await page.locator('a:has-text("Back-up inlezen")').getAttribute('href'), '#/meer/gegevens');
  assert.deepEqual(await violations(page), []);
  await page.click('button:has-text("Zonder zak beginnen")');
  await page.waitForSelector('.n-vandaag h1:text-is("Zonder zak")');
  await page.reload();
  await page.waitForSelector('.n-vandaag h1');
  assert.equal(await page.locator('.welkom').count(), 0, 'komt niet terug');
  await close();
});

test('eerste start: de grote knop leidt naar een nieuwe zak; met gegevens verschijnt de kaart niet', async () => {
  const { page, close } = await open(app, '#/zetten', { wait: '.welkom' });
  await page.click('a:has-text("Voeg je eerste zak toe")');
  await page.waitForSelector('textarea[name=paste]');
  assert.match(page.url(), /#\/zakken\/nieuw$/);
  await close();
  const full = await open(app, '#/zetten', { json, wait: '.n-vandaag .n-recept' });
  assert.equal(await full.page.locator('.welkom').count(), 0);
  await full.close();
});
