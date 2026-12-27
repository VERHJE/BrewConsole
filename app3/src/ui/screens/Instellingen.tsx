import { CUE_SOUND_KEY, CUE_VIBRATE_KEY, VOICE_KEY, readCuePrefs, readVoice, saveCuePref } from '../../core/cues.ts';
import { playCue, say, unlockAudio } from '../cues.ts';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { WaterSetting } from '../../../../engine3/src/index.ts';
import { mixed } from '../../../../engine3/src/index.ts';
import { href } from '../../core/router.ts';
import { nl1 } from '../../core/brew.ts';
import {
  DILUTIONS, SCA_ALKALINITY, SCA_HARDNESS, WATER_PRESETS, dilutionKey, effectiveWater, grinderEvent,
  ownWater, presetOf, sameValues, settingsOf, validateWater, verdictOf, waterEvent, waterInfoOf, waterText, type Verdict
} from '../../core/settings.ts';
import { TYPE_KEY, TYPE_LABEL, applyPrefs, readType, savePref, type TypePref } from '../../core/prefs.ts';
import { IconBell, IconDrop, IconSliders, IconType } from '../icons.tsx';
import { setDesign, useDesign } from '../ontwerp.ts';
import { Panel, Switch } from '../settings-kit.tsx';
import { useApp, useSnapshot } from '../store-context.tsx';

const VERDICT: Record<Verdict, string> = { below: 'onder', within: 'binnen', above: 'boven' };
/** Rune e.a. (2026), Journal of Food Science 91(9): water en smaak, met een getraind panel (review 26 dec 2026, punt 13). */
const RUNE_URL = 'https://doi.org/10.1111/1750-3841.71434';
const Back = (): JSX.Element => <a class="btn" href={href('meer')}>Terug</a>;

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
      <div class="head"><Back /><h1>Water</h1></div>
      <p class="muted">Eenmalig invullen. Het verandert geen receptgetal. Is de alkaliniteit te hoog en proef je vlak of mis je het fruit, dan stelt de app een waterproef om en om voor.</p>
      <details class="tech-note"><summary>Waarom verandert dit geen receptgetal?</summary>
        <p class="engine-note">Voor hardheid en alkaliniteit is geen gevalideerde omrekening naar temperatuur of maling gevonden. Wel buffert alkaliniteit de zuren uit de koffie: hoe hoger, hoe minder zuur de kop (BWT, 2016; Gagné zegt hetzelfde).</p>
        <p class="engine-note">In smaakproeven van de Universiteit van Kopenhagen (<a href={RUNE_URL} target="_blank" rel="noopener noreferrer">Rune e.a., 2026<span class="sr-only"> (opent in een nieuw tabblad)</span></a>) maakte waterstofcarbonaat de koffie minder zuur, minder fruitig en bitterder; hardheid alleen deed bijna niets. Het verschil met water zonder mineralen was bij 60 mg/L niet aan te tonen, bij 120 mg/L net wel en bij 240 mg/L duidelijk. Dat was één koffie uit een French press; zat er ook calcium in het water, zoals in kraanwater, dan was het verschil kleiner.</p>
        <p class="engine-note">De SCA mikt op ongeveer 40 mg/L CaCO3; Nederlands leidingwater zit vaak op 110 tot 170. Of je het verschil proeft, beslist een proef om en om: kraanwater tegen een mengsel met demiwater.</p></details>
      {msg && <p class="banner" role="status">{msg}</p>}

      <Panel icon={<IconDrop />} title="Snel invullen" sub="Kies je waterbedrijf, of vul hieronder zelf in.">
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

      <Panel icon={<IconSliders />} title="Jouw kraanwater">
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

      <div class="card resultcard" aria-live="polite"><h2 class="sub-h">In je kop</h2>
        <div class="numbers meertiles">
          <div class="num"><b>{eff.hardnessMgL === null ? '–' : `${nl1(eff.hardnessMgL)} mg/L`}</b><small>hardheid</small>
            {hv && <span class={`tag verdict ${hv}`}>{VERDICT[hv]} de SCA-richtwaarde ({SCA_HARDNESS.low}–{SCA_HARDNESS.high})</span>}</div>
          <div class="num"><b>{eff.alkalinityCaCO3 === null ? '–' : `${nl1(eff.alkalinityCaCO3)} mg/L CaCO3`}</b><small>alkaliniteit</small>
            {av && <span class={`tag verdict ${av}`}>{VERDICT[av]} de SCA-richtwaarde ({SCA_ALKALINITY.low}–{SCA_ALKALINITY.high})</span>}</div>
        </div>
        <p class="meta">Waterstofcarbonaat (HCO3) wordt omgerekend met ×0,82. Demiwater telt als 0. Zoek je waarden op de kwaliteitspagina van je waterbedrijf (“totale hardheid” en “waterstofcarbonaat”).</p>
        {tap.alkalinityCaCO3 !== null && tap.hardnessMgL !== null && (<>
          <h3 class="sub-h">Met demiwater</h3>
          <table class="plain mixtable"><thead><tr><th>Kraan : demi</th><th class="n">Alka&shy;liniteit</th><th class="n">Hard&shy;heid</th><th>Binnen SCA?</th></tr></thead>
            <tbody>{DILUTIONS.map(d => { const m = mixed(tap, d.value); const ok = verdictOf(m.alkalinityCaCO3, SCA_ALKALINITY) === 'within' && verdictOf(m.hardnessMgL, SCA_HARDNESS) === 'within';
              return <tr key={d.key}><td>{d.key}</td><td class="n">{Math.round(m.alkalinityCaCO3!)}</td><td class="n">{Math.round(m.hardnessMgL!)}</td><td>{ok ? 'ja' : 'nee'}</td></tr>; })}</tbody></table>
        </>)}
      </div>
      <div class="actions"><button class="btn primary" type="button" onClick={save} disabled={!dirty || Object.keys(problems).length > 0}>Opslaan</button></div>
    </section>
  );
}

