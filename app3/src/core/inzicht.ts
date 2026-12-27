// Inzicht (herbouw stap 4, docs/ontwerp/v60.md): per onderwerp één zin die zegt wat de app over je molen en je smaak weet. De getallen
// komen uit de engine (insights.ts, voorspelling.ts); hier staat alleen wat je er in gewone woorden van mag zeggen, en wanneer nog niet.

import {
  activeSeries, armLabels, factsOf, SERIES_LENGTH,
  type CategorySensitivity, type EngineState, type LikingStat, type TasteProfile, type TrialLever, type WaterSetting, type WheelCategory
} from '../../../engine3/src/index.ts';
import { PROCESS_LABEL, ROAST_LABEL } from './beans.ts';
import { comparableGroups } from './insights.ts';
import { ACIDITY_LABEL, CATEGORIES, FINISH_LABEL, MISSED_LABEL } from './tasting.ts';
import { effectiveWater, SCA_ALKALINITY, verdictOf } from './settings.ts';
import { GRIND_CHART_MIN, type GrindChart } from './voorspelling.ts';

export interface Lesson { readonly title: string; readonly text: string }

/** Wat één klik doet. `n`: alle bruikbare koppen met dit zetgerei; daar komt het getal vandaan, niet alleen uit de punten in de grafiek. */
export function grindLesson(chart: GrindChart | null, n: number): Lesson {
  if (!chart) return { title: 'Je molen leert nog', text: `Vanaf ${GRIND_CHART_MIN} koppen met hetzelfde recept zie je hier wat één klik doet. Tik in de timer op Doorgelopen zodra het water erdoor is.` };
  const pct = Math.round(chart.pctPerClick); // onder nul: sneller
  // De engine houdt het teken open: bij rommelige koppen kan grover zelfs trager lijken. Dan niet doen alsof het klopt.
  if (chart.learned && pct > 0) return { title: 'Grover liep bij jou nog niet sneller door', text: `Dat zou wel moeten. Kijk het nulpunt van je molen na, of zet een paar koppen met een andere klik. Nu rekent de app met ${n} koppen.` };
  const title = pct < 0 ? `Eén klik grover loopt ongeveer ${-pct} % sneller door` : 'Een klik grover of fijner maakt nog weinig verschil';
  return chart.learned
    ? { title, text: `Geleerd van ${n} koppen op jouw molen. Hiermee rekent de app je klik uit.` }
    : { title, text: 'Dit is nog vooral de startwaarde. Na een paar koppen met drie klikken verschil weet de app wat jouw molen doet.' };
}

/** De smaakgroepen als woord in een zin. */
const NOUN: Readonly<Record<WheelCategory, string>> = {
  fruitig: 'fruit', zuur_gefermenteerd: 'zuur', groen_plantaardig: 'groene smaken', overig: 'overige smaken', geroosterd: 'geroosterde smaken',
  specerijen: 'specerijen', notig_cacao: 'noten en cacao', zoet: 'zoet', bloemig: 'bloemen'
};
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Wat je opmerkt en wat je mist. Pas vanaf drie koppen uit twee zakken (engine, `status`); daaronder zegt de app dat het te vroeg is. */
export function tasteLesson(p: Pick<TasteProfile, 'sensitivity' | 'cataCups'>): Lesson {
  const text = `Hoe voller een blad, hoe vaker je de smaak aantikte als hij op de zak stond. ${p.cataCups} ${p.cataCups === 1 ? 'kop' : 'koppen'}, blind geproefd.`;
  const by = (s: CategorySensitivity['status']): CategorySensitivity | undefined => p.sensitivity.filter(x => x.status === s).sort((a, b) => b.nExpected - a.nExpected)[0];
  const hit = by('picks_up'), miss = by('misses'), over = by('overcalls');
  const title = hit && miss ? `${cap(NOUN[hit.category])} haal je er goed uit, ${NOUN[miss.category]} mis je nog vaak`
    : hit ? `${cap(NOUN[hit.category])} haal je er goed uit`
      : miss ? `${cap(NOUN[miss.category])} mis je nog vaak`
        : over ? `${cap(NOUN[over.category])} proef je vaker dan het op de zak staat`
          : null;
  return title ? { title, text } : { title: 'Nog te vroeg om te zeggen wat je opmerkt', text: p.cataCups === 0 ? 'Tik bij het proeven de smaken aan. Dan zie je hier welke je herkent.' : `Daar zijn drie koppen uit twee zakken voor nodig met dezelfde smaak erop. ${text}` };
}

