import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.ts';
import { learnFacts } from '../src/state.ts';
import { activeSeries, grindBiasFor, missingForVerdict, parseTrialId, seriesById, seriesOutcomes, seriesVerdict, tasteSignals, undecidedSeries, WATER_HINT } from '../src/series.ts';
import { mixed, waterTrialMix } from '../src/data/water.ts';
import { TRIAL_WORLD, simulateTechnique, type StrategyName } from '../eval/technique-sim.ts';
import { FLAVOR_WHEEL } from '../src/data/flavor-wheel.ts';
import { GRINDER_C3S_PRO } from '../src/data/grinder.ts';
import type { Acidity, Advice, EngineEvent, Finish, GoalHit, Liking, Missed, PairArm, PlanRequest, TechniqueId, VsLast, WaterInfo, WaterMix, WheelCategory } from '../src/types.ts';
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
  assert.equal(v.votes, 2, 'per kant gemiddeld: B twee keer beter (1) en A slechter (1)');
  assert.equal(v.nVotes, 3);
  assert.equal(v.text, '1 deel kraan, 1 deel demiwater wint duidelijk. Kop 2 en 4 (1 deel kraan, 1 deel demiwater) waren allebei beter dan de kop ervoor; kop 3 (puur kraanwater) was slechter. Kop 2 en 4 kregen gemiddeld 0,63 ster meer.');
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
  const later = ask(ev, { technique: 'kasuya_46' });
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
  assert.notEqual(ask(ev2).trial?.kind, 'technique', 'ook als de app kiest niet: die wisselt zelf van recept en leert van je sterren (27 dec 2026)');
});

test('smaaksignalen: alleen de laatste vier geproefde koppen van de zak', () => {
  let ev: EngineEvent[] = [bean()];
  for (let i = 0; i < 3; i++) ev = brew(ev, ask(ev, { noTrial: true }), DUNE, { plain: true });
  for (let i = 0; i < 4; i++) ev = brew(ev, ask(ev, { noTrial: true }), { strength: 0, acidity: 'lively', goalHit: 'yes' }, { plain: true });
  assert.deepEqual(tasteSignals(learnFacts(ev), 'z'), { tasted: 4, misses: 0, flatOrNoFruit: 0, bitterOrDrying: 0, sourOrHollow: 0 });
});

test('meetopstelling: een proef om en om is bijna zo goed als een blind paar en veel beter dan geen proef', () => {
  const runs = 20;
  const onBest = (s: StrategyName): number => { let t = 0; for (let i = 0; i < runs; i++) t += simulateTechnique(s, TRIAL_WORLD, 7000 + i).onBestShare; return t / runs; };
  const kasuya = onBest('altijd Kasuya'), pair = onBest('proeven tegen Kasuya (blind paar)'), alt = onBest('proeven tegen Kasuya (om en om)'), alt55 = onBest('proeven tegen Kasuya (om en om, 55 % geproefd)');
  assert.ok(alt > kasuya + 0.12, `om en om ${alt} tegen altijd Kasuya ${kasuya}`);
  assert.ok(alt55 > kasuya + 0.08, `om en om, 55 % geproefd ${alt55} tegen ${kasuya}`);
  assert.ok(alt > pair - 0.08, `om en om ${alt} tegen paar ${pair}`);
});

// ── Review 26 dec 2026 ──

/** Een volle waterproef met deze oordelen bij kop 2, 3 en 4 (en eventueel sterren per kop). */
function waterSeries(vs: readonly (VsLast | null)[], stars: readonly (Liking | null)[] = [null, null, null, null]) {
  let ev: EngineEvent[] = [bean()];
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE);
  for (let i = 0; i < 4; i++) ev = brew(ev, ask(ev, { water: TAP_101 }), { ...DUNE, liking: stars[i]!, vsLast: i === 0 ? null : vs[i - 1]! });
  const facts = learnFacts(ev);
  return seriesVerdict(facts, seriesById(facts, facts.cups.get(facts.cupOrder.at(-1)!)!.trialId!, 'z')!);
}

