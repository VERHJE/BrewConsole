import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { learnFacts } from '../src/state.ts';
import { chemexClickForDose, currentClickFor, fitGrind, grindPlan, MAX_CLICK_STEP, perClickEffect, predictTail, START_BEYOND_USED, tailObservationsOf } from '../src/grind.ts';
import { averageSwitch, SWITCH_WORLDS } from '../eval/switch-sim.ts';
import { buildRecipe } from '../src/recipe.ts';
import { GRINDER_C3S_PRO, GRIND_PRIORS, GRIND_ROBUST } from '../src/data/grinder.ts';
import { GRIND_SCENARIO, GRIND_WORLDS, engine3Strategy, fixedClick, simulateGrind } from '../eval/grind-sim.ts';
import type { EngineEvent, TechniqueId } from '../src/types.ts';
import type { Clicks, EpochMs, Seconds } from '../src/units.ts';

const AT0 = 1_790_000_000_000;
const BAND = { lo: 170, mid: 210, hi: 250 };
let n = 0;

interface CupOpts { technique?: TechniqueId; water?: number; dose?: number; click?: number | null; bedDry?: number | null; tap?: number | null; abandon?: boolean }
function cup(brewId: string, beanId: string | null, at: number, o: CupOpts = {}): EngineEvent[] {
  const water = o.water ?? 300;
  const { recipe } = buildRecipe({ technique: o.technique ?? 'kasuya_46', method: 'v60', doseG: o.dose ?? 20, waterG: water, ...(o.click === null ? {} : { grindClick: (o.click ?? 16) as Clicks }) });
  const t = (type: 'start' | 'bed_dry' | 'drained' | 'complete' | 'abandon', tSec: number, pourIndex: number | null = null, k = 0): EngineEvent =>
    ({ id: `${brewId}:${type}${k}${n++}`, at: (at + 1 + k) as EpochMs, device: 't', v: 1, kind: 'brew.timer', data: { brewId, type, tSec: tSec as Seconds, pourIndex } });
  const ev: EngineEvent[] = [{ id: `${brewId}:plan`, at: at as EpochMs, device: 't', v: 1, kind: 'brew.plan', data: { brewId, beanId, goal: null, engine: { name: 't', version: '1' }, recipe, trialId: null, legacy: null } }, t('start', 0)];
  const lastIdx = recipe.pours.length - 1;
  if (o.tap != null) ev.push(t('drained', recipe.pours[lastIdx]!.atSec + o.tap, lastIdx, 1));
  if (o.bedDry != null) ev.push(t('bed_dry', o.bedDry, null, 2));
  ev.push(o.abandon ? t('abandon', 30, null, 3) : t('complete', 240, null, 3));
  return ev;
}
const plan = (events: EngineEvent[], over: Partial<Parameters<typeof grindPlan>[1]> = {}, beanId: string | null = 'b') =>
  grindPlan(learnFacts(events), { method: 'v60', technique: 'kasuya_46', beanId, waterG: 300, lastPourAtSec: 160, targetEnd: BAND, ...over });

