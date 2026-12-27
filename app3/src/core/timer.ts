// Timer: alles wordt uit de brew.timer-gebeurtenissen en de klok afgeleid, nooit uit een lopende teller.
// Dat is wat het vergrendelen van het scherm, herladen of een tweede toestel overleefbaar maakt.

import {
  effectiveEvents, ms, s,
  type BrewTimerEvent, type CupFacts, type EngineEvent, type Recipe, type Seconds, type TimerType
} from '../../../engine3/src/index.ts';
import { newId, type Env } from './ids.ts';
import { finishLines, pourGuide, prepLines } from './gieten.ts';
import { clock, parseClock } from './brew.ts';
import { endVsBand } from './voorspelling.ts';

export type TimerStatus = 'ready' | 'running' | 'paused' | 'complete' | 'abandoned';

export function timerEventsFor(log: readonly EngineEvent[], brewId: string): BrewTimerEvent[] {
  return effectiveEvents(log).filter((e): e is BrewTimerEvent => e.kind === 'brew.timer' && e.data.brewId === brewId);
}

export type PourPhase = 'upcoming' | 'hold' | 'go';

export interface TimerView {
  readonly status: TimerStatus;
  readonly elapsedSec: number;
  /** Fase per giet. 'hold': de tijd is er, maar het bed is nog niet doorgelopen (Kasuya). */
  readonly phases: readonly PourPhase[];
  /** Laatste giet die aan de beurt is geweest (−1 = nog geen). */
  readonly current: number;
  /** Eerstvolgende giet die nog niet begonnen is. */
  readonly next: { readonly index: number; readonly inSec: number } | null;
  readonly drained: ReadonlySet<number>;
  /** Is de laatste giet doorgelopen? */
  readonly allPoured: boolean;
}

export function timerView(recipe: Recipe, events: readonly BrewTimerEvent[], nowMs: number): TimerView {
  let status: TimerStatus = 'ready';
  let anchorSec = 0;
  let anchorAt = 0;
  const drained = new Set<number>();
  for (const e of events) {
    const d = e.data;
    if (d.type === 'start' && status === 'ready') { status = 'running'; anchorSec = d.tSec; anchorAt = e.at; }
    else if (d.type === 'pause' && status === 'running') { status = 'paused'; anchorSec = d.tSec; anchorAt = e.at; }
    else if (d.type === 'resume' && status === 'paused') { status = 'running'; anchorSec = d.tSec; anchorAt = e.at; }
    else if (d.type === 'drained' && d.pourIndex !== null) drained.add(d.pourIndex);
    else if (d.type === 'drained_undo' && d.pourIndex !== null) drained.delete(d.pourIndex);
    else if (d.type === 'complete') { status = 'complete'; anchorSec = d.tSec; }
    else if (d.type === 'abandon') { status = 'abandoned'; anchorSec = d.tSec; }
  }
  const elapsedSec = status === 'running' ? anchorSec + Math.max(0, (nowMs - anchorAt) / 1000) : status === 'ready' ? 0 : anchorSec;

  const pours = recipe.pours;
  const phases: PourPhase[] = pours.map((p, i) => {
    if (status === 'ready' || elapsedSec < p.atSec) return 'upcoming';
    if (p.waitForDrain && i > 0 && !drained.has(i - 1)) return 'hold';
    return 'go';
  });
  let current = -1;
  phases.forEach((ph, i) => { if (ph === 'go') current = i; });
  const nextIdx = phases.findIndex(ph => ph === 'upcoming');
  const next = nextIdx >= 0 ? { index: nextIdx, inSec: Math.max(0, pours[nextIdx]!.atSec - elapsedSec) } : null;
  return { status, elapsedSec, phases, current, next, drained, allPoured: pours.length > 0 && drained.has(pours.length - 1) };
}

// ───────────── gebeurtenissen maken ─────────────

function ev(env: Env, brewId: string, type: TimerType, tSec: number, pourIndex: number | null, bump = 0): BrewTimerEvent {
  return { id: newId(env, 'ev'), at: ms(env.now() + bump), device: env.device, v: 1, kind: 'brew.timer', data: { brewId, type, tSec: s(Math.round(tSec * 10) / 10) as Seconds, pourIndex } };
}

