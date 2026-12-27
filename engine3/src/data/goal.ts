// Engine 3 · het doel helder en fris (27 dec 2026).
//
// Batali e.a. 2020 (Scientific Reports): bij gelijke sterkte nemen zuur, citrus en bessen toe als er minder uit de koffie gehaald wordt
// (lagere extractie). Bitter hing daar alleen aantoonbaar van de sterkte af, dus dat belooft de app niet. In een filterkop haal je dat met grover malen, en met wat meer koffie
// houd je de sterkte gelijk. De richting komt uit het onderzoek. Hoeveel is een voorzichtige aanname, geen meting: bij een gewone
// extractie van 20 % is dit 19 %.

import type { Goal, TechniqueId } from '../types.ts';

export const LOWER_EXTRACTION = {
  source: { title: 'Batali, Ristenpart en Guinard 2020, Brew temperature, at fixed brew strength and extraction, has little impact on the sensory profile of drip brew coffee', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7536440/' },
  /** Zoveel lager is de extractie (0,20 → 0,19). Bij 350 g water is dat ongeveer 1 g koffie meer. Aanname. */
  eyFactor: 0.95,
  /** Zoveel klikken grover. Aanname. */
  clicks: 1,
  /** Een klik grover loopt na de laatste giet zoveel korter door (GRIND_PRIORS.perClickLn). */
  tailFactor: 0.886
} as const;

/**
 * Bij welk recept helder en fris via de extractie werkt. Kasuya heeft er een eigen knop voor uit de bron: een grotere eerste giet. Dat recept
 * is ook al grof gemalen; daar komt dit niet bovenop.
 */
export const usesLowerExtraction = (technique: TechniqueId, goal: Goal | null): boolean => goal === 'bright' && technique !== 'kasuya_46';
