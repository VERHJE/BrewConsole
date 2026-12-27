import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, factsOf, tailObservationsOf, type CategorySensitivity, type SensitivityStatus, type WheelCategory } from '../../engine3/src/index.ts';
import { beanArchive } from '../src/core/beans.ts';
import { profileOf } from '../src/core/insights.ts';
import { grindLesson, likingGroups, tallies, tasteLesson, trialLesson, waterLine } from '../src/core/inzicht.ts';
import { endCalibration, endCheck, grindChart, type GrindChart } from '../src/core/voorspelling.ts';
import { seedInzicht, seedSeries } from './seed.ts';

// Herbouw stap 4 (docs/ontwerp/v60.md): wat Inzicht in gewone woorden zegt, en vooral wanneer het nog niets mag beweren.

const chart = (pctPerClick: number, learned = true): GrindChart => ({ technique: 'kasuya_46', method: 'v60', waterG: 280, points: [], curve: [], pctPerClick, learned });

test('molen: de zin volgt het teken van de meting en zegt het als er nog niets geleerd is', () => {
  assert.equal(grindLesson(null, 2).title, 'Je molen leert nog');
  assert.deepEqual(grindLesson(chart(-10.1), 45), { title: 'Eén klik grover loopt ongeveer 10 % sneller door', text: 'Geleerd van 45 koppen op jouw molen. Hiermee rekent de app je klik uit.' });
  assert.match(grindLesson(chart(-7, false), 4).text, /nog vooral de startwaarde/);
  assert.equal(grindLesson(chart(-0.3), 12).title, 'Een klik grover of fijner maakt nog weinig verschil');
  // Rommelige koppen: grover lijkt trager. Dan geen "sneller", wel wat je kunt nakijken.
  const odd = grindLesson(chart(4), 6);
  assert.doesNotMatch(odd.title, /ongeveer/);
  assert.match(odd.text, /nulpunt/);
});

const row = (category: WheelCategory, status: SensitivityStatus, nExpected = 5): CategorySensitivity =>
  ({ category, status, nExpected, hits: 0, beansExpected: 2, nNotExpected: 0, beansNotExpected: 0, falseAlarms: 0, recall: null, falseAlarmRate: null, skill: null });
const title = (...sensitivity: CategorySensitivity[]): string => tasteLesson({ sensitivity, cataCups: 9 }).title;

test('smaak: opmerken en missen in één zin, de smaak met de meeste koppen eerst, en anders eerlijk dat het te vroeg is', () => {
  assert.equal(title(row('fruitig', 'picks_up', 4), row('zoet', 'picks_up', 9), row('bloemig', 'misses')), 'Zoet haal je er goed uit, bloemen mis je nog vaak');
  assert.equal(title(row('fruitig', 'picks_up'), row('zoet', 'mixed')), 'Fruit haal je er goed uit');
  assert.equal(title(row('notig_cacao', 'misses')), 'Noten en cacao mis je nog vaak');
  assert.equal(title(row('geroosterd', 'overcalls')), 'Geroosterde smaken proef je vaker dan het op de zak staat');
  const early = tasteLesson({ sensitivity: [row('fruitig', 'unknown', 2)], cataCups: 1 });
  assert.equal(early.title, 'Nog te vroeg om te zeggen wat je opmerkt');
  assert.match(early.text, /drie koppen uit twee zakken.*1 kop, blind geproefd/s);
  assert.match(tasteLesson({ sensitivity: [], cataCups: 0 }).text, /Tik bij het proeven de smaken aan/);
});

test('uit een logboek: molen, smaak, waardering, tellingen en eindtijden', async () => {
  const state = createEngine().learn((await seedInzicht(0)).events), p = profileOf(state), g = grindChart(state)!;
  assert.ok(g.pctPerClick < 0, 'grover = sneller');
  assert.equal(tailObservationsOf(factsOf(state)).length, 8);
  assert.equal(tasteLesson(p).title, 'Fruit haal je er goed uit, bloemen mis je nog vaak');
  const groups = likingGroups(p);
  assert.deepEqual(groups.map(x => x.label), ['Proces'], 'alleen groepen die iets te vergelijken hebben: smaak en branding zijn overal gelijk');
  assert.deepEqual(groups[0]!.rows.map(r => [r.name, r.n, Math.sign(r.delta)]), [['Gewassen', 4, 1], ['Natuurlijk', 4, -1]]);
  assert.deepEqual(tallies(p), [{ label: 'Wat er nog aan miste', rows: [{ name: 'Meer fruit', n: 4 }] }, { label: 'Zuur', rows: [{ name: 'Vlak', n: 4 }, { name: 'Levendig', n: 4 }] }]);
  // Het beeld bij de eindtijd zegt hetzelfde als het getal: binnen de band is tussen -1 en 1.
  const cal = endCalibration(state)!, f = factsOf(state), checks = f.cupOrder.map(id => endCheck(f.cups.get(id)!)).filter(c => c !== null);
  assert.equal(cal.spots.length, cal.n);
  cal.spots.forEach((v, i) => { assert.equal(Math.abs(v) <= 1, checks[i]!.offSec === 0, `kop ${i + 1}: ${v}`); if (checks[i]!.offSec) assert.equal(Math.sign(v), Math.sign(checks[i]!.offSec)); });
});

test('lopende proef: welke, met welke zak en hoe ver; niet als hij klaar is of de zak op is', async () => {
  const { events, beanId } = await seedSeries(2), learn = (evs: typeof events) => createEngine().learn(evs);
  const t = trialLesson(learn(events))!;
  assert.deepEqual([t.title, t.done, t.of, t.beanId], ['Er loopt een proef met je water', 2, 4, beanId]);
  assert.match(t.text, /^Puur kraanwater tegen .* met Proefzak\. Vandaag zegt bij elke kop wat je doet\.$/);
  assert.equal(trialLesson(learn((await seedSeries(4)).events)), null);
  assert.equal(trialLesson(learn((await seedSeries(0)).events)), null);
  const env = { now: () => Date.UTC(2027, 0, 1), uuid: () => 'weg', device: 'seed' };
  assert.equal(trialLesson(learn([...events, beanArchive(env, beanId)])), null);
});

test('water in een paar woorden: na omrekening en verdunning', () => {
  const w = (value: number | null, unit: 'CaCO3' | 'HCO3' = 'CaCO3', demiParts = 0, hardnessMgL: number | null = 100) => ({ hardnessMgL, alkalinity: value === null ? null : { value, unit }, dilution: { tapParts: 1, demiParts } });
  assert.equal(waterLine(w(null, 'CaCO3', 0, null)), 'nog niet ingevuld');
  assert.equal(waterLine(w(null)), 'alkaliniteit ontbreekt');
  assert.equal(waterLine(w(100, 'HCO3')), 'alkaliniteit 82, aan de hoge kant');
  assert.equal(waterLine(w(100, 'HCO3', 1)), 'alkaliniteit 41, goed');
  assert.equal(waterLine(w(20)), 'alkaliniteit 20, aan de lage kant');
});
