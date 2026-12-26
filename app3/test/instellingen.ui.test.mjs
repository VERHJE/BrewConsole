import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

test('water: snelkeuze, verdunning, oordeel tegen de SCA-richtwaarde, opslaan en herladen', async () => {
  const page = await app.browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(app.base + '#/meer/water');
  await page.waitForSelector('h1:has-text("Water")');
  assert.equal(await page.locator('button:has-text("Opslaan")').isDisabled(), true, 'niets gewijzigd: geen opslaan');
  await page.click('button.chip:has-text("Dunea")');
  assert.equal(await page.inputValue('input[name=hardness]'), '140');
  assert.equal(await page.inputValue('select[name=alkunit]'), 'HCO3');
  assert.match(await page.locator('.card[aria-live]').innerText(), /140 mg\/L[\s\S]*binnen de SCA-richtwaarde[\s\S]*139,4 mg\/L CaCO3[\s\S]*boven de SCA-richtwaarde/);
  await page.selectOption('select[name=dilution]', '1:1');
  assert.match(await page.locator('.card[aria-live]').innerText(), /70 mg\/L[\s\S]*binnen de SCA-richtwaarde[\s\S]*69,7 mg\/L CaCO3[\s\S]*binnen de SCA-richtwaarde/);
  await page.fill('input[name=hardness]', '-3');
  await page.waitForSelector('[role=alert]:has-text("hardheid")');
  assert.equal(await page.locator('button:has-text("Opslaan")').isDisabled(), true);
  await page.fill('input[name=hardness]', '140');
  await page.click('button:has-text("Opslaan")');
  await page.waitForSelector('.banner:has-text("Opgeslagen")');
  await page.reload();
  await page.waitForSelector('h1:has-text("Water")');
  assert.equal(await page.inputValue('input[name=hardness]'), '140');
  assert.equal(await page.inputValue('select[name=dilution]'), '1:1');
  assert.deepEqual(errors, []);
  await page.close();
});

test('water (meetronde 26 dec): de eenheid van de alkaliniteit kies je zelf; zonder eenheid niet op te slaan', async () => {
  const page = await app.browser.newPage({ viewport: { width: 320, height: 844 } });
  await page.goto(app.base + '#/meer/water');
  await page.waitForSelector('input[name=alkalinity]');
  await page.click('button:has-text("Velden leegmaken")');
  assert.equal(await page.inputValue('select[name=alkunit]'), '');
  await page.fill('input[name=hardness]', '129');
  await page.fill('input[name=alkalinity]', '123');
  await page.waitForSelector('.err:has-text("Kies de eenheid")');
  assert.ok(await page.locator('button:text-is("Opslaan")').isDisabled());
  assert.equal(await page.locator('.mixtable').count(), 0, 'niet rekenen met een onbekende eenheid');
  await page.selectOption('select[name=alkunit]', 'CaCO3');
  await page.waitForSelector('.alkunithint');
  await page.selectOption('select[name=alkunit]', 'HCO3');
  assert.equal(await page.locator('.alkunithint').count(), 0);
  assert.match(await page.locator('.mixtable').innerText(), /1:0\s+101\s+129\s+nee/);
  // Ook met bredere letters (elke machine en telefoon heeft een ander lettertype): niets loopt buiten beeld.
  const wide = await page.addStyleTag({ content: '* { letter-spacing: .09em !important }' });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await wide.evaluate(e => e.remove());
  await page.click('button:text-is("Opslaan")');
  await page.waitForSelector('.banner:has-text("Opgeslagen")');
  await page.reload();
  await page.waitForSelector('select[name=alkunit]');
  assert.equal(await page.inputValue('select[name=alkunit]'), 'HCO3');
  await page.close();
});

test('molen: nulpunt gecontroleerd wordt onthouden; geen schakelaar meer voor het oude blinde paar', async () => {
  const page = await app.browser.newPage();
  await page.goto(app.base + '#/meer/molen');
  await page.waitForSelector('text=Nog niet gecontroleerd');
  await page.click('button:has-text("Nulpunt zojuist gecontroleerd")');
  await page.waitForSelector('text=(vandaag)');
  await page.reload();
  await page.waitForSelector('text=(vandaag)');
  // "Helderder vragen" hoorde bij het oude blinde paar en is op 7 dec 2026 weggehaald.
  await page.goto(app.base + '#/meer/voorkeuren');
  await page.waitForSelector('input[name=cueSound]');
  assert.equal(await page.locator('input[name=lighter]').count(), 0);
  await page.close();
});

// Review 28 nov 2026, U6: de waterbedrijven staan bij elkaar; leegmaken is een losse knop.
test('water: alleen waterbedrijven en de richtwaarde als keuzes; "Velden leegmaken" maakt de velden leeg', async () => {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(app.base + '#/meer/water');
  await page.waitForSelector('[aria-label="Snel invullen"] .chip');
  assert.equal(await page.locator('[aria-label="Snel invullen"] .chip:has-text("Wissen")').count(), 0);
  await page.locator('[aria-label="Snel invullen"] .chip').first().click();
  assert.notEqual(await page.locator('input[inputmode="decimal"], input[type="number"], input').first().inputValue(), '');
  await page.click('button:has-text("Velden leegmaken")');
  assert.equal(await page.locator('[aria-label="Snel invullen"] .chip[aria-pressed="true"]').count(), 0, 'geen keuze meer actief');
  await page.close();
});
