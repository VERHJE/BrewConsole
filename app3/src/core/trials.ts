// Proeven (A tegen B), om en om: koppen van dezelfde zak, afwisselend A en B over dagen; de engine rekent de uitslag uit wat je bij
// het proeven invult, en hier wordt die vastgelegd als pair.trial. Het oude blinde paar (twee koppen vlak na elkaar) is op 7 dec 2026
// uit de app gehaald; de engine leest oude paren en hun uitslagen nog wel.

import {
  armLabels, factsOf, ms, seriesById, seriesVerdict, sidesOf,
  type Advice, type BrewPlanEvent, type CupFacts, type EngineState, type Grams, type Method, type PairArm, type PairSide, type PairTrialEvent,
  type SeriesVerdict, type TrialLever
} from '../../../engine3/src/index.ts';
import { newId, type Env } from './ids.ts';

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
