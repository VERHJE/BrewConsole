import type { JSX } from 'preact';
import type { WheelCategory } from '../../../../engine3/src/index.ts';
import { CATEGORIES } from '../../core/tasting.ts';

/** Wat er in het blad past; de volledige naam staat eronder en gaat naar de schermlezer. */
export const KORT: Partial<Record<WheelCategory, readonly string[]>> = { zuur_gefermenteerd: ['Zuur'], groen_plantaardig: ['Groen'], notig_cacao: ['Noten,', 'cacao'] };
const M = 180, IN = 44, OUT = 164, ON = 176, TEXT = 122;
const HALF = Math.PI / CATEGORIES.length;
export const punt = (r: number, a: number): string => `${(M + r * Math.cos(a)).toFixed(1)} ${(M + r * Math.sin(a)).toFixed(1)}`;

/** "Zuur / Gefermenteerd" → "zuur of gefermenteerd". */
export const smaakNaam = (key: WheelCategory): string => (CATEGORIES.find(c => c.key === key)?.name ?? key).toLowerCase().replace(' / ', ' of ');

/** De negen smaakgroepen als bladen van een wiel; een aangetikt blad kleurt en steekt iets uit. */
export function Smaakwiel({ on, onToggle }: { on: readonly WheelCategory[]; onToggle: (k: WheelCategory) => void }): JSX.Element {
  return (
    <svg class="n-wiel" viewBox="0 0 360 360" role="group" aria-label="Smaakgroepen">
      {CATEGORIES.map(({ key, name }, i) => {
        const a = i * 2 * HALF - Math.PI / 2, checked = on.includes(key), R = checked ? ON : OUT, lines = KORT[key] ?? [name];
        const x = M + TEXT * Math.cos(a), y = M + TEXT * Math.sin(a) + 5 - (lines.length - 1) * 7.5;
        return (
          <g key={key} role="checkbox" tabindex={0} aria-label={smaakNaam(key)} aria-checked={checked} onClick={() => onToggle(key)}
            onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(key); } }}>
            <path d={`M${punt(IN, a - HALF)}L${punt(R, a - HALF)}A${R} ${R} 0 0 1 ${punt(R, a + HALF)}L${punt(IN, a + HALF)}A${IN} ${IN} 0 0 0 ${punt(IN, a - HALF)}Z`} />
            <text x={x} y={y}>{lines.map((l, k) => <tspan key={l} x={x} dy={k ? 15 : 0}>{l}</tspan>)}</text>
          </g>);
      })}
    </svg>
  );
}
