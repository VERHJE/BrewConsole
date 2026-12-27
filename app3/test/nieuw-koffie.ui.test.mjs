// Herbouw stap 3 (docs/ontwerp/v60.md): Koffie (je zakken), een zak, het logboek, een kop en de formulieren. De oude schermen hebben hun eigen tests.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog, BROWSER } from './helpers.mjs';
import { seedShelf } from './seed.ts';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const PHONE = { width: 390, height: 844 };
let app, seed;
before(async () => { [app, seed] = await Promise.all([startApp({ ontwerp: 'nieuw' }), seedShelf()]); });
after(async () => { await app.close(); });

async function open(hash, { viewport = PHONE, empty = false, ...rest } = {}) {
  const context = await app.browser.newContext({ viewport, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', serviceWorkers: 'block', reducedMotion: 'reduce', hasTouch: true, ...rest });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(12_000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(seed.at) });
  if (!empty) await importLog(page, app.base, seed.json);
  await page.goto(app.base + hash);
  await page.waitForSelector('.nw .n-blz');
  return { page, errors, close: () => context.close() };
}
async function violations(page) {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  assert.ok(r.passes.length > 8, 'axe moet echt regels hebben uitgevoerd');
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}
const bag = name => '#/zakken/' + encodeURIComponent(seed.bean[name]);
const names = page => page.locator('.n-schap b').allInnerTexts();
const hash = page => page.evaluate(() => location.hash);
const closed = page => page.waitForSelector('.n-blad', { state: 'detached' });
const wide = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

describe('nieuw ontwerp: Koffie', { concurrency: 4 }, () => {
  test('schap: de zak van Vandaag groot, de rest ernaast, wat op is eronder; zoeken en filteren', async () => {
    const { page, errors, close } = await open('#/zakken');
    assert.deepEqual(await page.locator('.n-menu a').allInnerTexts(), ['Vandaag', 'Koffie', 'Inzicht']);
    assert.equal(await page.locator('.n-menu [aria-current]').innerText(), 'Koffie');
    assert.match(await page.locator('.n-open').innerText(), /Cederzak[\s\S]*Indonesië[\s\S]*6 dagen na branding[\s\S]*250\s*g over/);
    assert.deepEqual((await names(page)).sort(), ['Aardbeizak', 'Appelzak', 'Jasmijnzak']);
    assert.equal(await page.locator('.n-op a').getAttribute('aria-label'), 'Pruimzak, op');
    assert.deepEqual(await violations(page), []);
    // Zoeken: dan is er geen grote zak meer, alles staat gewoon naast elkaar.
    await page.fill('input[name=zoek]', 'indonesi');
    assert.deepEqual(await names(page), ['Cederzak']);
    assert.equal(await page.locator('.n-open').count() + await page.locator('.n-op').count(), 0);
    assert.match(await page.locator('[role=status]').innerText(), /1 van 4 zakken/);
    await page.fill('input[name=zoek]', 'xyz');
    await page.waitForSelector('.n-leeg:has-text("Geen zak gevonden voor ‘xyz’")');
    await page.fill('input[name=zoek]', '');
    await page.click('button:has-text("Filter")');
    await page.click('.n-blad button:text-is("Favorieten")');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-bladkop button'); await closed(page);
    await page.waitForSelector('.n-leeg:has-text("Geen zak past bij deze filters")');
    await page.click('button:has-text("Toon alles")');
    assert.equal(await page.locator('.n-open').count(), 1);
    assert.deepEqual(errors, []);
    await close();
  });

  test('een zak: verloop met klik, koppen openklappen, bladen, en Terug naar dezelfde plek', async () => {
    const { page, errors, close } = await open('#/zakken');
    await page.fill('input[name=zoek]', 'aardbei');
    await page.click('.n-schap a');
    await page.waitForSelector('.n-zak');
    assert.match(await page.locator('.n-zakkop').innerText(), /Aardbeizak[\s\S]*Colombia, natuurlijk[\s\S]*13 dagen na branding, \d+ g over/);
    assert.match(await page.locator('.n-sterlijn').getAttribute('aria-label'), /^Sterren per kop: kop 1 3,25, .*kop 3 niet geproefd.*kop 8 4,25$/);
    assert.equal(await page.locator('.n-sterlijn circle[fill="none"]').count(), 2, 'niet geproefd: een open rondje');
    assert.match(await page.locator('.n-sterlijn text').last().textContent(), /^klik \d+$/);
    const rows = page.locator('.n-koppen li');
    assert.equal(await rows.count(), 3);
    assert.match(await rows.first().innerText(), /4,25[\s\S]*Kop 8 [\s\S]*klik \d+, klaar in 3:34/);
    assert.match(await rows.nth(1).innerText(), /nog te proeven|niet geproefd/);
    await page.click('button:has-text("Alle 8 koppen")');
    assert.equal(await rows.count(), 8);
    assert.deepEqual(await violations(page), []);
    for (const [row, says] of [['Over deze koffie', /Natuurlijk[\s\S]*1 oktober 2026/], ['Versheid', /De app past het recept niet aan/], ['Past bij je smaak', /Het verandert je recept niet/], ['Meer verloop', /Koffie per kop/]]) {
      await page.click(`.n-lijst button:has-text("${row}")`);
      assert.match(await page.locator('.n-blad').innerText(), says);
      assert.deepEqual(await violations(page), [], row);
      await page.click('.n-bladkop button'); await closed(page);
    }
    await page.click('.n-balkje a:text-is("Terug")');
    await page.waitForSelector('.n-koffie');
    assert.equal(await page.inputValue('input[name=zoek]'), 'aardbei', 'je zoektekst staat er nog');
    await page.click('.n-menu a:has-text("Vandaag")'); await page.waitForSelector('.n-vandaag');
    await page.click('.n-menu a:has-text("Koffie")'); await page.waitForSelector('.n-koffie');
    assert.equal(await page.inputValue('input[name=zoek]'), '', 'via het menu begin je opnieuw');
    assert.deepEqual(errors, []);
    await close();
  });

  test('een zak die op is: blijft te bekijken en kan terug; favoriet en Zet deze koffie', async () => {
    const { page, close } = await open(bag('Aardbeizak'));
    await page.click('button[aria-label="Favoriet"]');
    await page.click('button:has-text("Deze zak is op")');
    await page.waitForSelector('button:text-is("Toch niet op")');
    assert.equal(await page.locator('button:has-text("Zet deze koffie")').count(), 0);
    assert.equal(await page.locator('.n-koppen li').count(), 3, 'je koppen blijven');
    await page.click('button:text-is("Toch niet op")');
    await page.waitForSelector('button[aria-label="Favoriet"][aria-pressed=true]');
    await page.click('button:has-text("Zet deze koffie")');
    await page.waitForSelector('.n-vandaag h1:has-text("Aardbeizak")');
    // Terug vanaf een zak die je op Vandaag aantikte, gaat naar Vandaag.
    await page.click('.n-kop .n-foto'); await page.waitForSelector('.n-zak');
    await page.click('.n-balkje a:text-is("Terug")'); await page.waitForSelector('.n-vandaag');
    await page.goto(app.base + '#/zakken/bestaat-niet');
    await page.waitForSelector('h1:has-text("Deze zak is er niet meer")');
    await close();
  });

  test('formulieren: bewerken en toevoegen eindigen op de zak zelf; zonder branddatum vraagt de zak ernaar', async () => {
    const { page, errors, close } = await open(bag('Appelzak'));
    await page.waitForSelector('.n-vraagt:has-text("Geen branddatum")');
    await page.click('.n-vraagt a:text-is("Invullen")');
    await page.waitForSelector('.n-form input[name=roastDate]');
    assert.equal(await page.locator('nav').count(), 0, 'geen menu tijdens het invullen');
    assert.equal(await page.locator('button:has-text("Archiveren")').count(), 0, 'dat heet nu Deze zak is op, bij de zak zelf');
    assert.deepEqual(await violations(page), []);
    await page.fill('input[name=roastDate]', '2026-10-10');
    await page.click('button:text-is("Opslaan")');
    await page.waitForSelector('.n-zak');
    assert.match(await page.locator('.n-zakkop').innerText(), /Appelzak[\s\S]*4 dagen na branding/);
    assert.equal(await page.locator('.n-vraagt').count(), 0);
    await page.goto(app.base + '#/zakken/nieuw');
    await page.fill('input[name=name]', 'Vijgenzak');
    await page.click('button:text-is("Opslaan")');
    await page.waitForSelector('.n-zak h1:has-text("Vijgenzak")');
    await page.click('button:has-text("Staat er niet op")');
    assert.equal(await page.locator('.n-vraagt').count(), 0);
    await page.goto(app.base + bag('Pruimzak') + '/nieuwe-zak');
    await page.waitForSelector('.n-form h1:has-text("Nieuwe zak")');
    assert.match(await page.locator('.n-form').innerText(), /De koffie komt terug tussen je zakken\./);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(errors, []);
    await close();
  });

  test('logboek: per maand, zoeken, en een gestopte kop alsnog afronden', async () => {
    const { page, close } = await open('#/zakken');
    await page.click('.n-kanten a:text-is("Logboek")');
    await page.waitForSelector('.n-logboek');
    assert.equal(await page.locator('.n-menu [aria-current]').innerText(), 'Koffie');
    assert.match(await page.locator('.n-maand h2').innerText(), /^Oktober 2026\s+10 koppen$/);
    assert.deepEqual(await violations(page), []);
    await page.fill('input[name=zoek]', 'pruim');
    assert.equal(await page.locator('.n-koppen li').count(), 2);
    await page.fill('input[name=zoek]', '');
    await page.click('button:text-is("Verloop")');
    assert.match(await page.locator('.n-blad').innerText(), /Koffie per kop/);
    await page.click('.n-bladkop button'); await closed(page);
    await page.click('.n-gestopt a');
    await page.waitForSelector('.n-afronden');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-afronden button:has-text("Toch afronden")');
    await page.waitForSelector('.n-afronden [role=alert]:has-text("Vul een tijd in")');
    await page.fill('input[name=endclock]', '3:20');
    await page.click('.n-afronden button:has-text("Toch afronden")');
    await page.waitForSelector('.n-proef h1'); // dan meteen proeven
    await close();
  });

  test('een kop: oordeel, recept, vergelijken, verwijderen en terug naar de zak', async () => {
    const { page, errors, close } = await open(bag('Aardbeizak'));
    await page.click('.n-koppen a');
    await page.waitForSelector('.n-eenkop');
    assert.equal(await page.locator('.n-sterbeeld').getAttribute('aria-label'), '4,25 van 5 sterren');
    assert.match(await page.locator('.n-zakkop').innerText(), /Kop 8,/);
    assert.match(await page.locator('.n-cijfers').innerText(), /koffie[\s\S]*water[\s\S]*klik[\s\S]*3:34[\s\S]*klaar/);
    assert.doesNotMatch(await page.locator('.n-gezet').innerText(), /·/);
    assert.deepEqual(await violations(page), []);
    await page.click('button:text-is("Stappen")');
    assert.match(await page.locator('.n-blad').innerText(), /Gieten/);
    await page.click('.n-bladkop button'); await closed(page);
    await page.click('button:has-text("Vergelijken met een andere kop")');
    await page.click('.n-blad .n-koppen li:nth-child(2) a');
    await page.waitForSelector('.n-naast');
    assert.ok(await page.locator('.n-naast .anders').count() > 0, 'wat anders was springt eruit');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-balkje a:text-is("Terug")'); await page.waitForSelector('.n-eenkop');
    await page.click('button:has-text("Kop verwijderen")');
    await page.click('button:text-is("Echt verwijderen")');
    await page.waitForSelector('.n-zak');
    assert.equal(await hash(page), bag('Aardbeizak'));
    await page.click('button:has-text("Alle 7 koppen")');
    assert.deepEqual(errors, []);
    await close();
  });

  test('alles past op een klein scherm, een liggende telefoon en een iPad', async () => {
    const last = async page => page.locator('.n-koppen a').first().getAttribute('href');
    for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1180, height: 820 }]) {
      const { page, close } = await open(bag('Aardbeizak'), { viewport });
      const cup = await last(page);
      for (const to of ['#/zakken', bag('Aardbeizak'), '#/logboek', cup, bag('Aardbeizak') + '/bewerken']) {
        await page.goto(app.base + to); await page.waitForSelector('.nw .n-blz'); await page.waitForTimeout(60);
        assert.ok(await wide(page) <= 0, `${to} is op ${viewport.width} niet breder dan het scherm`);
      }
      if (viewport.width === 1180) {
        await page.goto(app.base + '#/logboek');
        assert.match(await page.locator('aside').innerText(), /Verloop van alle koppen/);
        assert.equal(await page.locator('button:text-is("Verloop")').count(), 0, 'het staat er al naast');
      }
      await close();
    }
  });

  test('nog niets: een lege plank en een leeg logboek wijzen de weg', async () => {
    const { page, close } = await open('#/zakken', { empty: true });
    assert.deepEqual(await violations(page), []);
    assert.equal(await page.locator('.n-leeg a').getAttribute('href'), '#/zakken/nieuw');
    await page.click('.n-kanten a:text-is("Logboek")');
    await page.waitForSelector('.n-leeg a:has-text("Zet je eerste kop")');
    await close();
  });

  // 26 dec 2026: een tik in de halve seconde na het wisselen van scherm viel weg. Hier dus mét beweging, en meteen na de eerste tik.
  test('een tik tijdens het wisselen van scherm gaat niet verloren', async () => {
    const { page, close } = await open('#/zakken', { reducedMotion: 'no-preference' });
    if (BROWSER === 'chromium') await page.evaluate(() => { window.busy = 0; const go = document.startViewTransition.bind(document); document.startViewTransition = f => { const t = go(f); window.busy++; const done = () => { window.busy--; }; t.finished.then(done, done); return t; }; });
    const middle = async sel => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    let during = 0;
    for (let i = 0; i < 3; i++) {
      await page.waitForSelector('.n-open'); await page.waitForTimeout(700);
      await page.touchscreen.tap(...await middle('.n-open'));
      await page.waitForSelector('.n-zakkop .n-foto', { state: 'attached' }); await page.waitForTimeout(60);
      if (await page.evaluate(() => window.busy > 0)) during++;
      await page.touchscreen.tap(...await middle('.n-zakkop .n-foto')); // de foto beweegt zelf
      await page.waitForSelector('.n-blad[open]');
      await page.click('.n-bladkop button'); await closed(page);
      await page.touchscreen.tap(...await middle('.n-balkje a'));
      await page.waitForSelector('.n-koffie');
    }
    if (BROWSER === 'chromium') assert.ok(during > 0, 'minstens één tik viel echt in een overgang');
    await close();
  });
});
