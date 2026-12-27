import type { JSX } from 'preact';
import { factsOf, type EngineState, type Recipe } from '../../../../engine3/src/index.ts';
import { linePoints, pictureEnd, pourSpans } from '../../core/gietlijn.ts';
import { isToTaste, type CupRow } from '../../core/insights.ts';
import { statusText } from '../../core/logboek.ts';
import { href } from '../../core/router.ts';
import { formatLiking } from '../../core/tasting.ts';
import { endClock } from '../../core/voorspelling.ts';

const W = 76, H = 28;

/** De gietlijn van een kop in het klein: zo herken je het recept. Alleen voor het oog; het recept staat bij de kop zelf. */
export function MiniLijn({ recipe }: { recipe: Recipe }): JSX.Element {
  const spans = pourSpans(recipe), end = pictureEnd(recipe, spans), total = spans.at(-1)?.toG ?? 1;
  const d = linePoints(spans, end).map(([t, g], i) => `${i ? 'L' : 'M'}${((t / end) * W).toFixed(1)} ${(H - 2 - (g / total) * (H - 6)).toFixed(1)}`).join('');
  return (
    <svg class="n-mini" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={`${d}L${W} ${H}L0 ${H}Z`} fill="rgb(255 255 255 / .07)" /><path d={d} fill="none" stroke="var(--l)" stroke-width="2.2" stroke-linejoin="round" />
    </svg>);
}

/** "za 4 okt" */
export const dateText = (at: number): string => new Date(at).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
export const timeText = (at: number): string => new Date(at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

/** "klik 8, klaar in 3:34" */
export function howText(r: CupRow): string {
  const end = r.status === 'complete' ? endClock(r) : null;
  return [r.click !== null ? `klik ${r.click}` : null, end && `klaar in ${end}`].filter(Boolean).join(', ');
}

/** Eén kop als rij: links wat je ervan vond, in het midden welke kop het was, rechts hoe je goot. `lines`: de regels onder de titel; `taste` past op één regel. */
export function KopRij({ r, state, now, title, lines, taste = null, to = href('logboek', r.id) }: { r: CupRow; state: EngineState; now: number; title: JSX.Element | string; lines: readonly (string | null)[]; taste?: string | null; to?: string }): JSX.Element {
  const recipe = factsOf(state).cups.get(r.id)?.planned;
  return (
    <li><a href={to}>
      {r.liking !== null
        ? <span class="n-getal">{formatLiking(r.liking)}<span class="sr-only"> van 5 sterren. </span></span>
        : <span class={isToTaste(r, now) ? 'n-nog open' : 'n-nog'}>{r.status !== 'complete' ? statusText(r.status, r.at, now).toLowerCase() : isToTaste(r, now) ? 'nog te proeven' : r.tasted ? 'zonder sterren' : 'niet geproefd'}<span class="sr-only">. </span></span>}
      <span class="n-koptekst"><b>{title}</b>{lines.map((l, i) => l && <small key={i}>{l}</small>)}{taste && <small class="n-kort">{taste.replaceAll(' · ', ', ')}</small>}</span>
      {recipe && <MiniLijn recipe={recipe} />}
    </a></li>
  );
}
