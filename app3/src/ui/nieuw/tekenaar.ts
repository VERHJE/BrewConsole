// Tekent het zetgerei op een canvas: de beelden uit app3/beeld/ op elkaar, met het water in het filter en de koffie in de kan op
// de hoogte van dit moment. Er wordt niets vervormd: binnen de vorm van de vloeistof wordt het lege beeld vervangen door het volle.
// Gemaakt en gekozen in de klikbare schets (docs/ontwerp/bron/schets.js), hier leesbaar opgeschreven.

import type { Method } from '../../../../engine3/src/index.ts';
import type { Picture } from '../../core/gietlijn.ts';
import { KAN_M, LAGEN, MATEN, beeld, niveau, type Ellipse, type Laag, type Maten } from './maten.ts';

type Images = Partial<Record<Laag, HTMLImageElement>>;
const loaded = new Map<Method, Images>();
/** Haalt de beelden van één zetmethode op (één keer); `ready` zodra ze er allemaal zijn. */
export function loadLayers(method: Method, ready: () => void): Images {
  let set = loaded.get(method);
  if (!set) {
    set = {};
    for (const l of LAGEN[method]) { const img = new Image(); img.decoding = 'async'; img.src = beeld(method, l); set[l] = img; }
    loaded.set(method, set);
  }
  for (const img of Object.values(set)) if (!img.complete) img.addEventListener('load', ready, { once: true });
  return set;
}
const isLoaded = (set: Images): boolean => Object.values(set).every(i => i.complete && i.naturalWidth > 0);

const newCanvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pen = (c: HTMLCanvasElement): CanvasRenderingContext2D => c.getContext('2d')!;

type Scaled = Partial<Record<Laag, HTMLCanvasElement>>;
interface Sized { readonly key: string; readonly layers: Scaled; readonly mask: HTMLCanvasElement; readonly part: HTMLCanvasElement }

/** De tafel onder de kan is in de beelden een groot vlak; hier blijft alleen een zachte schaduw vlak onder de kan over. */
function tableMask(m: Maten, W: number, H: number, method: Method, px: (e: Ellipse) => Ellipse, mid: number): HTMLCanvasElement {
  const c = newCanvas(W, H), k = pen(c), cm = m.cm * W, [bottomY, bottomRx, bottomRy] = px(m.kan[0]!);
  const top = bottomY - 4 * cm;
  const fade = (from: number, to: number): CanvasGradient => { const l = k.createLinearGradient(0, from, 0, to); l.addColorStop(0, '#000'); l.addColorStop(1, 'rgb(0 0 0 / 0)'); return l; };
  k.fillStyle = fade(top, top + 1.5 * cm);
  k.fillRect(0, 0, W, top + 1.5 * cm);
  k.fillStyle = '#000';
  if (method === 'chemex') {
    // De bolle buik volgen, anders zie je er een donkere rechthoek naast.
    const side = m.kan.map(([y, rx]) => [y * H, rx * W + 0.34 * cm] as const), last = side.at(-1)!;
    k.beginPath();
    k.moveTo(mid - last[1], top - 2);
    for (const [y, x] of [...side].reverse()) k.lineTo(mid - x, y);
    for (const [y, x] of side) k.lineTo(mid + x, y);
    k.lineTo(mid + last[1], top - 2);
    k.fill();
  } else {
    const half = Math.max(...m.kan.map(e => e[1])) * W * 1.06;
    k.fillRect(mid - half, top - 2, half * 2, bottomY - top + 2);
    // Het oor van de kan.
    k.fillStyle = fade(bottomY - 2.3 * cm, bottomY - 1.5 * cm);
    k.fillRect(mid + 7.5 * cm, top - 2, 2 * cm, bottomY - 1.5 * cm - top + 2);
  }
  const r = bottomRx * 1.62;
  k.translate(mid, bottomY + bottomRy * 0.22);
  k.scale(1, (bottomRy * 1.75) / r);
  const shade = k.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, a] of [[0, 1], [0.63, 1], [0.74, 0.55], [1, 0]] as const) shade.addColorStop(at, `rgb(0 0 0 / ${a})`);
  k.fillStyle = shade;
  k.beginPath(); k.arc(0, 0, r, 0, 7); k.fill();
  return c;
}

