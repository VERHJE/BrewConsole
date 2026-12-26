import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import { formatLiking } from '../../core/tasting.ts';

const STAR = 'M16 3l3.9 8.2 9 1.2-6.6 6.2 1.7 8.9L16 23.1 8 27.5l1.7-8.9L3.1 12.4l9-1.2z';
const filled = (v: number): number => Math.floor(v) * 34.5 + (v % 1) * 32;

/** Vijf sterren in stappen van een kwart. Een echte schuifregelaar, dus ook met toetsenbord en schermlezer te bedienen; 0 = nog niets. */
export function Sterren({ value, label, onInput }: { value: number; label: string; onInput: (v: number) => void }): JSX.Element {
  const id = `ster${useId().replace(/[^\w-]/g, '')}`;
  const row = [0, 1, 2, 3, 4].map(i => <path key={i} transform={`translate(${i * 34.5})`} d={STAR} />);
  return (
    <span class="n-sterren">
      <svg viewBox="0 0 170 32" aria-hidden="true">
        <defs><clipPath id={id}><rect width={filled(value)} height="32" /></clipPath></defs>
        <g fill="none" stroke="var(--i2)" stroke-width="1.5" stroke-linejoin="round">{row}</g>
        <g clip-path={`url(#${id})`} fill="var(--l)" stroke="var(--l)" stroke-width="2" stroke-linejoin="round">{row}</g>
      </svg>
      <input type="range" min="0" max="5" step="0.25" value={value} aria-label={label} aria-valuetext={value ? `${formatLiking(value)} van 5 sterren` : 'nog geen sterren'}
        onInput={e => onInput(Number((e.currentTarget as HTMLInputElement).value))} />
    </span>
  );
}