test('tail: uit de tik van de laatste giet of uit bed droog; afgebroken, zonder klik of onwaarschijnlijk telt niet', () => {
  const obs = tailObservationsOf(learnFacts([
    ...cup('a', 'b', AT0, { bedDry: 230 }),                         // 230 − 160 = 70
    ...cup('b', 'b', AT0 + 1000, { tap: 55, bedDry: 235 }),        // tik gaat voor: 55
    ...cup('c', 'b', AT0 + 2000, { bedDry: 230, abandon: true }),
    ...cup('d', 'b', AT0 + 3000, { bedDry: 230, click: null }),
    ...cup('e', 'b', AT0 + 4000, { bedDry: 162 }),                   // 2 s: onwaarschijnlijk
    ...cup('f', 'b', AT0 + 5000, {})                                 // geen tijd
  ]));
  assert.deepEqual(obs.map(o => [o.brewId, o.tailSec, o.via]), [['a', 70, 'bed_dry'], ['b', 55, 'drained']]);
});
test('zonder data komt het advies uit de natuurkundige verwachting en zegt dat', () => {
  const p = plan([]);
  assert.equal(p.n, 0);
  assert.equal(p.currentClick, GRINDER_C3S_PRO.defaultStartClick);
  assert.equal(p.clickSource, 'default');
  assert.ok(p.warnings.some(w => /natuurkundige verwachting/.test(w)));
  assert.ok(Math.abs(p.predictedTail.mid - GRIND_PRIORS.interceptLn * 0 - 78) < 1);
  assert.equal(p.perClick.learned, false);
});
test('te langzaam geeft een grovere klik (code too_slow), te snel een fijnere', () => {
  const slow = plan([...cup('a', 'b', AT0, { click: 16, bedDry: 160 + 130 }), ...cup('b', 'b', AT0 + 1000, { click: 16, bedDry: 160 + 125 })]);
  assert.equal(slow.code, 'too_slow');
  assert.ok(slow.advice && slow.advice.delta > 0 && slow.advice.delta <= MAX_CLICK_STEP);
  const fast = plan([...cup('a', 'b', AT0, { click: 16, bedDry: 160 + 20 }), ...cup('b', 'b', AT0 + 1000, { click: 16, bedDry: 160 + 22 })]);
  assert.equal(fast.code, 'too_fast');
  assert.ok(fast.advice && fast.advice.delta < 0 && fast.advice.delta >= -MAX_CLICK_STEP);
});
test('op doel: geen advies; het gewenste einde in dezelfde klik houdt de klik', () => {
  const ok = plan([...cup('a', 'b', AT0, { click: 18, bedDry: 160 + 50 }), ...cup('b', 'b', AT0 + 1000, { click: 18, bedDry: 160 + 49 }), ...cup('c', 'b', AT0 + 2000, { click: 18, bedDry: 160 + 51 })]);
  assert.equal(ok.code, 'ok');
  assert.equal(ok.advice, null);
  assert.equal(ok.currentClick, 18);
});
test('het advies blijft binnen het bereik van de molen', () => {
  const win = GRINDER_C3S_PRO.adviceWindow;
  const p = plan(cup('a', 'b', AT0, { click: win.hi, bedDry: 160 + 300 }), { currentClick: win.hi });
  assert.ok(!p.advice || p.advice.click <= win.hi);
  const q = plan(cup('a', 'b', AT0, { click: win.lo, bedDry: 162 + 8 }), { currentClick: win.lo });
  assert.ok(!q.advice || q.advice.click >= win.lo);
});
test('de data stuurt het klikeffect bij: flauwer effect komt dichter bij de waarheid en de onzekerheid krimpt', () => {
  const trueK = Math.log(0.93);
  const ev: EngineEvent[] = [];
  for (let i = 0; i < 24; i++) {
    const click = 14 + (i % 5) * 2; // 14…22
    const tail = 78 * Math.exp(trueK * (click - 16));
    ev.push(...cup(`c${i}`, 'b', AT0 + i * 1000, { click, bedDry: 160 + tail }));
  }
  const fit = fitGrind(tailObservationsOf(learnFacts(ev)), 'v60', 'kasuya_46', 'b');
  const eff = perClickEffect(fit);
  assert.ok(eff.meanLn > GRIND_PRIORS.perClickLn, 'beweegt richting flauwer');
  assert.ok(Math.abs(eff.meanLn - trueK) < Math.abs(GRIND_PRIORS.perClickLn - trueK) * 0.5);
  assert.ok(eff.sdLn < GRIND_PRIORS.perClickSd);
  assert.equal(eff.learned, true);
});
test('een langzame zak wordt na een paar koppen herkend; een nieuwe zak start bij het gemiddelde', () => {
  // Met één zak kan de techniek het niet van de zak onderscheiden; twee zakken laten het verschil zien.
  const ev = [0, 1, 2].flatMap(i => [
    ...cup(`s${i}`, 'trage', AT0 + i * 2000, { click: 16, bedDry: 160 + 110 }),
    ...cup(`t${i}`, 'vlotte', AT0 + i * 2000 + 1000, { click: 16, bedDry: 160 + 62 })
  ]);
  const fit = fitGrind(tailObservationsOf(learnFacts(ev)), 'v60', 'kasuya_46', 'nieuwe');
  const slow = predictTail(fit, { technique: 'kasuya_46', beanId: 'trage', click: 16, waterG: 300 });
  const fast = predictTail(fit, { technique: 'kasuya_46', beanId: 'vlotte', click: 16, waterG: 300 });
  const fresh = predictTail(fit, { technique: 'kasuya_46', beanId: 'nieuwe', click: 16, waterG: 300 });
  assert.ok(slow.median > fresh.median + 5, `${slow.median} ${fresh.median}`);
  assert.ok(fast.median < fresh.median - 3, `${fast.median} ${fresh.median}`);
  assert.ok(slow.sdLn < fresh.sdLn);
});
test('een klikeffect dat de verkeerde kant op wijst wordt nul, nooit positief', () => {
  const ev = [...cup('a', 'b', AT0, { click: 12, bedDry: 160 + 20 }), ...cup('b', 'b', AT0 + 1000, { click: 15, bedDry: 160 + 115 })];
  const fit = fitGrind(tailObservationsOf(learnFacts(ev)), 'v60', 'kasuya_46', 'b');
  assert.ok(perClickEffect(fit).meanLn <= 1e-6);
});
test('een techniek zonder gelogde tijden geeft een bredere band en een melding', () => {
  const ev = [0, 1, 2, 3].flatMap(i => cup(`k${i}`, 'b', AT0 + i * 1000, { click: 16, bedDry: 160 + 75 }));
  const kas = plan(ev);
  const rao = plan(ev, { technique: 'rao', lastPourAtSec: 100, targetEnd: { lo: 240, mid: 255, hi: 270 } });
  assert.ok(rao.warnings.some(w => /geen doorlooptijden gelogd/.test(w)));
  const wK = kas.predictedTail.hi / kas.predictedTail.lo, wR = rao.predictedTail.hi / rao.predictedTail.lo;
  assert.ok(wR > wK);
});
test('voorrang van de huidige klik: gepland, deze techniek met deze zak, deze techniek, laatste, standaard', () => {
  const facts = learnFacts([
    ...cup('a', 'x', AT0, { click: 14, bedDry: 230 }),
    ...cup('b', 'y', AT0 + 1000, { technique: 'rao', click: 20, bedDry: 260 }),
    ...cup('c', 'z', AT0 + 2000, { technique: 'rao', click: 21, bedDry: 260 })
  ]);
  assert.deepEqual(currentClickFor(facts, 'kasuya_46', 'x', 19), { click: 19, source: 'planned' });
  assert.deepEqual(currentClickFor(facts, 'kasuya_46', 'x', null), { click: 14, source: 'bean' });
  assert.deepEqual(currentClickFor(facts, 'kasuya_46', 'nieuw', null), { click: 14, source: 'technique' });
  assert.deepEqual(currentClickFor(facts, 'hoffmann_ultimate', 'nieuw', null), { click: 21, source: 'last' });
  assert.deepEqual(currentClickFor(learnFacts([]), 'kasuya_46', null, null), { click: 16, source: 'default' });
  // Een andere techniek op dezelfde zak telt niet meer als beginpunt (review 26 dec 2026, punt 6).
  assert.deepEqual(currentClickFor(facts, 'rao', 'x', null), { click: 21, source: 'technique' });
  // Nog nooit met deze techniek gezet: eerst de zak, dan de laatste kop.
  assert.deepEqual(currentClickFor(facts, 'hoffmann_ultimate', 'x', null), { click: 14, source: 'last' });
});
test('eigenschap: voorspelde doorloop daalt met de klik; kans in band ligt tussen 0 en 1; volgorde doet er niet toe', () => {
  fc.assert(fc.property(fc.array(fc.record({ click: fc.integer({ min: 12, max: 22 }), tail: fc.integer({ min: 20, max: 160 }) }), { minLength: 0, maxLength: 10 }), rows => {
    const ev = rows.flatMap((r, i) => cup(`r${i}`, i % 2 ? 'a' : 'b', AT0 + i * 1000, { click: r.click, bedDry: 160 + r.tail }));
    const p = plan(ev, { currentClick: 16 });
    assert.ok(p.pInBand >= 0 && p.pInBand <= 1);
    const fit = fitGrind(tailObservationsOf(learnFacts(ev)), 'v60', 'kasuya_46', 'a');
    let prev = Infinity;
    for (let c = 10; c <= 24; c++) { const m = predictTail(fit, { technique: 'kasuya_46', beanId: 'a', click: c, waterG: 300 }).median; assert.ok(m <= prev * (1 + 1e-6)); prev = m; }
    const reversed = plan([...ev].reverse(), { currentClick: 16 });
    assert.equal(JSON.stringify(reversed), JSON.stringify(p));
  }), { numRuns: 40 });
});
test('te laat getikt (review 6 dec, stap 3): geschat of onbekend telt niet voor de molen, bevestigd wel; een schatting wordt de eindtijd', () => {
  const mark = (brewId: string, at: number, type: 'end_confirmed' | 'end_estimated' | 'end_unknown', tSec: number): EngineEvent =>
    ({ id: `${brewId}:${type}${n++}`, at: (at + 10) as EpochMs, device: 't', v: 1, kind: 'brew.timer', data: { brewId, type, tSec: tSec as Seconds, pourIndex: null } });
  const facts = learnFacts([
    ...cup('a', 'b', AT0, { tap: 70 }),
    ...cup('b', 'b', AT0 + 1000, { tap: 190 }), mark('b', AT0 + 1000, 'end_estimated', 215),
    ...cup('c', 'b', AT0 + 2000, { tap: 200 }), mark('c', AT0 + 2000, 'end_unknown', 360),
    ...cup('d', 'b', AT0 + 3000, { tap: 75 }), mark('d', AT0 + 3000, 'end_confirmed', 240),
    // Eerst onbekend, daarna toch bevestigd: de laatste wint.
    ...cup('e', 'b', AT0 + 4000, { tap: 72 }), mark('e', AT0 + 4000, 'end_unknown', 240), mark('e', AT0 + 4001, 'end_confirmed', 240)
  ]);
  assert.deepEqual(tailObservationsOf(facts).map(o => o.brewId), ['a', 'd', 'e']);
  const b = facts.cups.get('b')!, c = facts.cups.get('c')!, d = facts.cups.get('d')!;
  assert.deepEqual([b.endTiming, b.endSec], ['estimated', 215]);
  assert.deepEqual([c.endTiming, c.endSec], ['unknown', 240], 'onbekend: de getikte eindtijd blijft staan');
  assert.deepEqual([d.endTiming, facts.cups.get('a')!.endTiming], ['confirmed', null]);
  // Een afgebroken kop die je achteraf afrondt (Logboek, "Toch afronden en proeven"), met een geschatte eindtijd.
  const r = learnFacts([...cup('x', 'b', AT0, { tap: 70, abandon: true }),
    { id: 'x:late', at: (AT0 + 50) as EpochMs, device: 't', v: 1, kind: 'brew.timer', data: { brewId: 'x', type: 'complete', tSec: 230 as Seconds, pourIndex: null } },
    mark('x', AT0 + 50, 'end_estimated', 230)]);
  assert.deepEqual([r.cups.get('x')?.status, r.cups.get('x')?.endSec, r.abandoned.has('x')], ['complete', 230, false]);
  assert.deepEqual(tailObservationsOf(r), []);
});
test('meetopstelling: in alle werelden vaker op tijd dan een vaste klik, en rustig', () => {
  const runs = 30;
  for (const w of GRIND_WORLDS) {
    // Een te late tik laat de klik vaker heen en weer gaan (het model ziet een te trage kop); daar geldt een ruimere grens.
    const maxStep = w.lateTap ? 0.35 : 0.15;
    let e3 = 0, fx = 0, step = 0, first3 = 0, first0 = 0;
    for (let i = 0; i < runs; i++) {
      const a = simulateGrind(engine3Strategy(), w, 3000 + i);
      const b = simulateGrind(fixedClick, w, 3000 + i);
      e3 += a.inBand; fx += b.inBand; step += a.clickStep; first3 += a.cupsToFirstInBand; first0 += b.cupsToFirstInBand;
    }
    assert.ok(e3 / runs >= fx / runs - 0.005, `${w.name}: ${e3 / runs} tegen ${fx / runs}`);
    assert.ok(e3 / runs >= 0.95, `${w.name} op tijd ${e3 / runs}`);
    assert.ok(first3 <= first0 + 1e-9, `${w.name} tot eerste`);
    assert.ok(step / runs < maxStep, `${w.name} klikstap ${step / runs}`);
  }
  assert.equal(GRIND_SCENARIO.band.mid, 210);
});

