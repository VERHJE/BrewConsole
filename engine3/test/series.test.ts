import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.ts';
import { learnFacts } from '../src/state.ts';
import { activeSeries, grindBiasFor, parseTrialId, seriesById, seriesOutcomes, seriesVerdict, tasteSignals, WATER_HINT } from '../src/series.ts';
import { mixed, waterTrialMix } from '../src/data/water.ts';
import { TECH_WORLDS, simulateTechnique, type StrategyName } from '../eval/technique-sim.ts';
import { FLAVOR_WHEEL } from '../src/data/flavor-wheel.ts';
import type { Acidity, Advice, EngineEvent, Finish, GoalHit, Liking, Missed, PairArm, PlanRequest, VsLast, WaterInfo, WaterMix, WheelCategory } from '../src/types.ts';
import type { EpochMs, Grams, Seconds } from '../src/units.ts';

// Review 6 dec 2026, stap 1 (proef om en om) en stap 2 (smaaklus).
const E = createEngine();
let clock = 1_790_000_000_000;
let n = 0;
const tick = (): EpochMs => (clock += 60_000) as EpochMs;
const tag = (c: WheelCategory): string => FLAVOR_WHEEL.find(x => x.key === c)!.subgroups[0]!.tags[0]!.tag;
const req = (o: Partial<PlanRequest> = {}): PlanRequest => ({ at: tick(), beanId: 'z', method: 'v60', cupG: 250 as Grams, goal: 'bright', technique: null, ...o });
const ask = (events: readonly EngineEvent[], o: Partial<PlanRequest> = {}): Advice => E.plan(E.learn(events), req(o));
const bean = (beanId = 'z', cats: WheelCategory[] = []): EngineEvent => ({ id: `b${n++}`, at: tick(), device: 't', v: 1, kind: 'bean.upsert', data: { beanId, sources: {}, legacy: null, fields: {
  name: beanId, process: { base: 'washed', fermentation: [], experimental: false, decaf: null, ambiguousTerm: null },
  notes: { raw: cats.map(tag), tags: cats.map(tag), unmapped: [] } } as never } });

interface Taste { strength?: -1 | 0 | 1; acidity?: Acidity | null; finish?: Finish[]; liking?: Liking | null; goalHit?: GoalHit | null; vsLast?: VsLast | null; missed?: Missed | null }
/** Zet het advies zoals de app: bij een proef met trialId en kant (en water), anders gewoon. Dan eventueel proeven. */
function brew(events: EngineEvent[], a: Advice, taste: Taste | null, o: { plain?: boolean; water?: WaterMix } = {}): EngineEvent[] {
  const brewId = `c${n++}`;
  const s = o.plain ? null : a.trial?.series ?? null;
  const out: EngineEvent[] = [...events, { id: `${brewId}:p`, at: tick(), device: 't', v: 1, kind: 'brew.plan', data: {
    brewId, beanId: 'z', goal: 'bright', engine: a.engine, recipe: a.recipe, trialId: s ? a.trial!.id : null, trialArm: s ? s.arm : null,
    water: s?.water ?? o.water ?? null, legacy: null } }];
  const last = a.recipe.pours[a.recipe.pours.length - 1]!.atSec;
  out.push({ id: `${brewId}:s`, at: tick(), device: 't', v: 1, kind: 'brew.timer', data: { brewId, type: 'start', tSec: 0 as Seconds, pourIndex: null } });
  out.push({ id: `${brewId}:d`, at: tick(), device: 't', v: 1, kind: 'brew.timer', data: { brewId, type: 'bed_dry', tSec: (last + 60) as Seconds, pourIndex: null } });
  out.push({ id: `${brewId}:c`, at: tick(), device: 't', v: 1, kind: 'brew.timer', data: { brewId, type: 'complete', tSec: (last + 60) as Seconds, pourIndex: null } });
  if (taste) out.push({ id: `${brewId}:t`, at: tick(), device: 't', v: 1, kind: 'tasting', data: {
    brewId, minutesAfter: 5, late: false, strength: taste.strength ?? 0, acidity: taste.acidity ?? null, finish: taste.finish ?? [], liking: taste.liking ?? null,
    goalHit: taste.goalHit ?? null, vsLast: taste.vsLast ?? null, missed: taste.missed ?? null, cata: [], noteHits: [], legacyScores: null, note: '' } });
  return out;
}
const DUNE = { strength: 0 as const, acidity: 'flat' as Acidity, goalHit: 'almost' as GoalHit, missed: 'fruit' as Missed };
const TAP_101: WaterInfo = { alkalinityCaCO3: 123 * 0.82, hardnessMgL: 129, dilution: { tapParts: 1, demiParts: 0 } };

