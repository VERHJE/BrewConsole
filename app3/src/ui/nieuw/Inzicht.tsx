import type { ComponentChildren, JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { EngineState, SensitivityStatus, TasteProfile } from '../../../../engine3/src/index.ts';
import { factsOf, tailObservationsOf } from '../../../../engine3/src/index.ts';
import { daysSinceRoast, tagLabel } from '../../core/beans.ts';
import { clock, nl1, nl2, paperLabel, techniqueName } from '../../core/brew.ts';
import { readCuePrefs, readVoice } from '../../core/cues.ts';
import { localDay } from '../../core/datum.ts';
import { cupRows, profileOf } from '../../core/insights.ts';
import { grindLesson, likingGroups, tallies, tasteLesson, trialLesson, waterLine, type LikingGroup } from '../../core/inzicht.ts';
import { backupReminder, readLastExport } from '../../core/reminder.ts';
import { href } from '../../core/router.ts';
import { grinderEvent, settingsOf } from '../../core/settings.ts';
import { CATEGORIES } from '../../core/tasting.ts';
import { endByFilter, endCalibration, filterTracking, grindChart, grindChartOptions, GRIND_CHART_MIN, type Calibration, type GrindChart } from '../../core/voorspelling.ts';
import { useApp, useSnapshot } from '../store-context.tsx';
import { useSyncInfo, type SyncInfo } from '../use-sync-info.ts';
import { Blad } from './Blad.tsx';
import { EindLijn, MolenLijn } from './MolenLijn.tsx';
import { Smaakmaat } from './Smaakmaat.tsx';

/** "vandaag", "gisteren", "12 dagen geleden": hele dagen op de kalender. */
function agoText(at: number, now: number): string {
  const d = Math.max(0, daysSinceRoast(localDay(at), localDay(now)) ?? 0);
  return d === 0 ? 'vandaag' : d === 1 ? 'gisteren' : `${d} dagen geleden`;
}

type Sheet = 'tabel' | 'einde' | 'nulpunt' | 'smaken' | 'notities' | 'ingevuld' | null;
const Les = ({ title, text, cls = '', children }: { title: string; text: string; cls?: string; children?: ComponentChildren }): JSX.Element => (
  <section class={`n-les ${cls}`}><h2>{title}</h2><p class="n-zacht">{text}</p>{children}</section>);
const Rij = ({ label, value, onClick }: { label: string; value: string; onClick: () => void }): JSX.Element => <li><button type="button" onClick={onClick}>{label}<span>{value}</span></button></li>;

/** Wat de app over je molen en je smaak leerde, elk in één zin met een beeld erbij. Onderaan alles wat je kunt instellen. */
export function Inzicht(): JSX.Element {
  const { state } = useSnapshot();
  const [sheet, setSheet] = useState<Sheet>(null);
  const settings = useRef<HTMLElement>(null);
  const profile = useMemo(() => profileOf(state), [state]), cups = useMemo(() => cupRows(state).filter(r => r.status === 'complete').length, [state]);
  const close = (): void => setSheet(null);
  return (
    <div class="n-blz n-inzicht"><div class="n-in">
      <header class="n-boventitel"><h1 class="n-naam">Inzicht</h1><button class="n-link" type="button" onClick={() => settings.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>Instellen</button></header>
      <Herinnering />
      <div class="n-lessen">
        <div class="n-links">
          <Proef state={state} />
          {cups === 0
            ? <p class="n-leeg">Na een paar koppen zie je hier wat je molen doet, wat je proeft en wat je lekker vindt.</p>
            : <Molen state={state} open={setSheet} />}
        </div>
        {profile.cups > 0 && <div class="n-rechterkant"><Smaak profile={profile} open={setSheet} /><Lekker profile={profile} /></div>}
        <Instellen at={settings} />
      </div>
    </div>
      {sheet === 'einde' && <Einde state={state} onClose={close} />}
      {sheet === 'nulpunt' && <Nulpunt onClose={close} />}
      {sheet === 'smaken' && <Smaken profile={profile} onClose={close} />}
      {sheet === 'notities' && <Notities profile={profile} onClose={close} />}
      {sheet === 'ingevuld' && <Ingevuld profile={profile} onClose={close} />}
    </div>
  );
}

/** Een back-up is het enige wat je hier echt niet mag vergeten; dezelfde regel als bij Back-up zelf. */
function Herinnering(): JSX.Element | null {
  const { env } = useApp();
  const { events } = useSnapshot(), sync = useSyncInfo();
  const text = sync.loaded ? backupReminder({ lastExport: readLastExport(localStorage), now: env.now(), hasData: events.length > 0, lastSyncAt: sync.lastSyncAt }) : null;
  return text ? <div class="n-regel n-vraagt" role="status"><span>{text}</span><a class="n-link" href={href('meer', 'gegevens')}>Back-up maken</a></div> : null;
}

function Proef({ state }: { state: EngineState }): JSX.Element | null {
  const p = trialLesson(state);
  if (!p) return null;
  return (
    <Les title={p.title} text={p.text} cls="n-looptproef">
      <p class="n-stappen"><span aria-hidden="true">{Array.from({ length: p.of }, (_, i) => <i key={i} class={i < p.done ? 'vol' : undefined} />)}</span>{p.done} van {p.of} koppen gezet</p>
    </Les>);
}

function Molen({ state, open }: { state: EngineState; open: (s: Sheet) => void }): JSX.Element {
  const { env } = useApp();
  const [pick, setPick] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const { chart, choice, n, cal } = useMemo(() => {
    const chart = grindChart(state, pick), method = chart?.method ?? 'v60';
    return { chart, choice: grindChartOptions(state), n: tailObservationsOf(factsOf(state)).filter(o => o.method === method).length, cal: endCalibration(state) };
  }, [state, pick]);
  const lesson = grindLesson(chart, n), zero = settingsOf(state).zeroCheckedAt;
  return (
    <Les title={lesson.title} text={lesson.text}>
      {chart && (
        <>
          {choice.options.length > 1 && (
            <div class="n-keuze n-soorten" role="group" aria-label="Recept in de grafiek">{choice.options.map(o => (
              <button key={o.key} type="button" aria-pressed={o.technique === chart.technique && o.method === chart.method} onClick={() => setPick(o.key)}>{techniqueName(o.technique)}</button>))}</div>)}
          <p class="n-as">Doorlopen na de laatste giet{choice.options.length > 1 ? '' : `, ${techniqueName(chart.technique)}`}</p>
          <MolenLijn chart={chart} />
          {choice.tooFew && <p class="n-uitleg">Van {techniqueName(choice.tooFew.technique)}, je laatste recept, {choice.tooFew.n === 0 ? 'is er nog geen bruikbare meting' : `${choice.tooFew.n === 1 ? 'is' : 'zijn'} er pas ${choice.tooFew.n}`}. Vanaf {GRIND_CHART_MIN} staat het erbij.</p>}
        </>)}
      <ul class="n-lijst">
        {chart && <Rij label="Uitleg bij de grafiek" value={`${chart.points.length} koppen`} onClick={() => setTable(true)} />}
        <Rij label="Verwachte eindtijd" value={cal && cal.n >= CAL_MIN ? `${cal.inside} van ${cal.n} klopte` : 'nog te weinig koppen'} onClick={() => open('einde')} />
        <Rij label="Nulpunt van de molen" value={zero === null ? 'nog niet nagekeken' : agoText(zero, env.now())} onClick={() => open('nulpunt')} />
      </ul>
      {table && chart && <Uitleg chart={chart} onClose={() => setTable(false)} />}
    </Les>);
}

const Uitleg = ({ chart, onClose }: { chart: GrindChart; onClose: () => void }): JSX.Element => (
  <Blad title="Klik en doorlooptijd" onClose={onClose}>
    <p>Elke stip is een kop met {techniqueName(chart.technique)}; de witte is je laatste. De lijn is wat de app verwacht bij {Math.round(chart.waterG)} g water. In het vlak eromheen horen ongeveer 8 van de 10 koppen te vallen.</p>
    <table class="n-tabel"><thead><tr><th scope="col">Klik</th><th scope="col">Doorlopen</th><th scope="col">Verwacht</th></tr></thead>
      <tbody>{[...chart.points].sort((a, b) => a.click - b.click || a.tailSec - b.tailSec).map((p, i) => {
        const c = chart.curve.find(x => x.click === p.click);
        return <tr key={i}><td>{p.click}</td><td>{clock(p.tailSec)}</td><td>{c ? `${clock(c.lo)} tot ${clock(c.hi)}` : ''}</td></tr>;
      })}</tbody></table>
  </Blad>);

/** Vanaf zoveel koppen zegt "zoveel van zoveel" iets. */
const CAL_MIN = 5;
const verdict = (c: Calibration): string => {
  const share = c.inside / c.n;
  return share < 0.65 ? 'Dat is minder dan verwacht: de app is nog te zeker van zijn zaak.' : share > 0.95 && c.n >= 10 ? 'Dat is meer dan verwacht: de marge is ruim genomen.' : 'Dat klopt ongeveer met wat je mag verwachten.';
};
const offText = (s: number): string => (s === 0 ? 'op het midden' : `${Math.abs(s)} s ${s > 0 ? 'later' : 'eerder'}`);

/** Hoe vaak de verwachte eindtijd klopte (verbeterronde 28 nov, R10) en wat je filter doet (review 6 dec, stap 5). */
function Einde({ state, onClose }: { state: EngineState; onClose: () => void }): JSX.Element {
  const cal = endCalibration(state), filters = endByFilter(state), track = filterTracking(state);
  return (
    <Blad title="Verwachte eindtijd" onClose={onClose}>
      {!cal || cal.n < CAL_MIN
        ? <p>Vanaf {CAL_MIN} koppen met een gemeten einde staat hier hoe vaak de verwachting klopte. Nu {cal?.n === 1 ? 'is het er 1' : `zijn het er ${cal?.n ?? 0}`}.</p>
        : (
          <>
            <p><b>{cal.inside} van je laatste {cal.n} koppen</b> waren klaar binnen de verwachte tijd{cal.meanOffMidSec === 0 ? '' : `, gemiddeld ${Math.abs(cal.meanOffMidSec)} s ${cal.meanOffMidSec > 0 ? 'later' : 'eerder'} dan het midden`}.</p>
            <EindLijn spots={cal.spots} />
            <p class="n-uitleg">De marge is zo gekozen dat ongeveer 8 van de 10 koppen erin vallen. {verdict(cal)}</p>
          </>)}
      {filters && (
        <><h3>Per filter</h3>
          <table class="n-tabel"><thead><tr><th scope="col">Filter</th><th scope="col">Op tijd</th><th scope="col">Gemiddeld</th></tr></thead>
            <tbody>{filters.map(r => <tr key={r.filter}><th scope="row">{paperLabel(r.filter)}</th><td>{r.inside} van {r.n}</td><td>{offText(r.meanOffMidSec)}</td></tr>)}</tbody></table>
          <p class="n-uitleg">Is één filter steeds later of eerder, dan zie je dat hier. De app rekent er nog niet mee.</p></>)}
      {!filters && track.v60 >= 5 && track.withFilter === 0 && <p class="n-uitleg">Wil je zien wat je filter doet? Kies bij Aanpassen welk papier je gebruikt. Vanaf twee filters met elk drie koppen staat hier een vergelijking.</p>}
    </Blad>);
}

function Nulpunt({ onClose }: { onClose: () => void }): JSX.Element {
  const { store, env } = useApp();
  const at = settingsOf(useSnapshot().state).zeroCheckedAt;
  return (
    <Blad title="Nulpunt van de molen" onClose={onClose}>
      <p>Je telt de klikken vanaf de stand waarin de molen dicht zit: draai hem dicht tot hij licht aanloopt en begin daar bij nul.</p>
      <p class="n-uitleg">Kijk dit na als je hem hebt schoongemaakt of als hij een tik kreeg. Een verschoven nulpunt maakt elke klik verkeerd.</p>
      <h3>Laatst nagekeken <span>{at === null ? 'nog niet' : agoText(at, env.now())}</span></h3>
      <button class="n-knop" type="button" onClick={() => void store.append([grinderEvent(env, env.now())]).then(onClose)}>Net nagekeken</button>
    </Blad>);
}

function Smaak({ profile, open }: { profile: TasteProfile; open: (s: Sheet) => void }): JSX.Element {
  const lesson = tasteLesson(profile), filled = tallies(profile), top = filled[0];
  return (
    <Les title={lesson.title} text={lesson.text}>
      {profile.sensitivity.some(s => s.nExpected > 0) && <Smaakmaat rows={profile.sensitivity} />}
      <ul class="n-lijst">
        {profile.cataCups > 0 && <Rij label="Per smaak" value="hoe vaak herkend" onClick={() => open('smaken')} />}
        {profile.notes.length > 0 && <Rij label="Notities van de zak" value={profile.vocabulary.length ? `${profile.vocabulary.length} herken je vaak` : String(profile.notes.length)} onClick={() => open('notities')} />}
        {top && <Rij label={top.label} value={`${top.rows[0]!.name.toLowerCase()}, ${top.rows[0]!.n} keer`} onClick={() => open('ingevuld')} />}
      </ul>
    </Les>);
}

/** Meer of minder sterren dan gemiddeld. De balk is het verschil; onder een halve ster blijft hij kort, zodat ruis geen conclusie lijkt. */
function Lekker({ profile }: { profile: TasteProfile }): JSX.Element | null {
  const all = profile.liking.overall, groups = useMemo(() => likingGroups(profile), [profile]);
  const [pick, setPick] = useState(0);
  if (!all) return null;
  const group: LikingGroup | undefined = groups[pick] ?? groups[0];
  const scale = Math.max(0.5, ...groups.flatMap(g => g.rows.map(r => Math.abs(r.delta))));
  return (
    <Les title={`Gemiddeld geef je ${nl1(all.mean)} van de 5 sterren`} text={group ? `Over ${all.n} koppen. De balk is het verschil met je gemiddelde; weinig koppen tellen minder mee.` : `Over ${all.n} ${all.n === 1 ? 'kop' : 'koppen'}. Proef je verschillende zakken, processen of brandingen, dan zie je hier wat je lekkerder vindt.`}>
      {groups.length > 1 && <div class="n-keuze n-soorten" role="group" aria-label="Vergelijk op">{groups.map((g, i) => <button key={g.label} type="button" aria-pressed={g === group} onClick={() => setPick(i)}>{g.label}</button>)}</div>}
      {group && (
        <ul class="n-verschil">{group.rows.map(r => {
          const small = Math.abs(r.delta) < 0.05, w = (Math.abs(r.delta) / scale) * 50;
          return (
            <li key={r.name}><b>{r.name}</b><small>{r.n} koppen</small>
              <span class="n-balkveld" aria-hidden="true">{!small && <i style={{ width: `${w}%`, [r.delta < 0 ? 'right' : 'left']: '50%' }} class={r.delta < 0 ? 'min' : undefined} />}</span>
              <span class="n-delta">{small ? 'gelijk' : `${r.delta > 0 ? '+' : '−'}${nl2(Math.abs(r.delta))}`}<span class="sr-only">{small ? '' : ' ster'}</span></span></li>);
        })}</ul>)}
    </Les>);
}

const STATUS: Readonly<Record<SensitivityStatus, string>> = { picks_up: 'merk je op', misses: 'mis je vaak', overcalls: 'tik je snel aan', mixed: 'wisselend', unknown: '' };
const Smaken = ({ profile, onClose }: { profile: TasteProfile; onClose: () => void }): JSX.Element => {
  const rows = [...profile.sensitivity].filter(s => s.nExpected > 0 || s.falseAlarms > 0).sort((a, b) => b.nExpected - a.nExpected);
  return (
    <Blad title="Per smaak" onClose={onClose}>
      <p class="n-uitleg">Een oordeel komt er vanaf drie koppen uit minstens twee zakken.</p>
      <ul class="n-rijen">{rows.map(s => (
        <li key={s.category}><h3>{CATEGORIES.find(c => c.key === s.category)?.name}<span>{STATUS[s.status]}</span></h3>
          <p>{s.nExpected > 0 ? `${s.hits} van ${s.nExpected} keer herkend` : 'Stond nog op geen zak'}{s.falseAlarms > 0 ? `, ${s.falseAlarms} van ${s.nNotExpected} keer aangetikt terwijl het niet op de zak stond` : ''}.</p></li>))}</ul>
      {rows.length === 0 && <p>Op je zakken stonden nog geen smaken om mee te vergelijken.</p>}
    </Blad>);
};

const Notities = ({ profile: { notes, vocabulary }, onClose }: { profile: TasteProfile; onClose: () => void }): JSX.Element => (
  <Blad title="Notities van de zak" onClose={onClose}>
    {vocabulary.length > 0 && <p>Deze herken je vaak: {[...new Set(vocabulary.map(tagLabel))].join(', ').toLowerCase()}.</p>}
    <ul class="n-rijen">{notes.slice(0, 12).map(n => (
      <li key={n.note} class="n-notitierij"><b>{tagLabel(n.note)}</b><span class="n-stapelbalk" aria-hidden="true"><i class="ja" style={{ flexGrow: n.yes }} /><i class="half" style={{ flexGrow: n.bit }} /><i style={{ flexGrow: n.no }} /></span>
        <small>{[n.yes && `${n.yes} keer ja`, n.bit && `${n.bit} keer een beetje`, n.no && `${n.no} keer nee`].filter(Boolean).join(', ')}</small></li>))}</ul>
    {notes.length > 12 && <p class="n-uitleg">Dit zijn de twaalf die je het vaakst beoordeelde, van {notes.length}.</p>}
  </Blad>);

const Ingevuld = ({ profile, onClose }: { profile: TasteProfile; onClose: () => void }): JSX.Element => (
  <Blad title="Wat je invulde bij het proeven" onClose={onClose}>
    {tallies(profile).map(t => {
      const most = t.rows[0]!.n;
      return <section key={t.label}><h3>{t.label}</h3><ul class="n-tellen">{t.rows.map(r => <li key={r.name}><span>{r.name}</span><i style={{ width: `${(r.n / most) * 100}%` }} aria-hidden="true" /><b>{r.n}<span class="sr-only"> keer</span></b></li>)}</ul></section>;
    })}
    <p class="n-uitleg">Deze totalen veranderen je recept niet. Daarvoor kijkt de app naar de laatste koppen van de zak zelf.</p>
  </Blad>);

const syncLine = (i: SyncInfo, now: number): string =>
  !i.loaded ? '' : !i.connected ? 'staat uit' : i.failed ? 'laatste keer lukte niet' : i.unreadable > 0 ? 'niet alles is te openen' : i.lastSyncAt ? `gelijk, ${agoText(i.lastSyncAt, now)}` : 'nog niet gelukt';

function Instellen({ at }: { at: { current: HTMLElement | null } }): JSX.Element {
  const { env } = useApp();
  const { state } = useSnapshot(), sync = useSyncInfo();
  const last = readLastExport(localStorage), cues = readCuePrefs(localStorage);
  const row = (to: string, label: string, value: string): JSX.Element => <li><a href={href('meer', to)}>{label}<span>{value}</span></a></li>;
  return (
    <section class="n-instellen" ref={at} aria-labelledby="instellen-h">
      <h2 id="instellen-h">Instellen</h2>
      <ul class="n-lijst">
        {row('water', 'Water', waterLine(settingsOf(state).water))}
        {row('voorkeuren', 'Timer en weergave', `geluid ${cues.sound ? 'aan' : 'uit'}, stem ${readVoice(localStorage) ? 'aan' : 'uit'}`)}
        {row('gegevens', 'Back-up', last === null ? 'nog niet gemaakt' : agoText(last, env.now()))}
        {row('sync', 'Synchroniseren', syncLine(sync, env.now()))}
        {row('over', 'Over deze app', 'versie en privacy')}
      </ul>
    </section>);
}
