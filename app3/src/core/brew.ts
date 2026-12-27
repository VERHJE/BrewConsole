// Zetten: een vraag aan de engine stellen en het antwoord leesbaar maken. De engine rekent; hier wordt niets bijgerekend.

import {
  TECHNIQUE_BY_ID, TECHNIQUES, RecipeError, fitsMethod, ms, g, CUP_LIMITS, factsOf,
  type Advice, type Band, type Engine, type EngineState, type FeedbackSignal, type Goal, type Method,
  type PlanRequest, type Pour, type Reason, type Recipe, type TechniqueId, type TechniqueRef, type BrewPlanEvent, type WaterMix
} from '../../../engine3/src/index.ts';
import { newId, type Env } from './ids.ts';
import { settingsOf, waterInfoOf } from './settings.ts';
import { AGITATION_SHORT, pourGuide } from './gieten.ts';

export interface BrewForm {
  readonly beanId: string | null;
  readonly method: Method;
  readonly cupG: number;
  readonly goal: Goal | null;
  readonly technique: TechniqueId | null;
  readonly feedback: readonly FeedbackSignal[];
  /** Bewust 'geen zak' gekozen: dan niet vooraf de nieuwste zak nemen. */
  readonly noBean?: boolean;
  /** Filterpapier (optioneel, om doorlooptijd en maalstand per filter terug te zien). null = niet bijhouden. */
  readonly filter?: PaperId | null;
}

export type PaperId = 'hario' | 'cafec_th3' | 'anders';
export const PAPER_LABEL: Readonly<Record<PaperId, string>> = { hario: 'Hario V60-papier', cafec_th3: 'Cafec TH-3', anders: 'Ander filter' };
export const PAPER_IDS: readonly PaperId[] = ['hario', 'cafec_th3', 'anders'];
export const paperLabel = (id: string | null): string | null => (id === null ? null : (PAPER_LABEL as Record<string, string>)[id] ?? id);

/** Waar het zetformulier per toestel wordt onthouden (localStorage). */
export const FORM_KEY = 'brewconsole.zetten';

/** Zet een zak klaar voor het zetscherm (vanaf het zakdetail); de rest van het onthouden formulier blijft staan. */
export function rememberBean(beanId: string, storage?: Pick<Storage, 'getItem' | 'setItem'>): void {
  try {
    const s = storage ?? localStorage;
    const prev = JSON.parse(s.getItem(FORM_KEY) ?? '{}') as Record<string, unknown>;
    s.setItem(FORM_KEY, JSON.stringify({ ...prev, beanId }));
  } catch { /* zonder opslag: kies de zak op het zetscherm */ }
}

/** De zak die op Vandaag klaarstaat: je keuze, en zonder keuze de nieuwste. `ids`: je zakken, de nieuwste eerst. */
export function chosenBean(form: Pick<BrewForm, 'beanId' | 'noBean'>, ids: readonly string[]): string | null {
  // Een zak die niet meer bestaat (archief, ander toestel) telt niet.
  return form.beanId && ids.includes(form.beanId) ? form.beanId : form.noBean ? null : ids[0] ?? null;
}

export const DEFAULT_FORM: BrewForm = { beanId: null, method: 'v60', cupG: 250, goal: null, technique: null, feedback: [] };

export const GOAL_LABEL: Readonly<Record<Goal, string>> = { bright: 'Helder en fris', balanced: 'Gebalanceerd', rich: 'Rond en vol' };
/** Wat het gekozen doel met dit recept doet (onder de keuze in Aanpassen). Afgelezen aan het recept, niet aan de regel: zo klopt het ook als de brewer vol zit. */
export function goalNote(goal: Goal, recipe: Pick<Recipe, 'technique' | 'lowerExtraction'>): string {
  const kasuya = recipe.technique === 'kasuya_46';
  if (goal === 'balanced') return 'Het recept blijft zoals de maker het bedoelt.';
  if (goal === 'rich') return kasuya ? 'Kasuya begint met een kleinere eerste giet.' : 'Rond en vol verandert alleen het recept van Kasuya 4:6, dit recept niet.';
  const does = recipe.lowerExtraction ? 'Wat meer koffie en een klik grover, even sterk. Zo komt er minder uit de koffie. In onderzoek gaf dat meer zuur, citrus en bessen.'
    : kasuya ? 'Kasuya begint met een grotere eerste giet.' : 'Bij deze kop verandert het recept niet.';
  return `${does} Zijn je koppen vlak of missen ze fruit, dan stelt de app ook een proef voor.`;
}

