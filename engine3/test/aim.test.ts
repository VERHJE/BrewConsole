// Het doel helder en fris bij elk recept, en de doeltijd per hoeveelheid en uit je sterren (27 dec 2026, docs/engine3/25).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.ts';
import { DOSE_LIMITS } from '../src/data/brewer.ts';
import { LOWER_EXTRACTION } from '../src/data/goal.ts';
import { TECHNIQUES, TECHNIQUE_BY_ID, fitsMethod } from '../src/data/techniques.ts';
import { aimEnd, buildRecipe, sourceEnd } from '../src/recipe.ts';
import { learnFacts } from '../src/state.ts';
import { observationsOf, tdsOf, type JarObs } from '../src/strength.ts';
import { TIME_TASTE, tasteTimeShift, timeTasteFor, timeTasteObsOf, type TimeTasteObs } from '../src/taste-time.ts';
import { averageTime, TIME_WORLDS } from '../eval/time-sim.ts';
import type { Advice, EngineEvent, Goal, Liking, PlanRequest, StrengthOrd, TechniqueId } from '../src/types.ts';
import type { EpochMs, Grams, Seconds } from '../src/units.ts';

const E = createEngine();
let clock = 1_790_000_000_000, n = 0;
const tick = (): EpochMs => (clock += 60_000) as EpochMs;
const bean = (beanId = 'z'): EngineEvent => ({ id: `b${n++}`, at: tick(), device: 't', v: 1, kind: 'bean.upsert', data: { beanId, sources: {}, legacy: null, fields: { name: beanId } as never } });
const ask = (ev: readonly EngineEvent[], technique: TechniqueId, goal: Goal | null, o: Partial<PlanRequest> = {}): Advice =>
  E.plan(E.learn(ev), { at: tick(), beanId: 'z', method: technique.startsWith('chemex') ? 'chemex' : 'v60', cupG: 320 as Grams, goal, technique, noTrial: true, ...o });
/** Zet het advies; de doorloop na de laatste giet volgt een vaste molen (−11,4 % per klik). */
function brew(ev: EngineEvent[], a: Advice, goal: Goal | null, o: { tailAt16?: number; tail?: number; liking?: Liking; strength?: StrengthOrd } = {}): EngineEvent[] {
  const brewId = `c${n++}`, last = a.recipe.pours.at(-1)!.atSec;
  const tail = o.tail ?? (o.tailAt16 ?? 110) * 0.886 ** ((a.recipe.grindClick ?? 16) - 16);
  const t = (type: 'start' | 'bed_dry' | 'complete', tSec: number): EngineEvent => ({ id: `${brewId}:${type}`, at: tick(), device: 't', v: 1, kind: 'brew.timer', data: { brewId, type, tSec: tSec as Seconds, pourIndex: null } });
  return [...ev, { id: `${brewId}:p`, at: tick(), device: 't', v: 1, kind: 'brew.plan', data: { brewId, beanId: 'z', goal, engine: a.engine, recipe: a.recipe, trialId: null, legacy: null } },
    t('start', 0), t('bed_dry', last + tail), t('complete', last + tail),
    ...(o.liking === undefined && o.strength === undefined ? [] : [{ id: `${brewId}:t`, at: tick(), device: 't', v: 1, kind: 'tasting', data: { brewId, minutesAfter: null, late: false, strength: o.strength ?? null, acidity: null, finish: [], liking: o.liking ?? null, goalHit: null, vsLast: null, missed: null, cata: [], noteHits: [], legacyScores: null, note: '' } } as EngineEvent])];
}
const V60 = TECHNIQUES.filter(t => fitsMethod(t, 'v60') && !t.id.startsWith('chemex') && t.reference.pours !== null);
const code = (a: Advice, c: string): string | undefined => a.reasons.find(r => r.code === c)?.text;

test('doeltijd per hoeveelheid: bij Hoffmann tussen zijn eigen twee recepten, bij de andere de tijd van de bron', () => {
  const end = (id: TechniqueId, waterG: number, method: 'v60' | 'chemex' = 'v60'): number => sourceEnd(TECHNIQUE_BY_ID.get(id)!, method, waterG)!.mid;
  for (const id of ['hoffmann_ultimate', 'hoffmann_one_cup'] as const) {
    assert.deepEqual([200, 250, 375, 500, 600].map(w => end(id, w)), [180, 180, 195, 210, 210], `${id}: niet buiten wat Hoffmann noemt`);
    assert.equal(end(id, 250, 'chemex'), TECHNIQUE_BY_ID.get(id)!.reference.endSec!.lo, 'op de Chemex geldt de V60-tijd per hoeveelheid niet');
  }
  for (const t of TECHNIQUES) for (const w of [240, 357, t.reference.waterG]) {
    if (t.reference.endByWater || !t.reference.endSec) continue;
    assert.equal(end(t.id, w, t.id.startsWith('chemex') ? 'chemex' : 'v60'), t.id === 'kasuya_46' ? 210 : (t.reference.endSec.lo + t.reference.endSec.hi) / 2, `${t.id} ${w} g`);
  }
});

