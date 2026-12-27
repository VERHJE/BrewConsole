import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { learnFacts } from '../src/state.ts';
import { categoriesOf, chooseTechnique, recurringFeedback, roastClassOf, similarBeans, techniqueOrderFor } from '../src/technique.ts';
import { ORDER_BONUS, outlook, type StarCup } from '../src/taste-model.ts';
import type { TechniqueRequest } from '../src/technique.ts';
import { buildRecipe } from '../src/recipe.ts';
import { FLAVOR_WHEEL } from '../src/data/flavor-wheel.ts';
import { TECHNIQUES } from '../src/data/techniques.ts';
import { TECH_SCENARIO, TECH_WORLDS, simulateTechnique, type StrategyName } from '../eval/technique-sim.ts';
import type { Acidity, EngineEvent, Finish, ProcessBase, RoastLevel, TechniqueId, WheelCategory } from '../src/types.ts';
import type { EpochMs, Grams } from '../src/units.ts';

let clock = 1_790_000_000_000;
let n = 0;
const tick = (): EpochMs => (clock += 1000) as EpochMs;
const tag = (c: WheelCategory): string => FLAVOR_WHEEL.find(x => x.key === c)!.subgroups[0]!.tags[0]!.tag;

function bean(beanId: string, o: { process?: ProcessBase; roast?: RoastLevel; cats?: WheelCategory[]; special?: boolean; bagSizeG?: number } = {}): EngineEvent {
  return { id: `b:${beanId}:${n++}`, at: tick(), device: 't', v: 1, kind: 'bean.upsert', data: { beanId, sources: {}, legacy: null, fields: {
    name: beanId, ...(o.roast ? { roastLevel: o.roast } : {}), ...(o.bagSizeG ? { bagSizeG: o.bagSizeG } : {}),
    process: { base: o.process ?? 'unknown', fermentation: o.special ? ['anaerobic'] : [], experimental: false, decaf: null, ambiguousTerm: null },
    notes: { raw: (o.cats ?? []).map(tag), tags: (o.cats ?? []).map(tag), unmapped: [] } } as never } };
}
function cup(brewId: string, beanId: string | null, o: { tech?: TechniqueId; trialId?: string | null; acidity?: Acidity | null; finish?: Finish[]; tasted?: boolean; stars?: number } = {}): EngineEvent[] {
  const { recipe } = buildRecipe({ technique: o.tech ?? 'kasuya_46', method: o.tech?.startsWith('chemex') ? 'chemex' : 'v60', doseG: 20, waterG: 300 });
  const ev: EngineEvent[] = [{ id: `${brewId}:p${n++}`, at: tick(), device: 't', v: 1, kind: 'brew.plan', data: { brewId, beanId, goal: null, engine: { name: 't', version: '1' }, recipe, trialId: o.trialId ?? null, legacy: null } }];
  if (o.tasted !== false) ev.push({ id: `${brewId}:t${n++}`, at: tick(), device: 't', v: 1, kind: 'tasting', data: { brewId, minutesAfter: null, late: false, strength: 0, acidity: o.acidity ?? null, finish: o.finish ?? [], liking: (o.stars ?? null) as never, goalHit: null, vsLast: null, missed: null, cata: [], noteHits: [], legacyScores: null, note: '' } });
  return ev;
}
function trial(trialId: string, beanId: string | null, control: TechniqueId, variant: TechniqueId, preferred: 'control' | 'variant' | 'none'): EngineEvent {
  return { id: `${trialId}:r${n++}`, at: tick(), device: 't', v: 1, kind: 'pair.trial', data: { trialId, beanId, method: 'v60', waterG: 300 as Grams, kind: 'technique',
    control: { doseG: 20 as Grams, technique: control, grindClick: null }, variant: { doseG: 20 as Grams, technique: variant, grindClick: null }, preferred, brighter: null } };
}
const two = (id: string, b: string | null): EngineEvent[] => [...cup(`${id}a`, b), ...cup(`${id}b`, b)];
const req = (beanId: string | null, o: Partial<TechniqueRequest> = {}): TechniqueRequest => ({ beanId, method: 'v60', cupG: 300, technique: null, ...o });
const choose = (events: EngineEvent[], r: TechniqueRequest) => chooseTechnique(learnFacts(events), r);

