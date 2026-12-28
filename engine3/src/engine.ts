// Engine 3 · stap 8 · samenstellen.
//
// learn() maakt van het logboek feiten; plan() zet de modules in volgorde achter elkaar:
//   techniek → water uit de kopgrootte → sterkte (dosis) → recept → molen (klik, einde) → proef.
// Alles is zuiver: dezelfde feiten en vraag geven altijd hetzelfde advies. Geen klok (de tijd zit in
// de vraag), geen toeval, geen opslag, geen netwerk.

import { DOSE_LIMITS } from './data/brewer.ts';
import { usesLowerExtraction } from './data/goal.ts';
import { TECHNIQUE_BY_ID } from './data/techniques.ts';
import { GRINDER_C3S_PRO } from './data/grinder.ts';
import { currentClickFor, grindPlan, type GrindPlan } from './grind.ts';
import { aimEnd, buildRecipe, END_NOT_LEARNED_NOTE, referenceRatio, sourceEnd } from './recipe.ts';
import { factsOf, learnFacts } from './state.ts';
import { strengthPlan, type StrengthPlan } from './strength.ts';
import { chooseTechnique, isBrewed, type TechniqueChoice } from './technique.ts';
import { activeSeries, armLabels, grindBiasFor, grindPreferenceFor, proposeSeries, SERIES_LENGTH, tasteLoopOn, WATER_HINT, undecidedSeries, waterHintNeeded, type ActiveSeries, type VerdictStrength } from './series.ts';
import { timeTasteFor } from './taste-time.ts';
import { TAP_ONLY, parseMixKey } from './data/water.ts';
import type { Advice, EndAim, Engine, EngineEvent, EngineState, Goal, Method, PlanRequest, Reason, Recipe, RoastLevel, TechniqueId, TrialProposal, TrialSeries } from './types.ts';
import type { FactState } from './state.ts';
import type { Band, Clicks, Grams, Seconds, TdsPct } from './units.ts';

export const ENGINE3_VERSION = 'e3-2026.2';

/** Zoveel gram moet de gevraagde kop van kop 1 verschillen voordat het advies zegt dat de proef de maat van kop 1 aanhoudt. */
const OTHER_SIZE_G = 15;
const UNDECIDED_NOTE = 'Je proef om en om met deze zak is klaar, maar er is te weinig ingevuld voor een uitslag. Vul bij de proefkoppen in het Logboek alsnog je sterren in, dan telt hij mee.';
/** De eerste giet van Kasuya volgt het gekozen doel (R-13 in de huidige app); Gota: zoeter 40 + 80, helderder 80 + 40. */
const GOAL_SHARE: Readonly<Record<Goal, number | null>> = { bright: 0.667, balanced: null, rich: 0.333 };

const reason = (module: Reason['module'], code: string, text: string): Reason => ({ module, code, text });
const f1 = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');
const clock = (sec: number): string => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function strengthReasons(sp: StrengthPlan): Reason[] {
  const out: Reason[] = [];
  if (sp.n === 0) {
    out.push(reason('strength', 'strength.start', `Nog geen geproefde koppen: startdosis ${f1(sp.baseDoseG)} g (verhouding 1:${f1(sp.baseRatio)} van de techniek).`));
    return out;
  }
  const steps = sp.last ? sp.last.steps : 0;
  if (steps > 0) out.push(reason('strength', 'strength.step_up', `Je laatste kop vroeg om sterker: de dosis gaat omhoog naar ${f1(sp.doseG)} g.`));
  else if (steps < 0) out.push(reason('strength', 'strength.step_down', `Je laatste kop vroeg om lichter: de dosis gaat omlaag naar ${f1(sp.doseG)} g.`));
  else if (sp.mode === 'rust') out.push(reason('strength', 'strength.rest', `Je zit op je doel (${f1(sp.targetTds)} % TDS): dosis ${f1(sp.doseG)} g.`));
  else out.push(reason('strength', 'strength.hold', `Nog niet genoeg bewijs om te schuiven: dosis ${f1(sp.doseG)} g.`));
  if (sp.bean.applies) out.push(reason('strength', 'strength.bean_offset', 'Deze zak proefde consequent anders dan je gemiddelde; daar is rekening mee gehouden.'));
  // Review 6 dec 2026, stap 4 (R14): hier stond een blind paar met een andere dosis, maar zo'n proef kan de app niet zetten (en
  // tijdens een proef om en om ligt de dosis vast). Wat wel kan: de sterkte invullen; daar leert de dosis van.
  if (sp.calibration) out.push(reason('strength', 'strength.uncertain', 'Je voorkeur voor de sterkte is nog niet zeker. Die wordt scherper met elke kop waarbij je invult of hij te slap of te sterk was.'));
  return out;
}

