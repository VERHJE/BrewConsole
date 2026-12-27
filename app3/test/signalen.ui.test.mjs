// Signalen van de timer (geluid en trillen), het seintje rond de verwachte eindtijd, en te laat tikken (review 6 dec 2026, stap 3).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, pick, start, until, violations } from './helpers.mjs';
import { seedLog } from './seed.ts';

let app, json;
before(async () => { app = await startApp(); json = (await seedLog(8)).json; });
after(async () => { await app.close(); });

/** Vangt signalen, tonen en trillingen op, zonder echt geluid; `prefs` staat al in localStorage. */
const SPY = prefs => {
  for (const [k, v] of Object.entries(prefs ?? {})) localStorage.setItem(k, v);
  window.__cueLog = []; window.__osc = 0; window.__vib = [];
  navigator.vibrate = p => { window.__vib.push(p); return true; };
  window.AudioContext = class {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  };
};
const spy = page => page.evaluate(() => ({ cues: window.__cueLog, osc: window.__osc, vib: window.__vib.length }));
const brew = async prefs => { const p = await open(app, '#/zetten', { json, at: '2026-12-07T07:00:00Z', wait: '.n-toneel.klaar', init: SPY, initArg: prefs }); await pick(p.page, { technique: 'kasuya_46' }); await start(p.page); await p.page.clock.runFor(3500); return p; };
/** Van net voor de tweede giet (0:45) tot erin, seconde voor seconde. */
const intoSecond = async page => {
  await until(page, 40);
  await page.evaluate(() => { window.__cueLog.length = 0; window.__osc = 0; window.__vib.length = 0; });
  for (let i = 0; i < 7; i++) await page.clock.runFor(1000);
};
/** Door tot na de laatste giet: Doorgelopen betekent dan "de kop is klaar". */
async function toLastPour(page) {
  const last = async () => (await page.locator('.n-timer.k-drain, .n-timer.k-pour').count()) && /Giet (\d) van \1/.test(await page.locator('.n-tijd-nu').innerText()) && await page.locator('.k-drain').count();
  for (let i = 0; i < 60 && !(await last()); i++) {
    await page.clock.fastForward(5_000); await page.clock.runFor(300);
    const tap = page.locator('.k-hold button:text-is("Doorgelopen")');
    if (await tap.count()) await tap.click({ timeout: 3000 }).catch(() => {});
  }
  await page.waitForSelector('.k-drain');
}
const under = page => page.locator('.n-onder').innerText();
/** Loopt door tot de regel onder de opdracht past bij `re`. */
const untilUnder = async (page, re) => { for (let i = 0; i < 80 && !re.test(await under(page)); i++) await page.clock.runFor(3_000); assert.match(await under(page), re); };
const tooLate = async page => { await toLastPour(page); await untilUnder(page, /^Later dan verwacht/); await page.clock.runFor(30_000); await page.click('button:text-is("Doorgelopen")'); await page.waitForSelector('.n-blad .latetap'); };