test('meetopstelling, te late tikken (review 6 dec, stap 3): de weging van uitschieters helpt, en verandert niets in de schone werelden', () => {
  const runs = 20;
  const R = GRIND_ROBUST;
  const keep = R.ITER;
  const run = (w: typeof GRIND_WORLDS[number], iter: number): { inBand: number; near: number } => {
    R.ITER = iter;
    let inBand = 0, near = 0;
    for (let i = 0; i < runs; i++) { const m = simulateGrind(engine3Strategy(), w, 4000 + i); inBand += m.inBand; near += m.nearTarget; }
    return { inBand: inBand / runs, near: near / runs };
  };
  try {
    for (const w of GRIND_WORLDS) {
      const off = run(w, 0), on = run(w, keep);
      if (w.lateTap) assert.ok(on.near >= off.near + 0.02, `${w.name}: ${on.near} tegen ${off.near}`);
      else assert.ok(Math.abs(on.near - off.near) <= 0.01 && on.inBand >= off.inBand - 0.005, `${w.name}: ${JSON.stringify(on)} tegen ${JSON.stringify(off)}`);
    }
  } finally { R.ITER = keep; }
});

test('Chemex: beginklik 15 bij 22 g, 9 klikken grover per verdubbeling van de dosis, begrensd door het venster', () => {
  assert.equal(chemexClickForDose(22), 15);
  assert.equal(chemexClickForDose(44), 24);
  assert.equal(chemexClickForDose(11), 6 < GRINDER_C3S_PRO.chemex.adviceWindow.lo ? GRINDER_C3S_PRO.chemex.adviceWindow.lo : 6);
  assert.equal(chemexClickForDose(500), GRINDER_C3S_PRO.chemex.adviceWindow.hi);
  assert.equal(chemexClickForDose(0), 15);
});
test('Chemex: eigen beginklik van het recept (Hedrick 22) en schalen van een eerdere klik met de dosis', () => {
  const none = learnFacts([]);
  const h = currentClickFor(none, 'chemex_hedrick', null, null, 'chemex', 40);
  assert.deepEqual([h.click, h.source], [22, 'recipe']);
  assert.equal(currentClickFor(none, 'chemex_hedrick', null, null, 'chemex', 80).click, 30);
  const d = currentClickFor(none, 'chemex_howell_cup', null, null, 'chemex', 26.5);
  assert.deepEqual([d.click, d.source], [17, 'default']);
  // V60 blijft ongewijzigd
  assert.deepEqual(currentClickFor(none, 'kasuya_46', null, null, 'v60', 17), { click: 16, source: 'default' });
});