function grindReasons(gp: GrindPlan): Reason[] {
  const out: Reason[] = [];
  // Na een wissel van techniek kan de molen op een heel andere klik staan; de tekst zegt daarom waar deze klik vandaan komt.
  if (gp.clickSource === 'model') {
    out.push(reason('grind_time', 'grind_time.first_cup', `Klik ${gp.advice ? gp.advice.click : gp.currentClick} om mee te beginnen: met deze techniek heb je nog niet gezet. Geschat uit je koppen met andere technieken; vanaf de volgende kop rekent de molen met deze techniek zelf.`));
    return out;
  }
  const own = gp.clickSource === 'bean' || gp.clickSource === 'technique';
  const than = own ? ' dan bij je vorige kop met deze techniek' : '';
  if (own && gp.goalShift !== 0) {
    // Het doel is anders dan bij de vorige kop: dan komt de klik van twee kanten, en telt de tekst vanaf de klik die toen op de molen stond.
    const click = gp.advice ? gp.advice.click : gp.currentClick, end = gp.advice ? gp.advice.predictedEnd.mid : gp.predictedEnd.mid;
    out.push(reason('grind_time', 'grind_time.goal', `Klik ${click}, bij je vorige kop met deze techniek was het ${gp.currentClick - gp.goalShift}. ${gp.goalShift > 0 ? 'Helder en fris vraagt een klik grover' : 'Die kop was voor helder en fris een klik grover, en dat hoeft nu niet'}${gp.advice ? '; de rest is bijsturen naar de doeltijd' : ''}. Verwacht einde ${clock(end)}.`));
    return out;
  }
  if (gp.advice) {
    const a = gp.advice;
    out.push(reason('grind_time', a.code === 'too_slow' ? 'grind_time.coarser' : 'grind_time.finer',
      a.code === 'too_slow'
        ? `Het einde komt waarschijnlijk te laat (verwacht ${clock(gp.predictedEnd.mid)}): ${Math.abs(a.delta)} klik${Math.abs(a.delta) === 1 ? '' : 'ken'} grover${than} (klik ${a.click}).`
        : `Het einde komt waarschijnlijk te vroeg (verwacht ${clock(gp.predictedEnd.mid)}): ${Math.abs(a.delta)} klik${Math.abs(a.delta) === 1 ? '' : 'ken'} fijner${than} (klik ${a.click}).`));
  } else out.push(reason('grind_time', 'grind_time.keep', `Klik ${gp.currentClick}${own ? ', net als bij je vorige kop met deze techniek' : ' blijft'}: verwacht einde ${clock(gp.predictedEnd.mid)}.`));
  return out;
}

/** Waar de molen naartoe stuurt als dat niet de tijd van de bron is, en waardoor. */
function aimOf(technique: TechniqueId, method: Method, waterG: number, lowerExtraction: boolean, endShiftLn: number): { aim: EndAim; text: string } | null {
  const def = TECHNIQUE_BY_ID.get(technique)!, e = def.reference.endSec;
  const src = sourceEnd(def, method, waterG)?.mid, by: EndAim['by'][number][] = [], parts: string[] = [];
  if (!e || src === undefined) return null;
  const source = (e.lo + e.hi) / 2;
  const goal = aimEnd(def, { method, waterG, lowerExtraction })!.mid, all = aimEnd(def, { method, waterG, lowerExtraction, endShiftLn })!.mid;
  if (src !== source) { by.push('size'); parts.push(`${def.reference.endByWater!.text}; bij jouw ${Math.round(waterG)} g hoort daar ${clock(src)} bij.`); }
  if (goal !== src) { by.push('goal'); parts.push(`Voor helder en fris een klik grover: ${Math.round(src - goal)} s eerder.`); }
  if (all !== goal) { by.push('stars'); parts.push(`Te oordelen naar je sterren mag dit recept bij jou wat ${all > goal ? 'langer' : 'korter'} doorlopen: ${Math.round(Math.abs(all - goal))} s ${all > goal ? 'later' : 'eerder'}.`); }
  return by.length ? { aim: { sec: all, sourceSec: source as Seconds, by }, text: `Doeltijd ongeveer ${clock(all)}. ${parts.join(' ')}` } : null;
}