/** Porties voor de Chemex: een kop is hier 340 g (12 oz), de maat van George Howells 6-kops-recept voor één kop. */
export const CHEMEX_PORTIONS: ReadonlyArray<{ id: 'one' | 'two'; label: string; cupG: number }> = [
  { id: 'one', label: '1 kop', cupG: 340 },
  { id: 'two', label: '2 koppen', cupG: 680 }
];
export const portionOf = (cupG: number): (typeof CHEMEX_PORTIONS)[number]['id'] | null => CHEMEX_PORTIONS.find(p => p.cupG === cupG)?.id ?? null;
export const FEEDBACK_LABEL: Readonly<Record<FeedbackSignal, string>> = {
  sour_or_hollow: 'De vorige kop was zuur of hol',
  drying: 'De vorige kop was droog in de mond',
  uneven_drain: 'Het water liep ongelijk door'
};

/** Technieken voor een brewer: de eigen recepten, en bij de Chemex daarnaast de V60-technieken (die loopt dan trager door). */
export function techniqueOptions(method: Method): { own: ReadonlyArray<{ id: TechniqueId; name: string }>; other: ReadonlyArray<{ id: TechniqueId; name: string }> } {
  const own = TECHNIQUES.filter(t => fitsMethod(t, method)).map(t => ({ id: t.id, name: t.name }));
  const other = method === 'chemex' ? TECHNIQUES.filter(t => !fitsMethod(t, method)).map(t => ({ id: t.id, name: t.name })) : [];
  return { own, other };
}

/** Is deze techniek voor deze brewer te kiezen? (Bij een wissel van brewer valt een niet-passende keuze terug op "Laat Brew Console kiezen".) */
export function techniqueFits(method: Method, id: TechniqueId | null): boolean {
  if (id === null) return true;
  const o = techniqueOptions(method);
  return o.own.some(t => t.id === id) || o.other.some(t => t.id === id);
}

/** Waar de molen nu staat: de klik van de vorige kop, met welke zak, techniek of brewer ook. Null als er nog geen kop met een klik is. */
export function lastClick(state: EngineState, before?: string): number | null {
  const facts = factsOf(state);
  const i = before === undefined ? facts.cupOrder.length : facts.cupOrder.indexOf(before);
  for (let k = i - 1; k >= 0; k--) {
    const c = facts.cups.get(facts.cupOrder[k]!)!;
    if (c.grindClick !== null && c.status !== 'planned') return c.grindClick;
  }
  return null;
}

/**
 * "Zet de molen op klik 14 (vorige kop: 8)": alleen als de klik anders is dan bij de vorige kop, met welke zak, techniek of brewer
 * ook, want zo staat de molen nu. Sinds elke techniek zijn eigen klik heeft (review 26 dec 2026, punt 6) kan dat veel schelen.
 * `before`: de kop die nu gezet wordt; dan telt de kop daarvoor.
 */
export function grinderTurnLine(state: EngineState, click: number | null, before?: string): string | null {
  if (click === null) return null;
  const last = lastClick(state, before);
  return last === null || last === click ? null : `Zet de molen op klik ${click} (vorige kop: ${last}).`;
}

/** Kopgrenzen per brewer (uit de engine): daarbinnen blijft de verhouding kloppen (audit 10 nov, P1-01). */
export const cupRange = (method: Method): { min: number; max: number } => CUP_LIMITS[method];
/** Een kop die buiten het bereik van de (nieuwe) brewer valt, wordt de dichtstbijzijnde grens. */
export const clampCup = (method: Method, cupG: number): number => {
  const { min, max } = cupRange(method);
  return Number.isFinite(cupG) ? Math.min(max, Math.max(min, Math.round(cupG))) : DEFAULT_FORM.cupG;
};
const METHOD_SHORT: Readonly<Record<Method, string>> = { v60: 'de Hario V60', chemex: 'de Chemex' };
/** Kopinvoer: accepteert een komma; geeft null als het geen getal is. */
export function parseCup(raw: string): number | null {
  const t = raw.replace(',', '.').trim();
  if (t === '' || !/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t));
}

export type PlanOutcome =
  | { readonly ok: true; readonly advice: Advice; readonly request: PlanRequest }
  | { readonly ok: false; readonly message: string };

