// Engine 3 · stap 5 · techniekkeuze.
//
// V60 (sinds 27 dec 2026, docs/engine3/24-koppeling-boon-en-recept.md), in deze volgorde:
//   1. zelf gekozen; 2. een gewonnen proef met deze zak; 3. gewonnen proeven bij vergelijkbare zakken;
//   4. de eerste twee koppen van een koffie: twee verschillende recepten uit de lijst die bij die soort koffie hoort;
//   5. daarna het recept waarvan je eigen sterren het meeste laten verwachten (taste-model.ts). Af en toe is dat een recept om te
//      vergelijken. De app stelt hier geen techniekproef meer voor; proeven over water en maling blijven, en een techniekproef die al
//      loopt gaat gewoon door (engine.ts).
// Chemex: het recept per portie (besluit Jelle) wordt direct gezet; een ander Chemex-recept komt als proef om en om, pas na
// MIN_CONTROL_CUPS geproefde koppen, nooit twee tegelijk en niet direct na een vorige.
// Een techniek zonder gietschema in de bron wordt nooit gekozen (Osmotic Flow is om die reden verwijderd, keuze Jelle 10 nov 2026).
// Zuiver: feiten en vraag in, keuze uit.

import { HOFFMANN, KASUYA_SHARE_RULES, ONE_CUP_MAX_G, SELECTION_RULES, type RuleWhen, type SelectionRule } from './data/selection-rules.ts';
import { TAG_CATEGORY } from './data/flavor-wheel.ts';
import { TECHNIQUES, TECHNIQUE_BY_ID, fitsMethod } from './data/techniques.ts';
import { fitsInV60 } from './recipe.ts';
import { isTrialId, seriesById, seriesOutcomes, type VerdictStrength } from './series.ts';
import type { CupFacts, FactState, TrialFacts } from './state.ts';
import { bestBy, ORDER_BONUS, outlook, type StarCup } from './taste-model.ts';
import type { FeedbackSignal, Method, Reason, RoastLevel, TechniqueId, TechniqueRef, WheelCategory } from './types.ts';

export const TECHNIQUE_MODEL_VERSION = 'e3-technique-0.2';

const KASUYA: TechniqueId = 'kasuya_46';
/** Chemex: minimaal aantal geproefde koppen met het startrecept van deze zak vóór een proef. */
export const MIN_CONTROL_CUPS = 2;
/** Netto gewonnen proeven bij vergelijkbare zakken vóór het de standaard wordt. */
export const SIMILAR_NET_WINS_DEFAULT = 2;
/** V60: zoveel koppen van een koffie komen uit de lijst; daarna beslissen je sterren. */
export const ORDER_CUPS = 2;
/** Zoveel koppen haal je ongeveer uit een zak als de grootte niet bekend is; verder vooruit kijkt de keuze ook niet. */
export const CUPS_PER_BAG = 10;
const CUPS_AHEAD_MAX = 15;
/** Een klacht telt als terugkerend bij minstens dit aantal van de laatste vier koppen van de zak. */
export const RECURRING_MIN = 2;

export type Feedback = FeedbackSignal;

export interface TechniqueRequest {
  readonly beanId: string | null;
  readonly method: Method;
  /** Gewenste kopgrootte in g, of null. */
  readonly cupG: number | null;
  /** Zelf gekozen techniek: die wint altijd. */
  readonly technique: TechniqueId | null;
  /** Wat de engine zelf niet kan zien, bijvoorbeeld ongelijk doorlopen (nu alleen 'uneven_drain'). */
  readonly feedback?: readonly Feedback[];
}

/** order = uit de lijst bij deze soort koffie; stars = op je eigen sterren; rule_direct = het startrecept per portie (Chemex). */
export type TechniqueSource = 'user' | 'won_trial' | 'similar_wins' | 'order' | 'stars' | 'rule_direct';

export interface TechniqueTrialPlan {
  readonly id: string;
  readonly control: TechniqueId;
  readonly variant: TechniqueId;
  readonly basis: 'rule' | 'similar';
  readonly ruleId: string | null;
}