test('Chemex: de dosisregel klopt met Coffeemaster (30 g op 500 ml: klik 19 tot 20) en met de V60 plus ongeveer 3 klikken', () => {
  const c30 = chemexClickForDose(30);
  assert.ok(c30 >= 19 && c30 <= 20, `30 g → ${c30}`);
  // Jelles V60 staat op 15 tot 17; Coffeemaster zet de Chemex ongeveer 3 klikken boven de V60 (V60 16–17, Chemex 19–20).
  assert.ok(chemexClickForDose(22) - 15 === 0 && c30 - 16 >= 3 - 1 && c30 - 17 <= 3 + 1);
});

// Verbeterronde 28 nov 2026, R8: de spreiding tussen zakken is op eigen koppen gemeten (±23 %); de aanname werd ±0,25.
test('spreiding tussen zakken: ±0,25, dus een nieuwe zak krijgt een duidelijk bredere band dan een bekende zak', () => {
  assert.equal(GRIND_PRIORS.beanSd, 0.25);
  const events = Array.from({ length: 8 }, (_, i) => cup(`k${i}`, 'bekend', AT0 + i * 1000, { tap: 80 })).flat();
  const fit = fitGrind(tailObservationsOf(learnFacts(events)), 'v60', 'kasuya_46', 'nieuw');
  const q = { technique: 'kasuya_46' as const, click: 16, waterG: 300 };
  const known = predictTail(fit, { ...q, beanId: 'bekend' });
  const fresh = predictTail(fit, { ...q, beanId: 'nieuw' });
  // Zelfde verwachting (een nieuwe zak lijkt op de gemiddelde), maar de onzekerheid van de zak telt mee.
  assert.ok(Math.abs(fresh.median - known.median) < 2, `${fresh.median} tegen ${known.median}`);
  assert.ok(fresh.sdLn > known.sdLn + 0.05, `${fresh.sdLn} tegen ${known.sdLn}`);
  assert.ok(fresh.sdLn > Math.hypot(GRIND_PRIORS.noiseSd, 0.2), 'de spreiding van ±0,25 zit in de band van een nieuwe zak');
});