test('water: mengsels uitgerekend, en het eerste mengsel binnen de richtwaarde wordt de proef', () => {
  assert.deepEqual(waterTrialMix(TAP_101, TAP_101.dilution), { tapParts: 1, demiParts: 1 });
  assert.equal(Math.round(mixed(TAP_101, { tapParts: 1, demiParts: 1 }).alkalinityCaCO3!), 50);
  assert.equal(Math.round(mixed(TAP_101, { tapParts: 1, demiParts: 1 }).hardnessMgL!), 65);
  // Al goed, of onbekend: geen proef.
  assert.equal(waterTrialMix({ alkalinityCaCO3: 50, hardnessMgL: 80 }, null), null);
  assert.equal(waterTrialMix({ alkalinityCaCO3: null, hardnessMgL: 129 }, null), null);
  // Al 1:1 gemengd en nog te hoog: verder mengen, zolang de hardheid niet te laag wordt.
  assert.deepEqual(waterTrialMix({ alkalinityCaCO3: 180, hardnessMgL: 200 }, { tapParts: 1, demiParts: 1 }), { tapParts: 1, demiParts: 2 });
  assert.equal(waterTrialMix({ alkalinityCaCO3: 180, hardnessMgL: 120 }, { tapParts: 1, demiParts: 1 }), null, '1:2 maakt het water te zacht');
});

test('smaaklus: doel helder en twee keer vlak of fruit gemist → eerst een waterproef om en om', () => {
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  assert.equal(ask(ev, { water: TAP_101 }).trial, null, 'na één kop nog niet');
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  const a = ask(ev, { water: TAP_101 });
  assert.equal(a.trial?.kind, 'water');
  const s = a.trial!.series!;
  assert.deepEqual([s.status, s.step, s.of, s.arm, s.controlLabel, s.variantLabel], ['proposal', 1, 4, 'control', 'puur kraanwater', '1 deel kraan, 1 deel demiwater']);
  assert.match(s.why, /In 2 van je laatste 2 koppen .* alkaliniteit van ongeveer 101 mg\/L.* ongeveer 50/);
  assert.deepEqual(a.trial!.control, a.recipe, 'kop 1 is het gewone recept');
  assert.equal(parseTrialId(a.trial!.id)!.lever, 'water');
  // Zonder bekende alkaliniteit geen waterproef (en hier ook geen techniek- of maalproef: geen kandidaat, geen richting).
  assert.equal(ask(ev).trial, null);
  // Doel niet helder: geen smaaklus.
  assert.equal(ask(ev, { water: TAP_101, goal: 'balanced' }).trial, null);
});

