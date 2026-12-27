// Engine 3 · regeltabel: welke recepten passen bij welke koffie (docs/engine3/24-koppeling-boon-en-recept.md, met bronnen).
// Dit is DATA, geen beslislogica. technique.ts gebruikt de tabel zo:
//   - V60: per soort koffie een volgorde van recepten. De eerste twee koppen van een zak komen uit die lijst; daarna kiest de app
//     op je eigen sterren en telt de lijst nog licht mee (taste-model.ts).
//   - Chemex: per portie een startrecept, met de andere als proef om en om (besluit Jelle, 9 nov 2026).
//
// Bewijs: vrijwel alles is praktijk van bekende zetters (E3), geen gecontroleerde studie. Geen enkele maker zegt zelf voor welk
// proces het recept bedoeld is. Daarom is de lijst een volgorde om te proberen en geen oordeel; je eigen sterren gaan erboven.

import type { Method, ProcessBase, RoastLevel, TechniqueId, WheelCategory } from '../types.ts';

/** E3_practice = praktijkbron; E3_weak = praktijk met één of zwakke aanwijzing; E2_mechanism = volgt uit hoe zetten werkt. */
export type Evidence = 'E3_practice' | 'E3_weak' | 'E2_mechanism' | 'decision_jelle';

/** Tot en met deze kop (g in de kop) geldt het recept van Hoffmann voor één kop; daarboven de Ultimate. Aanname: de bronnen zijn 15 op 250 g en 30 op 500 g. */
export const ONE_CUP_MAX_G = 320;
/** Plaatshouder in de tabel: het recept van Hoffmann dat bij de grootte van de kop past. */
export const HOFFMANN = 'hoffmann_by_cup';

/** Kenmerken van de boon (of van eerdere koppen) waar een regel op let. Alles moet waar zijn. */
export interface RuleWhen {
  readonly method?: Method;
  readonly processBase?: readonly ProcessBase[];
  /** Anaeroob, co-gefermenteerd of een andere bijzondere bewerking. */
  readonly special?: boolean;
  readonly roast?: readonly RoastLevel[];
  /** Minstens één van deze wielcategorieën staat in de zaknotities. */
  readonly noteCategoryAny?: readonly WheelCategory[];
  /** Uit eigen koppen: terugkerende klacht (minstens 2 van de laatste 4 koppen van deze zak), of zelf aangevinkt. */
  readonly feedbackAny?: readonly ('sour_or_hollow' | 'drying' | 'uneven_drain')[];
  /** Kop van deze grootte of kleiner (g in de kop). */
  readonly maxCupG?: number;
  /** Kop van deze grootte of groter (g in de kop). */
  readonly minCupG?: number;
}

export interface SelectionRule {
  readonly id: string;
  readonly when: RuleWhen;
  /** In volgorde van voorkeur. */
  readonly suggest: readonly (TechniqueId | typeof HOFFMANN)[];
  readonly evidence: Evidence;
  /** Eén of twee zinnen voor het scherm "Waarom". */
  readonly why: string;
  /** Hoger = eerst bekeken. Een klacht gaat voor op de soort koffie; van de soorten geldt alleen de eerste die past. */
  readonly priority: number;
}