export interface TechniqueChoice {
  readonly version: string;
  /** Wat er nu gezet wordt. */
  readonly technique: TechniqueId;
  /** Alleen bij Kasuya: aandeel van de eerste giet in de eerste 40 %. */
  readonly kasuyaFirstPourShare: number | null;
  /** Het aandeel dat bij Kasuya voor deze zak hoort, ook als er nu een ander recept gezet wordt (voor een lopende proef met Kasuya). */
  readonly kasuyaShareOfBean: number | null;
  readonly source: TechniqueSource;
  readonly ruleId: string | null;
  readonly matchedRules: readonly string[];
  readonly reasons: readonly Reason[];
  /** Chemex: hooguit één voorstel voor een techniekproef; null als er geen is of er al een loopt. Op de V60 altijd null. */
  readonly trial: TechniqueTrialPlan | null;
  /** Chemex: een eerder voorgestelde proef zonder uitslag. Een lopende proef om en om op de V60 volgt uit activeSeries (engine.ts). */
  readonly pendingTrialId: string | null;
}

// ───────────────────────────── kenmerken van de zak ─────────────────────────────

export function categoriesOf(tags: readonly string[]): WheelCategory[] {
  const out = new Set<WheelCategory>();
  for (const t of tags) { const c = TAG_CATEGORY.get(t); if (c) out.add(c); }
  return [...out];
}

type RoastClass = 'light' | 'medium' | 'dark';
export function roastClassOf(r: RoastLevel | null | undefined): RoastClass | null {
  if (!r) return null;
  return r === 'light' || r === 'light_medium' ? 'light' : r === 'medium' ? 'medium' : 'dark';
}

interface BeanProfile { readonly process: string | null; readonly special: boolean; readonly roast: RoastLevel | null; readonly roastClass: RoastClass | null; readonly categories: readonly WheelCategory[] }

function profileOf(facts: FactState, beanId: string | null): BeanProfile {
  const b = beanId ? facts.beans.get(beanId) : undefined;
  const base = b?.fields.process?.base;
  const roast = b?.fields.roastLevel ?? null;
  const special = !!b?.fields.process && (b.fields.process.experimental || b.fields.process.fermentation.length > 0);
  return { process: base && base !== 'unknown' ? base : null, special, roast, roastClass: roastClassOf(roast), categories: categoriesOf(b?.fields.notes?.tags ?? []) };
}

/** Vergelijkbaar: zelfde proces en brandingklasse, en minstens één gedeelde smaakcategorie. */
export function similarBeans(a: Omit<BeanProfile, 'special'>, b: Omit<BeanProfile, 'special'>): boolean {
  if (!a.process || a.process !== b.process || !a.roastClass || a.roastClass !== b.roastClass) return false;
  return a.categories.some(c => b.categories.includes(c));
}

/** Terugkerende klachten uit de laatste vier geproefde koppen van de zak. */
export function recurringFeedback(facts: FactState, beanId: string | null): Set<Feedback> {
  const cups = facts.cupOrder.map(id => facts.cups.get(id)!).filter(c => c.beanId === beanId && c.tasting !== null).slice(-4);
  const count: Record<'sour_or_hollow' | 'drying', number> = { sour_or_hollow: 0, drying: 0 };
  for (const c of cups) {
    const t = c.tasting!;
    if (t.acidity === 'sharp' || t.finish.includes('hollow')) count.sour_or_hollow++;
    if (t.finish.includes('drying')) count.drying++;
  }
  const out = new Set<Feedback>();
  if (count.sour_or_hollow >= RECURRING_MIN) out.add('sour_or_hollow');
  if (count.drying >= RECURRING_MIN) out.add('drying');
  return out;
}

function ruleMatches(w: RuleWhen, req: Pick<TechniqueRequest, 'method' | 'cupG'>, p: BeanProfile, fb: ReadonlySet<Feedback>): boolean {
  if (w.method !== undefined && w.method !== req.method) return false;
  if (w.processBase !== undefined && !(p.process !== null && (w.processBase as readonly string[]).includes(p.process))) return false;
  if (w.special !== undefined && w.special !== p.special) return false;
  if (w.roast !== undefined && !(p.roast !== null && w.roast.includes(p.roast))) return false;
  if (w.noteCategoryAny !== undefined && !w.noteCategoryAny.some(c => p.categories.includes(c))) return false;
  if (w.feedbackAny !== undefined && !w.feedbackAny.some(f => fb.has(f))) return false;
  if (w.maxCupG !== undefined && !(req.cupG !== null && req.cupG <= w.maxCupG)) return false;
  if (w.minCupG !== undefined && !(req.cupG !== null && req.cupG >= w.minCupG)) return false;
  return true;
}