test('uitslag per kant: wie een nieuwe kop al snel "beter" noemt, laat kop B niet winnen', () => {
  // Drie keer "beter" bij gelijke sterren: B was beter dan A, maar A ook dan B. Dat is geen verschil (eerst won B).
  const s4 = [4, 4, 4, 4] as Liking[];
  const v = waterSeries(['better', 'better', 'better'], s4);
  assert.equal(v.preferred, 'none');
  assert.equal(v.text, 'Geen duidelijk verschil. Kop 2 en 4 (1 deel kraan, 1 deel demiwater) waren allebei beter dan de kop ervoor; kop 3 (puur kraanwater) was ook beter. Kop 2 en 4 kregen gemiddeld evenveel sterren.');
  assert.equal(waterSeries(['worse', 'worse', 'worse'], s4).preferred, 'none');
  // Een echt verschil wordt nog steeds gezien, in beide richtingen.
  assert.equal(waterSeries(['better', 'worse', 'better'], s4).preferred, 'variant');
  assert.equal(waterSeries(['worse', 'better', 'worse'], s4).preferred, 'control');
  // Zonder echt verschil, met de verdeling uit Jelles eigen koppen (13 keer beter, 6 gelijk, 2 slechter): geen kant heeft voorsprong.
  // De oude regel (alle stemmen optellen) gaf hier 54 % voor B en 18 % voor A.
  const p: Record<VsLast, number> = { better: 13 / 21, same: 6 / 21, worse: 2 / 21 };
  const all = Object.keys(p) as VsLast[];
  let b = 0, a = 0;
  for (const x of all) for (const y of all) for (const z of all) {
    const w = p[x] * p[y] * p[z], r = waterSeries([x, y, z], s4).preferred;
    if (r === 'variant') b += w; else if (r === 'control') a += w;
  }
  assert.ok(Math.abs(b - a) < 0.05, `B ${b.toFixed(2)} tegen A ${a.toFixed(2)}`);
});

test('uitslag: vergelijkingen van maar één kant tellen half, en de tekst zegt welke koppen vergeleken zijn', () => {
  const only2 = waterSeries(['better', null, null]);
  assert.equal(only2.votes, 0.5);
  assert.equal(only2.preferred, 'none', 'één keer "beter" is geen winnaar');
  assert.equal(only2.text, 'Geen duidelijk verschil. Kop 2 (1 deel kraan, 1 deel demiwater) was beter dan de kop ervoor.');
  // Met sterren die hetzelfde zeggen wel.
  assert.equal(waterSeries(['better', null, null], [3.5, 4, 3.5, 4] as Liking[]).preferred, 'variant');
  const mixedText = waterSeries(['better', 'same', 'same']).text;
  assert.match(mixedText, /waren één keer beter en één keer even goed dan de kop ervoor; kop 3 \(puur kraanwater\) was even goed\.$/);
});

/** Een wereld zonder verrassingen: elke kop loopt precies zo lang als de engine verwacht. */
function brewAsPredicted(events: EngineEvent[], a: Advice, taste: Taste | null, o: { plain?: boolean } = {}): EngineEvent[] {
  const end = Math.round(a.recipe.expectedEndSec!.mid);
  return brew(events, a, taste, o).map((e, i) => (i >= events.length && e.kind === 'brew.timer' && e.data.type !== 'start' ? { ...e, data: { ...e.data, tSec: end as Seconds } } : e));
}

