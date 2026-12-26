// Herbouw stap 1 (docs/ontwerp/v60.md): de kern onder Vandaag en de nieuwe timer. Zuivere functies, dus zonder browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TECHNIQUES, TECHNIQUE_BY_ID, buildRecipe, createEngine, factsOf, type BrewTimerEvent, type Recipe, type TechniqueId } from '../../engine3/src/index.ts';
import type { Env } from '../src/core/ids.ts';
import { memoryStorage } from '../src/core/storage.ts';
import { createStore } from '../src/core/store.ts';
import { DEFAULT_FORM, brewPlanEvent, grinderTurnLine, lastClick, openBrew, planBrew } from '../src/core/brew.ts';
import { VOICE_KEY, readVoice, saveCuePref } from '../src/core/cues.ts';
import { PICTURE_EMPTY, expectedEnd, gramsAt, linePoints, pictureAt, pictureEnd, pourSeconds, pourSpans } from '../src/core/gietlijn.ts';
import { cupRows, type CupRow } from '../src/core/insights.ts';
import { nowStep, spoken } from '../src/core/nu.ts';
import { DESIGN_KEY, readDesign, savePref } from '../src/core/prefs.ts';
import { contextFor, starsOnly } from '../src/core/tasting.ts';
import { cancelStart, drainedTap, finishTimer, pourStarts, startTimer, startsIn, timerView } from '../src/core/timer.ts';
import { askText, cupToRate, dayText } from '../src/core/vandaag.ts';

let clockMs = Date.UTC(2026, 11, 20, 7);
let n = 0;
const env: Env = { now: () => clockMs, uuid: () => `n${++n}`, device: 'test' };
const made = (id: TechniqueId): Recipe => {
  const t = TECHNIQUE_BY_ID.get(id)!;
  return buildRecipe({ technique: id, method: t.id.startsWith('chemex') ? 'chemex' : 'v60', doseG: t.reference.doseG, waterG: t.reference.waterG }).recipe;
};
/** Het scherm op `sec` seconden na Start, met de tikken op Doorgelopen op die tijd (of eerder). */
function at(recipe: Recipe, sec: number, taps: ReadonlyArray<readonly [pour: number, sec: number]> = []) {
  const events: BrewTimerEvent[] = [...startTimer(env, 'b'), ...taps.filter(t => t[1] <= sec).flatMap(([p, s]) => drainedTap(env, 'b', s, p))];
  const v = timerView(recipe, events, clockMs + sec * 1000);
  return { v, events, now: nowStep(recipe, v, events) };
}

test('duur van een giet: alleen als de bron hem noemt, en nooit langer dan tot de volgende giet', () => {
  for (const t of TECHNIQUES) {
    const r = made(t.id);
    r.pours.forEach((p, i) => {
      const sec = pourSeconds(r, i), known = t.reference.pours?.[i]?.pourTime;
      assert.equal(sec !== null, known !== undefined, `${t.id} giet ${i + 1}`);
      if (sec !== null && r.pours[i + 1]) assert.ok(sec <= r.pours[i + 1]!.atSec - p.atSec, `${t.id} giet ${i + 1} loopt door de volgende heen`);
    });
  }
  // Hoffmann Ultimate: van 0:45 tot 1:15 en van 1:15 tot 1:45; voor de bloom noemt de bron geen duur.
  assert.deepEqual([0, 1, 2].map(i => pourSeconds(made('hoffmann_ultimate'), i)), [null, 30, 30]);
});

test('elke genoemde duur staat ook in de aanwijzing bij die giet, of volgt eruit', () => {
  const tip = (id: TechniqueId, i: number): string => TECHNIQUE_BY_ID.get(id)!.reference.pours![i]!.tip ?? '';
  assert.match(tip('hoffmann_ultimate', 1), /30 seconden/);
  assert.match(tip('hoffmann_ultimate', 2), /30 seconden/);
  // Wendelboe: al het gieten samen 2 tot 2,5 minuut, dus de hoofdgiet (vanaf 1:00) ongeveer 75 seconden.
  assert.match(TECHNIQUE_BY_ID.get('wendelboe')!.reference.pours!.map(p => p.tip ?? '').join(' '), /2 tot 2,5 minuut/);
});

