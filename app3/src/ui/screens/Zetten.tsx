import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Goal, TechniqueId, TrialSeries } from '../../../../engine3/src/index.ts';
import { TECHNIQUES, fitsMethod, mixLabel } from '../../../../engine3/src/index.ts';
import type { Route } from '../../core/router.ts';
import { href } from '../../core/router.ts';
import { beanRows } from '../../core/beans.ts';
import { asksRoastDate } from '../../core/branddatum.ts';
import {
  CHEMEX_PORTIONS, DEFAULT_FORM, FORM_KEY, nl2, PAPER_IDS, PAPER_LABEL, paperLabel, lastFilter, clampCup, cupRange, openBrew, parseCup, FEEDBACK_LABEL, GOAL_LABEL, METHOD_LABEL,
  bandText, portionOf, techniqueFits, techniqueOptions, brewPlanEvent, seriesPlanEvent, clock, grinderTurnLine, nl1, planBrew, pourLines, splitWarnings, techniqueName, type BrewForm, type PaperId
} from '../../core/brew.ts';
import { settingsOf } from '../../core/settings.ts';
import { BagArt, useApp, useSnapshot } from '../store-context.tsx';
import { PourTimeline } from '../pour-timeline.tsx';
import { finishLines, finishSourceNote, pourNotes, prepLines } from '../../core/gieten.ts';
import { Timer } from './Timer.tsx';
import { Proeven } from './Proeven.tsx';
import { Welkom } from '../Welkom.tsx';
import { markeerWelkomGezien, toonWelkom, welkomGezien } from '../../core/welkom.ts';

function loadForm(): BrewForm {
  try {
    const f = { ...DEFAULT_FORM, ...(JSON.parse(localStorage.getItem(FORM_KEY) ?? '{}') as Partial<BrewForm>), feedback: [] };
    // Een opgeslagen kop van vóór de kopgrenzen (of een kapotte waarde) valt binnen het bereik van de brewer.
    return { ...f, cupG: clampCup(f.method, f.cupG) };
  } catch { return DEFAULT_FORM; }
}
const hasSavedForm = (): boolean => { try { return localStorage.getItem(FORM_KEY) !== null; } catch { return false; } };
function saveForm(f: BrewForm): void {
  try { localStorage.setItem(FORM_KEY, JSON.stringify({ beanId: f.beanId, method: f.method, cupG: f.cupG, goal: f.goal, technique: f.technique, noBean: f.noBean === true, filter: f.filter ?? null })); } catch { /* geen opslag: prima */ }
}