test('een gewonnen maalproef telt één keer: de klik blijft één stap naast het advies en schuift niet door', () => {
  for (const technique of ['kasuya_46', 'hoffmann_ultimate'] as const) for (const [finish, d] of [['bitter', 1], ['hollow', -1]] as const) {
    const own = { technique };
    const miss: Taste = { ...DUNE, finish: [finish] };
    let ev: EngineEvent[] = [bean()];
    // Eerst een paar koppen, zodat de klik tot rust is.
    for (let i = 0; i < 8; i++) ev = brewAsPredicted(ev, ask(ev, { ...own, noTrial: true }), miss, { plain: true });
    const start = ask(ev, own);
    const click0 = start.recipe.grindClick!;
    const lo = GRINDER_C3S_PRO.adviceWindow.lo;
    if (d < 0 && click0 + d < lo) continue;
    assert.equal(start.trial?.kind, 'grind', `${technique} ${finish}`);
    for (let i = 0; i < 4; i++) {
      const x = ask(ev, own);
      const isB = x.trial!.series!.arm === 'variant';
      ev = brewAsPredicted(ev, x, { ...(isB ? { acidity: 'lively' as Acidity } : miss), liking: (isB ? 4.5 : 3.5) as Liking, vsLast: i === 0 ? null : isB ? 'better' : 'worse' });
    }
    const clicks: number[] = [];
    for (let i = 0; i < 8; i++) {
      const x = ask(ev, { ...own, noTrial: true });
      clicks.push(x.recipe.grindClick!);
      assert.ok(x.reasons.some(r => r.code === 'grind_time.trial_won'), 'de uitleg noemt de proef');
      ev = brewAsPredicted(ev, x, { acidity: 'lively', goalHit: 'yes' }, { plain: true });
    }
    assert.deepEqual(clicks, clicks.map(() => click0 + d), `${technique} ${finish}: start ${click0}`);
    const why = ask(ev, { ...own, noTrial: true }).reasons.find(r => r.code === 'grind_time.trial_won')!.text;
    assert.equal(why, `Klik ${click0 + d}: in je proef om en om met deze zak smaakte één klik ${d > 0 ? 'grover' : 'fijner'} beter dan wat de molen adviseert (klik ${click0}). Die voorkeur blijft staan.`);
  }
});

test('een maalproef en zijn winnaar blijven binnen het bereik waarin de molen adviseert', () => {
  const { lo, hi } = GRINDER_C3S_PRO.adviceWindow;
  const own = { technique: 'hoffmann_ultimate' as const };
  const hollow: Taste = { ...DUNE, finish: ['hollow'] };
  // Koppen die steeds veel te snel doorlopen: de molen gaat fijner tot de ondergrens.
  let ev: EngineEvent[] = [bean()];
  for (let i = 0; i < 12; i++) ev = brew(ev, ask(ev, { ...own, noTrial: true }), hollow, { plain: true });
  const a = ask(ev, own);
  assert.equal(a.recipe.grindClick, lo);
  assert.equal(a.trial, null, 'fijner dan de ondergrens stelt de app niet voor');
  // Grover mag daar wel.
  let ev2 = ev;
  for (let i = 0; i < 4; i++) ev2 = brew(ev2, ask(ev2, { ...own, noTrial: true }), { ...DUNE, finish: ['bitter'] }, { plain: true });
  assert.equal(ask(ev2, own).trial?.kind, 'grind');
  assert.ok(ask(ev2, own).trial!.variant.grindClick! <= hi);
});

test('kop 4 van een maalproef pas geproefd na de volgende kop: de voorkeur telt nog steeds één keer', () => {
  const own = { technique: 'kasuya_46' as const };
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  // `known`: zeggen kop 1 tot 3 al dat de variant wint? Dan had de kop erna de voorkeur al, anders nog niet.
  for (const known of [true, false]) {
    let ev: EngineEvent[] = [bean()];
    for (let i = 0; i < 8; i++) ev = brewAsPredicted(ev, ask(ev, { ...own, noTrial: true }), bitter, { plain: true });
    const click0 = ask(ev, own).recipe.grindClick!;
    for (let i = 0; i < 4; i++) {
      const isB = i % 2 === 1;
      const stars = (isB ? (known ? 4.5 : 4) : 4) as Liking;
      ev = brewAsPredicted(ev, ask(ev, own), i === 3 ? null : { ...(isB ? { acidity: 'lively' as Acidity } : bitter), liking: stars, vsLast: known && i > 0 ? (isB ? 'better' : 'worse') : null });
    }
    const facts4 = learnFacts(ev);
    const cup4 = facts4.cupOrder.at(-1)!;
    const next = ask(ev, { ...own, noTrial: true });
    assert.equal(next.recipe.grindClick, known ? click0 + 1 : click0, `kop 5, uitslag ${known ? 'al' : 'nog niet'} bekend`);
    ev = brewAsPredicted(ev, next, null, { plain: true });
    // Nu pas kop 4 proeven: grover wint.
    ev = [...ev, { id: `laat${known}`, at: tick(), device: 't', v: 1, kind: 'tasting', data: { ...(ev.findLast(e => e.kind === 'tasting')!.data as object), brewId: cup4, liking: 4.5, vsLast: 'better', finish: [] } } as unknown as EngineEvent];
    for (let i = 0; i < 4; i++) {
      const x = ask(ev, { ...own, noTrial: true });
      assert.equal(x.recipe.grindClick, click0 + 1, `kop ${6 + i}, uitslag ${known ? 'al' : 'nog niet'} bekend bij kop 5`);
      ev = brewAsPredicted(ev, x, null, { plain: true });
    }
  }
});

