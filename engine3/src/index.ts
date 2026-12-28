// Engine 3 · publieke ingang. Nog zonder rekenlogica: dit is het contract waar de bouw aan moet
// voldoen, plus de onderdelen die al klaar zijn (eenheden, logboek, migratie, techniekdata).
export const ENGINE3_CONTRACT_VERSION = 'e3-contract-1.10' as const;

export type * from './types.ts';
export { EVENT_SCHEMA_VERSION } from './types.ts';
export * from './units.ts';
export { LIKING_MIN, LIKING_MAX, LIKING_STEP, isLiking, normaliseLiking, nudgeLiking } from './liking.ts';
export { isShopUrl, normaliseShopUrl } from './shopurl.ts';
export { validateEvent, mergeLogs, effectiveEvents, compareEvents } from './events.ts';
export type { ValidationIssue } from './events.ts';
export { migrateBackupV3, MIGRATION_DEVICE } from './migrate/v3.ts';
export type { MigrationReport } from './migrate/v3.ts';
export { TECHNIQUES, TECHNIQUE_BY_ID, fitsMethod } from './data/techniques.ts';
export type { TechniqueDef, SourceClass } from './data/techniques.ts';
export { SELECTION_RULES, KASUYA_SHARE_RULES, HOFFMANN } from './data/selection-rules.ts';
export type { SelectionRule, RuleWhen } from './data/selection-rules.ts';
export { FLAVOR_WHEEL, TAG_CATEGORY } from './data/flavor-wheel.ts';
export { learnFacts, factsOf, cupsOf, countsBy, bagIndexAt } from './state.ts';
export type { FactState, CupFacts, BeanFacts, CupFilter, EndTiming } from './state.ts';
export { buildRecipe, referenceRatio, RecipeError, KASUYA_DEFAULT_FIRST_SHARE, KASUYA_END_GUARD } from './recipe.ts';
export type { RecipeInput, RecipeBuild } from './recipe.ts';
export { strengthPlan, observationsOf, retentionFor, eyModelFor, decide as decideStrength, calibrationFor, beanOffset, tdsOf, ratioForTdsPct, STRENGTH_MODEL_VERSION } from './strength.ts';
export type { StrengthPlan, StrengthRequest, StrengthMode, TrailStep, Decision, Summary, Obs, JarObs, PairObs, BeanOffset, CalibrationPair } from './strength.ts';
export { grindPlan, fitGrind, predictTail, perClickEffect, tailObservationsOf, currentClickFor, MAX_CLICK_STEP, GRIND_MODEL_VERSION } from './grind.ts';
export type { GrindPlan, GrindRequest, GrindAdvice, GrindCode, GrindFit, TailObs, TailPrediction } from './grind.ts';
export { GRINDER_C3S_PRO, GRIND_PRIORS } from './data/grinder.ts';
export { chooseTechnique, matchedRulesFor, techniqueOrderFor, recurringFeedback, categoriesOf, roastClassOf, similarBeans, TECHNIQUE_MODEL_VERSION, MIN_CONTROL_CUPS, ORDER_CUPS } from './technique.ts';
export type { TechniqueChoice, TechniqueRequest, TechniqueSource, TechniqueTrialPlan, Feedback } from './technique.ts';
export { createEngine, plan, ENGINE3_VERSION } from './engine.ts';
export { DOSE_LIMITS, CUP_LIMITS } from './data/brewer.ts';
export type { CupLimits } from './data/brewer.ts';
export { parseBeanText, scanFlavorTagsInText, extractFarmFromText, extractAltitudeFromText, extractAltitudeRangeFromText, extractBeanNameFromText, extractRoasterFromText, extractBagSizeFromText, extractRoastDateFromText, expandSharedHeadNouns } from './bean/text.ts';
export type { ParsedBeanText } from './bean/text.ts';
export { scanBeanText, processFromScan, recognisedKeys } from './bean/scan.ts';
export type { BeanScan, ScanFlags, ScanSource } from './bean/scan.ts';
export { readQrPayload } from './bean/qr.ts';
export type { QrReading, QrKind } from './bean/qr.ts';
export { tasteProfile, beanFit, ALL_CATEGORIES, PROFILE_MODEL_VERSION } from './profile.ts';
export type { TasteProfile, CategorySensitivity, SensitivityStatus, NoteRecognition, LikingStat, BeanFit } from './profile.ts';
// Review 6 dec 2026, stap 1 en 2: proef om en om, smaaklus en water.
export { activeSeries, armLabels, isTrialId, tasteLoopOn, WATER_HINT, waterHintNeeded, parseTrialId, seriesById, seriesOutcomes, seriesStepOf, type VerdictStrength, seriesVerdict, missingForVerdict, undecidedSeries, sidesOf, tasteSignals, SERIES_LENGTH, SERIES_MODEL_VERSION } from './series.ts';
export type { ActiveSeries, SeriesOutcome, SeriesVerdict, TasteSignals } from './series.ts';
export { HCO3_TO_CACO3, SCA_ALKALINITY, SCA_ALKALINITY_TARGET, SCA_HARDNESS, TAP_ONLY, WATER_MIXES, mixLabel, mixed, sameMix, waterTrialMix } from './data/water.ts';
