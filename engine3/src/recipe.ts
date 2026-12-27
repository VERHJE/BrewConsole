// Engine 3 · stap 2 · van techniek en hoeveelheden naar een gietschema.
//
// Zuiver: techniekdata + dosis + water (+ branding) in, Recipe + meldingen uit.
// Regels:
//   - Bij de referentiehoeveelheid van de bron komt precies het brongetal terug (test).
//   - Gietmomenten blijven bij elke hoeveelheid gelijk (besluit Jelle); de hoeveelheden schalen.
//   - Kasuya: eerste 40 % in twee gieten, de rest in drie gelijke delen. De verdeling van de eerste
//     40 % is een parameter (Hario 50+70 ≈ 0,417; Gota 40+80 = 0,333 zoeter, 80+40 = 0,667 helderder).
//   - Overige technieken: de bron geeft geen schaalregel (Hoffmann: verhouding), dus de hoeveelheden
//     schalen op verhouding met het water. Dat is een aanname en staat in `warnings`.
//   - Niets verzinnen: waar de bron geen temperatuur of einde noemt, blijft het null of een gemarkeerde terugval.

import { TECHNIQUE_BY_ID, fitsMethod, type TechniqueDef } from './data/techniques.ts';
import { LOWER_EXTRACTION } from './data/goal.ts';
import type { Method, Pour, Recipe, RoastLevel, TechniqueId } from './types.ts';
import type { Band, Celsius, Clicks, Grams, Seconds } from './units.ts';

export interface RecipeInput {
  readonly technique: TechniqueId;
  readonly method: Method;
  readonly doseG: number;
  /** Water door het bed (zonder bypass). */
  readonly waterG: number;
  readonly bypassG?: number;
  readonly roast?: RoastLevel | null;
  /** Aandeel van de eerste giet in de eerste 40 % (alleen Kasuya). Standaard: Hario-voorbeeld 50 + 70. */
  readonly kasuyaFirstPourShare?: number | null;
  readonly grindClick?: Clicks | null;
  /** Lagere extractie voor het doel helder en fris: het doel voor het einde schuift een klik naar voren. */
  readonly lowerExtraction?: boolean;
  /** Je eigen doorloop na de laatste giet tegenover die van de maker (ln), geleerd uit je sterren (taste-time.ts). */
  readonly endShiftLn?: number;
}

export interface RecipeBuild {
  readonly recipe: Recipe;
  /** Meldingen voor de gebruiker/engine: aannames, plaatshouders, niet-bronconforme situaties. */
  readonly warnings: readonly string[];
  /** Waar de temperatuur vandaan komt (voor de uitleg). */
  readonly tempSource: string | null;
}

export class RecipeError extends Error {
  readonly code: 'no_schedule' | 'bad_input';
  constructor(code: RecipeError['code'], message: string) { super(message); this.name = 'RecipeError'; this.code = code; }
}

/** Een 6-kops Chemex houdt 30 oz (885 ml); boven dit water komt het niveau te dicht bij de rand (aanname, klasse C). */
export const CHEMEX_6CUP_SAFE_WATER_G = 800;

/**
 * Grootste enkele giet in de V60 02 die een bron niet over minuten uitsmeert: Hoffmann Ultimate V60 giet van 60 naar 300 g (240 g).
 * Wendelboe giet in zijn eigen recept 300 g (200 → 500 g), maar over 2 tot 2,5 minuut; een techniek mag daarom altijd zo veel
 * gieten als haar eigen bron doet. Een grotere giet (bijvoorbeeld Hedrick One and Done bij een kop van 420 g: 289 g, waar de bron
 * 15 g op 225 g geeft) kan tot de rand komen. Niet gemeten, daarom een waarschuwing en geen grens (besluit Jelle 18 nov 2026).
 */
export const V60_MAX_SINGLE_POUR_G = 240;

/** Melding als de eindtijd bij een andere hoeveelheid dan de bron nog uit de bron komt. Het advies haalt hem weg zodra de engine de
 *  eindtijd uit eigen koppen leert (engine.ts; review 28 nov 2026, R4: eerst bleef hij dan ten onrechte staan). */