test('Chemex: recept per portie als besluit, direct en zonder proef', () => {
  const want: ReadonlyArray<[number, TechniqueId]> = [[250, 'chemex_howell_cup'], [340, 'chemex_howell_cup'], [400, 'chemex_howell_cup'], [450, 'chemex_stumptown'], [550, 'chemex_stumptown'], [680, 'chemex_barefoot']];
  for (const [cupG, t] of want) {
    const c = choose([bean('z')], req('z', { method: 'chemex', cupG }));
    assert.equal(c.technique, t, `${cupG} g`);
    assert.equal(c.source, 'rule_direct');
    assert.equal(c.trial, null);
  }
});
test('Chemex: na twee geproefde koppen volgt een proef tussen twee Chemex-recepten; de winnaar wordt de keuze voor die zak', () => {
  const ccup = (id: string): EngineEvent[] => cup(id, 'z', { tech: 'chemex_howell_cup' });
  const r = req('z', { method: 'chemex', cupG: 340 });
  assert.equal(choose([bean('z'), ...ccup('a')], r).trial, null);
  const c = choose([bean('z'), ...ccup('a'), ...ccup('b')], r);
  assert.equal(c.technique, 'chemex_howell_cup');
  assert.deepEqual([c.trial?.control, c.trial?.variant], ['chemex_howell_cup', 'chemex_ox']);
  // Gewonnen proef: de winnaar wint, ook als er een V60-proef van dezelfde zak bestaat.
  const won = [bean('z'), ...ccup('a'), ...ccup('b'), trial('t1', 'z', 'chemex_howell_cup', 'chemex_ox', 'variant')];
  assert.equal(choose(won, r).technique, 'chemex_ox');
  const mixed = [...won, trial('t2', 'z', 'kasuya_46', 'gagne', 'variant')];
  assert.equal(choose(mixed, r).technique, 'chemex_ox');
  assert.equal(choose(mixed, req('z')).technique, 'gagne');
});
test('een Chemex-recept wordt op de V60 nooit gekozen, ook niet na een gewonnen proef', () => {
  const events = [bean('z'), ...two('k', 'z'), trial('t1', 'z', 'kasuya_46', 'chemex_stumptown', 'variant')];
  assert.equal(choose(events, req('z')).technique, 'kasuya_46');
  assert.notEqual(choose(events, req('z', { method: 'chemex', cupG: 650 })).technique, 'kasuya_46');
});
test('niets bekend over de koffie: Kasuya als eerste', () => {
  const c = choose([bean('z')], req('z'));
  assert.deepEqual([c.technique, c.source, c.ruleId, c.trial, c.kasuyaFirstPourShare], ['kasuya_46', 'order', 'fallback', null, null]);
});
test('onbekende zak (null) en zak zonder gegevens werken ook', () => {
  assert.equal(choose([], req(null)).technique, 'kasuya_46');
  assert.equal(choose([], req('bestaat-niet')).technique, 'kasuya_46');
});
test('zelf gekozen techniek wint altijd, zonder proef', () => {
  const c = choose([bean('z', { cats: ['bloemig'] }), ...two('a', 'z')], req('z', { technique: 'april' }));
  assert.deepEqual([c.technique, c.source, c.trial], ['april', 'user', null]);
});

