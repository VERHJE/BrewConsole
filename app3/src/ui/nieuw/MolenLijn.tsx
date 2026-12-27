import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { clock } from '../../core/brew.ts';
import type { GrindChart } from '../../core/voorspelling.ts';
import { useSize } from '../use-size.ts';

const LEFT = 42, RIGHT = 10, TOP = 10, FOOT = 26;

/** Hele stappen op de tijdas: hooguit vier lijnen. */
function timeTicks(lo: number, hi: number): number[] {
  for (const step of [15, 30, 60, 120, 300]) {
    const out: number[] = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
    if (out.length <= 4) return out;
  }
  return [];
}

/** Elke kop een punt: hoe grover, hoe sneller het water erdoor is. De lijn is wat de app verwacht, het vlak waar 8 van de 10 koppen vallen. */
export function MolenLijn({ chart }: { chart: GrindChart }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [w, h] = useSize(box);
  const first = chart.points.reduce((a, p) => (p.click < a.click ? p : a)), last = chart.points.reduce((a, p) => (p.click > a.click ? p : a));
  const says = `Klik en doorlooptijd van ${chart.points.length} koppen, van klik ${first.click} (${clock(first.tailSec)}) tot klik ${last.click} (${clock(last.tailSec)}).`;
  return <div class="n-molenlijn" ref={box} role="img" aria-label={says}>{w > 0 && <Tekening chart={chart} w={w} h={h} />}</div>;
}

function Tekening({ chart: { points, curve }, w, h }: { chart: GrindChart; w: number; h: number }): JSX.Element {
  const secs = [...points.map(p => p.tailSec), ...curve.flatMap(c => [c.lo, c.hi])];
  const lo = Math.max(0, Math.min(...secs) - 8), hi = Math.max(...secs) + 8, from = curve[0]!.click, to = curve.at(-1)!.click;
  const x = (k: number): number => LEFT + ((k - from + 0.35) / (to - from + 0.7)) * (w - LEFT - RIGHT), y = (s: number): number => TOP + ((hi - s) / (hi - lo)) * (h - TOP - FOOT);
  const path = (xs: ReadonlyArray<readonly [number, number]>): string => xs.map(([k, s], i) => `${i ? 'L' : 'M'}${x(k).toFixed(1)} ${y(s).toFixed(1)}`).join('');
  const every = Math.ceil(curve.length / Math.max(3, Math.floor((w - LEFT) / 62)));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {timeTicks(lo, hi).map(t => <g key={t}><path d={`M${LEFT} ${y(t).toFixed(1)}H${w}`} stroke="var(--r)" opacity=".6" /><text y={y(t) + 5}>{clock(t)}</text></g>)}
      <path d={`${path(curve.map(c => [c.click, c.hi]))}${path([...curve].reverse().map(c => [c.click, c.lo])).replace('M', 'L')}Z`} fill="var(--l)" opacity=".13" />
      <path d={path(curve.map(c => [c.click, c.mid]))} fill="none" stroke="var(--l)" stroke-width="2.5" stroke-linejoin="round" />
      {points.map((p, i) => <circle key={i} cx={x(p.click)} cy={y(p.tailSec)} r={p.latest ? 7 : 5} fill={p.latest ? 'var(--i)' : 'var(--l)'} stroke="var(--g)" stroke-width="1.5" />)}
      {curve.filter((_, i) => i % every === (every > 1 ? 1 : 0)).map(c => <text key={c.click} x={x(c.click)} y={h - 5} text-anchor="middle">klik {c.click}</text>)}
    </svg>);
}

const SPAN = 2.4;
/** De laatste koppen naast de tijd die de app verwachtte: in de baan is op tijd, erboven later, eronder eerder. */
export function EindLijn({ spots }: { spots: readonly number[] }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [w, h] = useSize(box);
  const y = (v: number): number => h / 2 - (Math.max(-SPAN, Math.min(SPAN, v)) / SPAN) * (h / 2 - 9), x = (i: number): number => 74 + ((i + 0.5) / spots.length) * (w - 74);
  const out = spots.filter(v => Math.abs(v) > 1);
  return (
    <div class="n-eindlijn" ref={box} role="img" aria-label={`Van ${spots.length} koppen: ${spots.length - out.length} op tijd, ${out.filter(v => v > 0).length} later en ${out.filter(v => v < 0).length} eerder dan verwacht.`}>
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <rect x="66" y={y(1)} width={w - 66} height={y(-1) - y(1)} rx="12" fill="var(--l)" opacity=".15" />
          <text y={y(1.75) + 5}>later</text><text y={h / 2 + 5}>verwacht</text><text y={y(-1.75) + 5}>eerder</text>
          {spots.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="5" fill={Math.abs(v) > 1 ? 'none' : 'var(--l)'} stroke="var(--l)" stroke-width="2" />)}
        </svg>)}
    </div>);
}
