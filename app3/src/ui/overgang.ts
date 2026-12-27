// Van scherm wisselen met een zachte overgang (View Transitions, waar de browser die kent; niet bij "verminder beweging").
//
// Tijdens zo'n overgang ligt er een plaat over alles wat meebeweegt, en een tik daarop bereikt het scherm niet. In het nieuwe ontwerp ging
// het hele scherm mee en was dat gemeten een halve seconde (26 dec 2026): lang genoeg om een ster of "Terug" te missen. Daarom beweegt daar
// nu alleen mee wat echt van plaats verandert (het onderste vlak tussen Vandaag en de timer, de foto tussen het schap en de zak); de rest
// van het nieuwe scherm staat er meteen en is meteen te tikken. Tikken op wat nog beweegt, wordt alsnog doorgegeven.

import { parseRoute } from '../core/router.ts';

interface Transition { ready?: Promise<unknown>; finished?: Promise<unknown>; updateCallbackDone?: Promise<unknown>; skipTransition?: () => void }
type Doc = Document & { startViewTransition?: (cb: () => Promise<void>) => Transition };

export interface Shared { readonly name: 'land' | 'foto'; readonly find: string }

/** Wat er meebeweegt tussen twee schermen van het nieuwe ontwerp, of null als er niets van plaats verandert. */
export function sharedPart(from: string, to: string): Shared | null {
  const a = parseRoute(from).parts, b = parseRoute(to).parts;
  const today = (p: readonly string[]): boolean => p[0] === 'zetten';
  const timer = (p: readonly string[]): boolean => p[0] === 'timer' && p.length === 2;
  const bag = (p: readonly string[]): boolean => p[0] === 'zakken' && p.length === 2 && p[1] !== 'nieuw';
  const shelf = (p: readonly string[]): boolean => (p[0] === 'zakken' && p.length === 1) || today(p);
  if ((today(a) && timer(b)) || (timer(a) && today(b))) return { name: 'land', find: '.n-land' };
  const id = bag(a) && shelf(b) ? a[1]! : shelf(a) && bag(b) ? b[1]! : null;
  return id === null ? null : { name: 'foto', find: `[data-foto="${CSS.escape(id)}"]` };
}

/** Een deel krijgt zijn naam pas nu: alles met een naam is tijdens de overgang niet te tikken. Buiten beeld doet niet mee. */
function mark(part: Shared, on: Set<HTMLElement>): boolean {
  const el = document.querySelector<HTMLElement>(part.find), r = el?.getBoundingClientRect();
  if (!el || !r || r.bottom <= 0 || r.top >= innerHeight) return false;
  el.style.setProperty('view-transition-name', part.name);
  on.add(el);
  return true;
}

/** Een tik op de plaat: laat de overgang los en geef de tik aan wat eronder ligt. Het blijft een echte tik, dus geluid mag aan. */
function passTaps(vt: Transition): () => void {
  const skip = (): void => vt.skipTransition?.();
  const pass = (e: MouseEvent): void => {
    if (e.target !== document.documentElement) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el !== document.documentElement) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
  };
  addEventListener('pointerdown', skip, true);
  addEventListener('click', pass, true);
  return () => {
    removeEventListener('pointerdown', skip, true);
    // De klik komt pas na het loslaten van de vinger, als de overgang al klaar is.
    setTimeout(() => removeEventListener('click', pass, true), 700);
  };
}

/** `draw` tekent het nieuwe scherm. `kind`: beide schermen oud (alles vloeit over), beide nieuw (alleen het gedeelde deel) of gemengd. */
export function changeScreen(from: string, to: string, kind: 'oud' | 'nieuw' | 'gemengd', draw: () => void): void {
  const doc = document as Doc;
  const part = kind === 'nieuw' ? sharedPart(from, to) : null;
  const named = new Set<HTMLElement>();
  const move = typeof doc.startViewTransition === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches && (kind === 'oud' || (part && mark(part, named)));
  if (!move) { draw(); return; }
  const vt = doc.startViewTransition!(() => new Promise<void>(resolve => {
    draw();
    setTimeout(() => {
      for (const el of named) el.style.removeProperty('view-transition-name');
      if (part) mark(part, named);
      resolve();
    }, 0);
  }));
  const stop = passTaps(vt);
  const done = (): void => { stop(); for (const el of named) el.style.removeProperty('view-transition-name'); };
  // Een overgang die de browser overslaat (snel opnieuw navigeren, tabblad op de achtergrond) wijst deze beloftes af;
  // het scherm zelf wisselt dan gewoon. Opvangen, anders is het een onafgehandelde fout.
  const quiet = (): void => {};
  vt?.ready?.catch(quiet); vt?.updateCallbackDone?.catch(quiet);
  if (vt?.finished) vt.finished.then(done, done); else done();
}
