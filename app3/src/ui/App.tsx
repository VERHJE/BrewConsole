import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { parseRoute, href, type Tab } from '../core/router.ts';
import { IconBean, IconBrew, IconLog, IconMore } from './icons.tsx';
import { useSnapshot } from './store-context.tsx';
import { Zetten } from './screens/Zetten.tsx';
import { Zakken } from './screens/Zakken.tsx';
import { Logboek } from './screens/Logboek.tsx';
import { Meer } from './screens/Meer.tsx';
import { NieuwScherm, isNieuw } from './nieuw/NieuwScherm.tsx';
import { designNow, useDesign } from './ontwerp.ts';
import { changeScreen } from './overgang.ts';
import { leave } from './terug.ts';

const OLD_TABS: ReadonlyArray<readonly [Tab, string]> = [['zetten', 'Zetten'], ['zakken', 'Zakken'], ['logboek', 'Logboek'], ['meer', 'Meer']];
/** Meer is nog een oud scherm (tot stap 4), maar het menu eronder is al dat van het nieuwe ontwerp. */
const NEW_TABS: ReadonlyArray<readonly [Tab, string]> = [['zetten', 'Vandaag'], ['zakken', 'Koffie'], ['meer', 'Meer']];
const TAB_ICON: Record<Tab, () => JSX.Element> = { zetten: IconBrew, zakken: IconBean, logboek: IconLog, meer: IconMore };

const fresh = (hash: string): boolean => designNow() === 'nieuw' && isNieuw(parseRoute(hash));

/** Eén scherm is het hele adres. In het oude ontwerp vloeit het over bij een ander deel van de app, niet bij elke stap daarbinnen. */
const screenOf = (h: string): string => h.replace(/^#\/?/, '').split('/').slice(0, 2).join('/');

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
      const a = fresh(from), b = fresh(to), draw = (): void => setHash(to);
      if (!a && !b && screenOf(from) === screenOf(to)) draw();
      else changeScreen(from, to, a && b ? 'nieuw' : a || b ? 'gemengd' : 'oud', draw);
    };
    addEventListener('hashchange', on);
    // Dit effect draait pas ná het eerste tekenen. Wisselde het adres daartussen (een tik op een tab vlak na het openen), dan was er nog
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

export function App({ persistent }: { persistent: boolean }): JSX.Element {
  const hash = useHash();
  const route = parseRoute(hash);
  // Een ander scherm begint bovenaan. Zonder dit hield de app de scrollpositie van het vorige scherm vast: wie op Zetten
  // naar beneden scrolde om te starten, kwam in de timer binnen met "Annuleren" boven de rand van het scherm.
  useLayoutEffect(() => { window.scrollTo(0, startY); }, [hash]);
  const update = useUpdate();
  useSnapshot(); // herteken bij elke wijziging van het logboek
  // De herbouw (docs/ontwerp/v60.md): schermen die al nieuw zijn, tenzij je in Voorkeuren de oude koos.
  const nieuw = useDesign() === 'nieuw', isFresh = nieuw && isNieuw(route);
  useLayoutEffect(() => {
    // Eén kleur voor de hele pagina, ook achter de statusbalk; index.html zet dit attribuut al vóór het eerste beeld.
    if (isFresh) document.documentElement.setAttribute('data-ontwerp', 'nieuw'); else document.documentElement.removeAttribute('data-ontwerp');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isFresh ? '#0f0e0d' : '#1e3128');
  }, [isFresh]);
  if (isFresh) return <NieuwScherm route={route} persistent={persistent} onUpdate={update ? () => update.waiting?.postMessage('activate') : null} />;
  const screen = route.tab === 'zakken' ? <Zakken route={route} />
    : route.tab === 'logboek' ? <Logboek route={route} />
    : route.tab === 'meer' ? <Meer route={route} />
    : <Zetten route={route} />;
  return (
    <div class="app">
      {!route.focused && (
        <nav class="tabbar" aria-label="Hoofdmenu">
          <span class="brandmark" aria-hidden="true">Brew<br />Console</span>
          {(nieuw ? NEW_TABS : OLD_TABS).map(([t, label]) => {
            const Icon = TAB_ICON[t];
            return (<a key={t} href={href(t)} aria-current={route.tab === t ? 'page' : undefined}><Icon />{label}</a>);
          })}
        </nav>
      )}
      <main class={route.focused ? 'main focused' : 'main'} id="main">
        {!persistent && <p class="banner warn" role="status">Opslag in dit venster is tijdelijk: je gegevens verdwijnen als je de pagina sluit. Open de app buiten een privévenster.</p>}
        {update && !route.focused && (
          <p class="banner" role="status">Er is een nieuwe versie. <button class="btn" type="button" onClick={() => update.waiting?.postMessage('activate')}>Vernieuwen</button></p>
        )}
        {screen}
      </main>
    </div>
  );
}
