import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { factsOf, mixLabel, seriesStepOf, type BrewTimerEvent, type CupFacts, type Recipe } from '../../../../engine3/src/index.ts';
import { clock, grinderTurnLine, techniqueName } from '../../core/brew.ts';
import { VOICE_KEY, readVoice, saveCuePref } from '../../core/cues.ts';
import { prepLines } from '../../core/gieten.ts';
import { PICTURE_EMPTY, PICTURE_FULL, pictureAt } from '../../core/gietlijn.ts';
import { nowStep, spoken, type Now } from '../../core/nu.ts';
import { href } from '../../core/router.ts';
import {
  abandonTimer, askLateTap, cancelStart, drainedTap, drainedUndo, finishTimer, finishTooLate, pauseTimer, pourStates, resumeTimer, startTimer, startsIn,
  timerEventsFor, timerView, type TimerView
} from '../../core/timer.ts';
import { endCheckText, endTimingText, endVsBand } from '../../core/voorspelling.ts';
import { hush, say, unlockAudio, unlockVoice } from '../cues.ts';
import { EndEstimate, LateTapCard } from '../eindtijd.tsx';
import { useApp, useSnapshot } from '../store-context.tsx';
import { useCues, useTicker, useWakeLock } from '../timer-hooks.ts';
import { Blad } from './Blad.tsx';
import { Gietlijn } from './Gietlijn.tsx';
import { Stappen } from './Stappen.tsx';
import { TekenPauze, TekenStem, TekenStil, TekenStop, TekenVerder } from './tekens.tsx';
import { Toneel } from './Toneel.tsx';

/** Leest voor wat er verandert, als de stem aan staat: bij een nieuwe stap, niet bij elke seconde. */
function useVoice(now: Now | null, active: boolean): readonly [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => readVoice(localStorage));
  const text = now && active ? spoken(now) : null;
  const key = text === null ? null : `${now!.kind}-${now!.pour}-${now!.kind === 'drain' ? now!.task : ''}`;
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (key === last.current) return;
    last.current = key;
    if (on && text) say(text);
  }, [key, on]);
  useEffect(() => hush, []);
  return [on, next => {
    saveCuePref(localStorage, VOICE_KEY, next); setOn(next);
    if (next) say(text ?? 'Ik lees de stappen voor.'); else hush();
  }];
}

export function Timer({ brewId }: { brewId: string }): JSX.Element {
  const { env } = useApp();
  const { state, events } = useSnapshot();
  const facts = factsOf(state), cup = facts.cups.get(brewId) ?? facts.abandoned.get(brewId);
  const recipe = cup?.planned, mine = timerEventsFor(events, brewId), at = env.now();
  const view = recipe ? timerView(recipe, mine, at) : null;
  const countdown = view?.status === 'running' ? startsIn(mine, at) : 0;
  const now = recipe && view ? nowStep(recipe, view, mine, countdown) : null;
  useTicker(view?.status === 'running');
  useWakeLock(view?.status === 'running' || view?.status === 'paused');
  useCues(recipe, view, countdown);
  const voice = useVoice(now, view?.status === 'running');
  if (!cup || !recipe || !view || !now) return <section class="n-los"><h1 class="n-titel">Deze kop is niet gevonden</h1><p><a class="n-knop" href={href('zetten')}>Naar Vandaag</a></p></section>;
  return <Loopt key={brewId} brewId={brewId} cup={cup} recipe={recipe} view={view} now={now} countdown={countdown} voice={voice} log={mine} />;
}

