import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

/**
 * Een getal dat je ook met een komma kunt typen. Onthoudt de letters zoals getypt: ging na elke toets het getal zelf terug het veld in,
 * dan verdween de komma van "18," en werd 18,5 het getal 185 (26 dec 2026).
 */
export function Getal({ name, label, value, placeholder, onChange }: { name: string; label: string; value: number | undefined; placeholder: string; onChange: (v: number | undefined) => void }): JSX.Element {
  const [text, setText] = useState(value === undefined || Number.isNaN(value) ? '' : String(value).replace('.', ','));
  return (
    <label class="field"><span>{label}</span>
      <input name={name} inputMode="decimal" autocomplete="off" placeholder={placeholder} value={text}
        onInput={e => { const raw = (e.currentTarget as HTMLInputElement).value; setText(raw); const n = raw.replace(',', '.').trim(); onChange(n === '' ? undefined : Number(n)); }} /></label>
  );
}
