import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedSeries } from './seed.ts';

// Review 6 dec 2026, stap 1 en 2: de proef om en om en de smaaklus in de app.
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

/** Tikt een gestart zetsel met een nagebootste klok af tot Proeven (zoals brewToEnd in helpers.mjs). */
async function finishBrew(page) {
  await page.clock.install({ time: new Date('2026-12-07T07:00:00Z') });
  await page.click('button:has-text("Start")');
  for (let i = 0; i < 14; i++) {
    if (await page.locator('a:has-text("Proeven")').count()) break;
    await page.clock.fastForward(40_000);
    const finish = page.locator('button:has-text("Alles doorgelopen")');
    if (await finish.count() && await finish.click({ timeout: 3000 }).then(() => true, () => false)) break;
    const erdoor = page.locator('button:text-is("Doorgelopen")');
    if (await erdoor.count()) await erdoor.click({ timeout: 3000 }).catch(() => {});
  }
  await page.click('a:has-text("Proeven")');
  await page.waitForSelector('.progress');
}

test('voorstel: na twee keer vlak en gemist fruit, met hard water, een waterproef direct onder het recept; axe schoon', async () => {
  const { json } = await seedSeries(0);
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/zetten');
  // De smaaklus volgt het doel van deze kop: "Helder en fris", zoals Jelle meestal kiest.
  await page.waitForSelector('select[name=goal]');
  await page.selectOption('select[name=goal]', 'bright');
  await page.waitForSelector('.trialcard:has-text("water")');
  const card = page.locator('.trialcard');
  assert.match(await card.innerText(), /Voorstel: proef om en om/);
  assert.match(await card.innerText(), /alkaliniteit van ongeveer 101 mg\/L.*ongeveer 50/s);
  assert.match(await card.innerText(), /Kop 1 en 3: puur kraanwater\. Kop 2 en 4: 1 deel kraan, 1 deel demiwater\./);
  assert.equal(await page.locator('.startbar button').innerText(), 'Start zetsel', 'de gewone knop blijft een gewone kop');
  // Direct onder het recept: vóór "Goed om te weten" en "Waarom dit recept?".
  const order = await page.evaluate(() => { const cards = [...document.querySelectorAll('.trialcard, .knownotes, details.fold')]; return cards.map(c => c.classList.contains('trialcard') ? 'proef' : 'ander'); });
  assert.equal(order[0], 'proef', order.join());
  assert.deepEqual(await axe(page), []);
  await page.click('.trialcard button:has-text("Begin de proef: kop 1, puur kraanwater")');
  await page.waitForSelector('.timer .ttrial');
  assert.equal(await page.locator('.ttrial').innerText(), 'Proef 1 van 4 · puur kraanwater');
  assert.deepEqual(errors, []);
  await page.close();
});