test('gietlijn: begint op 0, eindigt op al het water en loopt nergens terug', () => {
  for (const t of TECHNIQUES) {
    const r = made(t.id), spans = pourSpans(r);
    if (spans.length === 0) continue;
    const end = pictureEnd(r, spans), pts = linePoints(spans, end);
    assert.equal(pts[0]![1], 0);
    assert.equal(pts.at(-1)![1], Math.round(r.pours.at(-1)!.toG), t.id);
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i]![0] >= pts[i - 1]![0] && pts[i]![1] >= pts[i - 1]![1], `${t.id} punt ${i}`);
    assert.equal(gramsAt(pts, end), Math.round(r.pours.at(-1)!.toG));
  }
});

test('beeld: leeg bij de start, alles binnen de kan, en leeg filter met volle kan op de verwachte eindtijd', () => {
  assert.deepEqual(pictureAt({ ...made('kasuya_46'), pours: [] }, [], 10), PICTURE_EMPTY);
  for (const t of TECHNIQUES) {
    const r = made(t.id), spans = pourSpans(r);
    if (spans.length === 0) continue;
    const end = pictureEnd(r, spans);
    let jug = 0;
    for (let s = 0; s <= end; s += 5) {
      const p = pictureAt(r, spans, s);
      assert.ok(p.filter >= 0 && p.filter <= 1 && p.jug >= 0 && p.jug <= 1 && p.wet >= 0 && p.wet <= 1, `${t.id} op ${s} s: ${JSON.stringify(p)}`);
      assert.ok(p.jug >= jug - 1e-9, `${t.id}: de kan loopt niet leeg`);
      jug = p.jug;
    }
    const last = pictureAt(r, spans, end);
    assert.ok(last.freeG < 3 && last.jug > 0.9, `${t.id} aan het eind: ${JSON.stringify(last)}`);
  }
});

test('timerscherm Hoffmann: gieten met aftellen, wachten, meteen door, laten doorlopen', () => {
  const r = made('hoffmann_ultimate'); // 30 g, 500 g
  const bloom = at(r, 2).now;
  assert.equal(bloom.kind, 'pour'); assert.equal(bloom.task, 'Giet tot'); assert.equal(bloom.big, '60');
  assert.equal(bloom.under, 'gram', 'geen seconden: de bron noemt voor de bloom geen duur');
  const swirl = at(r, 14).now;
  assert.equal(swirl.kind, 'wait'); assert.equal(swirl.task, 'Swirl de V60'); assert.equal(swirl.big, '31'); assert.equal(swirl.under, 'seconden tot giet 2');
  const wait = at(r, 30).now;
  assert.equal(wait.task, 'Wacht');
  assert.equal(wait.how!.match(/swirl de V60/gi)!.length, 1, `de handeling staat er één keer: ${wait.how}`);
  assert.equal(at(r, 42).now.kettleSoon, true); assert.equal(wait.kettleSoon, false);
  const second = at(r, 55).now;
  assert.equal(second.big, '300'); assert.equal(second.under, 'gram, nog 20 seconden'); assert.equal(second.then, 'Daarna meteen door tot 500 g');
  assert.equal(second.grams, 140, '60 g plus een derde van 240 g');
  assert.equal(at(r, 80).now.big, '500');
  const drain = at(r, 150).now;
  assert.equal(drain.kind, 'drain'); assert.equal(drain.drainTap, 'now'); assert.equal(drain.grams, 500);
});

