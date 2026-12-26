import type { JSX } from 'preact';
import { href, type Route, type Tab } from '../../core/router.ts';
import { Timer } from './Timer.tsx';
import { Vandaag } from './Vandaag.tsx';
import { TekenLogboek, TekenMeer, TekenVandaag, TekenZakken } from './tekens.tsx';

/** Welke schermen er al in het nieuwe ontwerp zijn (stap 1: Vandaag en de timer). De rest opent nog in de oude stijl. */
export const isNieuw = (route: Route): boolean => route.tab === 'zetten' && route.parts[0] !== 'proeven';

const MENU: ReadonlyArray<readonly [Tab, string, () => JSX.Element]> = [
  ['zetten', 'Vandaag', TekenVandaag], ['zakken', 'Zakken', TekenZakken], ['logboek', 'Logboek', TekenLogboek], ['meer', 'Meer', TekenMeer]];

/** Het raam om de nieuwe schermen: meldingen, het scherm zelf en het zwevende menu (niet tijdens het zetten). */
export function NieuwScherm({ route, persistent, onUpdate }: { route: Route; persistent: boolean; onUpdate: (() => void) | null }): JSX.Element {
  const timer = route.parts[0] === 'timer' && route.parts[1] ? route.parts[1] : null;
  return (
    <div class={timer ? 'nw' : 'nw met-menu'}>
      <main id="main">
        {!persistent && <p class="n-balk" role="status">Opslag in dit venster is tijdelijk: je gegevens verdwijnen als je de pagina sluit. Open de app buiten een privévenster.</p>}
        {onUpdate && !timer && <p class="n-balk" role="status">Er is een nieuwe versie. <button class="n-link" type="button" onClick={onUpdate}>Vernieuwen</button></p>}
        {timer ? <Timer brewId={timer} /> : <Vandaag />}
      </main>
      {!timer && (
        <nav class="n-menu n-glas" aria-label="Hoofdmenu">
          {MENU.map(([tab, label, Icon]) => <a key={tab} href={href(tab)} aria-current={tab === 'zetten' ? 'page' : undefined}><Icon />{label}</a>)}
        </nav>)}
    </div>
  );
}
