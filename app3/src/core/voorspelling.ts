// Verwachting tegen werkelijkheid (verbeterronde 28 nov 2026).
//   - R10: hoe vaak eindigde een kop binnen de verwachte band? Gemeten op Jelles eigen koppen bleek de engine te zeker
//     (7 van 16 binnen een 80 %-band); dit maakt dat in de app zichtbaar, zonder export.
//   - D4: de molen als grafiek: klik tegen doorloop na de laatste giet, met wat de engine verwacht.
//   - D5: na het zetten en bij de kop: "verwacht 3:18–3:41 · 29 s later".
// Zuiver: alleen de toestand van de engine in, getallen en tekst uit.

import {
  factsOf, fitGrind, predictTail, perClickEffect, tailObservationsOf, GRIND_PRIORS,
  type CupFacts, type EngineState, type Method, type TechniqueRef
} from '../../../engine3/src/index.ts';
import { clock } from './brew.ts';

interface BandLike { readonly lo: number; readonly mid: number; readonly hi: number }

/** Hoe de echte eindtijd zich verhoudt tot de verwachte band: 0 = erbinnen, > 0 = zoveel s later, < 0 = zoveel s eerder. */
export interface EndCheck { readonly actualSec: number; readonly lo: number; readonly hi: number; readonly offSec: number }

export function endVsBand(band: BandLike, actualSec: number): EndCheck {
  const off = actualSec > band.hi ? actualSec - band.hi : actualSec < band.lo ? actualSec - band.lo : 0;
  return { actualSec, lo: band.lo, hi: band.hi, offSec: Math.round(off) };
}

/**
 * Alleen een afgeronde kop met een gemeten einde (een tik op "doorgelopen" of "bed droog") en een band van Engine 3.
 * Een kop die achteraf is afgerond (de tijd is ingetikt, review 17 nov W2) telt niet: dat is een schatting.
 * Koppen uit de oude app hadden één verwachte tijd zonder band; die tellen ook niet. Een kop waarvan je zei dat je te laat tikte
 * (geschat of onbekend, review 6 dec 2026, stap 3) telt ook niet.
 */
export function endCheck(cup: CupFacts): EndCheck | null {
  const b = cup.planned.expectedEndSec;
  const actual = cup.endSec ?? cup.bedDrySec;
  if (cup.status !== 'complete' || !b || b.hi <= b.lo || actual === null) return null;
  if (cup.endTiming === 'estimated' || cup.endTiming === 'unknown') return null;
  if (cup.lastDrainSec === null && cup.bedDrySec === null) return null;
  return endVsBand(b, actual);
}

/**
 * Na een te late tik (review 6 dec 2026, stap 3): wat er over de eindtijd te zeggen is, of null bij een gewone kop.
 * Voor naast de tijd in de timer, bij de kop in het logboek en in Proeven.
 */
export function endTimingText(cup: { readonly endTiming: CupFacts['endTiming']; readonly endSec: number | null }): string | null {
  if (cup.endTiming === 'estimated' && cup.endSec !== null) return `Te laat getikt; geschat klaar rond ${clock(cup.endSec)}. De molen leert hier niet van.`;
  if (cup.endTiming === 'unknown') return 'Te laat getikt; de echte eindtijd is onbekend. De molen leert hier niet van.';
  return null;
}

/** "klaar na": de tijd, met "~" bij een schatting, of null als de eindtijd onbekend is. */
export function endClock(cup: { readonly endTiming: CupFacts['endTiming']; readonly endSec: number | null }): string | null {
  if (cup.endSec === null || cup.endTiming === 'unknown') return null;
  return cup.endTiming === 'estimated' ? `~${clock(cup.endSec)}` : clock(cup.endSec);
}

export function endCheckText(e: EndCheck): string {
  const band = `verwacht ${clock(e.lo)}–${clock(e.hi)}`;
  if (e.offSec === 0) return `${band} · binnen de verwachting`;
  return `${band} · ${Math.abs(e.offSec)} s ${e.offSec > 0 ? 'later' : 'eerder'}`;
}

export interface Calibration {
  /** Aantal koppen in de telling (de laatste `last` met een meetbaar einde). */
  readonly n: number;
  readonly inside: number;
  /** Gemiddeld verschil met het midden van de band (s): > 0 = later dan verwacht. */
  readonly meanOffMidSec: number;
}

export function endCalibration(state: EngineState, last = 20): Calibration | null {
  const f = factsOf(state);
  const rows: { check: EndCheck; mid: number }[] = [];
  for (const id of f.cupOrder) {
    const c = f.cups.get(id)!;
    const check = endCheck(c);
    if (check) rows.push({ check, mid: c.planned.expectedEndSec!.mid });
  }
  const recent = rows.slice(-last);
  if (recent.length === 0) return null;
  return {
    n: recent.length,
    inside: recent.filter(r => r.check.offSec === 0).length,
    meanOffMidSec: Math.round(recent.reduce((a, r) => a + (r.check.actualSec - r.mid), 0) / recent.length)
  };
}

