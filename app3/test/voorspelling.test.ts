import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, factsOf } from '../../engine3/src/index.ts';
import { endCalibration, endCheck, endCheckText, endVsBand, grindChart } from '../src/core/voorspelling.ts';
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

test('molengrafiek: de punten van de meest gebruikte techniek, een lijn die daalt met grover malen, en een band eromheen', async () => {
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