/** `inSec`: de klok begint pas over zoveel seconden (aftellen vanaf Vandaag). De start ligt dan even in de toekomst; zie startsIn. */
export const startTimer = (env: Env, brewId: string, inSec = 0): BrewTimerEvent[] => [ev(env, brewId, 'start', 0, null, inSec * 1000)];
export const pauseTimer = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] => [ev(env, brewId, 'pause', tSec, null)];
export const resumeTimer = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] => [ev(env, brewId, 'resume', tSec, null)];
export const drainedTap = (env: Env, brewId: string, tSec: number, pourIndex: number): BrewTimerEvent[] => [ev(env, brewId, 'drained', tSec, pourIndex)];
export const drainedUndo = (env: Env, brewId: string, tSec: number, pourIndex: number): BrewTimerEvent[] => [ev(env, brewId, 'drained_undo', tSec, pourIndex)];
/** Laatste giet doorgelopen: doorgelopen-tik, bed droog en klaar in één tik (elk 1 ms later, zodat de volgorde vastligt). */
export const finishTimer = (env: Env, brewId: string, tSec: number, lastIndex: number): BrewTimerEvent[] => [
  ev(env, brewId, 'drained', tSec, lastIndex), ev(env, brewId, 'bed_dry', tSec, null, 1), ev(env, brewId, 'complete', tSec, null, 2)
];
/** `bumpMs`: tijdens het aftellen moet het stoppen ná de start in het logboek komen, anders begint de kop alsnog (cancelStart). */
export const abandonTimer = (env: Env, brewId: string, tSec: number, bumpMs = 0): BrewTimerEvent[] => [ev(env, brewId, 'abandon', tSec, null, bumpMs)];

/** Seconden tot de klok begint (aftellen), of 0 als hij loopt of niet gestart is. */
export function startsIn(events: readonly BrewTimerEvent[], nowMs: number): number {
  const start = events.find(e => e.data.type === 'start');
  return start ? Math.max(0, (start.at - nowMs) / 1000) : 0;
}
/** Annuleren tijdens het aftellen: 1 ms na de start, zodat de volgorde in het logboek klopt. */
export const cancelStart = (env: Env, brewId: string, startsInSec: number): BrewTimerEvent[] => abandonTimer(env, brewId, 0, Math.ceil(startsInSec * 1000) + 1);

/**
 * Wanneer elke giet echt begon, of naar verwachting begint. Wacht een giet op doorlopen, dan begint hij bij je tik als die later
 * kwam dan het schema. Zonder tik houdt hij de afstand uit het schema tot de vorige giet: begon die later, dan schuift deze mee.
 */
export function pourStarts(recipe: Recipe, events: readonly BrewTimerEvent[], v: TimerView): number[] {
  const tap = new Map<number, number>();
  for (const { data: d } of events) {
    if (d.pourIndex === null) continue;
    if (d.type === 'drained') tap.set(d.pourIndex, d.tSec); else if (d.type === 'drained_undo') tap.delete(d.pourIndex);
  }
  const out: number[] = [];
  recipe.pours.forEach((p, i) => {
    const before = recipe.pours[i - 1];
    if (!p.waitForDrain || !before) { out.push(p.atSec); return; }
    const tapped = tap.get(i - 1);
    // De tik staat op tienden afgerond in het logboek en kan dus net in de toekomst liggen; de giet begint wel meteen.
    if (tapped !== undefined) { out.push(Math.max(p.atSec, Math.min(tapped, v.elapsedSec))); return; }
    out.push(Math.max(p.atSec, out[i - 1]! + p.atSec - before.atSec, v.phases[i] === 'hold' ? v.elapsedSec : 0));
  });
  return out;
}
/**
 * Achteraf afronden (review 17 nov 2026, W2): 'klaar' op de tijd die je zelf opgeeft, gemarkeerd als geschat (review 6 dec 2026,
 * stap 3). De molen leert daar niet van; "klaar na" toont deze tijd als schatting. Werkt ook na Stop (een afgebroken kop).
 */
export const completeLate = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] =>
  [ev(env, brewId, 'complete', tSec, null), ev(env, brewId, 'end_estimated', tSec, null, 1)];

// ───────────── te laat getikt (review 6 dec 2026, stap 3) ─────────────

/** Het antwoord op "Was hij nu pas klaar?": ja, eerder (met een geschatte eindtijd) of weet ik niet. */
export const confirmEnd = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] => [ev(env, brewId, 'end_confirmed', tSec, null)];
export const estimateEnd = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] => [ev(env, brewId, 'end_estimated', tSec, null)];
export const unknownEnd = (env: Env, brewId: string, tSec: number): BrewTimerEvent[] => [ev(env, brewId, 'end_unknown', tSec, null)];

/**
 * Stop, maar de kop is gelukt en je tikte alleen te laat: klaar op de tijd van nu, met de geschatte eindtijd of 'onbekend'.
 * Er is geen doorgelopen-tik, dus de molen leert er niet van; je kunt de kop wel proeven.
 */