test('proef om en om: A, B, A, B met dezelfde dosis; de uitslag komt uit "vergeleken met de vorige" en de sterren', () => {
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  const arms: PairArm[] = [];
  const doses: number[] = [];
  const tastes: Taste[] = [{ ...DUNE, liking: 3.5 as Liking }, { strength: 1, acidity: 'lively', vsLast: 'better', liking: 4 as Liking, goalHit: 'yes' }, { ...DUNE, vsLast: 'worse', liking: 3.5 as Liking }, { acidity: 'lively', vsLast: 'better', liking: 4.25 as Liking }];
  for (let i = 0; i < 4; i++) {
    const a = ask(ev, { water: TAP_101 });
    const s = a.trial!.series!;
    assert.equal(s.step, i + 1);
    arms.push(s.arm); doses.push(a.recipe.doseG);
    if (i > 0) assert.equal(s.status, 'running');
    assert.deepEqual(s.water, s.arm === 'variant' ? { tapParts: 1, demiParts: 1 } : { tapParts: 1, demiParts: 0 });
    if (i > 0) assert.match(a.reasons[0]!.text, new RegExp(`^Proef om en om, kop ${i + 1} van 4`));
    ev = brew(ev, a, tastes[i]!);
  }
  assert.deepEqual(arms, ['control', 'variant', 'control', 'variant']);
  assert.equal(new Set(doses).size, 1, 'de dosis blijft gelijk, ook al was kop 2 "iets sterk"');
  const facts = learnFacts(ev);
  const id = facts.cups.get(facts.cupOrder.at(-1)!)!.trialId!;
  const v = seriesVerdict(facts, seriesById(facts, id, 'z')!);
  assert.equal(v.preferred, 'variant');
  assert.equal(v.votes, 3);
  assert.equal(v.nVotes, 3);
  assert.equal(v.text, '1 deel kraan, 1 deel demiwater wint. Kop 2 en 4 (1 deel kraan, 1 deel demiwater) waren per saldo 3 keer beter dan de kop ervoor (3 vergelijkingen) en kregen gemiddeld 0,63 ster meer.');
  // Klaar: geen lopende proef meer, ook zonder vastgelegde keuze telt de uitslag (uit de koppen).
  assert.equal(activeSeries(facts, 'z'), null);
  assert.equal(seriesOutcomes(facts).find(o => o.id === id)?.preferred, 'variant');
  // Water is beslist: geen nieuwe waterproef, ook niet na weer twee missers.
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  assert.notEqual(ask(ev, { water: TAP_101 }).trial?.kind, 'water');
});

test('uitslag: alleen een vergelijking met de andere kant telt; te weinig geproefd → geen uitslag; gelijk → geen verschil', () => {
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  // Alleen kop 1 en 3 geproefd (allebei de controle): de vergelijking van kop 3 gaat over kop 1, dezelfde kant → geen stem.
  const plan: (Taste | null)[] = [{ ...DUNE, liking: 3.5 as Liking }, null, { ...DUNE, vsLast: 'better', liking: 3.5 as Liking }, null];
  for (const t of plan) ev = brew(ev, ask(ev, { water: TAP_101 }), t);
  let facts = learnFacts(ev);
  let id = facts.cups.get(facts.cupOrder.at(-1)!)!.trialId!;
  const none = seriesVerdict(facts, seriesById(facts, id, 'z')!);
  assert.equal(none.preferred, null);
  assert.equal(none.nVotes, 0);
  // Volle reeks zonder uitslag: de volgende kop is gewoon (en laat de proef vervallen).
  const after = ask(ev, { water: TAP_101 });
  assert.equal(after.trial, null, 'direct na een proef eerst een gewone kop');
  ev = brew(ev, after, DUNE);
  facts = learnFacts(ev);
  assert.equal(activeSeries(facts, 'z'), null);
  // De waterproef is niet beslist en kan dus terugkomen.
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  const again = ask(ev, { water: TAP_101 });
  assert.equal(again.trial?.kind, 'water');
  assert.notEqual(again.trial!.id, id, 'met een nieuw nummer');
  id = again.trial!.id;
  // Gelijk spel: één keer beter, één keer slechter, gelijke sterren.
  const tie: (Taste | null)[] = [{ ...DUNE, liking: 4 as Liking }, { ...DUNE, vsLast: 'better', liking: 4 as Liking }, { ...DUNE, vsLast: 'better', liking: 4 as Liking }, null];
  for (const t of tie) ev = brew(ev, ask(ev, { water: TAP_101 }), t);
  facts = learnFacts(ev);
  assert.equal(seriesVerdict(facts, seriesById(facts, id, 'z')!).preferred, 'none');
});

test('een gewone kop tijdens een proef laat hem vervallen; "zonder proef" geeft het gewone recept', () => {
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE); // kop 1 van de proef
  const running = ask(ev, { water: TAP_101 });
  assert.equal(running.trial?.series?.step, 2);
  const plain = ask(ev, { water: TAP_101, noTrial: true });
  assert.equal(plain.trial, null);
  ev = brew(ev, plain, DUNE, { plain: true });
  assert.equal(activeSeries(learnFacts(ev), 'z'), null);
});

