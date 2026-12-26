// Wat Vandaag vraagt over je laatste kop (nieuw ontwerp, stap 1): hoogstens één vraag, over de nieuwste kop die nog niet geproefd is.
// Zuiver: rijen en klok van buiten.

import { localDay } from './datum.ts';
import { isToTaste, type CupRow } from './insights.ts';

/** De nieuwste afgeronde kop die nog op proeven wacht, of null. Is een nieuwere kop al geproefd, dan vraagt Vandaag niets meer. */
export function cupToRate(rows: readonly CupRow[], now: number): CupRow | null {
  const done = rows.filter(r => r.status === 'complete');
  if (done.length === 0) return null;
  const last = done.reduce((a, b) => (b.at > a.at ? b : a));
  return isToTaste(last, now) ? last : null;
}

const DAY = 86_400_000;
const WEEKDAY = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

const daysAgo = (at: number, now: number): number => Math.round((Date.parse(localDay(now)) - Date.parse(localDay(at))) / DAY);

/** De dag van een kop zoals je hem zou noemen: "vandaag", "gisteren", "zondag" of "3 okt". */
export function dayText(at: number, now: number): string {
  const days = daysAgo(at, now);
  if (days <= 0) return 'vandaag';
  if (days === 1) return 'gisteren';
  const d = new Date(at);
  return days < 7 ? WEEKDAY[d.getDay()]! : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) });
}

/** "Hoe was gisteren?", "Hoe was zondag?" of, bij een kop van vandaag, "Hoe was je kop?". */
export function askText(at: number, now: number): string {
  const days = daysAgo(at, now);
  if (days <= 0) return 'Hoe was je kop?';
  if (days === 1) return 'Hoe was gisteren?';
  return days < 7 ? `Hoe was ${WEEKDAY[new Date(at).getDay()]}?` : 'Hoe was je vorige kop?';
}
