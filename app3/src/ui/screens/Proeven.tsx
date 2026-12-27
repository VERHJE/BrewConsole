import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { factsOf, type Acidity, type Finish, type GoalHit, type Liking, type Missed, type NoteHit, type StrengthOrd, type VsLast, type WheelCategory } from '../../../../engine3/src/index.ts';
import { GOAL_LABEL, PAPER_IDS, PAPER_LABEL, nl1 } from '../../core/brew.ts';
import { href } from '../../core/router.ts';
import {
  ACIDITY_LABEL, FINISH_LABEL, GOALHIT_LABEL, MISSED_LABEL, NOTEHIT_LABEL, STRENGTH_LABEL, VSLAST_LABEL,
  actualsProblems, formatLiking, isBlank, isTrialCup, wasAsked, type TastingContext, type TastingDraft
} from '../../core/tasting.ts';
import { dayText } from '../../core/vandaag.ts';
import { endClock } from '../../core/voorspelling.ts';
import { Getal } from '../Getal.tsx';
import { useProefplan, type Naslag } from '../proefplan.ts';
import { useApp } from '../store-context.tsx';
import { useMedia } from '../use-media.ts';
import { Blad } from '../Blad.tsx';
import { justSaved } from '../bewaard.ts';
import { Smaakwiel, smaakNaam } from '../Smaakwiel.tsx';
import { Sterren } from '../Sterren.tsx';

type Fields = { ctx: TastingContext; d: TastingDraft; set: (p: Partial<TastingDraft>) => void };
type Opties<T> = ReadonlyArray<readonly [T, string]>;
const opties = <K extends string>(o: Readonly<Record<K, string>>, keys = Object.keys(o) as K[]): Opties<K> => keys.map(k => [k, o[k]] as const);
const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
const STERKTES: readonly StrengthOrd[] = [-2, -1, 0, 1, 2];

/** Een vraag: links wat er gevraagd wordt, rechts het antwoord of een korte toelichting. */
const Vraag = ({ kop, bij, children }: { kop: string; bij?: string | null | undefined; children: ComponentChildren }): JSX.Element => (
  <div class="n-vraag"><h2>{kop}{bij && <> <span>{bij}</span></>}</h2>{children}</div>);

/** Eén antwoord uit een rij; nog eens tikken haalt het weg. */
const Kies = <T extends string>({ label, value, options, onPick, cls = '' }: { label: string; value: T | null; options: Opties<T>; onPick: (v: T | null) => void; cls?: string }): JSX.Element => (
  <div class={`n-keuze ${cls}`.trim()} role="group" aria-label={label}>
    {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(value === v ? null : v)}>{text}</button>)}
  </div>);

