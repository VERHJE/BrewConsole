// Engine 3 · proef om en om en de smaaklus (review 6 dec 2026, stap 1 en 2).
//
// Waarom: een blind paar (twee koppen vlak na elkaar) zet Jelle zelden. In de praktijk zet Jelle twee dagen na elkaar, of twee keer
// op een dag. Een proef wordt daarom een reeks koppen van dezelfde zak, om en om: A (de controle), B (de variant), A, B. Dosis,
// water door het bed en maling blijven gelijk, behalve wat de proef test. De uitslag komt uit wat je bij het proeven toch al
// invult: "vergeleken met de vorige kop" (een stem als de vorige geproefde kop de andere kant was) en de sterren per kant.
//
// Smaaklus: is het doel helder, en was de kop in 2 van de laatste 4 vlak, kwam het fruit niet door of werd het doel niet
// (helemaal) geraakt, dan stelt de engine de volgende hefboom voor, één tegelijk: water (als de alkaliniteit te hoog is),
// techniek (de bestaande regels), maling één klik anders (alleen als je eigen proefnotities een richting geven). De engine
// verandert het recept nooit op smaak zonder proef.
//
// Zuiver: feiten en vraag in, voorstel of uitslag uit.

import { TECHNIQUE_BY_ID } from './data/techniques.ts';
import { mixKey, mixLabel, mixed, parseMixKey, sameMix, waterTrialMix } from './data/water.ts';
import type { CupFacts, FactState } from './state.ts';
import type { Goal, Method, PairArm, PairSide, TechniqueId, TechniqueRef, TrialLever, WaterInfo, WaterMix } from './types.ts';

export const SERIES_MODEL_VERSION = 'e3-series-0.2';
/** Koppen per proef: A, B, A, B. */
export const SERIES_LENGTH = 4;
/**
 * Beslisregel (gekozen met de meetopstelling, zie docs/engine3/20-proef-om-en-om.md): een oordeel "beter/slechter dan de vorige kop
 * (de andere kant)" is een stem van 1; een halve ster gemiddeld verschil telt als LIKING_PER_VOTE stemmen; vanaf DECIDE wint een kant.
 * Gemeten (60 herhalingen): drempel 1 was in elke wereld gelijk of net beter dan 1,5 of 2; het gewicht van de sterren maakte
 * weinig uit (0,5 of 1 gelijk).
 *
 * Review 26 dec 2026: de stemmen worden per kant gemiddeld. In A, B, A, B wordt B twee keer met de kop ervoor vergeleken en A één
 * keer. Wie een nieuwe kop vaker "beter" dan "slechter" noemt, gaf B zo een voorsprong zonder dat er een verschil was. Is er maar
 * van één kant een vergelijking, dan is die neiging niet weg te strepen en telt hij voor ONE_SIDED.
 *
 * Vanaf CLEAR heet het een duidelijke uitslag, daaronder een lichte aanwijzing (review 26 dec 2026, punt 4). Bijvoorbeeld: elke
 * vergelijking wijst dezelfde kant op én er is een halve ster verschil. Zonder echt verschil haalt toeval DECIDE in 46 tot 70 % van de
 * proeven, en CLEAR in 2 tot 11 % (simulatie met Jelles eigen antwoorden en met ruis van 0,2 en 0,3 ster per kop; de ruis is een aanname).
 * Een verschil van een hele ster haalt CLEAR dan in 93 % of meer. Zie doc 20.
 */
export const SERIES_DECISION = { LIKING_PER_VOTE: 1, DECIDE: 1, CLEAR: 3, ONE_SIDED: 0.5 };
/** Smaaklus: minstens zoveel misser(s) in de laatste geproefde koppen van de zak. */
export const TASTE_LOOP = { WINDOW: 4, MIN_MISSES: 2, MIN_TASTED: 2 } as const;

const PREFIX: Record<TrialLever, string> = { technique: 'tech', water: 'water', grind: 'grind' };
const LEVER_OF: Readonly<Record<string, TrialLever>> = { tech: 'technique', water: 'water', grind: 'grind' };

export interface ParsedTrialId { readonly lever: TrialLever; readonly beanId: string; readonly key: string; readonly n: number }

