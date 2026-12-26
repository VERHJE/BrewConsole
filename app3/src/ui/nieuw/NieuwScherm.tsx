import type { JSX } from 'preact';
import { href, type Route, type Tab } from '../../core/router.ts';
import { Proeven } from './Proeven.tsx';
import { Timer } from './Timer.tsx';
import { Vandaag } from './Vandaag.tsx';
import { TekenLogboek, TekenMeer, TekenVandaag, TekenZakken } from './tekens.tsx';

/** Welke schermen er al in het nieuwe ontwerp zijn (stap 1 en 2: Vandaag, de timer en Proeven). De rest opent nog in de oude stijl. */
export const isNieuw = (route: Route): boolean => route.tab === 'zetten';

const MENU: ReadonlyArray<readonly [Tab, string, () => JSX.Element]> = [
  ['zetten', 'Vandaag', TekenVandaag], ['zakken', 'Zakken', TekenZakken], ['logboek', 'Logboek', TekenLogboek], ['meer', 'Meer', TekenMeer]];

/** Het raam om de nieuwe schermen: meldingen, het scherm zelf en het zwevende menu (niet tijdens het zetten en proeven). */
export function NieuwScherm({ route, persistent, onUpdate }: { route: Route; persistent: boolean; onUpdate: (() => void) | null }): JSX.Element {
  const [name, id] = route.parts, alone = id !== undefined && (name === 'timer' || name === 'proeven');
  return (
    <div class={alone ? 'nw' : 'nw met-menu'}>
      <main id="main">
        {!persistent && <p class="n-balk" role="status">Opslag in dit venster is tijdelijk: je gegevens verdwijnen als je de pagina sluit. Open de app buiten een privévenster.</p>}
        {onUpdate && !alone && <p class="n-balk" role="status">Er is een nieuwe versie. <button class="n-link" type="button" onClick={onUpdate}>Vernieuwen</button></p>}
        {!alone ? <Vandaag /> : name === 'timer' ? <Timer brewId={id} /> : <Proeven key={id} brewId={id} />}
      </main>
      {!alone && (
        <nav class="n-menu n-glas" aria-label="Hoofdmenu">
          {MENU.map(([tab, label, Icon]) => <a key={tab} href={href(tab)} aria-current={tab === 'zetten' ? 'page' : undefined}><Icon />{label}</a>)}
        </nav>)}
    </div>
  );
}
