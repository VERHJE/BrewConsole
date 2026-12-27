// Het logboek: hoe een kop heet en welke gestopte koppen je nog kunt afronden. Gedeeld door het oude en het nieuwe scherm. Zuiver.

import { factsOf, type EngineState } from '../../../engine3/src/index.ts';
import { isStale, techniqueName } from './brew.ts';

export const STATUS: Record<string, string> = { planned: 'Niet gestart', brewing: 'Bezig', complete: 'Klaar', abandoned: 'Afgebroken' };
/** 'Bezig' of 'Niet gestart' bij een zetsel van dagen geleden is misleidend: dat is nooit afgerond. */
export const statusText = (status: string, atMs: number, nowMs: number): string => ((status === 'planned' || status === 'brewing') && isStale(atMs, nowMs) ? 'Niet afgerond' : STATUS[status] ?? status);
export const BREWER_SHORT = { v60: 'V60', chemex: 'Chemex' } as const;

/**
 * Review 6 dec 2026, stap 3: koppen die met Stop zijn afgebroken nadat ze een minuut liepen, van de laatste 14 dagen. Vaak tikte
 * je alleen te laat; zo kun je ze nog afronden en proeven. Annuleren voor de start (op 0 s) of meteen stoppen telt niet.
 */
export function stoppedCups(state: EngineState, nowMs: number): { id: string; at: number; name: string; stopSec: number }[] {
  const f = factsOf(state);
  return [...f.abandoned.values()]
    .filter(c => c.startedAtSec !== null && c.endSec !== null && c.endSec >= 60 && nowMs - c.at <= 14 * 86_400_000)
    .sort((a, b) => b.at - a.at)
    .map(c => ({ id: c.brewId, at: c.at, name: (c.beanId ? f.beans.get(c.beanId)?.fields.name : null) ?? techniqueName(c.technique), stopSec: c.endSec! }));
}
