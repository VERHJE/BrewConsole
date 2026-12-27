// Engine 3 · meetopstelling voor de techniekkeuze.
//
// Elk recept heeft op elke zak een verborgen kwaliteit: het beste recept +effect, de rest 0, plus vaste ruis per zak. Een deel van
// de zakken (ruleAccuracy) heeft een recept uit de lijst van de engine als beste (het eerste in 50 %, het tweede in 30 %, het derde
// in 20 %); de rest heeft een willekeurig beste recept. Zo is te meten wat de lijst waard is én wat het kost als hij niet klopt.
// Vergeleken worden: de engine van nu (lijst, dan sterren), de aanpak tot 26 dec 2026 (Kasuya, met proeven tegen Kasuya) en
// vaste keuzes. De aanpak met proeven blijft hier staan omdat de beslisregel van een proef om en om ermee getoetst wordt
// (series.test.ts, doc 20); proeven over water en maling en op de Chemex gebruiken die regel nog.
//
//   node engine3/eval/technique-sim.ts [herhalingen] [uit.json]

import { writeFileSync } from 'node:fs';
import { gauss, rng } from './simulator.ts';
import { summarize } from './metrics.ts';
import { buildRecipe } from '../src/recipe.ts';
import { learnFacts } from '../src/state.ts';
import { chooseTechnique, techniqueOrderFor } from '../src/technique.ts';
import { SERIES_LENGTH, armAt, seriesById, seriesVerdict } from '../src/series.ts';
import { FLAVOR_WHEEL } from '../src/data/flavor-wheel.ts';
import type { EngineEvent, ProcessBase, RoastLevel, TechniqueId, WheelCategory } from '../src/types.ts';
import type { EpochMs, Grams } from '../src/units.ts';

export interface TechWorld { readonly name: string; readonly ruleAccuracy: number; readonly effect: number; readonly trialNoiseSd: number; readonly tie: number; /** Als beste niet een willekeurig recept uit de lijst, maar altijd het eerste dat geen Kasuya is. */ readonly candidateOnly?: true }

export const TECH_WORLDS: readonly TechWorld[] = [
  { name: 'regels kloppen deels (50 %)', ruleAccuracy: 0.5, effect: 1, trialNoiseSd: 0.7, tie: 0.25 },
  { name: 'regels kloppen vaak (80 %)', ruleAccuracy: 0.8, effect: 1, trialNoiseSd: 0.7, tie: 0.25 },
  { name: 'regels kloppen niet (0 %)', ruleAccuracy: 0, effect: 1, trialNoiseSd: 0.7, tie: 0.25 },
  { name: 'klein verschil tussen technieken', ruleAccuracy: 0.5, effect: 0.5, trialNoiseSd: 0.7, tie: 0.25 },
  { name: 'veel ruis in de proef', ruleAccuracy: 0.5, effect: 1, trialNoiseSd: 1.2, tie: 0.25 },
  { name: 'groot verschil tussen technieken', ruleAccuracy: 0.5, effect: 2, trialNoiseSd: 0.7, tie: 0.25 }
];

/** De wereld waarin de beslisregel van een proef om en om is gekozen (doc 20): de helft van de zakken heeft precies de proefkandidaat als beste. */
export const TRIAL_WORLD: TechWorld = { name: 'proefkandidaat klopt in 50 %', ruleAccuracy: 0.5, effect: 1, trialNoiseSd: 0.7, tie: 0.25, candidateOnly: true };

const TECHS: readonly TechniqueId[] = ['kasuya_46', 'hoffmann_ultimate', 'hoffmann_one_cup', 'gagne', 'wendelboe', 'april', 'hedrick_one_and_done', 'rao'];
const PROCESSES: readonly ProcessBase[] = ['washed', 'natural', 'honey'];
const ROASTS: readonly RoastLevel[] = ['light', 'light_medium', 'medium', 'dark'];
const CATS: readonly WheelCategory[] = ['fruitig', 'bloemig', 'notig_cacao', 'zoet', 'geroosterd', 'overig'];
const firstTag = (c: WheelCategory): string => FLAVOR_WHEEL.find(x => x.key === c)!.subgroups[0]!.tags[0]!.tag;

