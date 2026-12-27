import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, addBean, start, finish, clockSec, closeSheet } from './helpers.mjs';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

test('advies volgt de kopgrootte; buiten het bereik een melding in plaats van een recept', async () => {
  const { page, close } = await open(app, '#/zetten', { wait: '.welkom' });
  await page.click('button:has-text("Zonder zak beginnen")');
  await page.waitForSelector('.n-toneel.klaar');
  const numbers = () => page.locator('.n-waarden').innerText(), first = await numbers();
  await page.click('button:text-is("Aanpassen")');
  await page.fill('input[name=cup]', '280');
  await closeSheet(page);
  assert.notEqual(await numbers(), first);
  assert.match(await page.locator('.n-recept').innerText(), /kop van 280 g/);
  await page.click('button:text-is("Stappen")');
  assert.ok((await page.locator('.n-gieten li').count()) >= 3);
  await closeSheet(page);
  await page.click('button:text-is("Waarom?")');
  assert.ok((await page.locator('.n-blad li, .n-blad p').count()) >= 3);
  await closeSheet(page);
  await page.click('button:text-is("Aanpassen")');
  await page.fill('input[name=cup]', '20');
  await page.waitForSelector('#a-kopfout:has-text("Kies tussen 200 en 420 g.")');
  await close();
});

test('hele stroom: zak, advies, timer, klaar; herladen midden in het zetsel houdt de klok', async () => {
  const { page, close } = await open(app, '#/zakken');
  await addBean(page, app.base, 'Teststroom');
  await page.click('button:text-is("Zet deze koffie")');
  await page.waitForSelector('.n-vandaag h1:text-is("Teststroom")');
  await page.waitForSelector('.n-toneel.klaar');
  await page.clock.install({ time: new Date('2026-11-05T12:00:00Z') });
  await start(page);
  assert.equal(await page.locator('nav').count(), 0, 'geen menu tijdens het zetten');
  await page.clock.fastForward(15_000); await page.clock.runFor(300);
  const at = await clockSec(page);
  assert.ok(at >= 11 && at <= 14, `na 15 s waarvan 3 s aftellen: ${at}`);
  await page.reload();
  await page.waitForSelector('.n-klok');
  assert.ok(await clockSec(page) >= at, 'dezelfde klok, niet opnieuw begonnen');
  await finish(page);
  assert.equal(await page.locator('.n-timer a:text-is("Proeven")').count(), 1);
  assert.equal(await page.locator('.n-doe').innerText(), 'Klaar');
  await close();
});
