import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Method } from '../../../../engine3/src/index.ts';
import type { Picture } from '../../core/gietlijn.ts';
import { KETEL, KETEL_BEELD, MATEN, niveau } from './maten.ts';
import { Tekenaar, loadLayers } from './tekenaar.ts';

/** Vanaf deze breedte (iPad, laptop) staat het zetgerei naast de getallen; dezelfde grens als in nieuw.css. */
export const WIDE = '(min-width: 900px), (orientation: landscape) and (max-height: 560px)';

/** Hoeveel centimeter links en rechts van het midden vrij moet blijven (oor, schenktuit, buik). */
const SIDE: Readonly<Record<Method, readonly [left: number, right: number]>> = { v60: [6.1, 8.9], chemex: [7.45, 7.45] };
/** Zo ver steekt de ketel boven de tuit uit, in cm. */
const KETTLE_ABOVE_CM = 1.45 * 0.94;

type XY = readonly [number, number];
const pathOf = (pts: readonly XY[]): string => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('');

/** De waterstraal van de tuit tot op de koffie, als svg (alleen eigen getallen): hij komt en gaat, en de rimpels bewegen met css. */
function streamSvg(method: Method, p: Picture, left: number, top: number, w: number, h: number): string {
  const m = MATEN[method], cm = m.cm * w, rim = Math.max(...m.rand.map(q => q[1]));
  const end = Math.min(p.freeG > 0.5 ? niveau(m.fil, p.filter)[0] : m.fil[0]![0], rim - 0.012);
  const pts: XY[] = [];
  for (let i = 0; i < m.val.length; i++) {
    const [a, b] = m.val[i]!;
    if (b >= end) { const [c, d] = m.val[i - 1] ?? m.val[i]!, f = b === d ? 0 : (end - d) / (b - d); pts.push([c + (a - c) * f, end]); break; }
    pts.push([a, b]);
  }
  const P = pts.map(([a, b]): XY => [left + a * w, top + b * h]), n = P.length;
  if (n < 2) return '';
  const thick = (i: number): number => cm * (0.2 - 0.085 * Math.min(1, (i / n) * 1.15));
  const edge = (k: number): XY[] => P.map(([a, b], i) => {
    const [u, v] = P[Math.max(0, i - 1)]!, [y, z] = P[Math.min(n - 1, i + 1)]!, L = Math.hypot(y - u, z - v) || 1;
    return [a + ((z - v) / L) * thick(i) * k, b - ((y - u) / L) * thick(i) * k];
  });
  const [ex, ey] = P[n - 1]!, y0 = P[0]![1];
  const fade = (id: string, colour: string, a: number): string => `<linearGradient id="${id}" x1="0" x2="0" y1="${y0}" y2="${ey}" gradientUnits="userSpaceOnUse"><stop stop-color="${colour}" stop-opacity="${a * 0.75}"/><stop offset=".3" stop-color="${colour}" stop-opacity="${a}"/><stop offset="1" stop-color="${colour}" stop-opacity="${a * 0.7}"/></linearGradient>`;
  const line = (cls: string, k: number, id: string, width: number): string => `<path class="${cls}" d="${pathOf(edge(k))}" stroke="url(#${id})" stroke-width="${(cm * width).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
  const full = m.fil.at(-1)!;
  const rings = p.freeG > 0.5 && end < rim - 0.013
    ? `<ellipse class="kring" cx="${ex}" cy="${ey}" rx="${cm * 0.62}" ry="${cm * 0.62 * Math.min(0.6, full[2] / m.verh / full[1])}" fill="none" stroke="rgb(255 240 220 / .5)" stroke-width="${(cm * 0.06).toFixed(2)}"/><ellipse cx="${ex}" cy="${ey}" rx="${cm * 0.26}" ry="${cm * 0.12}" fill="rgb(255 246 232 / .55)"/>` : '';
  return `<defs>${fade('wa', '#dfe9ec', 0.24)}${fade('wb', '#fff', 0.95)}${fade('wc', '#fff', 0.5)}${fade('wd', '#0b1210', 0.42)}</defs>`
    + `<path d="${pathOf(edge(1))}${pathOf(edge(-1).reverse()).replace('M', 'L')}Z" fill="url(#wa)"/>${line('', 0.36, 'wd', 0.11)}${line('', -0.55, 'wb', 0.05)}${line('glim', 0.8, 'wc', 0.04)}${rings}`;
}

/**
 * Het zetgerei: V60 met kan of Chemex, met het water en de koffie op de hoogte van dit moment. Alleen voor het oog (aria-hidden);
 * alles wat je moet weten staat in de tekst (`children`), die over het beeld ligt. `kettle`: ketel en waterstraal zijn mogelijk.
 */
export function Toneel({ method, picture, kettle = false, className, children }: { method: Method; picture: Picture; kettle?: boolean; className?: string; children?: ComponentChildren }): JSX.Element {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stream = useRef<SVGSVGElement>(null), pot = useRef<HTMLImageElement>(null);
  const pen = useRef<Tekenaar | null>(null);

  const place = (): void => {
    const T = root.current, c = canvas.current;
    if (!T || !c) return;
    const W = T.clientWidth, H = T.clientHeight, m = MATEN[method], wide = matchMedia(WIDE).matches;
    if (!W || !H) return;
    const [li, re] = SIDE[method], highCm = 1 / m.cm / m.verh; // het hele beeld, in cm hoog
    const sides = (m.rand[0]![1] + m.rand.at(-1)![1]) / 2, front = Math.max(...m.rand.map(p => p[1]));
    const top = m.top ? m.top - 0.006 : 2 * sides - front - 0.012, foot = m.kan[0]![0] + m.kan[0]![2] + 0.02;
    const potTop = m.tuit[1] - KETTLE_ABOVE_CM / highCm, floor = H - (wide ? 14 : 4);
    // px = beeldpunten per cm, zo groot als kan zonder de tekst te raken; cx = het midden.
    let px: number, cx: number;
    if (!kettle) {
      px = Math.min((H - (wide ? 20 : 4)) / ((foot - top) * highCm), (W * (wide ? 0.5 : 0.585)) / (li + re));
      cx = wide ? W * 0.66 : W - re * px - 6;
    } else if (wide) {
      px = Math.min((H - 26) / ((foot - Math.min(top, potTop)) * highCm), (W * 0.4) / (li + re));
      cx = W * 0.6;
    } else {
      const box = T.getBoundingClientRect(), under = (sel: string): number => { const e = T.querySelector(sel); return e ? e.getBoundingClientRect().bottom - box.top : 0; };
      px = Math.min((floor - under('[data-vrij="beeld"]') - 6) / ((foot - top) * highCm), (floor - under('[data-vrij="ketel"]') - 2) / ((foot - potTop) * highCm), (W - 14) / (li + re));
      cx = (W + (li - re) * px) / 2;
    }
    px = Math.max(px, 4);
    const w = px / m.cm, h = w / m.verh, left = cx - m.mx * w, y = floor - foot * h;
    Object.assign(c.style, { left: `${left.toFixed(1)}px`, top: `${y.toFixed(1)}px`, width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px` });
    T.style.setProperty('--gx', `${cx.toFixed(1)}px`); T.style.setProperty('--gy', `${(y + ((top + foot) / 2 + 0.06) * h).toFixed(1)}px`); T.style.setProperty('--gr', `${(px * 10).toFixed(1)}px`);
    pen.current ??= new Tekenaar(c);
    T.classList.toggle('klaar', pen.current.draw(method, loadLayers(method, () => latest.current()), picture));
    if (!kettle || !pot.current || !stream.current) return;
    const kw = KETEL.br * px, kh = kw * KETEL.hw;
    Object.assign(pot.current.style, { left: `${(left + m.tuit[0] * w - KETEL.tx * kw).toFixed(1)}px`, top: `${(y + m.tuit[1] * h - KETEL.ty * kh).toFixed(1)}px`, width: `${kw.toFixed(1)}px`, height: `${kh.toFixed(1)}px` });
    const svg = streamSvg(method, picture, left, y, w, h);
    if (stream.current.dataset['nu'] !== svg) { stream.current.dataset['nu'] = svg; stream.current.innerHTML = svg; }
  };

  // Meteen, en nog eens vlak voor het tekenen: het scherm kan in één beeldje twee keer van maat wisselen, en dat ziet de ResizeObserver niet.
  useLayoutEffect(() => { place(); const id = requestAnimationFrame(() => latest.current()); return () => cancelAnimationFrame(id); });
  const latest = useRef(place);
  latest.current = place;
  useEffect(() => {
    const again = (): void => latest.current();
    const ro = new ResizeObserver(again);
    ro.observe(root.current!);
    void document.fonts?.ready.then(again); // de tekst erboven is dan pas op maat
    return () => ro.disconnect();
  }, []);

  return (
    <div class={className ? `n-toneel ${className}` : 'n-toneel'} ref={root}>
      <canvas ref={canvas} aria-hidden="true" />
      {kettle && <svg class="n-water" ref={stream} aria-hidden="true" />}
      {kettle && <img class="n-ketel" ref={pot} src={KETEL_BEELD} alt="" />}
      {children}
    </div>
  );
}