test('maling: zonder waterproef en zonder techniekkandidaat geeft je afdronk de richting; een gewonnen klik blijft staan', () => {
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev), bitter);
  ev = brew(ev, ask(ev), bitter);
  const a = ask(ev);
  assert.equal(a.trial?.kind, 'grind');
  const s = a.trial!.series!;
  assert.match(s.variantLabel, /grover/);
  assert.equal(a.trial!.variant.grindClick, a.recipe.grindClick! + 1);
  assert.match(s.why, /bitter of droog.*iets grover/);
  // Zuur of hol: fijner. Beide: geen richting, dus geen maalproef.
  let ev2: EngineEvent[] = [bean()];
  ev2 = brew(ev2, ask(ev2), { ...DUNE, finish: ['hollow'] });
  ev2 = brew(ev2, ask(ev2), { ...DUNE, finish: ['hollow'] });
  assert.match(ask(ev2).trial!.series!.variantLabel, /fijner/);
  let ev3: EngineEvent[] = [bean()];
  ev3 = brew(ev3, ask(ev3), { ...DUNE, finish: ['hollow'] });
  ev3 = brew(ev3, ask(ev3), { ...DUNE, finish: ['bitter'] });
  assert.equal(ask(ev3).trial, null);
  // De proef om en om; B (grover) wint.
  const click0 = a.recipe.grindClick!;
  const tastes: Taste[] = [{ ...bitter, liking: 3.5 as Liking }, { acidity: 'lively', vsLast: 'better', liking: 4 as Liking }, { ...bitter, vsLast: 'worse', liking: 3.5 as Liking }, { acidity: 'lively', vsLast: 'better', liking: 4 as Liking }];
  for (const t of tastes) {
    const x = ask(ev);
    assert.equal(x.recipe.grindClick, x.trial!.series!.arm === 'variant' ? click0 + 1 : click0);
    ev = brew(ev, x, t);
  }
  assert.equal(grindBiasFor(learnFacts(ev), 'z', 'kasuya_46'), 1);
  assert.equal(grindBiasFor(learnFacts(ev), 'z', 'hoffmann_ultimate'), 0, 'alleen voor de techniek van de proef');
  const later = ask(ev);
  assert.ok(later.reasons.some(r => r.code === 'grind_time.trial_won'), later.reasons.map(r => r.code).join());
});

test('alkaliniteit onbekend: het voorstel zegt hoe water alsnog kan; zonder voorstel staat het bij de redenen; met alkaliniteit niet', () => {
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  const noAlk: WaterInfo = { alkalinityCaCO3: null, hardnessMgL: 129, dilution: { tapParts: 1, demiParts: 0 } };
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: noAlk }), bitter);
  ev = brew(ev, ask(ev, { water: noAlk }), bitter);
  const a = ask(ev, { water: noAlk });
  assert.equal(a.trial?.kind, 'grind', 'zonder alkaliniteit springt de lus over het water heen');
  assert.ok(a.trial!.series!.why.endsWith(WATER_HINT), a.trial!.series!.why);
  // Met de alkaliniteit: eerst water, en dan geen hint.
  const w = ask(ev, { water: TAP_101 });
  assert.equal(w.trial?.kind, 'water');
  assert.ok(!w.trial!.series!.why.includes(WATER_HINT));
  // Geen richting voor de maling en geen techniekkandidaat: geen voorstel, de hint staat bij de redenen.
  let ev2: EngineEvent[] = [bean()];
  ev2 = brew(ev2, ask(ev2, { water: noAlk }), { ...DUNE, finish: ['hollow'] });
  ev2 = brew(ev2, ask(ev2, { water: noAlk }), { ...DUNE, finish: ['bitter'] });
  const b = ask(ev2, { water: noAlk });
  assert.equal(b.trial, null);
  assert.equal(b.reasons.find(r => r.code === 'trial.water_unknown')?.text, WATER_HINT);
  // Zonder smaaklus (ander doel) geen hint.
  assert.ok(!ask(ev2, { water: noAlk, goal: 'balanced' }).reasons.some(r => r.code === 'trial.water_unknown'));
});

