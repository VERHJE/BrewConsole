import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { ageText, beanRows, daysSinceRoast, leftLine, PROCESS_LABEL, type BeanRow, type StockView } from '../../core/beans.ts';
import { chosenBean } from '../../core/brew.ts';
import { factsOf } from '../../../../engine3/src/index.ts';
import { href } from '../../core/router.ts';
import { FILTER_KEYS, FILTER_LABEL, SORT_LABEL, isDefault, type SortMode } from '../../core/zakkenlijst.ts';
import { takeNotice } from '../screens/ZakEditor.tsx';
import { BagArt, useSnapshot } from '../store-context.tsx';
import { cameBack } from '../terug.ts';
import { SEARCH_FROM, useZakkenlijst, type Zakkenlijst } from '../zakkenlijst.ts';
import { loadForm } from '../zetplan.ts';
import { Blad } from './Blad.tsx';

/** Wat je het laatst zocht: staat er weer als je uit een zak terugkomt, en niet als je via het menu komt. */
const asked = { q: '' };

/** De kop van Koffie: je zakken en je logboek zijn twee kanten van hetzelfde scherm. */
export function KoffieKop({ side, children }: { side: 'zakken' | 'logboek'; children?: ComponentChildren }): JSX.Element {
  return (
    <>
      <header class="n-boventitel"><h1 class="n-naam">Koffie</h1>{children}</header>
      <nav class="n-keuze n-kanten" aria-label="Zakken of logboek">
        <a href={href('zakken')} aria-current={side === 'zakken' ? 'page' : undefined}>Zakken</a>
        <a href={href('logboek')} aria-current={side === 'logboek' ? 'page' : undefined}>Logboek</a>
      </nav>
    </>);
}

export function Koffie(): JSX.Element {
  const { state } = useSnapshot();
  const [note] = useState(takeNotice);
  const [sheet, setSheet] = useState(false);
  const list = useZakkenlijst(cameBack() ? asked.q : '');
  const { base, rows, stock, favs, today, narrowed } = list;
  asked.q = list.q;
  // De zak die op Vandaag klaarstaat ligt bovenaan, groot. Wie zoekt of filtert, ziet alles gewoon naast elkaar.
  const openId = chosenBean(loadForm(), base.map(r => r.id)) ?? base[0]?.id ?? null;
  const open = list.asked || list.prefs.filters.length > 0 ? null : rows.find(r => r.id === openId) ?? null;
  const shelf = rows.filter(r => r !== open), gone = beanRows(state, { archived: true });
  return (
    <div class="n-blz n-koffie"><div class="n-in">
      <KoffieKop side="zakken"><a class="n-link" href={href('zakken', 'nieuw')}>Zak toevoegen</a></KoffieKop>
      {note && <p class="n-let" role="alert">{note}</p>}
      {base.length >= SEARCH_FROM && (
        <div class="n-zoekrij">
          <input class="n-zoek" type="search" name="zoek" placeholder="Zoek op zak, land of brander" aria-label="Zoek op zak, land of brander" value={list.q} onInput={e => list.setQ((e.currentTarget as HTMLInputElement).value)} />
          <button class="n-link" type="button" onClick={() => setSheet(true)}>Filter{list.activeCount > 0 && <><span class="n-tel" aria-hidden="true">{list.activeCount}</span><span class="sr-only">, {list.activeCount} actief</span></>}</button>
        </div>)}
      {base.length >= SEARCH_FROM && narrowed && (
        <p class="n-regel n-zacht"><span role="status">{rows.length} van {base.length} zakken</span>{!isDefault(list.prefs) && <button class="n-link" type="button" onClick={list.reset}>Toon alles</button>}</p>)}
      {base.length === 0 && (
        <div class="n-leeg"><p>Nog geen zak open. Plak de tekst van de zak of de webshop, of maak een foto: de app haalt eruit wat hij herkent.</p>
          <a class="n-knop" href={href('zakken', 'nieuw')}>Zak toevoegen</a></div>)}
      {base.length > 0 && rows.length === 0 && <p class="n-leeg">{list.asked ? `Geen zak gevonden voor ‘${list.q.trim()}’.` : 'Geen zak past bij deze filters.'}</p>}
      <div class="n-planken">
        {open && <OpenZak r={open} stock={stock.get(open.id)} fav={favs.has(open.id)} today={today} />}
        {shelf.length > 0 && <ul class="n-schap">{shelf.map(r => <Zakje key={r.id} r={r} fav={favs.has(r.id)} line={leftLine(stock.get(r.id), r.cups)} />)}</ul>}
        {gone.length > 0 && !narrowed && (
          <section class="n-op" aria-labelledby="op-h"><h2 id="op-h">Op</h2>
            <ul>{gone.map(r => <li key={r.id}><a class="n-foto" data-foto={r.id} href={href('zakken', r.id)} aria-label={`${r.name}, op`}><BagArt beanId={r.id} name={r.name} /></a></li>)}</ul></section>)}
      </div>
    </div>
      {sheet && <Filter list={list} onClose={() => setSheet(false)} />}
    </div>
  );
}

