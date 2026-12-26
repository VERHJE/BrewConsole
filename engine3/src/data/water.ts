// Water voor filterkoffie: richtwaarden en mengen met gedemineraliseerd water (review 6 dec 2026, stap 2).
//
// Alkaliniteit buffert de zuren uit de koffie: hoe hoger, hoe minder zuur de kop (BWT, Café Europa winter 2016,
// https://www.bwt.com/en/-/media/bwt/global-data/documents/literatur-pou-ps/reprint_cafe-eu_winter_2016_22-26.pdf).
// Een getraind panel proefde dat ook: waterstofcarbonaat dempt zuur en fruit, hardheid alleen bijna niet (Rune e.a. 2026,
// https://doi.org/10.1111/1750-3841.71434; één koffie, French press).
// De SCA(A) mikt op ongeveer 40 mg/L als CaCO3 (https://cdn.shopify.com/s/files/1/0561/9102/5336/files/water-standards.pdf).
// De banden hieronder stonden al in de app (core/settings.ts) en komen nu hier vandaan, zodat de engine en de app dezelfde
// gebruiken. Water verandert geen receptgetal: er is geen gevalideerde omrekening naar temperatuur of maling. Het kan wel een
// proef om en om worden (kraanwater tegen een mengsel), en die beslist.

import type { WaterMix } from '../types.ts';

/** Waterstofcarbonaat (HCO3) naar alkaliniteit als CaCO3: stoichiometrisch (SCA 310-2021). */
export const HCO3_TO_CACO3 = 0.82;
/** Hardheid als CaCO3 (mg/L). */
export const SCA_HARDNESS = { low: 50, high: 175 } as const;
/** Alkaliniteit als CaCO3 (mg/L). */
export const SCA_ALKALINITY = { low: 40, high: 70 } as const;

export const TAP_ONLY: WaterMix = { tapParts: 1, demiParts: 0 };
/** De mengsels die de app aanbiedt, van weinig naar veel demiwater. */
export const WATER_MIXES: readonly WaterMix[] = [TAP_ONLY, { tapParts: 2, demiParts: 1 }, { tapParts: 1, demiParts: 1 }, { tapParts: 1, demiParts: 2 }];

export const sameMix = (a: WaterMix | null | undefined, b: WaterMix | null | undefined): boolean =>
  (a ?? TAP_ONLY).tapParts * (b ?? TAP_ONLY).demiParts === (b ?? TAP_ONLY).tapParts * (a ?? TAP_ONLY).demiParts;

/** Deel kraanwater in het mengsel. */
export const tapShare = (m: WaterMix | null | undefined): number => { const x = m ?? TAP_ONLY; return x.tapParts / (x.tapParts + x.demiParts); };

/** "1 deel kraan, 1 deel demiwater" of "puur kraanwater". */
export function mixLabel(m: WaterMix | null | undefined): string {
  const x = m ?? TAP_ONLY;
  if (x.demiParts === 0) return 'puur kraanwater';
  return `${x.tapParts} ${x.tapParts === 1 ? 'deel' : 'delen'} kraan, ${x.demiParts} ${x.demiParts === 1 ? 'deel' : 'delen'} demiwater`;
}

/** Korte sleutel voor in een proef-id: "1-1". */
export const mixKey = (m: WaterMix): string => `${m.tapParts}-${m.demiParts}`;
export function parseMixKey(k: string): WaterMix | null {
  const m = /^(\d+)-(\d+)$/.exec(k);
  return m ? { tapParts: Number(m[1]), demiParts: Number(m[2]) } : null;
}

/** Alkaliniteit en hardheid van een mengsel, uit de waarden van het kraanwater. */
export function mixed(tap: { alkalinityCaCO3: number | null; hardnessMgL: number | null }, m: WaterMix | null | undefined): { alkalinityCaCO3: number | null; hardnessMgL: number | null } {
  const s = tapShare(m);
  return { alkalinityCaCO3: tap.alkalinityCaCO3 === null ? null : tap.alkalinityCaCO3 * s, hardnessMgL: tap.hardnessMgL === null ? null : tap.hardnessMgL * s };
}

/** Waar de SCA(A) op mikt: alkaliniteit "at or near" 40 mg/L als CaCO3. */
export const SCA_ALKALINITY_TARGET = 40;

/**
 * Het mengsel om tegen het huidige water te proeven: met meer demiwater, de alkaliniteit binnen de richtwaarde en de hardheid
 * (als bekend) niet eronder; daarvan het mengsel dat het dichtst bij de 40 van de SCA komt (een duidelijk verschil maakt de
 * proef ook beter te proeven). Null als het huidige water al goed is, als er geen mengsel past, of als de alkaliniteit onbekend is.
 */
export function waterTrialMix(tap: { alkalinityCaCO3: number | null; hardnessMgL: number | null }, current: WaterMix | null | undefined): WaterMix | null {
  const now = mixed(tap, current);
  if (now.alkalinityCaCO3 === null || now.alkalinityCaCO3 <= SCA_ALKALINITY.high) return null;
  const share = tapShare(current);
  let best: { m: WaterMix; d: number } | null = null;
  for (const m of WATER_MIXES) {
    if (tapShare(m) >= share) continue;
    const r = mixed(tap, m);
    if (r.alkalinityCaCO3 === null || r.alkalinityCaCO3 > SCA_ALKALINITY.high || (r.hardnessMgL !== null && r.hardnessMgL < SCA_HARDNESS.low)) continue;
    const d = Math.abs(r.alkalinityCaCO3 - SCA_ALKALINITY_TARGET);
    if (!best || d < best.d) best = { m, d };
  }
  return best?.m ?? null;
}