test('Kasuya: wachten op doorlopen; het gewicht blijft staan tot je echt giet, en latere gieten schuiven mee', () => {
  const r = made('kasuya_46'), [a, b, c] = r.pours;
  assert.ok(b!.waitForDrain && c!.waitForDrain);
  const hold = at(r, b!.atSec + 20);
  assert.equal(hold.now.kind, 'hold'); assert.equal(hold.now.drainTap, 'now'); assert.equal(hold.now.big, null);
  assert.equal(hold.now.grams, Math.round(a!.toG), 'er is nog niet bijgeschonken');
  const starts = pourStarts(r, hold.events, hold.v);
  assert.equal(starts[1], b!.atSec + 20);
  assert.equal(starts[2]! - starts[1]!, c!.atSec - b!.atSec, 'de afstand uit het schema blijft');

  // Zo laat getikt dat giet 3 volgens het schema al aan de beurt was: eerst gewoon giet 2.
  const tap = c!.atSec + 10, late = [[0, tap]] as const;
  const pour = at(r, tap + 1, late).now;
  assert.equal(pour.kind, 'pour'); assert.equal(pour.pour, 1); assert.equal(pour.big, String(Math.round(b!.toG)));
  const wait = at(r, tap + 25, late).now;
  assert.equal(wait.kind, 'wait'); assert.equal(wait.drainTap, 'early'); assert.equal(wait.pour, 1);
  assert.equal(at(r, tap + c!.atSec - b!.atSec + 1, late).now.kind, 'hold');
  // Een tik op 1:00,47 staat als 60,5 in het logboek: ook dan hoort het nieuwe gewicht er meteen te staan.
  const rounded = at(r, 60.47, [[0, 60.47]]);
  assert.deepEqual([rounded.events.at(-1)!.data.tSec, rounded.now.kind, rounded.now.grams], [60.5, 'pour', r.pours[1]!.toG]);
});

test('laatste giet later begonnen: het verwachte einde schuift mee', () => {
  const r = made('kasuya_46'), last = r.pours.length - 1;
  const withEnd: Recipe = { ...r, expectedEndSec: { lo: 190, mid: 210, hi: 230 } as unknown as Recipe['expectedEndSec'] };
  const taps = r.pours.slice(1).map((p, i) => [i, p.atSec + (i === last - 1 ? 30 : 0)] as const);
  const t = r.pours[last]!.atSec + 30 + 25, { now, v, events } = at(withEnd, t, taps);
  assert.equal(expectedEnd(withEnd), 210);
  assert.equal(expectedEnd(withEnd, pourSpans(withEnd, pourStarts(withEnd, events, v))), 240);
  assert.equal(now.kind, 'drain'); assert.equal(now.under, 'nog te gaan, ongeveer');
});

test('elk recept: op elke seconde een opdracht, en nooit een getal zonder uitleg', () => {
  for (const t of TECHNIQUES) {
    const r = made(t.id);
    for (let s = 0; s < 300; s += 3) {
      const { now } = at(r, s);
      assert.ok(now.task.length > 0 && now.task.length < 32, `${t.id} ${s} s: ${now.task}`);
      if (now.big !== null) assert.ok(now.under.length > 0 && !/NaN|undefined|null/.test([now.big, now.under, now.then ?? '', now.how ?? ''].join(' ')), `${t.id} ${s} s: ${JSON.stringify(now)}`);
    }
  }
});

test('stem: een zin bij gieten, wachten en klaar; niets bij het aftellen', () => {
  const r = made('hoffmann_ultimate');
  assert.equal(spoken(at(r, 2).now), 'Giet tot 60 gram.');
  assert.equal(spoken(at(r, 30).now), 'Wacht. Daarna gieten tot 300 g.');
  const start = startTimer(env, 'b', 3), v = timerView(r, start, clockMs);
  const count = nowStep(r, v, start, startsIn(start, clockMs));
  assert.equal(count.kind, 'countdown'); assert.equal(count.big, '3'); assert.equal(spoken(count), null);
  const mem = new Map<string, string>(), store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, x: string) => { mem.set(k, x); } };
  assert.equal(readVoice(store), false, 'staat uit tot je hem aanzet');
  saveCuePref(store, VOICE_KEY, true); assert.equal(readVoice(store), true);
});

async function brewed(cups: ReadonlyArray<{ endSec?: number }>) {
  const engine = createEngine(), store = await createStore(memoryStorage(), engine), ids: string[] = [];
  for (const c of cups) {
    const out = planBrew(engine, store.snapshot().state, env, { ...DEFAULT_FORM, technique: 'hoffmann_ultimate' });
    if (!out.ok) throw new Error(out.message);
    const plan = brewPlanEvent(env, out.advice, DEFAULT_FORM);
    ids.push(plan.data.brewId);
    await store.append([plan]);
    if (c.endSec) { await store.append(startTimer(env, plan.data.brewId)); clockMs += c.endSec * 1000; await store.append(finishTimer(env, plan.data.brewId, c.endSec, plan.data.recipe.pours.length - 1)); clockMs += 3_600_000; }
  }
  return { store, ids, engine };
}