// ── V60: de lijst per soort koffie (27 dec 2026, docs/engine3/24-koppeling-boon-en-recept.md) ──
const order = (o: Parameters<typeof bean>[1], cupG = 280, feedback?: TechniqueRequest['feedback']) => techniqueOrderFor(learnFacts([bean('z', o)]), { beanId: 'z', cupG, ...(feedback ? { feedback } : {}) });
test('de lijst per soort koffie, zoals afgesproken', () => {
  const natural = { process: 'natural' as const, roast: 'light' as const }, washed = { process: 'washed' as const, roast: 'light' as const };
  assert.deepEqual(order({ ...natural, special: true, cats: ['fruitig'] }), ['hoffmann_one_cup', 'kasuya_46', 'hedrick_one_and_done']);
  assert.deepEqual(order({ ...natural, cats: ['fruitig'] }), ['kasuya_46', 'hoffmann_one_cup', 'hedrick_one_and_done']);
  assert.deepEqual(order({ ...natural, process: 'honey', cats: ['fruitig'] }), ['kasuya_46', 'hoffmann_one_cup', 'hedrick_one_and_done']);
  assert.deepEqual(order({ ...natural, cats: ['bloemig', 'fruitig'] }), ['hoffmann_one_cup', 'wendelboe', 'kasuya_46']);
  assert.deepEqual(order({ ...washed, cats: ['bloemig'] }), ['wendelboe', 'hoffmann_one_cup', 'gagne']);
  assert.deepEqual(order({ ...washed, cats: ['fruitig'] }), ['hoffmann_ultimate', 'gagne', 'rao']);
  assert.deepEqual(order({ process: 'washed', roast: 'medium', cats: ['notig_cacao'] }), ['kasuya_46', 'hoffmann_ultimate', 'april']);
  assert.deepEqual(order({ process: 'washed', roast: 'medium', cats: ['bloemig'] }), ['wendelboe', 'hoffmann_one_cup', 'kasuya_46']);
  assert.deepEqual(order({ ...natural, roast: 'dark', special: true }), ['kasuya_46', 'hedrick_one_and_done'], 'donker gaat voor');
  assert.deepEqual(order({}), ['kasuya_46', 'hoffmann_one_cup', 'hoffmann_ultimate']);
});
test('een grote kop: nooit het recept van Hoffmann voor één kop of een giet die niet in de V60 past, niet uit de lijst en niet op je sterren', () => {
  for (const process of ['washed', 'natural', 'honey', 'unknown'] as const) for (const special of [true, false]) for (const roast of ['light', 'medium', 'dark'] as const) for (const cats of [[], ['bloemig'], ['fruitig'], ['zoet']] as WheelCategory[][]) {
    const list = order({ process, special, roast, cats }, 400);
    assert.ok(list.length >= 2 && !list.includes('hoffmann_one_cup') && !list.includes('hedrick_one_and_done'), list.join());
    assert.equal(new Set(list).size, list.length);
    assert.ok(order({ process, special, roast, cats }).length >= 2);
  }
  assert.deepEqual(order({ process: 'natural', special: true }, 400), ['kasuya_46', 'hoffmann_ultimate'], 'kleine gieten vooraan: dat is hier Kasuya');
  assert.deepEqual(order({ roast: 'dark' }, 400), ['kasuya_46', 'hoffmann_ultimate'], 'Hedrick valt af; de algemene lijst vult aan');
  const fan = [bean('z'), ...[0, 1, 2, 3, 4].flatMap(i => cup(`h${i}`, 'z', { tech: 'hoffmann_one_cup', stars: 5 })), ...cup('k', 'z', { stars: 3 })];
  assert.equal(choose(fan, req('z', { cupG: 280 })).technique, 'hoffmann_one_cup');
  assert.notEqual(choose(fan, req('z', { cupG: 400 })).technique, 'hoffmann_one_cup');
  const one = [bean('z'), ...[0, 1, 2, 3, 4].flatMap(i => cup(`o${i}`, 'z', { tech: 'hedrick_one_and_done', stars: 5 })), ...cup('k2', 'z', { stars: 3 })];
  assert.equal(choose(one, req('z', { cupG: 280 })).technique, 'hedrick_one_and_done');
  assert.notEqual(choose(one, req('z', { cupG: 400 })).technique, 'hedrick_one_and_done', 'dan zou de app zijn eigen keuze meteen afraden');
});
test('kop 1 en 2 van een koffie zijn twee verschillende recepten uit de lijst; zonder sterren gewoon op volgorde', () => {
  const b = bean('z', { process: 'natural', roast: 'light', special: true });
  const a1 = choose([b], req('z', { cupG: 280 }));
  assert.deepEqual([a1.technique, a1.source, a1.ruleId, a1.trial, a1.reasons[0]!.code], ['hoffmann_one_cup', 'order', 'v60.special', null, 'technique.order_first']);
  assert.match(a1.reasons[0]!.text, /^Hoffmann \(1 kop\) voor de eerste kop van deze koffie\. Anaeroob/);
  const a2 = choose([b, ...cup('a', 'z', { tech: 'hoffmann_one_cup', tasted: false })], req('z', { cupG: 280 }));
  assert.equal(a2.technique, 'hoffmann_one_cup', 'klaargezet maar nooit gezet of geproefd telt niet');
  const a3 = choose([b, ...cup('a', 'z', { tech: 'hoffmann_one_cup' })], req('z', { cupG: 280 }));
  assert.deepEqual([a3.technique, a3.source, a3.reasons[0]!.code], ['kasuya_46', 'order', 'technique.order_next']);
  // Koos je zelf iets buiten de lijst, dan is kop 2 gewoon het eerste van de lijst.
  assert.equal(choose([b, ...cup('a', 'z', { tech: 'rao' })], req('z', { cupG: 280 })).technique, 'hoffmann_one_cup');
});
test('eigen sterren van andere zakken sturen al vanaf kop 1, en kop 2 wordt het recept waar je bij dit soort koffie het minst van weet', () => {
  const kind = { process: 'natural' as const, roast: 'light' as const, cats: ['fruitig'] as WheelCategory[] };
  const past = ['a', 'b', 'c'].flatMap(id => [bean(id, kind), ...cup(`${id}k`, id, { stars: 3 }), ...cup(`${id}h`, id, { tech: 'hoffmann_one_cup', stars: 4.75 })]);
  const first = choose([...past, bean('z', kind)], req('z', { cupG: 280 }));
  assert.equal(first.technique, 'hoffmann_one_cup', 'Kasuya staat bovenaan de lijst, maar scoorde bij jou steeds lager');
  assert.match(first.reasons[0]!.text, /op basis van je eerdere koppen\.$/);
  const second = choose([...past, bean('z', kind), ...cup('z1', 'z', { tech: 'hoffmann_one_cup' })], req('z', { cupG: 280 }));
  assert.equal(second.technique, 'hedrick_one_and_done', 'nog nooit geproefd bij natural, Kasuya al drie keer');
});
test('vanaf kop 3 beslissen je sterren: een duidelijke favoriet blijft, en een recept dat tegenvalt gaat weg', () => {
  const b = bean('z', { process: 'natural', roast: 'light', cats: ['fruitig'] });
  const fan = choose([b, ...cup('a', 'z', { stars: 3 }), ...cup('b', 'z', { tech: 'april', stars: 5 }), ...cup('c', 'z', { tech: 'april', stars: 5 }), ...cup('d', 'z', { tech: 'april', stars: 5 })], req('z', { cupG: 280 }));
  assert.deepEqual([fan.technique, fan.source, fan.reasons[0]!.code], ['april', 'stars', 'technique.stars_best'], 'ook een recept buiten de lijst, zelf gekozen');
  assert.match(fan.reasons[0]!.text, /Je gaf het bij deze koffie gemiddeld 5 sterren \(3 koppen\)\./);
  const bad = choose([b, ...cup('a', 'z', { stars: 2 }), ...cup('b', 'z', { stars: 2 }), ...cup('c', 'z', { tech: 'hoffmann_one_cup', stars: 4 })], req('z', { cupG: 280 }));
  assert.notEqual(bad.technique, 'kasuya_46');
});
test('om te vergelijken: alleen als het de rest van de zak nog iets oplevert, en de uitleg noemt wat bovenaan staat', () => {
  const kind = { process: 'natural' as const, roast: 'light' as const, cats: ['fruitig'] as WheelCategory[] };
  const cups = [...cup('a', 'z', { stars: 4.25 }), ...cup('b', 'z', { tech: 'hoffmann_one_cup', stars: 4 }), ...cup('c', 'z', { stars: 4.25 })];
  const early = choose([bean('z', { ...kind, bagSizeG: 1000 }), ...cups], req('z', { cupG: 280 }));
  assert.equal(early.reasons[0]!.code, 'technique.stars_compare');
  assert.match(early.reasons[0]!.text, /om te vergelijken\. Kasuya 4:6 staat bij deze koffie nu bovenaan/);
  // Dezelfde koppen, maar de zak (80 g, 3 × 20 g gezet) geeft nog één kop: dan het recept met de hoogste verwachting.
  const last = choose([bean('z', { ...kind, bagSizeG: 80 }), ...cups], req('z', { cupG: 280 }));
  assert.deepEqual([last.technique, last.reasons[0]!.code], ['kasuya_46', 'technique.stars_best']);
});
test('zonder zak telt wat je eerder proefde wel mee, maar er is geen kop 1 en 2', () => {
  const cups = [1, 2, 3, 4].flatMap(i => [...cup(`h${i}`, null, { tech: 'hoffmann_one_cup', stars: 5 }), ...cup(`k${i}`, null, { stars: 2.5 })]);
  const c = choose(cups, req(null, { cupG: 280 }));
  assert.deepEqual([c.technique, c.source, c.reasons[0]!.code], ['hoffmann_one_cup', 'order', 'technique.no_bag']);
});
test('sterrenmodel: niets weten geeft de lijst terug, meer sterren verhogen de verwachting, en samenvoegen verandert niets', () => {
  const ts: TechniqueId[] = ['kasuya_46', 'april', 'rao'];
  const bonus = (t: TechniqueId): number => ORDER_BONUS[ts.indexOf(t)] ?? 0;
  const q = { bag: 'z', beanClass: 'natural|light' };
  const none = outlook([], q, ts, bonus, 1);
  assert.deepEqual(none.map(o => Math.round(o.expected * 100) / 100), [3.88, 3.85, 3.83]);
  assert.deepEqual(none.map(o => o.score), none.map(o => o.expected), 'laatste kop: alleen de verwachting telt');
  const c = (stars: number, technique: TechniqueId = 'rao', bag = 'z'): StarCup => ({ bag, beanClass: 'natural|light', technique, stars, bonus: bonus(technique) });
  fc.assert(fc.property(fc.array(fc.tuple(fc.constantFrom(...ts), fc.constantFrom('z', 'y'), fc.integer({ min: 4, max: 20 })), { maxLength: 12 }), fc.integer({ min: 4, max: 19 }), (xs, s) => {
    const cups = xs.map(([t, bag, v]) => c(v / 4, t, bag));
    const lo = outlook([...cups, c(s / 4)], q, ts, bonus, 5), hi = outlook([...cups, c((s + 1) / 4)], q, ts, bonus, 5);
    assert.ok(hi[2]!.expected > lo[2]!.expected, 'een ster meer voor Rao verhoogt de verwachting van Rao');
    assert.ok(hi[2]!.expected - lo[2]!.expected > hi[0]!.expected - lo[0]!.expected - 1e-9, 'en die van Rao het meest');
    for (const o of [...lo, ...hi]) assert.ok(o.score >= o.expected - 1e-12 && Number.isFinite(o.score));
    const shuffled = outlook([...cups, c(s / 4)].reverse(), q, ts, bonus, 5);
    shuffled.forEach((o, i) => assert.ok(Math.abs(o.score - lo[i]!.score) < 1e-9));
  }), { numRuns: 200 });
});
test('een jaar aan koppen rekent snel genoeg voor elke tik op het scherm', () => {
  const ts: TechniqueId[] = ['kasuya_46', 'hoffmann_ultimate', 'hoffmann_one_cup', 'april'];
  const ev = Array.from({ length: 60 }, (_, b) => [bean(`z${b}`, { process: 'natural', roast: 'light' }), ...Array.from({ length: 10 }, (_, i) => cup(`c${b}_${i}`, `z${b}`, { tech: ts[i % 4]!, stars: 3 + ((b + i) % 5) / 4 })).flat()]).flat();
  const facts = learnFacts(ev);
  chooseTechnique(facts, req('z59', { cupG: 280 }));
  const t0 = performance.now();
  for (let i = 0; i < 5; i++) chooseTechnique(facts, req('z59', { cupG: 280 }));
  const each = (performance.now() - t0) / 5;
  assert.ok(each < 150, `${each.toFixed(0)} ms per keuze bij 600 koppen`);
});
test('Chemex: ongeproefde koppen en proefkoppen tellen niet als controle', () => {
  const t = { tech: 'chemex_howell_cup' as const }, r = req('z', { method: 'chemex', cupG: 340 });
  const c = choose([bean('z'), ...cup('a', 'z', { ...t, tasted: false }), ...cup('b', 'z', { ...t, tasted: false }), ...cup('c', 'z', { ...t, trialId: 'x' }), ...cup('d', 'z', { ...t, trialId: 'x' })], r);
  assert.equal(c.trial, null);
});
test('licht gebrand met terugkerend zuur of hol zet Gagné vooraan; één klacht is nog niet terugkerend', () => {
  const b = bean('z', { roast: 'light', process: 'natural' }), list = (ev: EngineEvent[], id = 'z') => techniqueOrderFor(learnFacts(ev), { beanId: id, cupG: 280 });
  assert.equal(list([b, ...cup('a', 'z', { acidity: 'sharp' }), ...cup('b', 'z')])[0], 'kasuya_46');
  assert.deepEqual(list([b, ...cup('a', 'z', { acidity: 'sharp' }), ...cup('b', 'z', { finish: ['hollow'] })]).slice(0, 2), ['gagne', 'kasuya_46']);
  assert.equal(list([bean('d', { roast: 'dark' }), ...cup('a', 'd', { acidity: 'sharp' }), ...cup('b', 'd', { acidity: 'sharp' })], 'd')[0], 'kasuya_46');
  const c = choose([b, ...cup('a', 'z', { acidity: 'sharp', stars: 3 }), ...cup('b', 'z', { tech: 'hoffmann_one_cup', finish: ['hollow'], stars: 3 })], req('z', { cupG: 280 }));
  assert.equal(c.technique, 'gagne');
});
test('droge afdronk of ongelijk doorlopen zet Rao vooraan', () => {
  const dry = techniqueOrderFor(learnFacts([bean('z'), ...cup('a', 'z', { finish: ['drying'] }), ...cup('b', 'z', { finish: ['drying', 'bitter'] })]), { beanId: 'z', cupG: 280 });
  assert.equal(dry[0], 'rao');
  const c = choose([bean('z')], req('z', { feedback: ['uneven_drain'] }));
  assert.deepEqual([c.technique, c.ruleId], ['rao', 'feedback.uneven_or_drying']);
  assert.match(c.reasons[0]!.text, /Ongelijk doorlopen/);
});
test('natural met fruit: Kasuya met een grote eerste giet (0,667); het aandeel blijft bekend als er een ander recept komt', () => {
  const b = bean('z', { process: 'natural', cats: ['fruitig'] });
  const c = choose([b], req('z'));
  assert.deepEqual([c.technique, c.kasuyaFirstPourShare, c.kasuyaShareOfBean], ['kasuya_46', 0.667, 0.667]);
  const next = choose([b, ...cup('a', 'z')], req('z'));
  assert.deepEqual([next.technique, next.kasuyaFirstPourShare, next.kasuyaShareOfBean], ['hoffmann_one_cup', null, 0.667]);
});
test('chocolade en karamel: Kasuya met een kleinere eerste giet (0,333)', () => {
  const c = choose([bean('z', { cats: ['notig_cacao'] })], req('z'));
  assert.deepEqual([c.technique, c.kasuyaFirstPourShare, c.ruleId], ['kasuya_46', 0.333, 'v60.chocolate']);
});
test('een gewonnen proef wint: voor deze zak voortaan die techniek, zonder nieuwe proef', () => {
  const ev = [bean('z', { cats: ['bloemig'] }), ...two('a', 'z'), trial('tech:z:wendelboe:1', 'z', 'kasuya_46', 'wendelboe', 'variant')];
  const c = choose(ev, req('z'));
  assert.deepEqual([c.technique, c.source, c.trial], ['wendelboe', 'won_trial', null]);
});
test('een gewonnen controle houdt Kasuya en stelt de verliezer niet opnieuw voor', () => {
  const ev = [bean('z', { cats: ['bloemig'] }), ...two('a', 'z'), trial('tech:z:wendelboe:1', 'z', 'kasuya_46', 'wendelboe', 'control')];
  const c = choose(ev, req('z'));
  assert.deepEqual([c.technique, c.source, c.trial], ['kasuya_46', 'won_trial', null]);
});
test('Chemex: een gelijkspel telt als geprobeerd: dezelfde variant komt niet terug, de volgende kandidaat wel', () => {
  const t = { tech: 'chemex_howell_cup' as const };
  const ev = [bean('z'), ...cup('a', 'z', t), ...cup('b', 'z', t), trial('tech:z:chemex_ox:1', 'z', 'chemex_howell_cup', 'chemex_ox', 'none')];
  const c = choose(ev, req('z', { method: 'chemex', cupG: 340 }));
  assert.equal(c.source, 'rule_direct');
  assert.equal(c.trial?.variant, 'chemex_pull_pour');
});
test('vergelijkbare zakken: twee netto gewonnen proeven geven de standaard', () => {
  const sim = (id: string, o: { roast?: RoastLevel } = {}): EngineEvent[] => [bean(id, { process: 'washed', roast: o.roast ?? 'light', cats: ['zoet'] })];
  const nieuw = bean('nieuw', { process: 'washed', roast: 'light_medium', cats: ['zoet', 'overig'] });
  const win = (id: string): EngineEvent => trial(`tech:${id}:april:1`, id, 'kasuya_46', 'april', 'variant');
  const one = choose([...sim('a'), nieuw, win('a')], req('nieuw'));
  assert.deepEqual([one.source, one.trial], ['order', null], 'één winst is te weinig; de sterren uit die proef tellen wel mee');
  const manyEv = [...sim('a'), ...sim('b'), nieuw, win('a'), win('b')];
  const many = choose(manyEv, req('nieuw'));
  assert.deepEqual([many.technique, many.source], ['april', 'similar_wins']);
  // Een andere brandingklasse is niet vergelijkbaar.
  const other = choose([...sim('a', { roast: 'dark' }), ...sim('b', { roast: 'dark' }), nieuw, win('a'), win('b')], req('nieuw'));
  assert.notEqual(other.source, 'similar_wins');
});
test('een verliezer bij vergelijkbare zakken wordt niet de standaard', () => {
  const sim = (id: string): EngineEvent[] => [bean(id, { process: 'washed', roast: 'light', cats: ['zoet'] })];
  const lose = (id: string): EngineEvent => trial(`tech:${id}:april:1`, id, 'kasuya_46', 'april', 'control');
  const c = choose([...sim('a'), ...sim('b'), bean('n', { process: 'washed', roast: 'light', cats: ['zoet'] }), lose('a'), lose('b')], req('n'));
  assert.notEqual(c.technique, 'april');
  assert.notEqual(c.source, 'similar_wins');
});
test('Chemex: een lopende proef blokkeert een nieuwe; direct na een proef volgt een gewone kop', () => {
  const t = { tech: 'chemex_howell_cup' as const }, id = 'tech:z:chemex_ox:1', r = req('z', { method: 'chemex', cupG: 340 });
  const start = [bean('z'), ...cup('a', 'z', t), ...cup('b', 'z', t), ...cup('c', 'z', { ...t, trialId: id })];
  const pend = choose(start, r);
  assert.equal(pend.trial, null);
  assert.equal(pend.pendingTrialId, id);
  const cool = choose([...start, ...cup('d', 'z', { tech: 'chemex_ox', trialId: id }), trial(id, 'z', 'chemex_howell_cup', 'chemex_ox', 'none')], r);
  assert.equal(cool.trial, null);
  assert.ok(cool.reasons.some(x => x.code === 'technique.trial_cooldown'));
});
test('elk recept uit de lijst en uit de keuze op sterren heeft een gietschema en hoort bij de V60', () => {
  const ok = new Set(TECHNIQUES.filter(t => t.reference.pours !== null && (t.methods ?? ['v60']).includes('v60')).map(t => t.id));
  for (const cats of [['bloemig'], ['notig_cacao'], ['fruitig']] as WheelCategory[][]) for (const process of ['washed', 'natural'] as ProcessBase[]) {
    const ev = [bean('z', { process, cats, roast: 'light' })];
    for (let i = 0; i < 8; i++) {
      const c = choose(ev, req('z', { cupG: 280, feedback: ['uneven_drain'] }));
      assert.ok(ok.has(c.technique), c.technique);
      ev.push(...cup(`${process}${cats[0]}${i}`, 'z', { tech: c.technique, stars: 3.5 + (i % 3) / 4 }));
    }
  }
});
test('hulpfuncties: categorieën, brandingklasse, vergelijkbaarheid, terugkerende klacht', () => {
  assert.deepEqual(categoriesOf([tag('bloemig'), tag('zoet'), 'onbekende tag']).sort(), ['bloemig', 'zoet']);
  assert.deepEqual(['light', 'light_medium', 'medium', 'medium_dark', 'dark', null].map(r => roastClassOf(r as never)), ['light', 'light', 'medium', 'dark', 'dark', null]);
  const a = { process: 'washed', roast: 'light', roastClass: 'light', categories: ['zoet'] } as never;
  assert.equal(similarBeans(a, { process: 'washed', roast: 'light_medium', roastClass: 'light', categories: ['zoet', 'fruitig'] } as never), true);
  assert.equal(similarBeans(a, { process: 'natural', roast: 'light', roastClass: 'light', categories: ['zoet'] } as never), false);
  assert.equal(similarBeans(a, { process: 'washed', roast: 'light', roastClass: 'light', categories: ['fruitig'] } as never), false);
  assert.equal(recurringFeedback(learnFacts([...cup('a', 'z', { acidity: 'sharp' })]), 'z').size, 0);
});
test('eigenschap: volgorde en dubbelingen in het logboek veranderen de keuze niet', () => {
  const ev = [bean('z', { cats: ['bloemig'], roast: 'light' }), ...cup('a', 'z', { acidity: 'sharp', stars: 3.5 }), ...cup('b', 'z', { tech: 'wendelboe', finish: ['hollow'], stars: 4 }), ...cup('c', 'z', { tech: 'april', stars: 4 })];
  const ref = JSON.stringify(choose(ev, req('z')));
  fc.assert(fc.property(fc.shuffledSubarray(ev, { minLength: ev.length }), s => {
    assert.equal(JSON.stringify(choose([...s, ...s], req('z'))), ref);
  }), { numRuns: 40 });
});
test('meetopstelling: de lijst met sterren mist in elke wereld minder dan altijd Kasuya en dan de oude aanpak met proeven', () => {
  const runs = 25;
  for (const w of TECH_WORLDS) {
    const miss = (s: StrategyName): number => { let t = 0; for (let i = 0; i < runs; i++) t += simulateTechnique(s, w, 7000 + i).regret; return t / runs; };
    const e3 = miss('Engine 3 (lijst, dan sterren)'), kasuya = miss('altijd Kasuya'), trials = miss('proeven tegen Kasuya (om en om)');
    assert.ok(e3 < kasuya, `${w.name}: ${e3} tegen altijd Kasuya ${kasuya}`);
    assert.ok(e3 < trials, `${w.name}: ${e3} tegen proeven ${trials}`);
  }
  assert.equal(TECH_SCENARIO.cupsPerBag, 10);
});
// Verbeterronde 28 nov 2026, R11: een proef waarvan de tweede kop nooit kwam, bleef voorgoed open en blokkeerde nieuwe proeven.
test('Chemex: een open proef vervalt na een gewone kop van dezelfde zak; de nieuwe proef krijgt een ongebruikt nummer', () => {
  const t = { tech: 'chemex_howell_cup' as const }, id = 'tech:z:chemex_ox:1', r = req('z', { method: 'chemex', cupG: 340 });
  const open = [bean('z'), ...cup('a', 'z', t), ...cup('b', 'z', t), ...cup('c', 'z', { ...t, trialId: id })];
  assert.equal(choose(open, r).pendingTrialId, id, 'direct na de eerste proefkop loopt hij nog');
  // Daarna een gewone kop (en nog een, zodat de afkoelregel niet meer geldt): de proef is vervallen.
  const c = choose([...open, ...cup('d', 'z', t), ...cup('e', 'z', t)], r);
  assert.equal(c.pendingTrialId, null);
  assert.ok(!c.reasons.some(x => x.code === 'technique.trial_pending'));
  assert.ok(c.trial, 'de engine mag weer een proef voorstellen');
  assert.equal(c.trial!.variant, 'chemex_ox', 'de vervallen proef had geen uitslag, dus dit recept is nog niet geprobeerd');
  assert.equal(c.trial!.id, 'tech:z:chemex_ox:2', 'niet hetzelfde id als de vervallen proef, anders worden de koppen verkeerd gepaard');
  // Een andere zak telt niet: een gewone kop van zak y laat de proef van zak z niet vervallen.
  const other = [...open, bean('y'), ...cup('f', 'y', t)];
  assert.equal(choose(other, r).pendingTrialId, id);
});
