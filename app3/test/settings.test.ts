import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, plan, ms, g, type EngineEvent, type SettingEvent, type WaterSetting } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { NO_DATE_KEY, asksRoastDate, skipRoastDate } from '../src/core/branddatum.ts';
import { WATER_PRESETS, effectiveWater, grinderEvent, ownWater, presetOf, settingsOf, validateWater, verdictOf, waterEvent, waterText, SCA_ALKALINITY, SCA_HARDNESS } from '../src/core/settings.ts';

let n = 0;
let clock = Date.UTC(2026, 10, 6);
const env: Env = { now: () => clock, uuid: () => `u${++n}`, device: 'test' };

/** "Helderder vragen" (oud blind paar) is op 7 dec 2026 uit de app gehaald; een oude instelling in het logboek moet nog gewoon werken. */
const oldLighter = (): SettingEvent => ({ id: `old${clock}`, at: ms(clock), device: 'oud', v: 1, kind: 'setting', data: { key: 'brightLighter', value: true } });

test('standaard: leeg water, nulpunt niet gecontroleerd, geen helderder-vraag', async () => {
  const store = await createStore(memoryStorage(), createEngine());
  const s = settingsOf(store.snapshot().state);
  assert.equal(s.water.hardnessMgL, null); assert.equal(s.zeroCheckedAt, null);
});

test('opslaan en terugkrijgen; de laatste wint', async () => {
  const store = await createStore(memoryStorage(), createEngine());
  const dunea = WATER_PRESETS.find(p => p.key === 'dunea')!;
  await store.append([waterEvent(env, dunea.value)]);
  clock = Date.UTC(2026, 10, 7);
  await store.append([waterEvent(env, { ...dunea.value, hardnessMgL: 120 }), grinderEvent(env, Date.UTC(2026, 10, 7)), oldLighter()]);
  const s = settingsOf(store.snapshot().state);
  assert.equal(s.water.hardnessMgL, 120); assert.equal(s.zeroCheckedAt, Date.UTC(2026, 10, 7));
});

test('verdunning en HCO3 → CaCO3 (×0,82): uitkomst zoals in de oude app', () => {
  const e = effectiveWater({ hardnessMgL: 140, alkalinity: { value: 170, unit: 'HCO3' }, dilution: { tapParts: 1, demiParts: 1 } });
  assert.equal(e.hardnessMgL, 70);
  assert.ok(Math.abs(e.alkalinityCaCO3! - 170 * 0.82 / 2) < 1e-9);
  assert.equal(effectiveWater({ hardnessMgL: null, alkalinity: null, dilution: null }).hardnessMgL, null);
  assert.equal(verdictOf(70, SCA_HARDNESS), 'within'); assert.equal(verdictOf(40, SCA_HARDNESS), 'below');
  assert.equal(verdictOf(200, SCA_HARDNESS), 'above'); assert.equal(verdictOf(null, SCA_ALKALINITY), null);
});

test('onmogelijke waarden worden gemeld', () => {
  assert.deepEqual(validateWater({ hardnessMgL: 100, alkalinity: { value: 50, unit: 'CaCO3' }, dilution: null }), {});
  assert.ok(validateWater({ hardnessMgL: -5, alkalinity: null, dilution: null }).hardnessMgL);
  assert.ok(validateWater({ hardnessMgL: null, alkalinity: { value: 9999, unit: 'HCO3' }, dilution: null }).alkalinity);
});

test('water en molen sturen het recept niet: hetzelfde advies met en zonder instellingen', async () => {
  const a = await createStore(memoryStorage(), createEngine());
  const b = await createStore(memoryStorage(), createEngine());
  await b.append([waterEvent(env, WATER_PRESETS[1]!.value), grinderEvent(env, Date.UTC(2026, 10, 6)), oldLighter()]);
  const req = { at: ms(env.now()), beanId: null, method: 'v60' as const, cupG: g(250), goal: null, technique: null };
  assert.deepEqual(plan(a.snapshot().state, req), plan(b.snapshot().state, req));
});

// Review 26 dec 2026, punt 14.
test('je eigen waterwaarden blijven terug te halen nadat je een voorkeuze probeerde', () => {
  const at = (t: number, value: WaterSetting): EngineEvent => ({ id: `w${t}`, at: ms(t), device: 't', v: 1, kind: 'setting', data: { key: 'water', value } });
  const tap = { tapParts: 1, demiParts: 0 };
  const mine: WaterSetting = { hardnessMgL: 100, alkalinity: { value: 90, unit: 'HCO3' }, dilution: tap };
  const sca = WATER_PRESETS.find(p => p.key === 'sca')!.value;
  assert.equal(ownWater([]), null);
  assert.equal(ownWater([at(1, sca)]), null, 'een voorkeuze is geen eigen waarde');
  assert.deepEqual(ownWater([at(1, { ...mine, hardnessMgL: 95 }), at(2, mine), at(3, sca), at(4, { hardnessMgL: null, alkalinity: null, dilution: tap })]), mine, 'de laatste eigen waarde');
  assert.equal(presetOf({ ...sca, dilution: { tapParts: 1, demiParts: 1 } })?.key, 'sca', 'de verdunning maakt niet uit');
  assert.equal(waterText(mine), 'hardheid 100 mg/L, waterstofcarbonaat 90 mg/L');
});

test('branddatum: vragen zolang hij ontbreekt, tenzij hij niet op de zak staat', () => {
  const mem = new Map<string, string>();
  const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
  assert.equal(asksRoastDate(s, { id: 'a', roastDate: null }), true);
  assert.equal(asksRoastDate(s, { id: 'a', roastDate: '2026-12-01' }), false);
  skipRoastDate(s, 'a');
  assert.equal(asksRoastDate(s, { id: 'a', roastDate: null }), false);
  assert.equal(asksRoastDate(s, { id: 'b', roastDate: null }), true, 'alleen voor die zak');
  mem.set(NO_DATE_KEY, '{kapot');
  assert.equal(asksRoastDate(s, { id: 'a', roastDate: null }), true);
});
