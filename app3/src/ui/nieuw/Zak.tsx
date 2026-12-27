import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { ageText, beanArchive, beanDetail, beanRestore, daysSinceRoast, ROAST_LABEL, stockView, type BeanDetail } from '../../core/beans.ts';
import { asksRoastDate, skipRoastDate } from '../../core/branddatum.ts';
import { nl1, rememberBean } from '../../core/brew.ts';
import { localDay } from '../../core/datum.ts';
import { readFavs, toggleFav } from '../../core/favorieten.ts';
import { cupRows } from '../../core/insights.ts';
import { bagViews } from '../../core/nieuwezak.ts';
import { href } from '../../core/router.ts';
import { AGE_SOURCES, restView, type RestView } from '../../core/rust.ts';
import { fitView, trendPoints } from '../../core/trends.ts';
import { MAX_CUPS } from '../../core/verloop.ts';
import { BeanFit, Trends } from '../Insights.tsx';
import { Bags } from '../screens/NieuweZak.tsx';
import { takeNotice } from '../screens/ZakEditor.tsx';
import { BagArt, useApp, useSnapshot } from '../store-context.tsx';
import { backTo } from '../terug.ts';
import { Blad } from './Blad.tsx';
import { dateText, howText, KopRij } from './KopRij.tsx';
import { NietGevonden } from './NietGevonden.tsx';
import { SterrenLijn } from './SterrenLijn.tsx';

type Sheet = 'foto' | 'over' | 'vers' | 'smaak' | 'verloop' | 'zakken' | null;
/** Zoveel koppen staan er meteen; de rest komt met één tik. */
const FIRST = 3;

