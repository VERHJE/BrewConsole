import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Recipe } from '../../../../engine3/src/index.ts';
import { clock } from '../../core/brew.ts';
import { expectedEnd, linePoints, pictureEnd, type Span } from '../../core/gietlijn.ts';

/** Ruimte onder de lijn voor de tijden. */
const AXIS = 26;

/**
 * De gietlijn: gram op de weegschaal tegen de tijd. Dikke stukken zijn gieten, dunne wachten; een giet waarvan de bron geen duur
 * noemt is een rechte trede. `now` (timer): een stip op de lijn, met de tijd en het gewicht dat er nu op hoort te staan.
 */
export function Gietlijn({ recipe, spans, now = null }: { recipe: Recipe; spans: readonly Span[]; now?: { sec: number; grams: number } | null }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [[w, h], setSize] = useState<readonly [number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = box.current!;
    const read = (): void => setSize(old => (old[0] === el.clientWidth && old[1] === el.clientHeight ? old : [el.clientWidth, el.clientHeight]));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div class={now === null ? 'n-lijn teken' : 'n-lijn'} ref={box}>{w > 0 && h > AXIS + 20 && spans.length > 0 && <Drawing recipe={recipe} spans={spans} now={now} w={w} H={h} />}</div>;
}

function Drawing({ recipe, spans, now, w, H }: { recipe: Recipe; spans: readonly Span[]; now: { sec: number; grams: number } | null; w: number; H: number }): JSX.Element {
  const live = now !== null, h = H - AXIS, side = w >= 900 ? 46 : 22, head = live ? 36 : 26;
  const end = pictureEnd(recipe, spans), total = spans.at(-1)!.toG, known = expectedEnd(recipe, spans);
  const X = (t: number): number => side + (t / end) * (w - 2 * side), Y = (g: number): number => h - (g / total) * (h - head);
  const points = linePoints(spans, end), top = Y(total);
  const path = points.map(([t, g], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(g).toFixed(1)}`).join('');

  // De stip en het gewicht van dit moment. Tijdens een giet staat het label links van de stip als dat past, anders erboven.
  const t = live ? Math.min(now.sec, end) : 0, x = X(t), grams = live ? now.grams : 0, y = Y(grams), tag = `${grams} g`, tw = tag.length * 9.6 + 18;
  const pouring = spans.some(s => t > s.startSec && t < s.startSec + (s.sec ?? 0)), beside = pouring && x > tw + 30;
  const tx = beside ? x - tw - 15 : Math.max(6, Math.min(w - tw - 6, x - tw / 2)), ty = y - (beside ? 26 : 46);

  // Gewichten bij elke giet; wat over een ander label heen zou vallen, blijft weg.
  const weights: JSX.Element[] = [];
  let prev: readonly [number, number] = [-99, 0];
  spans.forEach((s, i) => {
    const next = spans[i + 1], ends = s.startSec + (s.sec ?? 0), gx = X(ends), gy = Y(s.toG) - 11;
    const left = (!!next && next.startSec - ends < 25) || gx > w - 76;
    if (live && Math.abs((left ? gx - 26 : gx + 22) - (tx + tw / 2)) < tw / 2 + 30 && Math.abs(gy - (ty + 18)) < 32) return;
    const from = left ? gx - 51 : gx - 4, ly = gy + (left && next ? 4 : 0);
    if (from < prev[0] && Math.abs(ly - prev[1]) < 17) return;
    prev = [from + 44, ly];
    weights.push(<text key={i} class="g" x={gx - (left ? 9 : 4)} y={ly} text-anchor={left ? 'end' : 'start'}>{s.toG} g</text>);
  });
  const times: JSX.Element[] = [];
  const endLabel = known === null ? null : X(spans.at(-1)!.startSec) > w - side - 94 ? clock(known) : `klaar ${clock(known)}`;
  const endFrom = endLabel === null ? w : X(known!) - endLabel.length * 8 - 6;
  let lastX = -99;
  spans.forEach((s, i) => {
    const sx = X(s.startSec);
    if (sx - lastX < 40 || (i > 0 && sx + 14 > endFrom)) return;
    lastX = sx;
    if (live && i === 0 && x - sx < 14) return;
    times.push(<text key={i} x={sx} y={h + 19} text-anchor={i ? 'middle' : 'start'}>{clock(s.startSec)}</text>);
  });

  const says = `Gietlijn: ${spans.map(s => `om ${clock(s.startSec)} tot ${s.toG} gram`).join(', ')}${known === null ? '' : `, klaar rond ${clock(known)}`}`;
  return (
    <svg viewBox={`0 0 ${w} ${H}`} role="img" aria-label={says}>
      <defs>
        <linearGradient id="gl-vlak" x1="0" x2="0" y1={top} y2={h} gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity=".17" /><stop offset="1" stop-color="#fff" stop-opacity=".055" /></linearGradient>
        <linearGradient id="gl-vol" x1="0" x2="0" y1={top} y2={h} gradientUnits="userSpaceOnUse"><stop stop-color="var(--hi)" stop-opacity=".9" /><stop offset=".12" stop-color="var(--l)" stop-opacity=".72" /><stop offset="1" stop-color="var(--lo)" stop-opacity=".42" /></linearGradient>
        <linearGradient id="gl-metaal" x1={side} x2={w - side} y1={h} y2={top} gradientUnits="userSpaceOnUse"><stop stop-color="var(--lo)" /><stop offset=".32" stop-color="var(--l)" /><stop offset=".6" stop-color="var(--hi)" /><stop offset="1" stop-color="var(--l)" /></linearGradient>
        <clipPath id="gl-tot"><rect width={x} height={H} /></clipPath>
      </defs>
      <path d={`${path}L${w} ${top}L${w} ${H + 1}L0 ${H + 1}L0 ${h}L${side} ${h}Z`} fill="url(#gl-vlak)" />
      {live && <path d={`${path}L${X(end)} ${h}L${side} ${h}Z`} fill="url(#gl-vol)" clip-path="url(#gl-tot)" />}
      <path d={`${path}L${w} ${top}`} fill="none" stroke="url(#gl-metaal)" stroke-width="1.5" stroke-linejoin="round" />
      <g stroke="url(#gl-metaal)" stroke-width="4.5" stroke-linecap="round" fill="none">
        {spans.map((s, i) => <path key={i} class="s" pathLength={1} d={`M${X(s.startSec).toFixed(1)} ${Y(s.fromG).toFixed(1)}L${X(s.startSec + (s.sec ?? 0)).toFixed(1)} ${Y(s.toG).toFixed(1)}`} />)}
      </g>
      {weights}
      {times}
      {endLabel !== null && <text x={X(known!)} y={h + 19} text-anchor="end">{endLabel}</text>}
      {live && (
        <g>
          <path d={`M${x} ${y}V${h}`} stroke="var(--i)" stroke-width="1.5" opacity=".55" />
          <circle cx={x} cy={y} r="9" fill="var(--i)" stroke="var(--g)" stroke-width="3" />
          <rect x={tx} y={ty} width={tw} height="29" rx="14.5" fill="var(--a)" />
          <text class="tag" x={tx + tw / 2} y={ty + 20.5} text-anchor="middle">{tag}</text>
        </g>)}
    </svg>
  );
}