test('na een maalproef zonder winst staat de molen weer op de gewone klik, niet op die van kop 4', () => {
  const own = { technique: 'kasuya_46' as const };
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  const cases = [
    { name: 'gewone klik wint', b: { liking: 3.5 as Liking, vsLast: 'worse' as VsLast }, a: 'better' as VsLast },
    { name: 'geen verschil', b: { liking: 4 as Liking, vsLast: 'same' as VsLast }, a: 'same' as VsLast },
    { name: 'niet geproefd', b: null, a: null }
  ];
  for (const k of cases) {
    let ev: EngineEvent[] = [bean()];
    for (let i = 0; i < 8; i++) ev = brewAsPredicted(ev, ask(ev, { ...own, noTrial: true }), bitter, { plain: true });
    const click0 = ask(ev, own).recipe.grindClick!;
    for (let i = 0; i < 4; i++) ev = brewAsPredicted(ev, ask(ev, own), k.b === null ? null : i % 2 ? { ...bitter, ...k.b } : { ...bitter, liking: 4, vsLast: i ? k.a : null });
    for (let i = 0; i < 4; i++) {
      const x = ask(ev, { ...own, noTrial: true });
      assert.equal(x.recipe.grindClick, click0, `${k.name}, kop ${5 + i}`);
      assert.ok(!x.reasons.some(r => r.code === 'grind_time.trial_won'));
      ev = brewAsPredicted(ev, x, null, { plain: true });
    }
  }
});

test('techniekproef: elke techniek krijgt zijn eigen klik; A blijft op die van kop 1, B mag na zijn eerste kop bijstellen (review 26 dec 2026, punt 6)', () => {
  // Een techniekproef die al liep voor de nieuwe koppeling (27 dec 2026): de engine stelt hem op de V60 niet meer voor, maar maakt hem af.
  let ev: EngineEvent[] = [bean('z', ['bloemig'])];
  const kasuya = { technique: 'kasuya_46' as const, noTrial: true };
  for (let i = 0; i < 3; i++) ev = brewAsPredicted(ev, ask(ev, kasuya), { acidity: 'lively', goalHit: 'yes', liking: 4 }, { plain: true });
  const first = ask(ev, kasuya), variant: TechniqueId = 'wendelboe', from = ev.length;
  const own = ask(ev, { technique: variant, noTrial: true }).recipe.grindClick!;
  assert.notEqual(own, first.recipe.grindClick, 'anders toetst deze test niets');
  ev = brewAsPredicted(ev, first, { liking: 4 }, { plain: true }).map((e, i) => (i >= from && e.kind === 'brew.plan' ? { ...e, data: { ...e.data, trialId: `tech:z:${variant}:1`, trialArm: 'control' as const } } : e));
  const clicks: number[] = [first.recipe.grindClick!];
  for (let i = 1; i < 4; i++) {
    const a = ask(ev);
    assert.equal(a.trial?.series?.step, i + 1);
    assert.equal(a.trial!.variant.technique, variant);
    assert.equal(a.recipe.technique, i % 2 ? variant : 'kasuya_46', 'de proef bepaalt het recept, niet de keuze op sterren');
    assert.ok(!a.reasons.some(r => r.code.startsWith('technique.')), a.reasons.map(r => r.code).join());
    clicks.push(a.recipe.grindClick!);
    assert.match(a.reasons.find(r => r.code === 'trial.series_next')!.text, /Elke techniek krijgt de klik die bij haar hoort\.$/);
    ev = brewAsPredicted(ev, a, { liking: 4, vsLast: 'same' });
  }
  assert.equal(clicks[0], first.recipe.grindClick);
  assert.equal(clicks[2], clicks[0], 'A blijft gelijk');
  assert.equal(clicks[1], own);
  const facts = learnFacts(ev);
  const o = seriesOutcomes(facts).find(x => x.lever === 'technique')!;
  assert.equal(o.control.grindClick, clicks[0]);
  assert.equal(o.variant.grindClick, clicks[3], 'vastgelegd zoals gezet');
});