const Ster = (): JSX.Element => <span class="n-fav" role="img" aria-label="Favoriet">★</span>;

/** De zak waar je nu uit zet: hoeveel er nog in zit is wat je het vaakst wilt weten. */
function OpenZak({ r, stock, fav, today }: { r: BeanRow; stock: StockView | undefined; fav: boolean; today: string }): JSX.Element {
  const { state } = useSnapshot();
  const process = factsOf(state).beans.get(r.id)?.fields.process, age = ageText(daysSinceRoast(r.roastDate, today));
  const origin = [r.country, process && process.base !== 'unknown' ? PROCESS_LABEL[process.base].toLowerCase() : null].filter(Boolean).join(', ') || r.roaster;
  const cups = stock?.cupsLeft ?? null;
  return (
    <a class="n-open" href={href('zakken', r.id)}>
      <span class="n-foto" data-foto={r.id}><BagArt beanId={r.id} name={r.name} sub={r.country} /></span>
      <span class="n-opentekst">
        <span class="n-naam">{fav && <Ster />}{r.name}</span>
        <span class="n-zacht">{origin}{origin && age && <br />}{age}</span>
        {stock && stock.remainingG !== null
          ? <span class="n-over"><span class="n-getal">{stock.remainingG}<small>g over</small></span><span class={stock.low ? 'n-bijna' : 'n-zacht'}>{cups === 0 ? 'te weinig voor een kop' : `goed voor ${cups} ${cups === 1 ? 'kop' : 'koppen'}`}</span></span>
          : <span class="n-over"><span class="n-getal">{r.cups}<small>{r.cups === 1 ? 'kop' : 'koppen'}</small></span><span class="n-zacht">voorraad onbekend</span></span>}
      </span>
    </a>);
}

const Zakje = ({ r, fav, line }: { r: BeanRow; fav: boolean; line: string }): JSX.Element => (
  <li><a href={href('zakken', r.id)}><span class="n-foto" data-foto={r.id}><BagArt beanId={r.id} name={r.name} sub={r.country} /></span><b>{fav && <Ster />}{r.name}</b><small>{line}</small></a></li>);

function Filter({ list, onClose }: { list: Zakkenlijst; onClose: () => void }): JSX.Element {
  return (
    <Blad title="Sorteren en filteren" onClose={onClose}>
      <label class="n-veld"><h3>Volgorde</h3>
        <select name="sorteer" value={list.prefs.sort} onChange={e => list.change({ ...list.prefs, sort: (e.currentTarget as HTMLSelectElement).value as SortMode })}>
          {(Object.keys(SORT_LABEL) as SortMode[]).map(k => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
        </select></label>
      <h3 id="f-alleen">Alleen</h3>
      <div class="n-stapel" role="group" aria-labelledby="f-alleen">
        <div class="n-keuze een">{FILTER_KEYS.map(k => <button key={k} type="button" aria-pressed={list.prefs.filters.includes(k)} onClick={() => list.toggleFilter(k)}>{FILTER_LABEL[k]}</button>)}</div>
      </div>
    </Blad>);
}
