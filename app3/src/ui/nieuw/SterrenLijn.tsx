import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { formatLiking } from '../../core/tasting.ts';
import type { TrendPoint } from '../../core/trends.ts';
import { clickLabels, starScale } from '../../core/verloop.ts';
import { useSize } from '../use-size.ts';

const SIDE = 18, TOP = 18, FOOT = 42;

/** Sterren per kop, van de eerste tot de laatste. Een open rondje is een kop die je niet proefde; eronder de klik waar hij verandert. */
export function SterrenLijn({ points }: { points: readonly TrendPoint[] }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [w, h] = useSize(box);
  const says = `Sterren per kop: ${points.map(p => `kop ${p.n} ${p.liking === null ? 'niet geproefd' : formatLiking(p.liking)}`).join(', ')}`;
  return <div class="n-sterlijn" ref={box} role="img" aria-label={says}>{w > 0 && <Tekening points={points} w={w} h={h} />}</div>;
}

function Tekening({ points, w, h }: { points: readonly TrendPoint[]; w: number; h: number }): JSX.Element {
  const { lo, ticks } = starScale(points), n = points.length;
  const x = (i: number): number => (n === 1 ? w / 2 : SIDE + (i / (n - 1)) * (w - 2 * SIDE));
  const y = (s: number): number => TOP + ((5 - s) / (5 - lo)) * (h - TOP - FOOT);
  const r = Math.min(6.5, n > 1 ? ((w - 2 * SIDE) / (n - 1)) * 0.36 : 6.5);
  const given = points.flatMap((p, i) => (p.liking === null ? [] : [[x(i), y(p.liking)] as const]));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {ticks.map(s => <g key={s}><path d={`M0 ${y(s)}H${w}`} stroke="var(--r)" opacity=".6" /><text y={y(s) - 5}>{s}</text></g>)}
      <path d={given.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('')} fill="none" stroke="var(--l)" stroke-width="2.5" stroke-linejoin="round" />
      {points.map((p, i) => (p.liking === null
        ? <circle key={p.brewId} cx={x(i)} cy={h - 25} r={Math.min(4.5, r)} fill="none" stroke="var(--i2)" stroke-width="1.8" />
        : <circle key={p.brewId} cx={x(i)} cy={y(p.liking)} r={r} fill="var(--l)" />))}
      {clickLabels(points, x, w).map(l => <text key={l.i} x={l.left} y={h - 3}>{l.text}</text>)}
    </svg>
  );
}
