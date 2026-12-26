import type { JSX } from 'preact';
import { ENGINE3_CONTRACT_VERSION, ENGINE3_VERSION } from '../../../../engine3/src/index.ts';
import type { Route } from '../../core/router.ts';
import { href } from '../../core/router.ts';
import { CATEGORIES } from '../../core/tasting.ts';
import { STATUS_TEXT, comparableGroups, grindView, profileOf } from '../../core/insights.ts';
import { useEffect, useState } from 'preact/hooks';
import { backupReminder, readLastExport } from '../../core/reminder.ts';
import { useSyncInfo } from '../use-sync-info.ts';
import { EmptyState } from '../EmptyState.tsx';
import { IconArchive, IconBrew, IconDrop, IconGrind, IconInfo, IconSliders, IconSync, IconTaste } from '../icons.tsx';
import { Topo, useApp, useSnapshot } from '../store-context.tsx';
import { cupRows } from '../../core/insights.ts';
import { beanRows, PROCESS_LABEL, ROAST_LABEL, tagLabel } from '../../core/beans.ts';
import { Stars } from '../Stars.tsx';
import { nl1 } from '../../core/brew.ts';
import { Gegevens } from './Gegevens.tsx';
import { Sync } from './Sync.tsx';
import { Voorkeuren, Water, ZeroCheck } from './Instellingen.tsx';
import { endByFilter, endCalibration, filterTracking, grindChart, grindChartOptions } from '../../core/voorspelling.ts';
import { paperLabel } from '../../core/brew.ts';
import { GrindChart } from '../GrindChart.tsx';

const pct = (n: number | null): string => (n === null ? '–' : `${Math.round(n * 100)} %`);
/** Korte pillen: de volledige zin (STATUS_TEXT) is te lang voor een label. */
const STATUS_SHORT: Partial<Record<string, string>> = { picks_up: 'Je merkt dit op', misses: 'Je mist dit vaak', overcalls: 'Je vinkt snel aan', mixed: 'Wisselend' };
const catName = (k: string): string => CATEGORIES.find(c => c.key === k)?.name ?? k;
/** Groepsnamen in het Nederlands (proces en branding komen als sleutel uit de engine). */
const groupName = (label: string, key: string): string =>
  label === 'Smaakgroep' ? catName(key) : label === 'Proces' ? ((PROCESS_LABEL as Record<string, string>)[key] ?? key) : label === 'Branding' ? ((ROAST_LABEL as Record<string, string>)[key] ?? key) : key;
const deltaText = (d: number): string => (Math.abs(d) < 0.05 ? '±0' : `${d > 0 ? '+' : '−'}${nl1(Math.abs(d))}`);

function Back(): JSX.Element { return <a class="btn" href={href('meer')}>Terug</a>; }

