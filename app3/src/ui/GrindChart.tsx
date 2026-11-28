import type { JSX } from 'preact';
import { clock, techniqueName } from '../core/brew.ts';
import type { GrindChart as Data } from '../core/voorspelling.ts';

// Verbeterronde 28 nov 2026, D4: de molen als grafiek. Elke kop is een punt (klik tegen doorloop na de laatste giet); de lijn
// is wat de engine verwacht, de band waar ongeveer 8 van de 10 koppen van een willekeurige zak vallen.

const W = 320, H = 170, L = 38, R = 14, T = 10, B = 24;

function niceTicks(lo: number, hi: number): number[] {
  for (const step of [15, 30, 60, 120]) {
    const first = Math.ceil(lo / step) * step;
    const out: number[] = [];
    for (let v = first; v <= hi; v += step) out.push(v);
    if (out.length <= 4) return out;
  }
  return [lo, hi];
}

export function GrindChart({ data }: { data: Data }): JSX.Element {
  const ys = [...data.points.map(p => p.tailSec), ...data.curve.flatMap(c => [c.lo, c.hi])];
  const ylo = Math.max(0, Math.min(...ys) * 0.9), yhi = Math.max(...ys) * 1.05;
  const cmin = data.curve[0]!.click, cmax = data.curve[data.curve.length - 1]!.click;
  const x = (k: number): number => L + ((k - cmin) / Math.max(1, cmax - cmin)) * (W - L - R);
  const y = (v: number): number => T + (1 - (v - ylo) / (yhi - ylo)) * (H - T - B);
  const line = data.curve.map((c, i) => `${i ? 'L' : 'M'}${x(c.click).toFixed(1)},${y(c.mid).toFixed(1)}`).join(' ');
  const band = [...data.curve.map(c => `${x(c.click).toFixed(1)},${y(c.hi).toFixed(1)}`), ...[...data.curve].reverse().map(c => `${x(c.click).toFixed(1)},${y(c.lo).toFixed(1)}`)].join(' ');
  const name = techniqueName(data.technique);
  const pct = Math.abs(data.pctPerClick).toString().replace('.', ',');
  const summary = `${name}: ${data.points.length} koppen. Elke klik grover loopt ongeveer ${pct} % ${data.pctPerClick < 0 ? 'sneller' : 'langzamer'} door.`;
  const xticks = data.curve.length <= 7 ? data.curve.map(c => c.click) : [cmin, Math.round((cmin + cmax) / 2), cmax];
  return (
    <div class="chart grindchart">
      <h3>Klik en doorlooptijd</h3>
      <p class="sub">{name} · {data.method === 'chemex' ? 'Chemex' : 'V60'} · doorlopen na de laatste giet</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        {niceTicks(ylo, yhi).map(t => (
          <g key={t}><line class="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text class="ax" x={L - 6} y={y(t) + 4} text-anchor="end">{clock(t)}</text></g>
        ))}
        <polygon class="band" points={band} />
        <path class="line" d={line} />
        {data.points.map((p, i) => <circle key={i} class={p.latest ? 'dot latest' : 'dot'} cx={x(p.click)} cy={y(p.tailSec)} r={p.latest ? 5 : 4} />)}
        {xticks.map(k => <text key={k} class="ax" x={x(k)} y={H - 6} text-anchor="middle">{k}</text>)}
      </svg>
      <p class="chart-note">Punten: jouw koppen (de laatste met een ring). Lijn: wat de engine verwacht bij {data.waterG} g water; in de band valt ongeveer 8 van de 10 koppen. Klikken staan onderaan.</p>
      <details>
        <summary>Tabel</summary>
        <table class="plain"><thead><tr><th class="n">Klik</th><th class="n">Doorlopen</th><th class="n">Verwacht</th></tr></thead>
          <tbody>{data.points.map((p, i) => {
            const c = data.curve.find(c => c.click === p.click);
            return <tr key={i}><td class="n">{p.click}</td><td class="n">{clock(p.tailSec)}</td><td class="n">{c ? `${clock(c.lo)}–${clock(c.hi)}` : '–'}</td></tr>;
          })}</tbody></table>
      </details>
    </div>
  );
}
