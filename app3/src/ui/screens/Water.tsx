import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { WaterSetting } from '../../../../engine3/src/index.ts';
import { mixed } from '../../../../engine3/src/index.ts';
import { href } from '../../core/router.ts';
import { nl1 } from '../../core/brew.ts';
import {
  DILUTIONS, SCA_ALKALINITY, SCA_HARDNESS, WATER_PRESETS, dilutionKey, effectiveWater,
  ownWater, presetOf, sameValues, settingsOf, validateWater, verdictOf, waterEvent, waterInfoOf, waterText, type Verdict
} from '../../core/settings.ts';
import { Panel } from '../settings-kit.tsx';
import { useApp, useSnapshot } from '../store-context.tsx';

const VERDICT: Record<Verdict, string> = { below: 'onder', within: 'binnen', above: 'boven' };
/** Rune e.a. (2026), Journal of Food Science 91(9): water en smaak, met een getraind panel (review 26 dec 2026, punt 13). */
const RUNE_URL = 'https://doi.org/10.1111/1750-3841.71434';

export function Water(): JSX.Element {
  const { store, env } = useApp();
  const { state, events } = useSnapshot();
  const saved = settingsOf(state).water;
  const own = ownWater(events);
  const [w, setW] = useState<WaterSetting>(saved);
  const [msg, setMsg] = useState('');
  // De eenheid kies je zelf (meetronde 26 dec 2026): CaCO3 stond al ingevuld, en dan komt waterstofcarbonaat er ongemerkt verkeerd in.
  const [unitChosen, setUnitChosen] = useState(saved.alkalinity?.value != null);
  const unitMissing = w.alkalinity?.value != null && !unitChosen;
  const problems = { ...validateWater(w), ...(unitMissing ? { unit: 'Kies de eenheid: zonder eenheid is de waarde niet te gebruiken.' } : {}) };
  const dirty = JSON.stringify(w) !== JSON.stringify(saved);
  const known: WaterSetting = unitMissing ? { ...w, alkalinity: null } : w;
  const eff = effectiveWater(known);
  // Het kraanwater zelf (vóór verdunnen), voor de tabel met mengsels (review 6 dec 2026).
  const tap = waterInfoOf(known);
  const hv = verdictOf(eff.hardnessMgL, SCA_HARDNESS);
  const av = verdictOf(eff.alkalinityCaCO3, SCA_ALKALINITY);
  const preset = presetOf(w);
  const isOwn = own !== null && sameValues(own, w);
  const num = (raw: string): number | null => { const t = raw.replace(',', '.').trim(); return t === '' ? null : Number(t); };

  const save = async (): Promise<void> => {
    if (Object.keys(problems).length) return;
    try { await store.append([waterEvent(env, w)]); setMsg('Opgeslagen.'); } catch (e) { setMsg(`Opslaan is mislukt: ${(e as Error).message}`); }
  };

  return (
    <section class="settings">
      <div class="head"><a class="btn" href={href('meer')}>Terug</a><h1>Water</h1></div>
      <div class="n-kolommen"><div class="n-kolom">
      <p class="muted">Eenmalig invullen. Het verandert geen receptgetal. Is de alkaliniteit te hoog en proef je vlak of mis je het fruit, dan stelt de app een waterproef om en om voor.</p>
      <details class="tech-note"><summary>Waarom verandert dit geen receptgetal?</summary>
        <p class="engine-note">Voor hardheid en alkaliniteit is geen gevalideerde omrekening naar temperatuur of maling gevonden. Wel buffert alkaliniteit de zuren uit de koffie: hoe hoger, hoe minder zuur de kop (BWT, 2016; Gagné zegt hetzelfde).</p>
        <p class="engine-note">In smaakproeven van de Universiteit van Kopenhagen (<a href={RUNE_URL} target="_blank" rel="noopener noreferrer">Rune e.a., 2026<span class="sr-only"> (opent in een nieuw tabblad)</span></a>) maakte waterstofcarbonaat de koffie minder zuur, minder fruitig en bitterder; hardheid alleen deed bijna niets. Het verschil met water zonder mineralen was bij 60 mg/L niet aan te tonen, bij 120 mg/L net wel en bij 240 mg/L duidelijk. Dat was één koffie uit een French press; zat er ook calcium in het water, zoals in kraanwater, dan was het verschil kleiner.</p>
        <p class="engine-note">De SCA mikt op ongeveer 40 mg/L CaCO3; Nederlands leidingwater zit vaak op 110 tot 170. Of je het verschil proeft, beslist een proef om en om: kraanwater tegen een mengsel met demiwater.</p></details>
      {msg && <p class="banner" role="status">{msg}</p>}

      <Panel title="Snel invullen" sub="Kies je waterbedrijf, of vul hieronder zelf in.">
        <div class="chips" role="group" aria-label="Snel invullen">
          {own && <button type="button" class="chip" aria-pressed={isOwn} onClick={() => { setW(own); setUnitChosen(own.alkalinity?.value != null); }}>Mijn waarden</button>}
          {WATER_PRESETS.map(p => <button key={p.key} type="button" class="chip" aria-pressed={preset?.key === p.key} onClick={() => { setW(p.value); setUnitChosen(true); }}>{p.label}</button>)}
        </div>
        {own && isOwn && <p class="meta">Door jou ingevuld: {waterText(own)}.</p>}
        {!own && <p class="meta">Staat je waterbedrijf er niet bij? Bij veel bedrijven verschilt het water per gebied. Zoek je waarden met je postcode op hun site en vul ze hieronder in; na het opslaan staan ze hier als “Mijn waarden”.</p>}
        {preset?.source && <p class="meta">{preset.area ? `${preset.area}. ` : ''}{preset.source}</p>}
        {/* Review 28 nov 2026, U6: Wissen stond tussen de waterbedrijven alsof het er een was. */}
        <div class="actions"><button type="button" class="btn" onClick={() => { setW({ hardnessMgL: null, alkalinity: null, dilution: { tapParts: 1, demiParts: 0 } }); setUnitChosen(false); }}>Velden leegmaken</button></div>
      </Panel>

      <Panel title="Jouw kraanwater">
        <label class="field"><span>Hardheid (mg/L als CaCO3)</span>
          <input name="hardness" inputMode="decimal" placeholder="bijv. 128" value={w.hardnessMgL === null ? '' : String(w.hardnessMgL)} onInput={e => setW({ ...w, hardnessMgL: num((e.currentTarget as HTMLInputElement).value) })} aria-invalid={problems.hardnessMgL ? 'true' : undefined} />
          {problems.hardnessMgL && <div class="err" role="alert">{problems.hardnessMgL}</div>}</label>
        <div class="field"><span id="alk-l">Alkaliniteit</span>
          <div class="row">
            <input name="alkalinity" inputMode="decimal" aria-labelledby="alk-l" placeholder="bijv. 50" value={w.alkalinity?.value == null ? '' : String(w.alkalinity.value)}
              onInput={e => setW({ ...w, alkalinity: { value: num((e.currentTarget as HTMLInputElement).value), unit: w.alkalinity?.unit ?? 'CaCO3' } })} aria-invalid={problems.alkalinity ? 'true' : undefined} />
            <select name="alkunit" aria-label="Eenheid alkaliniteit" value={unitChosen ? w.alkalinity?.unit ?? '' : ''} aria-invalid={unitMissing ? 'true' : undefined} onChange={e => { setUnitChosen(true); setW({ ...w, alkalinity: { value: w.alkalinity?.value ?? null, unit: (e.currentTarget as HTMLSelectElement).value as 'CaCO3' | 'HCO3' } }); }}>
              <option value="" disabled>Kies de eenheid…</option><option value="HCO3">waterstofcarbonaat (HCO3)</option><option value="CaCO3">als CaCO3</option>
            </select>
          </div>
          {unitMissing && <div class="err" role="alert">{problems.unit}</div>}
          {!unitMissing && w.alkalinity?.value != null && w.alkalinity.unit === 'CaCO3' && preset?.key !== 'sca' && <p class="meta alkunithint">Staat er bij je waterbedrijf “waterstofcarbonaat”? Kies dan die eenheid; anders rekent de app met een te hoge waarde.</p>}
          {problems.alkalinity && <div class="err" role="alert">{problems.alkalinity}</div>}
          {w.alkalinity?.value == null && <p class="meta alkhint">Leeg: dan kan de app geen waterproef voorstellen. Op de kwaliteitspagina van je waterbedrijf heet het meestal “waterstofcarbonaat”; kies dan die eenheid.</p>}</div>
        <label class="field"><span>Verdunning kraan : gedemineraliseerd (optioneel)</span>
          <select name="dilution" value={dilutionKey(w.dilution)} onChange={e => setW({ ...w, dilution: DILUTIONS.find(d => d.key === (e.currentTarget as HTMLSelectElement).value)!.value })}>
            {DILUTIONS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select></label>
      </Panel>

      </div><div class="n-kolom">
      <div class="card resultcard" aria-live="polite"><h2>In je kop</h2>
        <div class="meertiles">
          <div class="num"><b>{eff.hardnessMgL === null ? '–' : `${nl1(eff.hardnessMgL)} mg/L`}</b><small>hardheid</small>
            {hv && <span class={`tag verdict ${hv}`}>{VERDICT[hv]} de SCA-richtwaarde ({SCA_HARDNESS.low}–{SCA_HARDNESS.high})</span>}</div>
          <div class="num"><b>{eff.alkalinityCaCO3 === null ? '–' : `${nl1(eff.alkalinityCaCO3)} mg/L CaCO3`}</b><small>alkaliniteit</small>
            {av && <span class={`tag verdict ${av}`}>{VERDICT[av]} de SCA-richtwaarde ({SCA_ALKALINITY.low}–{SCA_ALKALINITY.high})</span>}</div>
        </div>
        <p class="meta">Waterstofcarbonaat (HCO3) wordt omgerekend met ×0,82. Demiwater telt als 0. Zoek je waarden op de kwaliteitspagina van je waterbedrijf (“totale hardheid” en “waterstofcarbonaat”).</p>
        {tap.alkalinityCaCO3 !== null && tap.hardnessMgL !== null && (<>
          <h3>Met demiwater</h3>
          <table class="plain"><thead><tr><th>Kraan : demi</th><th class="n">Alka&shy;liniteit</th><th class="n">Hard&shy;heid</th><th>Binnen SCA?</th></tr></thead>
            <tbody>{DILUTIONS.map(d => { const m = mixed(tap, d.value); const ok = verdictOf(m.alkalinityCaCO3, SCA_ALKALINITY) === 'within' && verdictOf(m.hardnessMgL, SCA_HARDNESS) === 'within';
              return <tr key={d.key}><td>{d.key}</td><td class="n">{Math.round(m.alkalinityCaCO3!)}</td><td class="n">{Math.round(m.hardnessMgL!)}</td><td>{ok ? 'ja' : 'nee'}</td></tr>; })}</tbody></table>
        </>)}
      </div>
      <div class="actions"><button class="btn primary" type="button" onClick={save} disabled={!dirty || Object.keys(problems).length > 0}>Opslaan</button></div>
      </div></div>
    </section>
  );
}
