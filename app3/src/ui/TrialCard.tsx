import type { JSX } from 'preact';
import type { TrialSeries } from '../../../engine3/src/index.ts';
import { mixLabel } from '../../../engine3/src/index.ts';

/**
 * Proef om en om (review 6 dec 2026, stap 1 en 2), direct onder het recept. Een voorstel begin je met een eigen knop (kop 1 is het
 * gewone recept); een lopende proef zegt welke kant deze kop is. "Deze keer zonder proef" geeft het gewone recept.
 */
export function TrialCard({ series: s, onSeries, onSkip }: { series: TrialSeries; onSeries: () => void; onSkip: () => void }): JSX.Element {
  const pattern = `Kop 1 en 3: ${s.controlLabel}. Kop 2 en 4: ${s.variantLabel}.`;
  if (s.status === 'running') {
    return (
      <div class="trialcard running" role="status">
        <p>Deze kop: <b>{s.armLabel}</b>.{s.water && s.lever === 'water' ? ` Water: ${mixLabel(s.water)}.` : ''}</p>
        <p class="meta">{pattern} {s.lever === 'technique' ? 'Dosis en water door het bed blijven gelijk; elke techniek heeft een eigen klik.' : 'Dosis, water door het bed en maling blijven gelijk.'} Vul bij het proeven je sterren in en hoe hij was ten opzichte van de vorige kop: daar komt de uitslag uit.</p>
        <div class="actions"><button class="btn" type="button" onClick={onSkip}>Deze keer zonder proef</button></div>
        <p class="meta">Zet je een kop zonder proef, dan stopt de proef.</p>
      </div>);
  }
  return (
    <div class="trialcard">
      <p>{s.why}</p>
      <p class="meta">{pattern} Om de beurt, op momenten die jou uitkomen. Je proeft zoals altijd; de uitslag komt uit "vergeleken met de vorige kop" en je sterren.</p>
      <div class="actions"><button class="btn primary" type="button" onClick={onSeries}>Begin de proef: kop 1, {s.controlLabel}</button></div>
    </div>);
}
