// Alle schermen op de toestellen waarvoor de app gemaakt is: niets steekt uit, elk tikdoel is minstens 44 × 44 punten, de bediening van
// Vandaag en de timer staat in beeld, en axe vindt geen overtredingen. Chromium met de maat van het toestel, geen Safari.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, closeSheet, start, violations } from './helpers.mjs';
import { seedInzicht, seedShelf } from './seed.ts';

const DEVICES = [
  ['klein 320', 320, 568], ['iPhone SE', 375, 667], ['iPhone 14', 390, 844], ['iPhone 11 Pro Max', 414, 896], ['iPhone 11 Pro Max in Safari', 414, 715], ['iPhone 11 Pro Max liggend', 896, 414],
  ['iPad mini staand', 744, 1133], ['iPad 11 staand', 834, 1194], ['iPad 11 liggend', 1194, 834], ['iPad 11 naast een andere app', 600, 834], ['iPad 13 staand', 1032, 1376], ['iPad 13 liggend', 1376, 1032],
  ['laptop', 1470, 956], ['laptop, smal venster', 900, 700]
];
const DESKTOP = /laptop/;
/** Deze maten krijgen ook axe: elke indeling één keer. */
const AXE = new Set(['iPhone 14', 'iPhone 11 Pro Max liggend', 'iPad 11 staand', 'iPad 11 liggend']);

let app, shelf, insight, BEAN;
before(async () => { app = await startApp(); [shelf, insight] = await Promise.all([seedShelf(), seedInzicht()]); BEAN = Object.values(shelf.bean)[0]; });
after(async () => { await app.close(); });

const MEASURE = () => {
  const vw = document.documentElement.clientWidth;
  const desc = el => `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const clipped = el => { for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  const out = [], small = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || !r.width || !r.height || el.closest('.sr-only, details:not([open]) > :not(summary)')) continue;
    if ((r.right > vw + 1 || r.left < -1) && !clipped(el)) out.push(desc(el));
    // Een link midden in een zin mag klein zijn (WCAG 2.5.8); knoppen, velden en losse links niet.
    if (el.matches('button, select, summary, textarea, input:not([type=hidden], [type=checkbox], [type=radio], [type=range]), a[href]:not(p a, li p a, h1 a, dd a, .banner a)') && (r.height < 43.5 || r.width < 43.5)) {
      const hit = parseFloat(getComputedStyle(el, '::after').height) || 0; // het raakvlak kan groter zijn dan wat je ziet
      if (Math.max(r.height, hit) < 43.5 || r.width < 43.5) small.push(`${desc(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
  }
  const buttons = [...document.querySelectorAll('.n-vandaag .n-voet button, .n-timer .n-voet button, .n-timer .n-voet a')].map(b => b.getBoundingClientRect().bottom);
  // Vandaag heeft minstens 560 px hoogte nodig; op een liggende telefoon scrol je naar de knoppen.
  const fits = innerHeight >= 560 || !!document.querySelector('.n-timer');
  return { wide: document.documentElement.scrollWidth - innerWidth, out, small, low: fits ? buttons.filter(b => b > innerHeight + 1).length : 0 };
};

describe('alle schermen', { concurrency: 4 }, () => {
  for (const [name, width, height] of DEVICES) {
    test(`${name} (${width} × ${height})`, async () => {
      const mobile = !DESKTOP.test(name), device = { viewport: { width, height }, hasTouch: mobile, isMobile: mobile };
      const { page, close } = await open(app, '#/zetten', { json: shelf.json, at: shelf.at, wait: '.n-toneel.klaar', ...device }), bad = [];
      const check = async (screen, axe = true) => {
        await page.waitForTimeout(60);
        const m = await page.evaluate(MEASURE);
        if (m.wide > 0 || m.out.length) bad.push(`${screen}: steekt uit (${m.wide} px) ${m.out.slice(0, 3).join('; ')}`);
        if (m.small.length) bad.push(`${screen}: tikdoel te klein: ${m.small.slice(0, 4).join('; ')}`);
        if (m.low) bad.push(`${screen}: ${m.low} knoppen onder de rand`);
        if (axe && AXE.has(name)) bad.push(...(await violations(page, 4)).map(v => `${screen}: ${v}`));
      };
      const go = async (hash, wait = '#main h1') => { await page.goto(app.base + hash); await page.waitForSelector(wait); };
      await check('Vandaag');
      for (const b of ['Aanpassen', 'Stappen', 'Waarom?']) { await page.click(`button:text-is("${b}")`); await page.waitForSelector('.n-blad'); await check(`blad ${b}`); await closeSheet(page); }
      const cup = JSON.parse(shelf.json).events.findLast(e => e.kind === 'tasting').data.brewId;
      for (const [screen, hash] of [['Koffie', '#/zakken'], ['Zak', '#/zakken/' + encodeURIComponent(BEAN)], ['Bewerken', `#/zakken/${encodeURIComponent(BEAN)}/bewerken`], ['Nieuwe zak', `#/zakken/${encodeURIComponent(BEAN)}/nieuwe-zak`], ['Zak toevoegen', '#/zakken/nieuw'],
        ['Logboek', '#/logboek'], ['Kop', '#/logboek/' + encodeURIComponent(cup)], ['Proeven', '#/proeven/' + encodeURIComponent(cup)], ['Water', '#/meer/water'], ['Timer instellen', '#/meer/voorkeuren'], ['Back-up', '#/meer/gegevens'], ['Synchroniseren', '#/meer/sync'], ['Over', '#/meer/over']]) { await go(hash); await check(screen); }
      await go('#/zetten', '.n-toneel.klaar');
      await start(page);
      await check('timer, aftellen', false);
      await page.clock.runFor(3500); await page.clock.fastForward(20_000); await page.clock.runFor(300);
      await check('timer, gieten');
      await close();
      const two = await open(app, '#/meer', { json: insight.json, at: '2026-12-07T09:00:00Z', ...device });
      const m = await two.page.evaluate(MEASURE);
      if (m.wide > 0 || m.out.length || m.small.length) bad.push(`Inzicht: ${m.wide} px, ${[...m.out, ...m.small].slice(0, 4).join('; ')}`);
      if (AXE.has(name)) bad.push(...(await violations(two.page)).map(v => `Inzicht: ${v}`));
      await two.close();
      assert.deepEqual(bad, []);
    });
  }
});

/** Linkerkant, rechterkant en breedte van het eerste zichtbare element, in hele punten. */
const box = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), width: Math.round(r.width) }; });