test('lopende proef: kop 4 met demiwater, de uitslag na het proeven, en het water vastzetten', async () => {
  const { json } = await seedSeries(3);
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.trialcard.running');
  assert.match(await page.locator('.trialcard').innerText(), /Proef om en om · kop 4 van 4[\s\S]*Deze kop: 1 deel kraan, 1 deel demiwater\.[\s\S]*Water: 1 deel kraan, 1 deel demiwater\./);
  assert.ok((await page.locator('.recipe .aprep').first().innerText()).includes('Water: 1 deel kraan, 1 deel demiwater.'), 'ook in "Voor je begint"');
  assert.deepEqual(await axe(page), []);
  await page.click('.startbar button');
  await page.waitForSelector('.timer .ttrial');
  assert.equal(await page.locator('.ttrial').innerText(), 'Proef 4 van 4 · 1 deel kraan, 1 deel demiwater');
  assert.ok((await page.locator('.stepprep').first().innerText()).includes('Water: 1 deel kraan, 1 deel demiwater.'));
  await finishBrew(page);
  // Naar de vraag "vergeleken met de vorige": daar staat welke kant deze en de vorige kop waren.
  for (let i = 0; i < 8 && !(await page.locator('.trialhint').count()); i++) await page.click('.pactions button:has-text("Volgende")');
  assert.equal(await page.locator('.trialhint').innerText(), 'Proef om en om, kop 4 van 4: 1 deel kraan, 1 deel demiwater. De vorige kop: puur kraanwater.');
  await page.click('[aria-label="Ten opzichte van de vorige"] button:has-text("Beter")');
  await page.click('.pactions button:text-is("Opslaan")');
  await page.waitForSelector('h1:text-is("Uitslag van de proef")');
  assert.equal(await page.locator('.proeven .muted').first().innerText(), '1 deel kraan, 1 deel demiwater wint. Kop 2 en 4 (1 deel kraan, 1 deel demiwater) waren allebei beter dan de kop ervoor; kop 3 (puur kraanwater) was slechter. Kop 2 en 4 kregen gemiddeld 0,5 ster meer.');
  const marked = page.locator('.choices button[aria-pressed="true"]');
  assert.equal(await marked.innerText(), '1 deel kraan, 1 deel demiwater was beter (uitslag)');
  assert.deepEqual(await axe(page), []);
  await marked.click();
  await page.waitForSelector('h1:text-is("Je water vast instellen?")');
  await page.click('button:has-text("Zet 1 deel kraan, 1 deel demiwater vast")');
  await page.waitForSelector('h1:text-is("Opgeslagen")');
  await page.goto(app.base + '#/meer/water');
  await page.waitForSelector('select[name=dilution]');
  assert.equal(await page.inputValue('select[name=dilution]'), '1:1');
  // Met beide waarden bekend: de tabel met mengsels.
  assert.match(await page.locator('.mixtable').innerText(), /1:1\s+50\s+65\s+ja/);
  // Water is beslist: geen nieuwe waterproef.
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.recipe .numbers');
  assert.equal(await page.locator('.trialcard').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test('zelfgekozen Hoffmann (meetronde 26 dec): ook dan het watervoorstel, en de proef loopt door met Hoffmann', async () => {
  const { json } = await seedSeries(0);
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('select[name=goal]');
  await page.selectOption('select[name=goal]', 'bright');
  await page.click('summary:has-text("Meer opties")');
  await page.selectOption('select[name=technique]', 'hoffmann_ultimate');
  await page.waitForSelector('.recipe h2:has-text("Hoffmann")');
  assert.match(await page.locator('.trialcard').innerText(), /Voorstel: proef om en om[\s\S]*Kop 2 en 4: 1 deel kraan, 1 deel demiwater/);
  assert.match(await page.locator('.goalnote').innerText(), /Wel stelt de app met dit doel proeven voor/);
  await page.click('.trialcard button:has-text("Begin de proef")');
  await page.waitForSelector('.timer .ttrial');
  assert.match(await page.locator('.teyebrow').innerText(), /hoffmann/i);
  await finishBrew(page);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.trialcard.running');
  assert.match(await page.locator('.trialcard').innerText(), /kop 2 van 4[\s\S]*Deze kop: 1 deel kraan, 1 deel demiwater/);
  assert.ok(await page.locator('.recipe h2:has-text("Hoffmann")').count());
  assert.deepEqual(errors, []);
  await page.close();
});

test('"Deze keer zonder proef" geeft het gewone recept', async () => {
  const { json } = await seedSeries(1);
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.trialcard.running');
  assert.match(await page.locator('.trialcard').innerText(), /kop 2 van 4/);
  await page.click('.trialcard button:has-text("Deze keer zonder proef")');
  await page.waitForSelector('.recipe .numbers');
  assert.equal(await page.locator('.trialcard').count(), 0);
  assert.ok(!(await page.locator('.recipe').innerText()).includes('Water: 1 deel kraan'), 'geen demiwater in het gewone recept');
  await page.close();
});