export function finishTooLate(env: Env, brewId: string, tSec: number, estimateSec: number | null): BrewTimerEvent[] {
  return [ev(env, brewId, 'complete', tSec, null), estimateSec !== null ? ev(env, brewId, 'end_estimated', estimateSec, null, 1) : ev(env, brewId, 'end_unknown', tSec, null, 1)];
}

/**
 * Moet de timer vragen of je te laat tikte? Alleen bij een afgeronde kop met een getikte eindtijd, een echte verwachte band
 * (onder- en bovenkant verschillen), daarna getikt, en nog niet beantwoord.
 */
export function askLateTap(cup: Pick<CupFacts, 'status' | 'endTiming' | 'endSec' | 'lastDrainSec' | 'bedDrySec' | 'planned'>): boolean {
  const b = cup.planned.expectedEndSec;
  if (cup.status !== 'complete' || cup.endTiming !== null || !b || b.hi <= b.lo || cup.endSec === null) return false;
  if (cup.lastDrainSec === null && cup.bedDrySec === null) return false;
  // Direct buiten de verwachting, met dezelfde afronding als de regel "… s later" (tot 26 dec 2026 pas vanaf 15 s erna).
  return endVsBand(b, Math.round(cup.endSec)).offSec > 0;
}

/** Een geschatte eindtijd uit het invulveld (m:ss): tussen 0:30 en de getikte tijd. Anders een foutmelding. */
export function checkEstimate(text: string, tappedSec: number): { sec: number } | { error: string } {
  const sec = parseClock(text);
  const max = Math.floor(tappedSec);
  if (sec === null || sec < 30 || sec > max) return { error: `Vul een tijd in tussen 0:30 en ${clock(max)}, bijvoorbeeld 3:30.` };
  return { sec };
}

// ───────────── per stap: wat nu, hoe lang nog, wat daarna ─────────────

export type StepKind = 'ready' | 'pour' | 'hold' | 'wait' | 'drain' | 'done';

export interface StepGuide {
  readonly kind: StepKind;
  /** Korte kop, bijvoorbeeld 'Giet 2'. */
  readonly title: string;
  /** Seconden tot het einde van deze stap, of null als dat niet vaststaat (wachten op doorlopen). */
  readonly remainingSec: number | null;
  /** 0 … 1: hoe ver deze stap is, of null. */
  readonly fraction: number | null;
  /** Wat er nu moet gebeuren. */
  readonly action: string;
  /** Wat daarna komt, of null. */
  readonly next: string | null;
  /** Welke giet het is, bijvoorbeeld 2 van 5; null buiten een giet (voor de start, klaar, afgebroken). */
  readonly progress: { readonly index: number; readonly count: number } | null;
  /** Bij een lopende giet: wat erbij moet, tot welk gewicht, en hoe (patroon en tip uit de bron; null als de bron niets noemt). Anders null. */
  readonly target: { readonly addG: number; readonly toG: number; readonly how: string | null; readonly tip: string | null } | null;
  /** Wat er na deze giet gebeurt (swirlen, roeren, ...) en de uitleg erbij. Blijft zichtbaar zolang deze giet loopt. */
  readonly after: { readonly todo: string | null; readonly detail: string | null } | null;
  /** Voor de start: wat de bron zegt dat je eerst doet (filter spoelen, kuiltje maken, ...). */
  readonly prep: readonly string[];
  /** Na de laatste giet: uitlopen, roeren voor het serveren, ... */
  readonly finish: readonly string[];
}

const g0 = (n: number): string => String(Math.round(n));

/** Staat per giet voor het gietschema in de timer (zelfde namen als de tijdlijn). */
export type PourRowState = 'past' | 'now' | 'hold' | 'next' | '';

/**
 * Staat per rij van het gietschema. Wacht een giet op doorlopen, dan zijn de gieten ervoor al gegoten ('past'):
 * de stap bovenaan gaat dan al over die wachtende giet, en het schema mag geen eerdere giet nog 'nu' noemen.
 */
export function pourStates(v: TimerView): PourRowState[] {
  const holdIdx = v.phases.indexOf('hold');
  return v.phases.map((ph, i): PourRowState => {
    if (v.status === 'complete') return 'past';
    if (ph === 'hold') return 'hold';
    if (holdIdx >= 0 && i < holdIdx) return 'past';
    if (ph === 'go' && i === v.current) return 'now';
    if (i < v.current || v.drained.has(i)) return 'past'; // gegoten, ook als het recept daar niet op doorlopen wacht
    return i === v.current + 1 ? 'next' : '';
  });
}

