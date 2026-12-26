import type { ComponentChildren, JSX } from 'preact';

/** Lijntekens van het nieuwe ontwerp; altijd naast een woord, nooit in plaats daarvan. */
const Teken = ({ children }: { children: ComponentChildren }): JSX.Element => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{children}</svg>);

export const TekenVandaag = (): JSX.Element => <Teken><path d="M5 9h11v5a5.5 5.5 0 0 1-11 0zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2.5M12 3v2.5" /></Teken>;
export const TekenZakken = (): JSX.Element => <Teken><path d="M6 4h12l1 16H5zM6 8h12M9 13h6" /></Teken>;
export const TekenLogboek = (): JSX.Element => <Teken><path d="M4 19h16M5 15l4-5 4 3 6-8" /></Teken>;
export const TekenMeer = (): JSX.Element => <Teken><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></Teken>;
export const TekenPauze = (): JSX.Element => <Teken><path d="M8 5v14M16 5v14" /></Teken>;
export const TekenVerder = (): JSX.Element => <Teken><path d="M7 5l12 7-12 7z" /></Teken>;
export const TekenStop = (): JSX.Element => <Teken><path d="M6 6h12v12H6z" /></Teken>;
export const TekenStem = (): JSX.Element => <Teken><path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4.5 4.5 0 0 1 0 6" /></Teken>;
export const TekenStil = (): JSX.Element => <Teken><path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4" /></Teken>;