test('een maalvoorkeur geldt alleen voor die zak: een nieuwe zak begint op de gewone klik van die techniek', () => {
  const own = { technique: 'kasuya_46' as const };
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  let ev: EngineEvent[] = [bean(), bean('y')];
  for (let i = 0; i < 8; i++) ev = brewAsPredicted(ev, ask(ev, { ...own, noTrial: true }), bitter, { plain: true });
  const click0 = ask(ev, own).recipe.grindClick!;
  for (let i = 0; i < 4; i++) ev = brewAsPredicted(ev, ask(ev, own), i % 2 ? { acidity: 'lively', liking: 4.5, vsLast: 'better' } : { ...bitter, liking: 3.5, vsLast: i ? 'worse' : null });
  assert.equal(ask(ev, { ...own, noTrial: true }).recipe.grindClick, click0 + 1);
  assert.equal(ask(ev, { ...own, beanId: 'y', noTrial: true }).recipe.grindClick, click0);
});

// ── Review 26 dec 2026, stap 3 ──

/** Twee vlakke koppen en dan een waterproef om en om met deze sterren en vergelijkingen; geeft de events en het nummer van de proef. */
function waterTrial(ev: EngineEvent[], tastes: readonly (Taste | null)[], o: Partial<PlanRequest> = {}): { ev: EngineEvent[]; id: string } {
  let id = '';
  for (const t of tastes) {
    const a = ask(ev, { water: TAP_101, ...o });
    assert.equal(a.trial?.kind, 'water');
    id = a.trial!.id;
    ev = brew(ev, a, t);
  }
  return { ev, id };
}
const twoFlat = (): EngineEvent[] => { let ev: EngineEvent[] = [bean()]; for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE); return ev; };
const star = (a: number, b: number): Taste[] => [a, b, a, b].map((x, i) => ({ ...DUNE, liking: x as Liking, vsLast: i === 0 ? null : i % 2 ? 'better' : 'worse' }));

test('uitslag (punt 4): duidelijk pas vanaf score 3 met een vergelijking van beide kanten, anders een lichte aanwijzing', () => {
  const s = (vs: (VsLast | null)[], stars: number[]) => waterSeries(vs, stars as Liking[]);
  // Alle vergelijkingen dezelfde kant op én een halve ster verschil: precies 3.
  assert.equal(s(['better', 'worse', 'better'], [3.5, 4, 3.5, 4]).strength, 'clear');
  // Alleen de vergelijkingen, of maar een kwart ster erbij: lichte aanwijzing, en de tekst zegt dat het toeval kan zijn.
  const hint = s(['better', 'worse', 'better'], [3.5, 4, 3.5, 3.5]);
  assert.deepEqual([hint.preferred, hint.strength], ['variant', 'hint']);
  assert.match(hint.text, /^Lichte aanwijzing voor 1 deel kraan, 1 deel demiwater\. .*Dit kan ook toeval zijn\.$/);
  assert.equal(s(['better', 'worse', 'better'], [4, 4, 4, 4]).strength, 'hint');
  // Veel sterren verschil maar maar één kant vergeleken, of helemaal niet: nooit "duidelijk".
  assert.deepEqual([s(['better', null, null], [3, 5, 3, 5]).preferred, s(['better', null, null], [3, 5, 3, 5]).strength], ['variant', 'hint']);
  assert.equal(s([null, null, null], [3, 5, 3, 5]).strength, 'hint');
  assert.equal(s(['better', 'better', 'better'], [4, 4, 4, 4]).strength, null, 'zonder winnaar geen zekerheid');
});

