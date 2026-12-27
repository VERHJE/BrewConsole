// Gietaanwijzingen per giet, uit de brondata van de techniek (engine3/src/data/techniques.ts, gecontroleerd tegen de bronnen op
// 9 nov 2026). Het recept zelf (tijd, gewicht, patroon, swirl/roeren) komt uit de engine; hier komt bij HOE je het doet en wat er
// na de giet gebeurt, zodat de timer het op het juiste moment kan laten zien. Zuiver: recept in, tekst uit.

import { TECHNIQUE_BY_ID, type Agitation, type PourStyle, type Recipe } from '../../../engine3/src/index.ts';

/** m:ss (zoals clock in brew.ts; brew.ts importeert dit bestand, dus hier een eigen kopie). */
const clock = (sec: number): string => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const STYLE_TEXT: Readonly<Record<PourStyle, string>> = { spiral: 'in spiraal', center: 'in het midden', circles: 'in rondjes' };
/** Korte vorm voor in een tabel of schema. */
export const AGITATION_SHORT: Readonly<Record<Agitation, string>> = { none: '', swirl: 'swirl', gentle_swirl: 'zacht swirlen', stir: 'roeren', rao_spin: 'Rao-spin' };
/** Als opdracht, voor op de timer. */
export const AGITATION_TODO: Readonly<Record<Agitation, string>> = {
  none: '', swirl: 'swirl de V60', gentle_swirl: 'geef een zachte swirl', stir: 'roer', rao_spin: 'doe de Rao-spin'
};

/**
 * Vult de hoeveelheden in een aanwijzing in uit het recept zelf (de plaatshouders staan uitgelegd bij ReferencePour in techniques.ts).
 * Review 26 dec 2026: de tekst had de grammen van de bron, terwijl het recept meeschaalt met de kop.
 */
function fillAmounts(text: string, recipe: Recipe, index: number, refWaterG: number): string {
  const p = recipe.pours[index]!;
  const prev = index === 0 ? 0 : recipe.pours[index - 1]!.toG;
  // Zelfde afronding als het schema en de timer: eerst het totaal, dan het verschil.
  const add = Math.round(p.toG) - Math.round(prev);
  return text.replace(/\{([^}]+)\}/g, (_, key: string) => {
    if (key === 'tot') return `${Math.round(p.toG)} g`;
    if (key === 'giet') return `${add} g`;
    const rate = /^s bij (\d+(?:,\d+)?)$/.exec(key);
    // Naar beneden afgerond, zoals de bron (Gota: 135 g bij 10 g per seconde is 13 seconden).
    if (rate) return `${Math.max(1, Math.floor(add / Number(rate[1]!.replace(',', '.'))))} seconden`;
    const g = /^(\d+) g$/.exec(key);
    if (g) return `${Math.round((Number(g[1]) * recipe.waterG) / refWaterG)} g`;
    throw new Error(`onbekende plaatshouder {${key}}`);
  });
}

export interface PourGuide {
  /** 'in spiraal' enzovoort, of null als de bron geen patroon noemt. */
  readonly style: string | null;
  /** Hoe je deze giet doet (tempo, hoogte, waar), of null. */
  readonly tip: string | null;
  /** Wat er na de giet gebeurt: de opdracht ('swirl de V60') en de uitleg erbij; beide kunnen null zijn. */
  readonly after: { readonly todo: string | null; readonly detail: string | null } | null;
}

/** De brondata van het recept, alleen als het gietschema er één op één bij past (oude of eigen recepten hebben dat niet). */
export function referenceOf(recipe: Recipe) {
  const ref = TECHNIQUE_BY_ID.get(recipe.technique as never)?.reference;
  return ref?.pours && ref.pours.length === recipe.pours.length ? ref : null;
}

export function pourGuide(recipe: Recipe, index: number): PourGuide {
  const p = recipe.pours[index]!;
  const ref = referenceOf(recipe);
  const rp = ref?.pours?.[index];
  const fill = (s: string | undefined): string | null => (s === undefined || !ref ? null : fillAmounts(s, recipe, index, ref.waterG));
  const style = rp?.styleGiven === false ? null : STYLE_TEXT[p.style];
  // Op de Chemex swirl je de Chemex, niet de V60 (26 dec 2026).
  const todo = p.agitationAfter === 'none' ? null : p.agitationAfter === 'swirl' && recipe.method === 'chemex' ? 'swirl de Chemex' : AGITATION_TODO[p.agitationAfter];
  const detail = fill(rp?.after);
  return { style, tip: fill(rp?.tip), after: todo || detail ? { todo, detail } : null };
}

