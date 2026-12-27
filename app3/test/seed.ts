// Bouwt een logboek met een aantal koppen voor één zak, via dezelfde kern als de app. Voor schermtests.
import { createEngine, type EngineEvent, type TechniqueId } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { DEFAULT_FORM, brewPlanEvent, planBrew, seriesPlanEvent, type PaperId } from '../src/core/brew.ts';
import { grinderEvent, waterEvent } from '../src/core/settings.ts';
import { beanArchive, beanUpsert, editForm, scanText, validateForm } from '../src/core/beans.ts';
import { abandonTimer, finishTimer, startTimer } from '../src/core/timer.ts';
import { contextFor, emptyDraft, tastingEvents } from '../src/core/tasting.ts';
import { exportLog } from '../src/core/backup.ts';

export const SEED_BEAN = 'Verloopzak';
/** Het recept van de voorbeeldkoppen, tenzij een test iets anders vraagt: vast, zodat de schermtests niet afhangen van de keuze van de engine. */
const SEED_TECHNIQUE: TechniqueId = 'kasuya_46';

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
    const form = { ...DEFAULT_FORM, beanId: bean.data.beanId, ...(extra.filters?.length ? { filter: extra.filters[i % extra.filters.length]! } : {}), technique: extra.techniques ? extra.techniques[i % extra.techniques.length]! : SEED_TECHNIQUE };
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
  const form = { ...DEFAULT_FORM, beanId: bean.data.beanId, goal: 'bright' as const, technique: SEED_TECHNIQUE };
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

export const SHELF = ['Pruimzak', 'Aardbeizak', 'Jasmijnzak', 'Appelzak', 'Cederzak'] as const;

/**
 * Een schap met vijf verzonnen zakken, voor de schermen onder Koffie: Pruimzak is op (2 koppen), Aardbeizak heeft er 8 waarvan 2 niet geproefd,
 * Jasmijnzak een gestopte kop, Appelzak geen branddatum en Cederzak is het laatst toegevoegd. `at`: een moment erna.
 */
export async function seedShelf(): Promise<{ json: string; at: number; bean: Record<(typeof SHELF)[number], string>; stopped: string }> {
  let now = Date.UTC(2026, 9, 1, 7), n = 0;
  const env: Env = { now: () => now, uuid: () => `schap${++n}`, device: 'seed' };
  const engine = createEngine(), store = await createStore(memoryStorage(), engine);
  const bean = {} as Record<(typeof SHELF)[number], string>;
  const add = async (name: (typeof SHELF)[number], text: string, roastDate: string, bagSizeG: string): Promise<void> => {
    let form = editForm(scanText(env, text), 'name', name);
    if (roastDate) form = editForm(form, 'roastDate', roastDate);
    if (bagSizeG) form = editForm(form, 'bagSizeG', bagSizeG);
    const r = validateForm(form, env);
    if (!r.ok) throw new Error(name);
    const ev = beanUpsert(env, null, r);
    bean[name] = ev.data.beanId;
    await store.append([ev]);
    now += 60_000;
  };
  const cup = async (name: (typeof SHELF)[number], endSec: number, liking: number | null, done = true): Promise<string> => {
    const form = { ...DEFAULT_FORM, beanId: bean[name], technique: SEED_TECHNIQUE }, out = planBrew(engine, store.snapshot().state, env, form);
    if (!out.ok) throw new Error(out.message);
    const plan = brewPlanEvent(env, out.advice, form), id = plan.data.brewId;
    await store.append([plan, ...startTimer(env, id)]);
    now += endSec * 1000;
    await store.append(done ? finishTimer(env, id, endSec, plan.data.recipe.pours.length - 1) : abandonTimer(env, id, endSec));
    if (liking !== null) {
      const d = emptyDraft(); d.strength = 0; d.liking = liking as never;
      await store.append(tastingEvents(env, contextFor(store.snapshot().state, store.snapshot().events, id)!, d).events);
    }
    now += 86_400_000;
    return id;
  };
  await add('Pruimzak', 'Notes: plum\nProcess: Honey\nOrigin: Honduras\nRoast: Light', '2026-09-20', '250');
  await cup('Pruimzak', 210, 3.5); await cup('Pruimzak', 208, 4);
  await store.append([beanArchive(env, bean.Pruimzak)]);
  now = Date.UTC(2026, 9, 5, 7);
  await add('Aardbeizak', 'Notes: strawberry\nProcess: Natural\nOrigin: Colombia\nRoast: Light', '2026-10-01', '250');
  for (const [end, liking] of [[252, 3.25], [246, 3.5], [231, null], [226, 4], [214, 3.75], [211, 4.25], [216, null], [214, 4.25]] as const) await cup('Aardbeizak', end, liking);
  await add('Jasmijnzak', 'Notes: jasmine\nProcess: Washed\nOrigin: Ethiopia\nRoast: Light', '2026-10-02', '250');
  const stopped = await cup('Jasmijnzak', 200, null, false);
  await add('Appelzak', 'Notes: apple\nProcess: Washed\nOrigin: Guatemala\nRoast: Light', '', '');
  await add('Cederzak', 'Notes: cedar\nProcess: Washed\nOrigin: Indonesia\nRoast: Light', '2026-10-08', '250');
  return { json: exportLog([...store.snapshot().events], now), at: now, bean, stopped };
}

