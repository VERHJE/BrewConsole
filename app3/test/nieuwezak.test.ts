// Dezelfde koffie opnieuw gekocht (26 dec 2026, contract e3-contract-1.9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, factsOf, learnFacts, mergeLogs, validateEvent, type EngineEvent } from '../../engine3/src/index.ts';
import { beanArchive, beanRows, beanUpsert, editForm, formFromBean, stockView, validateForm } from '../src/core/beans.ts';
import { bagViews, cupAgeDays, refillEvents, refillStart, undoRefill } from '../src/core/nieuwezak.ts';
import { exportLog, previewImport } from '../src/core/backup.ts';
import { DEFAULT_FORM, planBrew } from '../src/core/brew.ts';
import { seedLog } from './seed.ts';

// De koppen in seedLog: elke dag één, vanaf 1 oktober 2026.
let n = 0;
const env = { now: () => Date.UTC(2026, 9, 10, 12), uuid: () => `nz${++n}`, device: 'test' };
const engine = createEngine();
const start = async (cups = 6) => {
  const { events } = await seedLog(cups, { bagSizeG: '250', roastDate: '2026-09-25' });
  const state = engine.learn(events);
  return { events, state, id: beanRows(state)[0]!.id };
};
const add = (log: readonly EngineEvent[], id: string, input: { roastDate: string; bagSizeG: string; fromCup?: string }): EngineEvent[] => {
  const r = refillEvents(env, engine.learn(log), log, id, { fromCup: '', ...input });
  assert.ok(r.ok, JSON.stringify(r));
  return [...log, ...r.events];
};

test('nieuwe zak: de voorraad begint opnieuw, oude koppen houden hun leeftijd, het advies blijft gelijk', async () => {
  const { events, state, id } = await start();
  const cups = factsOf(state).cupOrder;
  const before = cups.map(c => cupAgeDays(state, factsOf(state).cups.get(c)!));
  assert.equal(before[0], 6, '25 sep tot 1 okt');
  const log = add(events, id, { roastDate: '2026-10-08', bagSizeG: '340' });
  const s = engine.learn(log);
  assert.equal(stockView(s, id).remainingG, 340);
  assert.equal(beanRows(s)[0]!.roastDate, '2026-10-08');
  assert.deepEqual(cups.map(c => cupAgeDays(s, factsOf(s).cups.get(c)!)), before);
  assert.deepEqual(bagViews(s, id).map(b => [b.nr, b.open, b.roastDate, b.bagSizeG, b.cups]), [[2, true, '2026-10-08', 340, 0], [1, false, '2026-09-25', 250, 6]]);
  const advice = (x: typeof s) => { const p = planBrew(engine, x, env, { ...DEFAULT_FORM, beanId: id }); assert.ok(p.ok); return p.advice; };
  assert.equal(advice(s).recipe.grindClick, advice(state).recipe.grindClick);
  assert.deepEqual(advice(s).recipe, advice(state).recipe);
});

test('koppen die al uit de nieuwe zak kwamen tellen mee vanaf de gekozen kop', async () => {
  const { events, state, id } = await start();
  const pick = refillStart(state, id)!.cups;
  assert.equal(pick.length, 5, 'de eerste kop van de oude zak staat er niet bij');
  assert.ok(pick[0]!.at > pick[1]!.at, 'de laatste kop eerst');
  const from = pick[1]!; // de twee laatste koppen
  const bad = refillEvents(env, state, events, id, { roastDate: '2026-10-09', bagSizeG: '250', fromCup: from.id });
  assert.ok(!bad.ok && !!bad.problems.roastDate, 'gebrand na de eerste kop kan niet');
  const s = engine.learn(add(events, id, { roastDate: '2026-10-02', bagSizeG: '250', fromCup: from.id }));
  assert.deepEqual(bagViews(s, id).map(b => b.cups), [2, 4]);
  const f = factsOf(s);
  const used = f.cupOrder.slice(-2).reduce((a, c) => a + f.cups.get(c)!.doseG, 0);
  assert.equal(stockView(s, id).remainingG, Math.round(250 - used));
  assert.equal(cupAgeDays(s, f.cups.get(from.id)!), 3, '2 okt tot 5 okt');
});

test('bewerken geldt voor de zak die open is; weghalen zet de vorige zak terug, ook na bewerken', async () => {
  const { events, state, id } = await start();
  let log = add(events, id, { roastDate: '2026-10-08', bagSizeG: '340' });
  const r = validateForm(editForm(formFromBean(engine.learn(log), id)!, 'bagSizeG', '500'), env);
  assert.ok(r.ok);
  log = [...log, { ...beanUpsert(env, id, r), at: (env.now() + 5) as never }];
  let s = engine.learn(log);
  assert.deepEqual(bagViews(s, id).map(b => b.bagSizeG), [500, 250]);
  const later = { ...env, now: () => env.now() + 10 };
  s = engine.learn([...log, ...undoRefill(later, s, id)]);
  assert.equal(bagViews(s, id).length, 1);
  assert.deepEqual([beanRows(s)[0]!.roastDate, beanRows(s)[0]!.bagSizeG, stockView(s, id).remainingG], ['2026-09-25', 250, stockView(state, id).remainingG]);
  assert.deepEqual(undoRefill(env, state, id), [], 'zonder tweede zak valt er niets weg te halen');
});

test('een zak uit het archief komt terug als je een nieuwe zak opent', async () => {
  const { events, id } = await start(2);
  const log = [...events, beanArchive(env, id)];
  assert.equal(beanRows(engine.learn(log)).length, 0);
  assert.equal(refillStart(engine.learn(log), id)!.archived, true);
  const s = engine.learn(add(log, id, { roastDate: '', bagSizeG: '' }));
  assert.equal(beanRows(s).length, 1);
  assert.deepEqual(stockView(s, id), { remainingG: null, cupsLeft: null, low: false }, 'zonder grammen is de voorraad onbekend');
});

test('de gebeurtenis is geldig, volgorde maakt niet uit en hij gaat mee in de back-up; een kapotte wordt geweigerd', async () => {
  const { events, id } = await start(3);
  const log = add(events, id, { roastDate: '2026-10-08', bagSizeG: '340' });
  const ev = log.at(-1)!;
  assert.deepEqual(validateEvent(ev), []);
  assert.equal(validateEvent({ ...ev, data: { ...ev.data, newBag: { from: 'x' } } }).length, 1);
  assert.deepEqual(learnFacts([...log].reverse()).beans.get(id)!.bags, learnFacts(log).beans.get(id)!.bags);
  const back = previewImport(exportLog(log, env.now()), []);
  assert.deepEqual(learnFacts(mergeLogs(back.events).events).beans.get(id)!.bags, learnFacts(log).beans.get(id)!.bags);
});