/** Eén zak: hoe het ging, je laatste koppen, en alles wat je met de zak kunt doen. Ook voor een zak die op is. */
export function Zak({ beanId }: { beanId: string }): JSX.Element {
  const { store, env } = useApp();
  const { state, events } = useSnapshot();
  const d = beanDetail(state, beanId, { archived: true });
  const [note] = useState(takeNotice);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [all, setAll] = useState(false);
  const [fav, setFav] = useState(() => readFavs(localStorage).has(beanId));
  const [, skipped] = useState(false);
  if (!d) return <NietGevonden what="Deze zak" to="zakken" />;

  const age = daysSinceRoast(d.roastDate, localDay(env.now())), rest = restView(age), stock = stockView(state, beanId);
  const points = trendPoints(state, beanId), nr = new Map(points.map(p => [p.brewId, p.n])), cups = cupRows(state, beanId);
  const bags = bagViews(state, beanId), fit = fitView(state, beanId), over = overview(d);
  const facts = d.archived ? 'Op' : [ageText(age), stock.remainingG !== null ? `${stock.remainingG} g over` : null].filter(Boolean).join(', ');
  const close = (): void => setSheet(null);
  const back = backTo(p => p.length === 1 && (p[0] === 'zetten' || p[0] === 'zakken' || p[0] === 'logboek'), href('zakken'));
  const row = (label: string, value: string, open: Sheet): JSX.Element => <li><button type="button" onClick={() => setSheet(open)}>{label}<span>{value}</span></button></li>;

  return (
    <div class="n-blz n-zak"><div class="n-in">
      <div class="n-balkje"><a class="n-link" href={back}>Terug</a>
        {!d.archived && <span><button class="n-favknop" type="button" aria-pressed={fav} aria-label="Favoriet" onClick={() => setFav(toggleFav(localStorage, beanId))}><span aria-hidden="true">{fav ? '★' : '☆'}</span></button><a class="n-link" href={href('zakken', beanId, 'bewerken')}>Bewerken</a></span>}</div>
      <div class="n-kolommen">
        <div>
          <div class="n-kop n-zakkop">
            <div><h1 class={d.name.length > 24 ? 'n-naam lang' : 'n-naam'}>{d.name}</h1>
              <p class="n-zacht">{[d.roaster, [d.country, d.process?.toLowerCase()].filter(Boolean).join(', '), facts].filter(Boolean).map((t, i) => <span key={i}>{t}</span>)}</p></div>
            <button class="n-foto" data-foto={beanId} type="button" aria-label={`Bekijk de zak ${d.name} groot`} onClick={() => setSheet('foto')}><BagArt beanId={beanId} name={d.name} /></button>
          </div>
          {note && <p class="n-let" role="alert">{note}</p>}
          {!d.archived && asksRoastDate(localStorage, { id: beanId, roastDate: d.roastDate }) && (
            <div class="n-regel n-vraagt"><span>Geen branddatum.</span><span><a class="n-link" href={href('zakken', beanId, 'bewerken', 'branddatum')}>Invullen</a><button class="n-link" type="button" onClick={() => { skipRoastDate(localStorage, beanId); skipped(true); }}>Staat er niet op</button></span></div>)}
          {!d.archived && stock.low && (
            <div class="n-regel n-vraagt"><span class="n-bijna">Bijna op.</span>{d.shopUrl ? <Koop url={d.shopUrl} /> : <a class="n-link" href={href('zakken', beanId, 'nieuwe-zak')}>Nieuwe zak gekocht</a>}</div>)}
          {points.length > 0 && (
            <section class="n-vraag"><h2>Zo ging het tot nu toe <span>{points.length > MAX_CUPS ? `sterren, laatste ${MAX_CUPS} koppen` : 'sterren per kop'}</span></h2><SterrenLijn points={points.slice(-MAX_CUPS)} /></section>)}
        </div>
        <div>
          {cups.length === 0
            ? <p class="n-leeg">Nog geen koppen met deze koffie. Na je eerste kop zie je hier hoe het gaat.</p>
            : (
              <ul class="n-koppen" aria-label="Koppen van deze zak">{(all ? cups : cups.slice(0, FIRST)).map(r => (
                <KopRij key={r.id} r={r} state={state} now={env.now()} title={<>{nr.has(r.id) ? `Kop ${nr.get(r.id)}` : 'Kop'} <i>{dateText(r.at)}</i></>} lines={[howText(r)]} />))}</ul>)}
          {cups.length > FIRST && !all && <button class="n-link n-meer" type="button" onClick={() => setAll(true)}>Alle {cups.length} koppen</button>}
          {d.archived
            ? <div class="n-stapel"><a class="n-knop" href={href('zakken', beanId, 'nieuwe-zak')}>Nieuwe zak van deze koffie</a><button class="n-glasknop" type="button" onClick={() => void store.append(beanRestore(env, events, beanId))}>Toch niet op</button></div>
            : <button class="n-knop n-zetdeze" type="button" onClick={() => { rememberBean(beanId); location.hash = href('zetten'); }}>Zet deze koffie</button>}
          <ul class="n-lijst">
            {!d.archived && <li><a href={href('zakken', beanId, 'nieuwe-zak')}>Nieuwe zak gekocht<span>datum en grammen</span></a></li>}
            {d.shopUrl && !stock.low && <li><Koop url={d.shopUrl} /></li>}
            {bags.length > 1 && row('Gekochte zakken', String(bags.length), 'zakken')}
            {over.length + d.tags.length > 0 && row('Over deze koffie', d.tags.slice(0, 2).join(', ').toLowerCase() || (d.roastLevel ? `${ROAST_LABEL[d.roastLevel].toLowerCase()} gebrand` : ''), 'over')}
            {rest && !d.archived && row('Versheid', rest.label.toLowerCase(), 'vers')}
            {row('Past bij je smaak', fit.expectedDelta === null ? 'nog te vroeg' : Math.abs(fit.expectedDelta) < 0.15 ? 'gemiddeld' : `${fit.expectedDelta > 0 ? '+' : ''}${nl1(fit.expectedDelta)} punt`, 'smaak')}
            {points.length > 0 && row('Meer verloop', 'dosis, tijd en sterkte', 'verloop')}
            {!d.archived && <li><button type="button" onClick={() => void store.append([beanArchive(env, beanId)])}>Deze zak is op<span>bewaart je koppen</span></button></li>}
          </ul>
        </div>
      </div>
    </div>
      {sheet === 'foto' && <Blad title={d.name} onClose={close}><div class="n-groot-zak"><BagArt beanId={beanId} name={d.name} large roaster={d.roaster} meta={[d.country, d.process].filter(Boolean).join(', ') || null} roast={d.roastLevel} /></div></Blad>}
      {sheet === 'over' && (
        <Blad title="Over deze koffie" onClose={close}>
          <dl class="n-feiten">{over.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {d.tags.length > 0 && <><h3>Wat er op de zak staat</h3><p>{d.tags.join(', ')}</p></>}
        </Blad>)}
      {sheet === 'vers' && rest && <Vers rest={rest} onClose={close} />}
      {sheet === 'smaak' && <Blad title="Past bij je smaak" onClose={close}><BeanFit beanId={beanId} /></Blad>}
      {sheet === 'verloop' && <Blad title="Meer verloop" onClose={close}><Trends beanId={beanId} /></Blad>}
      {sheet === 'zakken' && <Blad title="Gekochte zakken" onClose={close}><Bags beanId={beanId} /></Blad>}
    </div>
  );
}

const Koop = ({ url }: { url: string }): JSX.Element => <a class="n-link" href={url} target="_blank" rel="noopener noreferrer">Opnieuw kopen<span class="sr-only"> (opent de winkel in een nieuw tabblad)</span></a>;

/** Alles wat er van de zak bekend is, als paren. */
function overview(d: BeanDetail): Array<readonly [string, string]> {
  const date = d.roastDate ? new Date(d.roastDate + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const pairs: Array<readonly [string, string | null]> = [['Brander', d.roaster], ['Proces', d.process], ['Branding', d.roastLevel ? ROAST_LABEL[d.roastLevel] : null], ...d.facts.map(f => [f.label, f.value] as const), ['Gebrand op', date]];
  return pairs.filter((p): p is readonly [string, string] => !!p[1]);
}

/** De leeftijd is informatie met bron, geen regel (review 6 dec 2026, stap 5). */
const Vers = ({ rest, onClose }: { rest: RestView; onClose: () => void }): JSX.Element => (
  <Blad title={rest.label} onClose={onClose}>
    <p>{rest.hint}</p>
    <p class="n-uitleg">De app past het recept niet aan op de leeftijd van de koffie: daarvoor is geen gemeten regel.</p>
    <h3>Waar komt dit vandaan?</h3>
    <ul class="n-punten">{AGE_SOURCES.map(s => <li key={s.url}><a class="n-bron" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}<span class="sr-only"> (opent in een nieuw tabblad)</span></a>: {s.says}</li>)}</ul>
  </Blad>);