describe('de iPad heeft een eigen indeling', { concurrency: 4 }, () => {
  test('rechtop: de hele breedte met ruime marges, vier zakken op een rij en een groter kliknummer', async () => {
    const { page, close } = await open(app, '#/zetten', { json: shelf.json, at: shelf.at, wait: '.n-toneel.klaar', viewport: { width: 834, height: 1194 } });
    assert.equal((await box(page, '.n-vandaag .n-knop')).left, 46);
    assert.equal((await box(page, '.n-vandaag .n-knop')).right, 834 - 46);
    assert.ok(await page.locator('.n-cijfer .n-metaal').evaluate(e => parseFloat(getComputedStyle(e).fontSize)) >= 180);
    await page.goto(app.base + '#/zakken'); await page.waitForSelector('.n-schap a');
    assert.equal(await page.locator('.n-schap').first().evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length), 4);
    await close();
  });

  test('liggend: formulieren in twee kolommen, op de telefoon onder elkaar', async () => {
    for (const [viewport, beside] of [[{ width: 1194, height: 834 }, true], [{ width: 390, height: 844 }, false]]) {
      const { page, close } = await open(app, '#/zakken/nieuw', { json: shelf.json, at: shelf.at, viewport });
      const beide = async (a, b) => { const [x, y] = [await box(page, a), await box(page, b)]; assert.equal(y.left > x.right, beside, `${a} naast ${b} bij ${viewport.width}`); };
      await beide('.photo-field', '[name=name]');
      await beide('[name=roaster]', '[name=country]');
      await page.goto(app.base + '#/meer/water'); await page.waitForSelector('.resultcard');
      await beide('.panel', '.resultcard');
      await close();
    }
  });

  test('liggend: de kaart van een kop eindigt op de marge, en de gietlijn begint onder de getallen', async () => {
    const cup = JSON.parse(shelf.json).events.findLast(e => e.kind === 'tasting').data.brewId;
    const { page, close } = await open(app, '#/logboek/' + encodeURIComponent(cup), { json: shelf.json, at: shelf.at, viewport: { width: 1194, height: 834 }, wait: '.n-gezet .n-lijn svg' });
    const page46 = await box(page, '.n-balkje .n-link'), card = await box(page, '.n-gezet .n-voet');
    assert.equal(1194 - card.right, page46.left, 'links en rechts dezelfde marge');
    const number = await box(page, '.n-cijfers dd'), axis = await box(page, '.n-gezet .n-lijn text:not(.g)');
    assert.ok(Math.abs(number.left - axis.left) <= 2, `${number.left} en ${axis.left}`);
    await close();
  });
});