/** Wat de bron zegt vóór de start (filter spoelen, kuiltje maken, ...). */
export function prepLines(recipe: Recipe): readonly string[] { return referenceOf(recipe)?.prep ?? TECHNIQUE_BY_ID.get(recipe.technique as never)?.reference.prep ?? []; }

/** Wat de bron zegt na de laatste giet (uitlopen, roeren voor het serveren, ...). */
export function finishLines(recipe: Recipe): readonly string[] { return TECHNIQUE_BY_ID.get(recipe.technique as never)?.reference.finish ?? []; }

/**
 * Een tijd in de aanwijzingen na de laatste giet ("klaar rond 2:30", "haal de V60 eraf op 3:30") komt uit de bron. Komt de verwachte
 * eindtijd uit eigen koppen, dan kunnen die twee verschillen; deze zin zegt waar elk vandaan komt (review 28 nov 2026, R5).
 * Sinds 6 dec 2026 met de getallen erbij: wat de bron noemt en wat de app bij jou verwacht. Liggen alle tijden uit de bron binnen de
 * verwachting, dan geen zin. `aim` (27 dec 2026): de molen stuurt niet naar de tijd van de bron maar naar deze, door de hoeveelheid, het
 * doel helder en fris of je sterren; de reden staat bij "Waarom?".
 */
export function finishSourceNote(finish: readonly string[], endFrom: 'own' | 'source' | null | undefined, band?: { readonly lo: number; readonly hi: number } | null, aim?: { readonly sec: number } | null): string | null {
  if (endFrom !== 'own' && !(endFrom === 'source' && aim)) return null;
  const times = [...new Set(finish.flatMap(l => [...l.matchAll(/\b(\d):([0-5]\d)\b/g)].map(m => m[0])))];
  if (times.length === 0) return null;
  if (!band) return 'Tijden in deze aanwijzingen komen uit de bron; de verwachte eindtijd bovenaan komt uit jouw eigen koppen.';
  const secs = times.map(t => { const [m, s] = t.split(':'); return Number(m) * 60 + Number(s); });
  if (secs.every(x => x >= band.lo && x <= band.hi)) return null;
  // Twee tijden zijn van–tot ("meestal tussen 2:30 en 3:30"); een doel daartussen, of vlak bij de ene tijd, spreekt de bron niet tegen.
  const near = aim && aim.sec >= Math.min(...secs) - 10 && aim.sec <= Math.max(...secs) + 10;
  const list = times.length === 1 ? times[0] : `${times.slice(0, -1).join(', ')} en ${times.at(-1)}`;
  if (endFrom === 'source') return near ? null : `De bron noemt ${list}; voor deze kop houdt de app ${clock(aim!.sec)} aan.`;
  return `De bron noemt ${list}; bij jou verwacht de app ${clock(band.lo)}–${clock(band.hi)}. De molen stuurt de maling bij naar ${aim && !near ? `ongeveer ${clock(aim.sec)}` : 'de tijd van de bron'}.`;
}

/** Per giet de aanwijzing (tempo en wat daarna), voor een uitklapbaar blok op het receptscherm. Giet zonder aanwijzing ontbreekt. */
export function pourNotes(recipe: Recipe): Array<{ index: number; tip: string | null; after: string | null }> {
  const out: Array<{ index: number; tip: string | null; after: string | null }> = [];
  for (let i = 0; i < recipe.pours.length; i++) {
    const g = pourGuide(recipe, i);
    const after = g.after ? [g.after.todo ? g.after.todo.charAt(0).toUpperCase() + g.after.todo.slice(1) + '.' : null, g.after.detail].filter(Boolean).join(' ') : null;
    if (g.tip || after) out.push({ index: i, tip: g.tip, after: after || null });
  }
  return out;
}
