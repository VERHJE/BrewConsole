import type { JSX } from 'preact';
import { ENGINE3_CONTRACT_VERSION, ENGINE3_VERSION } from '../../../../engine3/src/index.ts';
import { href } from '../../core/router.ts';
import { Gegevens } from '../screens/Gegevens.tsx';
import { Voorkeuren, Water } from '../screens/Instellingen.tsx';
import { Sync } from '../screens/Sync.tsx';
import { useAppVersion } from '../use-app-version.ts';

const PAGES: Readonly<Record<string, () => JSX.Element>> = { water: Water, voorkeuren: Voorkeuren, gegevens: Gegevens, sync: Sync, over: Over };
export const isInstelling = (name: string | undefined): boolean => name !== undefined && Object.hasOwn(PAGES, name);

/** Eén instelling. De formulieren zijn die van de oude app in de nieuwe stijl, zodat er niets dubbel gerekend of bewaard wordt. */
export function Instelling({ name }: { name: string }): JSX.Element {
  const Page = PAGES[name]!;
  return <div class="n-blz n-form n-instel"><div class="n-in"><Page /></div></div>;
}

function Over(): JSX.Element {
  const version = useAppVersion();
  return (
    <section class="settings">
      <div class="head"><a class="btn" href={href('meer')}>Terug</a><h1>Over deze app</h1></div>
      <dl class="n-feiten">
        <div class="appversion"><dt>Versie</dt><dd>{version === undefined ? '…' : version ? version.slice(0, 7) : 'onbekend'}</dd></div>
        <div><dt>Rekenkern</dt><dd>{ENGINE3_VERSION}</dd></div>
        <div><dt>Gegevensvorm</dt><dd>{ENGINE3_CONTRACT_VERSION}</dd></div>
      </dl>
      <p class="muted">Je gegevens staan op dit toestel. Er wordt niets verstuurd, tenzij je synchroniseren aanzet.</p>
    </section>
  );
}
