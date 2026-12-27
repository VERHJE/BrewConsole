import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, plan, ms, g } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { DEFAULT_FORM, brewPlanEvent, clock, goalNote, grinderTurnLine, isStale, planBrew, pourLines } from '../src/core/brew.ts';

const NOW = Date.UTC(2026, 10, 5, 12);
let n = 0;
const env: Env = { now: () => NOW, uuid: () => `u${++n}`, device: 'test' };

test('planBrew geeft exact de uitvoer van plan() terug', async () => {
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  const state = store.snapshot().state;
  const out = planBrew(engine, state, env, DEFAULT_FORM);
  assert.ok(out.ok);
  if (!out.ok) return;
  const direct = plan(state, { at: ms(NOW), beanId: null, method: 'v60', cupG: g(250), goal: null, technique: null });
  assert.deepEqual(out.advice, direct);
});

test('kopgrootte buiten bereik geeft een melding, geen uitzondering', () => {
  const engine = createEngine();
  for (const cupG of [0, 50, 5000, NaN]) {
    const out = planBrew(engine, engine.learn([]), env, { ...DEFAULT_FORM, cupG });
    assert.equal(out.ok, false);
  }
});

test('elke techniek geeft een gietschema met oplopend gewicht, of een nette melding', () => {
  const engine = createEngine();
  const state = engine.learn([]);
  for (const technique of ['kasuya_46', 'hoffmann_ultimate', 'gagne', 'wendelboe', 'april', 'hedrick_one_and_done', 'rao'] as const) {
    const out = planBrew(engine, state, env, { ...DEFAULT_FORM, technique });
    if (!out.ok) { assert.ok(out.message.length > 0); continue; }
    const lines = pourLines(out.advice.recipe);
    assert.ok(lines.length >= 1);
    const to = out.advice.recipe.pours.map(p => p.toG);
    assert.deepEqual([...to].sort((a, b) => a - b), to);
  }
});

test('brew.plan-gebeurtenis bevat het recept ongewijzigd en is geldig', async () => {
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  const out = planBrew(engine, store.snapshot().state, env, DEFAULT_FORM);
  assert.ok(out.ok);
  if (!out.ok) return;
  const ev = brewPlanEvent(env, out.advice, DEFAULT_FORM);
  assert.deepEqual(ev.data.recipe, out.advice.recipe);
  await store.append([ev]);
  assert.equal(store.snapshot().events.length, 1);
});

test('klok', () => { assert.equal(clock(0), '0:00'); assert.equal(clock(195), '3:15'); assert.equal(clock(-3), '0:00'); });

test('rememberBean: zet alleen de zak in het onthouden zetformulier; kapotte opslag geeft geen fout', async () => {
  const { rememberBean, FORM_KEY } = await import('../src/core/brew.ts');
  const m = new Map<string, string>([[FORM_KEY, JSON.stringify({ method: 'chemex', cupG: 340, beanId: 'oud' })]]);
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
  rememberBean('nieuw', s);
  assert.deepEqual(JSON.parse(m.get(FORM_KEY)!), { method: 'chemex', cupG: 340, beanId: 'nieuw' });
  m.set(FORM_KEY, '{kapot');
  assert.doesNotThrow(() => rememberBean('x', s));
  assert.equal(FORM_KEY, 'brewconsole.zetten', 'dezelfde sleutel als vóór de opruiming: bestaande toestellen houden hun formulier');
});

test('clock en nl2: dezelfde notatie als de vroegere losse kopieën', async () => {
  const { clock, nl1, nl2 } = await import('../src/core/brew.ts');
  assert.equal(clock(225.4), '3:45');
  assert.equal(clock(-3), '0:00');
  assert.equal(nl1(18.75), '18,8');
  assert.equal(nl2(1.3456), '1,35');
});

// Review 17 nov 2026, W2: een tijd die je zelf invult bij "Toch afronden".
import { parseClock } from '../src/core/brew.ts';
test('parseClock: m:ss, hele minuten, een punt mag; rommel wordt null', () => {
  assert.equal(parseClock('3:30'), 210);
  assert.equal(parseClock(' 3.05 '), 185);
  assert.equal(parseClock('4'), 240);
  assert.equal(parseClock('12:00'), 720);
  for (const bad of ['', '3:7', '3:60', 'abc', '3:30:10', '-1', '1:5a']) assert.equal(parseClock(bad), null, bad);
});

test('molen verzetten: alleen een regel als de klik anders is dan bij de vorige kop; een klaargezette kop telt nog niet', async () => {
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  assert.equal(grinderTurnLine(store.snapshot().state, 14), null, 'nog geen koppen');
  const out = planBrew(engine, store.snapshot().state, env, { ...DEFAULT_FORM, technique: 'kasuya_46' });
  assert.ok(out.ok);
  if (!out.ok) return;
  const click = out.advice.recipe.grindClick!;
  const ev = brewPlanEvent(env, out.advice, DEFAULT_FORM);
  await store.append([ev]);
  const id = ev.data.brewId;
  assert.equal(grinderTurnLine(store.snapshot().state, click + 3), null, 'alleen klaargezet: de molen is misschien nog niet verzet');
  await store.append([{ id: 'start1', at: ms(NOW + 1000), device: 'test', v: 1, kind: 'brew.timer', data: { brewId: id, type: 'start', tSec: 0 as never, pourIndex: null } }]);
  const state = store.snapshot().state;
  assert.equal(grinderTurnLine(state, click), null, 'zelfde klik: niets te doen');
  assert.equal(grinderTurnLine(state, click + 3), `Zet de molen op klik ${click + 3} (vorige kop: ${click}).`);
  assert.equal(grinderTurnLine(state, click + 3, id), null, 'voor die kop zelf was er geen vorige');
  assert.equal(grinderTurnLine(state, null), null);
});

test('isStale: een open kop van meer dan twaalf uur geldt als niet afgerond', () => {
  const now = Date.UTC(2026, 0, 2, 12);
  assert.equal(isStale(now - 11 * 3_600_000, now), false);
  assert.equal(isStale(now - 13 * 3_600_000, now), true);
});

test('goalNote: wat het doel met dit recept doet, afgelezen aan het recept', () => {
  assert.match(goalNote('bright', { technique: 'gagne', lowerExtraction: true }), /^Wat meer koffie en een klik grover, even sterk\. .* stelt de app ook een proef voor\.$/);
  assert.match(goalNote('bright', { technique: 'kasuya_46' }), /^Kasuya begint met een grotere eerste giet\. /);
  assert.match(goalNote('bright', { technique: 'wendelboe' }), /^Bij deze kop verandert het recept niet\. /);
  assert.equal(goalNote('rich', { technique: 'kasuya_46' }), 'Kasuya begint met een kleinere eerste giet.');
  assert.match(goalNote('rich', { technique: 'gagne' }), /dit recept niet\.$/);
  assert.equal(goalNote('balanced', { technique: 'gagne' }), 'Het recept blijft zoals de maker het bedoelt.');
});
