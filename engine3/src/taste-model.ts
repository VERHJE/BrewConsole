// Engine 3 · leren van sterren: welk V60-recept is het lekkerst op deze zak (docs/engine3/24-koppeling-boon-en-recept.md).
//
// Een ster is opgebouwd uit delen die elk een eigen spreiding hebben:
//   sterren = gemiddelde + zak + recept + recept bij dit soort koffie + recept bij deze zak + toeval
// Alles is normaal verdeeld, dus de verwachting na je eigen koppen is een gesloten formule (kriging): geen toeval, geen iteraties.
// Weinig koppen geven een kleine verschuiving, veel koppen een grote. De tabel met recepten per koffie telt mee als kleine voorsprong.
//
// Welke kop nu het meeste oplevert is niet altijd die met de hoogste verwachting: van een recept waar je nog weinig van weet leer
// je meer, en daar heb je de rest van de zak plezier van. Die afweging is de 'knowledge gradient' (Ryzhov, Powell en Frazier 2012).
//
// Zuiver: waarnemingen en vraag in, verwachting per recept uit.

import type { TechniqueId } from './types.ts';

/** Spreiding in sterren. Aannames; in de meetopstelling (engine3/eval/technique-sim.ts) bleef de winst staan bij een `noise` tussen 0,2 en 0,5. */
export const STAR_MODEL = {
  /** Beginpunt en hoe ver jouw gemiddelde daarvan af kan liggen. */
  mean: 3.8, meanSd: 0.5,
  bag: 0.25, technique: 0.15, techniqueByClass: 0.12, techniqueByBag: 0.15, noise: 0.35
} as const;
/** Voorsprong in sterren voor de eerste drie recepten uit de tabel. */
export const ORDER_BONUS: readonly number[] = [0.08, 0.05, 0.03];
/** Aandeel van de koppen dat sterren krijgt; van een kop zonder sterren leert de app niets. */
export const STARRED_SHARE = 0.45;

export interface StarCup {
  /** Welke koffie; koppen van dezelfde koffie delen hun niveau. */
  readonly bag: string;
  /** Soort koffie (proces en branding), of null als dat onbekend is. */
  readonly beanClass: string | null;
  readonly technique: TechniqueId;
  readonly stars: number;
  /** Voorsprong uit de tabel voor dit recept bij deze koffie. */
  readonly bonus: number;
}

export interface Outlook {
  readonly technique: TechniqueId;
  /** Verwachte sterren op deze zak. */
  readonly expected: number;
  /** Verwachting plus wat deze kop oplevert voor de rest van de zak. */
  readonly score: number;
}

const erf = (x: number): number => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
const cdf = (z: number): number => 0.5 * (1 + erf(z / Math.SQRT2));
const pdf = (z: number): number => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

/** Lost K·x = b op voor elke b (K symmetrisch en positief definiet, Cholesky). */
function solve(K: readonly (readonly number[])[], bs: readonly (readonly number[])[]): number[][] {
  const n = K.length;
  const L = K.map(r => r.slice());
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < j; k++) for (let i = j; i < n; i++) L[i]![j]! -= L[i]![k]! * L[j]![k]!;
    const d = Math.sqrt(L[j]![j]!);
    for (let i = j; i < n; i++) L[i]![j]! /= d;
  }
  return bs.map(b => {
    const x = b.slice();
    for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) x[i]! -= L[i]![k]! * x[k]!; x[i]! /= L[i]![i]!; }
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i]! -= L[k]![i]! * x[k]!; x[i]! /= L[i]![i]!; }
    return x;
  });
}

type Key = Pick<StarCup, 'bag' | 'beanClass' | 'technique'>;
const sq = (x: number): number => x * x;
function shared(a: Key, b: Key): number {
  const m = STAR_MODEL;
  const bag = a.bag === b.bag, cls = a.beanClass !== null && a.beanClass === b.beanClass;
  return sq(m.meanSd) + (bag ? sq(m.bag) : 0) + (a.technique === b.technique ? sq(m.technique) + (cls ? sq(m.techniqueByClass) : 0) + (bag ? sq(m.techniqueByBag) : 0) : 0);
}

/** Koppen van dezelfde koffie met hetzelfde recept samen: het gemiddelde zegt evenveel als de losse koppen, en het rekent sneller. */
function grouped(cups: readonly StarCup[]): Array<Key & { sum: number; n: number }> {
  const out = new Map<string, Key & { sum: number; n: number }>();
  for (const c of cups) {
    const k = JSON.stringify([c.bag, c.beanClass, c.technique]);
    const g = out.get(k) ?? { bag: c.bag, beanClass: c.beanClass, technique: c.technique, sum: 0, n: 0 };
    g.sum += c.stars - c.bonus; g.n++;
    out.set(k, g);
  }
  return [...out.values()];
}

/**
 * Wat levert elk recept op deze zak op? `cupsLeft` = koppen die nog uit de zak komen, deze meegerekend; bij 1 telt alleen de
 * verwachting. De volgorde van `techniques` blijft staan.
 */
export function outlook(cups: readonly StarCup[], q: Pick<StarCup, 'bag' | 'beanClass'>, techniques: readonly TechniqueId[], bonusOf: (t: TechniqueId) => number, cupsLeft: number): Outlook[] {
  const groups = grouped(cups);
  const ask: Key[] = techniques.map(technique => ({ ...q, technique }));
  const K = groups.map((a, i) => groups.map((b, j) => shared(a, b) + (i === j ? sq(STAR_MODEL.noise) / a.n : 0)));
  const kq = ask.map(a => groups.map(b => shared(a, b)));
  const [resid, ...cross] = solve(K, [groups.map(c => c.sum / c.n - STAR_MODEL.mean), ...kq]);
  const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((s, x, i) => s + x * b[i]!, 0);
  const expected = ask.map((a, i) => STAR_MODEL.mean + bonusOf(a.technique) + dot(kq[i]!, resid!));
  const cov = ask.map((a, i) => ask.map((b, j) => shared(a, b) - dot(kq[i]!, cross[j]!)));
  return techniques.map((technique, i) => {
    let rival = -1;
    for (let j = 0; j < techniques.length; j++) if (j !== i && (rival < 0 || expected[j]! > expected[rival]!)) rival = j;
    if (rival < 0) return { technique, expected: expected[i]!, score: expected[i]! };
    // Hoeveel het verschil met de beste andere door één kop met sterren kan verschuiven; wat voor elk recept gelijk is (de zak) valt weg.
    const s = Math.max(Math.abs(cov[i]![i]! - cov[i]![rival]!) / Math.sqrt(cov[i]![i]! + sq(STAR_MODEL.noise)), 1e-9);
    const z = -Math.abs(expected[i]! - expected[rival]!) / s;
    return { technique, expected: expected[i]!, score: expected[i]! + Math.max(0, cupsLeft - 1) * STARRED_SHARE * s * (pdf(z) + z * cdf(z)) };
  });
}

/** De eerste met de hoogste waarde; bijna gelijk telt als gelijk, zodat afronding de keuze nooit omgooit. */
export function bestBy(xs: readonly Outlook[], of: (o: Outlook) => number): Outlook {
  return xs.reduce((a, x) => (of(x) > of(a) + 1e-9 ? x : a));
}
