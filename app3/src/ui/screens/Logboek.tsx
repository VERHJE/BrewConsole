import type { JSX } from 'preact';
import { factsOf } from '../../../../engine3/src/index.ts';
import type { Route } from '../../core/router.ts';
import { href } from '../../core/router.ts';
import { METHOD_LABEL, OPEN_BREW_HOURS, paperLabel, clock, isStale, nl1, nl2, parseClock, pourLines, techniqueName } from '../../core/brew.ts';
import { completeLate, finishTooLate } from '../../core/timer.ts';
import type { CupFacts } from '../../../../engine3/src/index.ts';
import { cupRows, brewDeleteEvent, isToTaste } from '../../core/insights.ts';
import { daysSinceRoast } from '../../core/beans.ts';
import { EmptyState } from '../EmptyState.tsx';
import { IconLog } from '../icons.tsx';
import { Stars } from '../Stars.tsx';
import { ACIDITY_LABEL, formatLiking, FINISH_LABEL, GOALHIT_LABEL, STRENGTH_LABEL, VSLAST_LABEL } from '../../core/tasting.ts';
import { compareById } from '../../core/vergelijk.ts';
import { groupByMonth, matches } from '../../core/zoeken.ts';
import { localDay } from '../../core/datum.ts';
import { useState } from 'preact/hooks';
import { Trends } from '../Insights.tsx';
import { useMedia } from '../use-media.ts';
import { labelStyle, Topo, useApp, useSnapshot } from '../store-context.tsx';
import { PourTimeline } from '../pour-timeline.tsx';
import { endCheck, endCheckText, endClock, endTimingText } from '../../core/voorspelling.ts';

const STATUS: Record<string, string> = { planned: 'Niet gestart', brewing: 'Bezig', complete: 'Klaar', abandoned: 'Afgebroken' };
/** 'Bezig' of 'Niet gestart' bij een zetsel van dagen geleden is misleidend: dat is nooit afgerond. */
const statusText = (status: string, atMs: number, nowMs: number): string => ((status === 'planned' || status === 'brewing') && isStale(atMs, nowMs) ? 'Niet afgerond' : STATUS[status] ?? status);
const BREWER_SHORT = { v60: 'V60', chemex: 'Chemex' } as const;

/**
 * Review 6 dec 2026, stap 3: koppen die met Stop zijn afgebroken nadat ze een minuut liepen, van de laatste 14 dagen. Vaak tikte
 * je alleen te laat; zo kun je ze nog afronden en proeven. Annuleren voor de start (op 0 s) of meteen stoppen telt niet.
 */
function stoppedCups(state: ReturnType<typeof useSnapshot>['state'], nowMs: number): { id: string; at: number; name: string; stopSec: number }[] {
  const f = factsOf(state);
  return [...f.abandoned.values()]
    .filter(c => c.startedAtSec !== null && c.endSec !== null && c.endSec >= 60 && nowMs - c.at <= 14 * 86_400_000)
    .sort((a, b) => b.at - a.at)
    .map(c => ({ id: c.brewId, at: c.at, name: (c.beanId ? f.beans.get(c.beanId)?.fields.name : null) ?? techniqueName(c.technique), stopSec: c.endSec! }));
}
const dateText = (ms: number): string => new Date(ms).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Een rij heeft vaste plekken: links de datum als blokje, in het midden de titel met de waardering, een regel met brewer, techniek en
 * cijfers, en (als je die hebt) een regel over hoe de kop was. Met één zak is de zaknaam ruis: dan is de techniek de titel.
 */