function Profiel(): JSX.Element {
  const { state } = useSnapshot();
  const p = profileOf(state);
  if (p.cups === 0) {
    return (
      <section>
        <div class="head"><Back /><h1>Smaakprofiel</h1></div>
        <EmptyState icon={<IconBrew />} title="Nog geen smaakprofiel" action={{ label: 'Zet een kop', href: href('zetten') }}>Het profiel groeit mee met elke kop die je proeft. Na een paar koppen zie je hier wat je opmerkt en waardeert.</EmptyState>
      </section>
    );
  }
  return (
    <section>
      <div class="head"><Back /><h1>Smaakprofiel</h1></div>
      <p class="muted">Dit laat zien wat je opmerkt en waardeert. Het stuurt je recept niet.</p>
      <div class="numbers meertiles">
        <div class="num"><b>{p.cups}</b><small>geproefd</small></div>
        <div class="num"><b>{p.liking.overall ? nl1(p.liking.overall.mean) : '–'}</b><small>gemiddeld van 5</small></div>
        <div class="num"><b>{p.cataCups}</b><small>blinde smaakkeuze</small></div>
        <div class="num"><b>{pct(p.tendencies.lateShare)}</b><small>laat geproefd</small></div>
      </div>
      <h2>Wat merk je op?</h2>
      {(() => {
        const known = p.sensitivity.filter(s => s.status !== 'unknown');
        const unknown = p.sensitivity.filter(s => s.status === 'unknown');
        return (
          <div>
            {known.length > 0 && <ul class="sens grouped">{known.map(s => (
              <li key={s.category}>
                <div class="senshead"><strong>{catName(s.category)}</strong><span class="tag" title={STATUS_TEXT[s.status]}>{STATUS_SHORT[s.status] ?? STATUS_TEXT[s.status]}</span></div>
                <div class="meter" role="img" aria-label={`${s.hits} van ${s.nExpected} herkend`}><i style={`width:${s.nExpected > 0 ? Math.round((s.hits / s.nExpected) * 100) : 0}%`} /></div>
                <div class="stat">{s.hits} van {s.nExpected} herkend{s.nNotExpected > 0 ? ` · ${s.falseAlarms} van ${s.nNotExpected} aangevinkt zonder dat de zak het noemt` : ''}</div></li>))}</ul>}
            {unknown.length > 0 && (
              <details class="tech-note sens-empty"><summary>{unknown.length} {unknown.length === 1 ? 'smaakgroep' : 'smaakgroepen'} nog zonder oordeel</summary>
                <p class="engine-note">Een oordeel komt er vanaf drie koppen uit minstens twee zakken: {unknown.map(s => catName(s.category)).join(', ')}.</p></details>)}
          </div>);
      })()}
      <h2>Notities die je herkent</h2>
      {p.notes.length === 0 ? <EmptyState compact title="Nog geen herkende notities">Je krijgt ze zodra je bij het proeven aangeeft welke notities van de zak je herkent.</EmptyState>
        : <ul class="grouped notelist">{p.notes.slice(0, 12).map(n => <li key={n.note}><strong>{tagLabel(n.note)}</strong><NoteBar yes={n.yes} bit={n.bit} no={n.no} /></li>)}</ul>}
      {p.vocabulary.length > 0 && <p class="meta">Je woordenschat: {[...new Set(p.vocabulary.map(tagLabel))].join(', ')}</p>}
      <h2>Waardering</h2>
      {p.liking.overall === null ? <EmptyState compact title="Nog geen waarderingen">Geef bij het proeven een aantal sterren, dan verschijnt hier wat je lekker vindt.</EmptyState> : (
        <div>
          <p class="avgline"><Stars value={Math.round(p.liking.overall.mean * 4) / 4} /> <span>Gemiddeld {nl1(p.liking.overall.mean)} van 5 over {p.liking.overall.n} koppen</span></p>
          {(() => {
            // Review 28 nov 2026, U5: een groep waar al je koppen in vallen, wijkt altijd ±0 af en zegt niets; die vallen weg.
            const sections = comparableGroups(p.liking.overall.n, [['Smaakgroep', p.liking.byCategory], ['Proces', p.liking.byProcess], ['Branding', p.liking.byRoast]]);
            return sections.length === 0
              ? <p class="meta nocompare">Wat je meer of minder lekker vindt, zie je hier zodra je koppen van verschillende zakken, processen of brandingen hebt geproefd.</p>
              : <>{sections.map(([label, rows]) => (
                  <div key={label}><h3 class="sub-h">{label}</h3>
                    <ul class="grouped deltas">{rows.map(s => (
                      <li key={s.key}><span class="dl">{groupName(label, s.key)}</span><span class="dn">{s.n}×</span><span class={s.delta >= 0.05 ? 'dv up' : s.delta <= -0.05 ? 'dv down' : 'dv'}>{deltaText(s.delta)}</span></li>))}</ul></div>))}
                <p class="meta">Verschil met je gemiddelde; kleine aantallen tellen minder mee. Pas bij 3 koppen of meer wordt een groep getoond.</p></>;
          })()}
        </div>)}
    </section>
  );
}

/** Eén gestapeld balkje per notitie: ja, een beetje, nee. De tekst eronder blijft voor wie liever leest. */
function NoteBar({ yes, bit, no }: { yes: number; bit: number; no: number }): JSX.Element {
  const total = Math.max(1, yes + bit + no);
  const w = (n: number): string => `width:${(n / total) * 100}%`;
  return (
    <span class="notebar">
      <span class="stack" aria-hidden="true"><i class="y" style={w(yes)} /><i class="b" style={w(bit)} /><i class="n" style={w(no)} /></span>
      <small>{yes}× ja · {bit}× een beetje · {no}× nee</small>
    </span>
  );
}

/**
 * Verbeterronde 28 nov 2026, R10: hoe vaak eindigde een kop binnen de verwachte band? De band is een 80 %-band, dus ongeveer
 * 8 van de 10 horen erin te vallen. Gemeten op Jelles eigen koppen was dat 7 van 16: de engine was te zeker (zie R8).
 */