export const TECH_SCENARIO = { bags: 12, cupsPerBag: 10, waterG: 300, doseG: 20 } as const;

interface SimBag { readonly beanId: string; readonly special: boolean; readonly starShift: number; readonly process: ProcessBase; readonly roast: RoastLevel; readonly cats: readonly WheelCategory[]; readonly cupG: number; best: TechniqueId; quality: Map<TechniqueId, number> }

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))]!;

export interface TechStrategy { readonly name: string }
export const STRATEGIES = ['altijd Kasuya', 'altijd het eerste van de lijst', 'Engine 3 (lijst, dan sterren)', 'Engine 3 (lijst, dan sterren, 45 % geproefd)',
  'proeven tegen Kasuya (blind paar)', 'proeven tegen Kasuya (om en om)', 'proeven tegen Kasuya (om en om, 55 % geproefd)', 'proef elke techniek', 'orakel (kent de beste)'] as const;
/**
 * Review 6 dec 2026: een proef om en om (A, B, A, B over dagen) in plaats van een blind paar. Aanname, geen meting: een oordeel
 * over "de vorige kop" uit het geheugen is MEMORY keer zo ruizig als twee koppen blind naast elkaar. De sterren volgen de
 * ervaren kwaliteit: 0,5 ster per eenheid effect (het verschil tussen de beste techniek en de rest).
 */
export const ALTERNATE = { MEMORY: 1.4, STARS_PER_EFFECT: 0.5, STAR_BASE: 3.75 } as const;
/** Hoeveel sterren de ene koffie lekkerder is dan de andere, los van het recept (spreiding, aanname). */
export const BAG_STARS_SD = 0.25;
export type StrategyName = typeof STRATEGIES[number];

export interface TechMetrics {
  /** Gemiddelde kwaliteit per kop, uitgedrukt als aandeel van het orakel (0 = altijd Kasuya-niveau van het orakel hier niet; zie regret). */
  readonly regret: number;
  readonly onBestShare: number;
  readonly trialsPerBag: number;
  /** Aandeel proeven waarbij de controle (Kasuya) al de beste was. */
  readonly superfluousTrials: number;
  readonly cupsToBest: number;
  readonly finalOnBest: number;
}

