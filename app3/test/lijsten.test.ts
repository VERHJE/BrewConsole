import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByMonth, matches, monthLabel } from '../src/core/zoeken.ts';
import { readFavs, toggleFav } from '../src/core/favorieten.ts';
import { AGE_SOURCES, restView } from '../src/core/rust.ts';

test('matches: alle woorden, zonder hoofdletters en accenten', () => {
  assert.equal(matches('Finca La Esperanza · Colombia', 'colombia esper'), true);
  assert.equal(matches('Ethiopië Guji', 'ethiopie'), true);
  assert.equal(matches('Kenia', 'kenia natuurlijk'), false);
  assert.equal(matches('iets', '   '), true);
});

test('groupByMonth: nieuwste eerst, per kalendermaand', () => {
  // Tijden zonder Z: de tijd van het toestel (review 26 dec 2026; zie ook datum.test.ts).
  const t = (iso: string): { at: number } => ({ at: Date.parse(iso) });
  const g = groupByMonth([t('2026-11-05T10:00:00'), t('2026-11-01T10:00:00'), t('2026-10-31T23:00:00')]);
  assert.deepEqual(g.map(x => [x.label, x.rows.length]), [['november 2026', 2], ['oktober 2026', 1]]);
  assert.equal(monthLabel(Date.parse('2027-01-02T00:00:00')), 'januari 2027');
});

test('favorieten: aan/uit, eerst in de lijst, rommel in opslag wordt genegeerd', () => {
  const mem = new Map<string, string>();
  const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
  assert.equal(toggleFav(s, 'b'), true);
  assert.deepEqual([...readFavs(s)], ['b']);
  assert.equal(toggleFav(s, 'b'), false);
  mem.set('brewconsole.favs', '{kapot');
  assert.equal(readFavs(s).size, 0);
});

test('restView (review 6 dec 2026, stap 5): vers tot ongeveer drie weken na branding (SCA), daarna niet meer; geen advies zonder bron', () => {
  assert.equal(restView(null), null);
  assert.equal(restView(-3), null, 'een branddatum in de toekomst');
  assert.deepEqual([0, 2, 21, 22, 40, 90].map(d => restView(d)!.label), ['Vers', 'Vers', 'Vers', 'Na 3 weken', 'Na 3 weken', 'Na 3 weken']);
  for (const d of [2, 40]) assert.ok(!/malen|scherp|op haar best/.test(restView(d)!.hint), 'geen beweringen zonder bron');
  // Review 26 dec 2026, punt 18: alleen wat in de openbare samenvatting of het artikel terug te vinden is.
  assert.ok(!AGE_SOURCES.some(s => /ontgassen ongeveer een maand/.test(s.says)));
  assert.ok(AGE_SOURCES.length >= 2 && AGE_SOURCES.every(s => /^https:\/\//.test(s.url) && s.says.length > 0));
});