// ───────────────────────────── eigen proefuitkomsten ─────────────────────────────

interface Outcome { readonly at: number; readonly control: TechniqueRef | null; readonly variant: TechniqueRef | null; readonly winner: TechniqueRef | null; readonly loser: TechniqueRef | null; readonly decisive: boolean; readonly strength: VerdictStrength | null }

function outcomesOf(trials: Iterable<TrialFacts>, strengths: ReadonlyMap<string, VerdictStrength | null>, beanFilter: (beanId: string | null) => boolean): Outcome[] {
  const out: Outcome[] = [];
  for (const tr of trials) {
    const d = tr.data;
    if (d.kind !== 'technique' || !beanFilter(d.beanId)) continue;
    const c = d.control.technique, v = d.variant.technique;
    const decisive = (d.preferred === 'control' || d.preferred === 'variant') && c !== null && v !== null && c !== v;
    out.push({ at: tr.at, control: c, variant: v, decisive, strength: strengths.get(d.trialId) ?? null,
      winner: !decisive ? null : d.preferred === 'control' ? c : v,
      loser: !decisive ? null : d.preferred === 'control' ? v : c });
  }
  return out.sort((x, y) => x.at - y.at);
}

/** Een techniek met gietschema die bij deze brewer hoort (Chemex-recepten niet op de V60 en omgekeerd). */
const usable = (t: TechniqueId, method: Method): boolean => { const d = TECHNIQUE_BY_ID.get(t); return d !== undefined && d.reference.pours !== null && fitsMethod(d, method); };

const NO_FEEDBACK: ReadonlySet<Feedback> = new Set();
const feedbackOf = (facts: FactState, req: TechniqueRequest): Set<Feedback> => new Set([...recurringFeedback(facts, req.beanId), ...(req.feedback ?? [])]);
const rulesFor = (req: Pick<TechniqueRequest, 'method' | 'cupG'>, p: BeanProfile, fb: ReadonlySet<Feedback>): SelectionRule[] =>
  SELECTION_RULES.filter(r => ruleMatches(r.when, req, p, fb)).sort((x, y) => y.priority - x.priority);

/** Welke regels gelden voor deze zak en deze vraag, op volgorde van prioriteit (voor uitleg en tests). */
export function matchedRulesFor(facts: FactState, req: TechniqueRequest): SelectionRule[] {
  return rulesFor(req, profileOf(facts, req.beanId), feedbackOf(facts, req));
}

// ───────────────────────────── V60: de lijst en je sterren ─────────────────────────────

const V60_TECHNIQUES: readonly TechniqueId[] = TECHNIQUES.filter(t => t.reference.pours !== null && fitsMethod(t, 'v60')).map(t => t.id);
const isOneCup = (cupG: number | null): boolean => cupG !== null && cupG <= ONE_CUP_MAX_G;
/**
 * Het recept van Hoffmann voor één kop kiest de app niet voor een grote kop; de bron geeft het alleen voor 250 g. En een recept waarvan de
 * grootste giet bij deze kop niet in één keer in de V60 past (Hedrick), kiest de app ook niet zelf.
 */
const fitsCup = (t: TechniqueId, cupG: number | null): boolean => (t !== 'hoffmann_one_cup' || isOneCup(cupG)) && (cupG === null || fitsInV60(t, cupG));

interface Order { readonly rules: readonly SelectionRule[]; readonly list: readonly TechniqueId[] }
/**
 * De lijst voor deze koffie: recepten tegen een klacht vooraan, dan die van de soort koffie (alleen de eerste regel die past). Blijven er bij
 * een grote kop minder dan twee over (donker: Hedrick valt af), dan vult de algemene lijst aan: kop 1 en 2 zijn altijd twee recepten.
 */