function Row({ r, active, multi, now }: { r: ReturnType<typeof cupRows>[number]; active: boolean; multi: boolean; now: number }): JSX.Element {
  const d = new Date(r.at);
  const day = d.toLocaleString('nl-NL', { day: 'numeric' });
  const mon = d.toLocaleString('nl-NL', { month: 'short' }).replace('.', '');
  const time = d.toLocaleString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  // Compact: titel met waardering rechts, dan brewer en techniek, dan de cijfers op één regel en (als je die hebt) de smaakregel op één regel.
  const nums = [`${nl1(r.doseG)} g`, r.click !== null ? `klik ${r.click}` : null, endClock(r), r.status !== 'complete' ? statusText(r.status, r.at, now) : null].filter(Boolean).join(' · ');
  const todo = isToTaste(r, now);
  return (
    <li><a class="item go logrow" href={href('logboek', r.id)} aria-current={active ? 'true' : undefined}>
      <span class="logdate bagart label" style={labelStyle(r.beanName ?? 'Zonder zak')} aria-hidden="true"><Topo seed={r.beanName ?? 'Zonder zak'} /><b>{day}</b><small>{mon}</small><i>{time}</i></span>
      <span class="logbody">
        <span class="logtop"><strong>{multi ? (r.beanName ?? 'Zonder zak') : techniqueName(r.technique)}</strong>{todo ? <span class="tag totaste">Nog te proeven</span> : <Stars value={r.liking} />}</span>
        <small class="logmeta"><span class="brewer">{BREWER_SHORT[r.method]}</span>{multi && <> {techniqueName(r.technique)}</>}</small>
        <small class="lognums"><span class="sr-only">{dateText(r.at)}. </span>{nums}</small>
        {r.taste && <small class="taste">{r.taste}</small>}
      </span>
    </a></li>
  );
}

function List({ activeId = null, overview = false }: { activeId?: string | null; overview?: boolean }): JSX.Element {
  const { state } = useSnapshot();
  const { env } = useApp();
  const now = env.now();
  const [q, setQ] = useState('');
  const all = cupRows(state);
  const multi = new Set(all.map(r => r.beanName)).size > 1;
  const rows = q.trim() ? all.filter(r => matches(`${r.beanName ?? ''} ${techniqueName(r.technique)} ${dateText(r.at)}`, q)) : all;
  const stopped = stoppedCups(state, now);
  return (
    <section>
      {activeId ? <h2 class="list-title">Logboek</h2> : <h1>Logboek</h1>}
      {stopped.length > 0 && (
        <section class="card stopped" aria-labelledby="stopped-h">
          <h2 id="stopped-h" class="sect-h">Gestopt, maar misschien wel gezet</h2>
          <p class="meta">Een gestopte kop telt niet mee. Tikte je alleen te laat? Rond hem dan alsnog af en proef hem.</p>
          <ul class="list">{stopped.map(s => (
            <li key={s.id}><a class="item go" href={href('logboek', s.id)} aria-current={s.id === activeId ? 'true' : undefined}>
              <span>{s.name}</span><small class="meta">{dateText(s.at)} · gestopt na {clock(s.stopSec)}</small></a></li>))}</ul>
        </section>)}
      {all.length > 1 && !overview && <details class="card trendcard"><summary>Verloop van alle koppen</summary><Trends beanId={null} /></details>}
      {all.length > 5 && <label class="field search"><span class="sr-only">Zoek in koppen</span><input type="search" name="zoek" placeholder="Zoek op zak, techniek of datum" value={q} onInput={e => setQ((e.currentTarget as HTMLInputElement).value)} /></label>}
      {all.length === 0 ? <EmptyState icon={<IconLog />} title="Nog geen koppen" action={{ label: 'Zet je eerste kop', href: href('zetten') }}>Elk zetsel dat je afrondt komt hier te staan, met wat je ervan vond.</EmptyState>
        : rows.length === 0 ? <EmptyState compact title={`Geen koppen gevonden voor ‘${q}’`} />
        : groupByMonth(rows).map(g => (
          <div key={g.label} class="month"><h2 class="month-h">{g.label} <small>{g.rows.length} {g.rows.length === 1 ? 'kop' : 'koppen'}</small></h2>
            <ul class="list">{g.rows.map(r => <Row key={r.id} r={r} active={r.id === activeId} multi={multi} now={now} />)}</ul></div>))}
    </section>
  );
}