export const END_NOT_LEARNED_NOTE = 'Het einde bij deze hoeveelheid is nog niet uit eigen zetsels geleerd; de band komt uit de bron.';

/** Laagste dosis in de 6-kops-bronnen (Ox Coffee 22 g, Howell 25 g): daaronder wordt het bed dun (Rao: kans op kanalen en astringentie). Aanname. */
export const CHEMEX_THIN_BED_G = 22;
/** Boven deze dosis wordt het bed diep (Gagné: dieper dan 4 tot 5 cm geeft problemen); de bronnen gaan tot 57 g. Aanname. */
export const CHEMEX_DEEP_BED_G = 50;

/** Hario-voorbeeld: 50 van de eerste 120 g. */
export const KASUYA_DEFAULT_FIRST_SHARE = 50 / 120;
/** Eindtijdbewaking uit Gota: buiten 2:50–4:10 is de maalgraad fout. */
export const KASUYA_END_GUARD = { lo: 170, hi: 250 } as const;

const round = (n: number): number => Math.round(n + 1e-9);

function pour(atSec: number, toG: number, prevG: number, style: Pour['style'], agitation: Pour['agitationAfter'], wait: boolean): Pour {
  return { atSec: atSec as Seconds, addG: (toG - prevG) as Grams, toG: toG as Grams, style, agitationAfter: agitation, waitForDrain: wait };
}

/** Branding → temperatuur voor Kasuya (Philocoffea; besluit Jelle 5 nov 2026). */
function kasuyaTemp(roast: RoastLevel | null | undefined): { tempC: number | null; source: string } {
  switch (roast) {
    case 'light': case 'light_medium': return { tempC: 93, source: 'Philocoffea: lichte branding 93 °C' };
    case 'medium': case 'medium_dark': return { tempC: 88, source: 'Philocoffea: medium branding 88 °C' };
    case 'dark': return { tempC: 83, source: 'Philocoffea: donkere branding 83 °C' };
    default: return { tempC: 92, source: 'branding onbekend: Hario-voorbeeld 92 °C' };
  }
}

function temperature(def: TechniqueDef, roast: RoastLevel | null | undefined): { tempC: number | null; source: string | null } {
  if (def.id === 'kasuya_46') return kasuyaTemp(roast);
  const r = def.reference;
  const dark = roast === 'dark' || roast === 'medium_dark';
  // Aannames voor donkere branding (klasse C), besluit Jelle 5 nov 2026.
  if (def.id === 'hoffmann_ultimate' || def.id === 'hoffmann_one_cup') {
    if (roast === 'dark') return { tempC: 88, source: 'aanname voor donkere branding, uit gidsen van anderen' };
    return { tempC: r.tempC, source: def.id === 'hoffmann_one_cup' ? 'Hario USA: vers gekookt water' : 'Hario USA: zo heet mogelijk, net van de kook' };
  }
  if (def.id === 'wendelboe') {
    if (roast === 'dark') return { tempC: 83, source: 'aanname voor donkere branding, naar de regel van Philocoffea' };
    if (dark) return { tempC: 88, source: 'aanname voor medium-donkere branding, naar de regel van Philocoffea' };
    return { tempC: r.tempC, source: 'aanname; de gids van Wendelboe noemt geen getal, sites die hem overnemen geven 96 °C' };
  }
  return { tempC: r.tempC, source: r.tempC === null ? null : (r.tempWhy ?? r.tempNote ?? 'uit de bron') };
}

/** De eindtijd die de maker bij deze hoeveelheid water aanhoudt; noemt hij er maar één (de meeste), dan is die er voor elke hoeveelheid. */
export function sourceEnd(def: TechniqueDef, method: Method, waterG: number): Band<number> | null {
  if (def.id === 'kasuya_46') return { ...KASUYA_END_GUARD, mid: 210 };
  const e = def.reference.endSec, by = def.reference.endByWater;
  if (!e) return null;
  if (by && method === 'v60') {
    const [a, b] = [by.points[0]!, by.points[by.points.length - 1]!];
    const sec = Math.round(a.sec + (b.sec - a.sec) * Math.min(1, Math.max(0, (waterG - a.waterG) / (b.waterG - a.waterG))));
    return { lo: sec, mid: sec, hi: sec };
  }
  return { lo: e.lo, mid: (e.lo + e.hi) / 2, hi: e.hi };
}