test('aimEnd: alleen de doorloop na de laatste giet schuift; bij Kasuya blijft de bewaking staan', () => {
  const h = TECHNIQUE_BY_ID.get('hoffmann_ultimate')!, k = TECHNIQUE_BY_ID.get('kasuya_46')!, g = TECHNIQUE_BY_ID.get('gagne')!;
  assert.deepEqual(aimEnd(h, { method: 'v60', waterG: 500, lowerExtraction: true }), { lo: 195, mid: 195, hi: 195 }); // 75 + 135 × 0,886
  assert.deepEqual(aimEnd(k, { method: 'v60', waterG: 300, endShiftLn: 0.2 }), { lo: 170, mid: 221, hi: 250 });
  const last = g.reference.pours!.at(-1)!.atSec, b = aimEnd(g, { method: 'v60', waterG: 352, endShiftLn: -0.25 })!;
  assert.ok(b.lo >= last && b.lo < 150 && b.lo <= b.mid && b.mid <= b.hi);
  assert.deepEqual(aimEnd(g, { method: 'v60', waterG: 352 }), { lo: 150, mid: 180, hi: 210 }, 'zonder verschuiving precies de bron');
});

test('helder en fris: elk V60-recept behalve Kasuya krijgt ongeveer 5 % meer koffie, even sterk en even groot; Kasuya houdt zijn eerste giet', () => {
  const ev = [bean()];
  for (const t of V60) {
    const plain = ask(ev, t.id, null), bright = ask(ev, t.id, 'bright'), rich = ask(ev, t.id, 'rich');
    assert.equal(rich.recipe.doseG, plain.recipe.doseG, t.id);
    assert.equal(rich.recipe.lowerExtraction, undefined, t.id);
    if (t.id === 'kasuya_46') {
      assert.equal(bright.recipe.doseG, plain.recipe.doseG);
      assert.equal(bright.recipe.lowerExtraction, undefined);
      assert.ok(bright.recipe.pours[0]!.toG > plain.recipe.pours[0]!.toG);
      assert.equal(code(bright, 'recipe.goal_extraction'), undefined);
      continue;
    }
    const more = bright.recipe.doseG / plain.recipe.doseG;
    assert.ok(more > 1.035 && more < 1.065, `${t.id}: ×${more.toFixed(3)}`);
    assert.equal(bright.recipe.lowerExtraction, true);
    const tds = (a: Advice, ey: number): number => tdsOf(a.recipe.doseG, a.recipe.waterG, 2.1, ey)!;
    assert.ok(Math.abs(tds(bright, 0.2 * LOWER_EXTRACTION.eyFactor) / tds(plain, 0.2) - 1) < 0.01, `${t.id}: even sterk`);
    assert.ok(Math.abs(bright.recipe.waterG - (2.1 - 0.19) * bright.recipe.doseG - 320) < 2.5, `${t.id}: even groot`);
    assert.ok(bright.recipe.expectedEndSec === null || bright.recipe.expectedEndSec.mid < plain.recipe.expectedEndSec!.mid, `${t.id}: eerder klaar`);
    assert.match(code(bright, 'recipe.goal_extraction')!, /^Doel helder en fris: \d+(,\d)? g koffie in plaats van \d+(,\d)? g, en een klik grover/);
  }
});

test('helder en fris: na het inregelen ongeveer één klik grover dan zonder doel, en de klik loopt niet door', () => {
  for (const t of V60) {
    const run = (goal: Goal | null): number[] => {
      let ev: EngineEvent[] = [bean()];
      const clicks: number[] = [];
      for (let i = 0; i < 12; i++) { const a = ask(ev, t.id, goal); clicks.push(a.recipe.grindClick!); ev = brew(ev, a, goal); }
      return clicks;
    };
    const plain = run(null), bright = run('bright');
    assert.ok(new Set(bright.slice(-5)).size === 1, `${t.id}: ${bright}`);
    const diff = bright.at(-1)! - plain.at(-1)!;
    if (t.id === 'kasuya_46') assert.equal(diff, 0);
    else assert.ok(diff >= 0 && diff <= 2, `${t.id}: ${plain} | ${bright}`);
  }
});

