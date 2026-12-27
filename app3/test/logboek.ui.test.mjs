// Het logboek: wat nog te proeven is, een kop die is blijven openstaan, en achteraf iets verbeteren. De lijst en de kop zelf staan in koffie.ui.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, start, closeSheet, violations } from './helpers.mjs';
import { seedLog } from './seed.ts';

let app, seed;
before(async () => { [app, seed] = await Promise.all([startApp(), seedLog(8, { roastDate: '2026-09-20' })]); });
after(async () => { await app.close(); });

describe('logboek', { concurrency: 4 }, () => {
  test('nog te proeven: alleen bij koppen van de laatste week; oudere kun je nog wel proeven', async () => {
    const log = JSON.parse((await seedLog(3)).json); // koppen op 1, 2 en 3 oktober
    log.events = log.events.filter(e => e.kind !== 'tasting');
    const { page, close } = await open(app, '#/logboek', { json: JSON.stringify(log), at: '2026-10-09T06:00:00Z', wait: '.n-koppen a' });
    assert.equal(await page.locator('.n-koppen a').count(), 3);
    assert.equal(await page.locator('.n-koppen .n-nog.open').count(), 2, 'die van 1 oktober is ouder dan een week');
    await page.locator('.n-koppen a').last().click();
    await page.waitForSelector('.n-eenkop');
    assert.equal(await page.locator('.n-eenkop a:text-is("Proeven")').isVisible(), true);
    await close();
  });

  test('blijven openstaan: toch afronden met een eigen tijd, dan proeven; de kop toont die tijd als schatting', async () => {
    const { page, close } = await open(app, '#/zetten', { json: seed.json, at: '2026-11-17T08:00:00Z', wait: '.n-toneel.klaar' });
    await start(page);
    await page.clock.runFor(3500);
    const url = page.url().replace('#/timer/', '#/logboek/');
    await page.clock.fastForward('13:00:00'); // langer dan 12 uur open
    await page.goto(url);
    await page.waitForSelector('.n-afronden');
    await page.fill('input[name=endclock]', 'ongeveer');
    await page.click('button:text-is("Toch afronden en proeven")');
    await page.waitForSelector('.n-afronden .err[role=alert]');
    await page.fill('input[name=endclock]', '3:30');
    await page.click('button:text-is("Toch afronden en proeven")');
    await page.waitForSelector('.n-proef h1');
    await page.goto(url);
    await page.waitForSelector('.n-eenkop');
    assert.equal(await page.locator('.n-afronden').count(), 0);
    assert.match(await page.locator('.n-cijfers').innerText(), /~?3:30\s*klaar/i);
    assert.equal(await page.locator('.n-eenkop a:text-is("Proeven")').count(), 1);
    await close();
  });

  test('een lopende kop is terug te vinden vanuit het logboek; na stoppen wijst niets er meer naar', async () => {
    const { page, close } = await open(app, '#/zetten', { json: seed.json, at: '2026-10-10T08:00:00Z', wait: '.n-toneel.klaar' });
    await start(page);
    await page.clock.runFor(3500);
    const url = page.url();
    await page.goto(app.base + '#/logboek');
    await page.locator('.n-koppen a').first().click();
    await page.click('a:has-text("aar de timer")');
    await page.waitForSelector('.n-timer');
    assert.equal(page.url(), url);
    await page.click('button:text-is("Stop")');
    await page.click('.n-blad button:text-is("Echt stoppen")');
    await page.waitForSelector('.k-stopped');
    await page.goto(app.base + '#/zetten');
    await page.waitForSelector('.n-vandaag h1');
    assert.equal(await page.locator('.n-regel.open').count(), 0);
    // Een gestopte kop telt niet mee: niet in de lijst en niet bij de zak.
    await page.goto(app.base + '#/logboek');
    await page.waitForSelector('.n-koppen a');
    assert.equal(await page.locator('.n-koppen a').count(), 8);
    await page.goto(app.base + '#/zakken');
    await page.click('a.n-open');
    await page.waitForSelector('.n-sterlijn');
    assert.match(await page.locator('.n-sterlijn').getAttribute('aria-label'), /kop 8 [\d,]+$/);
    await close();
  });

  test('filter achteraf: bij Proeven onder Anders gezet kiezen, en de kop toont het', async () => {
    const cup = seed.events.filter(e => e.kind === 'brew.plan').at(-1).data.brewId;
    const { page, close } = await open(app, '#/proeven/' + encodeURIComponent(cup), { json: seed.json, at: '2026-10-10T08:00:00Z' });
    await page.click('button:has-text("Anders gezet?")');
    assert.equal(await page.inputValue('select[name=filter]'), '', 'niets gekozen bij het zetten');
    await page.selectOption('select[name=filter]', 'cafec_th3');
    await closeSheet(page);
    await page.click('.n-proefvoet button:text-is("Bewaren")');
    await page.waitForSelector('.n-eenkop');
    assert.match(await page.locator('.n-gezet .n-feiten').innerText(), /Filter\s+Cafec TH-3/);
    await close();
  });

  test('bij een kop: hoe oud de koffie toen was, en de echte eindtijd naast de verwachting', async () => {
    const cups = seed.events.filter(e => e.kind === 'brew.plan').map(e => encodeURIComponent(e.data.brewId));
    const { page, close } = await open(app, '#/logboek/' + cups[0], { json: seed.json, at: '2026-12-07T08:00:00Z' });
    assert.match(await page.locator('.n-gezet .n-feiten').innerText(), /Koffie\s+11 dagen na branding/);
    await page.goto(app.base + '#/logboek/' + cups.at(-1));
    await page.waitForSelector('.n-eenkop .n-regel');
    const text = /(Binnen de verwachting|Verwacht \d:\d\d–\d:\d\d)/;
    assert.match(await page.locator('.n-eenkop .n-gezet .n-regel').innerText(), text);
    await page.goto(app.base + '#/timer/' + cups.at(-1));
    await page.waitForSelector('.k-done');
    assert.match(await page.locator('.n-afloop').innerText(), text);
    assert.deepEqual(await violations(page), []);
    await close();
  });

  test('verloop van alle koppen: op de telefoon achter een knop', async () => {
    const { page, close } = await open(app, '#/logboek', { json: seed.json, at: '2026-10-10T08:00:00Z' });
    assert.equal(await page.locator('.charts').count(), 0);
    await page.click('button:text-is("Verloop")');
    await page.waitForSelector('.n-blad .charts');
    assert.equal(await page.locator('.chart svg').count(), 4);
    assert.deepEqual(await violations(page), []);
    await close();
  });
});
