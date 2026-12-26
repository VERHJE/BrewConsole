// De gietlijn en het beeld van het zetgerei (nieuw ontwerp, stap 1, docs/ontwerp/).
//
// - De lijn: gram op de weegschaal tegen de tijd. Hoe lang een giet duurt staat er alleen in als de bron dat zegt (pourTime in
//   engine3/src/data/techniques.ts); anders is de giet een rechte trede, want seconden verzinnen we niet.
// - Het beeld: hoe hoog het water in het filter staat en de koffie in de kan. Dat is een eenvoudig model van hoe het hoort te gaan,
//   GEEN meting. Noem het in de app dus ook niet zo.
// Zuiver: recept en tijden in, getallen uit.

import type { Recipe } from '../../../engine3/src/index.ts';
import { referenceOf } from './gieten.ts';

/** Hoe lang giet `i` duurt volgens de bron, in seconden; null als de bron niets noemt. Nooit langer dan tot de volgende giet. */
export function pourSeconds(recipe: Recipe, i: number): number | null {
  const time = referenceOf(recipe)?.pours?.[i]?.pourTime;
  if (!time) return null;
  const p = recipe.pours[i]!;
  // Per seconde: naar beneden afgerond, net als "ongeveer 13 seconden" in de aanwijzing (gieten.ts).
  const sec = 'sec' in time ? time.sec : Math.max(1, Math.floor(added(recipe, i) / time.gPerSec));
  const next = recipe.pours[i + 1];
  return next ? Math.min(sec, next.atSec - p.atSec) : sec;
}

const added = (recipe: Recipe, i: number): number => Math.round(recipe.pours[i]!.toG) - (i > 0 ? Math.round(recipe.pours[i - 1]!.toG) : 0);

/**
 * Tempo voor het BEELD bij een giet zonder duur in de bron: de bronnen die wel een duur noemen, komen uit op 3 tot 10 gram per
 * seconde (Hoffmann 5 tot 7, Howell 6). Het staat nergens als getal op het scherm; het bepaalt alleen hoe lang de ketel in beeld
 * is en wanneer de timer van "giet tot" naar "wacht" gaat. Het doelgewicht blijft daarna gewoon staan.
 */
export const PICTURE_G_PER_SEC = 5;
export const pictureSeconds = (recipe: Recipe, i: number): number => {
  const next = recipe.pours[i + 1];
  const sec = pourSeconds(recipe, i) ?? Math.max(5, added(recipe, i) / PICTURE_G_PER_SEC);
  return next ? Math.min(sec, next.atSec - recipe.pours[i]!.atSec) : sec;
};

export interface Span {
  /** Wanneer deze giet begint: het schema, of de echte tijd als je later begon (wachten op doorlopen). */
  readonly startSec: number;
  /** Duur volgens de bron, of null (dan een trede). */
  readonly sec: number | null;
  /** Duur voor het beeld (altijd een getal). */
  readonly pictureSec: number;
  readonly fromG: number;
  readonly toG: number;
}

/** De gieten als stukken op de tijdas. `starts`: begintijden uit de timer; weggelaten = het schema van het recept. */
export function pourSpans(recipe: Recipe, starts?: readonly number[]): Span[] {
  return recipe.pours.map((p, i) => ({
    startSec: starts?.[i] ?? p.atSec, sec: pourSeconds(recipe, i), pictureSec: pictureSeconds(recipe, i),
    fromG: i > 0 ? Math.round(recipe.pours[i - 1]!.toG) : 0, toG: Math.round(p.toG)
  }));
}

/** Zoveel later dan het schema begint de laatste giet; het verwachte einde schuift net zo ver mee. */
export const lateBy = (recipe: Recipe, spans: readonly Span[]): number => (spans.length > 0 ? spans.at(-1)!.startSec - recipe.pours[spans.length - 1]!.atSec : 0);
/** Verwacht einde, of null als niemand het weet. */
export const expectedEnd = (recipe: Recipe, spans: readonly Span[] = []): number | null => (recipe.expectedEndSec ? recipe.expectedEndSec.mid + lateBy(recipe, spans) : null);
/** Zonder verwacht einde loopt de tekening nog zo lang door na de laatste giet (alleen de breedte van het plaatje). */
const PICTURE_TAIL_SEC = 60;
export function pictureEnd(recipe: Recipe, spans: readonly Span[]): number {
  const last = spans.at(-1);
  const poured = last ? last.startSec + last.pictureSec : 0;
  return Math.max(expectedEnd(recipe, spans) ?? poured + PICTURE_TAIL_SEC, poured + 5);
}

export type Point = readonly [sec: number, gram: number];