test('een doel van één tijdstip (Hoffmann 3:30): geen melding als het einde daar vlakbij verwacht wordt (review 26 dec 2026)', () => {
  const NOTE = /Het einde wijkt af van het doel/;
  const HOF = { technique: 'hoffmann_ultimate' as TechniqueId, waterG: 357, doseG: 19.5, lastPourAtSec: 75, targetEnd: { lo: 210, mid: 210, hi: 210 } };
  const cups = (tail: number, click: number): EngineEvent[] => Array.from({ length: 10 }, (_, i) => cup(`h${i}`, 'b', AT0 + i * 10_000, { technique: 'hoffmann_ultimate', water: 357, dose: 19.5, click, bedDry: 75 + tail })).flat();
  // Klik 8 is de fijnste stand die de molen adviseert. Rond 3:23 is dat goed genoeg: geen melding en geen "te snel".
  const near = plan(cups(128, 8), { ...HOF, currentClick: 8 });
  assert.ok(Math.abs(near.predictedEnd.mid - 203) < 6, `${near.predictedEnd.mid}`);
  assert.equal(near.advice, null);
  assert.deepEqual([near.code, near.warnings.filter(w => NOTE.test(w))], ['ok', []]);
  // Precies op het doel ook niet.
  const exact = { lo: near.predictedEnd.mid, mid: near.predictedEnd.mid, hi: near.predictedEnd.mid };
  assert.deepEqual(plan(cups(128, 8), { ...HOF, targetEnd: exact, currentClick: 8 }).warnings.filter(w => NOTE.test(w)), []);
  // Loopt hij op de fijnste stand echt veel te snel door, dan blijft de melding staan.
  const far = plan(cups(85, 8), { ...HOF, currentClick: 8 });
  assert.equal(far.advice, null);
  assert.equal(far.code, 'too_fast');
  assert.equal(far.warnings.filter(w => NOTE.test(w)).length, 1);
});

