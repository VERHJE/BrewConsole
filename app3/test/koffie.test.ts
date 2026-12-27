// Herbouw stap 3 (docs/ontwerp/v60.md): de kern onder Koffie, een zak, het logboek en een kop. Zuivere functies, dus zonder browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../engine3/src/index.ts';
import { ageText, beanDetail, leftLine, stockView, type StockView } from '../src/core/beans.ts';
import { chosenBean } from '../src/core/brew.ts';
import { statusText, stoppedCups } from '../src/core/logboek.ts';
import { previewImport } from '../src/core/backup.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { trendPoints } from '../src/core/trends.ts';
import { clickLabels, starScale } from '../src/core/verloop.ts';
import { backTo, cameBack, leave } from '../src/ui/terug.ts';
import { seedShelf } from './seed.ts';

const texts = (clicks: ReadonlyArray<number | null>, w = 346): string[] => clickLabels(clicks.map(click => ({ click })), i => (clicks.length === 1 ? w / 2 : 18 + (i / (clicks.length - 1)) * (w - 36)), w).map(l => l.text);

test('grafiek van een zak: de klik staat waar hij verandert, en labels raken elkaar nooit', () => {
  assert.deepEqual(texts([10, 10, 9, 9, 8, 8, 8, 8]), ['klik 10', 'klik 9', 'klik 8']);
  assert.deepEqual(texts([18]), ['klik 18']);
  assert.deepEqual(texts([]), []);
  assert.deepEqual(texts([null, null, 20, null, 20]), ['klik 20'], 'een kop zonder klik is geen verandering');
  assert.deepEqual(texts([15, 17, 18, 18, 18, 18, 18, 18, 18], 331), ['15', '17', 'klik 18'], 'dicht op elkaar: alleen de laatste voluit');
  // Zestien koppen met steeds een andere klik, op het smalste scherm: er vervalt iets, maar er staat niets over elkaar of buiten beeld.
  for (const w of [276, 331, 346, 500]) {
    const labels = clickLabels(Array.from({ length: 16 }, (_, i) => ({ click: 10 + (i % 7) })), i => 18 + (i / 15) * (w - 36), w);
    labels.forEach((l, i) => {
      const end = l.left + l.text.length * 6.8;
      assert.ok(l.left >= 0 && end <= w + 0.01, `${l.text} valt binnen de tekening`);
      if (labels[i + 1]) assert.ok(end < labels[i + 1]!.left, `${l.text} raakt het volgende label niet`);
    });
    assert.ok(labels.length >= 8);
  }
});

test('grafiek van een zak: de as loopt van 3 tot 5, en lager als je lager gaf', () => {
  const s = (...l: Array<number | null>) => starScale(l.map(liking => ({ liking: liking as never })));
  assert.deepEqual(s(3.25, 4, null).ticks, [3, 4, 5]);
  assert.deepEqual(s(2.5, 5).ticks, [2, 3, 4, 5]);
  assert.deepEqual(s(1).ticks, [1, 2, 3, 4, 5]);
  assert.deepEqual(s(null).ticks, [3, 4, 5], 'nog niets geproefd');
});

test('regels onder een zak: wat er over is, of hoeveel koppen; de leeftijd in gewone woorden', () => {
  const stock = (remainingG: number | null, low = false): StockView => ({ remainingG, low, cupsLeft: null }) as unknown as StockView;
  assert.equal(leftLine(stock(98), 9), '98 g over');
  assert.equal(leftLine(stock(20, true), 9), 'bijna op, 20 g');
  assert.equal(leftLine(stock(0, true), 9), 'leeg');
  assert.equal(leftLine(stock(null), 1), '1 kop');
  assert.equal(leftLine(undefined, 3), '3 koppen');
  assert.equal(leftLine(undefined, 0), 'nog niet gezet');
  assert.deepEqual([ageText(null), ageText(0), ageText(1), ageText(18)], [null, 'vandaag gebrand', '1 dag na branding', '18 dagen na branding']);
});

test('welke zak op Vandaag klaarstaat, ook als die er niet meer is', () => {
  assert.equal(chosenBean({ beanId: 'b' }, ['a', 'b']), 'b');
  assert.equal(chosenBean({ beanId: null, noBean: true }, ['a', 'b']), null, 'bewust zonder zak');
  assert.equal(chosenBean({ beanId: 'weg' }, ['a', 'b']), chosenBean({ beanId: null }, ['a', 'b']), 'een verdwenen zak telt als geen keuze');
});

test('een zak die op is blijft te bekijken, met zijn koppen; een gestopte kop staat apart', async () => {
  const seed = await seedShelf(), store = await createStore(memoryStorage(), createEngine());
  await store.append(previewImport(seed.json, []).events);
  const { state } = store.snapshot();
  assert.equal(beanDetail(state, seed.bean.Pruimzak), null, 'de oude schermen tonen hem niet');
  assert.equal(beanDetail(state, seed.bean.Pruimzak, { archived: true })?.archived, true);
  assert.equal(beanDetail(state, 'bestaat-niet', { archived: true }), null);
  assert.equal(trendPoints(state, seed.bean.Pruimzak).length, 2);
  assert.ok(stockView(state, seed.bean.Aardbeizak).remainingG! < 250);
  assert.deepEqual(stoppedCups(state, seed.at).map(c => c.id), [seed.stopped]);
  assert.equal(stoppedCups(state, seed.at + 60 * 86_400_000).length, 0, 'na lange tijd vraagt de app er niet meer naar');
  assert.ok(statusText('abandoned', seed.at, seed.at).length > 0);
});

test('Terug: naar waar je vandaan kwam, en de lijst staat weer waar je was', () => {
  const list = (p: readonly string[]): boolean => p.length === 1 && ['zetten', 'zakken', 'logboek'].includes(p[0]!);
  const cup = (p: readonly string[]): boolean => (p.length === 1 && p[0] === 'logboek') || (p.length === 2 && p[0] === 'zakken');
  assert.equal(backTo(list, '#/zakken'), '#/zakken', 'rechtstreeks geopend: de lijst');
  assert.equal(leave('#/zakken', '#/zakken/a', 640), 0, 'een zak begint bovenaan');
  assert.equal(backTo(list, '#/zakken'), '#/zakken');
  leave('#/zakken/a', '#/logboek/k1', 300);
  assert.equal(backTo(cup, '#/logboek'), '#/zakken/a', 'een kop die je bij een zak opende, gaat terug naar die zak');
  leave('#/logboek/k1', '#/zakken/a', 0);
  assert.equal(backTo(list, '#/zakken'), '#/zakken', 'en die zak weer naar de lijst');
  assert.equal(leave('#/zakken/a', '#/zakken', 100), 640);
  assert.equal(cameBack(), true);
  leave('#/zakken', '#/zetten', 640);
  assert.equal(leave('#/zetten', '#/zakken', 0), 0, 'via het menu begint de lijst bovenaan');
  assert.equal(cameBack(), false);
  leave('#/zetten', '#/zakken/b', 0);
  assert.equal(backTo(list, '#/zakken'), '#/zetten', 'een zak die je op Vandaag aantikte, gaat terug naar Vandaag');
});
