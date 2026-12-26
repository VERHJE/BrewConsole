// Waar het water, de koffie en de tuit zitten op de beelden in app3/beeld/ (gemaakt door docs/ontwerp/bron/zet3d.py).
// Alle maten zijn een deel van de breedte of hoogte van het beeld.

import v60 from '../../../beeld/v60-maten.json' with { type: 'json' };
import chemex from '../../../beeld/chemex-maten.json' with { type: 'json' };
import type { Method } from '../../../../engine3/src/index.ts';

/** Een ellips: midden (y), halve breedte en halve hoogte. */
export type Ellipse = readonly [y: number, rx: number, ry: number];
type Pt = readonly [x: number, y: number];

export interface Maten {
  readonly naam: string;
  /** Breedte gedeeld door hoogte van het beeld. */
  readonly verh: number;
  /** Midden van de kan en het filter. */
  readonly mx: number;
  /** Eén centimeter, als deel van de breedte. */
  readonly cm: number;
  /** Het vloeistofoppervlak in de kan, in het filter (binnenkant) en gezien door de buitenkant van het filter: 21 niveaus van leeg naar vol. */
  readonly kan: readonly Ellipse[];
  readonly fil: readonly Ellipse[];
  readonly buit: readonly Ellipse[];
  /** De voorste rand van het papier. */
  readonly rand: readonly Pt[];
  /** Onderkant van de zwarte band (V60) of de manchet (Chemex): daaronder zie je de kan pas. */
  readonly band: Ellipse;
  /** Punt van het filter. */
  readonly voet: number;
  /** Bovenkant van het papier, als dat boven de rand uitsteekt (Chemex). */
  readonly top?: number;
  /** Waar het water uit de ketel komt, en hoe de straal valt. */
  readonly tuit: Pt;
  readonly val: readonly Pt[];
}
/** De ketel: breedte in cm, hoogte ten opzichte van de breedte, en waar de tuit zit. */
export interface KetelMaten { readonly br: number; readonly hw: number; readonly tx: number; readonly ty: number }

export const MATEN: Readonly<Record<Method, Maten>> = { v60: v60 as unknown as Maten, chemex: chemex as unknown as Maten };
export const KETEL: KetelMaten = v60.kg;

/** e = nat filter en lege kan, f = vol, m = kan voor 42 % gevuld (het oppervlak), d = droog filter, v = veters (alleen Chemex). */
export type Laag = 'e' | 'f' | 'm' | 'd' | 'v';
export const LAGEN: Readonly<Record<Method, readonly Laag[]>> = { v60: ['e', 'f', 'm', 'd'], chemex: ['e', 'f', 'm', 'd', 'v'] };
/** Hoe vol de kan is op laag m. */
export const KAN_M = 0.42;
export const beeld = (method: Method, laag: Laag): string => `beeld/${method}-${laag}.webp`;
export const KETEL_BEELD = 'beeld/v60-k.webp';

/** De ellips op niveau n (0 = leeg, 1 = vol), tussen de 21 gemeten niveaus in. */
export function niveau(levels: readonly Ellipse[], n: number): Ellipse {
  const p = Math.max(0, Math.min(1, n)) * (levels.length - 1), i = Math.min(levels.length - 2, Math.floor(p));
  const a = levels[i]!, b = levels[i + 1]!, f = p - i;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