/**
 * Eén stap tegelijk. De stap loopt van het begin van een giet tot het begin van de volgende; bij de laatste giet loopt
 * hij naar het verwachte einde (als dat bekend is). `holdIdx` en `phases` komen uit timerView.
 */
export function stepGuide(recipe: Recipe, v: TimerView, expectedEndSec: number | null): StepGuide {
  const pours = recipe.pours;
  const last = pours.length - 1;
  const first = pours[0];
  if (v.status === 'complete') return { kind: 'done', title: 'Klaar', remainingSec: null, fraction: 1, action: 'Proef de koffie en leg vast hoe hij was.', next: null, progress: null, target: null, after: null, prep: [], finish: [] };
  if (v.status === 'abandoned') return { kind: 'done', title: 'Afgebroken', remainingSec: null, fraction: null, action: 'Dit zetsel telt niet mee voor het advies.', next: null, progress: null, target: null, after: null, prep: [], finish: [] };
  if (v.status === 'ready' || !first) {
    return { kind: 'ready', title: 'Klaar om te starten', remainingSec: null, fraction: 0,
      action: first ? `Eerste giet: ${g0(first.addG)} g.` : 'Start de timer bij het eerste water.', next: pours[1] ? `Daarna giet 2 om ${clock(pours[1].atSec)}.` : null, progress: null, target: null, after: null, prep: prepLines(recipe), finish: [] };
  }
  const t = v.elapsedSec;
  const holdIdx = v.phases.findIndex(p => p === 'hold');
  const upcoming = v.next;
  const nextPourText = (i: number): string => `giet ${i + 1}: ${g0(pours[i]!.addG)} g tot ${g0(pours[i]!.toG)} g om ${clock(pours[i]!.atSec)}`;

  if (holdIdx >= 0) {
    const p = pours[holdIdx]!;
    return { kind: 'hold', title: 'Wacht op doorlopen', remainingSec: null, fraction: null,
      action: `Tik “Doorgelopen” zodra het bed bijna droog is. Dan giet ${holdIdx + 1}: ${g0(p.addG)} g tot ${g0(p.toG)} g.`,
      next: holdIdx < last ? `Daarna ${nextPourText(holdIdx + 1)}.` : 'Daarna: laat doorlopen.', progress: { index: holdIdx + 1, count: pours.length }, target: null, after: null, prep: [], finish: [] };
  }
  if (v.current >= 0 && !v.allPoured) {
    const i = v.current;
    const p = pours[i]!;
    const pg = pourGuide(recipe, i);
    const start = p.atSec;
    const endAt = upcoming ? pours[upcoming.index]!.atSec : expectedEndSec;
    const remaining = endAt === null ? null : Math.max(0, endAt - t);
    const fraction = endAt === null || endAt <= start ? null : Math.min(1, Math.max(0, (t - start) / (endAt - start)));
    if (i === last) {
      return { kind: 'drain', title: `Giet ${i + 1}`, remainingSec: remaining, fraction,
        action: `${g0(p.addG)} g tot ${g0(p.toG)} g, daarna laten doorlopen.`, next: 'Tik “Alles doorgelopen” zodra het bed droog is.',
        progress: { index: i + 1, count: pours.length }, target: { addG: p.addG, toG: p.toG, how: pg.style, tip: pg.tip }, after: pg.after, prep: [], finish: finishLines(recipe) };
    }
    const nx = upcoming ? pours[upcoming.index]! : null;
    return { kind: 'pour', title: `Giet ${i + 1}`, remainingSec: remaining, fraction,
      action: `${g0(p.addG)} g tot ${g0(p.toG)} g${p.style === 'spiral' ? ', in spiraal' : p.style === 'circles' ? ', in rondjes' : ', in het midden'}.`,
      next: nx && upcoming ? `Hierna ${nextPourText(upcoming.index)}.` : null,
      progress: { index: i + 1, count: pours.length }, target: { addG: p.addG, toG: p.toG, how: pg.style, tip: pg.tip }, after: pg.after, prep: [], finish: [] };
  }
  if (upcoming) {
    const p = pours[upcoming.index]!;
    return { kind: 'wait', title: `Giet ${upcoming.index + 1} komt`, remainingSec: upcoming.inSec, fraction: null,
      action: `${g0(p.addG)} g tot ${g0(p.toG)} g.`, next: null, progress: { index: upcoming.index + 1, count: pours.length }, target: null, after: null, prep: [], finish: [] };
  }
  return { kind: 'drain', title: 'Laat doorlopen', remainingSec: null, fraction: null, action: 'Tik “Alles doorgelopen” als alles doorgelopen is.', next: null, progress: { index: pours.length, count: pours.length }, target: null, after: null, prep: [], finish: finishLines(recipe) };
}
