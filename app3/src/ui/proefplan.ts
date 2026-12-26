// Wat er gebeurt als je een kop proeft, los van hoe het eruitziet: invullen, opslaan, en bij een proef om en om de uitslag en het
// water. Gedeeld door het oude en het nieuwe scherm Proeven, zodat ze precies hetzelfde vastleggen.

import { useMemo, useRef, useState } from 'preact/hooks';
import { factsOf, missingForVerdict, mixLabel, seriesStepOf, type PairArm, type TrialLever, type VerdictStrength, type WaterMix } from '../../../engine3/src/index.ts';
import { settingsOf, waterEvent } from '../core/settings.ts';
import { actualsProblems, contextFor, draftFromCup, emptyDraft, tastingEvents, wasAsked, type TastingDraft } from '../core/tasting.ts';
import { seriesResultEvent, seriesResultFor } from '../core/trials.ts';
import { useApp, useSnapshot } from './store-context.tsx';

type Preferred = PairArm | 'none';
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Wat er na het opslaan nog te vragen of te melden is. `klaar`: niets meer; `lacks`: wat er voor de uitslag van de proef nog mist. */
export type Naslag =
  | { readonly kind: 'uitslag'; readonly text: string; readonly options: ReadonlyArray<{ readonly key: Preferred; readonly label: string; readonly marked: boolean }> }
  | { readonly kind: 'water'; readonly already: boolean; readonly label: string; readonly text: string }
  | { readonly kind: 'klaar'; readonly text: string; readonly lacks: string | null; readonly quiet: boolean };

export function useProefplan(brewId: string) {
  const { store, env } = useApp();
  const { state, events } = useSnapshot();
  const ctx = useMemo(() => contextFor(state, events, brewId), [state, events, brewId]);
  const [draft, setDraft] = useState<TastingDraft | null>(null);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  // Proef om en om (review 6 dec 2026): de gekozen uitslag, en bij een gewonnen waterproef het water om vast te zetten.
  const [decided, setDecided] = useState<{ preferred: Preferred; lever: TrialLever; strength: VerdictStrength | null; water: WaterMix | null } | null>(null);
  const d = draft ?? (ctx ? draftFromCup(ctx.cup) : emptyDraft());
  const facts = factsOf(state);
  /**
   * Zolang er iets wordt opgeslagen blijft het scherm staan zoals het was. Zonder dit is een uitslag even al wel in het logboek en nog niet
   * hier bekend, denkt het scherm dat er niets meer te vragen is, en is het weg vóór een mislukte opslag gemeld kan worden.
   */
  const held = useRef<{ naslag: Naslag | null } | null>(null);
  const bewaar = async (work: () => Promise<unknown>, done: () => void): Promise<void> => {
    if (held.current) return; // een tweede tik tijdens het opslaan
    held.current = { naslag: after() };
    try { await work(); setErr(''); done(); } catch (e) { failed(e); }
    held.current = null;
  };
  const failed = (e: unknown): void => setErr(`Opslaan is mislukt: ${(e as Error).message}`);

  /** `asked`: is de vraag naar de smaken echt gesteld? Eerder gesteld blijft gesteld. False = de metingen kloppen niet, er is niets opgeslagen. */
  const save = async (asked: boolean): Promise<boolean> => {
    if (!ctx || actualsProblems(d.actuals).length) return false;
    await bewaar(() => store.append(tastingEvents(env, ctx, d, asked || wasAsked(ctx.cup)).events), () => setSaved(true));
    return true;
  };

  // Is de reeks van deze kop vol en nog niet vastgelegd, dan eerst de uitslag.
  const result = saved && !decided ? seriesResultFor(state, brewId) : null;
  const decide = async (preferred: Preferred): Promise<void> => {
    if (!result) return;
    await bewaar(() => store.append([seriesResultEvent(env, result, preferred)]), () => setDecided({ lever: result.lever, preferred, strength: preferred === result.verdict.preferred ? result.verdict.strength : 'clear', water: result.lever === 'water' ? result.sides.variant.water ?? null : null }));
  };
  const mix = decided && decided.lever === 'water' && decided.preferred === 'variant' ? decided.water : null;
  const water = settingsOf(state).water;
  const fixWater = async (): Promise<void> => {
    if (!mix || !decided) return;
    await bewaar(() => store.append([waterEvent(env, { ...water, dilution: mix })]), () => setDecided({ ...decided, water: null }));
  };

  const after = (): Naslag | null => {
    if (!saved) return null;
    if (result && result.verdict.preferred !== null) {
      const best = result.verdict.preferred, sure = result.verdict.strength === 'hint' ? ' (lichte aanwijzing)' : ' (uitslag)';
      const option = (key: Preferred, label: string) => ({ key, label: key === best ? label + sure : label, marked: key === best });
      return { kind: 'uitslag', text: result.verdict.text, options: [
        option('variant', `${cap(result.variantLabel)} was beter`), option('control', `${cap(result.controlLabel)} was beter`), option('none', 'Geen duidelijk verschil')] };
    }
    if (mix) {
      const label = mixLabel(mix), already = water.dilution?.tapParts === mix.tapParts && water.dilution.demiParts === mix.demiParts;
      return { kind: 'water', already, label, text: already ? `Je water staat al op ${label}.`
        : `${cap(label)} ${decided!.strength === 'hint' ? 'kwam iets beter uit de proef. Dat is een lichte aanwijzing en kan ook toeval zijn.' : 'smaakte beter.'} Zet je dat vast, dan rekent de app daarmee en stelt hij geen waterproef meer voor.` };
    }
    // Een proefkop zonder sterren of vergelijking telt niet (helemaal) mee: zeg het meteen, en laat het hier alsnog invullen.
    const miss = decided ? null : missingForVerdict(facts, brewId);
    const what = miss?.stars && miss.compare ? 'missen nog je sterren en de vergelijking met de vorige kop' : miss?.stars ? 'missen nog je sterren' : miss?.compare ? 'mist nog de vergelijking met de vorige kop' : null;
    return {
      kind: 'klaar', lacks: what && `Voor de uitslag van de proef ${what}.`, quiet: !what && !result,
      text: decided ? 'De uitslag van de proef telt mee voor je volgende advies.'
        : result ? 'De proef is klaar, maar er is te weinig ingevuld om te beslissen. De volgende kop is weer gewoon.' : 'Dit telt mee voor je volgende advies.'
    };
  };

  // Welke kant van de proef deze kop en de vorige geproefde kop waren, bij de vraag "vergeleken met de vorige".
  const here = seriesStepOf(facts, brewId), before = ctx?.previous ? seriesStepOf(facts, ctx.previous.brewId) : null;
  const trialHint = here ? `Proef om en om, kop ${here.step} van ${here.of}: ${here.label}.${before && before.id === here.id ? ` De vorige kop: ${before.label}.` : ''}` : null;

  return {
    state, ctx, d, err, trialHint, touched: draft !== null, after: held.current ? held.current.naslag : after(), save, decide, fixWater,
    set: (p: Partial<TastingDraft>): void => setDraft({ ...d, ...p }),
    /** Terug naar invullen, met wat je al had. */
    reopen: (): void => setSaved(false)
  };
}