export function simulateTechnique(strategy: StrategyName, w: TechWorld, seed: number): TechMetrics {
  const sc = TECH_SCENARIO;
  const r = rng(seed);
  const events: EngineEvent[] = [];
  let at = 1_790_000_000_000;
  let seq = 0;
  let regret = 0, onBest = 0, cupsTotal = 0, trials = 0, superfluous = 0, toBest = 0, finalBest = 0;

  const sdCup = (w.trialNoiseSd * ALTERNATE.MEMORY) / Math.SQRT2;
  /** De sterren die een kop met ervaren kwaliteit p krijgt. */
  const starsOf = (bag: SimBag, p: number): number => Math.min(5, Math.max(1, Math.round((ALTERNATE.STAR_BASE + bag.starShift + ALTERNATE.STARS_PER_EFFECT * p) * 4) / 4));
  const addCup = (bag: SimBag, tech: TechniqueId, trialId: string | null, stars: number | null = null, tasted = true): void => {
    const brewId = `t_${seq++}`;
    const { recipe } = buildRecipe({ technique: tech, method: 'v60', doseG: sc.doseG, waterG: sc.waterG });
    events.push({ id: `${brewId}:plan`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'brew.plan', data: { brewId, beanId: bag.beanId, goal: null, engine: { name: 'sim', version: '1' }, recipe, trialId, legacy: null } });
    events.push({ id: `${brewId}:start`, at: (at += 1) as EpochMs, device: 'sim', v: 1, kind: 'brew.timer', data: { brewId, type: 'complete', tSec: 200 as never, pourIndex: null } });
    if (tasted) events.push({ id: `${brewId}:tasting`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'tasting', data: { brewId, minutesAfter: null, late: false, strength: 0, acidity: null, finish: [], liking: stars as never, goalHit: null, vsLast: null, missed: null, cata: [], noteHits: [], legacyScores: null, note: '' } });
  };
  const score = (bag: SimBag, tech: TechniqueId): void => { regret += bag.quality.get(bag.best)! - bag.quality.get(tech)!; if (tech === bag.best) onBest++; cupsTotal++; };

  // Bagfeatures eerst, zodat de regels voor de verborgen beste techniek dezelfde zijn als die van de engine.
  const bags: SimBag[] = [];
  for (let b = 0; b < sc.bags; b++) {
    const nCats = 1 + Math.floor(r() * 2);
    const cats = Array.from(new Set(Array.from({ length: nCats }, () => pick(r, CATS))));
    const bag: SimBag = { beanId: `zak${b + 1}`, process: pick(r, PROCESSES), special: r() < 0.25, roast: pick(r, ROASTS), cats, cupG: r() < 0.8 ? 280 : 400, starShift: gauss(r) * BAG_STARS_SD, best: 'kasuya_46', quality: new Map() };
    const u = r();
    const facts0 = learnFacts([{ id: `bean_${bag.beanId}`, at: 0 as EpochMs, device: 'sim', v: 1, kind: 'bean.upsert', data: { beanId: bag.beanId, fields: beanFields(bag), sources: {}, legacy: null } }]);
    const list = techniqueOrderFor(facts0, { beanId: bag.beanId, cupG: bag.cupG }), v = r();
    const favourite = u >= w.ruleAccuracy ? pick(r, TECHS) : w.candidateOnly ? list.find(t => t !== 'kasuya_46')! : list[v < 0.5 ? 0 : v < 0.8 ? 1 : 2] ?? list[0]!;
    for (const t of TECHS) bag.quality.set(t, (t === favourite ? w.effect : 0) + gauss(r) * 0.3 * w.effect);
    bag.best = TECHS.reduce((a, t) => (bag.quality.get(t)! > bag.quality.get(a)! ? t : a));
    bags.push(bag);
  }

  for (const bag of bags) {
    events.push({ id: `bean_${bag.beanId}`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'bean.upsert', data: { beanId: bag.beanId, fields: beanFields(bag), sources: {}, legacy: null } });
    let left = sc.cupsPerBag, k = 0, found = false, last: TechniqueId = 'kasuya_46';
    const brew = (tech: TechniqueId, trialId: string | null, stars: number | null = null, tasted = true): void => {
      addCup(bag, tech, trialId, stars, tasted); score(bag, tech); last = tech; left--; k++;
      if (!found && tech === bag.best) { found = true; toBest += k; }
    };
    const runTrial = (control: TechniqueId, variant: TechniqueId, id: string): TechniqueId => {
      brew(control, id); brew(variant, id);
      const diff = bag.quality.get(variant)! - bag.quality.get(control)! + gauss(r) * w.trialNoiseSd;
      const preferred = diff > w.tie ? 'variant' : diff < -w.tie ? 'control' : 'none';
      events.push({ id: `${id}:result`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'pair.trial', data: {
        trialId: id, beanId: bag.beanId, method: 'v60', waterG: sc.waterG as Grams, kind: 'technique',
        control: { doseG: sc.doseG as Grams, technique: control, grindClick: null }, variant: { doseG: sc.doseG as Grams, technique: variant, grindClick: null }, preferred, brighter: null } });
      trials++;
      if (control === bag.best) superfluous++;
      return preferred === 'variant' ? variant : control;
    };

    // Proef om en om: koppen A, B, A, B met een oordeel per kop ("vergeleken met de vorige" en sterren); de uitslag komt uit de
    // echte beslisregel van de engine (seriesVerdict) en wordt vastgelegd zoals de app dat doet.
    const tasteRate = strategy === 'proeven tegen Kasuya (om en om, 55 % geproefd)' ? 0.55 : strategy === 'Engine 3 (lijst, dan sterren, 45 % geproefd)' ? 0.45 : 1;
    const runSeries = (control: TechniqueId, variant: TechniqueId, id: string): void => {
      let prevP: number | null = null;
      const n = Math.min(SERIES_LENGTH, left);
      for (let i = 0; i < n; i++) {
        const arm = armAt(i);
        const tech = arm === 'control' ? control : variant;
        const brewId = `t_${seq++}`;
        const { recipe } = buildRecipe({ technique: tech, method: 'v60', doseG: sc.doseG, waterG: sc.waterG });
        events.push({ id: `${brewId}:plan`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'brew.plan', data: { brewId, beanId: bag.beanId, goal: null, engine: { name: 'sim', version: '1' }, recipe, trialId: id, trialArm: arm, legacy: null } });
        events.push({ id: `${brewId}:start`, at: (at += 1) as EpochMs, device: 'sim', v: 1, kind: 'brew.timer', data: { brewId, type: 'complete', tSec: 200 as never, pourIndex: null } });
        score(bag, tech); last = tech; left--; k++;
        if (!found && tech === bag.best) { found = true; toBest += k; }
        if (r() >= tasteRate) continue;
        const p = bag.quality.get(tech)! + gauss(r) * sdCup;
        const liking = starsOf(bag, p);
        const vsLast = prevP === null ? null : p - prevP > w.tie ? 'better' : p - prevP < -w.tie ? 'worse' : 'same';
        prevP = p;
        events.push({ id: `${brewId}:tasting`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'tasting', data: { brewId, minutesAfter: null, late: false, strength: 0, acidity: null, finish: [], liking: liking as never, goalHit: null, vsLast, missed: null, cata: [], noteHits: [], legacyScores: null, note: '' } });
      }
      trials++;
      if (control === bag.best) superfluous++;
      const facts = learnFacts(events);
      const s = seriesById(facts, id, bag.beanId);
      const v = s ? seriesVerdict(facts, s) : null;
      if (!v || v.preferred === null) return;
      events.push({ id: `${id}:result`, at: (at += 1000) as EpochMs, device: 'sim', v: 1, kind: 'pair.trial', data: {
        trialId: id, beanId: bag.beanId, method: 'v60', waterG: sc.waterG as Grams, kind: 'technique',
        control: { doseG: sc.doseG as Grams, technique: control, grindClick: null }, variant: { doseG: sc.doseG as Grams, technique: variant, grindClick: null }, preferred: v.preferred, brighter: null } });
    };

    if (strategy === 'altijd Kasuya') { while (left > 0) brew('kasuya_46', null); }
    else if (strategy === 'orakel (kent de beste)') { while (left > 0) brew(bag.best, null); }
    else if (strategy === 'proef elke techniek') {
      let incumbent: TechniqueId = 'kasuya_46';
      for (const t of TECHS.slice(1)) { if (left < 2) break; incumbent = runTrial(incumbent, t, `naief:${bag.beanId}:${t}`); }
      while (left > 0) brew(incumbent, null);
    } else if (strategy.startsWith('proeven tegen Kasuya')) {
      // De aanpak tot 26 dec 2026: Kasuya, na twee koppen een proef tegen het volgende recept uit de lijst, twee gewone koppen na een proef.
      const tried = new Set<TechniqueId>(['kasuya_46']);
      let plain = 0;
      while (left > 0) {
        const facts = learnFacts(events);
        const own = chooseTechnique(facts, { beanId: bag.beanId, method: 'v60', cupG: bag.cupG, technique: null });
        const next = techniqueOrderFor(facts, { beanId: bag.beanId, cupG: bag.cupG }).find(t => !tried.has(t));
        if (own.source === 'won_trial' || own.source === 'similar_wins') brew(own.technique, null);
        else if (plain < 2 || !next || left < 2) { brew('kasuya_46', null); plain++; }
        else {
          tried.add(next); plain = 0;
          const id = `tech:${bag.beanId}:${next}:1`;
          if (strategy === 'proeven tegen Kasuya (blind paar)') runTrial('kasuya_46', next, id); else runSeries('kasuya_46', next, id);
        }
      }
    } else {
      while (left > 0) {
        const t = strategy === 'altijd het eerste van de lijst' ? techniqueOrderFor(learnFacts(events), { beanId: bag.beanId, cupG: bag.cupG })[0]!
          : chooseTechnique(learnFacts(events), { beanId: bag.beanId, method: 'v60', cupG: bag.cupG, technique: null }).technique;
        const p = bag.quality.get(t)! + gauss(r) * sdCup, tasted = r() < tasteRate;
        brew(t, null, starsOf(bag, p), tasted);
      }
    }
    if (last === bag.best) finalBest++;
    if (!found) toBest += sc.cupsPerBag + 1;
  }
  return {
    regret: regret / cupsTotal, onBestShare: onBest / cupsTotal, trialsPerBag: trials / sc.bags,
    superfluousTrials: trials ? superfluous / trials : 0, cupsToBest: toBest / sc.bags, finalOnBest: finalBest / sc.bags
  };
}