test('zelfgekozen techniek (meetronde 26 dec): ook dan proeven, met die techniek vast en nooit een techniekproef', () => {
  const own = { water: TAP_101, technique: 'hoffmann_ultimate' as const };
  let ev: EngineEvent[] = [bean('z', ['bloemig'])];
  ev = brew(ev, ask(ev, own), DUNE);
  ev = brew(ev, ask(ev, own), DUNE);
  const p = ask(ev, own);
  assert.equal(p.trial?.kind, 'water');
  assert.equal(p.trial!.series!.status, 'proposal');
  assert.deepEqual([p.trial!.control.technique, p.trial!.variant.technique], ['hoffmann_ultimate', 'hoffmann_ultimate']);
  // De hele reeks loopt door met de eigen keuze: A, B, A, B.
  const arms: string[] = [];
  for (let i = 0; i < 4; i++) {
    const x = ask(ev, own);
    arms.push(x.trial!.series!.arm);
    assert.equal(x.recipe.technique, 'hoffmann_ultimate');
    ev = brew(ev, x, { acidity: 'lively', liking: (x.trial!.series!.arm === 'variant' ? 4.5 : 3.5) as Liking, vsLast: i === 0 ? null : x.trial!.series!.arm === 'variant' ? 'better' : 'worse' });
    if (i === 0) {
      // Halverwege een andere techniek kiezen: de proef bepaalt die kop niet, en de app zegt dat hij stopt.
      const other = ask(ev, { water: TAP_101, technique: 'kasuya_46' });
      assert.equal(other.trial, null);
      assert.equal(other.recipe.technique, 'kasuya_46');
      assert.ok(other.warnings.some(w => /stopt die proef/.test(w)), other.warnings.join());
      assert.ok(!ask(ev, own).warnings.some(w => /stopt die proef/.test(w)));
    }
  }
  assert.deepEqual(arms, ['control', 'variant', 'control', 'variant']);
  assert.equal(seriesOutcomes(learnFacts(ev)).at(-1)?.preferred, 'variant');
  // Zonder water als hefboom en zonder richting voor de maling: geen techniekproef tegen je eigen keuze in.
  let ev2: EngineEvent[] = [bean('z', ['bloemig'])];
  for (let i = 0; i < 3; i++) ev2 = brew(ev2, ask(ev2, { technique: 'kasuya_46' }), DUNE);
  assert.equal(ask(ev2, { technique: 'kasuya_46' }).trial, null);
  assert.equal(ask(ev2).trial?.kind, 'technique', 'laat je de app kiezen, dan wel');
});

test('smaaksignalen: alleen de laatste vier geproefde koppen van de zak', () => {
  let ev: EngineEvent[] = [bean()];
  for (let i = 0; i < 3; i++) ev = brew(ev, ask(ev, { noTrial: true }), DUNE, { plain: true });
  for (let i = 0; i < 4; i++) ev = brew(ev, ask(ev, { noTrial: true }), { strength: 0, acidity: 'lively', goalHit: 'yes' }, { plain: true });
  assert.deepEqual(tasteSignals(learnFacts(ev), 'z'), { tasted: 4, misses: 0, bitterOrDrying: 0, sourOrHollow: 0 });
});

test('meetopstelling: een proef om en om is bijna zo goed als een blind paar en veel beter dan geen proef', () => {
  const w = TECH_WORLDS.find(x => x.name === 'regels kloppen deels (50 %)')!;
  const runs = 20;
  const onBest = (s: StrategyName): number => { let t = 0; for (let i = 0; i < runs; i++) t += simulateTechnique(s, w, 7000 + i).onBestShare; return t / runs; };
  const kasuya = onBest('altijd Kasuya'), pair = onBest('Engine 3 (regels + proeven)'), alt = onBest('Engine 3 (om en om)'), alt55 = onBest('Engine 3 (om en om, 55 % geproefd)');
  assert.ok(alt > kasuya + 0.12, `om en om ${alt} tegen altijd Kasuya ${kasuya}`);
  assert.ok(alt55 > kasuya + 0.08, `om en om, 55 % geproefd ${alt55} tegen ${kasuya}`);
  assert.ok(alt > pair - 0.08, `om en om ${alt} tegen paar ${pair}`);
});
