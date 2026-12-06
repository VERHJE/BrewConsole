// Review 6 dec 2026, stap 5: wat het filter doet (als je het bijhoudt), en de leeftijd van de koffie bij een kop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, factsOf } from '../../engine3/src/index.ts';
import { endByFilter, endCalibration, filterTracking } from '../src/core/voorspelling.ts';
import { seedLog } from './seed.ts';

const stateOf = (events: Parameters<ReturnType<typeof createEngine>['learn']>[0]) => createEngine().learn(events);

test('endByFilter: per filter hoe vaak binnen de band; pas vanaf twee filters met elk drie koppen', async () => {
  const two = stateOf((await seedLog(8, { filters: ['hario', 'cafec_th3'] })).events);
  const rows = endByFilter(two)!;
  assert.deepEqual(rows.map(r => r.filter).sort(), ['cafec_th3', 'hario']);
  const all = endCalibration(two)!;
  assert.equal(rows.reduce((a, r) => a + r.n, 0), all.n, 'samen evenveel koppen als in de totale telling');
  assert.equal(rows.reduce((a, r) => a + r.inside, 0), all.inside);
  assert.deepEqual(filterTracking(two), { v60: 8, withFilter: 8 });
  // Eén filter: niets te vergelijken. Geen filter: ook niet, wel te tellen voor de hint.
  assert.equal(endByFilter(stateOf((await seedLog(8, { filters: ['hario'] })).events)), null);
  const none = stateOf((await seedLog(8)).events);
  assert.equal(endByFilter(none), null);
  assert.deepEqual(filterTracking(none), { v60: 8, withFilter: 0 });
  // Te weinig koppen per filter (minder dan 3 met een gemeten einde).
  assert.equal(endByFilter(stateOf((await seedLog(4, { filters: ['hario', 'cafec_th3'] })).events)), null);
});

test('seedLog: de branddatum komt in de zak, zodat de leeftijd bij een kop te berekenen is', async () => {
  const f = factsOf(stateOf((await seedLog(2, { roastDate: '2026-09-20' })).events));
  assert.equal([...f.beans.values()][0]!.fields.roastDate, '2026-09-20');
});
