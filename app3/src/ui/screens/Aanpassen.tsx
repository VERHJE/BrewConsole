import type { JSX } from 'preact';
import type { Goal } from '../../../../engine3/src/index.ts';
import { CHEMEX_PORTIONS, FEEDBACK_LABEL, GOAL_LABEL, PAPER_IDS, PAPER_LABEL, clampCup, paperLabel, type BrewForm, type PaperId } from '../../core/brew.ts';
import { ChemexGuide } from '../ChemexGuide.tsx';
import { BagArt } from '../store-context.tsx';
import type { Zetplan } from '../zetplan.ts';
import { Blad } from '../Blad.tsx';

const value = (e: Event): string => (e.currentTarget as HTMLSelectElement).value;
const METHODS = [['v60', 'V60'], ['chemex', 'Chemex']] as const;

/** Alles wat je aan het recept kunt kiezen. Elke keuze geldt meteen; het scherm erachter loopt mee. */
export function Aanpassen({ plan, onClose }: { plan: Zetplan; onClose: () => void }): JSX.Element {
  const { rows, beanId, eff, set, cup, options, portion, prevFilter, outcome } = plan;
  const filter = eff.filter ?? null;
  return (
    <Blad title="Aanpassen" onClose={onClose}>
      <h3 id="a-zak">Zak</h3>
      <div class="n-zakken" role="group" aria-labelledby="a-zak">
        {rows.map(r => (
          <button key={r.id} type="button" aria-pressed={beanId === r.id} onClick={() => set({ beanId: r.id })}><span class="n-foto"><BagArt beanId={r.id} name={r.name} /></span>{r.name}</button>))}
        <button type="button" aria-pressed={beanId === null} onClick={() => set({ beanId: null })}><span class="n-foto leeg" />Geen zak</button>
      </div>

      <h3 id="a-met">Zetten met</h3>
      <div class="n-keuze" role="group" aria-labelledby="a-met">
        {METHODS.map(([m, label]) => <button key={m} type="button" aria-pressed={eff.method === m} onClick={() => set({ method: m })}>{label}</button>)}
      </div>

      <h3 id="a-kop">Kop <span>{cup.range.min} tot {cup.range.max} g</span></h3>
      <div class="n-kopmaat">
        <button type="button" aria-label="Kleiner" disabled={eff.cupG <= cup.range.min} onClick={() => set({ cupG: clampCup(eff.method, eff.cupG - 10) })}>−</button>
        <label><input name="cup" inputMode="decimal" aria-labelledby="a-kop" value={cup.raw ?? String(eff.cupG)} aria-invalid={cup.invalid || cup.out ? 'true' : undefined} aria-describedby={cup.invalid || cup.out ? 'a-kopfout' : undefined}
          onInput={e => cup.type(value(e))} onBlur={cup.blur} /><span>g</span></label>
        <button type="button" aria-label="Groter" disabled={eff.cupG >= cup.range.max} onClick={() => set({ cupG: clampCup(eff.method, eff.cupG + 10) })}>+</button>
      </div>
      {cup.invalid && <p class="n-fout" id="a-kopfout" role="alert">Vul een getal in, bijvoorbeeld 250.</p>}
      {cup.out && <p class="n-fout" id="a-kopfout">Kies tussen {cup.range.min} en {cup.range.max} g.</p>}
      {eff.method === 'chemex' && (
        <div class="n-keuze" role="group" aria-label="Portie (een kop is 340 g)">
          {CHEMEX_PORTIONS.map(p => <button key={p.id} type="button" aria-pressed={portion === p.id} onClick={() => set({ cupG: p.cupG })}>{p.label}</button>)}
        </div>)}

      <label class="n-veld"><h3>Recept</h3>
        <select name="technique" value={eff.technique ?? ''} onChange={e => set({ technique: (value(e) || null) as BrewForm['technique'] })}>
          <option value="">Laat Brew Console kiezen</option>
          {options.own.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          {options.other.length > 0 && <optgroup label="V60-technieken (lopen op de Chemex trager door)">{options.other.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
        </select></label>
      {eff.method === 'v60' && eff.technique === null && <p class="n-uitleg">De eerste twee koppen van een koffie zijn twee recepten die erbij passen. Daarna kiest de app op je sterren.</p>}
      {eff.method === 'chemex' && <ChemexGuide current={eff.technique} onPick={t => set({ technique: t })} />}

      <label class="n-veld"><h3>Doel</h3>
        <select name="goal" value={eff.goal ?? ''} onChange={e => set({ goal: (value(e) || null) as Goal | null })}>
          <option value="">Geen voorkeur</option>
          {(Object.keys(GOAL_LABEL) as Goal[]).map(k => <option key={k} value={k}>{GOAL_LABEL[k]}</option>)}
        </select></label>
      {eff.goal !== null && outcome.ok && outcome.advice.recipe.technique !== 'kasuya_46' && (
        <p class="n-uitleg" role="status">Het doel verandert alleen het recept van Kasuya 4:6 (V60), dit recept niet.{eff.goal === 'bright' ? ' Wel stelt de app met dit doel proeven voor als je koppen vlak zijn of het fruit missen.' : ''}</p>)}

      {eff.method === 'v60' && (
        <label class="n-veld"><h3>Filter <span>voor je logboek</span></h3>
          <select name="filter" value={filter ?? ''} onChange={e => set({ filter: (value(e) || null) as PaperId | null })}>
            <option value="">Niet bijhouden</option>
            {PAPER_IDS.map(k => <option key={k} value={k}>{PAPER_LABEL[k]}</option>)}
          </select></label>)}
      {eff.method === 'v60' && filter && prevFilter !== null && prevFilter !== filter && (
        <p class="n-uitleg" role="status">Je vorige kop gebruikte {paperLabel(prevFilter)}. Een ander papier kan de doorlooptijd veranderen; loopt het te snel of te langzaam, dan stelt de app de maling daarna bij.</p>)}

      <fieldset class="n-vinkjes"><legend>Wat speelde er bij de vorige kop?</legend>
        {(Object.keys(FEEDBACK_LABEL) as Array<keyof typeof FEEDBACK_LABEL>).map(k => (
          <label key={k}><input type="checkbox" checked={eff.feedback.includes(k)} onChange={e => set({ feedback: (e.currentTarget as HTMLInputElement).checked ? [...eff.feedback, k] : eff.feedback.filter(x => x !== k) })} /> {FEEDBACK_LABEL[k]}</label>))}
        <p class="n-uitleg">Komt zuur, hol of droog vaker terug, dan haalt de app dat zelf uit je proefnotities.</p>
      </fieldset>
    </Blad>
  );
}