/** Proeven op één scherm (docs/ontwerp/v60.md, stap 2). Alles mag open blijven; alleen sterren is genoeg. */
export function Proeven({ brewId }: { brewId: string }): JSX.Element {
  const { env } = useApp();
  const plan = useProefplan(brewId);
  const { ctx, d, set, after, err } = plan;
  const wide = useMedia('(min-width: 800px) and (min-height: 600px)');
  const [sheet, setSheet] = useState<'smaken' | 'gebruikt' | 'weg' | null>(null);
  const [asked, setAsked] = useState(false); // de smaakvraag is beantwoord: iets aangetikt, of "niets" door de zak erbij te pakken
  const [hint, setHint] = useState<string | null>(null);
  const before = ctx ? wasAsked(ctx.cup) : false, [bag, setBag] = useState(before);
  const [edit] = useState(ctx?.cup.tasting != null); // aanpassen: daarna terug naar deze kop in het logboek
  const back = edit ? href('logboek', brewId) : href('zetten');
  const over = after?.kind === 'klaar' && after.quiet;
  useEffect(() => { if (over) { if (!edit) justSaved.current = brewId; location.replace(back); } }, [over]);

  if (!ctx) return <section class="n-los"><h1 class="n-titel">Deze kop is niet gevonden</h1><p><a class="n-knop" href={href('zetten')}>Naar Vandaag</a></p></section>;
  if (after) return over ? <section class="n-proef" aria-busy="true" /> : <Daarna after={after} plan={plan} />;

  const { cup, previous } = ctx, trial = isTrialCup(cup), now = env.now();
  const bean = cup.beanId ? factsOf(plan.state).beans.get(cup.beanId)?.fields.name : null, end = endClock(cup), day = dayText(cup.at, now);
  const save = async (): Promise<void> => {
    if (isBlank(d)) { setSheet(null); setHint('Vul eerst iets in. Alleen sterren is genoeg.'); return; }
    if (await plan.save(asked)) setSheet(null); else setSheet('gebruikt');
  };
  const fields: Fields = { ctx, d, set: p => { setHint(null); set(p); } };
  const smaken = <Smaken {...fields} bag={bag} onAsked={() => setAsked(true)} onBag={() => { setAsked(true); setBag(true); }} />;
  const compare = previous && (
    <Vraag kop="Naast de vorige kop" bij={[dayText(previous.at, now), previous.grindClick !== null ? `klik ${previous.grindClick}` : null].filter(Boolean).join(', ')}>
      <Kies<VsLast> label="Naast de vorige kop" value={d.vsLast} options={opties(VSLAST_LABEL, ['worse', 'same', 'better'])} onPick={v => fields.set({ vsLast: v })} />
    </Vraag>);
  const extra = Object.values(d.actuals).some(v => v !== undefined) || d.filter !== undefined || d.note.trim() !== '';

  return (
    <section class="n-proef" aria-label="Proeven">
      <div class={plan.trialHint ? 'n-in n-vragen proef' : 'n-in n-vragen'}>
        <header>
          <div class="n-proefkop"><h1 class="n-naam">Hoe was hij?</h1>
            {plan.touched && !isBlank(d) ? <button class="n-link" type="button" onClick={() => setSheet('weg')}>{edit ? 'Terug' : 'Later'}</button> : <a class="n-link" href={back}>{edit ? 'Terug' : 'Later'}</a>}</div>
          <p class="n-zacht n-proefsub"><span>{[bean ?? 'Zonder zak', day === 'vandaag' ? null : day, end !== null ? `klaar in ${end}` : null].filter(Boolean).join(', ')}</span>
            <span class={d.liking !== null ? 'n-stand' : undefined}>{d.liking !== null ? `${formatLiking(d.liking)} van 5` : 'tik of schuif'}</span></p>
          {plan.trialHint && <p class="n-let">{plan.trialHint}</p>}
        </header>
        <Sterren cls="groot" value={d.liking ?? 0} label="Sterren" onInput={v => fields.set({ liking: v > 0 ? (v as Liking) : null })} />
        {/* Bij een proef om en om komt de uitslag uit de sterren en deze vergelijking; die staan dus bij elkaar. */}
        {trial && compare}
        <Vraag kop="Sterkte" bij={d.strength !== null ? STRENGTH_LABEL[d.strength] : null}>
          <div class="n-schaal" role="group" aria-label="Sterkte">
            {STERKTES.map(v => <button key={v} type="button" aria-label={STRENGTH_LABEL[v]} aria-pressed={d.strength === v} onClick={() => fields.set({ strength: d.strength === v ? null : v })}><i /></button>)}
          </div>
          <div class="n-einden" aria-hidden="true"><span>te slap</span><span>te sterk</span></div>
        </Vraag>
        <Vraag kop="Zuur"><Kies<Acidity> label="Zuur" value={d.acidity} options={opties(ACIDITY_LABEL)} onPick={v => fields.set({ acidity: v })} /></Vraag>
        <Vraag kop="Afdronk" bij="meer dan één mag">
          <div class="n-keuze twee" role="group" aria-label="Afdronk">
            {opties<Finish>(FINISH_LABEL).map(([v, text]) => <button key={v} type="button" aria-pressed={d.finish.includes(v)} onClick={() => fields.set({ finish: toggle(d.finish, v) })}>{text}</button>)}
          </div>
        </Vraag>
        {!trial && compare}
        {cup.goal && <Doel {...fields} goal={GOAL_LABEL[cup.goal].toLowerCase()} />}
      </div>
      <div class="n-rechts">
        {wide && <div class="n-in"><Vraag kop="Wat proef je?" bij="niet op de zak kijken">{smaken}</Vraag></div>}
        <div class="n-proefvoet n-in">
          {(hint ?? err) && <p class="n-let" role="alert">{hint ?? err}</p>}
          <button class="n-knop" type="button" onClick={() => void save()}>Bewaren</button>
          <div class="n-ook">
            {!wide && <button class="n-link" type="button" onClick={() => setSheet('smaken')}>{d.cata.length ? `${d.cata.length} ${d.cata.length === 1 ? 'smaak' : 'smaken'} aangetikt` : 'Ook smaken aantikken'}</button>}
            <button class={extra ? 'n-link vol' : 'n-link'} type="button" onClick={() => setSheet('gebruikt')}>Anders gezet?{extra && <span class="sr-only"> (ingevuld)</span>}</button>
          </div>
        </div>
      </div>
      {sheet === 'smaken' && !wide && <Blad title="Wat proef je?" onClose={() => setSheet(null)}>{smaken}</Blad>}
      {sheet === 'gebruikt' && <Blad title="Anders gezet?" onClose={() => setSheet(null)}><Gebruikt {...fields} /></Blad>}
      {sheet === 'weg' && (
        <Blad title="Nog niet bewaard" closeLabel="Terug" onClose={() => setSheet(null)}>
          <p>Je hebt al iets ingevuld. Wil je dat bewaren?</p>
          <div class="n-stapel"><button class="n-knop" type="button" onClick={() => void save()}>Bewaren</button><a class="n-glasknop" href={back}>Niet bewaren</a></div>
        </Blad>)}
    </section>
  );
}

