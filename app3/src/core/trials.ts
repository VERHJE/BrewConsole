// Proeven (A tegen B). Sinds 6 dec 2026 om en om: koppen van dezelfde zak, afwisselend A en B over dagen; de engine rekent de
// uitslag uit wat je bij het proeven invult, en hier wordt die vastgelegd als pair.trial. Het oude blinde paar (twee koppen vlak
// na elkaar) blijft leesbaar voor koppen uit die tijd.

import {
  armLabels, factsOf, ms, seriesById, seriesVerdict, sidesOf,
  type Advice, type BrewPlanEvent, type CupFacts, type EngineState, type Grams, type Method, type PairArm, type PairSide, type PairTrialEvent,
  type SeriesVerdict, type TrialLever
} from '../../../engine3/src/index.ts';
import { brewPlanEvent, type BrewForm } from './brew.ts';
import { newId, type Env } from './ids.ts';

export type TrialArm = 'control' | 'variant';

/** brew.plan voor één kant van de voorgestelde proef; het recept komt ongewijzigd uit het voorstel. */
export function trialPlanEvent(env: Env, advice: Advice, form: BrewForm, arm: TrialArm): BrewPlanEvent {
  const trial = advice.trial;
  if (!trial) throw new Error('dit advies bevat geen proef');
  const base = brewPlanEvent(env, advice, form);
  return { ...base, data: { ...base.data, recipe: trial[arm], trialId: trial.id } };
}

export interface PendingTrial {
  readonly trialId: string;
  readonly control: CupFacts;
  readonly variant: CupFacts;
}

/** De proef waar dit zetsel bij hoort, als beide koppen geproefd zijn en de keuze nog niet is vastgelegd. */
export function pendingTrialFor(state: EngineState, brewId: string): PendingTrial | null {
  const facts = factsOf(state);
  const cup = facts.cups.get(brewId);
  if (!cup?.trialId || facts.trials.has(cup.trialId)) return null;
  const trialId = cup.trialId;
  const cups = [...facts.cups.values()].filter(c => c.trialId === trialId && c.tasting !== null && c.status !== 'abandoned');
  // Opbouw van het id (engine): tech:<zak-id>:<variant>:<n>. Een zak-id kan zelf ':' bevatten, dus van achteren lezen.
  const parts = trialId.split(':');
  const variantTech = parts[parts.length - 2];
  const variant = cups.find(c => c.technique === variantTech);
  const control = cups.find(c => c !== variant && c.technique !== variantTech);
  return variant && control ? { trialId, control, variant } : null;
}

export function pairTrialEvent(env: Env, p: PendingTrial, preferred: PairArm | 'none', brighter: PairArm | 'none' | null): PairTrialEvent {
  const side = (c: CupFacts) => ({ doseG: c.doseG, technique: c.technique, grindClick: c.grindClick });
  return {
    id: newId(env, 'ev'), at: ms(env.now()), device: env.device, v: 1, kind: 'pair.trial',
    data: {
      trialId: p.trialId, beanId: p.control.beanId, method: p.control.method, waterG: p.control.waterG, kind: 'technique',
      control: side(p.control), variant: side(p.variant), preferred, brighter
    }
  };
}

// ───────────────────────────── proef om en om (review 6 dec 2026, stap 1) ─────────────────────────────

export interface SeriesResult {
  readonly id: string;
  readonly lever: TrialLever;
  readonly beanId: string;
  readonly method: Method;
  readonly waterG: number;
  readonly verdict: SeriesVerdict;
  readonly controlLabel: string;
  readonly variantLabel: string;
  readonly sides: { readonly control: PairSide; readonly variant: PairSide };
}

/** Is de proef om en om van deze kop vol (4 koppen gezet) en nog niet vastgelegd? Dan de uitslag uit de koppen. */
export function seriesResultFor(state: EngineState, brewId: string): SeriesResult | null {
  const facts = factsOf(state);
  const c = facts.cups.get(brewId);
  if (!c || !c.trialId || c.trialArm === null || !c.beanId || facts.trials.has(c.trialId)) return null;
  const s = seriesById(facts, c.trialId, c.beanId);
  if (!s || !s.complete) return null;
  const labels = armLabels(s.lever, s.key, s.base);
  return { id: s.id, lever: s.lever, beanId: s.beanId, method: s.base.method, waterG: s.base.waterG, verdict: seriesVerdict(facts, s), controlLabel: labels.control, variantLabel: labels.variant, sides: sidesOf(s) };
}

/** De uitslag als pair.trial (soort = de hefboom). */
export function seriesResultEvent(env: Env, r: SeriesResult, preferred: PairArm | 'none'): PairTrialEvent {
  return {
    id: newId(env, 'ev'), at: ms(env.now()), device: env.device, v: 1, kind: 'pair.trial',
    data: { trialId: r.id, beanId: r.beanId, method: r.method, waterG: r.waterG as Grams, kind: r.lever, control: r.sides.control, variant: r.sides.variant, preferred, brighter: null }
  };
}