test('wisselen van techniek: terug naar de klik van die techniek; een nieuwe techniek begint bij de klik uit het model (review 26 dec 2026, punt 6)', () => {
  // Zoals in de review: Kasuya stond op 16, daarna lang Hoffmann op 8. Terug naar Kasuya gaf klik 12.
  const ev = [
    ...[0, 1, 2, 3, 4].flatMap(i => cup(`k${i}`, 'a', AT0 + i * 10_000, { click: 16, bedDry: 160 + 52 })),
    ...[0, 1, 2, 3, 4, 5].flatMap(i => cup(`h${i}`, 'b', AT0 + 100_000 + i * 10_000, { technique: 'hoffmann_ultimate', click: 8, bedDry: 75 + 130 }))
  ];
  const kas = plan(ev, {}, 'b');
  assert.equal(kas.clickSource, 'technique');
  assert.equal(kas.currentClick, 16);
  assert.equal(kas.advice?.click ?? kas.currentClick, 16);
  // Een techniek zonder eigen koppen: niet de klik van Hoffmann (8), maar die waarbij het einde rond het doel verwacht wordt.
  const one = { technique: 'hoffmann_one_cup' as TechniqueId, waterG: 300, lastPourAtSec: 110, targetEnd: { lo: 180, mid: 180, hi: 180 } };
  const p = plan(ev, one, 'b');
  assert.equal(p.clickSource, 'model');
  assert.ok(p.currentClick > 10 && p.currentClick <= 16 + START_BEYOND_USED, `${p.currentClick}`);
  assert.ok(Math.abs(p.predictedEnd.mid - 180) <= 8, `${p.predictedEnd.mid}`);
  // Na één eigen kop geldt die.
  const after = plan([...ev, ...cup('n0', 'b', AT0 + 900_000, { technique: 'hoffmann_one_cup', click: 14, bedDry: 110 + 68 })], one, 'b');
  assert.deepEqual([after.clickSource, after.currentClick], ['bean', 14]);
});
test('de beginklik uit het model blijft bij de klikken waarop al gezet is, en binnen het bereik van de molen', () => {
  const T: TechniqueId[] = ['hoffmann_ultimate', 'hoffmann_one_cup', 'gagne', 'wendelboe', 'april', 'hedrick_one_and_done', 'rao'];
  fc.assert(fc.property(fc.array(fc.record({ click: fc.integer({ min: 8, max: 25 }), tail: fc.integer({ min: 20, max: 240 }) }), { minLength: 1, maxLength: 8 }), fc.constantFrom(...T), (rows, technique) => {
    const p = plan(rows.flatMap((r, i) => cup(`r${i}`, 'b', AT0 + i * 1000, { click: r.click, bedDry: 160 + r.tail })), { technique, lastPourAtSec: 90, targetEnd: { lo: 180, mid: 195, hi: 210 } });
    const used = rows.map(r => r.click), w = GRINDER_C3S_PRO.adviceWindow;
    assert.equal(p.clickSource, 'model');
    assert.ok(p.currentClick >= Math.max(w.lo, Math.min(...used) - START_BEYOND_USED) && p.currentClick <= Math.min(w.hi, Math.max(...used) + START_BEYOND_USED));
  }), { numRuns: 150 });
});

test('meetopstelling: na een wissel van techniek ligt de eerste kop dichter bij het doel dan met de vorige klik van de zak', () => {
  for (const w of SWITCH_WORLDS) {
    const old = averageSwitch('vorige klik van de zak', w, 20), now = averageSwitch('Engine 3 (klik per techniek)', w, 20);
    assert.ok(now.atSwitch < old.atSwitch - 3, `${w.name}: ${old.atSwitch.toFixed(1)} → ${now.atSwitch.toFixed(1)} s`);
    assert.ok(now.all < old.all, w.name);
  }
});