/** Haalde je je doel, en zo niet: wat miste je? Die tweede vraag verschijnt pas dan, en schuift zelf in beeld. */
function Doel({ d, set, goal }: Fields & { goal: string }): JSX.Element {
  const missed = d.goalHit !== null && d.goalHit !== 'yes', ref = useRef<HTMLDivElement>(null), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // al ingevuld bij het openen: niet verspringen
    if (missed) ref.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [missed]);
  return (<>
    <Vraag kop="Haalde je je doel?" bij={goal}><Kies<GoalHit> label="Haalde je je doel?" value={d.goalHit} options={opties(GOALHIT_LABEL, ['no', 'almost', 'yes'])} onPick={v => set({ goalHit: v })} /></Vraag>
    {missed && <div ref={ref} class="n-gemist"><Vraag kop="Wat miste je?"><Kies<Missed> cls="drie" label="Wat miste je?" value={d.missed} options={opties(MISSED_LABEL)} onPick={v => set({ missed: v })} /></Vraag></div>}
  </>);
}

/** Eerst blind aantikken, daarna pas wat er op de zak staat: andersom zou je proeven wat je net gelezen hebt. */
function Smaken({ ctx, d, set, bag, onAsked, onBag }: Fields & { bag: boolean; onAsked: () => void; onBag: () => void }): JSX.Element {
  const hit = (n: string, h: NoteHit | null): void => { const next = { ...d.noteHits }; if (h === null) delete next[n]; else next[n] = h; set({ noteHits: next }); };
  return (
    <div class="n-smaken">
      <Smaakwiel on={d.cata} onToggle={(k: WheelCategory) => { onAsked(); set({ cata: toggle(d.cata, k) }); }} />
      <p class="n-uitleg" role="status">{d.cata.length ? d.cata.map(smaakNaam).join(', ').replace(/^./, c => c.toUpperCase()) : 'Tik aan wat je proeft, zonder naar de zak te kijken. Niets is ook goed.'}</p>
      {ctx.bagNotes.length > 0 && (bag
        ? (<>
          <h3>Dit staat op de zak <span>herken je het?</span></h3>
          <ul class="n-opzak">{ctx.bagNotes.map(n => <li key={n}><b>{n}</b><Kies<NoteHit> label={`Herken je ${n}?`} value={d.noteHits[n] ?? null} options={opties(NOTEHIT_LABEL, ['no', 'bit', 'yes'])} onPick={h => hit(n, h)} /></li>)}</ul></>)
        : <button class="n-glasknop" type="button" onClick={onBag}>Toon wat er op de zak staat</button>)}
    </div>
  );
}

