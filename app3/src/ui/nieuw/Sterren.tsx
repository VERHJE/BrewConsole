import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { formatLiking } from '../../core/tasting.ts';

const STAR = 'M16 3l3.9 8.2 9 1.2-6.6 6.2 1.7 8.9L16 23.1 8 27.5l1.7-8.9L3.1 12.4l9-1.2z';
const STEP = 34.5, SIZE = 32, FULL = 170; // breedte van een ster met tussenruimte, van de ster zelf en van de hele rij
const filled = (v: number): number => Math.floor(v) * STEP + (v % 1) * SIZE;
/** Zoveel beeldpunten opzij is schuiven, minder is een tik. */
const DRAG_PX = 6;
/** Minder dan één ster bestaat niet (LIKING_MIN), wel "nog niets". */
const clean = (v: number): number => (v > 0 && v < 1 ? 1 : v);

/** Vijf sterren om naar te kijken, bij een kop die al geproefd is. */
export function SterrenBeeld({ value }: { value: number }): JSX.Element {
  return <svg class="n-sterbeeld" viewBox={`0 0 ${FULL} ${SIZE}`} role="img" aria-label={`${formatLiking(value)} van 5 sterren`}><Rij value={value} /></svg>;
}

/** De rij zelf: lijnen, en eroverheen gevuld tot `value`. */
function Rij({ value }: { value: number }): JSX.Element {
  const id = `ster${useId().replace(/[^\w-]/g, '')}`;
  const row = [0, 1, 2, 3, 4].map(i => <path key={i} transform={`translate(${i * STEP})`} d={STAR} />);
  return (
    <>
      <defs><clipPath id={id}><rect width={filled(value)} height={SIZE} /></clipPath></defs>
      <g fill="none" stroke="var(--i2)" stroke-width="1.5" stroke-linejoin="round">{row}</g>
      <g clip-path={`url(#${id})`} fill="var(--l)" stroke="var(--l)" stroke-width="2" stroke-linejoin="round">{row}</g>
    </>
  );
}

/**
 * Vijf sterren. Tikken geeft hele sterren (nog eens op dezelfde: weg), schuiven gaat per kwart. Eronder ligt een echte schuifregelaar
 * voor toetsenbord en schermlezer. De vinger gaat er niet doorheen maar wordt hier zelf afgelezen: op een iPhone verspringt zo'n
 * regelaar niet als je hem aantikt, je moet daar het (onzichtbare) knopje slepen. En wie langs de sterren omlaag veegt, verandert niets.
 */
export function Sterren({ value, label, onInput, cls }: { value: number; label: string; onInput: (v: number) => void; cls?: string }): JSX.Element {
  const from = useRef<{ x: number; drag: boolean; was: number } | null>(null);
  /** Waar de vinger staat, in sterren: 3,4 = in de vierde ster, op 40 %. */
  const at = (e: PointerEvent): number => {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * FULL;
    if (x <= 0) return 0;
    const i = Math.min(4, Math.floor(x / STEP));
    return i + Math.min(1, (x - i * STEP) / SIZE);
  };
  return (
    <span class={cls ? `n-sterren ${cls}` : 'n-sterren'}
      onPointerDown={e => { if (e.button !== 0) return; from.current = { x: e.clientX, drag: false, was: value }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => {
        const f = from.current;
        if (!f) return;
        if (Math.abs(e.clientX - f.x) > DRAG_PX) f.drag = true;
        if (f.drag) onInput(clean(Math.ceil(at(e) * 4) / 4));
      }}
      onPointerUp={e => {
        const f = from.current;
        from.current = null;
        if (f && !f.drag) { const v = Math.max(1, Math.ceil(at(e))); onInput(v === value ? 0 : v); }
      }}
      onPointerCancel={() => { const f = from.current; from.current = null; if (f?.drag) onInput(f.was); }}>
      <svg viewBox={`0 0 ${FULL} ${SIZE}`} aria-hidden="true"><Rij value={value} /></svg>
      <input type="range" min="0" max="5" step="0.25" value={value} aria-label={label} aria-valuetext={value ? `${formatLiking(value)} van 5 sterren` : 'nog geen sterren'}
        onInput={e => onInput(clean(Number((e.currentTarget as HTMLInputElement).value)))} />
    </span>
  );
}
