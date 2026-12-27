import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tasteLine } from '../src/core/insights.ts';

const tasting = (over: Record<string, unknown>) => ({
  brewId: 'b', minutesAfter: null, late: false, strength: null, acidity: null, finish: [], liking: null, goalHit: null, vsLast: null, missed: null,
  cata: [], noteHits: [], legacyScores: null, note: '', ...over
}) as never;

test('logboekrij: een eigen notitie gaat voor, anders herkende notities met oordeel; niets is null', () => {
  assert.equal(tasteLine(null), null);
  assert.equal(tasteLine(tasting({})), null);
  assert.equal(tasteLine(tasting({ note: '  Fris,   fruitig en zoet  ' })), 'Fris, fruitig en zoet');
  const long = 'a'.repeat(80);
  assert.equal(tasteLine(tasting({ note: long }))!.length, 58);
  assert.match(tasteLine(tasting({ note: long }))!, /…$/);
  assert.equal(tasteLine(tasting({ strength: -1, acidity: 'lively', finish: ['sweet_clean', 'bitter'] })), 'Iets slap · levendig · zoet en schoon');
  assert.equal(
    tasteLine(tasting({ strength: 0, noteHits: [{ note: 'perzik', hit: 'yes' }, { note: 'jasmijn', hit: 'bit' }, { note: 'thee', hit: 'yes' }] })),
    'Herkend: perzik, thee · precies goed'
  );
});