/** Tekent `picture` op `canvas` (maat uit de css). Geeft false als de beelden er nog niet zijn. */
export class Tekenaar {
  private sized: Sized | null = null;
  private last = '';
  private readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; }

  draw(method: Method, images: Images, p: Picture): boolean {
    const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2.5);
    const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
    if (!W || !H || !isLoaded(images)) return false;
    const now = [method, W, H, p.filter.toFixed(3), p.jug.toFixed(4), p.wet.toFixed(2), p.dripping, Math.min(12, p.freeG).toFixed(1)].join();
    if (now === this.last) return true;
    this.last = now;

    const m = MATEN[method], mid = m.mx * W;
    const px = ([y, rx, ry]: Ellipse): Ellipse => [y * H, rx * W, ry * H];
    const { layers, mask, part } = this.fit(method, images, W, H, px, mid);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = pen(c), K = pen(mask), U = pen(part);

    /**
     * Vervangt binnen `shapes` (hun overlap) het beeld door `img`, zonder naad: eerst het masker, dan precies zoveel eraf als erbij
     * komt. `box` begrenst het rekenwerk; `place` schaalt en verplaatst het beeld (voor een oppervlak op een andere hoogte).
     */
    const swap = (shapes: ReadonlyArray<{ path: Path2D; rule?: CanvasFillRule }>, alpha: number, img: CanvasImageSource, box: readonly [number, number, number, number], place?: readonly [number, number, number, number]): void => {
      const a = Math.max(0, Math.floor(box[0]) - 2), b = Math.max(0, Math.floor(box[1]) - 2);
      const w = Math.min(W, Math.ceil(box[2]) + 2) - a, h = Math.min(H, Math.ceil(box[3]) + 2) - b;
      if (w < 1 || h < 1) return;
      for (const q of [K, U]) { q.save(); q.beginPath(); q.rect(a, b, w, h); q.clip(); q.globalCompositeOperation = 'source-over'; q.clearRect(a, b, w, h); }
      K.fillStyle = '#000';
      K.globalAlpha = alpha; K.fill(shapes[0]!.path, shapes[0]!.rule ?? 'nonzero'); K.globalAlpha = 1;
      K.globalCompositeOperation = 'destination-in';
      for (const s of shapes.slice(1)) K.fill(s.path, s.rule ?? 'nonzero');
      if (place) U.drawImage(img, ...place); else U.drawImage(img, 0, 0);
      U.globalCompositeOperation = 'destination-in';
      U.drawImage(mask, a, b, w, h, a, b, w, h);
      K.restore(); U.restore();
      x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, a, b, w, h, a, b, w, h);
      x.globalCompositeOperation = 'lighter'; x.drawImage(part, a, b, w, h, a, b, w, h);
      x.globalCompositeOperation = 'source-over';
    };
    const ellipse = (y: number, rx: number, ry: number): Path2D => { const o = new Path2D(); o.ellipse(mid, y, rx, ry, 0, 0, 7); return o; };

    // Het lege gerei; het papier is droog en wit tot de eerste giet het nat maakt.
    x.clearRect(0, 0, W, H);
    if (p.wet < 1) {
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = p.wet; x.drawImage(layers.e!, 0, 0);
      x.globalAlpha = 1 - p.wet; x.drawImage(layers.d!, 0, 0);
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    } else x.drawImage(layers.e!, 0, 0);

    // Water in het filter: donker achter het papier en het glas, en van boven het oppervlak met schuim.
    if (p.freeG > 0.5) {
      const alpha = Math.min(1, p.freeG / 12), tip = m.voet * H;
      const above = new Path2D(); // alles boven de voorste rand van het papier: daar kijk je naar binnen
      above.moveTo(0, 0); above.lineTo(0, m.rand[0]![1] * H);
      for (const [a, b] of m.rand) above.lineTo(a * W, b * H - 0.6 * dpr);
      above.lineTo(W, m.rand.at(-1)![1] * H); above.lineTo(W, 0); above.closePath();
      const below = new Path2D(above); below.rect(0, 0, W, H); // met 'evenodd' precies de rest

      const [by, bx, bh] = px(niveau(m.buit, p.filter)), r = 1.13, y = by - bh * (r - 1);
      const cone = new Path2D();
      cone.moveTo(mid - bx * r, y); cone.ellipse(mid, y, bx * r, bh * r, 0, Math.PI, 0, true);
      cone.lineTo(mid + bx * 0.9, tip); cone.lineTo(mid - bx * 0.9, tip); cone.closePath();
      swap([{ path: cone }, { path: below, rule: 'evenodd' }], alpha, layers.f!, [mid - bx * r, y - bh * r, mid + bx * r, Math.max(y + bh * r, tip)]);

      const [fy, fx, fh] = px(niveau(m.fil, p.filter)), [fullY, fullX] = px(m.fil.at(-1)!), z = fx / fullX;
      swap([{ path: ellipse(fy, fx, fh) }, { path: above }], alpha, images.f!, [mid - fx, fy - fh, mid + fx, fy + fh], [mid - z * mid, fy - z * fullY, z * W, z * H]);
    }

    // Koffie in de kan.
    if (p.jug > 0.008) {
      const [y, rx, ry] = px(niveau(m.kan, p.jug)), [bandY, bandX, bandH] = px(m.band), [my, mx] = px(niveau(m.kan, KAN_M)), z = rx / mx;
      const underBand = new Path2D();
      underBand.moveTo(0, bandY); underBand.lineTo(mid - bandX, bandY); underBand.ellipse(mid, bandY, bandX, bandH, 0, Math.PI, 0, true);
      underBand.lineTo(W, bandY); underBand.lineTo(W, H); underBand.lineTo(0, H); underBand.closePath();

      const R = 1.05, wide = Math.max(...m.kan.map(e => e[1])) * W * R, [bottomY, bottomX, bottomH] = px(m.kan[0]!);
      const side = Array.from({ length: 9 }, (_, i) => px(niveau(m.kan, p.jug * (1 - i / 8))));
      const [sink, flat] = method === 'chemex' ? [0.17, 1.06] : [0.3, 1.2];
      const body = new Path2D();
      body.moveTo(mid - rx * R, y - ry * (R - 1)); body.ellipse(mid, y - ry * (R - 1), rx * R, ry * R, 0, Math.PI, 0, true);
      for (const [sy, sx] of side) body.lineTo(mid + sx * R, sy);
      body.lineTo(mid + bottomX * R, bottomY + bottomH * 0.4);
      body.ellipse(mid, bottomY + bottomH * sink, bottomX * R, bottomH * flat, 0, 0, Math.PI);
      for (const [sy, sx] of [...side].reverse()) body.lineTo(mid - sx * R, sy);
      body.closePath();
      swap([{ path: body }, { path: underBand }], 1, layers.f!, [mid - wide, y - ry * (2 * R - 1), mid + wide, bottomY + bottomH * 1.6]);

      const ex = rx * 1.01, ey = ry * 1.01;
      swap([{ path: ellipse(y, ex, ey) }, { path: underBand }], 1, images.m!, [mid - ex, y - ey, mid + ex, y + ey], [mid - z * mid, y - z * my, z * W, z * H]);

      // Het straaltje uit het filter.
      const from = bandY + bandH * 0.98, to = y + ry * 0.1, w = Math.max(1.5 * dpr, W * 0.007);
      if (p.dripping && to > from + 2) {
        const l = x.createLinearGradient(mid - w, 0, mid + w, 0);
        l.addColorStop(0, 'rgb(60 22 6 / .55)'); l.addColorStop(0.35, 'rgb(150 80 30)'); l.addColorStop(0.5, 'rgb(214 146 84)'); l.addColorStop(1, 'rgb(52 20 6 / .7)');
        x.fillStyle = l; x.fillRect(mid - w / 2, from, w, to - from);
      }
    }
    // De veters van de Chemex hangen voor het glas en blijven dus op hun plek.
    if (layers.v) x.drawImage(layers.v, 0, 0);
    return true;
  }

  /** De lagen op de juiste maat, één keer per maat: schalen is het duurste werk. */
  private fit(method: Method, images: Images, W: number, H: number, px: (e: Ellipse) => Ellipse, mid: number): Sized {
    const key = [method, W, H].join();
    if (this.sized?.key === key) return this.sized;
    const table = tableMask(MATEN[method], W, H, method, px, mid);
    const layers: Scaled = {};
    for (const l of ['e', 'f', 'd', 'v'] as const) {
      const img = images[l];
      if (!img) continue;
      const c = newCanvas(W, H), k = pen(c);
      k.drawImage(img, 0, 0, W, H);
      if (l !== 'v') { k.globalCompositeOperation = 'destination-in'; k.drawImage(table, 0, 0); }
      layers[l] = c;
    }
    return (this.sized = { key, layers, mask: newCanvas(W, H), part: newCanvas(W, H) });
  }
}
