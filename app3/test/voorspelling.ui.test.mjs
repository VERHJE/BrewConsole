import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedLog } from './seed.ts';

// Verbeterronde 28 nov 2026: D4 (molengrafiek), R10 (klopte de voorspelling?) en D5 (verwacht tegen werkelijk).
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let app, seed;
before(async () => { app = await startApp(); seed = await seedLog(8); });
after(async () => { await app.close(); });

const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

test('molen: grafiek van klik en doorlooptijd, en hoe vaak de verwachte eindtijd klopte; axe schoon', async () => {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, seed.json);
  await page.goto(app.base + '#/meer/molen');
  await page.waitForSelector('.grindchart svg');
  assert.equal(await page.locator('.grindchart circle.dot').count(), 8, 'elke kop een punt');
  assert.equal(await page.locator('.grindchart circle.dot.latest').count(), 1);
  assert.match(await page.locator('.grindchart svg').getAttribute('aria-label'), /Kasuya 4:6: 8 koppen\. Elke klik grover loopt ongeveer [\d,]+ % sneller door\./);
  assert.match(await page.locator('.calib').innerText(), /van de laatste 8\s+koppen eindigden binnen de verwachte band/);
  // De grafiek past op een telefoon.
  const box = await page.locator('.grindchart svg').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
  assert.deepEqual(await axe(page), []);
  assert.deepEqual(errors, []);
  await page.close();
});

test('na het zetten en bij de kop: de echte eindtijd naast de verwachting', async () => {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, seed.json);
  const last = seed.events.filter(e => e.kind === 'brew.plan').at(-1).data;
  const band = last.recipe.expectedEndSec;
  assert.ok(band && band.hi > band.lo);
  await page.goto(app.base + `#/timer/${last.brewId}`);
  await page.waitForSelector('.endcheck');
  assert.match(await page.locator('.endcheck').innerText(), /^verwacht \d:\d\d–\d:\d\d · (binnen de verwachting|\d+ s (later|eerder))$/);
  assert.equal(await page.locator('.clock small').innerText().then(t => /±/.test(t)), false, 'geen ± meer');
  await page.goto(app.base + `#/logboek/${last.brewId}`);
  await page.waitForSelector('.endcheck-log');
  assert.match(await page.locator('.endcheck-log').innerText(), /^Verwacht \d:\d\d–\d:\d\d · (binnen de verwachting|\d+ s (later|eerder))\.$/);
  assert.deepEqual(await axe(page), []);
  assert.deepEqual(errors, []);
  await page.close();
});
