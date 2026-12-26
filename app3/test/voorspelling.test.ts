import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, factsOf } from '../../engine3/src/index.ts';
import { endCalibration, endCheck, endCheckText, endVsBand, grindChart, grindChartOptions } from '../src/core/voorspelling.ts';
import { seedLog } from './seed.ts';

// Verbeterronde 28 nov 2026: R10 (klopte de voorspelling?), D4 (molengrafiek) en D5 (verwacht tegen werkelijk).

test('verwacht tegen werkelijk: binnen de band, later of eerder, met de afstand tot de rand', () => {
  const band = { lo: 198, mid: 210, hi: 221 };
  assert.deepEqual(endVsBand(band, 205), { actualSec: 205, lo: 198, hi: 221, offSec: 0 });
  assert.equal(endVsBand(band, 250).offSec, 29);
  assert.equal(endVsBand(band, 190).offSec, -8);
  assert.equal(endCheckText(endVsBand(band, 250)), 'verwacht 3:18–3:41 · 29 s later');
  assert.equal(endCheckText(endVsBand(band, 190)), 'verwacht 3:18–3:41 · 8 s eerder');
  assert.equal(endCheckText(endVsBand(band, 221)), 'verwacht 3:18–3:41 · binnen de verwachting', 'de rand hoort erbij');
});

test('raakpercentage over de laatste koppen; alleen koppen met een gemeten einde en een band', async () => {
  const { events } = await seedLog(8);
  const state = createEngine().learn(events);
  const f = factsOf(state);
  const checks = f.cupOrder.map(id => endCheck(f.cups.get(id)!));
  assert.equal(checks.filter(Boolean).length, 8, 'elk voorbeeldzetsel heeft een band en een tik');
  const cal = endCalibration(state)!;
  assert.equal(cal.n, 8);
  assert.equal(cal.inside, checks.filter(c => c && c.offSec === 0).length);
  assert.equal(endCalibration(state, 3)!.n, 3, 'alleen de laatste koppen');
  assert.equal(endCalibration(createEngine().learn([])), null);
});

test('molengrafiek: de punten van één techniek, een lijn die daalt met grover malen, en een band eromheen', async () => {
  const { events } = await seedLog(8);
  const g = grindChart(createEngine().learn(events))!;
  assert.equal(g.technique, 'kasuya_46');
  assert.equal(g.points.length, 8);
  assert.equal(g.points.filter(p => p.latest).length, 1);
  assert.ok(g.curve.length >= 3);
  for (let i = 1; i < g.curve.length; i++) assert.ok(g.curve[i]!.mid < g.curve[i - 1]!.mid, 'grover = sneller');
  for (const c of g.curve) assert.ok(c.lo < c.mid && c.mid < c.hi);
  assert.equal(grindChart(createEngine().learn(events.slice(0, 3))), null, 'te weinig metingen');
});

test('molengrafiek: de techniek van je laatste kop, met een keuze uit alle technieken met genoeg metingen (review 26 dec 2026, punt 15)', async () => {
  // Vier keer Kasuya, daarna drie keer Hoffmann: de meeste metingen heeft Kasuya, maar je zet nu Hoffmann.
  const k = 'kasuya_46' as const, h = 'hoffmann_ultimate' as const;
  const state = createEngine().learn((await seedLog(7, { techniques: [k, k, k, k, h, h, h] })).events);
  const { options, tooFew } = grindChartOptions(state);
  assert.deepEqual(options.map(o => [o.technique, o.n]), [[h, 3], [k, 4]]);
  assert.equal(tooFew, null);
  assert.equal(grindChart(state)!.technique, h);
  assert.equal(grindChart(state, options[1]!.key)!.technique, k);
  assert.equal(grindChart(state, options[1]!.key)!.points.length, 4);
  assert.equal(grindChart(state, 'v60|bestaat_niet')!.technique, h, 'onbekende keuze: terug naar de laatste');
  // Pas twee keer Hoffmann: dan de vorige techniek, en de app zegt erbij waarom.
  const few = createEngine().learn((await seedLog(6, { techniques: [k, k, k, k, h, h] })).events);
  assert.equal(grindChart(few)!.technique, k);
  assert.deepEqual([grindChartOptions(few).tooFew?.technique, grindChartOptions(few).tooFew?.n], [h, 2]);
});
