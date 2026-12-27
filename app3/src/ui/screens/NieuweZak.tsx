// Dezelfde koffie opnieuw gekocht: branddatum en grammen van de nieuwe zak, en de lijst met zakken die je ervan had.
// Het rekenwerk staat in core/nieuwezak.ts.

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { href } from '../../core/router.ts';
import { bagViews, refillEvents, refillStart, undoRefill, type RefillInput } from '../../core/nieuwezak.ts';
import { useApp, useSnapshot } from '../store-context.tsx';

const dayText = (ms: number): string => new Date(ms).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
const cupText = (ms: number): string => new Date(ms).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Een kalenderdag ('jjjj-mm-dd') als tekst, in lokale tijd zodat de dag niet verschuift. */
const isoText = (d: string): string => dayText(Date.parse(d + 'T12:00:00'));

/** Wat je bij Zak toevoegen al invulde, voor als het een bekende koffie blijkt. */
let typed: { beanId: string; roastDate: string; bagSizeG: string } | null = null;
export function prefillRefill(beanId: string, v: { readonly roastDate: string; readonly bagSizeG: string }): void { typed = { beanId, roastDate: v.roastDate, bagSizeG: v.bagSizeG }; }

export function Refill({ beanId }: { beanId: string }): JSX.Element {
  const { store, env } = useApp();
  const { state, events } = useSnapshot();
  const [start] = useState(() => refillStart(state, beanId));
  const [input, setInput] = useState<RefillInput>(() => {
    const t = typed?.beanId === beanId ? typed : null;
    typed = null;
    return { roastDate: t?.roastDate ?? '', bagSizeG: t?.bagSizeG || (start?.bagSizeG ? String(start.bagSizeG) : ''), fromCup: '' };
  });
  const [problems, setProblems] = useState<{ roastDate?: string; bagSizeG?: string }>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!start) return <section><h1>Zak niet gevonden</h1><a class="btn" href={href('zakken')}>Terug</a></section>;
  const set = (k: keyof RefillInput) => (e: Event): void => {
    setInput({ ...input, [k]: (e.currentTarget as HTMLInputElement | HTMLSelectElement).value });
    setProblems({}); // wat je net verbeterde hoort niet fout te blijven staan
  };

  const save = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    const r = refillEvents(env, state, events, beanId, input);
    if (!r.ok) { setProblems(r.problems); return; }
    setBusy(true); setErr(''); setProblems({});
    try { await store.append(r.events); location.hash = href('zakken', beanId); }
    catch (x) { setErr(`Opslaan is mislukt: ${(x as Error).message}`); setBusy(false); }
  };

  return (
    <section>
      <div class="head"><a class="btn" href={start.archived ? href('zakken') : href('zakken', beanId)} aria-label="Terug">Terug</a><h1>Nieuwe zak</h1></div>
      <p class="muted">Zak {start.nr} van {start.name}. Je koppen, je klik en wat de app leerde blijven staan; de voorraad begint opnieuw.{start.archived ? ' De koffie komt terug tussen je zakken.' : ''}</p>
      <form onSubmit={save} noValidate>
        <label class="field"><span>Brandingsdatum</span>
          <input name="roastDate" type="date" value={input.roastDate} onInput={set('roastDate')} aria-invalid={problems.roastDate ? 'true' : undefined} />
          {problems.roastDate && <div class="err" role="alert">{problems.roastDate}</div>}</label>
        <label class="field"><span>Zakgrootte (g)</span>
          <input name="bagSizeG" inputMode="numeric" value={input.bagSizeG} onInput={set('bagSizeG')} aria-invalid={problems.bagSizeG ? 'true' : undefined} />
          {problems.bagSizeG && <div class="err" role="alert">{problems.bagSizeG}</div>}</label>
        {start.leftG !== null && start.leftG > 0 && (
          <p class="meta">Volgens de app zit er nog ± {start.leftG} g in de vorige zak. Dat telt niet meer mee. Heb je het nog, tel het dan hierboven bij de grammen op.</p>)}
        {start.cups.length > 0 && (
          <label class="field"><span>Eerste kop uit deze zak</span>
            <select name="fromCup" value={input.fromCup} onChange={set('fromCup')}>
              <option value="">Mijn volgende kop</option>
              {start.cups.map(c => <option key={c.id} value={c.id}>{cupText(c.at)}</option>)}
            </select></label>)}
        {err && <p class="banner warn" role="alert">{err}</p>}
        <div class="actions editor-actions"><button class="btn primary" type="submit" disabled={busy}>Nieuwe zak openen</button></div>
      </form>
    </section>
  );
}

/** De zakken die je van deze koffie had; pas zichtbaar vanaf de tweede. */
export function Bags({ beanId }: { beanId: string }): JSX.Element | null {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const bags = bagViews(state, beanId);
  if (bags.length < 2) return null;
  const last = bags[0]!;
  const undo = (): void => {
    if (confirm(`Zak ${last.nr} weghalen? Je koppen blijven staan en horen dan weer bij zak ${last.nr - 1}.`)) void store.append(undoRefill(env, state, beanId));
  };
  return (
    <>
      <h2 class="sect-h">Gekochte zakken</h2>
      <ul class="bags">
        {bags.map(b => (
          <li key={b.nr}><strong>Zak {b.nr}{b.open ? ', nu open' : ''}</strong>
            <small>{[b.from !== null ? `sinds ${dayText(b.from)}` : null, b.roastDate ? `gebrand op ${isoText(b.roastDate)}` : 'branddatum onbekend', b.bagSizeG !== null ? `${b.bagSizeG}\u00a0g` : null, `${b.cups} ${b.cups === 1 ? 'kop' : 'koppen'}`].filter(Boolean).join(', ')}</small></li>
        ))}
      </ul>
      <p><button class="btn" type="button" onClick={undo}>Zak {last.nr} weghalen</button></p>
    </>
  );
}