export function plan(state: EngineState, request: PlanRequest): Advice {
  const facts = factsOf(state);
  if (!(request.cupG > 0)) throw new Error('cupG moet groter dan 0 zijn');
  const warnings: string[] = [];
  const reasons: Reason[] = [];

  // 1. Loopt er een proef om en om (review 6 dec 2026, stap 1 en 2)? Die bepaalt het recept van deze kop, niet de keuze hieronder.
  // Een zelfgekozen techniek zet proeven niet uit (meetronde 26 dec 2026: wie altijd zelf Hoffmann kiest, kreeg nooit een voorstel).
  // Ze ligt dan wel vast: een lopende proef gaat door als hij met die techniek begon, en een techniekproef volgt nooit uit een eigen keuze.
  const running = request.noTrial ? null : activeSeries(facts, request.beanId);
  const fits = running !== null && running.next !== null && running.base.method === request.method
    && (request.technique === null || (running.lever !== 'technique' && running.base.technique === request.technique));
  const series = fits ? running : null;

  // 2. Techniek. Tijdens een proef gaan sterkte, molen en uitleg over het recept waar de proef mee begon.
  const choice: TechniqueChoice = chooseTechnique(facts, {
    beanId: request.beanId, method: request.method, cupG: request.cupG, technique: request.technique,
    ...(request.feedback ? { feedback: request.feedback } : {})
  });
  const technique = series ? seriesTechnique(series) : choice.technique;
  if (!series) reasons.push(...choice.reasons);
  const def = TECHNIQUE_BY_ID.get(technique)!;
  if (def.reference.pours === null) throw new Error(`${def.name} heeft geen gietschema in de bron`);
  const bean = request.beanId ? facts.beans.get(request.beanId) : undefined;
  const roast: RoastLevel | null = bean?.fields.roastLevel ?? null;

  // Het aandeel van de eerste giet volgt het gekozen doel; anders de regel.
  let share = technique === 'kasuya_46' ? choice.kasuyaShareOfBean : null;
  if (technique === 'kasuya_46' && request.goal !== null && GOAL_SHARE[request.goal] !== null) {
    share = GOAL_SHARE[request.goal];
    reasons.push(reason('recipe', 'recipe.goal_share', request.goal === 'bright' ? 'Doel helder en fris: een grotere eerste giet.' : 'Doel rond en vol: een kleinere eerste giet.'));
  }

  // 3. Water en dosis: de kop is water − (vasthouden − extractie) × dosis. Iteratief, want de dosis hangt van het water af.
  const ratio0 = referenceRatio(technique);
  const amounts = (lowerExtraction: boolean): { water: number; strength: StrengthPlan } => {
    let water = Math.round(request.cupG + 1.9 * (request.cupG / ratio0));
    let sp: StrengthPlan | null = null;
    for (let i = 0; i < 8; i++) {
      sp = strengthPlan(facts, { method: request.method, waterG: water, beanId: request.beanId, baselineDoseG: water / ratio0, lowerExtraction });
      if (!sp) throw new Error('kon geen sterkte bepalen');
      const next = Math.round(request.cupG + (sp.retention.value - sp.ey) * sp.doseG);
      if (next === water) break;
      water = next;
    }
    return { water, strength: sp! };
  };
  const limits = DOSE_LIMITS[request.method];
  // Helder en fris: dezelfde sterkte met wat meer koffie en een klik grover (data/goal.ts). Past die koffie niet in de brewer, dan een gewoon recept.
  // Tijdens een proef geldt wat kop 1 had.
  let lower = series ? series.cups[0]!.planned.lowerExtraction === true : usesLowerExtraction(technique, request.goal);
  let { water, strength } = amounts(lower);
  if (lower && !series && limits && strength.doseG > limits.max) { lower = false; ({ water, strength } = amounts(false)); }
  let dose = strength.doseG;
  if (limits && (dose < limits.min || dose > limits.max)) {
    const clamped = Math.min(limits.max, Math.max(limits.min, dose));
    warnings.push(`De gewenste dosis (${f1(dose)} g) ligt buiten het bereik van de brewer (${f1(limits.min)}–${f1(limits.max)} g); het recept gebruikt ${f1(clamped)} g.`);
    dose = clamped;
  }
  reasons.push(...strengthReasons(strength));
  if (lower && !series) {
    const plain = strengthPlan(facts, { method: request.method, waterG: water, beanId: request.beanId, baselineDoseG: water / ratio0 })!;
    reasons.push(reason('recipe', 'recipe.goal_extraction', `Doel helder en fris: ${f1(dose)} g koffie in plaats van ${f1(plain.doseG)} g, en een klik grover dan een gewone kop. De kop blijft even sterk, maar er wordt minder uit de koffie gehaald. In onderzoek proefden zulke koppen zuurder, met meer citrus en bessen (Batali, 2020). Hoeveel meer en hoeveel grover is een schatting.`));
  }

  // 4. Molen: kies de klik voor het gewenste einde en voorspel het einde.
  const { gp, click, wonClick, wonStrength, endShiftLn } = clickFor(facts, { technique, method: request.method, beanId: request.beanId, doseG: dose, waterG: water, roast, share, lower });
  const clickRange = clickRangeOf(request.method);
  const hasWon = wonClick !== null && wonClick !== click;
  if (gp) {
    if (!hasWon) reasons.push(...grindReasons(gp));
    else {
      const d = wonClick! - click!;
      const step = `${Math.abs(d) === 1 ? 'één klik' : `${Math.abs(d)} klikken`} ${d > 0 ? 'grover' : 'fijner'}`;
      reasons.push(reason('grind_time', 'grind_time.trial_won', wonStrength === 'hint'
        ? `Klik ${wonClick}: in je proef om en om met deze zak kwam ${step} iets beter uit dan wat de molen adviseert (klik ${click}). Dat is een lichte aanwijzing; de app houdt hem voor deze zak aan.`
        : `Klik ${wonClick}: in je proef om en om met deze zak smaakte ${step} beter dan wat de molen adviseert (klik ${click}). Die voorkeur blijft staan.`));
    }
    warnings.push(...gp.warnings);
  }
  const aim = gp && !series && !hasWon ? aimOf(technique, request.method, water, lower, endShiftLn) : null;
  if (aim) reasons.push(reason('grind_time', 'grind_time.aim', aim.text));

  // 5. Recept met alles erin
  const built = buildRecipe({
    technique, method: request.method, doseG: dose, waterG: water, roast, lowerExtraction: lower, endShiftLn,
    ...(share === null ? {} : { kasuyaFirstPourShare: share }),
    ...(click === null ? {} : { grindClick: click as Clicks })
  });
  let recipe = built.recipe;
  const endBand: Band<Seconds> | null = gp && gp.nTechnique > 0 ? (gp.advice ? gp.advice.predictedEnd : gp.predictedEnd) as Band<Seconds> : null;
  // Geleerd uit eigen koppen: dan klopt "nog niet uit eigen zetsels geleerd" niet (review 28 nov 2026, R4). Met een eigen doeltijd staat
  // in de uitleg al hoe de app daaraan komt.
  warnings.push(...(endBand || aim ? built.warnings.filter(w => w !== END_NOT_LEARNED_NOTE) : built.warnings));
  if (endBand) recipe = { ...recipe, expectedEndSec: endBand };
  if (built.tempSource) reasons.push(reason('recipe', 'recipe.temperature', `Temperatuur ${recipe.tempC} °C: ${built.tempSource.replace(/\.$/, '')}.`));

  // 6. Een gewonnen maalproef blijft staan: zoveel klikken naast het advies van de molen (review 6 dec 2026, stap 2).
  let finalClick = click;
  let finalEnd = endBand;
  if (hasWon) {
    const at = recipeAt(facts, { technique, method: request.method, beanId: request.beanId, doseG: dose, waterG: water, roast, share, lower, click: wonClick });
    recipe = at.recipe; finalClick = wonClick; finalEnd = at.learnedEnd;
  }

  // 7. De lopende proef zet deze kop, of er komt misschien een voorstel. De tekst van de techniekkeuze over een proef maakt dan plaats
  // voor die van de proef zelf.
  const noTrialText = (r: Reason): boolean => !/^technique\.trial/.test(r.code);
  let trial: TrialProposal | null = null;
  if (running?.next && !fits) warnings.push('Er loopt een proef om en om met deze zak. Met deze keuze stopt die proef.');
  if (!request.noTrial && undecidedSeries(facts, request.beanId)) warnings.push(UNDECIDED_NOTE);
  if (series) {
    const next = series.next!, arm = next.arm;
    const labels = armLabels(series.lever, series.key, series.base);
    // Het doel van kop 1 geldt voor de hele proef: bij Kasuya bepaalt het de eerste giet, en anders verschilt er meer dan de hefboom.
    const goal1 = series.cups[0]!.goal;
    const seriesShare = goal1 !== null && GOAL_SHARE[goal1] !== null ? GOAL_SHARE[goal1] : choice.kasuyaShareOfBean;
    const sides = seriesRecipes(facts, series, request.method, request.beanId, roast, seriesShare, lower, finalClick);
    // Wat je nu anders vraagt dan bij kop 1 doet in deze kop niets; zeg dat (review 26 dec 2026, punt 10).
    const cup1 = series.base.waterG - (strength.retention.value - strength.ey) * series.base.doseG;
    const otherSize = Math.abs(request.cupG - cup1) >= OTHER_SIZE_G;
    const armTech = series.lever === 'technique' && arm === 'variant' ? series.key as TechniqueId : technique;
    const otherGoal = armTech === 'kasuya_46' ? armTech === technique && seriesShare !== share
      : request.goal !== goal1 && lowerFor({ technique: armTech, lower }) !== usesLowerExtraction(armTech, request.goal);
    if (otherSize || otherGoal) {
      const what = otherSize && otherGoal ? 'de hoeveelheid en het doel' : otherSize ? 'de hoeveelheid' : 'het doel';
      warnings.push(`Deze kop houdt ${what} van kop 1 aan${otherSize ? `: ongeveer ${Math.round(cup1 / 10) * 10} g in de kop, niet ${Math.round(request.cupG)} g` : ''}. Anders is de proef niet eerlijk. Wil je toch anders zetten, kies dan "Deze keer zonder proef"; de proef stopt dan.`);
    }
    recipe = arm === 'control' ? sides.control.recipe : sides.variant.recipe;
    finalEnd = arm === 'control' ? sides.control.learnedEnd : sides.variant.learnedEnd;
    const armWater = series.lever === 'water' ? (arm === 'variant' ? parseMixKey(series.key) : (series.base.water ?? TAP_ONLY)) : null;
    const info: TrialSeries = {
      lever: series.lever, status: 'running', step: next.step, of: SERIES_LENGTH, arm,
      armLabel: arm === 'control' ? labels.control : labels.variant, controlLabel: labels.control, variantLabel: labels.variant,
      water: armWater, why: `Proef om en om: ${labels.control} tegen ${labels.variant}.`
    };
    trial = { id: series.id, kind: series.lever, text: info.why, control: sides.control.recipe, variant: sides.variant.recipe, series: info };
    reasons.unshift(reason('technique', 'trial.series_next', `Proef om en om, kop ${info.step} van ${info.of}: ${info.armLabel}. ${series.lever === 'technique' ? 'Dosis en water door het bed blijven gelijk aan kop 1. Elke techniek krijgt de klik die bij haar hoort.' : `Dosis, water door het bed en maling blijven gelijk aan kop 1, zodat alleen ${series.lever === 'water' ? 'het water' : 'de klik'} verschilt.`}`));
  } else if (!request.noTrial) {
    // Een maalproef gaat over hoe dit recept bij deze koffie smaakte; met een recept dat je er nog niet mee zette, valt er niets te sturen.
    const brewedHere = [...facts.cups.values()].some(c => c.beanId === request.beanId && c.technique === technique && c.method === request.method && isBrewed(c));
    const p = proposeSeries(facts, {
      beanId: request.beanId, goal: request.goal, ...(request.water ? { water: request.water } : {}), technique, click: brewedHere ? finalClick : null, clickRange,
      techniqueCandidate: choice.trial ? { variant: choice.trial.variant, basis: choice.trial.basis === 'similar' ? 'similar' : 'rule' } : null
    });
    // Geen voorstel, maar de smaaklus staat aan en water kan niet zonder alkaliniteit: zeg hoe het wel kan (6 dec 2026).
    if (!p && tasteLoopOn(facts, request.beanId, request.goal) && waterHintNeeded(facts, request.water, request.beanId)) reasons.push(reason('technique', 'trial.water_unknown', WATER_HINT));
    if (p) {
      const base = { technique, grindClick: finalClick, water: request.water?.dilution ?? TAP_ONLY };
      const labels = armLabels(p.lever, p.key, base);
      const variantRecipe: Recipe = p.lever === 'technique'
        ? recipeWithOwnClick(facts, { technique: p.key as TechniqueId, method: request.method, beanId: request.beanId, doseG: dose, waterG: water, roast, share: null, lower }).recipe
        : p.lever === 'grind' && finalClick !== null
          ? recipeAt(facts, { technique, method: request.method, beanId: request.beanId, doseG: dose, waterG: water, roast, share, lower, click: finalClick + Number(p.key) }).recipe
          : recipe;
      const info: TrialSeries = {
        lever: p.lever, status: 'proposal', step: 1, of: SERIES_LENGTH, arm: 'control', armLabel: labels.control,
        controlLabel: labels.control, variantLabel: labels.variant, water: p.lever === 'water' ? base.water : null, why: p.why
      };
      trial = { id: p.id, kind: p.lever, text: p.why, control: recipe, variant: variantRecipe, series: info };
      const kept = reasons.filter(noTrialText);
      reasons.length = 0;
      reasons.push(...kept, reason('technique', p.code, `Voorstel: een proef om en om. ${p.why}`));
    }
  }

  const doseBand: Band<Grams> | null = strength.band
    ? { lo: (water / strength.band.highRatio) as Grams, mid: dose as Grams, hi: (water / strength.band.lowRatio) as Grams } : null;
  return {
    engine: { name: 'engine3', version: ENGINE3_VERSION },
    recipe,
    reasons,
    uncertainty: {
      targetTds: strength.tdsBand ? { lo: strength.tdsBand.lo as TdsPct, mid: strength.tdsBand.mid as TdsPct, hi: strength.tdsBand.hi as TdsPct } : null,
      doseG: doseBand,
      endSec: finalEnd ?? recipe.expectedEndSec,
      endFrom: finalEnd ? 'own' : recipe.expectedEndSec ? 'source' : null,
      ...(aim ? { endAim: aim.aim } : {})
    },
    trial,
    warnings
  };
}

