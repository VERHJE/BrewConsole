// Herbouw stap 4 (docs/ontwerp/v60.md): Inzicht (molen, smaak, waardering) en de instellingen eronder. De oude schermen van Meer hebben hun eigen tests.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedInzicht } from './seed.ts';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const PHONE = { width: 390, height: 844 };
let app, seed;
before(async () => { [app, seed] = await Promise.all([startApp({ ontwerp: 'nieuw' }), seedInzicht()]); });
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
const row = (page, label) => page.locator(`.n-lijst li:has-text("${label}") > *`);
const wide = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const sheet = async (page, label, title) => { await row(page, label).click(); await page.waitForSelector(`.n-blad h2:text-is("${title}")`); return page.locator('.n-blad').innerText(); };
const shut = async page => { await page.keyboard.press('Escape'); await page.waitForSelector('.n-blad', { state: 'detached' }); };

describe('nieuw ontwerp: Inzicht en instellingen', { concurrency: 4 }, () => {
  test('per onderwerp één zin met een beeld: proef, molen, smaak en waardering', async () => {
    const { page, errors, close } = await open('#/meer');
    assert.equal(await page.locator('.n-menu [aria-current]').innerText(), 'Inzicht');
    const heads = (await page.locator('.n-les h2').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
    assert.equal(heads[0], 'Er loopt een proef met een ander recept');
    assert.match(heads[1], /^Eén klik grover loopt ongeveer \d+ % sneller door$/);
    assert.equal(heads[2], 'Fruit haal je er goed uit, bloemen mis je nog vaak');
    assert.equal(heads[3], 'Gemiddeld geef je 4,1 van de 5 sterren');
    assert.match(await page.locator('.n-stappen').innerText(), /2 van 4 koppen gezet/);
    // De beelden zeggen in woorden hetzelfde; de keuze van het recept wisselt de grafiek.
    const line = () => page.locator('.n-molenlijn').getAttribute('aria-label'), first = await line();
    assert.match(first, /^Klik en doorlooptijd van \d+ koppen, van klik 7 /);
    assert.match(await page.locator('.n-wiel.maat').getAttribute('aria-label'), /fruitig 10 van 10, bloemig 0 van 10/);
    const other = page.locator('.n-soorten[aria-label="Recept in de grafiek"] [aria-pressed=false]').first(), name = await other.innerText();
    await other.click();
    await page.waitForSelector(`.n-soorten [aria-pressed=true]:text-is("${name}")`);
    assert.notEqual(await line(), first);
    assert.match(await page.locator('.n-verschil').innerText(), /Gewassen[\s\S]*\+0,\d\d[\s\S]*Natuurlijk[\s\S]*−0,\d\d/);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(errors, []);
    await close();
  });

  test('de bladen: grafiek in cijfers, eindtijd, per smaak, notities en wat je invulde', async () => {
    const { page, errors, close } = await open('#/meer');
    assert.match(await sheet(page, 'Uitleg bij de grafiek', 'Klik en doorlooptijd'), /8 van de 10 koppen[\s\S]*Klik\s+Doorlopen\s+Verwacht[\s\S]*\d:\d\d tot \d:\d\d/);
    assert.deepEqual(await violations(page), []); await shut(page);
    const said = await row(page, 'Verwachte eindtijd').innerText(), n = /(\d+) van (\d+) klopte/.exec(said);
    assert.ok(n, said);
    assert.match(await sheet(page, 'Verwachte eindtijd', 'Verwachte eindtijd'), new RegExp(`${n[1]} van je laatste ${n[2]} koppen`));
    assert.match(await page.locator('.n-eindlijn').getAttribute('aria-label'), new RegExp(`^Van ${n[2]} koppen: ${n[1]} op tijd`));
    assert.deepEqual(await violations(page), []); await shut(page);
    assert.match(await sheet(page, 'Per smaak', 'Per smaak'), /Fruitig\s+merk je op\s+10 van 10 keer herkend[\s\S]*Bloemig\s+mis je vaak\s+0 van 10 keer herkend/);
    assert.deepEqual(await violations(page), []); await shut(page);
    assert.match(await sheet(page, 'Notities van de zak', 'Notities van de zak'), /Deze herken je vaak: .*aardbei[\s\S]*jasmijn\s+\d+ keer nee/);
    assert.deepEqual(await violations(page), []); await shut(page);
    assert.match(await sheet(page, 'Wat er nog aan miste', 'Wat je invulde bij het proeven'), /Meer fruit\s+5[\s\S]*Vlak\s+5[\s\S]*Levendig\s+5/);
    assert.deepEqual(await violations(page), []); await shut(page);
    assert.deepEqual(errors, []);
    await close();
  });

  test('nulpunt: net nagekeken staat meteen in de lijst en na herladen nog', async () => {
    const { page, close } = await open('#/meer');
    assert.match(await row(page, 'Nulpunt van de molen').innerText(), /12 dagen geleden/);
    await sheet(page, 'Nulpunt van de molen', 'Nulpunt van de molen');
    await page.click('.n-blad button:has-text("Net nagekeken")');
    await page.waitForSelector('.n-blad', { state: 'detached' });
    assert.match(await row(page, 'Nulpunt van de molen').innerText(), /vandaag/);
    await page.reload();
    await page.waitForSelector('.n-lijst li:has-text("Nulpunt van de molen"):has-text("vandaag")');
    await close();
  });

  test('water aanpassen: Opslaan pas als er iets te bewaren is, en Terug brengt je waar je was', async () => {
    const { page, errors, close } = await open('#/meer');
    await page.click('.n-boventitel button:has-text("Instellen")');
    assert.match(await row(page, 'Water').innerText(), /alkaliniteit 95, aan de hoge kant/);
    await row(page, 'Water').scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    assert.ok(y > 300, `Instellen staat onderaan (${y})`);
    await row(page, 'Water').click();
    await page.waitForSelector('.n-instel h1:text-is("Water")');
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.locator('.n-menu').count(), 0, 'hier staat Opslaan onderaan');
    const save = page.locator('button:text-is("Opslaan")');
    assert.equal(await save.isDisabled(), true);
    assert.deepEqual(await violations(page), []);
    await page.selectOption('select[name=dilution]', '1:1');
    assert.match(await page.locator('.resultcard').innerText(), /48 mg\/L CaCO3|47,5 mg\/L CaCO3/);
    await save.click();
    await page.waitForSelector('.banner:has-text("Opgeslagen.")');
    assert.equal(await save.isDisabled(), true);
    await page.click('a:text-is("Terug")');
    await page.waitForSelector('.n-inzicht');
    assert.match(await row(page, 'Water').innerText(), /alkaliniteit 48, goed/);
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 3, 'de lijst staat waar je hem verliet');
    assert.deepEqual(errors, []);
    await close();
  });

  test('timer en weergave: stem en geluid gelden meteen, en staan zo in de lijst', async () => {
    const { page, errors, close } = await open('#/meer/voorkeuren');
    assert.equal(await page.locator('input[name=type]').count(), 0, 'het nieuwe ontwerp heeft zijn eigen letters');
    assert.deepEqual(await violations(page), []);
    await page.locator('input[name=voice]').check();
    await page.locator('input[name=cueSound]').uncheck();
    await page.click('a:text-is("Terug")');
    await page.waitForSelector('.n-lijst li:has-text("Timer en weergave"):has-text("geluid uit, stem aan")');
    assert.equal(await page.evaluate(() => localStorage.getItem('brewconsole.stem')), '1');
    assert.deepEqual(errors, []);
    await close();
  });

  test('back-up: herinnering op Inzicht, en na het maken is die weg', async () => {
    const { page, errors, close } = await open('#/meer');
    assert.match(await page.locator('.n-inzicht .n-vraagt').innerText(), /nog geen back-up/);
    await page.click('a:has-text("Back-up maken")');
    await page.waitForSelector('.n-instel h1:text-is("Back-up")');
    assert.deepEqual(await violations(page), []);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('.n-instel button:has-text("Back-up maken")')]);
    assert.match(file.suggestedFilename(), /\.json$/);
    await page.click('a:text-is("Terug")');
    await page.waitForSelector('.n-lijst li:has-text("Back-up"):has-text("vandaag")');
    assert.equal(await page.locator('.n-inzicht .n-vraagt').count(), 0);
    for (const [label, h1] of [['Synchroniseren', 'Synchroniseren'], ['Over deze app', 'Over deze app']]) {
      await row(page, label).click();
      await page.waitForSelector(`.n-instel h1:text-is("${h1}")`);
      assert.deepEqual(await violations(page), []);
      await page.click('a:text-is("Terug")');
      await page.waitForSelector('.n-inzicht');
    }
    assert.deepEqual(errors, []);
    await close();
  });

  test('zonder koppen: uitleg in plaats van lege grafieken, instellen kan wel', async () => {
    const { page, errors, close } = await open('#/meer', { empty: true });
    assert.match(await page.locator('.n-leeg').innerText(), /Na een paar koppen/);
    assert.equal(await page.locator('.n-les').count(), 0);
    assert.equal(await page.locator('.n-vraagt').count(), 0, 'niets om te bewaren, dus geen herinnering');
    assert.deepEqual(await page.locator('.n-instellen li').allInnerTexts().then(xs => xs.map(x => x.replace(/\s+/g, ' ').trim())), ['Water nog niet ingevuld', 'Timer en weergave geluid aan, stem uit', 'Back-up nog niet gemaakt', 'Synchroniseren staat uit', 'Over deze app versie en privacy']);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(errors, []);
    await close();
  });

  test('klein scherm en iPad: niets steekt uit, op de iPad twee kolommen', async () => {
    const small = await open('#/meer', { viewport: { width: 320, height: 568 } });
    for (const h of ['#/meer', '#/meer/water', '#/meer/voorkeuren', '#/meer/gegevens', '#/meer/sync', '#/meer/over']) {
      await small.page.goto(app.base + h); await small.page.waitForSelector('.nw .n-blz h1');
      assert.equal(await wide(small.page), 0, h);
    }
    await small.close();
    const pad = await open('#/meer', { viewport: { width: 1180, height: 820 } });
    const box = async sel => pad.page.locator(sel).first().boundingBox();
    const [l, r, s] = [await box('.n-links'), await box('.n-rechterkant'), await box('.n-instellen')];
    assert.ok(r.x > l.x + l.width, 'smaak staat naast de molen');
    assert.ok(Math.abs(r.y - l.y) < 2 && Math.abs(s.x - l.x) < 2 && s.y > l.y + l.height, 'instellen onder de molen');
    assert.equal(await wide(pad.page), 0);
    await pad.close();
  });
});