/** tech:<zak>:<techniek>:<n>, water:<zak>:<kraan-demi>:<n>, grind:<zak>:<+1|-1>:<n>. Een zak-id kan ':' bevatten: van achteren lezen. */
export function parseTrialId(id: string): ParsedTrialId | null {
  const parts = id.split(':');
  if (parts.length < 4) return null;
  const lever = LEVER_OF[parts[0]!];
  const n = Number(parts[parts.length - 1]);
  if (!lever || !Number.isInteger(n)) return null;
  return { lever, beanId: parts.slice(1, -2).join(':'), key: parts[parts.length - 2]!, n };
}
export const isTrialId = (id: string | null): boolean => id !== null && /^(tech|water|grind):/.test(id);
export const armAt = (index: number): PairArm => (index % 2 === 0 ? 'control' : 'variant');

const nameOf = (t: TechniqueRef): string => TECHNIQUE_BY_ID.get(t as TechniqueId)?.name ?? String(t).replace(/^legacy:/, '');
const gezet = (c: CupFacts): boolean => c.status !== 'planned';
const cupsOfBean = (facts: FactState, beanId: string): CupFacts[] => facts.cupOrder.map(id => facts.cups.get(id)!).filter(c => c.beanId === beanId);

// ───────────────────────────── de lopende proef ─────────────────────────────

export interface SeriesBase {
  readonly method: Method;
  readonly technique: TechniqueRef;
  readonly doseG: number;
  readonly waterG: number;
  readonly grindClick: number | null;
  readonly water: WaterMix | null;
}

export interface ActiveSeries {
  readonly id: string;
  readonly lever: TrialLever;
  readonly beanId: string;
  readonly key: string;
  /** De gezette koppen van deze proef, op volgorde. */
  readonly cups: readonly CupFacts[];
  readonly complete: boolean;
  /** De volgende kop, of null als de reeks vol is. */
  readonly next: { readonly step: number; readonly arm: PairArm } | null;
  /** Uit de eerste kop (de controle): wat gelijk blijft. */
  readonly base: SeriesBase;
}

/** Een proef om en om op id (ook als hij klaar of vervallen is). */
export function seriesById(facts: FactState, id: string, beanId: string): ActiveSeries | null { return seriesFrom(facts, id, beanId); }

function seriesFrom(facts: FactState, id: string, beanId: string): ActiveSeries | null {
  const p = parseTrialId(id);
  if (!p) return null;
  const cups = cupsOfBean(facts, beanId).filter(c => c.trialId === id && gezet(c));
  if (!cups.length) return null;
  const first = cups[0]!;
  const complete = cups.length >= SERIES_LENGTH;
  return {
    id, lever: p.lever, beanId, key: p.key, cups, complete,
    next: complete ? null : { step: cups.length + 1, arm: armAt(cups.length) },
    base: { method: first.method, technique: first.technique, doseG: first.planned.doseG, waterG: first.planned.waterG, grindClick: first.planned.grindClick, water: first.water }
  };
}

/**
 * De proef om en om die voor deze zak loopt: de laatst gezette kop van de zak hoort erbij, heeft een kant en de proef heeft nog
 * geen uitslag. Is de laatste kop een gewone kop, dan loopt er niets (een gewone kop laat een proef vervallen, review 28 nov, R11).
 */
export function activeSeries(facts: FactState, beanId: string | null): ActiveSeries | null {
  if (!beanId) return null;
  const last = cupsOfBean(facts, beanId).filter(gezet).at(-1);
  if (!last || !last.trialId || last.trialArm === null || facts.trials.has(last.trialId)) return null;
  const s = seriesFrom(facts, last.trialId, beanId);
  if (!s) return null;
  // Een volle reeks is klaar, ook zonder vastgelegde keuze of zonder uitslag (review 26 dec 2026, punt 7: die laatste bleef "lopen").
  return s.complete ? null : s;
}

/** De laatste kop van de zak maakte een proef vol, maar er is te weinig ingevuld voor een uitslag. Dan is die alsnog te krijgen. */
export function undecidedSeries(facts: FactState, beanId: string | null): ActiveSeries | null {
  if (!beanId) return null;
  const last = cupsOfBean(facts, beanId).filter(gezet).at(-1);
  if (!last || !last.trialId || last.trialArm === null || facts.trials.has(last.trialId)) return null;
  const s = seriesFrom(facts, last.trialId, beanId);
  return s?.complete && seriesVerdict(facts, s).preferred === null ? s : null;
}