/**
 * Waar de molen naartoe stuurt: de eindtijd van de maker, met de doorloop na de laatste giet een klik korter bij een lagere extractie en
 * verschoven naar wat jij lekker vindt. Bij Kasuya blijft de bewaking (2:50 tot 4:10) staan en schuift alleen het midden.
 */
export function aimEnd(def: TechniqueDef, q: { method: Method; waterG: number; lowerExtraction?: boolean | undefined; endShiftLn?: number | undefined }): Band<Seconds> | null {
  const src = sourceEnd(def, q.method, q.waterG);
  if (!src || !def.reference.pours) return null;
  const last = def.reference.pours[def.reference.pours.length - 1]!.atSec;
  const f = (q.lowerExtraction ? LOWER_EXTRACTION.tailFactor : 1) * Math.exp(q.endShiftLn ?? 0);
  const at = (sec: number): Seconds => (f === 1 || sec <= last ? sec : round(last + (sec - last) * f)) as Seconds;
  if (def.id === 'kasuya_46') return { lo: src.lo as Seconds, mid: Math.min(src.hi, Math.max(src.lo, at(src.mid))) as Seconds, hi: src.hi as Seconds };
  return { lo: at(src.lo), mid: at(src.mid), hi: at(src.hi) };
}

export function buildRecipe(input: RecipeInput): RecipeBuild {
  const def = TECHNIQUE_BY_ID.get(input.technique);
  if (!def) throw new RecipeError('bad_input', `onbekende techniek ${input.technique}`);
  if (!(input.doseG > 0) || !(input.waterG > 0)) throw new RecipeError('bad_input', 'dosis en water moeten groter dan 0 zijn');
  const ref = def.reference;
  if (!ref.pours) throw new RecipeError('no_schedule', `${def.name} heeft geen gietschema in de bron`);

  const W = input.waterG;
  const warnings: string[] = [];
  let pours: Pour[];

  if (def.id === 'kasuya_46') {
    const share = input.kasuyaFirstPourShare ?? KASUYA_DEFAULT_FIRST_SHARE;
    if (!(share > 0 && share < 1)) throw new RecipeError('bad_input', 'kasuyaFirstPourShare moet tussen 0 en 1 liggen');
    // Eerste 40 % in twee gieten, daarna 3 × 20 %.
    const cum = [W * 0.4 * share, W * 0.4, W * 0.6, W * 0.8, W].map(round);
    pours = ref.pours.map((rp, i) => pour(rp.atSec, cum[i]!, i === 0 ? 0 : cum[i - 1]!, rp.style, rp.agitationAfter, rp.waitForDrain));
  } else {
    const factor = W / ref.waterG;
    const exact = Math.abs(factor - 1) < 1e-9;
    let prev = 0;
    pours = ref.pours.map((rp, i) => {
      const toG = i === ref.pours!.length - 1 ? round(W) : round(rp.toG * factor);
      const p = pour(rp.atSec, toG, prev, rp.style, rp.agitationAfter, rp.waitForDrain);
      prev = toG;
      return p;
    });
    if (!exact && def.id !== 'hoffmann_ultimate') warnings.push(`${def.name}: de bron geeft geen schaalregel; hoeveelheden zijn op verhouding geschaald (aanname).`);
  }

  // Meldingen
  // Giet de bron zelf minder dan 2 × de dosis (Wendelboe 1,85), dan is dat geen fout: pas melden als het ruim onder de bron komt (10 %, aanname).
  const bloomG = pours[0]!.toG, bloomRef = ref.pours[0]!.toG / ref.doseG;
  if (bloomG < (bloomRef < 2 ? 0.9 * bloomRef : 2) * input.doseG) warnings.push(`De eerste giet (${bloomG} g) is kleiner dan 2 × de dosis: mogelijk blijft koffie droog.`);
  if (pours.some((p, i) => i > 0 && p.addG <= 0)) warnings.push('Een giet heeft geen water toegevoegd gekregen; controleer de hoeveelheden.');
  if (input.method === 'chemex' && !fitsMethod(def, 'chemex')) warnings.push(`${def.name} is een V60-techniek; op de Chemex loopt het dikkere filter trager door.`);
  if (input.method === 'v60') {
    const big = Math.max(...pours.map(p => p.addG));
    if (big > maxSinglePour(def)) warnings.push(`Grote giet (${Math.round(big)} g in één keer): in de V60 02 kan het water tot de rand komen. Giet rustig, of kies voor deze kop een andere techniek.`);
  }
  if (input.method === 'chemex' && W > CHEMEX_6CUP_SAFE_WATER_G) warnings.push(`Let op: ${W} g water komt dicht bij de rand van een 6-kops Chemex (885 ml); giet laag en houd het niveau onder de rand.`);
  if (input.method === 'chemex' && input.doseG < CHEMEX_THIN_BED_G) warnings.push(`Chemex: dunne laag (${Math.round(input.doseG * 10) / 10} g). De 6-kops-bronnen gebruiken 22 g of meer (Ox Coffee 22 g, Howell 25 tot 28 g); bij een dunne laag is er meer kans op kanalen en een droge, bittere kop (Rao).`);
  else if (input.method === 'chemex' && input.doseG > CHEMEX_DEEP_BED_G) warnings.push(`Chemex: diepe laag (${Math.round(input.doseG * 10) / 10} g). Een bed dieper dan 4 tot 5 cm loopt trager en wordt ongelijk nat (Gagné); zorg voor een goede bloem en een kuiltje.`);
  const placeholders = def.open.filter(o => /plaatshouder|aanname/i.test(o));
  for (const o of placeholders) warnings.push(o);
  if (def.id === 'kasuya_46' && pours.slice(1).some(p => p.waitForDrain)) warnings.push('Kasuya: giet pas als het water bijna helemaal door het filter is; de klok is een richtlijn.');
  if (W !== ref.waterG) warnings.push(END_NOT_LEARNED_NOTE);

  const t = temperature(def, input.roast);
  const recipe: Recipe = {
    technique: def.id,
    method: input.method,
    doseG: input.doseG as Grams,
    waterG: W as Grams,
    bypassG: (input.bypassG ?? 0) as Grams,
    tempC: t.tempC === null ? null : (t.tempC as Celsius),
    grindClick: input.grindClick ?? null,
    pours,
    expectedEndSec: aimEnd(def, input),
    ...(input.lowerExtraction ? { lowerExtraction: true as const } : {})
  };
  return { recipe, warnings, tempSource: t.source };
}

const poursOf = (def: TechniqueDef): number[] => (def.reference.pours ?? []).map((p, i, all) => p.toG - (i === 0 ? 0 : all[i - 1]!.toG));
/** Zoveel mag er in één keer in de V60 02; schenkt de bron zelf meer, dan dat. */
const maxSinglePour = (def: TechniqueDef): number => Math.max(V60_MAX_SINGLE_POUR_G, ...poursOf(def));
/** Past de grootste giet van dit recept bij een kop van deze maat in de V60? Dezelfde grens als de melding "Grote giet". */
export function fitsInV60(id: TechniqueId, cupG: number): boolean {
  const def = TECHNIQUE_BY_ID.get(id)!, ref = def.reference;
  const waterG = cupG * (1 + 1.9 / referenceRatio(id));
  return Math.max(...poursOf(def)) * waterG / ref.waterG <= maxSinglePour(def);
}

/** Verhouding water/dosis van de referentie van een techniek (bijv. Kasuya 15), voor de sterktemodule. */
export function referenceRatio(id: TechniqueId): number {
  const d = TECHNIQUE_BY_ID.get(id);
  if (!d) throw new RecipeError('bad_input', `onbekende techniek ${id}`);
  return d.reference.waterG / d.reference.doseG;
}