export interface LikingGroup { readonly label: string; readonly rows: ReadonlyArray<{ readonly name: string; readonly n: number; readonly delta: number }> }

/** Waar je meer of minder sterren aan geeft dan gemiddeld, per indeling; alleen groepen die iets te vergelijken hebben. */
export function likingGroups(p: Pick<TasteProfile, 'liking'>): LikingGroup[] {
  const name = (label: string, key: string): string =>
    label === 'Smaak' ? CATEGORIES.find(c => c.key === key)?.name ?? key : (label === 'Proces' ? PROCESS_LABEL as Record<string, string> : ROAST_LABEL as Record<string, string>)[key] ?? key;
  const sections = comparableGroups<LikingStat>(p.liking.overall?.n ?? 0, [['Smaak', p.liking.byCategory], ['Proces', p.liking.byProcess], ['Branding', p.liking.byRoast]]);
  return sections.map(([label, rows]) => ({ label, rows: rows.map(r => ({ name: name(label, r.key), n: r.n, delta: r.delta })) }));
}

export interface Tally { readonly label: string; readonly rows: ReadonlyArray<{ readonly name: string; readonly n: number }> }

/** Hoe vaak je wat invulde bij het proeven: wat er nog aan miste, het zuur en de afdronk. Het meeste eerst. */
export function tallies(p: Pick<TasteProfile, 'tendencies'>): Tally[] {
  const t = p.tendencies;
  const rows = (labels: Readonly<Record<string, string>>, counts: Readonly<Partial<Record<string, number>>>): Tally['rows'] =>
    Object.entries(counts).filter(([, n]) => !!n).map(([k, n]) => ({ name: labels[k] ?? k, n: n! })).sort((a, b) => b.n - a.n);
  return [{ label: 'Wat er nog aan miste', rows: rows(MISSED_LABEL, t.missed) }, { label: 'Zuur', rows: rows(ACIDITY_LABEL, t.acidity) }, { label: 'Afdronk', rows: rows(FINISH_LABEL, t.finish) }].filter(x => x.rows.length > 0);
}

const LEVER: Readonly<Record<TrialLever, string>> = { water: 'met je water', technique: 'met een ander recept', grind: 'met de maling' };

/** De proef om en om die nu loopt, van de zak die je het laatst zette, of null. */
export function trialLesson(state: EngineState): (Lesson & { readonly done: number; readonly of: number; readonly beanId: string }) | null {
  const f = factsOf(state);
  for (const beanId of new Set([...f.cupOrder].reverse().map(id => f.cups.get(id)!.beanId))) {
    const bean = beanId === null ? undefined : f.beans.get(beanId), s = bean && !bean.archived ? activeSeries(f, beanId) : null;
    if (!s) continue;
    const l = armLabels(s.lever, s.key, s.base);
    return { title: `Er loopt een proef ${LEVER[s.lever]}`, text: `${cap(l.control)} tegen ${l.variant}, met ${bean!.fields.name}. Vandaag zegt bij elke kop wat je doet.`, done: s.cups.length, of: SERIES_LENGTH, beanId: s.beanId };
  }
  return null;
}

/** Je water in een paar woorden, voor in de lijst. */
export function waterLine(w: WaterSetting): string {
  const alk = effectiveWater(w).alkalinityCaCO3;
  if (alk === null) return w.hardnessMgL === null ? 'nog niet ingevuld' : 'alkaliniteit ontbreekt';
  const v = verdictOf(alk, SCA_ALKALINITY);
  return `alkaliniteit ${Math.round(alk)}, ${v === 'above' ? 'aan de hoge kant' : v === 'below' ? 'aan de lage kant' : 'goed'}`;
}
