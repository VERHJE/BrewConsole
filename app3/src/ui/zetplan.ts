// Het zetformulier en het recept dat eruit komt, los van hoe het eruitziet. Gedeeld door het oude scherm Zetten en het nieuwe
// Vandaag, zodat ze allebei precies hetzelfde recept geven en dezelfde keuzes onthouden.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { beanRows } from '../core/beans.ts';
import {
  CHEMEX_PORTIONS, DEFAULT_FORM, FORM_KEY, brewPlanEvent, clampCup, cupRange, lastFilter, openBrew, parseCup, planBrew, portionOf,
  seriesPlanEvent, techniqueFits, techniqueOptions, type BrewForm
} from '../core/brew.ts';
import { href } from '../core/router.ts';
import { settingsOf } from '../core/settings.ts';
import { startTimer } from '../core/timer.ts';
import { useApp, useSnapshot } from './store-context.tsx';

function loadForm(): BrewForm {
  try {
    const f = { ...DEFAULT_FORM, ...(JSON.parse(localStorage.getItem(FORM_KEY) ?? '{}') as Partial<BrewForm>), feedback: [] };
    // Een opgeslagen kop van vóór de kopgrenzen (of een kapotte waarde) valt binnen het bereik van de brewer.
    return { ...f, cupG: clampCup(f.method, f.cupG) };
  } catch { return DEFAULT_FORM; }
}
export const hasSavedForm = (): boolean => { try { return localStorage.getItem(FORM_KEY) !== null; } catch { return false; } };
function saveForm(f: BrewForm): void {
  try { localStorage.setItem(FORM_KEY, JSON.stringify({ beanId: f.beanId, method: f.method, cupG: f.cupG, goal: f.goal, technique: f.technique, noBean: f.noBean === true, filter: f.filter ?? null })); } catch { /* geen opslag: prima */ }
}

export function useZetplan() {
  const { engine, store, env } = useApp();
  const { state, revision } = useSnapshot();
  const rows = beanRows(state);
  const [form, setForm] = useState<BrewForm>(loadForm);
  const [err, setErr] = useState('');
  // De kop zoals getypt: zo blijft "250," of "abc" in het veld staan in plaats van NaN (audit 10 nov, P2-02).
  const [cupRaw, setCupRaw] = useState<string | null>(null);
  // Een zak die niet meer bestaat (archief, andere toestel) valt terug op 'geen zak'.
  // Zonder eigen keuze (nog niets bewust op 'geen zak' gezet) staat de nieuwste zak vooraf geselecteerd.
  const beanId = form.beanId && rows.some(r => r.id === form.beanId) ? form.beanId : form.noBean || rows.length === 0 ? null : rows[0]!.id;
  const eff = useMemo(() => ({ ...form, beanId }), [form, beanId]);
  useEffect(() => saveForm(eff), [eff]);
  // "Deze keer zonder proef" (review 6 dec 2026): het gewone recept; zet je dat, dan stopt een lopende proef om en om.
  const [noTrial, setNoTrial] = useState(false);
  const outcome = useMemo(() => planBrew(engine, state, env, eff, { noTrial }), [engine, revision, eff, noTrial]);
  const dilution = settingsOf(state).water.dilution;
  const set = (p: Partial<BrewForm>): void => {
    let next = { ...eff, ...p, ...('beanId' in p ? { noBean: p.beanId === null } : {}) };
    // Wissel naar de Chemex: begin bij één kop (340 g, de maat van het recept), anders geeft 250 g een te dunne laag.
    if (next.method === 'chemex' && eff.method !== 'chemex' && portionOf(next.cupG) === null && !('cupG' in p)) next = { ...next, cupG: CHEMEX_PORTIONS[0]!.cupG };
    // Andere brewer: een kop buiten het bereik van die brewer schuift naar de grens.
    if (next.method !== eff.method && !('cupG' in p)) next = { ...next, cupG: clampCup(next.method, next.cupG) };
    if ('cupG' in p || next.method !== eff.method) setCupRaw(null);
    // Een techniek die niet bij de gekozen brewer past, valt terug op "Laat Brew Console kiezen".
    setForm(techniqueFits(next.method, next.technique) ? next : { ...next, technique: null });
  };
  const range = cupRange(eff.method);
  const cupInvalid = cupRaw !== null && parseCup(cupRaw) === null;

  // Eén tik is één kop: een tweede tik voordat de timer er staat, zet niets extra klaar. Gelukt? Dan blijft dit zo tot het scherm weg is.
  const starting = useRef(false);
  /** Zet een kop klaar en ga naar de timer. `countSec`: de klok begint vanzelf over zoveel seconden; weggelaten = de timer wacht op Start. */
  const begin = async (series: boolean, countSec?: number): Promise<void> => {
    if (!outcome.ok || starting.current) return;
    starting.current = true;
    try {
      const plan = series ? seriesPlanEvent(env, outcome.advice, eff, dilution) : brewPlanEvent(env, outcome.advice, eff, undefined, dilution);
      await store.append([plan, ...(countSec === undefined ? [] : startTimer(env, plan.data.brewId, countSec))]);
      location.hash = href('timer', plan.data.brewId);
    } catch (e) { starting.current = false; setErr(`Opslaan is mislukt: ${(e as Error).message}`); }
  };

  return {
    state, revision, rows, beanId, bean: rows.find(r => r.id === beanId), eff, set, outcome, err,
    cup: {
      raw: cupRaw, range, invalid: cupInvalid, out: !cupInvalid && (eff.cupG < range.min || eff.cupG > range.max),
      type(raw: string): void { const n = parseCup(raw); setCupRaw(raw); if (n !== null) setForm(f => ({ ...f, beanId: eff.beanId, cupG: n })); },
      blur(): void { if (cupRaw !== null && parseCup(cupRaw) !== null) setCupRaw(null); }
    },
    options: techniqueOptions(eff.method),
    portion: eff.method === 'chemex' ? portionOf(eff.cupG) : null,
    prevFilter: useMemo(() => lastFilter(state), [revision]),
    /** Een kop die nog openstaat, behalve de kop die je op dit moment start. */
    openCup: starting.current ? null : openBrew(state, env.now()),
    /** Startknop: loopt er een proef om en om, dan is dit recept de volgende kant ervan; anders een gewone kop. */
    start: (countSec?: number): Promise<void> => begin(outcome.ok && outcome.advice.trial?.series?.status === 'running', countSec),
    /** Een voorgestelde proef om en om beginnen: kop 1 is de controle (het gewone recept), met de proef erbij. */
    startSeries: (countSec?: number): Promise<void> => begin(true, countSec),
    skipTrial: (): void => setNoTrial(true)
  };
}
export type Zetplan = ReturnType<typeof useZetplan>;
