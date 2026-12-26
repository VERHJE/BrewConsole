// Wat er nu op het timerscherm staat (nieuw ontwerp, stap 1): één opdracht, één groot getal en wat erna komt.
//
// Bouwt op timer.ts: de staat komt uit de gebeurtenissen en de klok, hier wordt alleen gekozen wat je ziet. Anders dan stepGuide
// (de oude timer) is er onderscheid tussen gieten en wachten binnen één stap. Noemt de bron hoe lang een giet duurt, dan telt het
// scherm die seconden af. Noemt hij niets, dan staat er alleen tot welk gewicht, zonder seconden (docs/ontwerp/v60.md).

import type { BrewTimerEvent, Recipe } from '../../../engine3/src/index.ts';
import { clock } from './brew.ts';
import { finishLines, pourGuide, prepLines } from './gieten.ts';
import { expectedEnd, gramsAt, lateBy, linePoints, pictureEnd, pourSpans, type Span } from './gietlijn.ts';
import { pourStarts, type TimerView } from './timer.ts';

export type NowKind = 'ready' | 'countdown' | 'pour' | 'wait' | 'hold' | 'drain' | 'done' | 'stopped';

export interface Now {
  readonly kind: NowKind;
  /** De opdracht: "Giet in rondjes tot". */
  readonly task: string;
  /** Het grote getal, of null als er niets te tellen valt. */
  readonly big: string | null;
  /** Onder het getal: "gram, nog 12 seconden". */
  readonly under: string;
  /** Wat erna komt. */
  readonly then: string | null;
  /** Uitleg uit de bron voor dit moment, of null. */
  readonly how: string | null;
  /** Welke giet (0 = de eerste), of null. */
  readonly pour: number | null;
  /** Mag je nu op Doorgelopen tikken: 'now' = daar wacht de timer op, 'early' = het mag al. */
  readonly drainTap: 'now' | 'early' | null;
  /** Al getikt voor deze giet, dus terug te draaien. */
  readonly canUndo: boolean;
  /** De ketel komt eraan: de laatste seconden voor een giet. */
  readonly kettleSoon: boolean;
  /** De gieten op de tijdas, met de echte begintijden. */
  readonly spans: readonly Span[];
  /** Wat er op dit moment op de weegschaal hoort te staan. */
  readonly grams: number;
}

/** Zo lang na een giet staat de handeling die erbij hoort (swirlen, roeren) bovenaan; daarna blijft hij als uitleg staan. Een keuze voor het scherm. */
const AFTER_SEC = 10;
const KETTLE_SEC = 4;

const g0 = (n: number): string => String(Math.round(n));
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const seconds = (n: number): string => `${n} ${n === 1 ? 'seconde' : 'seconden'}`;
const join = (...parts: ReadonlyArray<string | null | undefined>): string | null => parts.filter(Boolean).join(' ') || null;