/** De hoekpunten van de lijn, van 0:00 tot `endSec`. */
export function linePoints(spans: readonly Span[], endSec: number, picture = false): Point[] {
  const pts: Point[] = [[0, 0]];
  let g = 0;
  for (const s of spans) { pts.push([s.startSec, g], [s.startSec + (picture ? s.pictureSec : s.sec ?? 0), s.toG]); g = s.toG; }
  pts.push([Math.max(endSec, pts.at(-1)![0]), g]);
  return pts;
}

/** Gram op tijd `t`, recht tussen de hoekpunten. Op een trede geldt meteen het nieuwe gewicht. */
export function gramsAt(points: readonly Point[], t: number): number {
  let out = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1]!, [c, d] = points[i]!;
    if (t < a) break;
    out = t >= c ? d : b + ((d - b) * (t - a)) / (c - a);
  }
  return out;
}

/** Wat het beeld laat zien op één moment. Alle hoogten zijn een deel (0 … 1) van vol. */
export interface Picture {
  /** Gram water dat nog los in het filter staat. */
  readonly freeG: number;
  readonly filter: number;
  readonly jug: number;
  /** Hoe nat het papier is. */
  readonly wet: number;
  /** Loopt er een straaltje uit het filter? */
  readonly dripping: boolean;
}
export const PICTURE_EMPTY: Picture = { freeG: 0, filter: 0, jug: 0, wet: 0, dripping: false };
/** Voor Vandaag: midden in het gieten, filter en kan allebei vol. */
export const PICTURE_FULL: Picture = { freeG: 99, filter: 0.97, jug: 0.95, wet: 1, dripping: false };

const STEP = 0.5;
/** Aanname voor het beeld: elke gram koffie houdt 2 gram water vast. */
const HELD_PER_G = 2;
/** Aanname voor het beeld: ruimte die de maling zelf in de punt van het filter inneemt (ml per gram). */
const BED_ML_PER_G = 2.7;

interface Run { readonly free: number[]; readonly out: number[] }

function run(recipe: Recipe, spans: readonly Span[], endSec: number, k: number): Run {
  const pts = linePoints(spans, endSec, true);
  const free: number[] = [], out: number[] = [];
  let gone = 0;
  for (let i = 0; i <= Math.ceil(endSec / STEP); i++) {
    const poured = gramsAt(pts, i * STEP);
    const loose = Math.max(0, poured - Math.min(poured, recipe.doseG * HELD_PER_G) - gone);
    // Hoe meer er in staat, hoe sneller het loopt.
    gone += Math.min(loose, k * Math.sqrt(loose) * STEP);
    free.push(loose); out.push(gone);
  }
  return { free, out };
}

interface Tuned { readonly k: number; readonly maxFree: number; readonly total: number }
const tuned = new WeakMap<Recipe, Tuned>();
/** De snelheid waarmee het beeld precies op de verwachte eindtijd leeg is, uit het schema van het recept (één keer per recept). */
function tune(recipe: Recipe): Tuned {
  const known = tuned.get(recipe);
  if (known) return known;
  const spans = pourSpans(recipe), end = pictureEnd(recipe, spans);
  let lo = 0.01, hi = 8;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (run(recipe, spans, end, mid).free.at(-1)! > 1) lo = mid; else hi = mid; }
  const r = run(recipe, spans, end, hi);
  const t = { k: hi, maxFree: Math.max(1, ...r.free), total: Math.max(1, r.out.at(-1)!) };
  tuned.set(recipe, t);
  return t;
}

/** Het beeld op tijd `t`, met de echte begintijden van de gieten. */
export function pictureAt(recipe: Recipe, spans: readonly Span[], t: number): Picture {
  if (spans.length === 0) return PICTURE_EMPTY;
  const { k, maxFree, total } = tune(recipe);
  const { free, out } = run(recipe, spans, Math.max(STEP, t) + STEP, k);
  const at = Math.max(0, t) / STEP, j = Math.floor(at), w = at - j;
  const mix = (l: readonly number[]): number => l[j]! + ((l[j + 1] ?? l[j]!) - l[j]!) * w;
  const freeG = mix(free), bed = recipe.doseG * BED_ML_PER_G;
  // Een kegel: de hoogte gaat met de derdemachtswortel van de inhoud.
  const height = (ml: number): number => Math.cbrt(bed + ml) - Math.cbrt(bed);
  const first = spans[0]!.toG;
  return {
    freeG,
    filter: Math.min(1, height(freeG) / height(maxFree)) * 0.97,
    jug: Math.min(1, mix(out) / total) * 0.95,
    wet: Math.min(1, (gramsAt(linePoints(spans, t + STEP, true), t) / first) * 1.4),
    dripping: mix(out) > 1 && (out[j + 1] ?? out[j]!) - out[j]! > 0.02
  };
}