/** `noTrial`: deze kop zonder proef (een lopende proef om en om stopt als je hem zet). */
export function planBrew(engine: Engine, state: EngineState, env: Env, form: BrewForm, opts: { noTrial?: boolean } = {}): PlanOutcome {
  const { min, max } = cupRange(form.method);
  if (!Number.isFinite(form.cupG) || form.cupG < min || form.cupG > max) {
    return { ok: false, message: `Kies voor ${METHOD_SHORT[form.method]} een kop tussen ${min} en ${max} gram. Daarbuiten past de koffie niet in de brewer en klopt de verhouding niet meer.` };
  }
  const request: PlanRequest = {
    at: ms(env.now()), beanId: form.beanId, method: form.method, cupG: g(form.cupG), goal: form.goal, technique: form.technique,
    ...(form.feedback.length ? { feedback: form.feedback } : {}),
    // Het water uit de instellingen: daarmee kan de engine een waterproef voorstellen (review 6 dec 2026, stap 2).
    water: waterInfoOf(settingsOf(state).water),
    ...(opts.noTrial ? { noTrial: true } : {})
  };
  try {
    return { ok: true, advice: engine.plan(state, request), request };
  } catch (e) {
    if (e instanceof RecipeError) return { ok: false, message: e.message };
    return { ok: false, message: `Er kon geen recept gemaakt worden: ${(e as Error).message}` };
  }
}

export const clock = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** "3:30" of "3" (hele minuten) naar seconden; null bij rommel. Voor een tijd die je zelf invult (review 17 nov 2026, W2). */
export function parseClock(text: string): number | null {
  const t = text.trim().replace(/\s/g, '').replace('.', ':');
  let m = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,2})$/.exec(t);
  return m ? Number(m[1]) * 60 : null;
}
export const nl1 = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');
export const nl2 = (n: number): string => n.toFixed(2).replace('.', ',');


export interface PourLine { readonly index: number; readonly at: string; readonly add: string; readonly to: string; readonly how: string; readonly wait: boolean }

export function pourLines(recipe: Recipe): PourLine[] {
  return recipe.pours.map((p: Pour, i) => ({
    index: i, at: clock(p.atSec), add: `+${Math.round(p.addG)} g`, to: `${Math.round(p.toG)} g`,
    how: [pourGuide(recipe, i).style, p.agitationAfter !== 'none' ? AGITATION_SHORT[p.agitationAfter] : ''].filter(Boolean).join(', '),
    wait: p.waitForDrain
  }));
}

export function techniqueName(ref: string): string {
  return TECHNIQUE_BY_ID.get(ref as TechniqueId)?.name ?? ref.replace(/^legacy:/, '');
}

/** In een paar woorden waarom dit recept (onder de naam op Vandaag); null als er niets te kiezen viel. De hele uitleg staat bij "Waarom?". */
const CHOICE_LABEL: Readonly<Record<string, string>> = {
  'technique.user_choice': 'zelf gekozen',
  'technique.won_trial': 'won je proef',
  'technique.similar_wins': 'won bij vergelijkbare koffie',
  'technique.order_first': 'past bij deze koffie',
  'technique.order_next': 'om te vergelijken',
  'technique.stars_compare': 'om te vergelijken',
  'technique.stars_best': 'gekozen op je sterren'
};
export function choiceLabel(reasons: readonly Reason[]): string | null {
  for (const r of reasons) { const t = CHOICE_LABEL[r.code]; if (t) return t; }
  return null;
}

/**
 * Een gewone kop: hoort bij geen proef, ook als het advies er een voorstelt ("Start zetsel" naast het proefvoorstel). Tot 28 nov
 * 2026 kreeg deze kop wel de id van de voorgestelde proef; die proef bleef dan voorgoed open en blokkeerde elke nieuwe
 * (verbeterronde, R11). Het water van deze kop gaat mee (review 6 dec 2026, stap 2). Een kop van een proef om en om komt uit
 * seriesPlanEvent.
 */
export function brewPlanEvent(env: Env, advice: Advice, form: BrewForm, brewId?: string, water?: WaterMix | null): BrewPlanEvent {
  return {
    id: newId(env, 'ev'), at: ms(env.now()), device: env.device, v: 1, kind: 'brew.plan',
    data: { brewId: brewId ?? newId(env, 'brew'), beanId: form.beanId, goal: form.goal, engine: advice.engine, recipe: advice.recipe, trialId: null,
      ...(water ? { water } : {}), legacy: form.method === 'v60' && form.filter ? { filter: form.filter } : null }
  };
}