export function nowStep(recipe: Recipe, v: TimerView, events: readonly BrewTimerEvent[], startsInSec = 0): Now {
  const pours = recipe.pours, last = pours.length - 1, t = v.elapsedSec;
  const spans = pourSpans(recipe, pourStarts(recipe, events, v));
  const base = { then: null, how: null, pour: null, drainTap: null, canUndo: false, kettleSoon: false, spans, grams: Math.round(gramsAt(linePoints(spans, pictureEnd(recipe, spans)), t)) } as const;

  if (v.status === 'complete') return { ...base, kind: 'done', task: 'Klaar', big: clock(Math.floor(t)), under: '', then: 'Proef de koffie en leg vast hoe hij was.' };
  if (v.status === 'abandoned') return { ...base, kind: 'stopped', task: 'Gestopt', big: clock(Math.floor(t)), under: 'telt niet mee voor het advies' };
  const first = pours[0];
  const firstPour = first ? { big: g0(first.toG), under: 'gram' } : { big: null, under: 'Start de klok bij het eerste water.' };
  if (v.status === 'ready') {
    return { ...base, kind: 'ready', task: first ? 'Eerste giet tot' : 'Klaar om te starten', ...firstPour, then: 'Tik op Start als je de ketel in je hand hebt.', how: join(...prepLines(recipe)) };
  }
  if (startsInSec > 0) {
    return { ...base, kind: 'countdown', task: 'Pak je ketel', big: String(Math.ceil(startsInSec)), under: first ? `eerste giet tot ${g0(first.toG)} g` : '', how: first ? pourGuide(recipe, 0).tip : null, kettleSoon: true };
  }

  // Wacht een giet op doorlopen, dan eerst wat er nog loopt: de vorige giet afmaken, en de tijd die er volgens het schema tussen zit.
  const i = v.current, held = v.phases.indexOf('hold');
  if (held >= 0 && (held < i || t >= spans[held]!.startSec)) {
    return { ...base, kind: 'hold', grams: held > 0 ? spans[held - 1]!.toG : 0, task: 'Is het bed bijna droog?', big: null, under: 'Tik dan op Doorgelopen.', then: `Daarna gieten tot ${g0(pours[held]!.toG)} g`, how: pourGuide(recipe, held).tip, pour: held, drainTap: 'now', kettleSoon: true };
  }
  if (i < 0 || !first) return { ...base, kind: 'drain', task: 'Laat doorlopen', big: null, under: 'Tik op Alles doorgelopen als het klaar is.', drainTap: 'now' };

  const span = spans[i]!, guide = pourGuide(recipe, i), next = i < last ? pours[i + 1]! : null;
  const pouredFor = t - span.startSec, left = span.pictureSec - pouredFor;
  const after = guide.after;
  if (left > 0) {
    const straightOn = next && !next.waitForDrain && next.atSec <= span.startSec + span.pictureSec + 1;
    return {
      ...base, kind: 'pour', pour: i, big: g0(span.toG),
      task: `Giet${guide.style ? ` ${guide.style}` : ''} tot`,
      under: span.sec !== null ? `gram, nog ${seconds(Math.ceil(left))}` : i > 0 ? `gram, ${span.toG - span.fromG} g erbij` : 'gram',
      then: straightOn ? `Daarna meteen door tot ${g0(next.toG)} g`
        : after?.todo ? `Daarna: ${after.todo}`
        : next && !next.waitForDrain ? `Daarna wachten tot ${clock(next.atSec)}` : 'Daarna laten doorlopen',
      how: guide.tip
    };
  }
  const justPoured = after?.todo && -left < AFTER_SEC ? capital(after.todo) : null;
  // De uitleg begint vaak al met dezelfde handeling ("Swirl de V60 tot …"); dan niet twee keer.
  const repeats = after?.todo && after.detail?.toLowerCase().startsWith(after.todo.toLowerCase());
  const afterText = join(after?.todo && !justPoured && !repeats ? `${capital(after.todo)}.` : null, after?.detail);
  if (next) {
    // Nog niet aan de beurt: aftellen. (Is de tijd er wel maar het bed niet droog, dan is het hierboven al 'hold'.)
    const rest = Math.max(0, Math.ceil(spans[i + 1]!.startSec - t)), tapped = v.drained.has(i);
    return {
      ...base, kind: 'wait', pour: i, big: rest > 99 ? clock(rest) : String(rest),
      task: justPoured ?? (next.waitForDrain && !tapped ? 'Laat doorlopen' : 'Wacht'),
      under: `${rest > 99 ? 'minuten' : rest === 1 ? 'seconde' : 'seconden'} tot giet ${i + 2}`, then: `Daarna gieten tot ${g0(next.toG)} g`, how: afterText,
      drainTap: next.waitForDrain && !tapped ? 'early' : null, canUndo: tapped, kettleSoon: rest <= KETTLE_SEC
    };
  }
  // Na de laatste giet: aftellen naar het midden van de verwachting, en vanaf de onderkant ervan vragen om te kijken.
  const late0 = lateBy(recipe, spans), b = recipe.expectedEndSec, band = b && { lo: b.lo + late0, hi: b.hi + late0 };
  const end = expectedEnd(recipe, spans), rest = end === null ? null : Math.ceil(end - t);
  const wide = band && band.hi > band.lo ? band : null;
  const inBand = band !== null && t >= band.lo, late = band !== null && t > band.hi;
  const counting = rest !== null && rest > 0;
  return {
    ...base, kind: 'drain', pour: i, big: counting ? clock(rest) : null, drainTap: 'now',
    task: justPoured ?? (inBand ? 'Is het bed droog?' : 'Laat doorlopen'),
    under: late ? 'Later dan verwacht. Tik zodra het bed droog is.'
      : counting ? 'nog te gaan, ongeveer'
      : wide ? `Verwacht klaar tussen ${clock(wide.lo)} en ${clock(wide.hi)}.` : 'Tik zodra het bed droog is.',
    then: null, how: join(afterText, ...finishLines(recipe))
  };
}

/** Wat de stem zegt als dit moment begint; null = niets. */
export function spoken(n: Now): string | null {
  switch (n.kind) {
    case 'pour': return `${n.task} ${n.big} gram.`;
    case 'wait': return n.task === 'Wacht' ? `Wacht. ${n.then}.` : `${n.task}. ${n.then}.`;
    case 'hold': return `${n.task} ${n.under}`;
    case 'drain': return `${n.task}${n.task.endsWith('?') ? '' : '.'}`;
    case 'done': return 'Klaar.';
    default: return null;
  }
}
