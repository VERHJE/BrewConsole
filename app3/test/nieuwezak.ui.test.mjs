// Dezelfde koffie opnieuw gekocht (26 dec 2026): de knop bij de zak, de melding bij toevoegen en het archief.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedLog, SEED_BEAN } from './seed.ts';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  assert.ok(r.passes.length > 8, 'axe moet echt regels hebben uitgevoerd');
  return r.violations.map(v => v.id);
};
let app, json;
before(async () => { app = await startApp(); json = (await seedLog(4, { bagSizeG: '250', roastDate: '2026-09-25' })).json; });
after(async () => { await app.close(); });

const open = async (width = 390) => {
  const page = await (await app.browser.newContext({ viewport: { width, height: 844 }, timezoneId: 'Europe/Amsterdam' })).newPage();
  page.setDefaultTimeout(12_000);
  await importLog(page, app.base, json);
  return page;
};
const toBag = async page => { await page.goto(app.base + '#/zakken'); await page.click(`.item:has-text("${SEED_BEAN}")`); await page.waitForSelector('.beandetail'); };
const stock = page => page.locator('.num.stock b').innerText();

test('nieuwe zak openen: verse voorraad, oude kop houdt zijn leeftijd, en weer weghalen', async () => {
  const page = await open(375);
  await toBag(page);
  const old = await stock(page);
  assert.equal(await page.locator('.bags').count(), 0, 'met één zak staat er geen lijst');
  await page.click('.rebuy a:has-text("Nieuwe zak")');
  await page.waitForSelector('h1:has-text("Nieuwe zak")');
  assert.equal(await page.inputValue('input[name=bagSizeG]'), '250', 'dezelfde maat staat klaar');
  assert.equal(await page.locator('select[name=fromCup] option').count(), 4, 'volgende kop en drie eerdere koppen');
  await page.fill('input[name=roastDate]', '2099-01-01');
  await page.click('button:has-text("Nieuwe zak openen")');
  await page.waitForSelector('.err:has-text("toekomst")');
  assert.deepEqual(await axe(page), []);
  await page.fill('input[name=roastDate]', '2026-10-03');
  await page.waitForSelector('.err', { state: 'detached' });
  await page.fill('input[name=bagSizeG]', '340');
  await page.click('button:has-text("Nieuwe zak openen")');
  await page.waitForSelector('.bags');
  assert.equal(await stock(page), '± 340 g');
  assert.match(await page.locator('.bags li').first().innerText(), /Zak 2, nu open[\s\S]*3 okt 2026, 340\sg, 0 koppen/);
  assert.match(await page.locator('.bags li').nth(1).innerText(), /Zak 1[\s\S]*25 sep 2026, 250\sg, 4 koppen/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(await axe(page), []);
  await page.goto(app.base + '#/logboek');
  await page.locator('a[href^="#/logboek/"]').last().click();
  await page.waitForSelector('.num:has-text("na branding")');
  assert.match(await page.locator('.num:has-text("na branding")').innerText(), /^6 d/, 'de eerste kop: 25 sep tot 1 okt');
  await toBag(page);
  page.on('dialog', d => d.accept());
  await page.click('button:has-text("Zak 2 weghalen")');
  await page.waitForSelector('.bags', { state: 'detached' });
  assert.equal(await stock(page), old);
  await page.context().close();
});

test('koppen die al uit de nieuwe zak kwamen gaan mee', async () => {
  const page = await open();
  await toBag(page);
  await page.click('.rebuy a:has-text("Nieuwe zak")');
  await page.selectOption('select[name=fromCup]', { index: 2 });
  await page.fill('input[name=roastDate]', '2026-09-30');
  await page.click('button:has-text("Nieuwe zak openen")');
  await page.waitForSelector('.bags');
  assert.match(await page.locator('.bags li').first().innerText(), /2 koppen/);
  assert.match(await page.locator('.bags li').nth(1).innerText(), /2 koppen/);
  await page.context().close();
});

test('een bekende koffie toevoegen wijst naar Nieuwe zak, met wat je al invulde; ook uit het archief', async () => {
  const page = await open();
  await toBag(page);
  await page.click('.heroacts a:has-text("Bewerken")');
  await page.click('button:has-text("Archiveren")');
  await page.waitForSelector('.archived');
  await page.click('.archived summary');
  assert.equal(await page.locator('.archrow a:has-text("Nieuwe zak")').count(), 1);
  await page.goto(app.base + '#/zakken/nieuw');
  await page.fill('input[name=name]', SEED_BEAN);
  await page.fill('input[name=roastDate]', '2026-10-05');
  await page.fill('input[name=bagSizeG]', '500');
  await page.locator('.banner:has-text("in het archief")').scrollIntoViewIfNeeded();
  await page.click('a:has-text("Nieuwe zak van deze koffie")');
  await page.waitForSelector('h1:has-text("Nieuwe zak")');
  assert.deepEqual([await page.inputValue('input[name=roastDate]'), await page.inputValue('input[name=bagSizeG]')], ['2026-10-05', '500']);
  await page.click('button:has-text("Nieuwe zak openen")');
  await page.waitForSelector('.bags');
  assert.equal(await stock(page), '± 500 g');
  await page.goto(app.base + '#/zakken');
  assert.equal(await page.locator(`.item:has-text("${SEED_BEAN}")`).count(), 1, 'één zak, geen tweede met dezelfde naam');
  await page.context().close();
});
