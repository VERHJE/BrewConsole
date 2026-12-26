// Review 6 dec 2026, stap 3: te laat getikt. De vraag na een late tik, Stop als "gelukt maar te laat", en wat de app dan toont.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRecipe, learnFacts, tailObservationsOf, type EngineEvent } from '../../engine3/src/index.ts';
import { askLateTap, checkEstimate, completeLate, confirmEnd, estimateEnd, finishTooLate, finishTimer, startTimer, unknownEnd } from '../src/core/timer.ts';
import { endCheck, endClock, endTimingText } from '../src/core/voorspelling.ts';

import type { Env } from '../src/core/ids.ts';

let tick = 0, n = 0;
/** Een klok die doorloopt, zodat de volgorde van de gebeurtenissen vastligt. */
const env: Env = { now: () => 1_790_000_000_000 + 1000 * tick++, uuid: () => `u${++n}`, device: 't' };

/** Een kop met een verwachte eindtijd van 3:00–4:00, afgerond met de tik "Alles doorgelopen" op `tapSec`. */
function cupEvents(brewId: string, tapSec: number | null, band: { lo: number; mid: number; hi: number } | null = { lo: 180, mid: 210, hi: 240 }): EngineEvent[] {
  const { recipe } = buildRecipe({ technique: 'kasuya_46', method: 'v60', doseG: 20 as never, waterG: 300 as never, grindClick: 16 as never });
  const r = { ...recipe, expectedEndSec: band as never };
  const plan: EngineEvent = { id: `${brewId}:plan`, at: env.now() as never, device: 't', v: 1, kind: 'brew.plan', data: { brewId, beanId: 'b', goal: null, engine: { name: 't', version: '1' }, recipe: r, trialId: null, legacy: null } } as never;
  const evs: EngineEvent[] = [plan, ...startTimer(env, brewId)];
  if (tapSec !== null) evs.push(...finishTimer(env, brewId, tapSec, r.pours.length - 1));
  return evs;
}
const cupOf = (evs: EngineEvent[], id: string) => { const f = learnFacts(evs); return f.cups.get(id) ?? f.abandoned.get(id)!; };

test('askLateTap: alleen na de verwachte eindtijd, met een echte band, een getikte tijd, en nog niet beantwoord', () => {
  assert.equal(askLateTap(cupOf(cupEvents('a', 300), 'a')), true, '5:00 bij verwacht tot 4:00');
  assert.equal(askLateTap(cupOf(cupEvents('b', 240.4), 'b')), false, 'afgerond nog op de bovenkant');
  assert.equal(askLateTap(cupOf(cupEvents('b2', 250), 'b2')), true, '10 s erna: vragen (tot 26 dec pas vanaf 15 s)');
  assert.equal(askLateTap(cupOf(cupEvents('c', 230), 'c')), false, 'binnen de band');
  assert.equal(askLateTap(cupOf(cupEvents('d', 300, null), 'd')), false, 'geen verwachting');
  assert.equal(askLateTap(cupOf(cupEvents('e', 300, { lo: 210, mid: 210, hi: 210 }), 'e')), false, 'één verwachte tijd, geen band');
  for (const [id, mark] of [['f', confirmEnd], ['g', estimateEnd], ['h', unknownEnd]] as const) {
    const evs = [...cupEvents(id, 300), ...mark(env, id, 300)];
    assert.equal(askLateTap(cupOf(evs, id)), false, `${id}: al beantwoord`);
  }
  // Achteraf afgerond met een eigen tijd: geen tik, dus ook geen vraag.
  assert.equal(askLateTap(cupOf([...cupEvents('i', null), ...completeLate(env, 'i', 300)], 'i')), false);
});

test('de antwoorden: bevestigd telt voor de molen; een schatting wordt de eindtijd en telt niet; onbekend telt niet', () => {
  const evs = [
    ...cupEvents('ja', 300), ...confirmEnd(env, 'ja', 300),
    ...cupEvents('eerder', 300), ...estimateEnd(env, 'eerder', 225),
    ...cupEvents('weetniet', 300), ...unknownEnd(env, 'weetniet', 300)
  ];
  const f = learnFacts(evs);
  assert.deepEqual(tailObservationsOf(f).map(o => o.brewId), ['ja']);
  assert.deepEqual(['ja', 'eerder', 'weetniet'].map(id => endClock(f.cups.get(id)!)), ['5:00', '~3:45', null]);
  assert.equal(endTimingText(f.cups.get('ja')!), null);
  assert.equal(endTimingText(f.cups.get('eerder')!), 'Te laat getikt; geschat klaar rond 3:45. De molen leert hier niet van.');
  assert.match(endTimingText(f.cups.get('weetniet')!)!, /echte eindtijd is onbekend/);
  assert.equal(endCheck(f.cups.get('eerder')!), null, 'telt niet in "Klopte de verwachte eindtijd?"');
  assert.equal(endCheck(f.cups.get('weetniet')!), null);
  assert.ok(endCheck(f.cups.get('ja')!), 'een bevestigde tijd telt wel');
});

test('Stop, maar gelukt: klaar met een schatting of onbekend; een gestopte kop alsnog afronden', () => {
  // Eerst de kop (plan en start), daarna Stop: de klok van env loopt door, dus de volgorde ligt vast.
  const c1 = cupEvents('s1', null);
  const est = finishTooLate(env, 's1', 290, 230);
  assert.deepEqual(est.map(e => [e.data.type, e.data.tSec]), [['complete', 290], ['end_estimated', 230]]);
  assert.ok(est[1]!.at > est[0]!.at, 'de schatting komt na het afronden');
  const c2 = cupEvents('s2', null);
  const unk = finishTooLate(env, 's2', 290, null);
  assert.deepEqual(unk.map(e => [e.data.type, e.data.tSec]), [['complete', 290], ['end_unknown', 290]]);
  const f = learnFacts([...c1, ...est, ...c2, ...unk]);
  assert.deepEqual([f.cups.get('s1')!.status, f.cups.get('s1')!.endSec, f.cups.get('s2')!.endTiming], ['complete', 230, 'unknown']);
  // Gestopt (afgebroken) en later in het logboek afgerond.
  const stopped = [...cupEvents('x', null), { ...startTimer(env, 'x')[0]!, data: { brewId: 'x', type: 'abandon', tSec: 275, pourIndex: null } } as EngineEvent];
  assert.equal(learnFacts(stopped).abandoned.has('x'), true);
  const later = learnFacts([...stopped, ...completeLate(env, 'x', 220)]);
  assert.deepEqual([later.cups.get('x')?.status, later.cups.get('x')?.endSec, later.cups.get('x')?.endTiming], ['complete', 220, 'estimated']);
});

test('checkEstimate: m:ss tussen 0:30 en de getikte tijd', () => {
  assert.deepEqual(checkEstimate('3:30', 300), { sec: 210 });
  assert.deepEqual(checkEstimate('5:00', 300), { sec: 300 });
  for (const bad of ['5:01', '0:20', 'ongeveer', '']) assert.match((checkEstimate(bad, 300) as { error: string }).error, /tussen 0:30 en 5:00/, bad);
});
