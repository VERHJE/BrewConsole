import type { JSX } from 'preact';
import { href, type Tab } from '../../core/router.ts';

/** Een adres dat nergens (meer) naartoe wijst, bijvoorbeeld na verwijderen op een ander toestel. */
export const NietGevonden = ({ what, to }: { what: string; to: Tab }): JSX.Element => (
  <div class="n-blz"><div class="n-in n-leeg"><h1 class="n-naam">{what} is er niet meer</h1><p>Misschien is hij op een ander toestel weggehaald.</p><a class="n-knop" href={href(to)}>Terug naar Koffie</a></div></div>);