/** Wat je echt gebruikte, als het afweek van het recept, en een notitie. */
function Gebruikt({ ctx: { cup }, d, set }: Fields): JSX.Element {
  const num = (k: keyof TastingDraft['actuals'], label: string, plan: string): JSX.Element => (
    <Getal name={k} label={label} placeholder={plan} value={d.actuals[k]} onChange={v => { const a = { ...d.actuals }; if (v === undefined) delete a[k]; else a[k] = v; set({ actuals: a }); }} />);
  return (<>
    <p class="n-uitleg">Vul alleen in wat afweek van het recept. De app leert van wat je echt deed.</p>
    <div class="n-velden">
      {num('doseG', 'Koffie (g)', nl1(cup.doseG))}{num('waterG', 'Water (g)', String(Math.round(cup.waterG)))}
      {num('grindClick', 'Klik', cup.grindClick === null ? '' : String(cup.grindClick))}{num('bypassG', 'Water erna erbij (g)', String(Math.round(cup.bypassG)))}
      {num('cupG', 'Koffie in de kop (g)', cup.cupG === null ? '' : String(Math.round(cup.cupG)))}{num('tdsPct', 'TDS (%), als je meet', cup.tdsPct === null ? '' : String(cup.tdsPct).replace('.', ','))}
    </div>
    {actualsProblems(d.actuals).map(p => <p class="n-fout" key={p} role="alert">{p}</p>)}
    {cup.method === 'v60' && (<><h3>Filter</h3>
      <label class="n-veld"><select name="filter" aria-label="Filter" value={(d.filter === undefined ? cup.filter : d.filter) ?? ''}
        onChange={e => { const v = (e.currentTarget as HTMLSelectElement).value || null; set({ filter: v === cup.filter ? undefined : v }); }}>
        <option value="">Niet bijhouden</option>{PAPER_IDS.map(k => <option key={k} value={k}>{PAPER_LABEL[k]}</option>)}
      </select></label></>)}
    <h3>Notitie</h3>
    <textarea class="n-notitie" name="note" aria-label="Notitie" rows={3} maxLength={500} value={d.note} onInput={e => set({ note: (e.currentTarget as HTMLTextAreaElement).value })} />
  </>);
}

/** Na het bewaren, alleen als er nog iets te vragen of te melden is: de uitslag van een proef, het water, of wat er nog mist. */
function Daarna({ after, plan }: { after: Naslag; plan: ReturnType<typeof useProefplan> }): JSX.Element {
  const title = after.kind === 'uitslag' ? 'Uitslag van de proef' : after.kind === 'water' ? (after.already ? 'Bewaard' : 'Je water vast instellen?') : 'Bewaard';
  return (
    <section class="n-proef n-daarna"><div class="n-in">
      <h1 class="n-naam">{title}</h1>
      <p>{after.kind === 'klaar' && after.lacks ? after.lacks : after.text}</p>
      <div class="n-stapel">
        {after.kind === 'uitslag' && after.options.map(o => <button key={o.key} class={o.marked ? 'n-knop' : 'n-glasknop'} type="button" onClick={() => void plan.decide(o.key)}>{o.label}</button>)}
        {after.kind === 'water' && !after.already && <button class="n-knop" type="button" onClick={() => void plan.fixWater()}>Zet {after.label} vast</button>}
        {after.kind === 'klaar' && after.lacks && <button class="n-knop" type="button" onClick={plan.reopen}>Nu invullen</button>}
        {after.kind !== 'uitslag' && <a class={(after.kind === 'water' && !after.already) || (after.kind === 'klaar' && after.lacks) ? 'n-glasknop' : 'n-knop'} href={href('zetten')}>Naar Vandaag</a>}
      </div>
      {after.kind === 'uitslag' && <p class="n-uitleg">Klopt de uitslag niet met wat jij proefde? Kies dan zelf.</p>}
      {plan.err && <p class="n-let" role="alert">{plan.err}</p>}
    </div></section>
  );
}