interface CupSpec { readonly technique: TechniqueId; readonly method: Method; readonly beanId: string | null; readonly doseG: number; readonly waterG: number; readonly roast: RoastLevel | null; readonly share: number | null; readonly lower: boolean }

/** Kasuya kent de lagere extractie niet (die heeft de grotere eerste giet); een techniekproef kan er wel naartoe wisselen. */
const lowerFor = (q: Pick<CupSpec, 'technique' | 'lower'>): boolean => q.lower && usesLowerExtraction(q.technique, 'bright');

/** Een recept bij een gegeven techniek, klik, dosis en water, met de eindtijd uit eigen koppen als die er is. */
function recipeAt(facts: FactState, q: CupSpec & { readonly click: number | null }): { recipe: Recipe; learnedEnd: Band<Seconds> | null } {
  const shareArg = q.technique === 'kasuya_46' && q.share !== null ? { kasuyaFirstPourShare: q.share } : {};
  const built = buildRecipe({ technique: q.technique, method: q.method, doseG: q.doseG, waterG: q.waterG, roast: q.roast, lowerExtraction: lowerFor(q), ...shareArg, ...(q.click === null ? {} : { grindClick: q.click as Clicks }) });
  const src = built.recipe.expectedEndSec;
  if (!src || q.click === null) return { recipe: built.recipe, learnedEnd: null };
  const lastPourAt = built.recipe.pours[built.recipe.pours.length - 1]!.atSec;
  const gp = grindPlan(facts, { method: q.method, technique: q.technique, beanId: q.beanId, waterG: q.waterG, doseG: q.doseG, lastPourAtSec: lastPourAt, targetEnd: src, currentClick: q.click });
  const learnedEnd = gp.nTechnique > 0 ? (gp.predictedEnd as Band<Seconds>) : null;
  return { recipe: learnedEnd ? { ...built.recipe, expectedEndSec: learnedEnd } : built.recipe, learnedEnd };
}

