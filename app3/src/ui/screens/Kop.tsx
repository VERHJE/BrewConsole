import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { factsOf, mixLabel, type CupFacts, type EngineState } from '../../../../engine3/src/index.ts';
import { ageText } from '../../core/beans.ts';
import { clock, isStale, nl1, nl2, OPEN_BREW_HOURS, paperLabel, techniqueName } from '../../core/brew.ts';
import { pourSpans } from '../../core/gietlijn.ts';
import { brewDeleteEvent, cupRows, isToTaste } from '../../core/insights.ts';
import { BREWER_SHORT, STATUS } from '../../core/logboek.ts';
import { cupAgeDays } from '../../core/nieuwezak.ts';
import { href } from '../../core/router.ts';
import { ACIDITY_LABEL, FINISH_LABEL, formatLiking, GOALHIT_LABEL, STRENGTH_LABEL, VSLAST_LABEL } from '../../core/tasting.ts';
import { trendPoints } from '../../core/trends.ts';
import { compareById } from '../../core/vergelijk.ts';
import { endCheck, endCheckText, endClock, endTimingText } from '../../core/voorspelling.ts';
import { LateFinish } from '../LateFinish.tsx';
import { BagArt, useApp, useSnapshot } from '../store-context.tsx';
import { backTo } from '../terug.ts';
import { Blad } from '../Blad.tsx';
import { Gietlijn } from '../Gietlijn.tsx';
import { dateText, howText, KopRij, timeText } from '../KopRij.tsx';
import { NietGevonden } from './NietGevonden.tsx';
import { Stappen } from '../Stappen.tsx';
import { SterrenBeeld } from '../Sterren.tsx';

type Sheet = 'stappen' | 'vergelijk' | 'weg' | null;
type Pair = readonly [string, string | null];
const sentence = (t: string): string => t[0]!.toUpperCase() + t.slice(1).replace(' · ', ', ') + '.';

/** Terug naar waar je de kop vond: het logboek, of de zak. */
const backHere = (): string => backTo(p => (p.length === 1 && p[0] === 'logboek') || (p.length === 2 && p[0] === 'zakken' && p[1] !== 'nieuw'), href('logboek'));