function Compare({ a, b }: { a: string; b: string }): JSX.Element {
  const { state } = useSnapshot();
  const c = compareById(state, a, b);
  if (!c) return <section><h1>Vergelijken kan niet</h1><a class="btn" href={href('logboek')}>Terug</a></section>;
  const changed = c.rows.filter(r => r.changed).length;
  return (
    <section>
      <div class="head"><a class="btn" href={href('logboek', a)}>Terug</a><h1>Vergelijken</h1></div>
      <p class="muted" role="status">{changed === 0 ? 'Geen verschillen in wat hier staat.' : `${changed} ${changed === 1 ? 'verschil' : 'verschillen'}: gemarkeerd.`}</p>
      <table class="plain compare"><thead><tr><th></th><th scope="col">{dateText(c.a.at)}</th><th scope="col">{dateText(c.b.at)}</th></tr></thead>
        <tbody>{c.rows.map(r => <tr key={r.label} class={r.changed ? 'diff' : ''}><th scope="row">{r.label}{r.changed && <span class="sr-only"> (anders)</span>}</th><td>{r.a}</td><td>{r.b}</td></tr>)}</tbody></table>
    </section>
  );
}

/**
 * Een zetsel dat niet afgerond is toch afronden en proeven (review 17 nov 2026, W2). Vraagt hoe lang het duurde: die tijd staat
 * daarna bij "klaar na", als schatting. De maling leert er niet van, zie completeLate in core/timer.ts. Ook voor een gestopte kop
 * (review 6 dec 2026, stap 3); daar kan ook "Weet ik niet": dan blijft de eindtijd onbekend.
 */
function LateFinish({ cup }: { cup: CupFacts }): JSX.Element {
  const { store, env } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const band = cup.planned.expectedEndSec;
  const hint = band ? `verwacht ${clock(band.lo)}–${clock(band.hi)}` : 'bijvoorbeeld 3:30';
  const finish = async (e: Event): Promise<void> => {
    e.preventDefault();
    const sec = parseClock(text);
    if (sec === null || sec < 30 || sec > 900) { setErr('Vul een tijd in tussen 0:30 en 15:00, bijvoorbeeld 3:30.'); return; }
    await store.append(completeLate(env, cup.brewId, sec));
    location.hash = href('proeven', cup.brewId);
  };
  const stoppedAt = cup.status === 'abandoned' ? cup.endSec : null;
  const unknown = async (): Promise<void> => {
    await store.append(finishTooLate(env, cup.brewId, stoppedAt ?? 0, null));
    location.hash = href('proeven', cup.brewId);
  };
  return (
    <form class="latefinish" onSubmit={finish}>
      <label class="field"><span>Klaar na (minuten:seconden)</span>
        <input name="endclock" inputMode="numeric" placeholder="m:ss" value={text} aria-invalid={err ? 'true' : undefined} aria-describedby="latefinish-hint"
          onInput={ev => { setText((ev.currentTarget as HTMLInputElement).value); setErr(''); }} /></label>
      {err ? <p class="err" id="latefinish-hint" role="alert">{err}</p> : <p class="meta" id="latefinish-hint">Een schatting mag ({hint}). De app leert de maling hier niet van.</p>}
      <div class="choices">
        <button class="btn primary" type="submit">Toch afronden en proeven</button>
        {stoppedAt !== null && <button class="btn" type="button" onClick={() => void unknown()}>Tijd weet ik niet, toch proeven</button>}
      </div>
    </form>
  );
}

