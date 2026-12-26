// Een koffie die je opnieuw koopt (26 dec 2026). De zak in de app is de koffie: koppen, klik, proeven en oordeel blijven bij elkaar.
// Een nieuwe zak geeft alleen een nieuwe branddatum en een nieuwe voorraad, vanaf een kop die jij kiest (contract e3-contract-1.9).

import {
  bagIndexAt, factsOf,
  type BeanUpsertEvent, type EngineEvent, type EngineState, type EpochMs, type RetractEvent
} from '../../../engine3/src/index.ts';
import { beanRestore, daysSinceRoast, parseBagSize, parseRoastDate, stockView, type FormKey } from './beans.ts';
import { localDay } from './datum.ts';
import { newId, type Env } from './ids.ts';

export interface BagView {
  /** 1 = de eerste zak van deze koffie. */
  readonly nr: number;
  readonly open: boolean;
  /** null bij de eerste zak. */
  readonly from: number | null;
  readonly roastDate: string | null;
  readonly bagSizeG: number | null;
  readonly cups: number;
}

/** Alle gekochte zakken van deze koffie, de nieuwste eerst. */
export function bagViews(state: EngineState, beanId: string): BagView[] {
  const f = factsOf(state);
  const bean = f.beans.get(beanId);
  if (!bean) return [];
  const cups = bean.bags.map(() => 0);
  for (const id of bean.brewIds) { const c = f.cups.get(id)!; if (c.status === 'complete') cups[bagIndexAt(bean, c.at)]!++; }
  return bean.bags.map((b, i) => ({ nr: i + 1, open: i === bean.bags.length - 1, from: i === 0 ? null : b.from, roastDate: b.roastDate, bagSizeG: b.bagSizeG, cups: cups[i]! })).reverse();
}

/** Hoe oud was de koffie bij deze kop, volgens de zak waar hij uit kwam? */
export function cupAgeDays(state: EngineState, cup: { readonly beanId: string | null; readonly at: number }): number | null {
  const bean = cup.beanId ? factsOf(state).beans.get(cup.beanId) : undefined;
  return bean ? daysSinceRoast(bean.bags[bagIndexAt(bean, cup.at)]!.roastDate, localDay(cup.at)) : null;
}

/** Zoveel koppen terug kun je aanwijzen als eerste kop uit de nieuwe zak. */
export const BACK_CUPS = 8;

export interface RefillStart {
  readonly name: string;
  readonly archived: boolean;
  readonly nr: number;
  /** Meestal koop je dezelfde maat: de grootte van de zak die nu open is. */
  readonly bagSizeG: number | null;
  /** Wat er volgens de app nog in de open zak zit. */
  readonly leftG: number | null;
  /** Koppen die al uit de nieuwe zak kunnen komen, de laatste eerst; de eerste kop van de open zak hoort daar niet bij. */
  readonly cups: ReadonlyArray<{ readonly id: string; readonly at: number }>;
}

export function refillStart(state: EngineState, beanId: string): RefillStart | null {
  const f = factsOf(state);
  const bean = f.beans.get(beanId);
  if (!bean) return null;
  const last = bean.bags.length - 1;
  const cups = bean.brewIds.map(id => f.cups.get(id)!).filter(c => c.status === 'complete' && bagIndexAt(bean, c.at) === last);
  return {
    name: bean.fields.name ?? '(zonder naam)', archived: bean.archived, nr: bean.bags.length + 1, bagSizeG: bean.fields.bagSizeG ?? null,
    leftG: stockView(state, beanId).remainingG, cups: cups.slice(1).slice(-BACK_CUPS).reverse().map(c => ({ id: c.brewId, at: c.at }))
  };
}

export interface RefillInput {
  readonly roastDate: string;
  readonly bagSizeG: string;
  /** De eerste kop uit de nieuwe zak; '' = de volgende kop. */
  readonly fromCup: string;
}
export type RefillResult =
  | { readonly ok: true; readonly events: Array<BeanUpsertEvent | RetractEvent> }
  | { readonly ok: false; readonly problems: Partial<Record<Extract<FormKey, 'roastDate' | 'bagSizeG'>, string>> };

/** De gebeurtenissen voor een nieuwe zak. Een zak uit het archief komt daarbij meteen terug. */
export function refillEvents(env: Env, state: EngineState, events: readonly EngineEvent[], beanId: string, input: RefillInput): RefillResult {
  const now = env.now();
  const from = refillStart(state, beanId)?.cups.find(c => c.id === input.fromCup)?.at ?? now;
  const date = parseRoastDate(input.roastDate, now), size = parseBagSize(input.bagSizeG);
  const problems: Partial<Record<'roastDate' | 'bagSizeG', string>> = {};
  if ('problem' in date) problems.roastDate = date.problem;
  else if (date.value && date.value > localDay(from)) problems.roastDate = 'Deze datum ligt na de eerste kop die je hieronder koos.';
  if ('problem' in size) problems.bagSizeG = size.problem;
  if ('problem' in date || 'problem' in size || problems.roastDate) return { ok: false, problems };
  return {
    ok: true, events: [...beanRestore(env, events, beanId), {
      id: newId(env, 'ev'), at: now as EpochMs, device: env.device, v: 1, kind: 'bean.upsert',
      data: { beanId, fields: { roastDate: date.value, bagSizeG: size.value }, sources: { roastDate: 'user', bagSizeG: 'user' }, legacy: null, newBag: { from: from as EpochMs } }
    }]
  };
}

/** De laatste nieuwe zak weghalen: de koppen horen weer bij de vorige, met de datum en grootte die daar stonden. */
export function undoRefill(env: Env, state: EngineState, beanId: string): Array<BeanUpsertEvent | RetractEvent> {
  const bags = factsOf(state).beans.get(beanId)?.bags ?? [];
  const last = bags.at(-1), prev = bags.at(-2);
  if (!last?.eventId || !prev) return [];
  const at = env.now() as EpochMs;
  return [
    { id: newId(env, 'ev'), at, device: env.device, v: 1, kind: 'retract', data: { targetId: last.eventId, reason: 'toch geen nieuwe zak' } },
    // Een latere aanpassing (Bewerken) kan de datum van de weggehaalde zak nog bevatten.
    { id: newId(env, 'ev'), at, device: env.device, v: 1, kind: 'bean.upsert', data: { beanId, fields: { roastDate: prev.roastDate, bagSizeG: prev.bagSizeG }, sources: { roastDate: 'user', bagSizeG: 'user' }, legacy: null } }
  ];
}
