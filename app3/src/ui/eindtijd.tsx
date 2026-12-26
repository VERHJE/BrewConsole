// Te laat getikt (review 6 dec 2026, stap 3): de vraag na een late tik ("Was hij nu pas klaar?") en het invulveld voor een
// geschatte eindtijd. Alleen een eindtijd die klopt, leert de molen iets; proeven kan altijd.

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { CupFacts } from '../../../engine3/src/index.ts';
import { clock } from '../core/brew.ts';
import { checkEstimate, confirmEnd, estimateEnd, unknownEnd } from '../core/timer.ts';
import { useApp } from './store-context.tsx';

/** "Ongeveer klaar na m:ss", met Opslaan en eventueel "Weet ik niet". */
export function EndEstimate({ id, tappedSec, band, saveLabel, onSave, onUnknown }: {
  id: string;
  /** De getikte tijd: een schatting ligt ervoor. */
  tappedSec: number;
  band: { lo: number; hi: number } | null | undefined;
  saveLabel: string;
  onSave: (sec: number) => void;
  onUnknown?: () => void;
}): JSX.Element {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const hint = band && band.hi > band.lo ? `Verwacht was ${clock(band.lo)}–${clock(band.hi)}. Een schatting is goed.` : 'Een schatting is goed.';
  const submit = (e: Event): void => {
    e.preventDefault();
    const r = checkEstimate(text, tappedSec);
    if ('error' in r) { setErr(r.error); return; }
    onSave(r.sec);
  };
  return (
    <form class="endestimate" onSubmit={submit}>
      <label class="field"><span>Ongeveer klaar na (minuten:seconden)</span>
        <input name="endestimate" inputMode="numeric" placeholder="m:ss" value={text} aria-invalid={err ? 'true' : undefined} aria-describedby={`${id}-hint`}
          onInput={ev => { setText((ev.currentTarget as HTMLInputElement).value); setErr(''); }} /></label>
      {err ? <p class="err" id={`${id}-hint`} role="alert">{err}</p> : <p class="meta" id={`${id}-hint`}>{hint}</p>}
      <div class="choices">
        <button class="btn primary" type="submit">{saveLabel}</button>
        {onUnknown && <button class="btn" type="button" onClick={onUnknown}>Weet ik niet</button>}
      </div>
    </form>
  );
}

/** Na een tik ruim na de verwachte eindtijd: klopte die tijd? `bare`: zonder kop, voor in een blad dat zelf al een titel heeft. */
export function LateTapCard({ cup, bare = false }: { cup: CupFacts; bare?: boolean }): JSX.Element | null {
  const { store, env } = useApp();
  const [earlier, setEarlier] = useState(false);
  const b = cup.planned.expectedEndSec;
  const t = cup.endSec;
  if (!b || t === null) return null;
  const send = (evs: ReturnType<typeof confirmEnd>): void => { void store.append(evs); };
  return (
    <section class="card latetap" aria-labelledby={bare ? 'blad-h' : 'latetap-h'}>
      {!bare && <h2 id="latetap-h" class="sect-h">Later klaar dan verwacht</h2>}
      <p>Verwacht tussen {clock(b.lo)} en {clock(b.hi)}, getikt op {clock(t)}. Was hij echt pas toen klaar, of tikte je later?</p>
      {earlier
        ? <EndEstimate id="latetap" tappedSec={t} band={b} saveLabel="Opslaan" onSave={sec => send(estimateEnd(env, cup.brewId, sec))} onUnknown={() => send(unknownEnd(env, cup.brewId, t))} />
        : (
          <div class="choices">
            <button class="btn" type="button" onClick={() => send(confirmEnd(env, cup.brewId, t))}>Ja, toen pas klaar</button>
            <button class="btn" type="button" onClick={() => setEarlier(true)}>Eerder, ik tikte te laat</button>
            <button class="btn" type="button" onClick={() => send(unknownEnd(env, cup.brewId, t))}>Weet ik niet</button>
          </div>)}
      <p class="meta">Alleen een eindtijd die klopt, leert de molen iets. Proeven kan altijd.</p>
    </section>
  );
}