const clickRangeOf = (method: Method): { readonly lo: number; readonly hi: number } => (method === 'chemex' ? GRINDER_C3S_PRO.chemex.adviceWindow : GRINDER_C3S_PRO.adviceWindow);

/**
 * Welke klik hoort bij deze techniek, zak en hoeveelheid. `click` is het advies van de molen; `wonClick` is dat advies met de voorkeur uit een
 * gewonnen maalproef (null zonder proef). De molen gaat uit van de klik zonder wat er door een maalproef bij kwam; een gewonnen voorkeur
 * komt er daarna één keer bij (review 26 dec 2026).
 */
function clickFor(facts: FactState, q: CupSpec): { gp: GrindPlan | null; click: number | null; wonClick: number | null; wonStrength: VerdictStrength | null; endShiftLn: number } {
  const lowerExtraction = lowerFor(q);
  // Een gewonnen maalproef zegt voor deze zak al hoeveel klikken lekkerder is; dan telt wat je sterren over de tijd zeggen niet nog een keer mee.
  const endShiftLn = grindBiasFor(facts, q.beanId, q.technique, q.method) === 0 ? timeTasteFor(facts, q.technique, q.method) : 0;
  const { recipe } = buildRecipe({ technique: q.technique, method: q.method, doseG: q.doseG, waterG: q.waterG, roast: q.roast, lowerExtraction, endShiftLn, ...(q.share === null ? {} : { kasuyaFirstPourShare: q.share }) });
  if (!recipe.expectedEndSec) return { gp: null, click: null, wonClick: null, wonStrength: null, endShiftLn: 0 };
  const pref = grindPreferenceFor(facts, q.beanId, q.technique, q.method);
  const prefBase = pref === null ? null : currentClickFor(facts, q.technique, q.beanId, null, q.method, q.doseG, lowerExtraction).click - pref.included;
  const gp = grindPlan(facts, { method: q.method, technique: q.technique, beanId: q.beanId, waterG: q.waterG, doseG: q.doseG,
    lastPourAtSec: recipe.pours[recipe.pours.length - 1]!.atSec, targetEnd: recipe.expectedEndSec, lowerExtraction, ...(prefBase === null ? {} : { currentClick: prefBase }) });
  const click = gp.advice ? gp.advice.click : gp.currentClick;
  const range = clickRangeOf(q.method);
  return { gp, click, wonClick: pref === null ? null : Math.min(range.hi, Math.max(range.lo, click + pref.clicks)), wonStrength: pref?.strength ?? null, endShiftLn };
}