function Loopt({ brewId, cup, recipe, view, now, countdown, voice: [voiceOn, setVoice], log }: {
  brewId: string; cup: CupFacts; recipe: Recipe; view: TimerView; now: Now; countdown: number; voice: readonly [boolean, (on: boolean) => void]; log: readonly BrewTimerEvent[];
}): JSX.Element {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const [sheet, setSheet] = useState<'stappen' | 'stop' | 'laat' | null>(null);
  const [err, setErr] = useState('');
  const { kind } = now, { status } = view, t = view.elapsedSec, last = recipe.pours.length - 1, count = recipe.pours.length;
  // Tikte je veel later dan verwacht, dan komt de vraag of dat klopt meteen; sluit je hem, dan blijft hij onder de tijd staan.
  const ask = kind === 'done' && askLateTap(cup), before = useRef(kind);
  useEffect(() => { if (before.current !== 'done' && ask) setSheet('laat'); before.current = kind; }, [kind, ask]);
  const send = (evs: BrewTimerEvent[]): void => { setErr(''); void store.append(evs).catch((e: Error) => setErr(`Opslaan is mislukt: ${e.message}`)); };
  const start = (): void => { unlockAudio(); unlockVoice('Start.'); send(startTimer(env, brewId)); };
  const leave = (evs: BrewTimerEvent[]): void => { send(evs); location.hash = href('zetten'); };

  const step = seriesStepOf(factsOf(state), brewId), waterLine = step?.lever === 'water' && cup.water ? `Water: ${mixLabel(cup.water)}.` : null;
  const prep = [grinderTurnLine(state, recipe.grindClick, brewId), waterLine, ...prepLines(recipe)].filter((x): x is string => !!x);
  // Vóór de start staat hier alles wat je eerst doet; daarna de uitleg uit de bron bij deze stap.
  const how = kind === 'ready' ? prep.join(' ') || null : now.how;
  const place = status === 'paused' ? 'Pauze' : kind === 'ready' || kind === 'countdown' ? (step ? `Proef, kop ${step.step} van ${step.of}` : techniqueName(recipe.technique))
    : now.pour !== null ? `Giet ${now.pour + 1} van ${count}` : techniqueName(recipe.technique);
  const over = kind === 'done' || kind === 'stopped';
  const picture = kind === 'done' ? { ...PICTURE_FULL, freeG: 0, filter: 0 } : kind === 'ready' || kind === 'countdown' ? PICTURE_EMPTY : pictureAt(recipe, now.spans, t);
  const estimated = cup.endTiming === 'estimated' && cup.endSec !== null, shown = estimated ? cup.endSec! : t;
  const finish = (): void => send(finishTimer(env, brewId, t, last));

  const pause = status === 'paused'
    ? <button key="p" class="n-glasknop" type="button" onClick={() => { unlockAudio(); unlockVoice('Verder.'); send(resumeTimer(env, brewId, t)); }}><TekenVerder />Verder</button>
    : <button key="p" class="n-glasknop" type="button" onClick={() => send(pauseTimer(env, brewId, t))}><TekenPauze />Pauze</button>;
  const stop = <button key="s" class="n-glasknop" type="button" onClick={() => setSheet('stop')}><TekenStop />Stop</button>;
  const speak = <button key="v" class="n-glasknop" type="button" aria-pressed={voiceOn} onClick={() => setVoice(!voiceOn)}>{voiceOn ? <TekenStem /> : <TekenStil />}Stem {voiceOn ? 'aan' : 'uit'}</button>;
  const drained = (label: string, onClick: () => void, main = true): JSX.Element => <button key="d" class={main ? 'n-knop' : 'n-glasknop'} type="button" onClick={onClick}>{label}</button>;

  const buttons = kind === 'ready' ? <div class="n-rij twee"><button class="n-knop" type="button" onClick={start}>Start</button><button class="n-glasknop" type="button" onClick={() => leave(abandonTimer(env, brewId, 0))}>Annuleren</button></div>
    : kind === 'countdown' ? <div class="n-rij een"><button class="n-glasknop" type="button" onClick={() => leave(cancelStart(env, brewId, countdown))}>Annuleren</button></div>
    : kind === 'done' ? <div class="n-rij twee"><a class="n-knop" href={href('proeven', brewId)}>Proeven</a><a class="n-glasknop" href={href('zetten')}>Later</a></div>
    : kind === 'stopped' ? <div class="n-rij een"><a class="n-knop" href={href('zetten')}>Naar Vandaag</a></div>
    : status === 'paused' ? <div class="n-rij twee">{pause}{stop}</div>
    : now.drainTap === 'now' ? <div class="n-rij twee">{drained('Doorgelopen', kind === 'hold' ? () => send(drainedTap(env, brewId, t, now.pour! - 1)) : finish)}{stop}</div>
    : now.drainTap === 'early' ? <div class="n-rij">{pause}{drained('Al droog', () => send(drainedTap(env, brewId, t, now.pour!)), false)}{stop}</div>
    : now.canUndo ? <div class="n-rij">{pause}{drained('Toch niet droog', () => send(drainedUndo(env, brewId, t, now.pour!)), false)}{stop}</div>
    : <div class="n-rij">{pause}{speak}{stop}</div>;

  return (
    <section class={`n-timer k-${kind}`} aria-label="Timer">
      <p class="sr-only" role="status">{status === 'paused' ? 'Pauze' : over ? now.task : `${now.task}${kind === 'pour' || kind === 'ready' ? ` ${now.big} gram` : ''}`}</p>
      <Toneel method={recipe.method} picture={picture} kettle className={status !== 'running' ? '' : kind === 'pour' ? 'giet' : now.kettleSoon ? 'bijna' : ''}>
        <div class="n-tekst">
          <div class="n-nu" data-vrij="beeld">
            <h1 class={over || now.big === null ? 'n-doe vraag' : 'n-doe'}>{now.task}</h1>
            {!over && now.big !== null && <p class={now.big.length > 3 ? 'n-getal n-groot lang' : 'n-getal n-groot'}>{now.big}</p>}
            {!over && <p class="n-onder">{now.under}</p>}
          </div>
          <div class="n-tijd-nu" data-vrij="ketel">
            <p class="n-getal n-klok" role="timer" aria-label={`Totale tijd ${clock(Math.floor(shown))}`}>{estimated ? '~' : ''}{clock(Math.floor(shown))}</p>
            <p class="n-zacht">{place}</p>
          </div>
        </div>
      </Toneel>
      <div class="n-land">
        <Gietlijn recipe={recipe} spans={now.spans} now={kind === 'ready' || kind === 'countdown' ? { sec: 0, grams: 0 } : { sec: t, grams: now.grams }} />
        <div class="n-voet"><div class="n-in">
          {over
            ? <Afloop cup={cup} recipe={recipe} view={view} stopped={kind === 'stopped'} onAsk={ask ? () => setSheet('laat') : null} />
            : (
              <button class="n-straks" type="button" onClick={() => setSheet('stappen')}>
                {now.then && <b>{now.then}</b>}
                <span class={now.then ? 'n-hoe' : 'n-hoe ruim'}>{how ?? 'Bekijk alle stappen'}</span>
              </button>)}
          {err && <p class="n-let" role="alert">{err}</p>}
          {buttons}
        </div></div>
      </div>
      {sheet === 'stappen' && !over && <Blad title={techniqueName(recipe.technique)} onClose={() => setSheet(null)}><Stappen recipe={recipe} prep={prep} states={status === 'ready' ? [] : pourStates(view)} /></Blad>}
      {sheet === 'laat' && ask && <Blad title="Later klaar dan verwacht" closeLabel="Straks" onClose={() => setSheet(null)}><LateTapCard cup={cup} bare /></Blad>}
      {sheet === 'stop' && !over && (
        <Stoppen late={view.current === last} t={t} recipe={recipe} onClose={() => setSheet(null)}
          onPause={status === 'running' && now.drainTap === 'now' ? () => { setSheet(null); send(pauseTimer(env, brewId, t)); } : null}
          onAbandon={() => send(abandonTimer(env, brewId, t))} onLate={sec => send(finishTooLate(env, brewId, t, sec))} />)}
    </section>
  );
}