function orderOf(p: BeanProfile, cupG: number | null, fb: ReadonlySet<Feedback>): Order {
  const hit = rulesFor({ method: 'v60', cupG }, p, fb);
  const kind = hit.find(r => r.when.feedbackAny === undefined)!;
  const rules = [...hit.filter(r => r.when.feedbackAny !== undefined), kind];
  const named = (rs: readonly SelectionRule[]): TechniqueId[] => [...new Set(rs.flatMap(r => r.suggest).map(t => (t === HOFFMANN ? (isOneCup(cupG) ? 'hoffmann_one_cup' : 'hoffmann_ultimate') : t)))].filter(t => fitsCup(t, cupG));
  const list = named(rules);
  return { rules, list: list.length >= ORDER_CUPS ? list : named([...rules, SELECTION_RULES.find(r => r.id === 'fallback')!]) };
}
/** De recepten die volgens de tabel bij deze zak passen, op volgorde (V60). */
export function techniqueOrderFor(facts: FactState, req: Omit<TechniqueRequest, 'method' | 'technique'>): readonly TechniqueId[] {
  return orderOf(profileOf(facts, req.beanId), req.cupG, feedbackOf(facts, { ...req, method: 'v60', technique: null })).list;
}
const bonusIn = (o: Order, t: TechniqueId): number => ORDER_BONUS[o.list.indexOf(t)] ?? 0;

/** Soort koffie voor het leren over zakken heen: proces (of bijzonder bewerkt) en branding. Zonder proces is er niets te delen. */
const classOf = (p: BeanProfile): string | null => (p.special ? `special|${p.roastClass}` : p.process ? `${p.process}|${p.roastClass}` : null);
/** Alleen klaargezet telt niet; een kop die je proefde is altijd gezet. */
export const isBrewed = (c: CupFacts): boolean => c.status !== 'planned' || c.tasting !== null;
/** Kop zonder zak: elke kop kan andere koffie zijn. */
const bagKey = (c: CupFacts): string => c.beanId ?? `kop:${c.brewId}`;
/** Hoeveel er in de kop kwam; zonder meting het water min wat de koffie vasthoudt (ongeveer 1,9 g per gram, zoals in engine.ts). */
const cupSizeOf = (c: CupFacts): number => c.cupG ?? c.waterG - 1.9 * c.doseG;

/** Alle V60-koppen met sterren, ook die waarbij je het recept zelf koos of die bij een proef hoorden. */
function starCups(facts: FactState, orderNow: Order, beanId: string | null): StarCup[] {
  const out: StarCup[] = [];
  for (const id of facts.cupOrder) {
    const c = facts.cups.get(id)!;
    const stars = c.tasting?.liking ?? null;
    if (c.method !== 'v60' || stars === null || !V60_TECHNIQUES.includes(c.technique as TechniqueId)) continue;
    const p = profileOf(facts, c.beanId), technique = c.technique as TechniqueId;
    const order = c.beanId !== null && c.beanId === beanId ? orderNow : orderOf(p, cupSizeOf(c), NO_FEEDBACK);
    out.push({ bag: bagKey(c), beanClass: classOf(p), technique, stars, bonus: bonusIn(order, technique) });
  }
  return out;
}

/** Koppen die nog uit deze zak komen, deze meegerekend. Met een zakgrootte geteld, anders ongeveer CUPS_PER_BAG per zak. */
function cupsLeftIn(facts: FactState, beanId: string): number {
  const bean = facts.beans.get(beanId);
  const from = bean?.bags.at(-1)?.from ?? 0;
  const cups = facts.cupOrder.map(id => facts.cups.get(id)!).filter(c => c.beanId === beanId && isBrewed(c) && c.at >= from);
  const size = bean?.fields.bagSizeG ?? null;
  const left = size ? Math.floor((size - cups.reduce((a, c) => a + c.doseG, 0)) / (cups.at(-1)?.doseG ?? 15)) : CUPS_PER_BAG - cups.length;
  return Math.min(CUPS_AHEAD_MAX, Math.max(1, left));
}

const avg = (xs: readonly number[]): number => xs.reduce((a, x) => a + x, 0) / xs.length;
const nl = (x: number): string => (Math.round(x * 100) / 100).toString().replace('.', ',');
const cupsText = (n: number): string => (n === 1 ? '1 kop' : `${n} koppen`);