function Calibration(): JSX.Element {
  const { state } = useSnapshot();
  const cal = endCalibration(state);
  const MIN = 5;
  if (!cal || cal.n < MIN) {
    return (<div class="card calib"><h2 class="sect-h">Klopte de verwachte eindtijd?</h2>
      <p class="muted">Nog te weinig koppen met een gemeten einde ({cal?.n ?? 0}). Vanaf {MIN} staat hier hoe vaak de voorspelling klopte.</p></div>);
  }
  const share = cal.inside / cal.n;
  const verdict = share < 0.65 ? 'Dat is minder dan verwacht: de engine is nog te zeker van zijn zaak.'
    : share > 0.95 && cal.n >= 10 ? 'Dat is meer dan verwacht: de band is ruim genomen.'
      : 'Dat klopt ongeveer met wat je mag verwachten.';
  const off = cal.meanOffMidSec;
  return (
    <div class="card calib">
      <h2 class="sect-h">Klopte de verwachte eindtijd?</h2>
      <p class="calib-big"><b>{cal.inside} van de laatste {cal.n}</b> koppen eindigden binnen de verwachte band.</p>
      <p class="muted">De band is zo gekozen dat ongeveer 8 van de 10 koppen erin vallen. {verdict} {off === 0 ? 'Gemiddeld precies op het midden.' : `Gemiddeld ${Math.abs(off)} s ${off > 0 ? 'later' : 'eerder'} dan het midden.`}</p>
      <ByFilter />
    </div>
  );
}

/**
 * Review 6 dec 2026, stap 5: wat het filter doet, als je het bijhoudt. Per filter hoe vaak de kop binnen de verwachte band eindigde
 * en gemiddeld waar. Zonder filters een regel hoe je het bijhoudt. De molen rekent (nog) niet met het filter.
 */
function ByFilter(): JSX.Element | null {
  const { state } = useSnapshot();
  const rows = endByFilter(state);
  const tr = filterTracking(state);
  if (!rows) {
    if (tr.v60 >= 5 && tr.withFilter === 0) return <p class="meta filterhint">Wil je zien wat je filter doet? Kies bij Zetten onder Filter welk papier je gebruikt; de app onthoudt dat. Vanaf twee filters met elk drie koppen staat hier een vergelijking.</p>;
    return null;
  }
  const off = (s: number): string => (s === 0 ? 'op het midden' : `${Math.abs(s)} s ${s > 0 ? 'later' : 'eerder'}`);
  return (
    <div class="byfilter">
      <h3 class="sect-h">Per filter</h3>
      <table class="plain filtertable">
        <thead><tr><th scope="col">Filter</th><th scope="col">Binnen de band</th><th scope="col">Gemiddeld</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.filter}><th scope="row">{paperLabel(r.filter)}</th><td>{r.inside} van {r.n}</td><td>{off(r.meanOffMidSec)}</td></tr>)}</tbody>
      </table>
      <p class="meta">Loopt één filter steeds later of eerder dan het midden, dan zie je dat hier. De molen rekent nog niet met het filter.</p>
    </div>
  );
}

function Molen(): JSX.Element {
  const { state } = useSnapshot();
  const g = grindView(state);
  const [pick, setPick] = useState<string | null>(null);
  const chart = grindChart(state, pick);
  return (
    <section>
      <div class="head"><Back /><h1>Molen</h1></div>
      <p class="muted">Timemore Chestnut C3S Pro. Brew Console leert hoeveel het doorlopen verandert per klik.</p>
      <div class="numbers meertiles">
        <div class="num"><b>{g.pctPerClick > 0 ? '+' : g.pctPerClick < 0 ? '−' : ''}{nl1(Math.abs(g.pctPerClick))} %</b><small>doorlooptijd per klik</small></div>
        <div class="num"><b>{g.observations}</b><small>bruikbare metingen</small></div>
      </div>
      <p class="sourceline"><span class={g.learned ? 'tag ok' : 'tag'}>{g.learned ? 'Uit jouw metingen' : 'Startwaarde'}</span> {g.learned ? 'De waarde komt uit je eigen koppen.' : 'Nog niet uit jouw metingen.'}</p>
      {chart && <GrindChart data={chart} choice={grindChartOptions(state)} onPick={setPick} />}
      <Calibration />
      <ZeroCheck />
      {!g.learned && <p class="banner">Tik op “Alles doorgelopen” zodra het water door de koffie is, en zet een paar koppen met 3 klikken verschil; dan leert de molen jouw waarde.</p>}
    </section>
  );
}

/** De versie van de app: de service worker kent hem (een hash van alle bestanden, uit de build). Null zonder worker. */
function useAppVersion(): string | null | undefined {
  const [v, setV] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker?.controller : null;
    if (!sw) { setV(null); return; }
    const ch = new MessageChannel();
    const t = setTimeout(() => setV(null), 2000);
    ch.port1.onmessage = e => { clearTimeout(t); setV(typeof e.data === 'string' ? e.data : null); };
    sw.postMessage('version', [ch.port2]);
    return () => clearTimeout(t);
  }, []);
  return v;
}

