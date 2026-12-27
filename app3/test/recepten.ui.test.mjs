// Het recept op Vandaag: de keuzes onder Aanpassen (V60 en Chemex, kop, recept, filter), de stappen met de aanwijzingen uit de bron, en
// hoe zeker het recept is. Vandaag en de timer zelf staan in vandaag.ui.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open as openPage, violations, pick, start, until, closeSheet } from './helpers.mjs';
import { seedLog, SEED_BEAN } from './seed.ts';

let app, json;
before(async () => { app = await startApp(); json = (await seedLog(8)).json; });
after(async () => { await app.close(); });

const open = (rest = {}) => openPage(app, '#/zetten', { json, at: '2026-11-05T12:00:00Z', wait: '.n-vandaag .n-toneel.klaar', ...rest });
const sheet = async (page, name) => { await page.click(`button:text-is("${name}")`); await page.waitForSelector('.n-blad'); return page.locator('.n-blad').innerText(); };
const recipe = page => page.locator('.n-recept').innerText();
const values = async page => (await page.locator('.n-waarden dd').allInnerTexts()).map(t => parseFloat(t.replace(',', '.')));
const choice = (page, text) => page.click(`.n-keuze button:text-is("${text}")`);
/** Per giet in het blad Stappen: de hoeveelheid met de handeling, en alles wat eronder staat. */
const pours = page => page.locator('.n-gieten li').allInnerTexts();

