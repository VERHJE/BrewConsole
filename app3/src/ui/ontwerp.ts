// Welk ontwerp staat er aan op dit toestel: het nieuwe (standaard) of de oude schermen. Zie core/prefs.ts.

import { useEffect, useState } from 'preact/hooks';
import { DESIGN_KEY, readDesign, savePref, type DesignPref } from '../core/prefs.ts';

// In het geheugen, zodat de keuze ook geldt als de browser geen opslag toestaat (dan tot herladen).
let current: DesignPref | null = null;
const CHANGED = 'app3:ontwerp';

export function setDesign(d: DesignPref): void {
  current = d;
  savePref(localStorage, DESIGN_KEY, d);
  dispatchEvent(new Event(CHANGED));
}

export const designNow = (): DesignPref => (current ??= readDesign(localStorage));

export function useDesign(): DesignPref {
  const [design, set] = useState(designNow);
  useEffect(() => {
    const on = (): void => set(current!);
    addEventListener(CHANGED, on);
    return () => removeEventListener(CHANGED, on);
  }, []);
  return design;
}