test('waterproef (punt 8): een duidelijke uitslag geldt voor elke zak, een lichte aanwijzing of geen verschil alleen voor deze zak', () => {
  const other = (ev: EngineEvent[]): Advice => {
    let x: EngineEvent[] = [...ev, bean('y')];
    const o = { water: TAP_101, beanId: 'y' };
    for (let i = 0; i < 2; i++) x = brew(x, ask(x, o), DUNE).map((e, k) => (k >= x.length && e.kind === 'brew.plan' ? { ...e, data: { ...e.data, beanId: 'y' } } : e));
    return ask(x, o);
  };
  const again = (ev: EngineEvent[]): Advice => { for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, { water: TAP_101 }), DUNE); return ask(ev, { water: TAP_101 }); };
  const clear = waterTrial(twoFlat(), star(3.5, 4)).ev, hint = waterTrial(twoFlat(), star(4, 4)).ev;
  const none = waterTrial(twoFlat(), [{ ...DUNE, liking: 4 as Liking }, ...(['better', 'better', 'better'] as VsLast[]).map(v => ({ ...DUNE, liking: 4 as Liking, vsLast: v }))]).ev;
  assert.deepEqual([clear, hint, none].map(e => seriesOutcomes(learnFacts(e)).at(-1)!.strength), ['clear', 'hint', null]);
  for (const e of [clear, hint, none]) assert.notEqual(again(e).trial?.kind, 'water', 'op dezelfde zak is hij klaar');
  assert.notEqual(other(clear).trial?.kind, 'water', 'duidelijk: ook voor een andere zak');
  assert.equal(other(hint).trial?.kind, 'water');
  assert.equal(other(none).trial?.kind, 'water');
});

test('waterproef (punt 8): na een proef zonder duidelijke uitslag gaat op een andere zak eerst de maling voor', () => {
  const bitter: Taste = { ...DUNE, finish: ['bitter'] };
  const before = waterTrial(twoFlat(), star(4, 4)).ev;
  const o = { water: TAP_101, beanId: 'y' };
  let ev: EngineEvent[] = [...before, bean('y')];
  for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, o), bitter).map((e, k) => (k >= ev.length && e.kind === 'brew.plan' ? { ...e, data: { ...e.data, beanId: 'y' } } : e));
  assert.equal(ask(ev, o).trial?.kind, 'grind');
});

test('waterproef (punt 9): alleen bij een vlakke of fruitarme kop, en niet bij een scherpe', () => {
  const after = (t: Taste): Advice => { let ev: EngineEvent[] = [bean()]; for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, { water: TAP_101 }), t); return ask(ev, { water: TAP_101 }); };
  assert.equal(after({ acidity: 'flat', goalHit: 'almost' }).trial?.kind, 'water');
  assert.equal(after({ acidity: 'lively', goalHit: 'no', missed: 'fruit' }).trial?.kind, 'water');
  for (const t of [{ acidity: 'lively', goalHit: 'no', missed: 'body' }, { acidity: 'lively', goalHit: 'almost', missed: 'sweet' }, { acidity: 'sharp', goalHit: 'no', missed: 'fruit' }] as Taste[])
    assert.notEqual(after(t).trial?.kind, 'water', JSON.stringify(t));
  assert.match(after({ acidity: 'flat', goalHit: 'almost' }).trial!.series!.why, /^In 2 van je laatste 2 koppen van deze zak was de zuurgraad vlak of kwam het fruit niet door\./);
  // Ook de hint over onbekende alkaliniteit alleen bij zo'n smaakreden.
  const noAlk: WaterInfo = { alkalinityCaCO3: null, hardnessMgL: 129, dilution: { tapParts: 1, demiParts: 0 } };
  let ev: EngineEvent[] = [bean()];
  for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, { water: noAlk }), { acidity: 'lively', goalHit: 'no', missed: 'body', finish: ['bitter'] });
  assert.ok(!ask(ev, { water: noAlk }).trial!.series!.why.includes(WATER_HINT));
});