test('wisselen van doel: de klik gaat er één keer bij en één keer af, met uitleg vanaf de klik die op de molen stond', () => {
  let ev: EngineEvent[] = [bean()];
  for (let i = 0; i < 8; i++) ev = brew(ev, ask(ev, 'gagne', null), null);
  const c0 = ask(ev, 'gagne', null).recipe.grindClick!;
  const b1 = ask(ev, 'gagne', 'bright');
  assert.equal(b1.recipe.grindClick, c0 + 1);
  assert.match(code(b1, 'grind_time.goal')!, new RegExp(`^Klik ${c0 + 1}, bij je vorige kop met deze techniek was het ${c0}\\. Helder en fris vraagt een klik grover\\. Verwacht einde \\d:\\d\\d\\.$`));
  ev = brew(ev, b1, 'bright');
  const b2 = ask(ev, 'gagne', 'bright');
  assert.equal(b2.recipe.grindClick, c0 + 1, 'dezelfde klik, niet nog een keer grover');
  assert.equal(code(b2, 'grind_time.goal'), undefined);
  const back = ask(ev, 'gagne', null);
  assert.equal(back.recipe.grindClick, c0);
  assert.match(code(back, 'grind_time.goal')!, /een klik grover, en dat hoeft nu niet/);
});

test('helder en fris op de Chemex: ook daar iets meer koffie en één klik grover, zonder dat de grotere dosis er een klik bij doet', () => {
  for (const t of ['chemex_howell_cup', 'chemex_stumptown', 'chemex_hedrick'] as const) for (const cupG of [300, 400, 500, 680]) {
    const o = { cupG: cupG as Grams }, plain = ask([bean()], t, null, o), bright = ask([bean()], t, 'bright', o);
    assert.ok(bright.recipe.doseG > plain.recipe.doseG);
    const diff = bright.recipe.grindClick! - plain.recipe.grindClick!;
    assert.equal(diff, 1, `${t} ${cupG}: ${diff}`);
  }
});

test('helder en fris: past de extra koffie niet in de brewer, dan een gewoon recept zonder melding', () => {
  const plain = ask([bean()], 'wendelboe', null, { cupG: 420 as Grams }), bright = ask([bean()], 'wendelboe', 'bright', { cupG: 420 as Grams });
  assert.ok(plain.recipe.doseG * 1.05 > DOSE_LIMITS.v60!.max, 'anders zegt deze test niets');
  assert.equal(bright.recipe.doseG, plain.recipe.doseG);
  assert.equal(bright.recipe.lowerExtraction, undefined);
  assert.equal(code(bright, 'recipe.goal_extraction'), undefined);
  assert.ok(!bright.warnings.some(w => /buiten het bereik/.test(w)));
});

test('sterkte: een kop voor helder en fris telt met zijn eigen extractie, dus "precies goed" verandert de dosis niet', () => {
  let ev: EngineEvent[] = [bean()];
  const plain0 = ask(ev, 'hoffmann_ultimate', null).recipe.doseG, bright0 = ask(ev, 'hoffmann_ultimate', 'bright').recipe.doseG;
  for (let i = 0; i < 4; i++) ev = brew(ev, ask(ev, 'hoffmann_ultimate', 'bright'), 'bright', { strength: 0 });
  assert.ok(Math.abs(ask(ev, 'hoffmann_ultimate', 'bright').recipe.doseG - bright0) < 0.25);
  assert.ok(Math.abs(ask(ev, 'hoffmann_ultimate', null).recipe.doseG - plain0) < 0.25, 'en een gewone kop blijft even sterk');
  const obs = observationsOf(learnFacts(ev)) as JarObs[];
  assert.ok(obs.every(o => Math.abs(o.tds - tdsOf(o.doseG, o.waterG, 2.1, 0.19)!) < 1e-9));
});

test('uitleg en endAim: alleen als de molen ergens anders naartoe stuurt dan de tijd van de bron', () => {
  const ev = [bean()];
  assert.equal(ask(ev, 'gagne', null).uncertainty.endAim, undefined);
  assert.equal(ask(ev, 'kasuya_46', 'bright').uncertainty.endAim, undefined);
  const a = ask(ev, 'hoffmann_ultimate', 'bright');
  assert.deepEqual(a.uncertainty.endAim!.by, ['size', 'goal']);
  assert.equal(a.uncertainty.endAim!.sourceSec, 210);
  assert.ok(!a.warnings.some(w => /nog niet uit eigen/.test(w)), 'de uitleg zegt al waar de tijd vandaan komt');
  assert.equal(a.uncertainty.endAim!.sec, a.recipe.expectedEndSec!.mid);
  assert.match(code(a, 'grind_time.aim')!, /^Doeltijd ongeveer (2:59|3:00)\. Hoffmann houdt 3:00 aan bij 250 g water en 3:30 bij 500 g; bij jouw \d+ g hoort daar 3:1\d bij\. Voor helder en fris een klik grover: 1\d s eerder\.$/);
});

