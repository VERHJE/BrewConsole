import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { factsOf, mixLabel, type Advice, type EngineState, type Liking, type TrialSeries } from '../../../../engine3/src/index.ts';
import { choiceLabel, clock, grinderTurnLine, lastClick, nl1, nl2, splitWarnings, techniqueName } from '../../core/brew.ts';
import { asksRoastDate } from '../../core/branddatum.ts';
import { ageText, daysSinceRoast } from '../../core/beans.ts';
import { localDay } from '../../core/datum.ts';
import { finishLines, finishSourceNote, prepLines } from '../../core/gieten.ts';
import { PICTURE_FULL, pourSpans } from '../../core/gietlijn.ts';
import { cupRows } from '../../core/insights.ts';
import { href } from '../../core/router.ts';
import { contextFor, formatLiking, isTrialCup, starsOnly } from '../../core/tasting.ts';
import { askText, cupToRate } from '../../core/vandaag.ts';
import { markeerWelkomGezien, toonWelkom, welkomGezien } from '../../core/welkom.ts';
import { unlockAudio, unlockVoice } from '../cues.ts';
import { TrialCard } from '../TrialCard.tsx';
import { BagArt, useApp, useSnapshot } from '../store-context.tsx';
import { useMedia } from '../use-media.ts';
import { Welkom } from '../Welkom.tsx';
import { useZetplan } from '../zetplan.ts';
import { Aanpassen } from './Aanpassen.tsx';
import { justSaved } from '../bewaard.ts';
import { Blad } from '../Blad.tsx';
import { Gietlijn } from '../Gietlijn.tsx';
import { Stappen } from '../Stappen.tsx';
import { Sterren } from '../Sterren.tsx';
import { Toneel, WIDE } from '../Toneel.tsx';

/** Zoveel seconden heb je na "Start met gieten" om de ketel te pakken. */
const COUNT_SEC = 3;
const BREWER = { v60: 'V60', chemex: 'Chemex' } as const;
type Sheet = 'aanpassen' | 'stappen' | 'waarom' | 'proef' | null;

/** Eerste keer: de welkomstkaart; daarna (of na wegklikken) het gewone scherm. */
export function Vandaag(): JSX.Element {
  const { events } = useSnapshot();
  const [seen, setSeen] = useState(() => welkomGezien(localStorage));
  if (toonWelkom(events.length, seen)) return <div class="n-los"><Welkom onSkip={() => { markeerWelkomGezien(localStorage); setSeen(true); }} /></div>;
  return <Plan />;
}

/** Eén regel boven aan het scherm: een zin en wat je ermee kunt. */
const Regel = ({ children, cls }: { children: ComponentChildren; cls?: string }): JSX.Element => <div class={cls ? `n-regel ${cls}` : 'n-regel'}>{children}</div>;

