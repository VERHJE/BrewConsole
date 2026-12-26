// Engine 3 · meetopstelling voor de beginklik bij het wisselen van techniek (review 26 dec 2026, punt 6).
//
// Wereld: elke techniek en elke zak heeft een eigen doorloop, een klik verandert die met een vast percentage en elk zetsel heeft ruis. De
// gebruiker wisselt af en toe van techniek, en elke techniek heeft een eigen laatste giet en een eigen doel. Twee regels:
//   - 'vorige klik van de zak': zoals tot 26 dec 2026, met welke techniek die kop ook gezet was;
//   - 'Engine 3 (klik per techniek)': wat grindPlan nu zelf kiest.
// Aannames, geen metingen: hoeveel technieken verschillen (sd in ln) en hoe vaak er gewisseld wordt.
//
//   node engine3/eval/switch-sim.ts [herhalingen]

import { gauss, rng } from './simulator.ts';
import { grindPlan } from '../src/grind.ts';
import { buildRecipe } from '../src/recipe.ts';
import { learnFacts } from '../src/state.ts';
import type { EngineEvent, TechniqueId } from '../src/types.ts';
import type { Clicks, EpochMs, Seconds } from '../src/units.ts';

export interface SwitchWorld { readonly name: string; readonly techSd: number; readonly beanSd: number; readonly switchShare: number; readonly perClick: number }
export const SWITCH_WORLDS: readonly SwitchWorld[] = [
  { name: 'basis', techSd: 0.3, beanSd: 0.25, switchShare: 0.25, perClick: 0.886 },
  { name: 'technieken lijken op elkaar', techSd: 0.15, beanSd: 0.25, switchShare: 0.25, perClick: 0.886 },
  { name: 'technieken verschillen veel', techSd: 0.5, beanSd: 0.25, switchShare: 0.25, perClick: 0.886 },
  { name: 'zelden wisselen', techSd: 0.3, beanSd: 0.25, switchShare: 0.1, perClick: 0.886 },
  { name: 'flauw klikeffect (−7 %)', techSd: 0.3, beanSd: 0.25, switchShare: 0.25, perClick: 0.93 },
  { name: 'steil klikeffect (−16 %)', techSd: 0.3, beanSd: 0.25, switchShare: 0.25, perClick: 0.84 }
];
export const SWITCH_STRATEGIES = ['vorige klik van de zak', 'Engine 3 (klik per techniek)'] as const;
export type SwitchStrategy = typeof SWITCH_STRATEGIES[number];

const TECHS: readonly TechniqueId[] = ['kasuya_46', 'hoffmann_ultimate', 'hedrick_one_and_done', 'wendelboe', 'april'];
const SCENARIO = { bags: 5, cupsPerBag: 10, waterG: 300, doseG: 19, noiseSd: 0.167, baseTailSec: 78, startClick: 16 } as const;

/** Afwijking van het doel (s): over alle koppen, en alleen bij de eerste kop na een wissel van techniek. */
export interface SwitchMetrics { readonly all: number; readonly atSwitch: number; readonly near: number; readonly nearAtSwitch: number }

export function simulateSwitch(strategy: SwitchStrategy, w: SwitchWorld, seed: number): SwitchMetrics {
  const r = rng(seed), sc = SCENARIO;
  const techOff = TECHS.map(() => gauss(r) * w.techSd);
  const events: EngineEvent[] = [];
  const errs: number[] = [], switchErrs: number[] = [];
  let at = 1_790_000_000_000, n = 0, t = 0;
  let prevClick: number | null = null;
  const push = (id: string, kind: string, data: unknown): void => { events.push({ id, at: at++ as EpochMs, device: 'sim', v: 1, kind, data } as EngineEvent); };
  for (let b = 0; b < sc.bags; b++) {
    const beanId = `zak${b}`, beanOff = gauss(r) * w.beanSd;
    push(beanId, 'bean.upsert', { beanId, fields: { name: beanId }, sources: {}, legacy: null });
    for (let k = 0; k < sc.cupsPerBag; k++) {
      const switched = r() < w.switchShare, pick = Math.floor(r() * (TECHS.length - 1)), noise = gauss(r) * sc.noiseSd;
      if (switched) t = (t + 1 + pick) % TECHS.length;
      const technique = TECHS[t]!;
      const src = buildRecipe({ technique, method: 'v60', doseG: sc.doseG, waterG: sc.waterG }).recipe;
      const lastPourAtSec = src.pours[src.pours.length - 1]!.atSec, targetEnd = src.expectedEndSec!;
      const old = strategy === 'vorige klik van de zak' ? { currentClick: prevClick ?? sc.startClick } : {};
      const p = grindPlan(learnFacts(events), { method: 'v60', technique, beanId, waterG: sc.waterG, doseG: sc.doseG, lastPourAtSec, targetEnd, ...old });
      const click = p.advice?.click ?? p.currentClick;
      const end = lastPourAtSec + sc.baseTailSec * Math.exp(techOff[t]! + beanOff + Math.log(w.perClick) * (click - 16) + noise);
      const err = Math.abs(end - targetEnd.mid);
      errs.push(err);
      if (switched) switchErrs.push(err);
      prevClick = click;
      const brewId = `c${n++}`;
      const { recipe } = buildRecipe({ technique, method: 'v60', doseG: sc.doseG, waterG: sc.waterG, grindClick: click as Clicks });
      at += 86_400_000;
      push(`${brewId}:p`, 'brew.plan', { brewId, beanId, goal: null, engine: { name: 'sim', version: '1' }, recipe, trialId: null, legacy: null });
      for (const type of ['start', 'bed_dry', 'complete'] as const) push(`${brewId}:${type}`, 'brew.timer', { brewId, type, tSec: (type === 'start' ? 0 : end) as Seconds, pourIndex: null });
    }
  }
  const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : 0);
  const share = (xs: readonly number[]): number => mean(xs.map(x => (x <= 20 ? 1 : 0)));
  return { all: mean(errs), atSwitch: mean(switchErrs), near: share(errs), nearAtSwitch: share(switchErrs) };
}

export function averageSwitch(strategy: SwitchStrategy, w: SwitchWorld, runs: number): SwitchMetrics {
  const xs = Array.from({ length: runs }, (_, i) => simulateSwitch(strategy, w, 7000 + i));
  const m = (f: (x: SwitchMetrics) => number): number => xs.reduce((a, x) => a + f(x), 0) / runs;
  return { all: m(x => x.all), atSwitch: m(x => x.atSwitch), near: m(x => x.near), nearAtSwitch: m(x => x.nearAtSwitch) };
}

function main(): void {
  const runs = Number(process.argv[2] ?? 60);
  console.log(`Meetopstelling beginklik bij wisselen · ${runs} herhalingen per wereld · ${SCENARIO.bags} zakken × ${SCENARIO.cupsPerBag} koppen\n`);
  console.log('| Wereld | Regel | Naast het doel, na een wissel | Binnen 20 s, na een wissel | Naast het doel, alle koppen | Binnen 20 s, alle koppen |');
  console.log('|---|---|---|---|---|---|');
  for (const w of SWITCH_WORLDS) for (const s of SWITCH_STRATEGIES) {
    const m = averageSwitch(s, w, runs);
    console.log(`| ${w.name} | ${s} | ${m.atSwitch.toFixed(0)} s | ${(m.nearAtSwitch * 100).toFixed(0)} % | ${m.all.toFixed(0)} s | ${(m.near * 100).toFixed(0)} % |`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
