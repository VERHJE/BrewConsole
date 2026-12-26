// Herbouw stap 2 (docs/ontwerp/v60.md): Proeven op één scherm. Het oude scherm heeft zijn eigen tests (proeven, proef-om-en-om).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog, BROWSER } from './helpers.mjs';
import { seedSeries } from './seed.ts';
import { exportLog } from '../src/core/backup.ts';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const PHONE = { width: 390, height: 844 };
let app;
before(async () => { app = await startApp({ ontwerp: 'nieuw' }); });
after(async () => { await app.close(); });

/** Een logboek waarin de laatste kop (met een doel en een vorige kop) nog niet geproefd is. `series`: zoveel koppen van een proef om en om. */
async function untasted(series = 0) {
  const { events } = await seedSeries(series), last = events.filter(e => e.kind === 'tasting').at(-1);
  return { json: exportLog(events.filter(e => e !== last), last.at + 600_000), id: last.data.brewId, at: last.at + 600_000 };
}
async function open(seed, { viewport = PHONE, ...rest } = {}) {
  const context = await app.browser.newContext({ viewport, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', serviceWorkers: 'block', reducedMotion: 'reduce', hasTouch: true, ...rest });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(12_000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(seed.at) });
  await importLog(page, app.base, seed.json);
  await page.goto(app.base + '#/proeven/' + encodeURIComponent(seed.id));
  await page.waitForSelector('.n-proef h1');
  return { page, errors, close: () => context.close() };
}
async function violations(page, min = 8) {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  assert.ok(r.passes.length > min, 'axe moet echt regels hebben uitgevoerd');
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}
const choose = (page, group, text) => page.click(`[role=group][aria-label="${group}"] button:text-is("${text}")`);
const chosen = (page, group) => page.locator(`[role=group][aria-label="${group}"] [aria-pressed=true]`).allInnerTexts();
const starValue = page => page.inputValue('.n-sterren input');
/** Een punt in de rij sterren: 3,5 = midden in de vierde ster. */
const starPoint = async (page, v) => { const b = await page.locator('.n-sterren').boundingBox(); return [b.x + (b.width * (Math.floor(v) * 34.5 + (v % 1) * 32)) / 170, b.y + b.height / 2]; };
const save = page => page.click('.n-proefvoet button:text-is("Bewaren")');

describe('nieuw ontwerp: proeven', { concurrency: 4 }, () => {
  test('alles op één scherm: invullen, bewaren, terug op Vandaag, en in het logboek weer aan te passen', async () => {
    const seed = await untasted(), { page, errors, close } = await open(seed);
    assert.equal(await page.locator('nav').count(), 0, 'geen menu tijdens het proeven');
    assert.match(await page.locator('header').innerText(), /Proefzak, klaar in 3:25/);
    await page.touchscreen.tap(...await starPoint(page, 3.5));
    assert.match(await page.locator('header').innerText(), /4 van 5/);
    await page.click('[aria-label="Sterkte"] button[aria-label="Iets slap"]');
    await choose(page, 'Zuur', 'Levendig');
    await choose(page, 'Afdronk', 'Zoet en schoon'); await choose(page, 'Afdronk', 'Hol');
    await choose(page, 'Naast de vorige kop', 'Beter');
    assert.equal(await page.locator('[aria-label="Wat miste je?"]').count(), 0, 'die vraag komt pas als je doel niet gehaald is');
    await choose(page, 'Haalde je je doel?', 'Bijna');
    await choose(page, 'Wat miste je?', 'Meer fruit');
    await save(page);
    await page.waitForSelector('.n-vandaag .n-regel:has-text("Bewaard.")');
    // Terug via het logboek: alles staat er weer, en Bewaren brengt je terug naar die kop.
    const log = `#/logboek/${encodeURIComponent(seed.id)}`;
    await page.goto(app.base + log);
    await page.click('a:has-text("Proeven aanpassen")');
    await page.waitForSelector('.n-proef h1');
    assert.equal(await starValue(page), '4');
    assert.deepEqual([await chosen(page, 'Zuur'), await chosen(page, 'Afdronk'), await chosen(page, 'Naast de vorige kop'), await chosen(page, 'Haalde je je doel?'), await chosen(page, 'Wat miste je?')],
      [['Levendig'], ['Zoet en schoon', 'Hol'], ['Beter'], ['Bijna'], ['Meer fruit']]);
    // Naar de smaken is niet gevraagd: dat is nog steeds een blinde vraag.
    await page.click('button:has-text("Ook smaken aantikken")');
    assert.equal(await page.locator('.n-opzak').count(), 0);
    await page.click('.n-bladkop button');
    await choose(page, 'Zuur', 'Scherp');
    await save(page);
    await page.waitForSelector('nav.tabbar');
    assert.equal(await page.evaluate(() => location.hash), log);
    assert.match(await page.locator('#main').innerText(), /Scherp/);
    assert.deepEqual(errors, []);
    await close();
  });

  test('sterren: tikken geeft hele sterren, schuiven kwarten, en omlaag vegen verandert niets', async () => {
    const { page, close } = await open(await untasted(), { viewport: { width: 390, height: 600 } });
    const tap = async v => page.touchscreen.tap(...await starPoint(page, v));
    await tap(3.1); assert.equal(await starValue(page), '4', 'een tik links in de vierde ster is vier sterren');
    await tap(3.9); assert.equal(await starValue(page), '0', 'nog eens op dezelfde ster haalt ze weg');
    await tap(1.5); assert.equal(await starValue(page), '2');
    const drag = async (from, to) => { const [x0, y] = await starPoint(page, from), [x1] = await starPoint(page, to); await page.mouse.move(x0, y); await page.mouse.down(); await page.mouse.move(x1, y, { steps: 8 }); await page.mouse.up(); };
    await drag(1.5, 4.2); assert.equal(await starValue(page), '4.25');
    assert.match(await page.locator('header').innerText(), /4,25 van 5/);
    await drag(4.2, 0.3); assert.equal(await starValue(page), '1', 'minder dan één ster bestaat niet');
    // Met het toetsenbord, en zo ook met een schermlezer.
    await page.locator('.n-sterren input').focus();
    await page.keyboard.press('ArrowRight'); assert.equal(await starValue(page), '1.25');
    if (BROWSER === 'chromium') { // een echte veeg omlaag die op de sterren begint
      const cdp = await page.context().newCDPSession(page), [x, y] = await starPoint(page, 4.5);
      const touch = (type, dx = 0, dy = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - dx, y: y - dy }] });
      await touch('touchStart');
      for (let i = 1; i <= 10; i++) await touch('touchMove', i * 3, i * 9); // schuin, zoals een duim dat doet
      await touch('touchEnd');
      await page.waitForFunction(() => scrollY > 40); // de pagina rolt
      assert.equal(await starValue(page), '1.25');
    }
    await close();
  });

  test('smaken: eerst blind aantikken, pas daarna wat er op de zak staat', async () => {
    const seed = await untasted(), { page, close } = await open(seed);
    await page.click('button:has-text("Ook smaken aantikken")');
    assert.equal(await page.locator('.n-wiel [role=checkbox]').count(), 9);
    assert.doesNotMatch(await page.locator('.n-blad').innerText(), /Jasmijn|Perzik/, 'de zak verklapt nog niets');
    await page.click('.n-wiel [aria-label="fruitig"]');
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', 'geen kader van de browser om het aangetikte blad');
    await page.locator('.n-wiel [aria-label="zuur of gefermenteerd"]').focus(); await page.keyboard.press('Space');
    assert.match(await page.locator('.n-smaken [role=status]').innerText(), /^Fruitig, zuur of gefermenteerd$/);
    assert.deepEqual(await violations(page), []);
    await page.click('button:has-text("Toon wat er op de zak staat")');
    await choose(page, 'Herken je Jasmijn?', 'Een beetje');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-bladkop button');
    await page.click('button:has-text("2 smaken aangetikt")'); await page.click('.n-bladkop button');
    await save(page);
    await page.waitForSelector('.n-vandaag');
    await page.goto(app.base + '#/proeven/' + encodeURIComponent(seed.id));
    await page.click('button:has-text("2 smaken aangetikt")');
    assert.deepEqual(await chosen(page, 'Herken je Jasmijn?'), ['Een beetje']);
    await close();
  });

  test('anders gezet: een komma mag, een onmogelijke waarde houdt het bewaren tegen', async () => {
    const seed = await untasted(), { page, close } = await open(seed);
    await page.touchscreen.tap(...await starPoint(page, 3.5));
    const sheet = () => page.click('button:has-text("Anders gezet?")');
    await sheet();
    await page.locator('input[name=doseG]').pressSequentially('185');
    await page.waitForSelector('.n-fout:has-text("Koffie (g): tussen 5 en 60.")');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-bladkop button');
    await save(page);
    await page.waitForSelector('.n-blad .n-fout'); // het blad komt terug, er is niets bewaard
    await page.fill('input[name=doseG]', ''); await page.locator('input[name=doseG]').pressSequentially('18,5');
    assert.equal(await page.inputValue('input[name=doseG]'), '18,5');
    await page.fill('textarea[name=note]', 'Rustig geschonken');
    await page.click('.n-bladkop button');
    await save(page);
    await page.waitForSelector('.n-vandaag');
    await page.goto(app.base + '#/logboek/' + encodeURIComponent(seed.id));
    await page.waitForSelector('nav.tabbar');
    const text = await page.locator('#main').innerText();
    assert.match(text, /18,5/); assert.match(text, /Rustig geschonken/);
    await close();
  });

  test('Later: zonder invoer meteen weg, met invoer eerst de vraag; leeg bewaren kan niet', async () => {
    const seed = await untasted(), { page, close } = await open(seed);
    await save(page);
    await page.waitForSelector('[role=alert]:has-text("Vul eerst iets in")');
    await choose(page, 'Zuur', 'Vlak');
    assert.equal(await page.locator('[role=alert]').count(), 0);
    await page.click('.n-proefkop button:text-is("Later")');
    await page.waitForSelector('.n-blad h2:text-is("Nog niet bewaard")');
    await page.click('.n-blad a:text-is("Niet bewaren")');
    await page.waitForSelector('.n-vandaag');
    assert.equal(await page.locator('.n-regel:has-text("Bewaard.")').count(), 0);
    await page.goto(app.base + '#/proeven/' + encodeURIComponent(seed.id));
    await page.click('.n-proefkop a:text-is("Later")');
    await page.waitForSelector('.n-vandaag');
    await close();
  });

  test('proef om en om: vergelijking naast de sterren, de uitslag, en het water vastzetten', async () => {
    const { page, errors, close } = await open(await untasted(4));
    assert.match(await page.locator('header .n-let').innerText(), /^Proef om en om, kop 4 van 4: 1 deel kraan, 1 deel demiwater\. De vorige kop: puur kraanwater\.$/);
    assert.equal(await page.locator('.n-vraag h2').first().innerText().then(t => t.split('\n')[0].trim()), 'Naast de vorige kop');
    await page.touchscreen.tap(...await starPoint(page, 3.5));
    await choose(page, 'Naast de vorige kop', 'Beter');
    await save(page);
    await page.waitForSelector('h1:text-is("Uitslag van de proef")');
    assert.match(await page.locator('.n-daarna').innerText(), /1 deel kraan, 1 deel demiwater wint duidelijk/);
    assert.deepEqual(await violations(page, 4), []); // weinig op het scherm, dus weinig regels die gelden
    // Lukt opslaan niet, dan blijft de vraag staan en staat erbij dat het mislukte.
    const best = 'button:text-is("1 deel kraan, 1 deel demiwater was beter (uitslag)")';
    await page.evaluate(() => { window.__put = IDBObjectStore.prototype.put; window.__add = IDBObjectStore.prototype.add; IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = () => { throw new Error('vol'); }; });
    await page.click(best);
    await page.waitForSelector('.n-daarna [role=alert]:has-text("Opslaan is mislukt")');
    assert.equal(await page.locator(best).count(), 1);
    await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; IDBObjectStore.prototype.add = window.__add; });
    await page.click(best);
    await page.waitForSelector('h1:text-is("Je water vast instellen?")');
    await page.click('button:has-text("Zet 1 deel kraan, 1 deel demiwater vast")');
    await page.waitForSelector('.n-vandaag .n-regel:has-text("Bewaard.")');
    assert.equal(await page.locator('.n-regel.proef').count(), 0, 'water is beslist: geen nieuwe waterproef');
    await page.goto(app.base + '#/meer/water');
    await page.waitForSelector('select[name=dilution]');
    assert.equal(await page.inputValue('select[name=dilution]'), '1:1');
    assert.deepEqual(errors, []);
    await close();
  });

  test('proefkop zonder sterren: gezegd na het bewaren, en meteen in te vullen', async () => {
    const { page, close } = await open(await untasted(2));
    await choose(page, 'Zuur', 'Levendig');
    await save(page);
    await page.waitForSelector('.n-daarna:has-text("Voor de uitslag van de proef missen nog je sterren en de vergelijking met de vorige kop.")');
    assert.deepEqual(await violations(page, 4), []);
    await page.click('button:text-is("Nu invullen")');
    assert.deepEqual(await chosen(page, 'Zuur'), ['Levendig'], 'wat je al had staat er nog');
    await page.touchscreen.tap(...await starPoint(page, 3.5));
    await choose(page, 'Naast de vorige kop', 'Beter');
    await save(page);
    await page.waitForSelector('.n-vandaag');
    await close();
  });

  test('past op één telefoonscherm, ook met statusbalk; Bewaren blijft op een laag scherm in beeld; geen axe-overtredingen', async () => {
    const bad = [], seed = await untasted();
    const inset = { top: 59, bottom: 34 }; // een iPhone met Dynamic Island
    await Promise.all([[PHONE], ...(BROWSER === 'chromium' ? [[{ width: 393, height: 852 }, inset]] : []), [{ width: 375, height: 667 }], [{ width: 320, height: 568 }], [{ width: 844, height: 390 }], [{ width: 932, height: 430 }], [{ width: 820, height: 1180 }], [{ width: 1180, height: 820 }]].map(async ([viewport, insets]) => {
      const { page, close } = await open(seed, { viewport }), name = `${viewport.width}x${viewport.height}`;
      if (insets) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }); await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('.n-proef')).paddingTop) > 60); }
      const m = await page.evaluate(() => {
        const r = [...document.querySelectorAll('.n-proefvoet button')].map(e => e.getBoundingClientRect());
        return { x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight, low: r.filter(b => b.bottom > innerHeight).length, small: [...document.querySelectorAll('.n-proef button')].filter(e => e.getBoundingClientRect().height < 44).length };
      });
      if (m.x > 0) bad.push(`${name}: ${m.x} px te breed`);
      if (viewport.height >= 820 && m.y > 0) bad.push(`${name}: ${m.y} px te hoog`);
      if (m.low) bad.push(`${name}: ${m.low} knoppen onder de rand`);
      if (m.small) bad.push(`${name}: ${m.small} knoppen lager dan 44 px`);
      for (const v of await violations(page)) bad.push(`${name}: ${v}`);
      await close();
    }));
    assert.deepEqual(bad, []);
  });

  test('iPad: het wiel staat er meteen naast; niet aangeraakt is niet gevraagd', async () => {
    const seed = await untasted(), { page, close } = await open(seed, { viewport: { width: 1180, height: 820 } });
    assert.equal(await page.locator('.n-rechts .n-wiel').count(), 1);
    await page.touchscreen.tap(...await starPoint(page, 3.5));
    await save(page);
    await page.waitForSelector('.n-vandaag');
    await page.goto(app.base + '#/proeven/' + encodeURIComponent(seed.id));
    await page.waitForSelector('.n-wiel');
    assert.equal(await page.locator('.n-opzak').count(), 0, 'de blinde vraag staat nog open');
    await page.click('button:has-text("Toon wat er op de zak staat")'); // "ik proef er niets van" is ook een antwoord
    await save(page);
    await page.waitForSelector('nav.tabbar');
    await page.goto(app.base + '#/proeven/' + encodeURIComponent(seed.id));
    await page.waitForSelector('.n-opzak');
    await close();
  });
});
