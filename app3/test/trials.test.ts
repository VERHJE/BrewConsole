import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, plan } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { DEFAULT_FORM, brewPlanEvent, planBrew } from '../src/core/brew.ts';
import { beanUpsert, editForm, scanText, validateForm } from '../src/core/beans.ts';
import { finishTimer, startTimer } from '../src/core/timer.ts';
import { contextFor, emptyDraft, tastingEvents } from '../src/core/tasting.ts';

let now = Date.UTC(2026, 10, 5, 12);
let n = 0;
const env: Env = { now: () => now, uuid: () => `u${++n}`, device: 'test' };

async function brewAndTaste(store: Awaited<ReturnType<typeof createStore>>, ev: ReturnType<typeof brewPlanEvent>) {
  await store.append([ev]);
  await store.append(startTimer(env, ev.data.brewId));
  now += 200_000;
  await store.append(finishTimer(env, ev.data.brewId, 200, ev.data.recipe.pours.length - 1));
  const ctx = contextFor(store.snapshot().state, store.snapshot().events, ev.data.brewId)!;
  const d = emptyDraft(); d.strength = 0; d.liking = 4;
  await store.append(tastingEvents(env, ctx, d).events);
  now += 60_000;
}

// Het oude blinde paar (trialPlanEvent, pendingTrialFor, pairTrialEvent) is op 7 dec 2026 uit de app gehaald; de proef om en om
// staat in series.test.ts (engine) en proef-om-en-om.ui.test.mjs (app).

// Verbeterronde 28 nov 2026, R11: "Zet gewoon dit recept" startte toch de voorgestelde proef (de kop kreeg de proef-id).
test('een gewone kop hoort bij geen proef, ook als het advies er een voorstelt', async () => {
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  const r = validateForm(editForm(scanText(env, 'Notes: jasmine, rose\nProcess: Washed\nRoast: Light'), 'name', 'Gewoon'), env);
  assert.ok(r.ok); if (!r.ok) return;
  const bean = beanUpsert(env, null, r);
  await store.append([bean]);
  // Op de V60 wisselt de app zelf van recept (27 dec 2026); een voorstel voor een techniekproef komt er nog op de Chemex.
  const form = { ...DEFAULT_FORM, beanId: bean.data.beanId, method: 'chemex' as const, cupG: 340 };
  let advice = null as ReturnType<typeof plan> | null;
  for (let i = 0; i < 6 && !advice?.trial; i++) {
    const out = planBrew(engine, store.snapshot().state, env, form);
    assert.ok(out.ok); if (!out.ok) return;
    advice = out.advice;
    if (!advice.trial) await brewAndTaste(store, brewPlanEvent(env, advice, form));
  }
  assert.ok(advice?.trial);
  if (!advice?.trial) return;
  const plain = brewPlanEvent(env, advice, form);
  assert.equal(plain.data.trialId, null);
  assert.deepEqual(plain.data.recipe, advice.recipe);
  await brewAndTaste(store, plain);
  // De proef staat dus niet open: na nog een gewone kop stelt de engine hem gewoon opnieuw voor.
  const again = planBrew(engine, store.snapshot().state, env, form);
  assert.ok(again.ok); if (!again.ok) return;
  if (!again.advice.trial) {
    await brewAndTaste(store, brewPlanEvent(env, again.advice, form));
    const third = planBrew(engine, store.snapshot().state, env, form);
    assert.ok(third.ok && third.advice.trial, 'na de afkoelregel komt de proef terug');
  }
});
