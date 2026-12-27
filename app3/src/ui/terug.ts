// Waar je vandaan komt: voor "Terug" op een zak of een kop, en om een lijst weer te tonen zoals je hem verliet. Alleen in het geheugen.

import { parseRoute } from '../core/router.ts';

const visited: string[] = [];
let place: { readonly hash: string; readonly y: number } | null = null;
let returned = false;

const isList = (hash: string): boolean => { const p = parseRoute(hash).parts; return p.length === 1 && (p[0] === 'zakken' || p[0] === 'logboek' || p[0] === 'meer'); };

/** Bij elke wissel van scherm. Geeft terug hoe ver het nieuwe scherm gerold moet staan. */
export function leave(from: string, to: string, y: number): number {
  visited.push(from);
  if (visited.length > 40) visited.shift();
  if (isList(from)) place = { hash: from, y };
  // Alleen wie uit een zak, kop of instelling terugkomt vindt de lijst zoals hij was; via het menu begint hij bovenaan.
  returned = isList(to) && place?.hash === to && parseRoute(from).parts.length > 1;
  return returned ? place!.y : 0;
}

/** Kom je in deze lijst terug vanuit een zak of kop? Dan staat ook je zoektekst er nog. */
export const cameBack = (): boolean => returned;

/** Het laatste scherm waar `fits` voor geldt, of `fallback`. */
export function backTo(fits: (parts: readonly string[]) => boolean, fallback: string): string {
  for (let i = visited.length - 1; i >= 0; i--) if (fits(parseRoute(visited[i]!).parts)) return visited[i]!;
  return fallback;
}
