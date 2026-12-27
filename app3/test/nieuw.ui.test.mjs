// Herbouw stap 1 (docs/ontwerp/v60.md): Vandaag en de nieuwe timer in de browser, met de schakelaar terug naar de oude schermen.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog, BROWSER } from './helpers.mjs';
import { seedLog, seedSeries, SEED_BEAN } from './seed.ts';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const PHONE = { width: 390, height: 844 };
let app, log;
before(async () => { [app, log] = await Promise.all([startApp({ ontwerp: 'nieuw' }), seedLog(4, { roastDate: '2026-09-25' })]); });
after(async () => { await app.close(); });

/** Een pagina op een vast moment, met `json` in het logboek, op Vandaag. Verzamelt fouten en CSP-schendingen. */
async function open({ json = log.json, at = '2026-10-05T07:30:00Z', viewport = PHONE, ...rest } = {}) {
  const context = await app.browser.newContext({ viewport, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', serviceWorkers: 'block', ...rest });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(at) });
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.n-vandaag .n-toneel.klaar');
  return { page, errors, close: () => context.close() };
}
async function violations(page) {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  assert.ok(r.passes.length > 8, 'axe moet echt regels hebben uitgevoerd');
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}
const pick = async (page, { technique, method }) => {
  await page.click('button:has-text("Aanpassen")');
  if (method) await page.click(`.n-keuze button:text-is("${method}")`);
  if (technique) await page.selectOption('select[name=technique]', technique);
  await page.click('.n-bladkop button');
  await page.waitForSelector('.n-blad', { state: 'detached' });
};
const start = async page => { await page.click('button:has-text("Start met gieten")'); await page.waitForSelector('.n-timer'); };
const task = page => page.locator('.n-doe').innerText();
const clockSec = async page => { const [m, s] = (await page.locator('.n-klok').innerText()).split(':').map(Number); return m * 60 + s; };
/** Laat de nagebootste klok lopen tot de timer op `sec` staat. */
async function until(page, sec) {
  // Doorspoelen, niet elke tik van de klok afspelen: de timer rekent toch alles uit de tijd van dit moment.
  for (let i = 0; i < 12; i++) { const left = sec - await clockSec(page); if (left <= 0) return; await page.clock.fastForward(left * 1000); await page.clock.runFor(300); }
  assert.fail(`timer kwam niet op ${sec} s`);
}

// Elke test heeft een eigen venster met een eigen klok, dus ze kunnen naast elkaar.
describe('nieuw ontwerp', { concurrency: 3 }, () => {

test('hele stroom: Vandaag, aftellen, Hoffmann in drie gieten, klaar, proeven', async () => {
  const { page, errors, close } = await open();
  assert.equal(await page.locator('h1').innerText(), SEED_BEAN);
  assert.match(await page.locator('.n-kop').innerText(), /10 dagen na branding/);
  await pick(page, { technique: 'hoffmann_ultimate' });
  assert.match(await page.locator('.n-recept').innerText(), /Hoffmann Ultimate V60[\s\S]*kop van 250 g/);
  assert.match(await page.locator('.n-cijfer').innerText(), /klik op de molen/);
  await start(page);
  // Eerst tellen we af; de klok staat nog op 0.
  assert.equal(await task(page), 'Pak je ketel');
  assert.equal(await page.locator('nav').count(), 0, 'geen menu tijdens het zetten');
  await page.clock.runFor(3500);
  assert.equal(await task(page), 'Giet tot');
  assert.equal(await page.locator('.n-onder').innerText(), 'gram');
  await until(page, 14); assert.equal(await task(page), 'Swirl de V60');
  await until(page, 30); assert.equal(await task(page), 'Wacht');
  await until(page, 60); assert.match(await page.locator('.n-onder').innerText(), /^gram, nog \d+ seconden$/);
  // Herladen midden in een kop: dezelfde klok.
  const before = await clockSec(page);
  await page.reload();
  await page.waitForSelector('.n-timer .n-toneel.klaar');
  const after = await clockSec(page);
  assert.ok(after >= before && after < before + 15, `${before} s werd ${after} s`); // de nagebootste klok loopt tijdens het laden gewoon door
  await page.click('button:has-text("Pauze")');
  const paused = await clockSec(page);
  await page.clock.runFor(30_000);
  assert.equal(await clockSec(page), paused, 'pauze zet de klok stil');
  await page.click('button:has-text("Verder")');
  await until(page, 215); // de bron noemt 3:30
  assert.equal(await task(page), 'Is het bed droog?');
  await page.click('button:text-is("Doorgelopen")');
  await page.waitForSelector('.k-done');
  await page.click('a:has-text("Proeven")');
  await page.waitForSelector('.n-proef h1:text-is("Hoe was hij?")');
  assert.equal(await page.locator('html').getAttribute('data-ontwerp'), 'nieuw', 'ook Proeven is het nieuwe ontwerp');
  assert.deepEqual(errors, []);
  await close();
});

test('Kasuya: wachten op doorlopen, vroeg tikken en terugdraaien', async () => {
  const { page, errors, close } = await open();
  await pick(page, { technique: 'kasuya_46' });
  await start(page);
  await page.clock.runFor(3200);
  await until(page, 25);
  await page.click('button:text-is("Al droog")');
  await page.click('button:text-is("Toch niet droog")');
  await page.waitForSelector('button:text-is("Al droog")');
  await until(page, 60);
  assert.equal(await task(page), 'Is het bed bijna droog?');
  const said = await page.locator('.n-lijn .tag').textContent();
  await page.click('button:text-is("Doorgelopen")');
  await page.waitForSelector('.k-pour');
  assert.notEqual(await page.locator('.n-lijn .tag').textContent(), said, 'pas na de tik gaat het gewicht omhoog');
  assert.match(await page.locator('.n-tijd-nu').innerText(), /Giet 2 van 5/);
  assert.deepEqual(errors, []);
  await close();
});

test('annuleren tijdens het aftellen: terug op Vandaag, zonder open kop', async () => {
  const { page, close } = await open();
  await start(page);
  await page.clock.runFor(1000);
  await page.click('button:has-text("Annuleren")');
  await page.waitForSelector('.n-vandaag');
  await page.clock.runFor(5000);
  assert.equal(await page.locator('.n-regel.open').count(), 0);
  await close();
});

test('een lopende kop: Vandaag wijst terug naar de timer; stoppen vraagt eerst', async () => {
  const { page, close } = await open();
  await start(page);
  await page.clock.runFor(8000);
  await page.goto(app.base + '#/zetten');
  await page.click('.n-regel.open a:has-text("Naar de timer")');
  await page.waitForSelector('.n-timer');
  await page.click('button:has-text("Stop")');
  assert.equal(await page.locator('.n-blad h2').innerText(), 'Stoppen?');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.n-blad', { state: 'detached' });
  await page.click('button:has-text("Stop")');
  await page.click('button:has-text("Echt stoppen")');
  await page.waitForSelector('.k-stopped');
  await page.click('a:has-text("Naar Vandaag")');
  await page.waitForSelector('.n-vandaag');
  assert.equal(await page.locator('.n-regel.open').count(), 0);
  await close();
});

test('te laat getikt: de vraag komt meteen, en een schatting komt met een golfje bij de tijd', async () => {
  // Alleen met eigen koppen van dit recept is er een verwachting met een marge, en dus een "te laat".
  const { page, close } = await open({ json: (await seedLog(4, { techniques: ['hoffmann_ultimate'] })).json });
  await pick(page, { technique: 'hoffmann_ultimate' });
  await start(page);
  await page.clock.runFor(3200);
  await until(page, 420);
  await page.click('button:text-is("Doorgelopen")');
  await page.waitForSelector('.n-blad h2:has-text("Later klaar dan verwacht")');
  assert.deepEqual(await violations(page), []);
  await page.click('button:has-text("Eerder, ik tikte te laat")');
  await page.fill('input[name=endestimate]', '3:20');
  await page.click('.n-blad button:has-text("Opslaan")');
  await page.waitForSelector('.n-blad', { state: 'detached' });
  assert.equal(await page.locator('.n-klok').innerText(), '~3:20');
  await close();
});

test('sterren voor de vorige kop: pas na Bewaar in het logboek, met een kwart ster', async () => {
  const seed = await seedLog(2);
  // De laatste kop nog niet geproefd.
  const last = seed.events.filter(e => e.kind === 'tasting').at(-1);
  const { exportLog } = await import('../src/core/backup.ts');
  const { page, close } = await open({ json: exportLog(seed.events.filter(e => e !== last), Date.UTC(2026, 9, 3)), at: '2026-10-03T07:30:00Z' });
  assert.match(await page.locator('.n-regel.sterren').innerText(), /Hoe was gisteren\?/);
  await page.locator('.n-sterren input').fill('4.25');
  await page.click('button:has-text("Bewaar 4,25")');
  await page.waitForSelector('.n-regel:has-text("Bewaard.")');
  await page.goto(app.base + '#/logboek/' + last.data.brewId);
  await page.waitForSelector('.n-eenkop [role=img][aria-label="4,25 van 5 sterren"]');
  await close();
});

// 27 dec 2026: een scherm luisterde pas na zijn eerste beeld naar het logboek. Wat er precies in dat moment bewaard werd, bleef onzichtbaar.
test('bewaren en meteen doortikken: het volgende scherm weet het al', async () => {
  const seed = await seedLog(2), last = seed.events.filter(e => e.kind === 'tasting').at(-1);
  const { exportLog } = await import('../src/core/backup.ts');
  const { page, close } = await open({ json: exportLog(seed.events.filter(e => e !== last), Date.UTC(2026, 9, 3)), at: '2026-10-03T07:30:00Z' });
  await page.locator('.n-sterren input').fill('4.25');
  await page.waitForSelector('button:has-text("Bewaar 4,25")');
  // De klok staat stil, dus het nieuwe scherm is getekend maar luistert nog niet; intussen komt het opslaan klaar.
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  await page.evaluate(to => { [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Bewaar')).click(); location.hash = to; }, '#/logboek/' + last.data.brewId);
  await page.waitForSelector('.n-eenkop');
  await new Promise(r => setTimeout(r, 300));
  await page.clock.runFor(500);
  await page.waitForSelector('.n-eenkop [role=img][aria-label="4,25 van 5 sterren"]');
  await close();
});

test('schakelaar in Voorkeuren: terug naar de oude schermen en weer naar de nieuwe, zonder herladen en erna', async () => {
  const { page, errors, close } = await open();
  assert.equal(await page.locator('html').getAttribute('data-ontwerp'), 'nieuw');
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#0f0e0d');
  await page.click('nav a:has-text("Inzicht")');
  await page.click('.n-instellen a:has-text("Timer en weergave")');
  await page.click('.n-instel input[name=design]');
  // Meteen het oude scherm van dezelfde instelling, met het oude menu.
  await page.waitForSelector('nav.tabbar a:has-text("Meer")');
  assert.equal(await page.locator('input[name=type]').count() > 0, true, 'de lettertypekeuze hoort bij de oude schermen');
  await page.click('nav.tabbar a:has-text("Zetten")');
  await page.waitForSelector('.startbar button');
  assert.equal(await page.locator('html').getAttribute('data-ontwerp'), null);
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#1e3128');
  await page.reload();
  await page.waitForSelector('.startbar button');
  await page.goto(app.base + '#/meer/voorkeuren');
  await page.click('input[name=design]');
  await page.waitForSelector('.n-instel h1:text-is("Timer en weergave")');
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.n-vandaag');
  assert.deepEqual(errors, []);
  await close();
});

test('Chemex: eigen beeld, eigen woorden, portie van 340 g', async () => {
  const { page, errors, close } = await open();
  await pick(page, { method: 'Chemex', technique: 'chemex_howell_cup' });
  assert.match(await page.locator('.n-recept').innerText(), /Chemex, kop van 340 g/);
  await page.click('button:has-text("Stappen")');
  assert.doesNotMatch(await page.locator('.n-blad').innerText(), /V60/);
  await page.click('.n-bladkop button');
  await start(page);
  await page.clock.runFor(8000);
  assert.match(await page.locator('.n-onder').innerText(), /^gram, nog \d+ seconden$/);
  assert.deepEqual(errors, []);
  await close();
});

test('proef om en om: voorstel bekijken, en de lopende proef staat ook bij de timer', async () => {
  const running = (await seedSeries(2)).json;
  const { page, close } = await open({ json: running, at: '2026-12-04T07:30:00Z' });
  await page.click('.n-regel.proef button');
  assert.equal(await page.locator('.n-blad h2').innerText(), 'Proef, kop 3 van 4');
  assert.deepEqual(await violations(page), []);
  await page.click('.n-bladkop button');
  await start(page);
  assert.match(await page.locator('.n-tijd-nu').innerText(), /Proef, kop 3 van 4/);
  await close();
});

test('past op één scherm en heeft geen axe-overtredingen: telefoon, lage telefoon en iPad', { timeout: 120_000 }, async () => {
  const bad = [];
  await Promise.all([PHONE, { width: 375, height: 667 }, { width: 1180, height: 820 }].map(async viewport => {
    const { page, close } = await open({ viewport });
    const name = `${viewport.width}x${viewport.height}`;
    const check = async what => {
      const over = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
      if (over.some(o => o > 0)) bad.push(`${name} ${what}: steekt uit ${over}`);
      // Het zetgerei valt niet over de tekst heen: de knoppen staan volledig in beeld.
      const low = await page.locator('.n-voet :is(button, a)').evaluateAll(els => els.filter(e => e.getBoundingClientRect().bottom > innerHeight).length);
      if (low) bad.push(`${name} ${what}: ${low} knoppen onder de rand`);
      for (const v of await violations(page)) bad.push(`${name} ${what}: ${v}`);
    };
    await check('vandaag');
    await page.click('button:has-text("Aanpassen")'); await check('aanpassen'); await page.click('.n-bladkop button');
    await page.click('button:has-text("Waarom?")'); await check('waarom'); await page.click('.n-bladkop button');
    await pick(page, { technique: 'hoffmann_ultimate' });
    await start(page); await page.clock.runFor(3500); await check('gieten');
    await until(page, 25); await check('wachten');
    await until(page, 150); await check('doorlopen');
    await close();
  }));
  assert.deepEqual(bad, []);
});

test('het zetgerei staat bij elke stap van de timer op dezelfde plek', async () => {
  const { page, close } = await open();
  await pick(page, { technique: 'kasuya_46' });
  await start(page);
  const seen = new Set();
  for (const sec of [0, 4, 20, 60]) { await page.clock.runFor(400); if (sec) await until(page, sec); seen.add(await page.locator('.n-toneel canvas').evaluate(c => [c.style.left, c.style.top, c.style.width].join())); }
  assert.equal(seen.size, 1, [...seen].join(' | '));
  await close();
});

test('eerste start: de welkomstkaart, daarna een recept zonder zak', async () => {
  const context = await app.browser.newContext({ viewport: PHONE }), page = await context.newPage();
  await page.goto(app.base);
  await page.waitForSelector('.nw .welkom');
  assert.deepEqual(await violations(page), []);
  await page.click('button:has-text("Zonder zak beginnen")');
  await page.waitForSelector('.n-toneel.klaar');
  assert.equal(await page.locator('h1').innerText(), 'Zonder zak');
  await context.close();
});

test('minder beweging: geen lopende animaties, en de stap is nog te lezen', async () => {
  const { page, close } = await open({ reducedMotion: 'reduce' });
  await start(page);
  await page.clock.runFor(4000);
  assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a instanceof CSSAnimation && a.playState === 'running').length), 0);
  assert.match(await task(page), /^Giet/);
  await close();
});

test('stem: uit tot je hem aanzet, daarna leest hij de stap voor en onthoudt hij je keuze', async () => {
  const { page, close } = await open();
  await page.addInitScript(() => { window.__sayLog = []; });
  await page.reload();
  await pick(page, { technique: 'hoffmann_ultimate' });
  await start(page);
  await page.clock.runFor(4000);
  assert.deepEqual(await page.evaluate(() => window.__sayLog), []);
  await page.click('button:has-text("Stem uit")');
  await until(page, 30);
  const said = await page.evaluate(() => window.__sayLog);
  assert.match(said[0], /^Giet tot \d+ gram\.$/); assert.match(said.at(-1), /^(Swirl de V60|Wacht)\./);
  await page.reload();
  await page.waitForSelector('button[aria-pressed=true]:has-text("Stem aan")');
  await close();
});

test('offline: ook de beelden en letters van het nieuwe ontwerp komen uit de voorraad', async () => {
  const own = await startApp({ ontwerp: 'nieuw' });
  const context = await own.browser.newContext({ viewport: PHONE }), page = await context.newPage();
  await page.goto(own.base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await own.stopServer();
  if (BROWSER === 'chromium') await context.setOffline(true);
  await page.reload();
  await page.click('button:has-text("Zonder zak beginnen")');
  await page.waitForSelector('.n-toneel.klaar');
  assert.ok(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Hanken Grotesk"') && document.fonts.check('16px Marcellus'); }));
  await context.close();
  await own.close();
});

});