function Over(): JSX.Element {
  const version = useAppVersion();
  return (
    <section>
      <div class="head"><Back /><h1>Over</h1></div>
      <div class="numbers meertiles">
        <div class="num wide appversion"><b>{version === undefined ? '…' : version ? version.slice(0, 7) : '–'}</b><small>{version === null ? 'versie van de app (onbekend: geen service worker)' : 'versie van de app'}</small></div>
        <div class="num"><b>{ENGINE3_VERSION}</b><small>engine</small></div>
        <div class="num"><b>{ENGINE3_CONTRACT_VERSION}</b><small>contract</small></div>
      </div>
      <p class="muted">Je gegevens staan op dit toestel. Er wordt niets verstuurd tenzij je synchronisatie aanzet.</p>
    </section>
  );
}

function useSyncLine(): string {
  const i = useSyncInfo();
  if (!i.connected) return 'Twee toestellen gelijk houden';
  if (i.failed) return 'Verbonden · laatste poging lukte niet';
  if (i.unreadable > 0) return 'Verbonden · niet alles is te openen';
  return i.lastSyncAt ? `Verbonden · laatst ${new Date(i.lastSyncAt).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Verbonden · nog niet gesynchroniseerd';
}

/** Back-upherinnering op het Meer-overzicht (review 17 nov 2026, W3); dezelfde regel als op Gegevens. */
function BackupNudge(): JSX.Element | null {
  const { env } = useApp();
  const { events } = useSnapshot();
  const sync = useSyncInfo();
  if (!sync.loaded) return null;
  const text = backupReminder({ lastExport: readLastExport(globalThis.localStorage), now: env.now(), hasData: events.length > 0, lastSyncAt: sync.lastSyncAt });
  return text ? <div class="banner backupnudge" role="status"><span>{text}</span><a class="btn" href={href('meer', 'gegevens')}>Back-up maken</a></div> : null;
}

function Entry({ to, icon, title, sub }: { to: string; icon: JSX.Element; title: string; sub: string }): JSX.Element {
  return <li><a class="item go" href={href('meer', to)}><span class="ic">{icon}</span><span class="itext"><strong>{title}</strong><small>{sub}</small></span></a></li>;
}

/** Bovenaan Meer: je koffie in drie getallen, op een etiket zoals bij de zakken. */
function Summary(): JSX.Element | null {
  const { state } = useSnapshot();
  const cups = cupRows(state).filter(r => r.status === 'complete');
  if (cups.length === 0) return null;
  const rated = cups.filter(r => r.liking !== null);
  const mean = rated.length ? rated.reduce((a, r) => a + (r.liking ?? 0), 0) / rated.length : null;
  const beans = beanRows(state).length;
  return (
    <div class="meerhero bagart label" style="--l1:#24403d;--l2:#33605a">
      <Topo seed="Brew Console" />
      <small class="eyebrow">Jouw koffie tot nu toe</small>
      <div class="mh-nums">
        <div><b>{cups.length}</b><small>{cups.length === 1 ? 'kop' : 'koppen'}</small></div>
        <div><b>{mean !== null ? nl1(mean) : '–'}</b><small>gemiddeld</small></div>
        <div><b>{beans}</b><small>{beans === 1 ? 'zak' : 'zakken'}</small></div>
      </div>
    </div>
  );
}

export function Meer({ route }: { route: Route }): JSX.Element {
  const syncLine = useSyncLine();
  switch (route.parts[1]) {
    case 'profiel': return <Profiel />;
    case 'molen': return <Molen />;
    case 'over': return <Over />;
    case 'gegevens': return <Gegevens />;
    case 'sync': return <Sync />;
    case 'water': return <Water />;
    case 'voorkeuren': return <Voorkeuren />;
    default:
      return (
        <section class="meerhub">
          <h1>Meer</h1>
          <BackupNudge />
          <Summary />
        <div class="meergroups">
<div class="mcol">
          <h2 class="group-h">Jouw koffie</h2>
          <ul class="list grouped">
            <Entry to="profiel" icon={<IconTaste />} title="Smaakprofiel" sub="Wat je opmerkt en waardeert" />
            <Entry to="molen" icon={<IconGrind />} title="Molen" sub="Hoe jouw molen reageert" />
            <Entry to="water" icon={<IconDrop />} title="Water" sub="Hardheid, alkaliniteit en verdunning" />
          </ul>
</div>
<div class="mcol">
          <h2 class="group-h">Gedrag</h2>
          <ul class="list grouped">
            <Entry to="voorkeuren" icon={<IconSliders />} title="Voorkeuren" sub="Ontwerp, lettertype en de signalen van de timer" />
          </ul>
          <h2 class="group-h">Gegevens en app</h2>
          <ul class="list grouped">
            <Entry to="gegevens" icon={<IconArchive />} title="Gegevens" sub="Back-up maken en terugzetten" />
            <Entry to="sync" icon={<IconSync />} title="Synchronisatie" sub={syncLine} />
            <Entry to="over" icon={<IconInfo />} title="Over" sub="Versie en privacy" />
          </ul>
</div>
</div>
        </section>
      );
  }
}