test('aftellen: de klok begint op 0 als het aftellen klaar is; annuleren laat geen open kop achter', async () => {
  const { store, ids: [id] } = await brewed([{}]);
  await store.append(startTimer(env, id!, 3));
  const recipe = factsOf(store.snapshot().state).cups.get(id!)!.planned, log = () => store.snapshot().events.filter((e): e is BrewTimerEvent => e.kind === 'brew.timer');
  assert.equal(startsIn(log(), clockMs), 3);
  assert.equal(timerView(recipe, log(), clockMs + 1000).elapsedSec, 0);
  assert.equal(timerView(recipe, log(), clockMs + 8000).elapsedSec, 5);
  assert.ok(openBrew(store.snapshot().state, clockMs), 'loopt');
  clockMs += 1000;
  await store.append(cancelStart(env, id!, startsIn(log(), clockMs)));
  assert.equal(timerView(recipe, log(), clockMs + 9000).status, 'abandoned');
  assert.equal(openBrew(store.snapshot().state, clockMs + 9000), null);
});

test('sterren vanaf Vandaag: alleen de sterren, en eerlijk dat de blinde vraag niet gesteld is', async () => {
  const { store, ids: [id] } = await brewed([{ endSec: 200 }]);
  const evs = starsOnly(env, contextFor(store.snapshot().state, store.snapshot().events, id!)!, 4.25);
  assert.equal(evs.length, 1);
  const t = evs[0]!;
  assert.ok(t.kind === 'tasting' && t.data.liking === 4.25 && t.data.cataAsked === false && t.data.strength === null, JSON.stringify(t));
  await store.append(evs);
  assert.equal(cupToRate(cupRows(store.snapshot().state), clockMs), null, 'daarna geen vraag meer');
});

test('Vandaag vraagt alleen naar de nieuwste kop, en noemt de dag', () => {
  const row = (id: string, day: number, tasted: boolean, status = 'complete'): CupRow => ({ id, at: Date.UTC(2026, 11, day, 9), tasted, status, liking: null }) as unknown as CupRow;
  const now = Date.UTC(2026, 11, 26, 11);
  assert.equal(cupToRate([row('b', 25, false), row('a', 20, false)], now)?.id, 'b');
  assert.equal(cupToRate([row('b', 25, true), row('a', 24, false)], now), null, 'nieuwere kop al geproefd: niet over een oudere beginnen');
  assert.equal(cupToRate([row('c', 26, false, 'abandoned'), row('b', 25, false)], now)?.id, 'b');
  assert.equal(cupToRate([], now), null);
  const say = (day: number): string => askText(Date.UTC(2026, 11, day, 9), now);
  assert.deepEqual([26, 25, 21, 10].map(say), ['Hoe was je kop?', 'Hoe was gisteren?', 'Hoe was maandag?', 'Hoe was je vorige kop?']);
  const day = (t: number): string => dayText(t, now);
  assert.deepEqual([26, 25, 21, 10].map(d => day(Date.UTC(2026, 11, d, 9))), ['vandaag', 'gisteren', 'maandag', '10 dec']);
  assert.equal(day(Date.UTC(2025, 11, 10, 9)), '10 dec 2025');
});

test('molen: de klik van je vorige kop, en de oude zin blijft gelijk', async () => {
  const { store } = await brewed([{ endSec: 200 }]);
  const state = store.snapshot().state, click = lastClick(state)!;
  assert.equal(typeof click, 'number');
  assert.equal(grinderTurnLine(state, click), null);
  assert.equal(grinderTurnLine(state, click + 2), `Zet de molen op klik ${click + 2} (vorige kop: ${click}).`);
  assert.equal(lastClick((await brewed([])).store.snapshot().state), null);
});

test('ontwerp: nieuw tenzij je het oude koos', () => {
  const mem = new Map<string, string>(), s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
  assert.equal(readDesign(s), 'nieuw'); assert.equal(readDesign(null), 'nieuw');
  savePref(s, DESIGN_KEY, 'oud'); assert.equal(readDesign(s), 'oud');
  savePref(s, DESIGN_KEY, 'nieuw'); assert.equal(readDesign(s), 'nieuw');
});