describe('signalen en te laat tikken', { concurrency: 4 }, () => {
  test('voor een giet drie tikjes, dan het giet-signaal met geluid; alleen de giet trilt', async () => {
    const { page, close } = await brew();
    await intoSecond(page);
    const { cues, osc, vib } = await spy(page);
    assert.deepEqual(cues.slice(0, 3), ['tick', 'tick', 'tick'], JSON.stringify(cues));
    assert.ok(['pour', 'hold'].includes(cues[3]), JSON.stringify(cues));
    assert.ok(osc >= 5, 'er is geluid gemaakt');
    assert.equal(vib, 1);
    await close();
  });

  test('geluid en trillen uit: stil, en de timer loopt gewoon', async () => {
    const { page, close } = await brew({ 'brewconsole.cueSound': '0', 'brewconsole.cueVibrate': '0' });
    await intoSecond(page);
    const { cues, osc, vib } = await spy(page);
    assert.ok(cues.length >= 4, JSON.stringify(cues));
    assert.deepEqual([osc, vib], [0, 0]);
    await close();
  });

  test('instellingen: geluid en trillen apart uit te zetten, met een testknop; de keuze blijft', async () => {
    const { page, close } = await open(app, '#/meer/voorkeuren', { init: SPY });
    assert.deepEqual(await page.locator('input[role=switch]').evaluateAll(els => els.map(e => [e.name, e.checked])), [['cueSound', true], ['voice', false], ['cueVibrate', true]]);
    await page.click('button[name=cueTest]');
    const { osc, vib } = await spy(page);
    assert.ok(osc >= 2 && vib === 1);
    await page.uncheck('input[name=cueSound]');
    await page.reload();
    await page.waitForSelector('input[name=cueSound]');
    assert.equal(await page.isChecked('input[name=cueSound]'), false);
    assert.equal(await page.isChecked('input[name=cueVibrate]'), true);
    assert.deepEqual(await violations(page), []);
    await close();
  });

  test('te laat getikt: een seintje als de verwachte tijd begint en voorbij is, daarna de vraag, en een schatting die de molen niet gebruikt', async () => {
    const { page, close } = await brew();
    const id = page.url().split('#/timer/')[1];
    await toLastPour(page);
    await untilUnder(page, /^Verwacht klaar tussen \d:\d\d en \d:\d\d\.$/);
    assert.equal(await page.locator('.n-doe').innerText(), 'Is het bed droog?');
    await untilUnder(page, /^Later dan verwacht\. Tik zodra het bed droog is\.$/);
    const { cues } = await spy(page);
    assert.equal(cues.filter(c => c === 'check').length, 2, JSON.stringify(cues));
    await page.clock.runFor(30_000);
    await page.click('button:text-is("Doorgelopen")');
    await page.waitForSelector('.n-blad .latetap');
    assert.match(await page.locator('.n-blad').innerText(), /Later klaar dan verwacht[\s\S]*Verwacht tussen \d:\d\d en \d:\d\d, getikt op \d:\d\d\. Was hij echt pas toen klaar, of tikte je later\?/);
    assert.deepEqual(await violations(page), []);
    await page.click('.latetap button:text-is("Eerder, ik tikte te laat")');
    await page.fill('input[name=endestimate]', 'ongeveer');
    await page.click('.latetap button:text-is("Opslaan")');
    assert.match(await page.locator('.latetap .err[role=alert]').innerText(), /^Vul een tijd in tussen 0:30 en \d:\d\d/);
    await page.fill('input[name=endestimate]', '3:30');
    await page.click('.latetap button:text-is("Opslaan")');
    await page.waitForSelector('.n-blad', { state: 'detached' });
    const note = 'Te laat getikt; geschat klaar rond 3:30. De molen leert hier niet van.';
    assert.equal(await page.locator('.n-afloop p').first().innerText(), note);
    assert.equal(await page.locator('.n-klok').innerText(), '~3:30');
    await page.goto(app.base + '#/logboek/' + id);
    await page.waitForSelector('.n-eenkop');
    assert.match(await page.locator('.n-cijfers').innerText(), /~3:30/);
    assert.ok((await page.locator('.n-gezet').innerText()).includes(note));
    await close();
  });

  test('Ja, toen pas klaar: de getikte tijd blijft staan en de vraag komt niet terug', async () => {
    const { page, close } = await brew();
    const id = page.url().split('#/timer/')[1];
    await tooLate(page);
    // Eerst sluiten: de vraag blijft bereikbaar onder de tijd.
    await page.click('.n-bladkop button');
    await page.click('button:text-is("Tijd controleren")');
    await page.click('.latetap button:text-is("Ja, toen pas klaar")');
    await page.waitForSelector('.n-blad', { state: 'detached' });
    assert.match(await page.locator('.n-afloop p').first().innerText(), /^Verwacht \d:\d\d–\d:\d\d, \d+ s later\.$/);
    await page.goto(app.base + '#/logboek');
    await page.goto(app.base + '#/timer/' + id);
    await page.waitForSelector('.k-done');
    assert.equal(await page.locator('.n-blad, button:text-is("Tijd controleren")').count(), 0);
    await close();
  });

  test('Stop na de laatste giet: gelukt maar te laat getikt, zonder te weten wanneer; proeven kan gewoon', async () => {
    const { page, close } = await brew();
    await toLastPour(page);
    await page.click('button:text-is("Stop")');
    assert.match(await page.locator('.n-blad').innerText(), /Is de kop wel gezet en tikte je alleen te laat\?/);
    assert.deepEqual(await violations(page), []);
    await page.click('.n-blad button:text-is("Gelukt, ik tikte te laat")');
    await page.click('.n-blad button:text-is("Weet ik niet")');
    await page.waitForSelector('.k-done');
    assert.equal(await page.locator('.n-afloop p').first().innerText(), 'Te laat getikt; de echte eindtijd is onbekend. De molen leert hier niet van.');
    assert.equal(await page.locator('.n-blad, button:text-is("Tijd controleren")').count(), 0, 'al beantwoord');
    await page.click('a:text-is("Proeven")');
    await page.waitForSelector('.n-proef h1');
    assert.doesNotMatch(await page.locator('.n-proef header').innerText(), /klaar in|\d:\d\d/, 'geen eindtijd als die onbekend is');
    await close();
  });

  test('echt gestopt: vanaf de timer naar het logboek, en daar alsnog afronden', async () => {
    const { page, close } = await brew();
    const id = page.url().split('#/timer/')[1];
    await toLastPour(page);
    await page.click('button:text-is("Stop")');
    await page.click('.n-blad button:text-is("Echt stoppen")');
    await page.click('.k-stopped a:text-is("Rond hem in het logboek alsnog af")');
    await page.waitForSelector('.n-afronden');
    assert.deepEqual(await violations(page), []);
    await page.click('button:text-is("Tijd weet ik niet, toch proeven")');
    await page.waitForSelector('.n-proef h1');
    assert.ok(page.url().endsWith('#/proeven/' + id));
    await page.goto(app.base + '#/logboek');
    await page.waitForSelector('.n-koppen a');
    assert.equal(await page.locator('.n-gestopt').count(), 0, 'afgerond: niet meer bij de gestopte koppen');
    await close();
  });
});