/** Een recept met de klik die bij die techniek hoort (de variant van een techniekproef). */
function recipeWithOwnClick(facts: FactState, q: CupSpec): ReturnType<typeof recipeAt> {
  const c = clickFor(facts, q);
  return recipeAt(facts, { ...q, click: c.wonClick ?? c.click });
}

/** Het recept waar de proef mee begon; van een recept uit de oude app is het schema niet bekend, dan Kasuya. */
const seriesTechnique = (s: ActiveSeries): TechniqueId => (s.base.technique.startsWith('legacy:') ? 'kasuya_46' : s.base.technique as TechniqueId);

/**
 * De twee kanten van een lopende proef: dosis, water door het bed en de basisklik uit kop 1; alleen de hefboom verschilt. In een techniekproef
 * krijgt de variant zijn eigen klik (review 26 dec 2026, punt 6): op de klik van de andere techniek liep hij veel te snel of te traag door.
 */
function seriesRecipes(facts: FactState, s: ActiveSeries, method: Method, beanId: string | null, roast: RoastLevel | null, share: number | null, lower: boolean, fallbackClick: number | null) {
  const click = s.base.grindClick ?? fallbackClick;
  const baseTech = seriesTechnique(s);
  const q = { method, beanId, doseG: s.base.doseG, waterG: s.base.waterG, roast, share, lower };
  const control = recipeAt(facts, { ...q, technique: baseTech, click });
  const variant = s.lever === 'technique' ? recipeWithOwnClick(facts, { ...q, technique: s.key as TechniqueId, share: null })
    : s.lever === 'grind' && click !== null ? recipeAt(facts, { ...q, technique: baseTech, click: click + Number(s.key) })
      : control;
  return { control, variant };
}

export function createEngine(): Engine {
  return {
    stamp: { name: 'engine3', version: ENGINE3_VERSION },
    learn: (events: readonly EngineEvent[]): EngineState => learnFacts(events),
    plan
  };
}