/**
 * Voor Inzicht: twee verzonnen zakken met fruit en bloemen erop, acht koppen met twee recepten en drie klikken (grover = sneller),
 * steeds fruit aangetikt en nooit bloemen, en daarna `series` koppen van een proef met een ander recept, met de tweede zak. Zo'n proef stelt de app op de V60 niet meer voor (27 dec 2026),
 * maar een die al liep gaat door: kop 1 staat hier vast en de rest komt uit de engine. Nulpunt 12 dagen geleden.
 */
export async function seedInzicht(series = 2): Promise<{ events: EngineEvent[]; json: string; at: number }> {
  let now = Date.UTC(2026, 10, 1, 7), n = 0;
  const env: Env = { now: () => now, uuid: () => `inz${++n}`, device: 'seed' };
  const engine = createEngine(), store = await createStore(memoryStorage(), engine), bean: string[] = [];
  for (const [name, text] of [['Aardbeizak', 'Notes: strawberry, jasmine\nProcess: Natural\nRoast: Light'], ['Perzikzak', 'Notes: peach, jasmine\nProcess: Washed\nRoast: Light']] as const) {
    const r = validateForm(editForm(scanText(env, text), 'name', name), env);
    if (!r.ok) throw new Error(name);
    const ev = beanUpsert(env, null, r);
    bean.push(ev.data.beanId); await store.append([ev]); now += 60_000;
  }
  await store.append([waterEvent(env, { hardnessMgL: 160, alkalinity: { value: 95, unit: 'CaCO3' }, dilution: { tapParts: 1, demiParts: 0 } })]);
  const END = { 7: 232, 8: 214, 9: 199 } as const, CLICKS = [7, 8, 9, 8] as const;
  for (let i = 0; i < 8 + series; i++) {
    const trial = i >= 8, form = { ...DEFAULT_FORM, goal: 'bright' as const, beanId: bean[trial ? 1 : i % 2]!, technique: i > 8 ? null : (i < 4 || trial ? 'kasuya_46' : 'hoffmann_ultimate') as TechniqueId };
    const out = planBrew(engine, store.snapshot().state, env, form, { noTrial: i === 8 });
    if (!out.ok || (i > 8 && !out.advice.trial?.series)) throw new Error(`kop ${i + 1}`);
    const plan = i > 8 ? seriesPlanEvent(env, out.advice, form) : brewPlanEvent(env, out.advice, form, undefined, trial ? { tapParts: 1, demiParts: 0 } : null), id = plan.data.brewId, click = CLICKS[i % 4]!;
    if (i === 8) Object.assign(plan.data, { trialId: `tech:${form.beanId}:wendelboe:1`, trialArm: 'control' });
    if (!trial) (plan.data as { recipe: unknown }).recipe = { ...plan.data.recipe, grindClick: click };
    await store.append([plan, ...startTimer(env, id)]);
    now += 240_000;
    await store.append(finishTimer(env, id, trial ? 210 : END[click] + (i % 3), plan.data.recipe.pours.length - 1));
    const ctx = contextFor(store.snapshot().state, store.snapshot().events, id)!, d = emptyDraft();
    d.strength = 0; d.liking = (form.beanId === bean[0] ? 3.5 : 4.5) as never; d.cata = ['fruitig']; d.acidity = i % 2 ? 'lively' : 'flat';
    d.goalHit = i % 2 ? 'yes' : 'almost'; d.missed = i % 2 ? null : 'fruit';
    for (const note of ctx.bagNotes) d.noteHits[note] = note === 'Jasmijn' ? 'no' : 'yes';
    await store.append(tastingEvents(env, ctx, d).events);
    now += 86_400_000;
  }
  await store.append([grinderEvent(env, now - 12 * 86_400_000)]);
  return { events: [...store.snapshot().events], json: exportLog([...store.snapshot().events], now), at: now };
}
