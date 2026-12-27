// De proef om en om (review 6 dec 2026, stap 1 en 2): het voorstel op Vandaag, de proef die doorloopt, en afwijken ervan.
// De uitslag en het water vastzetten staan in proefscherm.ui.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open as openPage, brewToEnd, finish, violations, pick, closeSheet, noSheet } from './helpers.mjs';
import { seedSeries } from './seed.ts';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

/** Vandaag met een proefreeks waarvan al `cups` koppen gezet en geproefd zijn. */
const open = async (cups, rest = {}) => openPage(app, '#/zetten', { json: (await seedSeries(cups)).json, at: '2026-12-07T07:00:00Z', wait: '.n-toneel.klaar', ...rest });
const trial = page => page.locator('.n-regel.proef');
const look = async page => { await trial(page).locator('button').click(); await page.waitForSelector('.n-blad .trialcard'); return page.locator('.n-blad').innerText(); };
const steps = async page => { await page.click('button:text-is("Stappen")'); const t = await page.locator('.n-blad').innerText(); await closeSheet(page); return t; };
const recipe = async page => (await page.locator('.n-waarden').innerText()) + (await page.locator('.n-cijfer').innerText()) + (await page.locator('.n-recept').innerText());

describe('proef om en om', { concurrency: 4 }, () => {
  test('voorstel: na twee keer vlak en gemist fruit, met hard water, een waterproef; Start blijft een gewone kop', async () => {
    const { page, close } = await open(0);
    // De smaaklus volgt het doel van deze kop.
    await pick(page, { goal: 'bright' });
    await page.waitForSelector('.n-regel.proef');
    assert.match(await trial(page).innerText(), /^Voorstel: een proef om en om/);
    const text = await look(page);
    assert.match(text, /alkaliniteit van ongeveer 101 mg\/L.*ongeveer 50/s);
    assert.match(text, /Kop 1 en 3: puur kraanwater\. Kop 2 en 4: 1 deel kraan, 1 deel demiwater\./);
    assert.deepEqual(await violations(page), []);
    await page.click('.trialcard button:text-is("Begin de proef: kop 1, puur kraanwater")');
    await page.waitForSelector('.n-timer');
    assert.equal(await page.locator('.n-tijd-nu .n-zacht').innerText(), 'Proef, kop 1 van 4');
    await close();
  });

  test('lopende proef: kop 4 met demiwater staat op Vandaag, in de stappen en bij de timer', async () => {
    const { page, close } = await open(3);
    assert.match(await trial(page).innerText(), /^Proef, kop 4 van 4: 1 deel kraan, 1 deel demiwater/);
    assert.match(await look(page), /Deze kop: 1 deel kraan, 1 deel demiwater\. Water: 1 deel kraan, 1 deel demiwater\./);
    assert.deepEqual(await violations(page), []);
    await closeSheet(page);
    assert.match(await steps(page), /Vooraf[\s\S]*Water: 1 deel kraan, 1 deel demiwater\.[\s\S]*Gieten/);
    await page.click('button:text-is("Start met gieten")');
    await page.waitForSelector('.n-timer');
    assert.equal(await page.locator('.n-tijd-nu .n-zacht').innerText(), 'Proef, kop 4 van 4');
    await page.click('.n-straks');
    assert.match(await page.locator('.n-blad').innerText(), /Vooraf[\s\S]*Water: 1 deel kraan, 1 deel demiwater\./);
    await close();
  });

  test('zelfgekozen Hoffmann (meetronde 26 dec): ook dan het watervoorstel, en de proef loopt door met Hoffmann', async () => {
    const { page, close } = await open(0);
    await pick(page, { goal: 'bright', technique: 'hoffmann_ultimate' });
    assert.match(await look(page), /Kop 2 en 4: 1 deel kraan, 1 deel demiwater/);
    await page.click('.trialcard button:has-text("Begin de proef")');
    await page.waitForSelector('.n-timer');
    // Kop 1 afmaken; daarna staat kop 2 klaar, weer met Hoffmann.
    await page.goto(app.base + '#/zetten');
    await page.waitForSelector('.n-regel.open');
    await page.click('.n-regel.open a');
    await page.waitForSelector('.n-timer');
    await finish(page);
    await page.goto(app.base + '#/zetten');
    await page.waitForSelector('.n-regel.proef:has-text("kop 2 van 4: 1 deel kraan, 1 deel demiwater")');
    assert.match(await page.locator('.n-recept').innerText(), /Hoffmann/);
    await close();
  });

  test('Deze keer zonder proef: het gewone recept, zonder demiwater', async () => {
    const { page, close } = await open(1);
    assert.match(await trial(page).innerText(), /kop 2 van 4/);
    assert.match(await steps(page), /demiwater/);
    await look(page);
    await page.click('.trialcard button:text-is("Deze keer zonder proef")');
    await noSheet(page);
    assert.equal(await trial(page).count(), 0);
    assert.doesNotMatch(await steps(page), /demiwater/);
    await close();
  });

  test('ander doel of andere hoeveelheid tijdens een proef: kop 1 bepaalt, en dat staat erbij', async () => {
    const { page, close } = await open(1);
    const main = () => page.locator('#main').innerText();
    // Kop 1 had doel "Helder en fris"; bij Aanpassen staat nog een ander doel.
    assert.match(await main(), /Deze kop houdt het doel van kop 1 aan/);
    await pick(page, { goal: 'bright' });
    assert.doesNotMatch(await main(), /van kop 1 aan/);
    const before = await recipe(page);
    assert.match(before, /V60, zo groot als kop 1/);
    await page.click('button:text-is("Aanpassen")');
    await page.fill('input[name=cup]', '350');
    await closeSheet(page);
    assert.match(await main(), /Deze kop houdt de hoeveelheid van kop 1 aan/);
    assert.equal(await recipe(page), before, 'het recept van de proef blijft gelijk');
    await close();
  });

  test('een hele proefkop: na de timer meteen de vraag hoe hij was naast de vorige', async () => {
    const { page, close } = await open(1);
    await brewToEnd(page);
    await page.click('a:text-is("Proeven")');
    await page.waitForSelector('.n-proef h1');
    assert.match(await page.locator('header .n-let').innerText(), /^Proef om en om, kop 2 van 4: 1 deel kraan, 1 deel demiwater\. De vorige kop: puur kraanwater\.$/);
    assert.equal(await page.locator('[role=group][aria-label="Naast de vorige kop"]').count(), 1);
    await close();
  });
});