function Plan(): JSX.Element {
  const { engine, store, env } = useApp();
  const { state, revision } = useSnapshot();
  const rows = beanRows(state);
  const [form, setForm] = useState<BrewForm>(loadForm);
  const [err, setErr] = useState('');
  // De kop zoals getypt: zo blijft "250," of "abc" in het veld staan in plaats van NaN (audit 10 nov, P2-02).
  const [cupRaw, setCupRaw] = useState<string | null>(null);
  // Op een telefoon start het formulier ingeklapt zodra je het eerder gebruikte; op een laptop staat het altijd open.
  const [open, setOpen] = useState(() => !hasSavedForm());
  // Een zak die niet meer bestaat (archief, andere toestel) valt terug op 'geen zak'.
  // Zonder eigen keuze (nog niets bewust op 'geen zak' gezet) staat de nieuwste zak vooraf geselecteerd.
  const beanId = form.beanId && rows.some(r => r.id === form.beanId) ? form.beanId : form.noBean || rows.length === 0 ? null : rows[0]!.id;
  const eff = useMemo(() => ({ ...form, beanId }), [form, beanId]);
  useEffect(() => saveForm(eff), [eff]);
  // "Deze keer zonder proef" (review 6 dec 2026): het gewone recept; zet je dat, dan stopt een lopende proef om en om.
  const [noTrial, setNoTrial] = useState(false);
  const outcome = useMemo(() => planBrew(engine, state, env, eff, { noTrial }), [engine, revision, eff, noTrial]);
  const dilution = settingsOf(state).water.dilution;
  const set = (p: Partial<BrewForm>): void => {
    let next = { ...eff, ...p, ...('beanId' in p ? { noBean: p.beanId === null } : {}) };
    // Wissel naar de Chemex: begin bij één kop (340 g, de maat van het recept), anders geeft 250 g een te dunne laag.
    if (next.method === 'chemex' && eff.method !== 'chemex' && portionOf(next.cupG) === null && !('cupG' in p)) next = { ...next, cupG: CHEMEX_PORTIONS[0]!.cupG };
    // Andere brewer: een kop buiten het bereik van die brewer schuift naar de grens.
    if (next.method !== eff.method && !('cupG' in p)) next = { ...next, cupG: clampCup(next.method, next.cupG) };
    if ('cupG' in p || next.method !== eff.method) setCupRaw(null);
    // Een techniek die niet bij de gekozen brewer past, valt terug op "Laat Brew Console kiezen".
    setForm(techniqueFits(next.method, next.technique) ? next : { ...next, technique: null });
  };
  const options = techniqueOptions(eff.method);
  const range = cupRange(eff.method);
  const cupInvalid = cupRaw !== null && parseCup(cupRaw) === null;
  const cupOut = !cupInvalid && (eff.cupG < range.min || eff.cupG > range.max);
  const openCup = openBrew(state, env.now());
  const portion = eff.method === 'chemex' ? portionOf(eff.cupG) : null;
  const prevFilter = useMemo(() => lastFilter(state), [revision]);

  // Startknop: loopt er een proef om en om, dan is dit recept de volgende kant ervan; anders een gewone kop.
  const start = async (): Promise<void> => {
    if (!outcome.ok) return;
    const running = outcome.advice.trial?.series?.status === 'running';
    const ev = running ? seriesPlanEvent(env, outcome.advice, eff, dilution) : brewPlanEvent(env, outcome.advice, eff, undefined, dilution);
    try { await store.append([ev]); location.hash = href('timer', ev.data.brewId); }
    catch (e) { setErr(`Opslaan is mislukt: ${(e as Error).message}`); }
  };

  /** Een voorgestelde proef om en om beginnen: kop 1 is de controle (het gewone recept), met de proef erbij. */
  const startSeries = async (): Promise<void> => {
    if (!outcome.ok) return;
    try {
      const ev = seriesPlanEvent(env, outcome.advice, eff, dilution);
      await store.append([ev]); location.hash = href('timer', ev.data.brewId);
    } catch (e) { setErr(`Opslaan is mislukt: ${(e as Error).message}`); }
  };

  const bean = rows.find(r => r.id === beanId);
  const beanName = beanId ? bean?.name ?? 'Zak' : 'Geen zak';
  // W5 (review 17 nov 2026): het filter (als gekozen) staat ook in de samenvatting.
  const summary = [beanName, eff.method === 'chemex' ? 'Chemex' : null, `${eff.cupG} g`, eff.goal ? GOAL_LABEL[eff.goal] : 'geen voorkeur', eff.method === 'v60' && eff.filter ? paperLabel(eff.filter) : null, eff.technique ? techniqueName(eff.technique) : null].filter(Boolean).join(' · ');

  return (
    <section class="zetten">
      <h1>Zetten</h1>
      {openCup && (
        <div class="banner openbrew" role="status">
          <span>{openCup.status === 'brewing' ? 'Er loopt nog een zetsel' : 'Er staat een zetsel klaar'}: {techniqueName(openCup.technique)} ({openCup.status === 'brewing' ? 'gestart' : 'klaargezet'} om {new Date(openCup.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}).</span>
          <a class="btn primary" href={href('timer', openCup.id)}>Naar de timer</a>
        </div>)}
      <div class="zgrid">
      <div class="zform-col">
      <button type="button" class="zsummary" aria-expanded={open} aria-controls="zform" onClick={() => setOpen(!open)}>
        <span class="zsum-text">{summary}</span><span class="zedit">{open ? 'Klaar' : 'Wijzig'}</span>
      </button>
      {bean && asksRoastDate(localStorage, bean) && <p class="meta asksdate-line"><span>De branddatum van de zak ontbreekt.</span><a href={href('zakken', bean.id, 'bewerken', 'branddatum')}>Invullen</a></p>}
      <div class={open ? 'card zform' : 'card zform collapsed'} id="zform">
        <label class="field"><span>Zak</span>
          <select name="bean" value={beanId ?? ''} onChange={e => set({ beanId: (e.currentTarget as HTMLSelectElement).value || null })}>
            <option value="">Geen zak (algemeen)</option>
            {rows.map(r => <option key={r.id} value={r.id}>{r.name}{r.roaster ? ` · ${r.roaster}` : ''}</option>)}
          </select>
        </label>
        <div class="field"><span id="method-l">Brewer</span>
          <div class="chips" role="group" aria-labelledby="method-l">
            {(Object.keys(METHOD_LABEL) as Array<keyof typeof METHOD_LABEL>).map(m => <button key={m} type="button" class="chip" aria-pressed={eff.method === m} onClick={() => set({ method: m })}>{METHOD_LABEL[m]}</button>)}
          </div>
        </div>
        {eff.method === 'chemex' && (
          <div class="field"><span id="portion-l">Portie (een kop is 340 g)</span>
            <div class="chips" role="group" aria-labelledby="portion-l">
              {CHEMEX_PORTIONS.map(p => <button key={p.id} type="button" class="chip" aria-pressed={portion === p.id} onClick={() => set({ cupG: p.cupG })}>{p.label}</button>)}
            </div>
          </div>)}
        <div class="field"><span id="cup-l">Kop (gram, koffie die je drinkt) <small class="hint-inline">{range.min}–{range.max} g</small></span>
          <div class="stepper">
            <button class="btn" type="button" aria-label="Kleiner" disabled={eff.cupG <= range.min} onClick={() => set({ cupG: clampCup(eff.method, eff.cupG - 10) })}>−</button>
            <input name="cup" inputMode="decimal" aria-labelledby="cup-l" aria-invalid={cupInvalid || cupOut ? 'true' : undefined} aria-describedby={cupInvalid || cupOut ? 'cup-err' : undefined}
              value={cupRaw ?? String(eff.cupG)}
              onInput={e => { const raw = (e.currentTarget as HTMLInputElement).value; const n = parseCup(raw); setCupRaw(raw); if (n !== null) setForm(f => ({ ...f, beanId: eff.beanId, cupG: n })); }}
              onBlur={() => { if (cupRaw !== null && parseCup(cupRaw) !== null) setCupRaw(null); }} />
            <button class="btn" type="button" aria-label="Groter" disabled={eff.cupG >= range.max} onClick={() => set({ cupG: clampCup(eff.method, eff.cupG + 10) })}>+</button>
          </div>
          {cupInvalid && <div class="err" id="cup-err" role="alert">Vul een getal in, bijvoorbeeld 250.</div>}
          {cupOut && <div class="err" id="cup-err">Kies tussen {range.min} en {range.max} g.</div>}
        </div>
        {/* Knoppen bij 2–3 korte keuzes (Brewer, porties), een keuzelijst vanaf 4 (Zak, Doel, Filter, Techniek): review 17 nov 2026, D1.
            Doel stond eerst als vier knoppen over twee regels. */}
        <label class="field"><span>Doel</span>
          <select name="goal" value={eff.goal ?? ''} onChange={e => set({ goal: ((e.currentTarget as HTMLSelectElement).value || null) as Goal | null })}>
            <option value="">Geen voorkeur</option>
            {(Object.keys(GOAL_LABEL) as Goal[]).map(k => <option key={k} value={k}>{GOAL_LABEL[k]}</option>)}
          </select>
        </label>
        {eff.method === 'v60' && (
          <div>
            {/* Een keuzelijst zoals Zak en Techniek: één regel, ook in de smalle kolom op de iPad (audit 15 nov, P3-04). */}
            <label class="field"><span>Filter <small class="hint-inline">optioneel, voor het logboek</small></span>
              <select name="filter" value={eff.filter ?? ''} onChange={e => set({ filter: ((e.currentTarget as HTMLSelectElement).value || null) as PaperId | null })}>
                <option value="">Niet bijhouden</option>
                {PAPER_IDS.map(k => <option key={k} value={k}>{PAPER_LABEL[k]}</option>)}
              </select>
            </label>
            {eff.filter && prevFilter !== null && prevFilter !== eff.filter && (
              <p class="meta filternote" role="status">Je vorige kop gebruikte {paperLabel(prevFilter)}. Een ander papier kan de doorlooptijd veranderen. Kijk na afloop of het te snel of te langzaam liep; de app stelt de maling dan bij.</p>)}
          </div>)}
        {eff.method === 'chemex' && <ChemexGuide current={eff.technique} onPick={t => set({ technique: t })} />}
        {eff.goal !== null && outcome.ok && outcome.advice.recipe.technique !== 'kasuya_46' && (
          <p class="meta goalnote" role="status">Bij {techniqueName(outcome.advice.recipe.technique)} verandert het doel het recept niet. Alleen Kasuya 4:6 (V60) gebruikt het. {eff.goal === 'bright' ? 'Wel stelt de app met dit doel proeven voor als je koppen vlak zijn of het fruit missen. ' : ''}{eff.method === 'chemex' ? 'Kies hierboven bij “Welk recept past?” zelf een recept dat bij je smaak past.' : 'Je kunt bij Meer opties zelf een andere techniek kiezen.'}</p>)}
        <details>
          <summary>Meer opties</summary>
          <label class="field"><span>Techniek</span>
            <select name="technique" value={eff.technique ?? ''} onChange={e => set({ technique: ((e.currentTarget as HTMLSelectElement).value || null) as BrewForm['technique'] })}>
              <option value="">Laat Brew Console kiezen</option>
              {options.own.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              {options.other.length > 0 && <optgroup label="V60-technieken (lopen op de Chemex trager door)">{options.other.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
            </select></label>
          <fieldset class="field"><legend class="meta">Over de vorige kop</legend>
            {/* Review 17 nov 2026, R2: de vinkjes blijven, want "ongelijk doorgelopen" staat niet in de proefnotities en één kop telt
                daar nog niet (pas 2 van de laatste 4). Eén zin uitleg zodat ze niet dubbel lijken. */}
            <p class="meta">Komt zuur, hol of droog vaker terug, dan haalt de app dat zelf uit je proefnotities. Vink hier aan wat bij de vorige kop speelde.</p>
            {(Object.keys(FEEDBACK_LABEL) as Array<keyof typeof FEEDBACK_LABEL>).map(k => (
              <label key={k} class="row" style="min-height:var(--tap)"><input type="checkbox" checked={eff.feedback.includes(k)} onChange={e => set({ feedback: (e.currentTarget as HTMLInputElement).checked ? [...eff.feedback, k] : eff.feedback.filter(x => x !== k) })} /> {FEEDBACK_LABEL[k]}</label>
            ))}
          </fieldset>
        </details>
      </div>

      </div>
      <div class="zadvice-col">
      {!outcome.ok ? <p class="banner warn" role="alert">{outcome.message}</p> : <Advice outcome={outcome} turn={grinderTurnLine(state, outcome.advice.recipe.grindClick)} beanId={beanId} beanName={beanId ? beanName : null} onStart={start} onSeries={startSeries} onSkip={() => setNoTrial(true)} />}
      {err && <p class="banner warn" role="alert">{err}</p>}
      </div>
      </div>
    </section>
  );
}

/** Keuzehulp voor de Chemex: per recept de portie, verhouding en wat de bron over smaak zegt; met één tik kiezen. */
function ChemexGuide({ current, onPick }: { current: TechniqueId | null; onPick: (t: TechniqueId | null) => void }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  // Van kleine naar grote portie (water van de bron).
  const list = TECHNIQUES.filter(t => fitsMethod(t, 'chemex') && t.taste).sort((a, b) => a.reference.waterG - b.reference.waterG);
  const pick = (t: TechniqueId | null): void => { onPick(t); ref.current?.close(); };
  const ratio = (d: number, w: number): string => `1:${(w / d).toFixed(1).replace('.', ',')}`;
  return (
    <>
      <button class="btn guidebtn" type="button" onClick={() => ref.current?.showModal()}>Welk recept past?</button>
      <dialog ref={ref} class="guide" aria-labelledby="guide-h" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
        <div class="guide-head"><h2 id="guide-h">Welk recept past?</h2><button class="btn" type="button" onClick={() => ref.current?.close()}>Sluiten</button></div>
        <p class="meta">Er is één proef die recepten op smaak vergelijkt (Prima Coffee, één lichte washed boon, één proever). “Verwachting” is afgeleid uit verhouding en zetwijze: proef het zelf.</p>
        <ul class="guide-list">
          {list.map(t => (
            <li key={t.id} class={current === t.id ? 'on' : undefined}>
              <div class="guide-top"><strong>{t.name}</strong><span class="meta">{t.taste!.portion} · {t.reference.doseG.toString().replace('.', ',')} g op {t.reference.waterG} g ({ratio(t.reference.doseG, t.reference.waterG)})</span></div>
              <p><span class="lbl">Bron</span>{t.taste!.sourced ?? 'Geen bron zegt iets over de smaak.'}</p>
              <p><span class="lbl">Verwachting</span>{t.taste!.expect}</p>
              <button class={current === t.id ? 'btn primary' : 'btn'} type="button" aria-pressed={current === t.id} onClick={() => pick(t.id)}>{current === t.id ? 'Gekozen' : 'Kies dit recept'}</button>
            </li>))}
        </ul>
        <button class="btn" type="button" onClick={() => pick(null)}>Laat Brew Console kiezen</button>
      </dialog>
    </>
  );
}

function Advice({ outcome, turn, beanId, beanName, onStart, onSeries, onSkip }: { outcome: Extract<ReturnType<typeof planBrew>, { ok: true }>; turn: string | null; beanId: string | null; beanName: string | null; onStart: () => void; onSeries: () => void; onSkip: () => void }): JSX.Element {
  const { advice } = outcome;
  const r = advice.recipe;
  const { notes, cautions } = splitWarnings(advice.warnings);
  const endB = advice.uncertainty.endSec;
  const doseB = advice.uncertainty.doseG;
  const tdsB = advice.uncertainty.targetTds;
  const lines = pourLines(r);
  const series = advice.trial?.series ?? null;
  // Bij een lopende waterproef staat het water van deze kop bovenaan "Voor je begint".
  const prep = [...(turn ? [turn] : []), ...(series?.status === 'running' && series.lever === 'water' && series.water ? [`Water: ${mixLabel(series.water)}.`] : []), ...prepLines(r)], finish = finishLines(r), notesPerPour = pourNotes(r);
  return (
    <div>
      <div class="card recipe">
      <div class="advhead">
        {beanId && beanName && <span class="advthumb"><BagArt beanId={beanId} name={beanName} /></span>}
        <div class="advtitle">
          {beanName && <small class="eyebrow">{beanName}</small>}
          <h2>{techniqueName(r.technique)}</h2>
        </div>
      </div>
      <div class="numbers">
        <div class="num"><b key={`d${r.doseG}`}>{nl1(r.doseG)} g</b><small>koffie</small></div>
        <div class="num"><b key={`w${r.waterG}`}>{Math.round(r.waterG)} g</b><small>water{r.bypassG > 0 ? ` (+${Math.round(r.bypassG)} g erbij)` : ''}</small></div>
        {r.tempC !== null && <div class="num"><b key={`t${r.tempC}`}>{r.tempC} °C</b><small>temperatuur</small></div>}
        {r.grindClick !== null && <div class="num"><b key={`k${r.grindClick}`}>klik {r.grindClick}</b><small>molen</small></div>}
      </div>
      {endB && <p class="meta">Verwacht klaar {clock(endB.lo) === clock(endB.hi) ? `rond ${clock(endB.lo)}` : `tussen ${clock(endB.lo)} en ${clock(endB.hi)}`}.</p>}
      <div class={`recipe-body${prep.length + finish.length > 0 ? ' two' : ''}`}>
        <div class="rb-left">
          <PourTimeline label="Gietschema" rows={lines.map(l => ({ index: l.index, at: l.at, add: l.add, to: l.to, how: l.how, wait: l.wait }))} />
          {lines.some(l => l.wait) && <p class="meta">* begin pas als het bed bijna droog is, ook als dat later is dan de tijd.</p>}
        </div>
        {prep.length + finish.length > 0 && (
          <div class="rb-right">
            {prep.length > 0 && <div class="aprep"><strong>Voor je begint</strong><ul class="alist">{prep.map(t => <li key={t}>{t}</li>)}</ul></div>}
            {finish.length > 0 && <div class="aprep"><strong>Na de laatste giet</strong><ul class="alist">{finish.map(t => <li key={t}>{t}</li>)}</ul>
              {finishSourceNote(finish, advice.uncertainty.endFrom, advice.uncertainty.endSec) && <p class="meta finishsource">{finishSourceNote(finish, advice.uncertainty.endFrom, advice.uncertainty.endSec)}</p>}</div>}
          </div>)}
      </div>
      {/* U4 (review 17 nov 2026): de verwachte eindtijd staat één keer op de kaart (hierboven), niet ook nog op de knop. */}
      <div class="startbar"><button class="btn primary" type="button" onClick={onStart}><span>Start zetsel</span></button></div>
      </div>
      {series && <TrialCard series={series} onSeries={onSeries} onSkip={onSkip} />}
      {notesPerPour.length > 0 && (
        <details class="card fold"><summary>Aanwijzingen per giet</summary>
          <ol class="pournotes">{notesPerPour.map(n => (
            <li key={n.index}><b>Giet {n.index + 1} ({lines[n.index]!.at})</b>{n.tip && <span>{n.tip}</span>}{n.after && <span>Daarna: {n.after}</span>}</li>
          ))}</ol>
        </details>)}
      {cautions.map(w => <p class="banner warn" key={w} role="status">{w}</p>)}
      {notes.length > 0 && <div class="card knownotes"><strong>Goed om te weten</strong><ul class="notes" aria-label="Goed om te weten">{notes.map(w => <li key={w}>{w}</li>)}</ul></div>}
      {advice.reasons.length > 0 && (<details class="card fold"><summary>Waarom dit recept?</summary><ul class="reasons">{advice.reasons.map(x => <li key={x.code + x.text}>{x.text}</li>)}</ul></details>)}
      {(doseB || tdsB) && (
        <details class="card fold"><summary>Hoe zeker is dit recept?</summary>
          <p class="meta">Het advies is een schatting met een marge, geen exacte waarde.</p>
          <ul class="sure">
            {doseB && <li>De dosis ligt tussen {nl1(doseB.lo)} en {nl1(doseB.hi)} g.</li>}
            {tdsB && <li>De sterkte van de kop (doel-TDS) komt tussen {nl2(tdsB.lo)} en {nl2(tdsB.hi)} %.</li>}
          </ul>
        </details>)}
    </div>
  );
}

/**
 * Proef om en om (review 6 dec 2026, stap 1 en 2), direct onder het recept. Een voorstel begin je met een eigen knop (kop 1 is het
 * gewone recept); een lopende proef zegt welke kant deze kop is. "Deze keer zonder proef" geeft het gewone recept.
 */
function TrialCard({ series: s, onSeries, onSkip }: { series: TrialSeries; onSeries: () => void; onSkip: () => void }): JSX.Element {
  const pattern = `Kop 1 en 3: ${s.controlLabel}. Kop 2 en 4: ${s.variantLabel}.`;
  if (s.status === 'running') {
    return (
      <div class="card trialcard running" role="status">
        <p class="trialhead"><strong>Proef om en om · kop {s.step} van {s.of}</strong></p>
        <p>Deze kop: <b>{s.armLabel}</b>.{s.water && s.lever === 'water' ? ` Water: ${mixLabel(s.water)}.` : ''}</p>
        <p class="meta">{pattern} {s.lever === 'technique' ? 'Dosis en water door het bed blijven gelijk; elke techniek heeft een eigen klik.' : 'Dosis, water door het bed en maling blijven gelijk.'} Vul bij het proeven je sterren in en hoe hij was ten opzichte van de vorige kop: daar komt de uitslag uit.</p>
        <div class="actions"><button class="btn" type="button" onClick={onSkip}>Deze keer zonder proef</button></div>
        <p class="meta small-note">Zet je een kop zonder proef, dan stopt de proef.</p>
      </div>);
  }
  return (
    <div class="card trialcard">
      <p class="trialhead"><strong>Voorstel: proef om en om</strong></p>
      <p>{s.why}</p>
      <p class="meta">{pattern} Om de beurt, op momenten die jou uitkomen. Je proeft zoals altijd; de uitslag komt uit "vergeleken met de vorige kop" en je sterren.</p>
      <div class="actions"><button class="btn primary" type="button" onClick={onSeries}>Begin de proef: kop 1, {s.controlLabel}</button></div>
    </div>);
}

export function Zetten({ route }: { route: Route }): JSX.Element {
  if (route.parts[0] === 'timer' && route.parts[1]) return <Timer brewId={route.parts[1]} />;
  if (route.parts[0] === 'proeven' && route.parts[1]) return <Proeven brewId={route.parts[1]} />;
  return <Start />;
}

/** Eerste keer: welkomstkaart; daarna (of na wegklikken) het gewone zetscherm. */
function Start(): JSX.Element {
  const { events } = useSnapshot();
  const [gezien, setGezien] = useState(() => welkomGezien(localStorage));
  if (toonWelkom(events.length, gezien)) return <Welkom onSkip={() => { markeerWelkomGezien(localStorage); setGezien(true); }} />;
  return <Plan />;
}
