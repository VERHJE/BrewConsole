// Review 26 dec 2026, punt 11: dagen in de tijdzone van het toestel. De test draait in Nederlandse tijd, waar de fout zat.
process.env.TZ = 'Europe/Amsterdam';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDay } from '../src/core/datum.ts';
import { groupByMonth, monthLabel } from '../src/core/zoeken.ts';
import { daysSinceRoast, editForm, emptyForm, validateForm } from '../src/core/beans.ts';

test('de dag is die van het toestel, ook vlak na middernacht, in winter- en zomertijd', () => {
  assert.equal(localDay(Date.parse('2026-12-26T12:00:00Z')), '2026-12-26');
  assert.equal(localDay(Date.parse('2026-12-26T23:30:00Z')), '2026-12-27', 'half één \'s nachts is het al de 27e');
  assert.equal(localDay(Date.parse('2026-07-01T22:15:00Z')), '2026-07-02', 'zomertijd: twee uur verschil');
  assert.equal(localDay(Date.parse('2026-12-31T23:05:00Z')), '2027-01-01');
  assert.equal(daysSinceRoast('2026-12-20', localDay(Date.parse('2026-12-26T23:30:00Z'))), 7);
});

test('logboek per maand: een kop van even na middernacht op de eerste hoort bij de nieuwe maand', () => {
  const at = Date.parse('2026-10-31T23:30:00Z');
  assert.equal(monthLabel(at), 'november 2026');
  assert.deepEqual(groupByMonth([{ at }, { at: Date.parse('2026-10-31T20:00:00Z') }]).map(g => g.label), ['november 2026', 'oktober 2026']);
});

test('een branddatum van vandaag mag, van morgen niet', () => {
  const check = (roastDate: string, now: string): string | undefined => {
    const r = validateForm(editForm(editForm(emptyForm(), 'name', 'Zak'), 'roastDate', roastDate), { now: () => Date.parse(now), uuid: () => 'u', device: 't' });
    return r.ok ? undefined : r.problems.roastDate;
  };
  assert.equal(check('2026-12-27', '2026-12-26T23:30:00Z'), undefined, 'net na middernacht is het al de 27e');
  assert.equal(check('2026-12-27', '2026-12-27T11:00:00Z'), undefined);
  assert.match(check('2026-12-28', '2026-12-27T11:00:00Z') ?? '', /toekomst/);
});
