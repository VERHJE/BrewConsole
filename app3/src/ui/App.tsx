import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { beanRows } from '../core/beans.ts';
import { href, parseRoute, type Route, type Tab } from '../core/router.ts';
import { changeScreen } from './overgang.ts';
import { Instelling, isInstelling } from './screens/Instelling.tsx';
import { Inzicht } from './screens/Inzicht.tsx';
import { Koffie } from './screens/Koffie.tsx';
import { Kop, Vergelijk } from './screens/Kop.tsx';
import { Logboek } from './screens/Logboek.tsx';
import { NietGevonden } from './screens/NietGevonden.tsx';
import { Refill } from './screens/NieuweZak.tsx';
import { Proeven } from './screens/Proeven.tsx';
import { Timer } from './screens/Timer.tsx';
import { Vandaag } from './screens/Vandaag.tsx';
import { Zak } from './screens/Zak.tsx';
import { Editor } from './screens/ZakEditor.tsx';
import { useSnapshot } from './store-context.tsx';
import { TekenInzicht, TekenVandaag, TekenZakken } from './tekens.tsx';
import { leave } from './terug.ts';

/** Het menu. Inzicht staat op het adres van het vroegere Meer, zodat oude links en bladwijzers blijven kloppen. */
const MENU: ReadonlyArray<readonly [Tab, string, () => JSX.Element]> = [['zetten', 'Vandaag', TekenVandaag], ['zakken', 'Koffie', TekenZakken], ['meer', 'Inzicht', TekenInzicht]];

const hashRef = { current: location.hash };
/** Zo ver staat het nieuwe scherm gerold: bovenaan, of waar je was in de lijst waar je naar teruggaat. */
let startY = 0;

function useHash(): string {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = (): void => {
      const from = hashRef.current, to = location.hash;
      hashRef.current = to;
      startY = leave(from, to, window.scrollY);
      changeScreen(from, to, () => setHash(to));
    };
    addEventListener('hashchange', on);
    // Dit effect draait pas ná het eerste tekenen. Wisselde het adres daartussen (een tik op het menu vlak na het openen), dan was er nog
    // niemand die luisterde en bleef het oude scherm staan (26 dec 2026, gevonden door een CI-test die daarop vastliep).
    if (location.hash !== hashRef.current) on();
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

function useUpdate(): ServiceWorkerRegistration | null {
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => {
    const on = (e: Event): void => setReg((e as CustomEvent<ServiceWorkerRegistration>).detail);
    addEventListener('app3:update', on);
    return () => removeEventListener('app3:update', on);
  }, []);
  return reg;
}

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

/** Het raam om de schermen: meldingen, het scherm zelf en het zwevende menu (niet tijdens het zetten, proeven en invullen). */
export function App({ persistent }: { persistent: boolean }): JSX.Element {
  const hash = useHash(), route = parseRoute(hash), update = useUpdate();
  // Een ander scherm begint bovenaan. Zonder dit hield de app de scrollpositie van het vorige scherm vast.
  useLayoutEffect(() => { window.scrollTo(0, startY); }, [hash]);
  useSnapshot(); // herteken bij elke wijziging van het logboek
  const [screen, alone] = screenFor(route), here = route.tab === 'logboek' ? 'zakken' : route.tab;
  return (
    <div class={alone ? 'nw' : 'nw met-menu'}>
      <main id="main">
        {!persistent && <p class="n-balk" role="status">Opslag in dit venster is tijdelijk: je gegevens verdwijnen als je de pagina sluit. Open de app buiten een privévenster.</p>}
        {update && !alone && <p class="n-balk" role="status">Er is een nieuwe versie. <button class="n-link" type="button" onClick={() => update.waiting?.postMessage('activate')}>Vernieuwen</button></p>}
        {screen}
      </main>
      {!alone && (
        <nav class="n-menu n-glas" aria-label="Hoofdmenu">
          {MENU.map(([tab, label, Icon]) => <a key={tab} href={href(tab)} aria-current={tab === here ? 'page' : undefined}><Icon />{label}</a>)}
        </nav>)}
    </div>
  );
}