export const SELECTION_RULES: readonly SelectionRule[] = [
  // Chemex (6-kops, besluit Jelle 9 nov 2026): eerst de recepten uit onderzoek_chemex.md, per portie. Een koppie is
  // ongeveer 250 g. Het zijn startvoorstellen uit bronnen; geen bewijs welk recept bij welke boon past.
  {
    id: 'chemex.one_cup', when: { method: 'chemex', maxCupG: 400 }, suggest: ['chemex_howell_cup', 'chemex_ox', 'chemex_pull_pour'],
    evidence: 'decision_jelle', priority: 102,
    why: 'Eén kop in de 6-kops Chemex: George Howell publiceert een eigen recept voor één kop (25 tot 28 g op 390 g water, drie gietbeurten); Ox Coffee (22 g op 360 g) en Pull & Pour zijn de alternatieven.'
  },
  {
    id: 'chemex.two_cups', when: { method: 'chemex', minCupG: 401, maxCupG: 550 }, suggest: ['chemex_stumptown', 'chemex_barefoot'],
    evidence: 'decision_jelle', priority: 101,
    why: 'Tussen één en twee koppen op de Chemex: Stumptown (42 g op 700 g water) met drie gietbeurten; Barefoot is de variant met twee. Elke portie volgt het recept van de eigen bron, met een eigen verhouding; vlak boven de portiegrens kan de dosis daardoor iets lager uitvallen dan net eronder (bijvoorbeeld 450 g tegen 400 g).'
  },
  {
    id: 'chemex.full_jug', when: { method: 'chemex', minCupG: 551 }, suggest: ['chemex_barefoot', 'chemex_stumptown', 'chemex_hedrick', 'chemex_blue_bottle', 'chemex_onyx'],
    evidence: 'decision_jelle', priority: 100,
    why: 'Twee koppen of een hele kan op de Chemex: Barefoot kreeg in de Prima-vergelijking het hoogste cijfer (één boon, één proever); Stumptown, Hedrick (40 g op 650 g), Blue Bottle en Onyx zijn de alternatieven. Elke portie volgt het recept van de eigen bron, met een eigen verhouding; vlak boven de portiegrens kan de dosis daardoor iets lager uitvallen dan net eronder (bijvoorbeeld 450 g tegen 400 g).'
  },
  // V60: een klacht zet één recept vooraan, voor de lijst van de soort koffie.
  {
    id: 'feedback.sour_hollow_light', when: { method: 'v60', roast: ['light', 'light_medium'], feedbackAny: ['sour_or_hollow'] }, suggest: ['gagne'],
    evidence: 'E3_practice', priority: 90,
    why: 'Licht gebrand en vaker zuur of hol: Gagné haalt meer uit de koffie.'
  },
  {
    id: 'feedback.uneven_or_drying', when: { method: 'v60', feedbackAny: ['uneven_drain', 'drying'] }, suggest: ['rao'],
    evidence: 'E3_practice', priority: 85,
    why: 'Ongelijk doorlopen of een droge afdronk: Rao draait het bed vlak, zodat het water overal even snel zakt.'
  },
  // V60: de soort koffie. De eerste regel die past geldt.
  {
    id: 'v60.dark', when: { method: 'v60', roast: ['medium_dark', 'dark'] }, suggest: ['kasuya_46', 'hedrick_one_and_done'],
    evidence: 'E3_practice', priority: 70,
    why: 'Donker gebrand: voor Kasuya 4:6 bestaat een eigen, lagere temperatuur bij donkere koffie.'
  },
  {
    id: 'v60.special', when: { method: 'v60', special: true, maxCupG: ONE_CUP_MAX_G }, suggest: ['hoffmann_one_cup', 'kasuya_46', 'hedrick_one_and_done'],
    evidence: 'E3_practice', priority: 66,
    why: 'Anaeroob of bijzonder bewerkt: daarvoor worden kleine, rustige gieten aangeraden.'
  },
  {
    id: 'v60.special_large', when: { method: 'v60', special: true }, suggest: ['kasuya_46', 'hoffmann_ultimate', 'hedrick_one_and_done'],
    evidence: 'E3_practice', priority: 65,
    why: 'Anaeroob of bijzonder bewerkt: daarvoor worden kleine, rustige gieten aangeraden.'
  },
  {
    id: 'v60.natural_floral', when: { method: 'v60', processBase: ['natural', 'honey'], noteCategoryAny: ['bloemig'], maxCupG: ONE_CUP_MAX_G }, suggest: ['hoffmann_one_cup', 'wendelboe', 'kasuya_46'],
    evidence: 'E3_weak', priority: 61,
    why: 'Natural of honey met bloemige tonen: kleine, rustige gieten. Dit is een zwakke aanwijzing, je sterren beslissen.'
  },
  {
    id: 'v60.natural', when: { method: 'v60', processBase: ['natural', 'honey'] }, suggest: ['kasuya_46', HOFFMANN, 'hedrick_one_and_done'],
    evidence: 'E3_practice', priority: 55,
    why: 'Natural of honey: drie van de vier wereldkampioenen van 2022 tot en met 2025 goten hun natural in vier of vijf delen.'
  },
  {
    id: 'v60.washed_light_floral', when: { method: 'v60', processBase: ['washed'], roast: ['light', 'light_medium'], noteCategoryAny: ['bloemig'] }, suggest: ['wendelboe', HOFFMANN, 'gagne'],
    evidence: 'E3_weak', priority: 50,
    why: 'Licht gebrand, washed en bloemig: Wendelboe zet zijn eigen lichte koffie zo. Dit is een zwakke aanwijzing, je sterren beslissen.'
  },
  {
    id: 'v60.washed_light', when: { method: 'v60', processBase: ['washed'], roast: ['light', 'light_medium'] }, suggest: ['hoffmann_ultimate', 'gagne', 'rao'],
    evidence: 'E3_practice', priority: 45,
    why: 'Licht gebrand en washed: heet water en meer beweging in het bed halen er genoeg uit.'
  },
  {
    id: 'v60.chocolate', when: { method: 'v60', noteCategoryAny: ['notig_cacao', 'zoet'] }, suggest: ['kasuya_46', 'hoffmann_ultimate', 'april'],
    evidence: 'E3_weak', priority: 40,
    why: 'Chocolade, noot of karamel: Kasuya met een kleinere eerste giet, die maakt de kop zoeter.'
  },
  {
    id: 'v60.floral', when: { method: 'v60', noteCategoryAny: ['bloemig'] }, suggest: ['wendelboe', HOFFMANN, 'kasuya_46'],
    evidence: 'E3_weak', priority: 35,
    why: 'Bloemige tonen: Wendelboe is gemaakt voor lichte, heldere koffie. Dit is een zwakke aanwijzing, je sterren beslissen.'
  },
  {
    id: 'fallback', when: {}, suggest: ['kasuya_46', HOFFMANN, 'hoffmann_ultimate'],
    evidence: 'decision_jelle', priority: 0,
    why: 'Kasuya 4:6 past bij de meeste koffies.'
  }
];

/**
 * De eerste giet van Kasuya als deel van de eerste 40 %; zonder regel 50 + 70 (Hario, 0,417). Gota (V60 02, toegeschreven aan
 * Kasuya, klasse B): zoeter 40 + 80 (0,333), helderder omgekeerd 80 + 40 (0,667). Dit staat los van de keuze van het recept.
 */
export interface KasuyaShareRule { readonly id: string; readonly when: RuleWhen; readonly share: number; readonly why: string }

/** De eerste regel die past geldt. */
export const KASUYA_SHARE_RULES: readonly KasuyaShareRule[] = [
  { id: 'share.fruity_natural', when: { processBase: ['natural', 'honey'], noteCategoryAny: ['fruitig'] }, share: 0.667, why: 'Natural of honey met fruit: een grote eerste giet (helderder).' },
  { id: 'share.chocolate_caramel', when: { noteCategoryAny: ['notig_cacao', 'zoet'] }, share: 0.333, why: 'Chocolade, karamel, noot: een kleinere eerste giet (zoeter).' }
];