function beanFields(bag: SimBag): Record<string, unknown> {
  return {
    name: bag.beanId, roastLevel: bag.roast,
    process: { base: bag.process, fermentation: bag.special ? ['anaerobic'] : [], experimental: false, decaf: null, ambiguousTerm: null },
    notes: { raw: bag.cats.map(firstTag), tags: bag.cats.map(firstTag), unmapped: [] }
  };
}

function main(): void {
  const runs = Number(process.argv[2] ?? 60);
  const out = process.argv[3] ?? null;
  // Derde argument: nummers van de werelden ("0,1"), om ze naast elkaar te kunnen draaien.
  const worlds = process.argv[4] ? process.argv[4].split(',').map(i => TECH_WORLDS[Number(i)]!) : TECH_WORLDS;
  const results: Record<string, Record<string, Record<string, { mean: number; sd: number }>>> = {};
  for (const w of worlds) {
    results[w.name] = {};
    for (const s of STRATEGIES) {
      const per: TechMetrics[] = [];
      for (let i = 0; i < runs; i++) per.push(simulateTechnique(s, w, 5000 + i));
      const keys = Object.keys(per[0]!) as (keyof TechMetrics)[];
      results[w.name]![s] = Object.fromEntries(keys.map(k => [k, summarize(per.map(p => p[k]))]));
    }
  }
  const pct = (v: { mean: number }): string => `${(v.mean * 100).toFixed(0)} %`;
  console.log(`Meetopstelling techniekkeuze · ${runs} herhalingen per wereld · ${TECH_SCENARIO.bags} zakken × ${TECH_SCENARIO.cupsPerBag} koppen\n`);
  console.log('| Wereld | Strategie | Spijt per kop | Op de beste techniek | Proeven per zak | Overbodige proeven | Koppen tot beste | Laatste kop op beste |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const [wName, byS] of Object.entries(results)) for (const [sName, m] of Object.entries(byS)) {
    console.log(`| ${wName} | ${sName} | ${m['regret']!.mean.toFixed(2)} | ${pct(m['onBestShare']!)} | ${m['trialsPerBag']!.mean.toFixed(1)} | ${sName.startsWith('proe') ? pct(m['superfluousTrials']!) : '—'} | ${m['cupsToBest']!.mean.toFixed(1)} | ${pct(m['finalOnBest']!)} |`);
  }
  if (out) writeFileSync(out, JSON.stringify({ runs, scenario: TECH_SCENARIO, worlds, results }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