/** Wat een kop van een proef om en om mist om mee te tellen: de sterren, de vergelijking met de andere kant, of allebei. */
export function missingForVerdict(facts: FactState, brewId: string): { readonly stars: boolean; readonly compare: boolean } | null {
  const c = facts.cups.get(brewId);
  if (!c || !c.trialId || c.trialArm === null || !isTrialId(c.trialId)) return null;
  const prev = previousTasted(facts, c, Infinity);
  const other = prev !== null && prev.trialId === c.trialId && prev.trialArm !== null && prev.trialArm !== c.trialArm;
  return { stars: (c.tasting?.liking ?? null) === null, compare: other && (c.tasting?.vsLast ?? null) === null };
}

/** Bij een kop: hoort hij bij een proef om en om, en welke kop van de reeks is het? */
export function seriesStepOf(facts: FactState, brewId: string): { id: string; lever: TrialLever; step: number; of: number; arm: PairArm; label: string } | null {
  const c = facts.cups.get(brewId);
  if (!c || !c.trialId || c.trialArm === null || !c.beanId) return null;
  const s = seriesFrom(facts, c.trialId, c.beanId);
  // Een kop die net klaargezet is (nog niet gestart) telt hier wel mee: de timer toont dan al welke kop van de reeks het is.
  const cups = cupsOfBean(facts, c.beanId).filter(x => x.trialId === c.trialId && (gezet(x) || x.brewId === brewId));
  const i = cups.findIndex(x => x.brewId === brewId);
  if (i < 0) return null;
  const base = s?.base ?? { method: c.method, technique: c.technique, doseG: c.planned.doseG, waterG: c.planned.waterG, grindClick: c.planned.grindClick, water: c.water };
  const p = parseTrialId(c.trialId);
  if (!p) return null;
  const labels = armLabels(p.lever, p.key, base);
  return { id: c.trialId, lever: p.lever, step: i + 1, of: SERIES_LENGTH, arm: c.trialArm, label: c.trialArm === 'control' ? labels.control : labels.variant };
}

/** De namen van de twee kanten, in gewone taal. */
export function armLabels(lever: TrialLever, key: string, base: Pick<SeriesBase, 'technique' | 'grindClick' | 'water'>): { control: string; variant: string } {
  if (lever === 'technique') return { control: nameOf(base.technique), variant: nameOf(key as TechniqueId) };
  if (lever === 'water') return { control: mixLabel(base.water), variant: mixLabel(parseMixKey(key)) };
  const d = Number(key);
  const click = base.grindClick;
  return { control: click === null ? 'je gewone klik' : `klik ${click}`, variant: click === null ? `één klik ${d > 0 ? 'grover' : 'fijner'}` : `klik ${click + d} (${d > 0 ? 'grover' : 'fijner'})` };
}

// ───────────────────────────── de uitslag ─────────────────────────────

export type VerdictStrength = 'clear' | 'hint';

export interface SeriesVerdict {
  /** null: te weinig geproefd om iets te zeggen. */
  readonly preferred: PairArm | 'none' | null;
  /** Hoe zeker een winnaar is: duidelijk, of een lichte aanwijzing die ook toeval kan zijn. null zonder winnaar. */
  readonly strength: VerdictStrength | null;
  /** De stemmen, per kant gemiddeld en dan opgeteld (−2 tot 2, + = de variant beter). */
  readonly votes: number;
  readonly nVotes: number;
  /** Gemiddelde sterren variant − controle, of null. */
  readonly likingDiff: number | null;
  readonly text: string;
}

/** Is deze kop geproefd, en zo ja: was dat op dit moment al bekend? */
const tastedBy = (c: CupFacts, atMs: number): boolean => c.tasting !== null && (c.tastedAt ?? c.at) <= atMs;

/** De vorige geproefde kop van dezelfde zak (zoals "vergeleken met de vorige" in Proeven). */
function previousTasted(facts: FactState, c: CupFacts, atMs: number): CupFacts | null {
  const i = facts.cupOrder.indexOf(c.brewId);
  for (let k = i - 1; k >= 0; k--) {
    const p = facts.cups.get(facts.cupOrder[k]!)!;
    if (p.beanId === c.beanId && tastedBy(p, atMs)) return p;
  }
  return null;
}

