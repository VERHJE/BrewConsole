// Wat elke timer nodig heeft, los van hoe hij eruitziet: de klok, het scherm aanhouden en de signalen.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Recipe } from '../../../engine3/src/index.ts';
import { cueFor, endPhaseOf, readCuePrefs, type CueState, type EndPhase } from '../core/cues.ts';
import { stepGuide, type TimerView } from '../core/timer.ts';
import { playCue, unlockAudio } from './cues.ts';

export function useTicker(active: boolean): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick(t => t + 1), 200);
    return () => clearInterval(id);
  }, [active]);
}

/** Houdt het scherm aan zolang het zetsel loopt (waar de browser dat toestaat). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let lock: { release(): Promise<void> } | null = null;
    let gone = false;
    const take = async (): Promise<void> => {
      try { lock = (await (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen')) ?? null; } catch { lock = null; }
      if (gone) void lock?.release();
    };
    void take();
    const onVis = (): void => { if (document.visibilityState === 'visible') void take(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { gone = true; document.removeEventListener('visibilitychange', onVis); void lock?.release(); };
  }, [active]);
}

/**
 * Signalen (geluid en trillen) bij een giet, een wacht-op-doorlopen, de laatste drie seconden voor een giet en het einde.
 * `startsInSec` > 0: er wordt nog afgeteld naar de start; dat klinkt als de laatste seconden voor een giet.
 * Geeft terug waar het zetsel staat ten opzichte van de verwachte eindtijd (na de laatste giet).
 */
export function useCues(recipe: Recipe | undefined, view: TimerView | null, startsInSec = 0): EndPhase | null {
  const prev = useRef<CueState | null>(null);
  const guide = recipe && view ? stepGuide(recipe, view, recipe.expectedEndSec?.mid ?? null) : null;
  // Na de laatste giet: voor, in of na de verwachte eindtijd (review 6 dec 2026, stap 3: een seintje om te kijken of het bed droog is).
  const endPhase = recipe && view && view.status === 'running' && guide?.kind === 'drain' && view.current === recipe.pours.length - 1
    ? endPhaseOf(view.elapsedSec, recipe.expectedEndSec) : null;
  const now: CueState | null = !view || !guide ? null
    : startsInSec > 0 ? { status: view.status, phaseKey: 'aftellen', kind: 'wait', remainingSec: startsInSec, endPhase: null }
    : { status: view.status, phaseKey: view.phases.join(','), kind: guide.kind, remainingSec: guide.remainingSec, endPhase };
  useEffect(() => {
    if (!now) return;
    const cue = cueFor(prev.current, now);
    prev.current = now;
    if (cue) playCue(cue, readCuePrefs(localStorage));
  });
  // Een AudioContext start pas na een tik; na herladen midden in een zetsel is de eerste tik op het scherm genoeg.
  useEffect(() => {
    const once = (): void => unlockAudio();
    document.addEventListener('pointerdown', once, { once: true });
    return () => document.removeEventListener('pointerdown', once);
  }, []);
  return endPhase;
}