/**
 * Een kop van een proef om en om (review 6 dec 2026, stap 1): het recept van deze kant komt uit het advies, met de proef-id, de
 * kant en het water. Bij een voorstel is dit kop 1 (de controle); daarmee begint de proef.
 */
export function seriesPlanEvent(env: Env, advice: Advice, form: BrewForm, water?: WaterMix | null): BrewPlanEvent {
  const s = advice.trial?.series;
  if (!advice.trial || !s) throw new Error('dit advies bevat geen proef om en om');
  const base = brewPlanEvent(env, advice, form, undefined, s.water ?? water ?? null);
  return { ...base, data: { ...base.data, trialId: advice.trial.id, trialArm: s.arm } };
}

/**
 * Waarschuwingen uit het advies, rustiger gemaakt voor weergave: een dosis die minder dan 1 g buiten het bereik van de brewer ligt
 * (bijv. 32,8 g bij een maximum van 32,5 g) maakt niets uit en wordt niet getoond. Overige waarschuwingen blijven staan.
 */
export function visibleWarnings(warnings: readonly string[]): string[] {
  return warnings.filter(w => {
    const m = /\(([\d,.]+) g\) ligt buiten het bereik van de brewer .*het recept gebruikt ([\d,.]+) g/.exec(w);
    if (!m) return true;
    const num = (t: string): number => Number(t.replace(',', '.'));
    return Math.abs(num(m[1]!) - num(m[2]!)) >= 1;
  });
}

/** Meldingen die uitleg zijn en geen probleem: ze horen bij het recept, niet in een waarschuwingsbalk. */
const INFO_WARNING = [
  /^Kasuya: giet pas als het water bijna helemaal door het filter is/,
  /nog niet uit eigen zetsels geleerd/,
  /Nog geen doorlooptijden gelogd/,
  /Voor deze techniek zijn nog geen doorlooptijden gelogd/,
  /is een V60-techniek; op de Chemex/,
  /geen schaalregel; hoeveelheden zijn op verhouding geschaald/,
  /geen duidelijk betere klik/,
  /^De temperatuur \(\d+ °C\) is een aanname/,
  /^Plaatshouder:/,
  /^Je proef om en om met deze zak is klaar, maar/,
  /^Chemex: (dunne|diepe) laag/
];

/** Splitst de zichtbare meldingen in uitleg (rustig tonen) en echte aandachtspunten (waarschuwing). */
export function splitWarnings(warnings: readonly string[]): { notes: string[]; cautions: string[] } {
  const notes: string[] = [], cautions: string[] = [];
  for (const w of visibleWarnings(warnings)) (INFO_WARNING.some(r => r.test(w)) ? notes : cautions).push(w);
  return { notes, cautions };
}

/** Hoe lang een gepland of lopend zetsel als "open" geldt; daarna is het oud en wijst Zetten er niet meer naar. */
export const OPEN_BREW_HOURS = 12;

/** Een zetsel dat nooit is afgerond (nog 'niet gestart' of 'bezig') en al langer dan OPEN_BREW_HOURS geleden is gepland: dat loopt niet meer. */
export function isStale(atMs: number, nowMs: number): boolean { return nowMs - atMs > OPEN_BREW_HOURS * 3_600_000; }
/**
 * Het meest recente zetsel dat gepland of bezig is (audit 10 nov, P1-02): daar moet je naar terug kunnen.
 * Afgeronde en afgebroken zetsels tellen niet; heel oude open zetsels ook niet.
 */
export function openBrew(state: EngineState, nowMs: number): { readonly id: string; readonly status: 'planned' | 'brewing'; readonly technique: TechniqueRef; readonly at: number } | null {
  let best: { id: string; status: 'planned' | 'brewing'; technique: TechniqueRef; at: number } | null = null;
  for (const [id, c] of factsOf(state).cups) {
    if (c.status !== 'planned' && c.status !== 'brewing') continue;
    if (isStale(c.at, nowMs)) continue;
    if (!best || c.at > best.at) best = { id, status: c.status, technique: c.technique, at: c.at };
  }
  return best;
}


/** Filter van de laatste V60-kop die een filter had; null als er nog geen is. Voor de melding "ander filter dan de vorige kop". */
export function lastFilter(state: EngineState): string | null {
  const facts = factsOf(state);
  for (let i = facts.cupOrder.length - 1; i >= 0; i--) {
    const c = facts.cups.get(facts.cupOrder[i]!)!;
    if (c.method === 'v60' && c.filter !== null) return c.filter;
  }
  return null;
}