/** Eén kop: wat je ervan vond, hoe je hem zette en wat je er nog mee kunt. */
export function Kop({ id }: { id: string }): JSX.Element {
  const { store, env } = useApp();
  const { state } = useSnapshot();
  const [sheet, setSheet] = useState<Sheet>(null);
  const facts = factsOf(state);
  // Ook een gestopte kop: die kun je hier alsnog afronden.
  const c = facts.cups.get(id) ?? facts.abandoned.get(id);
  if (!c) return <NietGevonden what="Deze kop" to="logboek" />;
  const bean = c.beanId ? facts.beans.get(c.beanId) : undefined, name = bean?.fields.name ?? 'Zonder zak', t = c.tasting;
  const nr = trendPoints(state, c.beanId).find(p => p.brewId === id)?.n;
  const stale = (c.status === 'planned' || c.status === 'brewing') && isStale(c.at, env.now()), done = c.status === 'complete';
  const others = cupRows(state, c.beanId).filter(o => o.id !== id && o.status === 'complete').slice(0, 20);
  const back = backHere(), close = (): void => setSheet(null);
  const remove = async (): Promise<void> => { await store.append([brewDeleteEvent(env, id)]); location.hash = back; };

  return (
    <div class="n-blz n-eenkop"><div class="n-in"><div class="n-balkje"><a class="n-link" href={back}>Terug</a></div></div>
      <div class="n-kolommen">
        <div class="n-in">
          <div class="n-kop n-zakkop">
            <div><h1 class={name.length > 24 ? 'n-naam lang' : 'n-naam'}>{name}</h1>
              <p class="n-zacht"><span>{nr && bean ? `Kop ${nr}, ` : ''}{dateText(c.at)} {new Date(c.at).getFullYear() === new Date(env.now()).getFullYear() ? '' : new Date(c.at).getFullYear()} om {timeText(c.at)}</span><span>{techniqueName(c.technique)}{c.method === 'chemex' ? `, ${BREWER_SHORT.chemex}` : ''}</span></p></div>
            {bean && c.beanId && <a class="n-foto" data-foto={c.beanId} href={href('zakken', c.beanId)} aria-label={`Naar de zak ${name}`}><BagArt beanId={c.beanId} name={name} /></a>}
          </div>
          {stale && <Afronden c={c} text={`Deze kop is niet afgerond en staat al meer dan ${OPEN_BREW_HOURS} uur open. Heb je hem wel gezet? Rond hem dan alsnog af. Anders kun je hem verwijderen.`} />}
          {c.status === 'abandoned' && <Afronden c={c} text={`Je stopte deze kop na ${clock(c.endSec ?? 0)}. Tikte je alleen te laat? Rond hem dan alsnog af. Anders hoef je niets te doen: een gestopte kop telt niet mee.`} />}
          {(c.status === 'planned' || c.status === 'brewing') && !stale && <a class="n-knop" href={href('timer', id)}>{c.status === 'brewing' ? 'Terug naar de timer' : 'Naar de timer'}</a>}
          {done && (t ? <Oordeel c={c} /> : (
            <div class="n-stapel"><p class="n-zacht">{isToTaste({ status: c.status, tasted: false, at: c.at }, env.now()) ? 'Nog niet geproefd. Leg vast hoe hij was; dat telt mee voor je volgende kop.' : 'Niet geproefd.'}</p>
              <a class={isToTaste({ status: c.status, tasted: false, at: c.at }, env.now()) ? 'n-knop' : 'n-glasknop'} href={href('proeven', id)}>Proeven</a></div>))}
        </div>
        <Gezet c={c} state={state} onSteps={() => setSheet('stappen')}>
          <ul class="n-lijst">
            {done && t && <li><a href={href('proeven', id)}>Proeven aanpassen</a></li>}
            {others.length > 0 && done && <li><button type="button" onClick={() => setSheet('vergelijk')}>Vergelijken met een andere kop</button></li>}
            <li><button type="button" onClick={() => setSheet('weg')}>Kop verwijderen</button></li>
          </ul>
          <p class="n-uitleg">Recept van {c.engine.name} {c.engine.version}.</p>
        </Gezet>
      </div>
      {sheet === 'stappen' && <Blad title={techniqueName(c.technique)} onClose={close}><Stappen recipe={c.planned} prep={[]} drained={c.drainedAtSec} /></Blad>}
      {sheet === 'vergelijk' && (
        <Blad title="Vergelijken met" closeLabel="Annuleren" onClose={close}><ul class="n-koppen">{others.map(r => (
          <KopRij key={r.id} r={r} state={state} now={env.now()} to={href('logboek', 'vergelijk', id, r.id)} title={bean ? dateText(r.at) : r.beanName ?? 'Zonder zak'} lines={[howText(r)]} />))}</ul></Blad>)}
      {sheet === 'weg' && (
        <Blad title="Kop verwijderen?" closeLabel="Annuleren" onClose={close}><p>Hij verdwijnt uit je logboek en telt niet meer mee voor je volgende kop.</p>
          <div class="n-stapel"><button class="n-knop" type="button" onClick={() => void remove()}>Echt verwijderen</button></div></Blad>)}
    </div>
  );
}

const Afronden = ({ c, text }: { c: CupFacts; text: string }): JSX.Element => <section class="n-afronden"><p>{text}</p><LateFinish cup={c} /></section>;

function Oordeel({ c }: { c: CupFacts }): JSX.Element {
  const t = c.tasting!;
  const pairs: Pair[] = [
    ['Sterkte', t.strength !== null ? STRENGTH_LABEL[t.strength] : null], ['Zuur', t.acidity ? ACIDITY_LABEL[t.acidity] : null],
    ['Afdronk', t.finish.length ? t.finish.map(f => FINISH_LABEL[f]).join(', ') : null], ['Doel gehaald', t.goalHit ? GOALHIT_LABEL[t.goalHit] : null],
    ['Naast de vorige kop', t.vsLast ? VSLAST_LABEL[t.vsLast] : null]];
  return (
    <section class="n-oordeel" aria-label="Wat je ervan vond">
      {t.liking !== null && <div class="n-sterrij"><SterrenBeeld value={t.liking} /><span class="n-getal n-metaal" aria-hidden="true">{formatLiking(t.liking)}</span></div>}
      <Feiten pairs={pairs} />
      {t.note && <blockquote class="n-citaat">{t.note}</blockquote>}
    </section>);
}

