// Engine 3 · welke doorlooptijd vind jij lekker? (27 dec 2026)
//
// De molen stuurde altijd naar de eindtijd van de maker. Wie een recept lekkerder vindt als het langer of korter doorloopt, werd dus
// steeds teruggestuurd. Hier leert de app dat uit de sterren, per recept.
//
// Model: sterren = niveau + zak − kromming · (d − u)² + ruis. d = ln(jouw doorloop na de laatste giet ÷ die van het doel), u = waar jij het
// lekkerst zit. De beginverwachting voor u ligt tussen de maker (0) en je geslaagde koppen (4 sterren of meer) in, en schuift met het aantal
// geslaagde koppen naar die koppen toe. Daarna sturen de verschillen tussen je koppen bij: was langer ook lekkerder?
// Aannames: kromming, spreiding, demping en de grens; doorgemeten in eval/time-sim.ts (docs/engine3/25).

import { tailObservationsOf } from './grind.ts';
import { aimEnd } from './recipe.ts';
import { TECHNIQUE_BY_ID } from './data/techniques.ts';
import type { FactState } from './state.ts';
import type { Method, TechniqueId } from './types.ts';

export const TIME_TASTE = {
  /** Sterren die 100 % (ln 1) naast jouw beste tijd kost; 20 % ernaast kost dan 0,08 ster. */
  CURVE: 2,
  /** Vanaf zoveel sterren is een kop geslaagd; GOOD_K geslaagde koppen brengen de beginverwachting halverwege de maker en die koppen. */
  GOOD_LIKING: 4, GOOD_K: 8,
  /** Hoe ver jouw smaak nog van die beginverwachting mag liggen (ln). */
  PRIOR_SD: 0.07,
  /** Ruis per kop, verschil tussen zakken en onzekerheid over je gemiddelde, in sterren. */
  NOISE_SD: 0.35, BEAN_SD: 0.25, LEVEL_MEAN: 3.8, LEVEL_SD: 0.5,
  /** Vanaf zoveel koppen met sterren en een kloppende eindtijd doet het mee; de laatste WINDOW koppen tellen. */
  MIN_N: 5, WINDOW: 30,
  /** Verder dan dit schuift het doel nooit (ongeveer twee klikken). */
  MAX_LN: 0.25,
  /** Minder dan dit is niets: een paar seconden, kleiner dan wat een klik doet. */
  MIN_LN: 0.03
} as const;

export interface TimeTasteObs { readonly d: number; readonly liking: number; readonly beanId: string | null }

const GRID = Array.from({ length: 41 }, (_, i) => -0.6 + i * 0.03);

/** Hoeveel langer (> 0) of korter (< 0) dan het doel, in ln; 0 zolang er te weinig koppen zijn. */
export function tasteTimeShift(obs: readonly TimeTasteObs[]): number {
  const T = TIME_TASTE, own = obs.slice(-T.WINDOW);
  if (own.length < T.MIN_N) return 0;
  const bags = [...new Set(own.map(o => o.beanId))].map(b => own.filter(o => o.beanId === b));
  const good = own.filter(o => o.liking >= T.GOOD_LIKING);
  const start = good.reduce((a, o) => a + clip(o.d), 0) / (good.length + T.GOOD_K);
  const logp = GRID.map(u => {
    let ll = -0.5 * ((u - start) / T.PRIOR_SD) ** 2, prec = 1 / T.LEVEL_SD ** 2, sum = 0, sq = 0;
    for (const bag of bags) {
      // Wat er van de sterren overblijft als u klopt: het niveau van deze zak, met ruis.
      const rest = bag.map(o => o.liking + T.CURVE * (clip(o.d) - u) ** 2 - T.LEVEL_MEAN);
      const m = rest.reduce((a, x) => a + x, 0) / rest.length, v = T.BEAN_SD ** 2 + T.NOISE_SD ** 2 / rest.length;
      ll -= 0.5 * rest.reduce((a, x) => a + (x - m) ** 2, 0) / T.NOISE_SD ** 2;
      prec += 1 / v; sum += m / v; sq += m * m / v;
    }
    return ll - 0.5 * (sq - sum * sum / prec);
  });
  const max = Math.max(...logp), w = logp.map(x => Math.exp(x - max)), tot = w.reduce((a, x) => a + x, 0);
  const mean = w.reduce((a, x, i) => a + x * GRID[i]!, 0) / tot;
  return Math.abs(mean) < T.MIN_LN ? 0 : Math.max(-T.MAX_LN, Math.min(T.MAX_LN, mean));
}
const clip = (d: number): number => Math.max(-0.6, Math.min(0.6, d));

/** Dezelfde koppen als de molen gebruikt (een te late tik telt niet), met sterren en met dit recept op deze brewer. */
export function timeTasteObsOf(facts: FactState, technique: TechniqueId, method: Method): TimeTasteObs[] {
  const def = TECHNIQUE_BY_ID.get(technique);
  if (!def) return [];
  const out: TimeTasteObs[] = [];
  for (const o of tailObservationsOf(facts)) {
    const c = facts.cups.get(o.brewId)!, liking = c.tasting?.liking ?? null;
    if (o.technique !== technique || c.planned.technique !== technique || o.method !== method || liking === null) continue;
    const last = c.planned.pours.at(-1)!.atSec;
    const aim = aimEnd(def, { method, waterG: o.waterG, lowerExtraction: c.planned.lowerExtraction });
    if (!aim || aim.mid <= last) continue;
    out.push({ d: Math.log(o.tailSec / (aim.mid - last)), liking, beanId: o.beanId });
  }
  return out;
}

export const timeTasteFor = (facts: FactState, technique: TechniqueId, method: Method): number => tasteTimeShift(timeTasteObsOf(facts, technique, method));