interface V60Pick { readonly technique: TechniqueId; readonly source: 'order' | 'stars'; readonly ruleId: string; readonly reason: Reason }
function chooseV60(facts: FactState, req: TechniqueRequest, profile: BeanProfile, fb: ReadonlySet<Feedback>): V60Pick {
  const order = orderOf(profile, req.cupG, fb);
  const cups = starCups(facts, order, req.beanId);
  const q = { bag: req.beanId ?? 'geen zak', beanClass: classOf(profile) };
  const look = (ts: readonly TechniqueId[], left: number) => outlook(cups, q, ts, t => bonusIn(order, t), left);
  const ruleOf = (t: TechniqueId): SelectionRule => order.rules.find(r => r.suggest.some(x => x === t || (x === HOFFMANN && t.startsWith('hoffmann')))) ?? order.rules.at(-1)!;
  const fromOrder = (t: TechniqueId, code: string, text: string): V60Pick => ({ technique: t, source: 'order', ruleId: ruleOf(t).id, reason: reason(code, text) });
  const mostStars = ' Van de recepten die hierbij passen verwacht de app hier de meeste sterren van, op basis van je eerdere koppen.';

  const brewed = req.beanId === null ? [] : facts.cupOrder.map(id => facts.cups.get(id)!).filter(c => c.beanId === req.beanId && c.method === 'v60' && isBrewed(c));
  const free = order.list.filter(t => !brewed.some(c => c.technique === t));

  // Kop 1 (en elke kop zonder zak): het recept uit de lijst met de hoogste verwachting; zonder eigen sterren is dat het eerste.
  if (brewed.length === 0) {
    const t = bestBy(look(order.list, 1), o => o.expected).technique;
    const why = `${ruleOf(t).why}${t === order.list[0] ? '' : mostStars}`;
    return req.beanId === null ? fromOrder(t, 'technique.no_bag', `${nameOf(t)}, want er is geen zak gekozen. ${why}`) : fromOrder(t, 'technique.order_first', `${nameOf(t)} voor de eerste kop van deze koffie. ${why}`);
  }
  // Kop 2: een ander recept uit de lijst, en dan dat waar je bij dit soort koffie nog het minst van weet.
  if (brewed.length < ORDER_CUPS && free.length > 0) {
    const known = (t: TechniqueId): number => Math.min(3, cups.filter(c => c.technique === t && c.beanClass !== null && c.beanClass === q.beanClass).length);
    const t = free.reduce((a, x) => (known(x) < known(a) ? x : a));
    return fromOrder(t, 'technique.order_next', `${nameOf(t)} voor de tweede kop van deze koffie: een ander recept dat erbij past. Zo kan de app vergelijken wat jij lekkerder vindt.`);
  }
  // Daarna beslissen je sterren, over alle recepten; de lijst staat vooraan en geeft een kleine voorsprong.
  const pool = [...order.list, ...V60_TECHNIQUES.filter(t => !order.list.includes(t) && fitsCup(t, req.cupG))];
  const all = look(pool, cupsLeftIn(facts, req.beanId!));
  const pick = bestBy(all, o => o.score).technique, top = bestBy(all, o => o.expected).technique;
  const here = cups.filter(c => c.bag === q.bag), mine = here.filter(c => c.technique === pick), elsewhere = cups.filter(c => c.technique === pick && c.bag !== q.bag);
  const proof = mine.length ? ` Je gaf het bij deze koffie gemiddeld ${nl(avg(mine.map(c => c.stars)))} sterren (${cupsText(mine.length)}).`
    : elsewhere.length ? ` Je gaf het bij andere koffie gemiddeld ${nl(avg(elsewhere.map(c => c.stars)))} sterren (${cupsText(elsewhere.length)}).` : ` Je hebt het nog geen sterren gegeven${order.list.includes(pick) ? ', maar het past bij dit soort koffie' : ''}.`;
  const complaint = ruleOf(pick).when.feedbackAny ? ` ${ruleOf(pick).why}` : '';
  const ask = here.length ? '' : ' Geef je koppen van deze koffie sterren, dan leert de keuze ervan.';
  const text = pick === top
    ? `${nameOf(pick)}: hiervan verwacht de app bij deze koffie de meeste sterren.${complaint}${proof}${ask}`
    : `${nameOf(pick)} om te vergelijken. ${nameOf(top)} staat bij deze koffie nu bovenaan, maar het scheelt weinig en van ${nameOf(pick)} weet de app nog minder.${complaint}${proof}${ask}`;
  return { technique: pick, source: 'stars', ruleId: order.rules.at(-1)!.id, reason: reason(pick === top ? 'technique.stars_best' : 'technique.stars_compare', text) };
}

// ───────────────────────────── de keuze ─────────────────────────────

const reason = (code: string, text: string): Reason => ({ module: 'technique', code, text });
const nameOf = (t: TechniqueId): string => TECHNIQUE_BY_ID.get(t)?.name ?? t;