/** Na afloop: hoe de tijd zich verhield tot de verwachting, en zo nodig de vraag of je te laat tikte. */
function Afloop({ cup, recipe, view, stopped, onAsk }: { cup: CupFacts; recipe: Recipe; view: TimerView; stopped: boolean; onAsk: (() => void) | null }): JSX.Element {
  if (stopped) {
    return (
      <div class="n-afloop"><p>Deze kop telt niet mee voor het advies.</p>
        {view.elapsedSec >= 60 && <p class="n-zacht">Was hij wel gezet en tikte je alleen te laat? <a class="n-link" href={href('logboek', cup.brewId)}>Rond hem in het logboek alsnog af</a></p>}
      </div>);
  }
  const b = recipe.expectedEndSec, note = endTimingText(cup), check = b && b.hi > b.lo ? endVsBand(b, Math.round(view.elapsedSec)) : null;
  return (
    <div class="n-afloop">
      {note ? <p>{note}</p> : check && <p>{endCheckText(check).replace(/^./, c => c.toUpperCase()).replace(' · ', ', ')}.</p>}
      {onAsk ? <p class="n-zacht">Was hij echt pas toen klaar? <button class="n-link" type="button" onClick={onAsk}>Tijd controleren</button></p> : <p class="n-zacht">Proef de koffie en leg vast hoe hij was.</p>}
    </div>
  );
}

/** Stoppen. Na de laatste giet is "te laat getikt" vaker de reden dan een mislukte kop (review 6 dec 2026, stap 3). */
function Stoppen({ late, t, recipe, onClose, onPause, onAbandon, onLate }: { late: boolean; t: number; recipe: Recipe; onClose: () => void; onPause: (() => void) | null; onAbandon: () => void; onLate: (sec: number | null) => void }): JSX.Element {
  const [estimate, setEstimate] = useState(false);
  return (
    <Blad title="Stoppen?" closeLabel="Terug" onClose={onClose}>
      <p>{late ? 'Is de kop wel gezet en tikte je alleen te laat?' : 'De kop telt dan niet mee voor het advies.'}</p>
      {estimate
        ? <EndEstimate id="stopest" tappedSec={t} band={recipe.expectedEndSec} saveLabel="Opslaan en afronden" onSave={onLate} onUnknown={() => onLate(null)} />
        : (
          <div class="n-stapel">
            {late && <button class="n-knop" type="button" onClick={() => setEstimate(true)}>Gelukt, ik tikte te laat</button>}
            <button class={late ? 'n-glasknop' : 'n-knop'} type="button" onClick={onAbandon}>Echt stoppen</button>
            {onPause && <button class="n-glasknop" type="button" onClick={onPause}>Pauze</button>}
          </div>)}
      {late && <p class="n-uitleg">Echt stoppen: de kop telt dan niet mee voor het advies.</p>}
    </Blad>
  );
}