/** `atMs`: de uitslag zoals die op dat moment was, met alleen wat er toen geproefd was. */
export function seriesVerdict(facts: FactState, s: Pick<ActiveSeries, 'id' | 'cups' | 'lever' | 'key' | 'base'>, atMs = Infinity): SeriesVerdict {
  const liking: Record<PairArm, number[]> = { control: [], variant: [] };
  // Per kant: hoe elke kop was tegen de kop ervoor (de andere kant), met het nummer van de kop in de reeks.
  const against: Record<PairArm, { step: number; v: -1 | 0 | 1 }[]> = { control: [], variant: [] };
  for (const [i, c] of s.cups.entries()) {
    const t = tastedBy(c, atMs) ? c.tasting : null;
    if (!t || c.trialArm === null) continue;
    if (t.liking !== null) liking[c.trialArm].push(t.liking);
    if (t.vsLast === null) continue;
    const prev = previousTasted(facts, c, atMs);
    if (!prev || prev.trialId !== s.id || prev.trialArm === null || prev.trialArm === c.trialArm) continue;
    against[c.trialArm].push({ step: i + 1, v: t.vsLast === 'better' ? 1 : t.vsLast === 'worse' ? -1 : 0 });
  }
  const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const nVotes = against.variant.length + against.control.length;
  const bothSides = against.variant.length > 0 && against.control.length > 0;
  const votes = (mean(against.variant.map(x => x.v)) - mean(against.control.map(x => x.v))) * (bothSides ? 1 : SERIES_DECISION.ONE_SIDED);
  const likingDiff = liking.control.length && liking.variant.length ? mean(liking.variant) - mean(liking.control) : null;
  const labels = armLabels(s.lever, s.key, s.base);
  if (nVotes === 0 && likingDiff === null) {
    return { preferred: null, strength: null, votes, nVotes, likingDiff, text: 'Te weinig geproefd om iets te zeggen: proef minstens één kop van elke kant.' };
  }
  const score = votes + (likingDiff === null ? 0 : (likingDiff / 0.5) * SERIES_DECISION.LIKING_PER_VOTE);
  const preferred: PairArm | 'none' = score >= SERIES_DECISION.DECIDE ? 'variant' : score <= -SERIES_DECISION.DECIDE ? 'control' : 'none';
  // Duidelijk alleen met een vergelijking van beide kanten: anders kan de neiging om de nieuwste kop beter te noemen meespelen.
  const strength: VerdictStrength | null = preferred === 'none' ? null : bothSides && Math.abs(score) >= SERIES_DECISION.CLEAR ? 'clear' : 'hint';
  // Wat er is ingevuld, per kant: zo is na te gaan waar de uitslag vandaan komt.
  const parts: string[] = [];
  const sameWord = bothSides && new Set([...against.variant, ...against.control].map(x => x.v)).size === 1;
  const told = (['variant', 'control'] as const).filter(a => against[a].length).map((a, k) => {
    const xs = against[a];
    return `${k ? 'kop' : 'Kop'} ${xs.map(x => x.step).join(' en ')} (${labels[a]}) ${xs.length > 1 ? 'waren' : 'was'} ${k && sameWord ? 'ook ' : ''}${comparedText(xs.map(x => x.v))}${k ? '' : ' dan de kop ervoor'}`;
  });
  if (told.length) parts.push(`${told.join('; ')}.`);
  if (likingDiff !== null) {
    const stars = Math.abs(Math.round(likingDiff * 100) / 100);
    parts.push(`Kop 2 en 4${told.length ? '' : ` (${labels.variant})`} kregen gemiddeld ${stars === 0 ? 'evenveel sterren' : `${stars.toString().replace('.', ',')} ster ${likingDiff > 0 ? 'meer' : 'minder'}`}.`);
  }
  const best = preferred === 'variant' ? labels.variant : labels.control;
  const head = preferred === 'none' ? 'Geen duidelijk verschil' : strength === 'clear' ? `${cap(best)} wint duidelijk` : `Lichte aanwijzing voor ${best}`;
  const tail = strength === 'hint' ? ' Dit kan ook toeval zijn.' : '';
  return { preferred, strength, votes, nVotes, likingDiff, text: `${head}. ${parts.join(' ')}${tail}` };
}
/** "allebei beter", "één keer beter en één keer even goed", of bij één kop gewoon "beter". */
function comparedText(vs: readonly (-1 | 0 | 1)[]): string {
  const words = ([[1, 'beter'], [0, 'even goed'], [-1, 'slechter']] as const).map(([v, w]) => ({ w, n: vs.filter(x => x === v).length })).filter(x => x.n > 0);
  if (words.length === 1) return vs.length === 1 ? words[0]!.w : vs.length === 2 ? `allebei ${words[0]!.w}` : `alle ${vs.length} ${words[0]!.w}`;
  return words.map(x => `${x.n === 1 ? 'één' : x.n} keer ${x.w}`).join(' en ');
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ───────────────────────────── uitslagen (vastgelegd of uit de koppen) ─────────────────────────────

export interface SeriesOutcome {
  readonly id: string;
  readonly at: number;
  readonly lever: TrialLever | 'strength' | 'other';
  readonly beanId: string | null;
  readonly method: Method;
  readonly preferred: PairArm | 'none';
  readonly control: PairSide;
  readonly variant: PairSide;
  /** Vastgelegd (pair.trial) of afgeleid uit een volle reeks zonder vastgelegde keuze. */
  readonly recorded: boolean;
  /**
   * Hoe zeker de winnaar is, uit de koppen. Koos je zelf een andere winnaar dan de berekende, dan telt je eigen oordeel als duidelijk;
   * een oud blind paar (twee koppen naast elkaar) ook. null zonder winnaar.
   */
  readonly strength: VerdictStrength | null;
}

/**
 * Alle uitslagen: de vastgelegde (pair.trial) en, voor een volle reeks zonder vastgelegde keuze, de uitslag uit de koppen. Zo telt
 * een proef ook mee als de laatste kop niet geproefd is (vergeten proeven kwam vaak voor, review 6 dec).
 */
export function seriesOutcomes(facts: FactState): SeriesOutcome[] {
  const out: SeriesOutcome[] = [];
  for (const [id, tr] of facts.trials) {
    const d = tr.data;
    const s = d.preferred === 'none' || !d.beanId ? null : seriesFrom(facts, id, d.beanId);
    const v = s ? seriesVerdict(facts, s) : null;
    const strength: VerdictStrength | null = d.preferred === 'none' ? null : v && v.preferred === d.preferred ? v.strength : 'clear';
    out.push({ id, strength, at: tr.at, lever: d.kind === 'technique' || d.kind === 'water' || d.kind === 'grind' ? d.kind : d.kind === 'strength' ? 'strength' : 'other', beanId: d.beanId, method: d.method, preferred: d.preferred, control: d.control, variant: d.variant, recorded: true });
  }
  const seen = new Set<string>();
  for (const id of facts.cupOrder) {
    const c = facts.cups.get(id)!;
    if (!c.trialId || c.trialArm === null || !c.beanId || seen.has(c.trialId) || facts.trials.has(c.trialId)) continue;
    seen.add(c.trialId);
    const s = seriesFrom(facts, c.trialId, c.beanId);
    if (!s || !s.complete) continue;
    const v = seriesVerdict(facts, s);
    if (v.preferred === null) continue;
    const sides = sidesOf(s);
    out.push({ id: s.id, strength: v.strength, at: s.cups[s.cups.length - 1]!.at, lever: s.lever, beanId: s.beanId, method: s.base.method, preferred: v.preferred, control: sides.control, variant: sides.variant, recorded: false });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Wat de twee kanten waren, voor pair.trial en voor het leren. */
export function sidesOf(s: Pick<ActiveSeries, 'lever' | 'key' | 'base'> & { readonly cups?: readonly CupFacts[] }): { control: PairSide; variant: PairSide } {
  const b = s.base;
  const control: PairSide = { doseG: b.doseG as never, technique: b.technique, grindClick: b.grindClick as never, water: b.water };
  // In een techniekproef heeft de variant een eigen klik (review 26 dec 2026, punt 6): die van zijn laatste kop.
  const variantCup = s.cups?.filter(c => c.trialArm === 'variant').at(-1);
  const variant: PairSide = s.lever === 'technique' ? { ...control, technique: s.key as TechniqueId, grindClick: (variantCup ? variantCup.grindClick : b.grindClick) as never }
    : s.lever === 'water' ? { ...control, water: parseMixKey(s.key) }
      : { ...control, grindClick: (b.grindClick === null ? null : b.grindClick + Number(s.key)) as never };
  return { control, variant };
}

const lastGrindTrial = (facts: FactState, beanId: string, technique: TechniqueRef, method: Method): SeriesOutcome | undefined =>
  seriesOutcomes(facts).filter(o => o.lever === 'grind' && o.beanId === beanId && o.method === method && o.control.technique === technique).at(-1);

/** Hoeveel klikken de variant van een maalproef van de controle af lag (hooguit 2). */
const grindShiftOf = (o: Pick<SeriesOutcome, 'control' | 'variant'>): number =>
  o.control.grindClick === null || o.variant.grindClick === null ? 0 : Math.max(-2, Math.min(2, o.variant.grindClick - o.control.grindClick));

/** Een gewonnen maalproef blijft staan: zoveel klikken naast het advies van de molen, voor deze zak en deze techniek. */
export function grindBiasFor(facts: FactState, beanId: string | null, technique: TechniqueRef, method: Method = 'v60'): number {
  const last = beanId ? lastGrindTrial(facts, beanId, technique, method) : undefined;
  return last?.preferred === 'variant' ? grindShiftOf(last) : 0;
}

/**
 * Wat een maalproef met de klik doet. De molen gaat uit van de klik van de laatste kop, en daar kan iets van een proef in zitten:
 * kop 2 en 4 van de proef zelf, of een kop die de gewonnen voorkeur al had (`included`). Dat gaat er eerst af; daarna komt de
 * voorkeur (`clicks`, 0 zonder winst) er één keer bij. Review 26 dec 2026: anders schoof een gewonnen klik bij elke kop door
 * (17 → 19 → 20), en bleef de molen op de klik van kop 4 staan, ook als de gewone klik won.
 */
export interface GrindPreference { readonly clicks: number; readonly lastClick: number; readonly included: number; readonly strength: VerdictStrength | null }
export function grindPreferenceFor(facts: FactState, beanId: string | null, technique: TechniqueRef, method: Method): GrindPreference | null {
  // Dezelfde kop waar de molen van uitgaat (currentClickFor): de laatste met deze techniek van deze zak, anders van een andere zak.
  const cups = facts.cupOrder.map(id => facts.cups.get(id)!).filter(x => x.method === method && x.technique === technique && x.grindClick !== null);
  const c = (beanId ? cups.filter(x => x.beanId === beanId).at(-1) : undefined) ?? cups.at(-1);
  if (!c) return null;
  const clicks = grindBiasFor(facts, beanId, technique, method);
  const included = c.beanId ? grindShiftIn(facts, c, c.beanId, technique, method) : 0;
  if (clicks === 0 && included === 0) return null;
  return { clicks, lastClick: c.grindClick!, included, strength: clicks === 0 || !beanId ? null : lastGrindTrial(facts, beanId, technique, method)?.strength ?? null };
}
function grindShiftIn(facts: FactState, c: CupFacts, beanId: string, technique: TechniqueRef, method: Method): number {
  const own = c.trialId === null ? null : parseTrialId(c.trialId);
  if (own?.lever === 'grind') return c.trialArm === 'variant' ? Number(own.key) : 0;
  // Een latere kop: de voorkeur zoals die bij het plannen bekend was. Wie kop 4 pas na de volgende kop proeft, zette die nog zonder.
  const o = lastGrindTrial(facts, beanId, technique, method);
  if (!o) return 0;
  if (o.recorded && o.at <= c.at) return o.preferred === 'variant' ? grindShiftOf(o) : 0;
  const s = seriesFrom(facts, o.id, beanId);
  return s?.complete && seriesVerdict(facts, s, c.at).preferred === 'variant' ? grindShiftOf(o) : 0;
}

/**
 * Is de waterproef voor deze zak klaar? Een duidelijke uitslag geldt voor alle koffie: water is voor elke zak hetzelfde. Geen verschil of
 * een lichte aanwijzing geldt alleen voor de zak van die proef (review 26 dec 2026, punt 8: eerst sloot die het water voorgoed af).
 */
export function waterOutcome(facts: FactState, beanId: string | null): SeriesOutcome | null {
  return seriesOutcomes(facts).filter(o => o.lever === 'water' && (o.strength === 'clear' || o.beanId === beanId)).at(-1) ?? null;
}
const waterTriedBefore = (facts: FactState): boolean => seriesOutcomes(facts).some(o => o.lever === 'water');

// ───────────────────────────── de smaaklus ─────────────────────────────

export interface TasteSignals {
  readonly tasted: number;
  readonly misses: number;
  /** Zuurgraad vlak of fruit gemist, en niet scherp: dat is waar minder alkaliniteit op kan helpen. */
  readonly flatOrNoFruit: number;
  readonly bitterOrDrying: number;
  readonly sourOrHollow: number;
}

/** De laatste geproefde koppen van de zak: hoe vaak vlak, fruit gemist of doel niet (helemaal) geraakt, en welke kant de afdronk op wijst. */
export function tasteSignals(facts: FactState, beanId: string | null): TasteSignals {
  if (!beanId) return { tasted: 0, misses: 0, flatOrNoFruit: 0, bitterOrDrying: 0, sourOrHollow: 0 };
  const recent = cupsOfBean(facts, beanId).filter(c => c.tasting).slice(-TASTE_LOOP.WINDOW);
  let misses = 0, flatOrNoFruit = 0, bitterOrDrying = 0, sourOrHollow = 0;
  for (const c of recent) {
    const t = c.tasting!;
    if (t.acidity === 'flat' || t.missed === 'fruit' || t.goalHit === 'no' || t.goalHit === 'almost') misses++;
    if (t.acidity !== 'sharp' && (t.acidity === 'flat' || t.missed === 'fruit')) flatOrNoFruit++;
    if (t.finish.includes('bitter') || t.finish.includes('drying')) bitterOrDrying++;
    if (t.acidity === 'sharp' || t.finish.includes('hollow')) sourOrHollow++;
  }
  return { tasted: recent.length, misses, flatOrNoFruit, bitterOrDrying, sourOrHollow };
}

/** Wat het voorstel zegt als de alkaliniteit ontbreekt (en water dus niet als eerste proef kan). */
export const WATER_HINT = 'Eerst het water proberen? Vul bij je instellingen onder Water de alkaliniteit in; dan kan de app een waterproef voorstellen.';

/**
 * Is er een smaakreden voor een waterproef, en is water nog niet beslist? Alkaliniteit dempt zuur en fruit; miste je body of zoet, of was
 * hij juist scherp, dan is minder alkaliniteit geen antwoord (review 26 dec 2026, punt 9).
 */
const waterReason = (facts: FactState, beanId: string | null): boolean =>
  tasteSignals(facts, beanId).flatOrNoFruit >= TASTE_LOOP.MIN_MISSES && !waterOutcome(facts, beanId);

/** Er is een reden voor een waterproef, maar de alkaliniteit is onbekend: dan kan de smaaklus hem niet voorstellen. */
export function waterHintNeeded(facts: FactState, water: WaterInfo | undefined, beanId: string | null): boolean {
  return water !== undefined && water.alkalinityCaCO3 === null && waterReason(facts, beanId);
}

/** Smaaklus aan voor deze zak en dit doel (dezelfde voorwaarde als in proposeSeries)? */
export function tasteLoopOn(facts: FactState, beanId: string | null, goal: Goal | null): boolean {
  const sig = tasteSignals(facts, beanId);
  return goal === 'bright' && sig.tasted >= TASTE_LOOP.MIN_TASTED && sig.misses >= TASTE_LOOP.MIN_MISSES;
}

export interface SeriesProposal {
  readonly id: string;
  readonly lever: TrialLever;
  readonly key: string;
  readonly basis: 'taste' | 'rule' | 'similar';
  readonly why: string;
  readonly code: string;
}

export interface ProposeInput {
  readonly beanId: string | null;
  readonly goal: Goal | null;
  readonly water?: WaterInfo;
  /** De techniek die nu gezet wordt (de controle). */
  readonly technique: TechniqueRef;
  /** De klik die nu geadviseerd wordt, of null. */
  readonly click: number | null;
  /** Het bereik waarbinnen de molen adviseert; een maalproef gaat daar niet buiten (de winnaar zou dan toch niet blijven staan). */
  readonly clickRange?: { readonly lo: number; readonly hi: number };
  /** Een kandidaat uit de techniekregels (technique.ts), of null. */
  readonly techniqueCandidate: { readonly variant: TechniqueId; readonly basis: 'rule' | 'similar' } | null;
}

function unusedId(facts: FactState, lever: TrialLever, beanId: string, key: string): string {
  const idFor = (k: number): string => `${PREFIX[lever]}:${beanId}:${key}:${k}`;
  let n = 1;
  while (facts.trials.has(idFor(n)) || [...facts.cups.values()].some(c => c.trialId === idFor(n))) n++;
  return idFor(n);
}

/**
 * Een nieuwe proef om en om, of null. Nooit als er al een loopt, en niet direct na een proef: eerst één gewone kop.
 * Met de smaaklus eerst water, dan techniek, dan maling; zonder smaaklus alleen een kandidaat uit de techniekregels.
 * Is water op een andere zak al geprobeerd zonder duidelijke uitslag, dan komt het hier als laatste in plaats van als eerste.
 */
export function proposeSeries(facts: FactState, inp: ProposeInput): SeriesProposal | null {
  const beanId = inp.beanId;
  if (!beanId) return null;
  const last = cupsOfBean(facts, beanId).filter(gezet).at(-1);
  if (last && last.trialId !== null) return null;
  const sig = tasteSignals(facts, beanId);
  const loop = tasteLoopOn(facts, beanId, inp.goal);
  const missText = `In ${sig.misses} van je laatste ${sig.tasted} koppen van deze zak was de zuurgraad vlak, kwam het fruit niet door of werd je doel niet helemaal geraakt.`;
  // Water komt eerst, maar alleen met een bekende alkaliniteit. Ontbreekt die, dan zegt het voorstel hoe je water alsnog kunt
  // proberen (6 dec 2026: zonder alkaliniteit sloeg de smaaklus het water zonder uitleg over).
  const hint = loop && waterHintNeeded(facts, inp.water, beanId) ? ` ${WATER_HINT}` : '';
  if (loop) {
    // 1. Water: alleen bij een vlakke of fruitarme kop, als de alkaliniteit bekend en te hoog is, en water nog niet beslist is.
    const waterTrial = (): SeriesProposal | null => {
      if (!inp.water || !waterReason(facts, beanId)) return null;
      const mix = waterTrialMix(inp.water, inp.water.dilution);
      if (!mix || sameMix(mix, inp.water.dilution)) return null;
      const now = mixed(inp.water, inp.water.dilution).alkalinityCaCO3!;
      const then = mixed(inp.water, mix).alkalinityCaCO3!;
      return {
        id: unusedId(facts, 'water', beanId, mixKey(mix)), lever: 'water', key: mixKey(mix), basis: 'taste', code: 'trial.taste_water',
        why: `In ${sig.flatOrNoFruit} van je laatste ${sig.tasted} koppen van deze zak was de zuurgraad vlak of kwam het fruit niet door. Je water heeft een alkaliniteit van ongeveer ${Math.round(now)} mg/L; de SCA mikt op ongeveer 40, en alkaliniteit dempt de zuren. Met ${mixLabel(mix)} wordt het ongeveer ${Math.round(then)}. Of je dat proeft, beslist de proef.`
      };
    };
    const waterLast = waterTriedBefore(facts);
    const first = waterLast ? null : waterTrial();
    if (first) return first;
    // 2. Techniek uit de regels.
    if (inp.techniqueCandidate) {
      const t = inp.techniqueCandidate.variant;
      return { id: unusedId(facts, 'technique', beanId, t), lever: 'technique', key: t, basis: 'taste', code: 'trial.taste_technique',
        why: `${missText} Een andere techniek kan dat veranderen: ${nameOf(t)} tegen ${nameOf(inp.technique)}.${hint}` };
    }
    // 3. Maling: alleen als je eigen afdronk een richting geeft (bitter of droog → grover; zuur of hol → fijner), en nog niet beslist.
    const decided = seriesOutcomes(facts).some(o => o.lever === 'grind' && o.beanId === beanId);
    const d = sig.bitterOrDrying > 0 && sig.sourOrHollow === 0 ? 1 : sig.sourOrHollow > 0 && sig.bitterOrDrying === 0 ? -1 : 0;
    const fitsRange = inp.click !== null && (!inp.clickRange || (inp.click + d >= inp.clickRange.lo && inp.click + d <= inp.clickRange.hi));
    if (!decided && d !== 0 && inp.click !== null && fitsRange) {
      const key = d > 0 ? '+1' : '-1';
      return { id: unusedId(facts, 'grind', beanId, key), lever: 'grind', key, basis: 'taste', code: 'trial.taste_grind',
        why: `${missText} Je proefde ${d > 0 ? 'bitter of droog' : 'zuur of hol'}; de gangbare vuistregel is dan ${d > 0 ? 'iets grover' : 'iets fijner'} malen. Of het je kop beter maakt, beslist de proef: klik ${inp.click} tegen klik ${inp.click + d}.${hint}` };
    }
    return waterLast ? waterTrial() : null;
  }
  if (inp.techniqueCandidate) {
    const t = inp.techniqueCandidate.variant;
    return { id: unusedId(facts, 'technique', beanId, t), lever: 'technique', key: t, basis: inp.techniqueCandidate.basis, code: 'trial.rule_technique',
      why: `${nameOf(t)} past volgens de regels misschien beter bij deze zak dan ${nameOf(inp.technique)}.` };
  }
  return null;
}