describe('recepten', { concurrency: 4 }, () => {
  test('de nieuwste zak staat klaar; "Geen zak" blijft een bewuste keuze, ook na herladen', async () => {
    const { page, close } = await open();
    assert.equal(await page.locator('h1').innerText(), SEED_BEAN);
    await sheet(page, 'Aanpassen');
    assert.match(await page.locator('.n-zakken [aria-pressed=true]').innerText(), new RegExp(SEED_BEAN));
    await page.click('.n-zakken button:has-text("Geen zak")');
    await closeSheet(page);
    // de keuze wordt na het tekenen opgeslagen: wacht daarop voordat we herladen
    await page.waitForFunction(() => (localStorage.getItem('brewconsole.zetten') ?? '').includes('"noBean":true'));
    await page.reload();
    await page.waitForSelector('.n-vandaag h1:text-is("Zonder zak")');
    await close();
  });

  test('kop: grenzen per brouwer, een onbruikbare maat geeft uitleg, een komma mag en er komt nooit NaN te staan', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    const cup = page.locator('input[name=cup]');
    assert.match(await page.locator('#a-kop').innerText(), /200 tot 420 g/);
    await cup.fill('600');
    assert.equal(await page.locator('#a-kopfout').innerText(), 'Kies tussen 200 en 420 g.');
    await cup.fill('abc');
    assert.equal(await cup.inputValue(), 'abc');
    assert.match(await page.locator('#a-kopfout').innerText(), /Vul een getal in/);
    await cup.fill('240,4');
    assert.equal(await page.locator('#a-kopfout').count(), 0);
    await cup.blur();
    assert.equal(await cup.inputValue(), '240');
    await cup.fill('');
    assert.notEqual(await cup.inputValue(), '0');
    await cup.fill('420');
    assert.equal(await page.locator('button[aria-label=Groter]').isDisabled(), true, 'plus staat uit op de bovengrens');
    await closeSheet(page);
    const [dose, water] = await values(page);
    assert.ok(water / dose >= 13 && water / dose <= 18, `V60 420 g: 1:${(water / dose).toFixed(1)}`);
    // Chemex met 2 koppen (680 g) en terug naar de V60: de kop schuift naar 420 g (review 17 nov, R1).
    await sheet(page, 'Aanpassen');
    await choice(page, 'Chemex'); await choice(page, '2 koppen');
    assert.equal(await cup.inputValue(), '680');
    await choice(page, 'V60');
    assert.equal(await cup.inputValue(), '420');
    await close();
  });

  test('een maat buiten het bereik op Vandaag: uitleg in plaats van een recept, en geen Start', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    await page.fill('input[name=cup]', '600');
    await closeSheet(page);
    assert.match(await page.locator('.n-melding[role=alert]').innerText(), /tussen 200 en 420 gram/);
    assert.equal(await page.locator('button:text-is("Start met gieten")').count(), 0);
    assert.deepEqual(await violations(page), []);
    await close();
  });

  test('Chemex: portie kiezen, een eigen recept per portie, en de lijst met recepten volgt de brouwer', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    assert.equal(await page.locator('.n-keuze button:text-is("2 koppen")').count(), 0, 'V60: geen porties');
    assert.equal(await page.locator('button:text-is("Welk recept past?")').count(), 0);
    await choice(page, 'Chemex'); await choice(page, '1 kop');
    assert.equal(await page.locator('.n-keuze button:text-is("1 kop")').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('select[name=filter]').count(), 0, 'het filter is alleen voor de V60');
    // Eigen recepten eerst, de V60-technieken in een eigen groep; sinds 26 dec 2026 twee recepten van Hoffmann.
    assert.ok((await page.locator('select[name=technique] > option').allInnerTexts()).some(o => /Chemex Stumptown/.test(o)));
    assert.deepEqual(await page.locator('select[name=technique] optgroup option:has-text("Hoffmann")').evaluateAll(os => os.map(o => o.value)), ['hoffmann_ultimate', 'hoffmann_one_cup']);
    assert.deepEqual(await violations(page), []);
    await closeSheet(page);
    assert.match(await recipe(page), /Chemex Howell/);
    assert.match(await page.locator('.n-cijfer').innerText(), /^17\s/);
    await sheet(page, 'Aanpassen'); await choice(page, '2 koppen'); await closeSheet(page);
    assert.match(await recipe(page), /Chemex Barefoot/);
    assert.equal(await page.locator('.n-let:has-text("V60-techniek")').count(), 0, 'geen V60-melding bij een Chemex-recept');
    assert.match(await sheet(page, 'Stappen'), /Vooraf[\s\S]*Spoel het filter/);
    await closeSheet(page);
    await pick(page, { technique: 'chemex_stumptown' });
    assert.match(await recipe(page), /Chemex Stumptown/);
    await sheet(page, 'Stappen'); assert.equal((await pours(page)).length, 3); await closeSheet(page);
    // Terug naar de V60: de Chemex-keuze valt weg.
    await sheet(page, 'Aanpassen'); await choice(page, 'V60');
    assert.equal(await page.locator('select[name=technique] option:has-text("Chemex")').count(), 0);
    assert.equal(await page.inputValue('select[name=technique]'), '');
    await closeSheet(page);
    assert.match(await recipe(page), /V60, kop van/); assert.doesNotMatch(await recipe(page), /Chemex/);
    await close();
  });

  test('keuzehulp voor de Chemex: per recept de smaak met bron, en met één tik gekozen', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    await choice(page, 'Chemex');
    await page.click('button:text-is("Welk recept past?")');
    await page.waitForSelector('dialog.guide[open]');
    assert.equal(await page.locator('.guide-list li').count(), 9);
    assert.match(await page.locator('.guide-list li:has-text("Barefoot")').innerText(), /10\/10/);
    assert.match(await page.locator('.guide-list li:has-text("Ox Coffee")').innerText(), /Geen bron zegt iets over de smaak/);
    assert.deepEqual(await violations(page), []);
    await page.click('.guide-list li:has-text("Barefoot") button');
    assert.equal(await page.locator('dialog.guide[open]').count(), 0);
    assert.equal(await page.inputValue('select[name=technique]'), 'chemex_barefoot');
    await closeSheet(page);
    assert.match(await recipe(page), /Barefoot/);
    await close();
  });

  test('Hoffmann Ultimate: vooraf, per giet de aanwijzing uit de bron, en daarna; de timer noemt dezelfde grammen', async () => {
    const { page, close } = await open();
    await pick(page, { technique: 'hoffmann_ultimate' });
    const text = await sheet(page, 'Stappen');
    assert.match(text, /Vooraf[\s\S]*Spoel het filter[\s\S]*kuiltje/);
    assert.match(text, /Na de laatste giet[\s\S]*3:30/);
    const steps = await pours(page);
    assert.equal(steps.length, 3);
    assert.match(steps[0], /^0:00[\s\S]*, swirl[\s\S]*twee keer de dosis[\s\S]*Daarna: Swirl de V60\./);
    assert.doesNotMatch(steps[0], /spiraal/, 'de bron noemt geen patroon');
    assert.doesNotMatch(steps[1], /Daarna:/, 'na giet 2 niets te doen');
    assert.match(steps[2], /^1:15[\s\S]*, roeren[\s\S]*langzamer[\s\S]*met de klok mee/);
    const target = /tot (\d+) g/.exec(steps[1])[1];
    assert.notEqual(target, '300', 'het getal van dit recept, niet de 300 g van de bron (review 26 dec 2026)');
    assert.deepEqual(await violations(page), []);
    await closeSheet(page);
    await start(page);
    assert.match(await page.locator('.n-timer').innerText(), /Pak je ketel/);
    await page.clock.runFor(3500);
    await until(page, 50);
    assert.equal(await page.locator('.n-groot').innerText(), target);
    assert.match(await page.locator('.n-straks').innerText(), new RegExp(`In ongeveer 30 seconden tot ${target} g\\.`));
    // Het blad met de stappen wijst aan waar je bent; dat staat er ook in woorden.
    await page.click('.n-straks');
    assert.equal(await page.locator('.n-gieten li.past').count(), 1);
    assert.match(await page.locator('.n-gieten li.now').innerText(), /Nu:/);
    await closeSheet(page);
    await close();
  });

  test('Hoffmann voor één kop: vijf gieten, de molen verzetten eerst, en één eindtijd die past bij de hoeveelheid', async () => {
    const { page, close } = await open();
    await pick(page, { technique: 'hoffmann_one_cup' });
    assert.match(await recipe(page), /Hoffmann \(1 kop\)/);
    const click = /^(\d+)/.exec(await page.locator('.n-cijfer').innerText())[1];
    const text = await sheet(page, 'Stappen');
    const first = `Zet de molen op klik ${click} \\(vorige kop: \\d+\\)\\.`;
    assert.match(text, new RegExp(`Vooraf\\s+${first}`));
    assert.doesNotMatch(text, /Spoel|kuiltje/, 'geen stappen die de bron niet noemt');
    const steps = await pours(page);
    assert.deepEqual(steps.map(s => /, swirl/.test(s)), [true, false, false, false, true]);
    assert.match(steps[1], /Wacht dan tot 1:10/);
    await closeSheet(page);
    const why = await sheet(page, 'Waarom?');
    assert.match(why, /Klaar rond 3:0\d\./, 'niet "tussen 3:04 en 3:04"');
    assert.match(why, /Doeltijd ongeveer 3:0\d\. Hoffmann houdt 3:00 aan bij 250 g water en 3:30 bij 500 g; bij jouw \d+ g hoort daar 3:0\d bij\./);
    await closeSheet(page);
    await close();
  });

  test('waarom dit recept: hoe zeker het is staat er in gewone taal, en Kasuya uitleggen is geen waarschuwing', async () => {
    const { page, close } = await open();
    await pick(page, { technique: 'kasuya_46' });
    assert.equal(await page.locator('.n-let').count(), 0);
    const text = await sheet(page, 'Waarom?');
    assert.match(text, /Klaar tussen \d:\d\d en \d:\d\d\./);
    assert.match(text, /De dosis ligt tussen [\d,]+ en [\d,]+ g\./);
    assert.match(text, /doel-TDS\) komt tussen [\d,]+ en [\d,]+ %\./);
    assert.match(text, /Goed om te weten[\s\S]*Kasuya: giet pas/);
    assert.deepEqual(await violations(page), []);
    await close();
  });

  test('de app kiest per koffie: kop 1 en 2 zijn twee recepten die erbij passen, daarna beslissen je sterren; steeds met de reden erbij', async () => {
    // De voorbeeldzak is licht gebrand, washed en bloemig: Wendelboe staat daar vooraan, dan Hoffmann.
    const cases = [
      [0, /^Wendelboe pour-over\nV60, kop van \d+ g\npast bij deze koffie/, /Waarom Wendelboe pour-over\?\s+Wendelboe pour-over voor de eerste kop van deze koffie\. Licht gebrand, washed en bloemig/],
      [1, /^Hoffmann \(1 kop\)\nV60, kop van \d+ g\nom te vergelijken/, /Hoffmann \(1 kop\) voor de tweede kop van deze koffie/],
      [6, /^[^\n]+\nV60, kop van \d+ g\n(gekozen op je sterren|om te vergelijken)/, /Je gaf het bij deze koffie gemiddeld [\d,]+ sterren|Je hebt het nog geen sterren gegeven/]
    ];
    for (const [cups, line, why] of cases) {
      const { page, close } = await open({ json: (await seedLog(cups, { techniques: ['wendelboe', 'hoffmann_one_cup'] })).json });
      assert.match(await recipe(page), line);
      assert.match(await sheet(page, 'Waarom?'), why);
      assert.deepEqual(await violations(page), []);
      await closeSheet(page);
      assert.match(await sheet(page, 'Aanpassen'), /De eerste twee koppen van een koffie zijn twee recepten die erbij passen\. Daarna kiest de app op je sterren\./);
      await closeSheet(page);
      await pick(page, { technique: 'rao' });
      assert.match(await recipe(page), /^Rao Spin\nV60, kop van \d+ g\nzelf gekozen/);
      await close();
    }
  });

  test('doel: onder de keuze staat wat het met dit recept doet', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    await page.selectOption('select[name=technique]', 'kasuya_46');
    await page.selectOption('select[name=goal]', 'bright');
    const blad = page.locator('.n-blad');
    assert.match(await blad.innerText(), /Kasuya begint met een grotere eerste giet\. Zijn je koppen vlak/);
    await page.selectOption('select[name=technique]', 'hoffmann_ultimate');
    assert.match(await blad.innerText(), /Wat meer koffie en een klik grover, even sterk\./);
    await page.selectOption('select[name=goal]', 'rich');
    assert.match(await blad.innerText(), /Rond en vol verandert alleen het recept van Kasuya 4:6, dit recept niet\./);
    // Het recept zelf: met helder en fris meer koffie en eerder klaar, met de reden onder "Waarom?".
    await page.selectOption('select[name=goal]', '');
    await closeSheet(page);
    const [plain] = await values(page);
    await pick(page, { technique: 'hoffmann_ultimate', goal: 'bright' });
    const [bright] = await values(page);
    assert.ok(bright > plain * 1.03 && bright < plain * 1.07, `${plain} → ${bright} g`);
    const why = await sheet(page, 'Waarom?');
    assert.match(why, /Doeltijd ongeveer \d:\d\d\. Hoffmann houdt 3:00 aan bij 250 g water en 3:30 bij 500 g/);
    assert.match(why, /Doel helder en fris: [\d,]+ g koffie in plaats van [\d,]+ g, en een klik grover dan een gewone kop/);
    await close();
  });

  test('filter: kiezen, terugzien bij de kop, en een melding zonder getal als het papier wisselt', async () => {
    const { page, close } = await open();
    await sheet(page, 'Aanpassen');
    const note = page.locator('.n-blad .n-uitleg:has-text("Je vorige kop gebruikte")');
    assert.match(await page.locator('.n-vinkjes').innerText(), /haalt de app dat zelf uit je proefnotities/);
    await page.selectOption('select[name=filter]', { label: 'Cafec TH-3' });
    assert.equal(await note.count(), 0, 'geen melding bij de eerste keer');
    await closeSheet(page);
    await start(page);
    const id = page.url().split('#/timer/')[1];
    await page.goto(`${app.base}#/logboek/${id}`);
    await page.waitForSelector('.n-eenkop');
    assert.match(await page.locator('.n-feiten').innerText(), /Filter\s+Cafec TH-3/);
    await page.goto(app.base + '#/zetten');
    await page.waitForSelector('.n-vandaag');
    await sheet(page, 'Aanpassen');
    assert.equal(await page.locator('select[name=filter] option:checked').innerText(), 'Cafec TH-3', 'je keuze blijft staan');
    await page.selectOption('select[name=filter]', { label: 'Hario V60-papier' });
    const text = await note.innerText();
    assert.match(text, /Cafec TH-3/);
    assert.doesNotMatch(text.replace('Cafec TH-3', ''), /\d/);
    await page.selectOption('select[name=filter]', { label: 'Niet bijhouden' });
    assert.equal(await note.count(), 0);
    await close();
  });
});