/** Per filter (review 6 dec 2026, stap 5): hoe vaak een V60-kop binnen de verwachte band eindigde, en gemiddeld waar. */
export interface FilterEnd { readonly filter: string; readonly n: number; readonly inside: number; readonly meanOffMidSec: number }

/**
 * Zoals endCalibration, maar per filter: alleen V60-koppen met een gekozen filter en een gemeten einde, de laatste `last` per
 * filter. Pas als er minstens twee filters zijn met elk `min` koppen; anders null. Informatie: de molen rekent niet met het filter.
 */
export function endByFilter(state: EngineState, min = 3, last = 20): FilterEnd[] | null {
  const f = factsOf(state);
  const by = new Map<string, { check: EndCheck; mid: number }[]>();
  for (const id of f.cupOrder) {
    const c = f.cups.get(id)!;
    if (c.method !== 'v60' || c.filter === null) continue;
    const check = endCheck(c);
    if (!check) continue;
    const list = by.get(c.filter) ?? [];
    list.push({ check, mid: c.planned.expectedEndSec!.mid });
    by.set(c.filter, list);
  }
  const rows = [...by.entries()].map(([filter, all]) => {
    const r = all.slice(-last);
    return { filter, n: r.length, inside: r.filter(x => x.check.offSec === 0).length, meanOffMidSec: Math.round(r.reduce((a, x) => a + (x.check.actualSec - x.mid), 0) / r.length) };
  }).filter(r => r.n >= min);
  return rows.length >= 2 ? rows.sort((a, b) => b.n - a.n || (a.filter < b.filter ? -1 : 1)) : null;
}

/** Hoeveel afgeronde V60-koppen er zijn, en hoeveel daarvan een filter hebben. */
export function filterTracking(state: EngineState): { readonly v60: number; readonly withFilter: number } {
  const f = factsOf(state);
  let v60 = 0, withFilter = 0;
  for (const c of f.cups.values()) if (c.method === 'v60' && c.status === 'complete') { v60++; if (c.filter !== null) withFilter++; }
  return { v60, withFilter };
}

export interface GrindChart {
  readonly technique: TechniqueRef;
  readonly method: Method;
  /** De lijn hoort bij deze hoeveelheid water (de mediaan van de punten). */
  readonly waterG: number;
  readonly points: ReadonlyArray<{ readonly click: number; readonly tailSec: number; readonly latest: boolean }>;
  /** Per klik: waar de engine de doorloop verwacht bij een willekeurige zak (80 %-band, inclusief het verschil tussen zakken). */
  readonly curve: ReadonlyArray<{ readonly click: number; readonly lo: number; readonly mid: number; readonly hi: number }>;
  readonly pctPerClick: number;
}

const Z80 = 1.2815515655446004;

/** De techniek met de meeste metingen (bij gelijk: de laatst gebruikte). Null onder de 3 metingen. */
export function grindChart(state: EngineState): GrindChart | null {
  const obs = tailObservationsOf(factsOf(state));
  if (obs.length < 3) return null;
  const count = new Map<string, number>();
  for (const o of obs) count.set(`${o.method}|${o.technique}`, (count.get(`${o.method}|${o.technique}`) ?? 0) + 1);
  const latestKey = `${obs[obs.length - 1]!.method}|${obs[obs.length - 1]!.technique}`;
  const [key] = [...count].sort((a, b) => b[1] - a[1] || (a[0] === latestKey ? -1 : b[0] === latestKey ? 1 : 0))[0]!;
  const [method, technique] = key.split('|') as [Method, TechniqueRef];
  const mine = obs.filter(o => o.method === method && o.technique === technique);
  if (mine.length < 3) return null;
  const waters = mine.map(o => o.waterG).sort((a, b) => a - b);
  const waterG = waters[waters.length >> 1]!;
  const fit = fitGrind(obs, method, technique, null);
  const clicks = mine.map(o => o.click);
  const lo = Math.min(...clicks) - 1, hi = Math.max(...clicks) + 1;
  const curve = [];
  for (let k = lo; k <= hi; k++) {
    const p = predictTail(fit, { technique, beanId: null, click: k, waterG });
    // Zonder zak rekent predictTail zonder de spreiding tussen zakken; voor "een willekeurige zak" telt die wel mee.
    const sd = Math.hypot(p.sdLn, GRIND_PRIORS.beanSd);
    curve.push({ click: k, lo: Math.exp(p.muLn - Z80 * sd), mid: p.median, hi: Math.exp(p.muLn + Z80 * sd) });
  }
  const latest = mine[mine.length - 1]!.brewId;
  return {
    technique, method, waterG,
    points: mine.map(o => ({ click: o.click, tailSec: o.tailSec, latest: o.brewId === latest })),
    curve,
    pctPerClick: perClickEffect(fit).pctPerClick
  };
}
