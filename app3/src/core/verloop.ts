// De grafiek "Zo ging het tot nu toe" bij een zak: sterren per kop, met de klik eronder op de plek waar hij verandert. Zuiver.

import type { TrendPoint } from './trends.ts';

/** Zoveel koppen passen er op een telefoon naast elkaar met een klik eronder; van een zak met meer koppen zie je de laatste. */
export const MAX_CUPS = 16;

export interface StarScale { readonly lo: number; readonly ticks: readonly number[] }

/** De as loopt van 5 tot 3 sterren, en lager als je lager gaf: zo zijn kleine verschillen te zien en valt er niets buiten beeld. */
export function starScale(points: readonly Pick<TrendPoint, 'liking'>[]): StarScale {
  const given = points.flatMap(p => (p.liking === null ? [] : [p.liking]));
  const lo = Math.max(1, Math.min(3, Math.floor(Math.min(5, ...given))));
  const ticks: number[] = [];
  for (let s = lo; s <= 5; s++) ticks.push(s);
  return { lo, ticks };
}

export interface ClickLabel { readonly i: number; readonly text: string; readonly left: number }

/** Breedte van één teken en de ruimte tussen twee labels, in beeldpunten (letter van 14 px). */
const PER_CHAR = 6.8, GAP = 6;

/**
 * De klik bij de eerste kop en bij elke kop met een andere klik dan de kop ervoor. Staan ze dicht op elkaar, dan alleen het getal, met
 * "klik" bij de laatste (die mag daarvoor iets naar rechts). Past ook het getal niet, dan vervalt het oudste.
 * `x`: het midden van kop `i`; `width`: de breedte van de tekening; `left`: waar de tekst begint.
 */
export function clickLabels(points: readonly Pick<TrendPoint, 'click'>[], x: (i: number) => number, width: number): ClickLabel[] {
  const at: Array<readonly [i: number, click: number]> = [];
  points.forEach((p, i) => { if (p.click !== null && p.click !== at.at(-1)?.[1]) at.push([i, p.click]); });
  const size = (text: string): number => text.length * PER_CHAR;
  const out: ClickLabel[] = [];
  let limit = width;
  for (let k = at.length - 1; k >= 0; k--) {
    const [i, click] = at[k]!, before = at[k - 1];
    // Tot hier staat het getal van de wissel ervoor.
    const taken = before ? x(before[0]) + size(String(before[1])) / 2 + GAP : 0;
    const full = `klik ${click}`, short = String(click);
    const fullAt = Math.max(taken, x(i) - size(full) / 2), shortAt = Math.max(0, Math.min(x(i) - size(short) / 2, width - size(short)));
    const pick = fullAt + size(full) <= limit ? { i, text: full, left: fullAt } : shortAt + size(short) <= limit ? { i, text: short, left: shortAt } : null;
    if (!pick) continue;
    out.push(pick);
    limit = pick.left - GAP;
  }
  return out.reverse();
}