function Radios<T extends string>({ name, legend, value, labels, onPick, preview }: { name: string; legend: string; value: T; labels: Readonly<Record<T, string>>; onPick: (v: T) => void; preview?: (k: T) => JSX.Element }): JSX.Element {
  return (
    <fieldset class="field tiles"><legend class="meta">{legend}</legend>
      <div class="tilegrid">
        {(Object.keys(labels) as T[]).map(k => (
          <label key={k} class="choice tile"><input type="radio" name={name} value={k} checked={value === k} onChange={() => onPick(k)} />
            {preview && <span class="tpreview" aria-hidden="true">{preview(k)}</span>}<span>{labels[k]}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

export function Voorkeuren(): JSX.Element {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const s = settingsOf(state);
  const nieuw = useDesign() === 'nieuw';
  const [voice, setVoice] = useState(() => readVoice(localStorage));
  const [type, setType] = useState<TypePref>(() => readType(localStorage));
  const [cues, setCues] = useState(() => readCuePrefs(localStorage));
  const changeCue = (key: typeof CUE_SOUND_KEY | typeof CUE_VIBRATE_KEY, on: boolean): void => { saveCuePref(localStorage, key, on); setCues(readCuePrefs(localStorage)); };
  const change = (f: TypePref): void => {
    savePref(localStorage, TYPE_KEY, f);
    applyPrefs(document.documentElement, f);
    setType(f);
  };
  return (
    <section class="settings">
      <div class="head"><Back /><h1>{nieuw ? 'Timer en weergave' : 'Voorkeuren'}</h1></div>
      <Panel icon={<IconType />} title="Weergave" sub="Deze keuzes gelden voor dit toestel.">
        <Switch name="design" checked={nieuw} onChange={on => setDesign(on ? 'nieuw' : 'oud')} title="Nieuw ontwerp" sub="Uit: terug naar de app zoals hij was. Je recepten en gegevens blijven gelijk." />
        {!nieuw && (
          <>
            <Radios<TypePref> name="type" legend="Lettertype van koppen en namen" value={type} labels={TYPE_LABEL} onPick={change}
              preview={k => <b class={k === 'sans' ? 'pv sans' : 'pv'}>Aa</b>} />
            <p class="meta">Cijfers en teksten blijven in beide gevallen schreefloos.</p>
          </>)}
      </Panel>
      <Panel icon={<IconBell />} title="Timer">
        <Switch name="cueSound" checked={cues.sound} onChange={on => changeCue(CUE_SOUND_KEY, on)} title="Geluid" sub="Bij elke giet en aan het einde" />
        {nieuw && <Switch name="voice" checked={voice} onChange={on => { saveCuePref(localStorage, VOICE_KEY, on); setVoice(on); if (on) say('Zo klinkt de stem.'); }} title="Stem" sub="Leest elke stap voor" />}
        {(!nieuw || 'vibrate' in navigator) && <Switch name="cueVibrate" checked={cues.vibrate} onChange={on => changeCue(CUE_VIBRATE_KEY, on)} title="Trillen" sub="Bij een giet" />}
        <p><button class="btn" type="button" name="cueTest" onClick={() => { unlockAudio(); playCue('pour', cues); }}>Test het signaal</button></p>
        <p class="meta">Een tikje in de laatste drie seconden voor een giet, een dubbele piep als de giet begint, een aandachtssignaal als je “Doorgelopen” moet tikken en een stijgende toon als het klaar is. {!nieuw || !('vibrate' in navigator) ? 'Trillen werkt niet op een iPhone; het' : 'Het'} scherm blijft {!nieuw || !('vibrate' in navigator) ? 'wel ' : ''}aan tijdens het zetten. Deze keuzes gelden voor dit toestel.</p>
      </Panel>
    </section>
  );
}

export function ZeroCheck(): JSX.Element {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const at = settingsOf(state).zeroCheckedAt;
  const days = at === null ? null : Math.floor((env.now() - at) / 86_400_000);
  return (
    <div class="card"><strong>Nulpunt van de molen</strong>
      <p class="meta">Klikken tellen vanaf de nulstand (messen dicht): draai de molen dicht tot hij licht aanloopt en tel vanaf daar. Controleer dit na schoonmaken of als de molen een tik heeft gehad; een verschoven nulpunt maakt elke klik onjuist.</p>
      <p>{at === null ? 'Nog niet gecontroleerd.' : `Gecontroleerd op ${new Date(at).toLocaleDateString('nl-NL')}${days !== null && days > 0 ? ` (${days} dagen geleden)` : ' (vandaag)'}.`}</p>
      <button class="btn" type="button" onClick={() => { void store.append([grinderEvent(env, env.now())]); }}>Nulpunt zojuist gecontroleerd</button>
    </div>
  );
}
