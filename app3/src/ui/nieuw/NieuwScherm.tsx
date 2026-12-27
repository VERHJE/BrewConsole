import type { JSX } from 'preact';
import { beanRows } from '../../core/beans.ts';
import { href, type Route, type Tab } from '../../core/router.ts';
import { Refill } from '../screens/NieuweZak.tsx';
import { Editor } from '../screens/ZakEditor.tsx';
import { useSnapshot } from '../store-context.tsx';
import { Instelling, isInstelling } from './Instelling.tsx';
import { Inzicht } from './Inzicht.tsx';
import { Koffie } from './Koffie.tsx';
import { Kop, Vergelijk } from './Kop.tsx';
import { Logboek } from './Logboek.tsx';
import { NietGevonden } from './NietGevonden.tsx';
import { Proeven } from './Proeven.tsx';
import { TekenInzicht, TekenVandaag, TekenZakken } from './tekens.tsx';
import { Timer } from './Timer.tsx';
import { Vandaag } from './Vandaag.tsx';
import { Zak } from './Zak.tsx';

/** Inzicht staat op het adres van Meer, zodat links en de oude schermen blijven kloppen. */
const MENU: ReadonlyArray<readonly [Tab, string, () => JSX.Element]> = [['zetten', 'Vandaag', TekenVandaag], ['zakken', 'Koffie', TekenZakken], ['meer', 'Inzicht', TekenInzicht]];

/** Welk scherm er bij een adres hoort, en of je daar midden in iets zit: dan is het menu weg. */
function screenFor(route: Route): readonly [screen: JSX.Element, alone: boolean] {
  const [name, id, sub, extra] = route.parts;
  if (name === 'timer' && id) return [<Timer brewId={id} />, true];
  if (name === 'proeven' && id) return [<Proeven key={id} brewId={id} />, true];
  if (name === 'zakken' && id === 'nieuw') return [<Formulier key="nieuw"><Editor beanId={null} /></Formulier>, true];
  if (name === 'zakken' && id && sub === 'nieuwe-zak') return [<Formulier key={`${id}n`}><Refill beanId={id} /></Formulier>, true]; // ook voor een zak die op is
  if (name === 'zakken' && id && sub === 'bewerken') return [<Bewerken key={`${id}e`} beanId={id} focusDate={extra === 'branddatum'} />, true];
  if (name === 'zakken') return [id ? <Zak key={id} beanId={id} /> : <Koffie />, false];
  if (name === 'logboek' && id === 'vergelijk' && sub && extra) return [<Vergelijk a={sub} b={extra} />, false];
  if (name === 'logboek') return [id ? <Kop key={id} id={id} /> : <Logboek />, false];
  if (name === 'meer') return [isInstelling(id) ? <Instelling key={id} name={id!} /> : <Inzicht />, id === 'water']; // water heeft een Opslaan onderaan
  return [<Vandaag />, false];
}

const Formulier = ({ children }: { children: JSX.Element }): JSX.Element => <div class="n-blz n-form"><div class="n-in">{children}</div></div>;
function Bewerken({ beanId, focusDate }: { beanId: string; focusDate: boolean }): JSX.Element {
  const { state } = useSnapshot();
  return beanRows(state).some(r => r.id === beanId) ? <Formulier><Editor beanId={beanId} focusDate={focusDate} /></Formulier> : <NietGevonden what="Deze zak" to="zakken" />;
}

/** Het raam om de nieuwe schermen: meldingen, het scherm zelf en het zwevende menu (niet tijdens het zetten, proeven en invullen). */
export function NieuwScherm({ route, persistent, onUpdate }: { route: Route; persistent: boolean; onUpdate: (() => void) | null }): JSX.Element {
  const [screen, alone] = screenFor(route), here = route.tab === 'logboek' ? 'zakken' : route.tab;
  return (
    <div class={alone ? 'nw' : 'nw met-menu'}>
      <main id="main">
        {!persistent && <p class="n-balk" role="status">Opslag in dit venster is tijdelijk: je gegevens verdwijnen als je de pagina sluit. Open de app buiten een privévenster.</p>}
        {onUpdate && !alone && <p class="n-balk" role="status">Er is een nieuwe versie. <button class="n-link" type="button" onClick={onUpdate}>Vernieuwen</button></p>}
        {screen}
      </main>
      {!alone && (
        <nav class="n-menu n-glas" aria-label="Hoofdmenu">
          {MENU.map(([tab, label, Icon]) => <a key={tab} href={href(tab)} aria-current={tab === here ? 'page' : undefined}><Icon />{label}</a>)}
        </nav>)}
    </div>
  );
}