// ───────────── de doeltijd uit je sterren ─────────────

const many = (u: number, k: number, curve = 3): TimeTasteObs[] => Array.from({ length: k }, (_, i) => { const d = -0.4 + 0.8 * ((i * 7) % k) / (k - 1); return { d, liking: Math.round((4.3 - curve * (d - u) ** 2) * 4) / 4, beanId: `z${i % 3}` }; });
test('tasteTimeShift: volgt waar de sterren het hoogst zijn, voorzichtig en begrensd', () => {
  assert.ok(tasteTimeShift(many(0.3, 20)) > 0.1);
  assert.ok(tasteTimeShift(many(-0.3, 20)) < -0.1);
  assert.equal(tasteTimeShift(many(0, 20)), 0);
  assert.ok(tasteTimeShift(many(0.2, 28, 1.5)) > tasteTimeShift(many(0.2, 8, 1.5)) + 0.01, 'meer koppen, meer vertrouwen');
  assert.equal(tasteTimeShift(many(0.3, 20).slice(0, TIME_TASTE.MIN_N - 1)), 0, 'te weinig koppen');
  for (const u of [-0.6, 0.6]) assert.ok(Math.abs(tasteTimeShift(many(u, 30, 8))) <= TIME_TASTE.MAX_LN);
  // Koppen die steeds later klaar zijn: geslaagd, dan komt het doel ernaartoe; niet geslaagd, dan blijft de maker het doel.
  const all = (liking: number, k: number): number => tasteTimeShift(Array.from({ length: k }, (_, i) => ({ d: 0.3, liking, beanId: `z${i % 2}` })));
  assert.ok(all(4, 12) > 0.1 && all(4, 12) < 0.3 && all(4, 6) < all(4, 12), `${all(4, 6)} ${all(4, 12)}`);
  assert.equal(all(3.5, 12), 0);
});

test('de sterren schuiven de doeltijd van dat ene recept; een te late tik en een kop zonder sterren tellen niet', () => {
  let ev: EngineEvent[] = [bean()];
  const tails = [35, 45, 55, 65, 75, 85, 40, 60, 80, 90, 50, 70];
  for (const tail of tails) ev = brew(ev, ask(ev, 'kasuya_46', null), null, { tail, liking: (Math.round((4.5 - 4 * Math.log(tail / 80) ** 2) * 4) / 4) as Liking });
  const facts = learnFacts(ev), u = timeTasteFor(facts, 'kasuya_46', 'v60');
  assert.equal(timeTasteObsOf(facts, 'kasuya_46', 'v60').length, tails.length);
  assert.ok(u > TIME_TASTE.MIN_LN, `${u}`);
  assert.equal(timeTasteFor(facts, 'hoffmann_ultimate', 'v60'), 0);
  assert.equal(timeTasteFor(facts, 'kasuya_46', 'chemex'), 0);
  const a = ask(ev, 'kasuya_46', null);
  assert.deepEqual(a.uncertainty.endAim, { sec: Math.round(160 + 50 * Math.exp(u)), sourceSec: 210, by: ['stars'] });
  assert.match(code(a, 'grind_time.aim')!, /^Doeltijd ongeveer 3:[34]\d\. Te oordelen naar je sterren mag dit recept bij jou wat langer doorlopen: \d+ s later\.$/);
  const first = ev.find(e => e.kind === 'brew.plan')!.data as { brewId: string };
  const late = [...ev, { id: 'laat', at: tick(), device: 't', v: 1, kind: 'brew.timer', data: { brewId: first.brewId, type: 'end_unknown', tSec: 300 as Seconds, pourIndex: null } } as EngineEvent];
  assert.equal(timeTasteObsOf(learnFacts(late), 'kasuya_46', 'v60').length, tails.length - 1);
});

test('meetopstelling: de tijd uit je sterren wint als je smaak afwijkt en kost bijna niets als de maker gelijk heeft', () => {
  for (const w of TIME_WORLDS) {
    const maker = averageTime(false, w, 60), stars = averageTime(true, w, 60);
    if (w.name.startsWith('liever') || w.name.startsWith('ieder')) assert.ok(stars < maker * 0.9, `${w.name}: ${maker.toFixed(3)} → ${stars.toFixed(3)}`);
    else assert.ok(stars <= maker + 0.015, `${w.name}: ${maker.toFixed(3)} → ${stars.toFixed(3)}`);
  }
});

test('een recept zonder het nieuwe veld blijft precies zoals het was', () => {
  const { recipe } = buildRecipe({ technique: 'rao', method: 'v60', doseG: 20, waterG: 330 });
  assert.equal('lowerExtraction' in recipe, false);
  assert.deepEqual(recipe.expectedEndSec, { lo: 240, mid: 255, hi: 270 });
});
