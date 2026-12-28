// Engine 3 · meetopstelling voor de doeltijd uit je sterren (27 dec 2026).
//
// Wereld: iemand vindt een recept het lekkerst als het na de laatste giet u langer of korter doorloopt dan de maker zegt (ln). Sterren
// zakken met de afstand daartoe, met een verschil per zak en ruis per kop. De molen stuurt naar het doel met hele klikken en kent de zak na
// de eerste kop. Niet elke kop krijgt sterren. Gemeten: hoeveel sterren kost de afstand tot de eigen beste tijd gemiddeld?
//   - 'maker': altijd naar de tijd van de maker, zoals tot 27 dec 2026;
//   - 'sterren': met tasteTimeShift.
// Aannames, geen metingen: hoe steil de sterren zakken, hoe ver iemands smaak van de maker ligt en hoe vaak er sterren komen.
//
//   node engine3/eval/time-sim.ts [herhalingen]

import { gauss, rng } from './simulator.ts';
import { TIME_TASTE, tasteTimeShift, type TimeTasteObs } from '../src/taste-time.ts';
import { GRIND_PRIORS } from '../src/data/grinder.ts';

export interface TimeWorld { readonly name: string; readonly u: (r: () => number) => number; readonly curve: number; readonly noise: number }
export const TIME_WORLDS: readonly TimeWorld[] = [
  { name: 'de maker heeft gelijk', u: () => 0, curve: 3, noise: 0.35 },
  { name: 'de maker heeft gelijk, sterren wisselvallig', u: () => 0, curve: 3, noise: 0.55 },
  { name: 'liever 16 % langer', u: () => 0.15, curve: 3, noise: 0.35 },
  { name: 'liever 35 % langer', u: () => 0.3, curve: 3, noise: 0.35 },
  { name: 'liever 26 % korter, tijd telt weinig', u: () => -0.3, curve: 1, noise: 0.35 },
  { name: 'ieder zijn smaak (±20 %)', u: r => gauss(r) * 0.2, curve: 3, noise: 0.35 },
  { name: 'tijd maakt niets uit', u: () => 0, curve: 0, noise: 0.35 }
];
const S = { cups: 60, perBag: 10, starred: 0.45, beanSd: 0.2, likeBeanSd: 0.25, level: 3.85 } as const;

/** Gemiddeld verlies in sterren per kop door de afstand tot de eigen beste tijd. */
export function simulateTime(learn: boolean, w: TimeWorld, seed: number): number {
  const r = rng(seed), u = w.u(r), obs: TimeTasteObs[] = [];
  let click = 0, bean = 0, like = 0, loss = 0;
  for (let i = 0; i < S.cups; i++) {
    if (i % S.perBag === 0) { bean = gauss(r) * S.beanSd; like = gauss(r) * S.likeBeanSd; }
    const aim = learn ? tasteTimeShift(obs) : 0;
    const known = i % S.perBag === 0 ? 0 : bean; // de eerste kop van een zak: de molen kent hem nog niet
    click = Math.round((known - aim) / -GRIND_PRIORS.perClickLn);
    const d = bean + click * GRIND_PRIORS.perClickLn + gauss(r) * GRIND_PRIORS.noiseSd, noise = gauss(r) * w.noise, cost = w.curve * (d - u) ** 2;
    loss += cost;
    if (r() < S.starred) obs.push({ d, beanId: `z${Math.floor(i / S.perBag)}`, liking: Math.min(5, Math.max(1, Math.round((S.level + like - cost + noise) * 4) / 4)) });
  }
  return loss / S.cups;
}
export const averageTime = (learn: boolean, w: TimeWorld, runs: number): number => Array.from({ length: runs }, (_, i) => simulateTime(learn, w, 9000 + i)).reduce((a, x) => a + x, 0) / runs;

function main(): void {
  const runs = Number(process.argv[2] ?? 150);
  console.log(`Meetopstelling doeltijd uit sterren · ${runs} herhalingen · ${S.cups} koppen, ${S.starred * 100} % met sterren · grens ±${TIME_TASTE.MAX_LN} (ln)\n`);
  console.log('| Wereld | Verlies met de tijd van de maker | Verlies met de tijd uit je sterren |\n|---|---|---|');
  for (const w of TIME_WORLDS) console.log(`| ${w.name} | ${averageTime(false, w, runs).toFixed(3)} | ${averageTime(true, w, runs).toFixed(3)} |`);
}
if (process.argv[1]?.endsWith('time-sim.ts')) main();
