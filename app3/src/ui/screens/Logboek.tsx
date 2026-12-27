import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { clock, techniqueName } from '../../core/brew.ts';
import { cupRows } from '../../core/insights.ts';
import { BREWER_SHORT, stoppedCups } from '../../core/logboek.ts';
import { href } from '../../core/router.ts';
import { groupByMonth, matches } from '../../core/zoeken.ts';
import { Trends } from '../Insights.tsx';
import { useApp, useSnapshot } from '../store-context.tsx';
import { cameBack } from '../terug.ts';
import { useMedia } from '../use-media.ts';
import { Blad } from '../Blad.tsx';
import { KoffieKop } from './Koffie.tsx';
import { dateText, howText, KopRij, timeText } from '../KopRij.tsx';

const asked = { q: '' };
/** Vanaf zoveel koppen kun je zoeken. */
const SEARCH_FROM = 6;

/** Al je koppen, de nieuwste eerst. */
export function Logboek(): JSX.Element {
  const { state } = useSnapshot();
  const { env } = useApp();
  const now = env.now(), wide = useMedia('(min-width: 1000px)');
  const [q, setQ] = useState(() => (cameBack() ? asked.q : ''));
  const [sheet, setSheet] = useState(false);
  asked.q = q;
  const all = cupRows(state), both = new Set(all.map(r => r.method)).size > 1;
  const rows = q.trim() ? all.filter(r => matches(`${r.beanName ?? ''} ${techniqueName(r.technique)} ${BREWER_SHORT[r.method]} ${dateText(r.at)} ${new Date(r.at).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })}`, q)) : all;
  const stopped = stoppedCups(state, now), trends = all.length > 1;
  return (
    <div class="n-blz n-logboek"><div class="n-in">
      <KoffieKop side="logboek">{trends && !wide && <button class="n-link" type="button" onClick={() => setSheet(true)}>Verloop</button>}</KoffieKop>
      <div class="n-kolommen">
        <div>
          {all.length >= SEARCH_FROM && <div class="n-zoekrij"><input class="n-zoek" type="search" name="zoek" placeholder="Zoek op zak, recept of maand" aria-label="Zoek op zak, recept of maand" value={q} onInput={e => setQ((e.currentTarget as HTMLInputElement).value)} /></div>}
          {q.trim() !== '' && rows.length > 0 && <p class="n-regel n-zacht" role="status">{rows.length} van {all.length} koppen</p>}
          {stopped.length > 0 && !q.trim() && (
            <section class="n-gestopt" aria-labelledby="gestopt-h"><h2 id="gestopt-h">Gestopt, maar misschien wel gezet</h2>
              <p class="n-uitleg">Een gestopte kop telt niet mee. Tikte je alleen te laat? Rond hem dan alsnog af.</p>
              <ul class="n-lijst">{stopped.map(s => <li key={s.id}><a href={href('logboek', s.id)}>{s.name}<span>{dateText(s.at)}, gestopt na {clock(s.stopSec)}</span></a></li>)}</ul></section>)}
          {all.length === 0 && <div class="n-leeg"><p>Elke kop die je zet komt hier te staan, met wat je ervan vond.</p><a class="n-knop" href={href('zetten')}>Zet je eerste kop</a></div>}
          {all.length > 0 && rows.length === 0 && <p class="n-leeg" role="status">Geen kop gevonden voor ‘{q.trim()}’.</p>}
          {groupByMonth(rows).map(g => (
            <section key={g.label} class="n-maand"><h2>{g.label[0]!.toUpperCase() + g.label.slice(1)} <span>{g.rows.length} {g.rows.length === 1 ? 'kop' : 'koppen'}</span></h2>
              <ul class="n-koppen">{g.rows.map(r => (
                <KopRij key={r.id} r={r} state={state} now={now} title={r.beanName ?? 'Zonder zak'}
                  lines={[`${dateText(r.at)}, ${timeText(r.at)}${both ? `, ${BREWER_SHORT[r.method]}` : ''}`, howText(r) || techniqueName(r.technique)]} taste={r.taste} />))}</ul></section>))}
        </div>
        {wide && trends && <aside aria-label="Verloop van alle koppen"><h2>Verloop van alle koppen</h2><Trends beanId={null} /></aside>}
      </div>
    </div>
      {sheet && <Blad title="Verloop van alle koppen" onClose={() => setSheet(false)}><Trends beanId={null} /></Blad>}
    </div>
  );
}
