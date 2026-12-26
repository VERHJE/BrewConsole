// Bouwt een logboek met een aantal koppen voor één zak, via dezelfde kern als de app. Voor schermtests.
import { createEngine, type EngineEvent, type TechniqueId } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { DEFAULT_FORM, brewPlanEvent, planBrew, seriesPlanEvent, type PaperId } from '../src/core/brew.ts';
import { waterEvent } from '../src/core/settings.ts';
import { beanUpsert, editForm, scanText, validateForm } from '../src/core/beans.ts';
import { finishTimer, startTimer } from '../src/core/timer.ts';
import { contextFor, emptyDraft, tastingEvents } from '../src/core/tasting.ts';
import { exportLog } from '../src/core/backup.ts';

export const SEED_BEAN = 'Verloopzak';

export async function seedLog(cups = 8, extra: { bagSizeG?: string; shopUrl?: string; roastDate?: string; filters?: readonly PaperId[]; techniques?: readonly TechniqueId[] } = {}): Promise<{ events: EngineEvent[]; json: string }> {
  let now = Date.UTC(2026, 9, 1, 8);
  let n = 0;
  const env: Env = { now: () => now, uuid: () => `seed${++n}`, device: 'seed' };
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  let form = editForm(scanText(env, 'Notes: jasmine, peach\nProcess: Washed\nRoast: Light'), 'name', SEED_BEAN);
  if (extra.bagSizeG) form = editForm(form, 'bagSizeG', extra.bagSizeG);
  if (extra.shopUrl) form = editForm(form, 'shopUrl', extra.shopUrl);
  if (extra.roastDate) form = editForm(form, 'roastDate', extra.roastDate);
  const r = validateForm(form, env);
  if (!r.ok) throw new Error('zak');
  const bean = beanUpsert(env, null, r);
  await store.append([bean]);
  const strengths = [-2, -1, -1, 0, 0, 1, 0, 0] as const;
  const likings = [2, 3, 3, 4, 4, 3, 5, 5] as const;
  const ends = [250, 235, 228, 215, 210, 205, 200, 198];
  for (let i = 0; i < cups; i++) {
    // Review 6 dec 2026, stap 5: om de beurt een filter (als gevraagd), zoals bij Zetten onder Filter.
    const form = { ...DEFAULT_FORM, beanId: bean.data.beanId, ...(extra.filters?.length ? { filter: extra.filters[i % extra.filters.length]! } : {}), ...(extra.techniques ? { technique: extra.techniques[i % extra.techniques.length]! } : {}) };
    const out = planBrew(engine, store.snapshot().state, env, form);
    if (!out.ok) throw new Error('plan');
    const plan = brewPlanEvent(env, out.advice, form);
    await store.append([plan, ...startTimer(env, plan.data.brewId)]);
    now += 220_000;
    await store.append(finishTimer(env, plan.data.brewId, ends[i % ends.length]!, plan.data.recipe.pours.length - 1));
    const d = emptyDraft(); d.strength = strengths[i % strengths.length]!; d.liking = likings[i % likings.length]!;
    await store.append(tastingEvents(env, contextFor(store.snapshot().state, store.snapshot().events, plan.data.brewId)!, d).events);
    now += 86_400_000;
  }
  const events = [...store.snapshot().events];
  return { events, json: exportLog(events, now) };
}

/**
 * Review 6 dec 2026: een zak met doel "helder", twee koppen vlak met gemist fruit, leidingwater met 123 mg/L waterstofcarbonaat
 * (zoals bij Jelle), en daarna `seriesCups` koppen van de waterproef om en om (met "vergeleken met de vorige": B beter, A slechter).
 */
export async function seedSeries(seriesCups = 3): Promise<{ events: EngineEvent[]; json: string; beanId: string }> {
  let now = Date.UTC(2026, 11, 1, 7);
  let n = 0;
  const env: Env = { now: () => now, uuid: () => `ser${++n}`, device: 'seed' };
  const engine = createEngine();
  const store = await createStore(memoryStorage(), engine);
  const r = validateForm(editForm(scanText(env, 'Notes: jasmine, peach\nProcess: Washed\nRoast: Light'), 'name', 'Proefzak'), env);
  if (!r.ok) throw new Error('zak');
  const bean = beanUpsert(env, null, r);
  await store.append([bean, waterEvent(env, { hardnessMgL: 129, alkalinity: { value: 123, unit: 'HCO3' }, dilution: { tapParts: 1, demiParts: 0 } })]);
  const form = { ...DEFAULT_FORM, beanId: bean.data.beanId, goal: 'bright' as const };
  for (let i = 0; i < 2 + seriesCups; i++) {
    const out = planBrew(engine, store.snapshot().state, env, form);
    if (!out.ok) throw new Error('plan');
    const inSeries = i >= 2;
    if (inSeries && !out.advice.trial?.series) throw new Error(`geen proef bij kop ${i + 1}`);
    const plan = inSeries ? seriesPlanEvent(env, out.advice, form) : brewPlanEvent(env, out.advice, form, undefined, { tapParts: 1, demiParts: 0 });
    await store.append([plan, ...startTimer(env, plan.data.brewId)]);
    now += 220_000;
    await store.append(finishTimer(env, plan.data.brewId, 205, plan.data.recipe.pours.length - 1));
    const d = emptyDraft();
    const arm = plan.data.trialArm ?? null;
    d.strength = 0; d.liking = (arm === 'variant' ? 4 : 3.5) as never;
    if (arm !== 'variant') { d.acidity = 'flat'; d.goalHit = 'almost'; d.missed = 'fruit'; } else { d.acidity = 'lively'; d.goalHit = 'yes'; }
    if (i >= 3) d.vsLast = arm === 'variant' ? 'better' : 'worse';
    await store.append(tastingEvents(env, contextFor(store.snapshot().state, store.snapshot().events, plan.data.brewId)!, d).events);
    now += 12 * 3_600_000;
  }
  const events = [...store.snapshot().events];
  return { events, json: exportLog(events, now), beanId: bean.data.beanId };
}