export function chooseTechnique(facts: FactState, req: TechniqueRequest): TechniqueChoice {
  const profile = profileOf(facts, req.beanId);
  const fb = feedbackOf(facts, req);
  const matched = rulesFor(req, profile, fb);
  const matchedIds = matched.map(r => r.id);
  const share = KASUYA_SHARE_RULES.find(r => ruleMatches(r.when, req, profile, fb))?.share ?? null;
  const reasons: Reason[] = [];
  const finish = (technique: TechniqueId, source: TechniqueSource, ruleId: string | null, trial: TechniqueTrialPlan | null, pending: string | null): TechniqueChoice => ({
    version: TECHNIQUE_MODEL_VERSION, technique, kasuyaFirstPourShare: technique === KASUYA ? share : null, kasuyaShareOfBean: share, source, ruleId,
    matchedRules: matchedIds, reasons, trial, pendingTrialId: pending
  });

  // 1. Zelf gekozen.
  if (req.technique) {
    reasons.push(reason('technique.user_choice', `Je koos zelf ${nameOf(req.technique)}.`));
    return finish(req.technique, 'user', null, null, null);
  }

  // 2. Eigen uitkomsten voor deze zak. Naast de vastgelegde proeven ook een volle proef om en om waarvan de uitslag uit de koppen
  // komt (review 6 dec 2026): zo telt een proef ook als de laatste kop niet geproefd is.
  const outcomes = seriesOutcomes(facts);
  const strengths = new Map(outcomes.map(o => [o.id, o.strength]));
  const derived = outcomes.filter(o => !o.recorded);
  const allTrials: TrialFacts[] = [...facts.trials.values(), ...derived.filter(o => o.lever === 'technique').map(o => ({ at: o.at as never, data: {
    trialId: o.id, beanId: o.beanId, method: req.method, waterG: 0 as never, kind: 'technique' as const, control: o.control, variant: o.variant, preferred: o.preferred, brighter: null } }))];
  const own = outcomesOf(allTrials, strengths, b => b === req.beanId);
  const decisiveOwn = own.filter(o => o.decisive);
  // De laatste winnaar die bij deze brewer past (een V60-winnaar telt niet voor de Chemex).
  const latestWin = [...decisiveOwn].reverse().find(o => o.winner && !String(o.winner).startsWith('legacy:') && usable(o.winner as TechniqueId, req.method));
  if (latestWin && latestWin.winner && !String(latestWin.winner).startsWith('legacy:') && usable(latestWin.winner as TechniqueId, req.method)) {
    const t = latestWin.winner as TechniqueId;
    reasons.push(reason('technique.won_trial', latestWin.strength === 'hint' ? `${nameOf(t)} kwam iets beter uit jouw proef met deze zak. Dat is een lichte aanwijzing.` : `${nameOf(t)} won jouw proef met deze zak.`));
    return finish(t, 'won_trial', null, null, null);
  }

  // 3. Vergelijkbare zakken.
  const tried = new Set<TechniqueRef | null>(own.map(o => o.variant));
  const similarIds = new Set<string>();
  for (const [id, b] of facts.beans) if (id !== req.beanId && similarBeans(profile, profileOf(facts, id))) similarIds.add(b.beanId);
  const sim = outcomesOf(allTrials, strengths, b => b !== null && similarIds.has(b)).filter(o => o.decisive);
  const net = new Map<string, number>();
  for (const o of sim) {
    // Een lichte aanwijzing telt even zwaar: in de meetopstelling maakte gewicht 1, 0,5 of 0 hooguit 0,7 punt uit (26 dec 2026).
    if (o.winner) net.set(String(o.winner), (net.get(String(o.winner)) ?? 0) + 1);
    if (o.loser) net.set(String(o.loser), (net.get(String(o.loser)) ?? 0) - 1);
  }
  let similarBest: { t: TechniqueId; n: number } | null = null;
  for (const [t, n] of net) if (!t.startsWith('legacy:') && n > 0 && usable(t as TechniqueId, req.method) && (!similarBest || n > similarBest.n)) similarBest = { t: t as TechniqueId, n };
  if (similarBest && similarBest.n >= SIMILAR_NET_WINS_DEFAULT && !tried.has(similarBest.t) && similarBest.t !== KASUYA) {
    reasons.push(reason('technique.similar_wins', `${nameOf(similarBest.t)} won ${similarBest.n}× vaker dan het verloor bij vergelijkbare zakken (zelfde proces en branding, gedeelde smaak).`));
    return finish(similarBest.t, 'similar_wins', null, null, null);
  }

  // 4. V60: de lijst bij deze soort koffie, daarna je eigen sterren.
  if (req.method === 'v60') {
    const v = chooseV60(facts, req, profile, fb);
    reasons.push(v.reason);
    return finish(v.technique, v.source, v.ruleId, null, null);
  }

  // 5. Chemex: het startrecept van deze portie; dat is ook de controle van een proef.
  const top = matched[0]!;
  const control = top.suggest[0]! as TechniqueId;
  reasons.push(reason('technique.rule_direct', top.why));

  // Proef: alleen met een bekende controle, zonder lopende of net afgeronde proef.
  const cups = facts.cupOrder.map(id => facts.cups.get(id)!).filter(c => c.beanId === req.beanId);
  // Een proef zonder uitslag loopt nog, tot er daarna een gewone kop van deze zak is gezet: dan vervalt hij (verbeterronde
  // 28 nov 2026, R11). Anders blokkeert een tweede kop die er nooit kwam voorgoed elke nieuwe proef voor deze zak.
  // Sinds 6 dec 2026 ook een proef om en om over water of maling; een volle reeks met een uitslag uit de koppen loopt niet meer.
  const decidedIds = new Set(derived.map(o => o.id));
  const pendingIds = new Set<string>();
  cups.forEach((c, i) => {
    if (!isTrialId(c.trialId) || facts.trials.has(c.trialId!) || decidedIds.has(c.trialId!)) return;
    // Vier koppen gezet maar te weinig ingevuld: die proef is klaar, niet lopend (review 26 dec 2026, punt 7).
    if (seriesById(facts, c.trialId!, c.beanId!)?.complete) return;
    if (!cups.slice(i + 1).some(x => x.trialId === null)) pendingIds.add(c.trialId!);
  });
  const pending = [...pendingIds][0] ?? null;
  const controlCups = cups.filter((c: CupFacts) => c.technique === control && c.tasting !== null && c.trialId === null).length;
  const recentTrialCup = cups.slice(-2).some(c => c.trialId !== null);
  let trial: TechniqueTrialPlan | null = null;
  if (pending) {
    reasons.push(reason('technique.trial_pending', 'Er loopt al een proef met deze zak; rond die eerst af.'));
  } else if (controlCups < MIN_CONTROL_CUPS) {
    if (matched.some(r => r.suggest.some(t => t !== control && usable(t as TechniqueId, req.method))) || similarBest) reasons.push(reason('technique.trial_later', `Eerst ${MIN_CONTROL_CUPS} geproefde ${nameOf(control)}-koppen van deze zak (nu ${controlCups}); daarna volgt een proef.`));
  } else if (recentTrialCup) {
    reasons.push(reason('technique.trial_cooldown', `Je hebt net een proef gezet; de volgende kop is gewoon ${nameOf(control)}.`));
  } else {
    let cand: { t: TechniqueId; basis: 'rule' | 'similar'; ruleId: string | null } | null = null;
    if (similarBest && similarBest.t !== control && !tried.has(similarBest.t)) cand = { t: similarBest.t, basis: 'similar', ruleId: null };
    for (const r of matched) {
      if (cand) break;
      for (const t of r.suggest as readonly TechniqueId[]) {
        if (t === control || tried.has(t) || !usable(t, req.method)) continue;
        cand = { t, basis: 'rule', ruleId: r.id };
        break;
      }
    }
    if (cand) {
      // Het eerste nummer dat nog niet gebruikt is: ook een vervallen proef houdt zijn id, zodat koppen niet verkeerd gepaard worden.
      const idFor = (k: number): string => `tech:${req.beanId ?? 'onbekend'}:${cand!.t}:${k}`;
      let n = 1;
      while (facts.trials.has(idFor(n)) || cups.some(c => c.trialId === idFor(n))) n++;
      trial = { id: idFor(n), control, variant: cand.t, basis: cand.basis, ruleId: cand.ruleId };
      reasons.push(reason('technique.trial', `Proef om en om: ${nameOf(cand.t)} tegen ${nameOf(control)} met deze zak, met gelijke dosis en gelijk water.`));
    }
  }
  return finish(control, 'rule_direct', top.id, trial, pending);
}