function Detail({ id }: { id: string }): JSX.Element {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const facts = factsOf(state);
  // Ook een gestopte kop (review 6 dec 2026, stap 3): die kun je hier alsnog afronden.
  const c = facts.cups.get(id) ?? facts.abandoned.get(id);
  if (!c) return <section><h1>Kop niet gevonden</h1><a class="btn" href={href('logboek')}>Terug</a></section>;
  const bean = c.beanId ? facts.beans.get(c.beanId) : undefined;
  // Review 6 dec 2026, stap 5: hoe oud de koffie was bij deze kop (dagen na de branddatum van de zak).
  const cupAge = daysSinceRoast(typeof bean?.fields.roastDate === 'string' ? bean.fields.roastDate : null, localDay(c.at));
  const t = c.tasting;
  const lines = pourLines(c.planned);
  const others = cupRows(state, c.beanId).filter(o => o.id !== id && o.status === 'complete').slice(0, 20);
  const stale = (c.status === 'planned' || c.status === 'brewing') && isStale(c.at, env.now());
  const del = async (): Promise<void> => { if (confirm('Deze kop verwijderen? Dit haalt hem uit je advies.')) { await store.append([brewDeleteEvent(env, id)]); location.hash = href('logboek'); } };
  const name = bean?.fields.name ?? 'Kop';
  const longDate = new Date(c.at).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '');
  const tiles: Array<[string, string]> = [];
  if (t?.strength != null) tiles.push(['Sterkte', STRENGTH_LABEL[t.strength]]);
  if (t?.acidity) tiles.push(['Zuur', ACIDITY_LABEL[t.acidity]]);
  if (t && t.finish.length > 0) tiles.push(['Afdronk', t.finish.map(f => FINISH_LABEL[f]).join(', ')]);
  if (t?.goalHit) tiles.push(['Doel gehaald', GOALHIT_LABEL[t.goalHit]]);
  if (t?.vsLast) tiles.push(['Tegenover vorige', VSLAST_LABEL[t.vsLast]]);
  return (
    <section class="logdetail">
      <div class="loghero bagart label" style={labelStyle(name)}>
        <Topo seed={name} />
        <a class="btn back-narrow backtop" href={href('logboek')} aria-label="Terug naar het logboek">Terug</a>
        <div class="loghero-text">
          <small class="eyebrow">{longDate}{c.status !== 'complete' ? ` · ${stale ? 'Niet afgerond' : STATUS[c.status]}` : ''}</small>
          <h1>{name}</h1>
          <span class="logmeta"><span class="brewer">{BREWER_SHORT[c.method]}</span> {techniqueName(c.technique)}{c.planned.tempC !== null ? ` · ${c.planned.tempC} °C` : ''}</span>
          {t?.liking ? <span class="heroscore"><Stars value={t.liking} /><span>{formatLiking(t.liking)} van 5</span></span>
            : isToTaste({ status: c.status, tasted: t !== null, at: c.at }, env.now()) ? <span class="heroscore"><span class="tag">Nog te proeven</span></span> : null}
        </div>
      </div>
      <p class="sr-only">{dateText(c.at)} · {stale ? 'Niet afgerond' : STATUS[c.status]}</p>
      {stale && (
        <div class="banner" role="status">
          <p>Dit zetsel is niet afgerond en staat al meer dan {OPEN_BREW_HOURS} uur open. Heb je het wel gezet, rond het dan alsnog af en proef het. Anders kun je het verwijderen; het telt dan niet mee.</p>
          <LateFinish cup={c} />
          <button class="btn" type="button" onClick={del}>Verwijderen</button>
        </div>)}
      {c.status === 'abandoned' && (
        <div class="banner" role="status">
          <p>Je stopte dit zetsel na {clock(c.endSec ?? 0)}. Was de kop wel gezet en tikte je alleen te laat? Rond hem dan alsnog af en proef hem. Anders hoef je niets te doen: een gestopte kop telt niet mee.</p>
          <LateFinish cup={c} />
        </div>)}
      {(c.status === 'planned' || c.status === 'brewing') && !stale && <p><a class="btn primary" href={href('timer', id)}>{c.status === 'brewing' ? 'Terug naar de timer' : 'Naar de timer'}</a></p>}
      <div class="numbers">
        <div class="num"><b>{nl1(c.doseG)} g</b><small>koffie</small></div>
        <div class="num"><b>{Math.round(c.waterG)} g</b><small>water{c.bypassG > 0 ? ` + ${Math.round(c.bypassG)} g bypass` : ''}</small></div>
        {c.grindClick !== null && <div class="num"><b>klik {c.grindClick}</b><small>molen</small></div>}
        {cupAge !== null && <div class="num"><b>{cupAge} d</b><small>na branding</small></div>}
        {c.status !== 'abandoned' && endClock(c) !== null && <div class="num"><b>{endClock(c)}</b><small>klaar na{c.endTiming === 'estimated' ? ' (geschat)' : ''}</small></div>}
        {c.filter !== null && <div class="num"><b>{paperLabel(c.filter)}</b><small>filter</small></div>}
        {c.tdsPct !== null && <div class="num"><b>{nl2(c.tdsPct)} %</b><small>TDS</small></div>}
      </div>
      {/* Verbeterronde 28 nov 2026, D5: de echte eindtijd naast de verwachting. */}
      {(() => { const note = endTimingText(c); if (note) return <p class="muted endcheck-log">{note}</p>; const e = endCheck(c); if (!e) return null; const s = endCheckText(e); return <p class="muted endcheck-log">{s[0]!.toUpperCase() + s.slice(1)}.</p>; })()}
      <h2 class="sect-h">Gieten</h2>
      <PourTimeline label="Gietschema" rows={lines.map(l => { const d = c.drainedAtSec.get(l.index); return { index: l.index, at: l.at, add: l.add, to: l.to, how: l.how, state: d !== undefined ? 'past' as const : '' as const, note: d !== undefined ? `doorgelopen ${clock(d)}` : null }; })} />
      {c.lastDrainSec !== null && <p class="muted small-note">De laatste giet liep in {clock(c.lastDrainSec)} door.</p>}
      <h2 class="sect-h">Geproefd</h2>
      {!t ? <EmptyState compact title="Nog niet geproefd">{c.status === 'complete' ? 'Leg vast hoe hij was; dat telt mee voor je volgende advies.' : undefined}</EmptyState> : (
        <>
          {tiles.length > 0 && <dl class="tastetiles">{tiles.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {t.note && <blockquote class="tastenote">{t.note}</blockquote>}
        </>)}
      {c.status === 'complete' && <p><a class={t ? 'btn' : 'btn primary'} href={href('proeven', id)}>{t ? 'Proeven aanpassen' : 'Proeven'}</a></p>}
      {others.length > 0 && (
        <label class="field"><span>Vergelijk met een andere kop</span>
          <select name="compare" value="" onChange={e => { const v = (e.currentTarget as HTMLSelectElement).value; if (v) location.hash = href('logboek', 'vergelijk', id, v); }}>
            <option value="">Kies een kop…</option>
            {others.map(o => <option key={o.id} value={o.id}>{dateText(o.at)}{o.liking ? ` · ${formatLiking(o.liking)} van 5` : ''}</option>)}
          </select></label>)}
      <details class="tech-note"><summary>Over dit advies</summary><p class="engine-note">Gemaakt door <span>{c.engine.name} {c.engine.version}</span></p></details>
      <div class="actions"><button class="btn" type="button" onClick={del}>Kop verwijderen</button></div>
    </section>
  );
}

/** Breed (iPad liggend, laptop): zonder gekozen kop staat rechts het verloop van alle koppen in plaats van een lege ruimte. */
function Overview(): JSX.Element {
  const { state } = useSnapshot();
  const n = cupRows(state).length;
  return (
    <aside class="logoverview card" aria-label="Verloop van alle koppen">
      <h2 class="sect-h">Verloop van alle koppen</h2>
      {n > 1 ? <Trends beanId={null} /> : <p class="muted">Na twee koppen verschijnt hier het verloop.</p>}
    </aside>
  );
}

export function Logboek({ route }: { route: { parts: readonly string[] } & Route }): JSX.Element {
  const id = route.parts[1];
  const wide = useMedia('(min-width: 1100px)');
  if (id === 'vergelijk' && route.parts[2] && route.parts[3]) return <Compare a={route.parts[2]} b={route.parts[3]} />;
  if (id) return <div class="split has-detail"><div class="split-list"><List activeId={id} /></div><Detail key={id} id={id} /></div>;
  return wide ? <div class="split overview"><div class="split-list"><List overview /></div><Overview /></div> : <List />;
}