test('volle proef met te weinig ingevuld (punt 7): geen lopende proef, wel een melding; alsnog invullen geeft de uitslag', () => {
  const { ev, id } = waterTrial(twoFlat(), [{ ...DUNE }, null, null, { strength: 0 }]);
  const facts = learnFacts(ev);
  assert.equal(activeSeries(facts, 'z'), null);
  assert.equal(undecidedSeries(facts, 'z')?.id, id);
  const a = ask(ev, { water: TAP_101 });
  assert.ok(a.warnings.some(w => /^Je proef om en om met deze zak is klaar, maar er is te weinig ingevuld/.test(w)), a.warnings.join());
  assert.ok(!a.reasons.some(r => r.code === 'technique.trial_pending'), 'niet meer "er loopt al een proef"');
  // Wat er per kop mist. Kop 4: de vorige geproefde kop is kop 1, de andere kant.
  const cups = facts.cupOrder.filter(c => facts.cups.get(c)!.trialId === id);
  assert.deepEqual(missingForVerdict(facts, cups[0]!), { stars: true, compare: false });
  assert.deepEqual(missingForVerdict(facts, cups[3]!), { stars: true, compare: true });
  assert.equal(missingForVerdict(facts, facts.cupOrder[0]!), null, 'een gewone kop mist niets');
  const taste = (brewId: string, liking: number, vsLast: VsLast | null): EngineEvent => ({ id: `x${n++}`, at: tick(), device: 't', v: 1, kind: 'tasting', data: {
    brewId, minutesAfter: 5, late: true, strength: 0, acidity: null, finish: [], liking: liking as Liking, goalHit: null, vsLast, missed: null, cata: [], noteHits: [], legacyScores: null, note: '' } });
  const filled = learnFacts([...ev, taste(cups[0]!, 3.5, null), taste(cups[3]!, 4.5, 'better')]);
  assert.equal(undecidedSeries(filled, 'z'), null);
  assert.equal(seriesOutcomes(filled).find(o => o.id === id)?.preferred, 'variant');
});

test('andere maat of ander doel tijdens een proef (punt 10): het recept van kop 1 blijft, en het advies zegt dat', () => {
  const note = (a: Advice): string | undefined => a.warnings.find(w => /van kop 1 aan/.test(w));
  for (const technique of ['kasuya_46', 'hoffmann_ultimate', 'hoffmann_one_cup'] as const) for (const cupG of [200, 250, 350, 420]) {
    const o = { water: TAP_101, technique, cupG: cupG as Grams };
    let ev: EngineEvent[] = [bean()];
    for (let i = 0; i < 2; i++) ev = brew(ev, ask(ev, o), DUNE);
    const first = ask(ev, o);
    ev = brew(ev, first, { ...DUNE, liking: 3.5 as Liking });
    const at = `${technique} ${cupG}`;
    const same = ask(ev, o);
    assert.equal(same.trial?.series?.step, 2, at);
    assert.equal(note(same), undefined, `${at}: zelfde vraag, geen melding`);
    const size = ask(ev, { ...o, cupG: (cupG + 60) as Grams });
    assert.equal(size.recipe.waterG, first.recipe.waterG, at);
    assert.match(note(size) ?? '', new RegExp(`^Deze kop houdt de hoeveelheid van kop 1 aan: ongeveer ${Math.round(cupG / 10) * 10} g in de kop, niet ${cupG + 60} g\\.`), at);
    // Het doel bepaalt bij Kasuya de eerste giet en bij de andere recepten (helder en fris) de dosis en de maling: die van kop 1 blijven.
    for (const goal of ['rich', null] as const) {
      const g = ask(ev, { ...o, goal });
      assert.deepEqual(g.recipe.pours.map(p => p.toG), same.recipe.pours.map(p => p.toG), `${at} ${goal}`);
      assert.deepEqual([g.recipe.doseG, g.recipe.grindClick], [same.recipe.doseG, same.recipe.grindClick], `${at} ${goal}`);
      assert.match(note(g) ?? '', /^Deze kop houdt het doel van kop 1 aan/, `${at} ${goal}`);
    }
  }
});
