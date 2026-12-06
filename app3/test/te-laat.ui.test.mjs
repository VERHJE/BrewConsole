import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedLog } from './seed.ts';

// Review 6 dec 2026, stap 3: te laat getikt. Een seintje rond de verwachte eindtijd, de vraag na een late tik, Stop als
// "gelukt maar te laat", en een gestopte kop in het logboek alsnog afronden.
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let app, json;
before(async () => { app = await startApp(); ({ json } = await seedLog(8)); });
after(async () => { await app.close(); });

const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

/** Vangt de signalen op (zoals in signalen.ui.test.mjs), zonder echt geluid. */
const SPY = () => {
  window.__cueLog = [];
  window.AudioContext = class {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() { return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  };
};

/** Het voorbeeldlogboek (8 koppen, dus een geleerde verwachte eindtijd), een nieuw zetsel, en door tot na de laatste giet. */
async function toLastPour() {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(SPY);
  await importLog(page, app.base, json);
  await page.clock.install({ time: new Date('2026-12-07T07:00:00Z') });
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.startbar button');
  await page.click('.startbar button');
  await page.waitForSelector('.timer .clock');
  const id = decodeURIComponent(page.url().split('#/timer/')[1]);
  await page.click('button:text-is("Start")');
  for (let i = 0; i < 30 && !(await page.locator('button:has-text("Alles doorgelopen")').count()); i++) {
    await page.clock.fastForward(10_000);
    const erdoor = page.locator('button:text-is("Doorgelopen")');
    if (await erdoor.count()) await erdoor.click({ timeout: 3000 }).catch(() => {});
  }
  await page.waitForSelector('button:has-text("Alles doorgelopen")');
  return { page, errors, id };
}

/** Loopt door tot de verwachte eindtijd begint, en tot hij voorbij is. */
async function untilHint(page, late) {
  const sel = late ? '.tendhint.late' : '.tendhint:not(.late)';
  for (let i = 0; i < 60 && !(await page.locator(sel).count()); i++) await page.clock.runFor(5_000);
  await page.waitForSelector(sel);
}

test('te laat getikt: een seintje als de verwachte eindtijd begint en voorbij is, daarna "Was hij nu pas klaar?" met een schatting', async () => {
  const { page, errors, id } = await toLastPour();
  await untilHint(page, false);
  assert.match(await page.locator('.tendhint').innerText(), /^Verwacht klaar tussen \d:\d\d en \d:\d\d: kijk of het bed droog is\.$/);
  await untilHint(page, true);
  assert.equal(await page.locator('.tendhint').innerText(), 'Later dan verwacht. Is het bed al droog? Tik dan op “Alles doorgelopen”.');
  const cues = await page.evaluate(() => window.__cueLog);
  assert.equal(cues.filter(c => c === 'check').length, 2, JSON.stringify(cues));
  // Nog een halve minuut later pas getikt.
  await page.clock.runFor(30_000);
  await page.click('button:has-text("Alles doorgelopen")');
  await page.waitForSelector('.latetap');
  assert.match(await page.locator('.latetap').innerText(), /Later klaar dan verwacht[\s\S]*Verwacht tussen \d:\d\d en \d:\d\d, getikt op \d:\d\d\. Was hij echt pas toen klaar, of tikte je later\?/);
  assert.ok(await page.locator('a:has-text("Proeven")').count(), 'proeven kan altijd');
  assert.deepEqual(await axe(page), []);
  await page.click('.latetap button:has-text("Eerder, ik tikte te laat")');
  await page.fill('input[name=endestimate]', 'ongeveer');
  await page.click('.latetap button:text-is("Opslaan")');
  await page.waitForSelector('.latetap .err[role=alert]');
  assert.match(await page.locator('.latetap .err').innerText(), /^Vul een tijd in tussen 0:30 en \d:\d\d/);
  await page.fill('input[name=endestimate]', '3:30');
  await page.click('.latetap button:text-is("Opslaan")');
  await page.waitForSelector('.latetap', { state: 'detached' });
  assert.equal(await page.locator('.timer .endcheck').innerText(), 'Te laat getikt; geschat klaar rond 3:30. De molen leert hier niet van.');
  assert.match(await page.locator('.timer .clock').innerText(), /^~3:30/);
  // In het logboek: de geschatte tijd, en dezelfde uitleg.
  await page.goto(app.base + '#/logboek/' + encodeURIComponent(id));
  await page.waitForSelector('.numbers');
  assert.match(await page.locator('.numbers').innerText(), /~3:30\s*klaar na \(geschat\)/i);
  assert.match(await page.locator('.endcheck-log').innerText(), /geschat klaar rond 3:30/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('"Ja, toen pas klaar" houdt de getikte tijd; de vraag komt niet terug', async () => {
  const { page, errors, id } = await toLastPour();
  await untilHint(page, true);
  await page.clock.runFor(30_000);
  await page.click('button:has-text("Alles doorgelopen")');
  await page.waitForSelector('.latetap');
  await page.click('.latetap button:has-text("Ja, toen pas klaar")');
  await page.waitForSelector('.latetap', { state: 'detached' });
  assert.match(await page.locator('.timer .endcheck').innerText(), /^verwacht \d:\d\d–\d:\d\d · \d+ s later$/);
  await page.goto(app.base + '#/logboek');
  await page.goto(app.base + '#/timer/' + encodeURIComponent(id));
  await page.waitForSelector('.timer .endcheck');
  assert.equal(await page.locator('.latetap').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Stop na de laatste giet: "Gelukt, ik tikte te laat" en "Weet ik niet" rondt af zonder eindtijd voor de molen; daarna proeven', async () => {
  const { page, errors } = await toLastPour();
  await page.click('button:text-is("Stop")');
  await page.waitForSelector('.stopchoice');
  assert.match(await page.locator('.stopchoice').innerText(), /Is de kop wel gezet en tikte je alleen te laat\?/);
  assert.equal(await page.getAttribute('button:text-is("Stop")', 'aria-expanded'), 'true');
  assert.deepEqual(await axe(page), []);
  await page.click('.stopchoice button:has-text("Gelukt, ik tikte te laat")');
  await page.waitForSelector('.stopchoice input[name=endestimate]');
  await page.click('.stopchoice button:has-text("Weet ik niet")');
  await page.waitForSelector('a:has-text("Proeven")');
  assert.equal(await page.locator('.timer .endcheck').innerText(), 'Te laat getikt; de echte eindtijd is onbekend. De molen leert hier niet van.');
  assert.equal(await page.locator('.latetap').count(), 0, 'al beantwoord');
  await page.click('a:has-text("Proeven")');
  await page.waitForSelector('.proeven .progress');
  assert.ok(!(await page.locator('.peyebrow').innerText()).includes('klaar in'), 'geen eindtijd als die onbekend is');
  assert.deepEqual(errors, []);
  await page.close();
});

test('gestopt: in het logboek bovenaan, en daar alsnog afronden en proeven', async () => {
  const { page, errors, id } = await toLastPour();
  await page.clock.runFor(60_000);
  await page.click('button:text-is("Stop")');
  await page.click('.stopchoice button:has-text("Echt stoppen")');
  await page.waitForSelector('.stopnote');
  await page.click('.stopnote a');
  await page.waitForSelector('.logdetail .banner .latefinish');
  assert.match(await page.locator('.logdetail .banner').innerText(), /Je stopte dit zetsel na \d:\d\d\. Was de kop wel gezet/);
  await page.goto(app.base + '#/logboek');
  await page.waitForSelector('.stopped');
  assert.match(await page.locator('.stopped').innerText(), /Gestopt, maar misschien wel gezet[\s\S]*gestopt na \d:\d\d/);
  assert.deepEqual(await axe(page), []);
  await page.click('.stopped a.item');
  await page.waitForSelector('.logdetail .banner .latefinish');
  assert.deepEqual(await axe(page), []);
  await page.click('button:has-text("Tijd weet ik niet, toch proeven")');
  await page.waitForSelector('.proeven .progress');
  assert.match(page.url(), new RegExp(`#/proeven/${encodeURIComponent(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  await page.goto(app.base + '#/logboek');
  await page.waitForSelector('.logrow');
  assert.equal(await page.locator('.stopped').count(), 0, 'afgerond: niet meer bij de gestopte koppen');
  assert.deepEqual(errors, []);
  await page.close();
});