function Feiten({ pairs }: { pairs: readonly Pair[] }): JSX.Element | null {
  const known = pairs.filter((p): p is readonly [string, string] => !!p[1]);
  return known.length === 0 ? null : <dl class="n-feiten">{known.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

/** Hoe de kop gezet is: de getallen, de gietlijn van het recept, en wat er verder bekend is. */
function Gezet({ c, state, onSteps, children }: { c: CupFacts; state: EngineState; onSteps: () => void; children: ComponentChildren }): JSX.Element {
  const end = c.status === 'complete' ? endClock(c) : null, timing = endTimingText(c), check = endCheck(c);
  // De lijn is het recept; het einde is dat van deze kop, als dat gemeten is.
  const sec = c.status === 'complete' && c.endTiming !== 'unknown' ? c.endSec : null;
  const recipe = sec === null ? c.planned : { ...c.planned, expectedEndSec: { lo: sec, mid: sec, hi: sec } as NonNullable<typeof c.planned.expectedEndSec> };
  return (
    <div class="n-gezet">
      <dl class="n-cijfers n-in">
        <div><dd class="n-getal">{nl1(c.doseG)}<small>g</small></dd><dt>koffie</dt></div>
        <div><dd class="n-getal">{Math.round(c.waterG)}<small>g</small></dd><dt>water</dt></div>
        {c.grindClick !== null && <div><dd class="n-getal">{c.grindClick}</dd><dt>klik</dt></div>}
        {end !== null && <div><dd class="n-getal">{end}</dd><dt>{c.endTiming === 'estimated' ? 'klaar, geschat' : 'klaar'}</dt></div>}
      </dl>
      <Gietlijn recipe={recipe} spans={pourSpans(recipe)} />
      <div class="n-voet"><div class="n-in">
        <div class="n-regel"><span class="n-zacht">{timing ?? (check ? sentence(endCheckText(check)) : 'De gietlijn van het recept')}</span><button class="n-link" type="button" onClick={onSteps}>Stappen</button></div>
        <Feiten pairs={[
          ['Water in de ketel', c.planned.tempC !== null ? `${c.planned.tempC} °C` : null], ['Erna erbij', c.bypassG > 0 ? `${Math.round(c.bypassG)} g water` : null],
          ['Koffie', ageText(cupAgeDays(state, c))], ['Filter', paperLabel(c.filter)], ['Soort water', c.water ? mixLabel(c.water) : null],
          ['Laatste giet doorgelopen in', c.lastDrainSec !== null ? clock(c.lastDrainSec) : null], ['TDS', c.tdsPct !== null ? `${nl2(c.tdsPct)} %` : null]]} />
        {children}
      </div></div>
    </div>);
}

/** Twee koppen naast elkaar; wat anders was, springt eruit. */
export function Vergelijk({ a, b }: { a: string; b: string }): JSX.Element {
  const { state } = useSnapshot();
  const c = compareById(state, a, b);
  if (!c) return <NietGevonden what="Een van deze koppen" to="logboek" />;
  const changed = c.rows.filter(r => r.changed).length;
  const names = [c.a, c.b].map(x => (x.beanId ? factsOf(state).beans.get(x.beanId)?.fields.name : null) ?? 'Zonder zak');
  return (
    <div class="n-blz n-smal"><div class="n-in">
      <div class="n-balkje"><a class="n-link" href={href('logboek', a)}>Terug</a></div>
      <h1 class="n-naam">Vergelijken</h1>
      <p class="n-zacht">{names[0] === names[1] ? `${names[0]}. ` : ''}{changed === 0 ? 'Geen verschillen in wat hier staat.' : `${changed} ${changed === 1 ? 'verschil' : 'verschillen'}.`}</p>
      <table class="n-naast"><thead><tr><td></td>{[c.a, c.b].map((x, i) => <th key={i} scope="col">{names[0] !== names[1] && <b>{names[i]}</b>}{dateText(x.at)}<br />{timeText(x.at)}</th>)}</tr></thead>
        <tbody>{c.rows.map(r => <tr key={r.label} class={r.changed ? 'anders' : undefined}><th scope="row">{r.label}{r.changed && <span class="sr-only"> (anders)</span>}</th><td>{r.a}</td><td>{r.b}</td></tr>)}</tbody></table>
    </div></div>
  );
}
