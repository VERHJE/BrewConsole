import type { JSX } from 'preact';
import type { CategorySensitivity } from '../../../../engine3/src/index.ts';
import { CATEGORIES } from '../../core/tasting.ts';
import { KORT, punt } from './Smaakwiel.tsx';

const IN = 34, OUT = 118, HALF = Math.PI / CATEGORIES.length;
const blad = (r0: number, r1: number, a: number): string => `M${punt(r0, a - HALF)}L${punt(r1, a - HALF)}A${r1} ${r1} 0 0 1 ${punt(r1, a + HALF)}L${punt(r0, a + HALF)}A${r0} ${r0} 0 0 0 ${punt(r0, a - HALF)}Z`;

/** Het smaakwiel als meter: hoe voller een blad, hoe vaker je die smaak aantikte als hij op de zak stond. Zachte naam: stond nog op geen zak. */
export function Smaakmaat({ rows }: { rows: readonly CategorySensitivity[] }): JSX.Element {
  const said = CATEGORIES.map(c => ({ ...c, s: rows.find(r => r.category === c.key)! }));
  const known = said.filter(c => c.s.nExpected > 0);
  return (
    <svg class="n-wiel maat" viewBox="0 26 360 308" role="img" aria-label={known.length ? `Herkend als het op de zak stond: ${known.map(c => `${c.name.toLowerCase()} ${c.s.hits} van ${c.s.nExpected}`).join(', ')}.` : 'Nog geen smaken om te vergelijken.'}>
      {said.map(({ key, name, s }, i) => {
        const a = i * 2 * HALF - Math.PI / 2, share = s.nExpected ? s.hits / s.nExpected : 0, cos = Math.cos(a), lines = KORT[key] ?? [name];
        const [tx, ty] = punt(OUT + 12, a).split(' ').map(Number) as [number, number], mid = Math.abs(cos) < 0.25;
        return (
          <g key={key} class={s.nExpected ? 'bekend' : undefined}>
            <path d={blad(IN, OUT, a)} />
            {share > 0 && <path class="vol" d={blad(IN, IN + share * (OUT - IN), a)} />}
            <text x={tx} y={ty + 5 + (mid ? 4 * Math.sin(a) : 0) - (lines.length - 1) * 7.5} style={{ textAnchor: mid ? 'middle' : cos > 0 ? 'start' : 'end' }}>{lines.map((l, k) => <tspan key={l} x={tx} dy={k ? 15 : 0}>{l}</tspan>)}</text>
          </g>);
      })}
    </svg>);
}
