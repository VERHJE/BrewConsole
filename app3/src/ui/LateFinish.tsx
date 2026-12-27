import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { CupFacts } from '../../../engine3/src/index.ts';
import { clock, parseClock } from '../core/brew.ts';
import { href } from '../core/router.ts';
import { completeLate, finishTooLate } from '../core/timer.ts';
import { useApp } from './store-context.tsx';

/**
 * Een zetsel dat niet afgerond is toch afronden en proeven (review 17 nov 2026, W2). Vraagt hoe lang het duurde: die tijd staat
 * daarna bij "klaar na", als schatting. De maling leert er niet van, zie completeLate in core/timer.ts. Ook voor een gestopte kop
 * (review 6 dec 2026, stap 3); daar kan ook "Weet ik niet": dan blijft de eindtijd onbekend.
 */
export function LateFinish({ cup }: { cup: CupFacts }): JSX.Element {
  const { store, env } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const band = cup.planned.expectedEndSec;
  const hint = band ? `verwacht ${clock(band.lo)}–${clock(band.hi)}` : 'bijvoorbeeld 3:30';
  const finish = async (e: Event): Promise<void> => {
    e.preventDefault();
    const sec = parseClock(text);
    if (sec === null || sec < 30 || sec > 900) { setErr('Vul een tijd in tussen 0:30 en 15:00, bijvoorbeeld 3:30.'); return; }
    await store.append(completeLate(env, cup.brewId, sec));
    location.hash = href('proeven', cup.brewId);
  };
  const stoppedAt = cup.status === 'abandoned' ? cup.endSec : null;
  const unknown = async (): Promise<void> => {
    await store.append(finishTooLate(env, cup.brewId, stoppedAt ?? 0, null));
    location.hash = href('proeven', cup.brewId);
  };
  return (
    <form class="latefinish" onSubmit={finish}>
      <label class="field"><span>Klaar na (minuten:seconden)</span>
        <input name="endclock" inputMode="numeric" placeholder="m:ss" value={text} aria-invalid={err ? 'true' : undefined} aria-describedby="latefinish-hint"
          onInput={ev => { setText((ev.currentTarget as HTMLInputElement).value); setErr(''); }} /></label>
      {err ? <p class="err" id="latefinish-hint" role="alert">{err}</p> : <p class="meta" id="latefinish-hint">Een schatting mag ({hint}). De app leert de maling hier niet van.</p>}
      <div class="choices">
        <button class="btn primary" type="submit">Toch afronden en proeven</button>
        {stoppedAt !== null && <button class="btn" type="button" onClick={() => void unknown()}>Tijd weet ik niet, toch proeven</button>}
      </div>
    </form>
  );
}