function Plan(): JSX.Element {
  const { env } = useApp();
  const plan = useZetplan();
  const { state, bean, beanId, eff, outcome, openCup, err } = plan;
  const [sheet, setSheet] = useState<Sheet>(null);
  const wide = useMedia(WIDE);
  const close = (): void => setSheet(null);

  const advice = outcome.ok ? outcome.advice : null, recipe = advice?.recipe ?? null, series = advice?.trial?.series ?? null;
  const days = bean ? daysSinceRoast(bean.roastDate, localDay(env.now())) : null;
  const before = lastClick(state);
  const click = recipe?.grindClick ?? null;
  const why = advice ? choiceLabel(advice.reasons) : null;
  const sorted = splitWarnings(advice?.warnings ?? []);
  const waterNow = series?.status === 'running' && series.lever === 'water' && series.water ? `Water: ${mixLabel(series.water)}.` : null;
  const prep = recipe ? [grinderTurnLine(state, click), waterNow, ...prepLines(recipe)].filter((x): x is string => !!x) : [];
  const unlock = (): void => { unlockAudio(); unlockVoice('Pak je ketel.'); };
  const go = (): void => { unlock(); void plan.start(COUNT_SEC); };

  const numbers = recipe && (
    <dl class="n-waarden">
      <div><dt>koffie</dt><dd class="n-getal">{nl1(recipe.doseG)}<small>g</small></dd></div>
      <div><dt>water</dt><dd class="n-getal">{Math.round(recipe.waterG)}<small>g</small></dd></div>
      {recipe.bypassG > 0 && <div><dt>erna erbij</dt><dd class="n-getal">{Math.round(recipe.bypassG)}<small>g</small></dd></div>}
      {recipe.tempC !== null && <div><dt>ketel</dt><dd class="n-getal">{recipe.tempC}<small>°C</small></dd></div>}
    </dl>);

  return (
    <div class="n-vandaag">
      <div class="n-in n-boven">
        {openCup
          ? <Regel cls="open"><span role="status">{openCup.status === 'brewing' ? 'Er loopt nog een kop' : 'Er staat een kop klaar'}, {openCup.status === 'brewing' ? 'gestart' : 'klaargezet'} om {new Date(openCup.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.</span><a class="n-link" href={href('timer', openCup.id)}>Naar de timer</a></Regel>
          : <VorigeKop state={state} />}
        {series && <Regel cls="proef"><span role={series.status === 'running' ? 'status' : undefined}>{series.status === 'running' ? `Proef, kop ${series.step} van ${series.of}: ${series.armLabel}` : 'Voorstel: een proef om en om'}</span><button class="n-link" type="button" onClick={() => setSheet('proef')}>{series.status === 'running' ? 'Over de proef' : 'Bekijk'}</button></Regel>}
        <div class="n-kop">
          <div>
            <h1 class={bean && bean.name.length > 24 ? 'n-naam lang' : 'n-naam'}>{bean?.name ?? 'Zonder zak'}</h1>
            {bean
              ? <p class="n-zacht">{[bean.country, ageText(days)].filter(Boolean).join(', ')}{asksRoastDate(localStorage, bean) && <>{bean.country ? ', ' : ''}<a class="n-link" href={href('zakken', bean.id, 'bewerken', 'branddatum')}>branddatum invullen</a></>}</p>
              : <p class="n-zacht">Een algemeen recept. <a class="n-link" href={href('zakken', 'nieuw')}>Zak toevoegen</a></p>}
          </div>
          {bean && beanId && <a class="n-foto" data-foto={beanId} href={href('zakken', beanId)} aria-label={`Naar de zak ${bean.name}`}><BagArt beanId={beanId} name={bean.name} /></a>}
        </div>
      </div>

      {recipe
        ? (
          <Toneel method={eff.method} picture={PICTURE_FULL} className={wide ? 'stil' : 'stil zuil'}>
            <div class="n-cijfer">
              {click !== null && <p class="n-getal n-metaal">{click}</p>}
              <div class="n-klik">
                <b>{click !== null ? 'klik op de molen' : 'Nog geen klik bekend'}</b>
                {click !== null && <span class="n-zacht">{before === null ? 'om te beginnen' : before === click ? 'net als vorige keer' : `was ${before}`}</span>}{' '}
                <button class="n-link" type="button" onClick={() => setSheet('waarom')}>Waarom?</button>
              </div>
              {!wide && numbers}
            </div>
          </Toneel>)
        : <p class="n-in n-melding" role="alert">{outcome.ok ? '' : outcome.message}</p>}

      {wide && numbers && <div class="n-in n-onderin">{numbers}</div>}
      <div class="n-land">
        {recipe && <Gietlijn recipe={recipe} spans={pourSpans(recipe)} />}
        <div class="n-voet"><div class="n-in">
          {sorted.cautions.map(w => <p class="n-let" key={w} role="status">{w}</p>)}
          {err && <p class="n-let" role="alert">{err}</p>}
          <div class="n-recept">
            <p><b>{recipe ? techniqueName(recipe.technique) : BREWER[eff.method]}</b><br /><span class="n-zacht">{BREWER[eff.method]}, {series?.status === 'running' ? 'zo groot als kop 1' : `kop van ${eff.cupG} g`}</span>{why && <span class="n-zacht n-reden">{why}</span>}</p>
            <div>{recipe && <button class="n-link" type="button" onClick={() => setSheet('stappen')}>Stappen</button>}<button class="n-link" type="button" onClick={() => setSheet('aanpassen')}>Aanpassen</button></div>
          </div>
          {recipe && <button class="n-knop" type="button" onClick={go}>Start met gieten</button>}
        </div></div>
      </div>

      {sheet === 'aanpassen' && <Aanpassen plan={plan} onClose={close} />}
      {sheet === 'stappen' && recipe && advice && (
        <Blad title={techniqueName(recipe.technique)} onClose={close}>
          <Stappen recipe={recipe} prep={prep} finishNote={finishSourceNote(finishLines(recipe), advice.uncertainty.endFrom, advice.uncertainty.endSec, advice.uncertainty.endAim)} />
        </Blad>)}
      {sheet === 'waarom' && advice && <Waarom advice={advice} notes={sorted.notes} onClose={close} />}
      {sheet === 'proef' && series && <Proef series={series} onClose={close} onSeries={() => { unlock(); void plan.startSeries(COUNT_SEC); }} onSkip={() => { plan.skipTrial(); close(); }} />}
    </div>
  );
}

const Proef = ({ series, onSeries, onSkip, onClose }: { series: TrialSeries; onSeries: () => void; onSkip: () => void; onClose: () => void }): JSX.Element => (
  <Blad title={series.status === 'running' ? `Proef, kop ${series.step} van ${series.of}` : 'Een proef om en om'} onClose={onClose}><TrialCard series={series} onSeries={onSeries} onSkip={onSkip} /></Blad>);

/** Waar het recept vandaan komt: eerst de molen (daar staat "Waarom?" bij), dan de rest, dan hoe zeker het is. */
function Waarom({ advice, notes, onClose }: { advice: Advice; notes: readonly string[]; onClose: () => void }): JSX.Element {
  const { recipe, reasons, uncertainty: u } = advice;
  const grind = reasons.filter(r => r.module === 'grind_time'), choice = reasons.filter(r => r.code.startsWith('technique.')), rest = reasons.filter(r => !grind.includes(r) && !choice.includes(r));
  const end = u.endSec;
  const sure = [
    end && `Klaar ${clock(end.lo) === clock(end.hi) ? `rond ${clock(end.lo)}` : `tussen ${clock(end.lo)} en ${clock(end.hi)}`}.`,
    u.doseG && `De dosis ligt tussen ${nl1(u.doseG.lo)} en ${nl1(u.doseG.hi)} g.`,
    u.targetTds && `De sterkte van de kop (doel-TDS) komt tussen ${nl2(u.targetTds.lo)} en ${nl2(u.targetTds.hi)} %.`
  ].filter((x): x is string => !!x);
  const list = (xs: readonly string[]): JSX.Element => <ul class="n-punten">{xs.map(x => <li key={x}>{x}</li>)}</ul>;
  return (
    <Blad title={recipe.grindClick !== null ? `Waarom klik ${recipe.grindClick}?` : 'Waarom dit recept?'} onClose={onClose}>
      {grind.length > 0 ? list(grind.map(r => r.text)) : <p>Nog geen reden bekend: na een paar koppen met deze techniek weet de app welke klik past.</p>}
      {choice.length > 0 && <><h3>Waarom {techniqueName(recipe.technique)}?</h3>{list(choice.map(r => r.text))}</>}
      {rest.length > 0 && <><h3>De rest van het recept</h3>{list(rest.map(r => r.text))}</>}
      {notes.length > 0 && <><h3>Goed om te weten</h3>{list(notes)}</>}
      {sure.length > 0 && <><h3>Hoe zeker is dit?</h3><p class="n-uitleg">Het is een schatting met een marge.</p>{list(sure)}</>}
    </Blad>
  );
}

/**
 * "Hoe was gisteren?": sterren voor je laatste kop, zonder naar Proeven te gaan. Pas na Bewaar staat het in je logboek, want met
 * scrollen raak je de sterren zo aan. Bij een proef zijn sterren alleen niet genoeg; dan verwijst de regel naar Proeven.
 */
function VorigeKop({ state }: { state: EngineState }): JSX.Element | null {
  const { store, env } = useApp();
  const { events } = useSnapshot();
  const [stars, setStars] = useState(0);
  const [saved, setSaved] = useState(() => { const id = justSaved.current; justSaved.current = null; return id; }); // deze kop is bewaard, hier of net in Proeven
  const [err, setErr] = useState(false);
  if (saved) return <Regel><span role="status">Bewaard.</span><a class="n-link" href={href('proeven', saved)}>Meer invullen</a></Regel>;
  const cup = cupToRate(cupRows(state), env.now());
  const facts = cup ? factsOf(state).cups.get(cup.id) : undefined;
  if (!cup || !facts) return null;
  const ask = askText(cup.at, env.now());
  if (isTrialCup(facts)) return <Regel><span>{ask} Deze kop hoort bij je proef.</span><a class="n-link" href={href('proeven', cup.id)}>Proeven</a></Regel>;
  const save = async (): Promise<void> => {
    const ctx = contextFor(state, events, cup.id);
    if (!ctx) return;
    setSaved(cup.id); // eerst, anders valt de regel even weg
    try { await store.append(starsOnly(env, ctx, stars as Liking)); } catch { setSaved(null); setErr(true); }
  };
  return (
    <Regel cls="sterren">
      {stars >= 1
        ? <button class="n-link" type="button" onClick={() => void save()}>{err ? 'Niet gelukt, probeer opnieuw' : `Bewaar ${formatLiking(stars)}`}</button>
        : <a class="n-stil" href={href('proeven', cup.id)}>{ask}</a>}
      <Sterren value={stars} label={`Sterren: ${ask.toLowerCase()}`} onInput={setStars} />
    </Regel>
  );
}
