import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleWarnings } from '../src/core/brew.ts';

const dose = (a: string, b: string): string => `De gewenste dosis (${a} g) ligt buiten het bereik van de brewer (15–32,5 g); het recept gebruikt ${b} g.`;

test('een dosis die minder dan 1 g buiten het bereik ligt wordt niet getoond', () => {
  assert.deepEqual(visibleWarnings([dose('32,8', '32,5')]), []);
});

test('een grotere afwijking en andere waarschuwingen blijven staan', () => {
  const big = dose('36,5', '32,5');
  const other = 'De eerste giet (40 g) is kleiner dan 2 × de dosis: mogelijk blijft koffie droog.';
  assert.deepEqual(visibleWarnings([big, other, dose('32,8', '32,5')]), [big, other]);
});

import { createEngine } from '../../engine3/src/index.ts';
import { splitWarnings } from '../src/core/brew.ts';

test('een recept dat de app zelf voorstelt, begint niet met een waarschuwing', () => {
  const engine = createEngine(), state = engine.learn([]);
  for (const t of ['kasuya_46', 'hoffmann_ultimate', 'hoffmann_one_cup', 'gagne', 'wendelboe', 'rao', 'april', 'hedrick_one_and_done'] as const) for (const cupG of [250, 310]) {
    const a = engine.plan(state, { at: 0 as never, beanId: null, method: 'v60', cupG: cupG as never, goal: null, technique: t });
    assert.deepEqual(splitWarnings(a.warnings).cautions, [], `${t}, ${cupG} g`);
  }
});

test('uitleg gaat naar de rustige lijst, echte aandachtspunten blijven waarschuwing', () => {
  const info1 = 'Kasuya: giet pas als het water bijna helemaal door het filter is; de klok is een richtlijn.';
  const info2 = 'Het einde bij deze hoeveelheid is nog niet uit eigen zetsels geleerd; de band komt uit de bron.';
  const real = 'Een giet heeft geen water toegevoegd gekregen; controleer de hoeveelheden.';
  const r = splitWarnings([info1, real, info2, dose('32,8', '32,5')]);
  assert.deepEqual(r.notes, [info1, info2]);
  assert.deepEqual(r.cautions, [real]);
});
