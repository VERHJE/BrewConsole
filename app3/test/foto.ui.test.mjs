import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startApp, open, violations, choosePhoto, photoShown } from './helpers.mjs';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

/** Een nieuwe zak met een foto; eindigt op de zak zelf. */
async function photoBag(name) {
  const w = await open(app, '#/zakken/nieuw');
  await w.page.fill('input[name=name]', name);
  await choosePhoto(w.page);
  await w.page.waitForSelector('text=Foto klaar');
  await w.page.click('button:text-is("Opslaan")');
  await photoShown(w.page, '.n-zak .n-foto img.photo');
  return w;
}

test('foto per zak: kiezen, op de zak, in het groot, op de plank en op Vandaag, en weer verwijderen; axe schoon', async () => {
  const { page, close } = await photoBag('Fotozak');
  assert.equal(await page.locator('h1').innerText(), 'Fotozak');
  await page.reload();
  await photoShown(page, '.n-zak .n-foto img.photo');
  assert.deepEqual(await violations(page), []);
  await page.click('button[aria-label="Bekijk de zak Fotozak groot"]');
  await photoShown(page, '.n-blad img.photo.large');
  await page.keyboard.press('Escape');
  await page.click('button:text-is("Zet deze koffie")');
  await photoShown(page, '.n-vandaag .n-foto img.photo');
  await page.goto(app.base + '#/zakken');
  await photoShown(page, '.n-koffie img.photo');
  await page.click('a.n-open');
  await page.click('a:text-is("Bewerken")');
  await page.click('button:has-text("Foto verwijderen")');
  await page.click('button:text-is("Opslaan")');
  await page.waitForSelector('.n-zak .n-foto .bagart.label');
  assert.equal(await page.locator('img.photo').count(), 0);
  await close();
});

test('foto in de back-up: maken, alles wissen, terugzetten', async () => {
  const { page, close } = await photoBag('Backupzak');
  await page.goto(app.base + '#/meer/gegevens');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('button:text-is("Back-up maken")')]);
  await page.waitForSelector('text=met 1 foto');
  const file = await download.path(), parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(parsed.version, 2);
  assert.equal(parsed.photos.length, 1);
  assert.match(parsed.photos[0].type, /^image\/(webp|jpeg)$/);

  await page.fill('input[name=confirm]', 'WISSEN');
  await page.click('button:text-is("Alles wissen")');
  await page.waitForSelector('text=Alles op dit toestel is gewist');
  await page.goto(app.base + '#/zakken');
  await page.waitForSelector('.n-leeg');
  assert.equal(await page.locator('.n-open').count(), 0);

  await page.goto(app.base + '#/meer/gegevens');
  await page.setInputFiles('input[type=file]', file);
  await page.waitForSelector('text=1 foto van zakken');
  await page.click('button:has-text("toevoegen")');
  await page.waitForSelector('text=1 foto teruggezet');
  await page.goto(app.base + '#/zakken');
  await photoShown(page, '.n-koffie img.photo');
  await close();
});
