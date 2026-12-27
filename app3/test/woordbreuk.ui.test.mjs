import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, addBean, closeSheet, start, tooWide } from './helpers.mjs';
import { seedLog } from './seed.ts';

// Review 17 nov 2026, U1: woorden braken midden in af ("VOLGEND / E" in Proeven op 390 px), doordat het hele hoofdvlak
// `overflow-wrap: anywhere` had. Deze test meet op alle schermen, in de bladen en in de timer, op 320, 390 en 430 px:
//   1. geen woord staat over twee regels (afbreken bij een koppelteken of schuine streep mag);
//   2. niets loopt horizontaal over, ook niet met een zak met een extreem lange naam (een woord van 68 tekens, emoji).
const LANG = 'Finca 🌋 ' + 'Supercalifragilisticexpialidocious'.repeat(2) + ' El Paraíso Lychee Thermal Shock Double Anaerobic Natural ☕☕☕☕ ' + 'x'.repeat(60);
let app, json, events;
before(async () => { app = await startApp(); ({ json, events } = await seedLog(4, { bagSizeG: '250' })); });
after(async () => { await app.close(); });

/** Woorden (stukken zonder spatie, koppelteken of schuine streep) die over meer dan één regel lopen; de lange testnaam mag breken. */
const brokenWords = () => {
  const out = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('.sr-only, [hidden], svg')) continue;
    const re = /[^\s\-–‑/]{2,}/g;
    for (let m = re.exec(n.textContent); m; m = re.exec(n.textContent)) {
      if (/Supercalifragilistic|xxxxxxxx|☕/.test(m[0])) continue;
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
      if (tops.size > 1) out.add(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${m[0]}"`);
    }
  }
  return [...out];
};

async function scan(width, bean, cup, other, font = null) {
  const problems = [], tag = font ? `${width} px, ${font}` : `${width} px`;
  const { page, close } = await open(app, '#/zakken/nieuw', { json, viewport: { width, height: 844 } });
  const check = async label => {
    if (font) await page.addStyleTag({ content: `:root { --tekst: '${font}' !important; }` });
    await page.waitForTimeout(150);
    for (const b of await page.evaluate(brokenWords)) problems.push(`${tag}, ${label}: ${b}`);
    const o = await tooWide(page);
    if (o > 1) problems.push(`${tag}, ${label}: ${o} px horizontale overloop`);
  };
  const go = async route => { await page.goto(app.base + '#/' + route); await page.waitForSelector('#main h1, .n-timer'); };
  const sheet = async (button, label) => { await page.click(button); await page.waitForSelector('.n-blad'); await check(label); await closeSheet(page); };
  await addBean(page, app.base, 'Finca', { name: LANG });
  await check('zak met lange naam');
  await page.click('button:text-is("Zet deze koffie")'); await page.waitForSelector('.n-toneel.klaar');
  await check('vandaag met lange naam');
  for (const name of ['Aanpassen', 'Stappen', 'Waarom?']) await sheet(`button:text-is("${name}")`, name);
  for (const r of ['zakken', `zakken/${bean}`, 'zakken/nieuw', `zakken/${bean}/bewerken`, `zakken/${bean}/nieuwe-zak`, 'logboek', `logboek/${cup}`, `logboek/vergelijk/${cup}/${other}`,
    'meer', 'meer/water', 'meer/voorkeuren', 'meer/gegevens', 'meer/sync', 'meer/over', `proeven/${cup}`]) { await go(r); await check(r); }
  await sheet('button:has-text("Anders gezet?")', 'anders gezet');
  await sheet('button:has-text("Ook smaken aantikken")', 'smaken');
  await go(`zakken/${bean}`);
  for (const name of ['Over deze koffie', 'Past bij je smaak', 'Meer verloop']) await sheet(`.n-lijst button:has-text("${name}")`, name);
  // timer: aftellen, gieten, en de vraag bij Stop
  await page.clock.install({ time: new Date('2026-11-17T12:00:00Z') });
  await go('zetten');
  await start(page);
  await check('timer telt af');
  await page.clock.fastForward(50_000); await page.clock.runFor(300);
  await check('timer loopt');
  await page.click('button:text-is("Stop")'); await page.waitForSelector('.n-blad'); await check('stoppen');
  await close();
  return problems;
}

test('geen woord breekt midden in af en niets loopt over, ook met een extreem lange zaknaam (320, 390 en 430 px, en 320 px met een brede letter)', async () => {
  const bean = events.find(e => e.kind === 'bean.upsert').data.beanId;
  const plans = events.filter(e => e.kind === 'brew.plan');
  const cup = plans.at(-1).data.brewId, other = plans[0].data.brewId;
  // Ook op 320 px met DejaVu Sans, een brede letter: zolang de eigen letters nog laden (of als dat mislukt) staat er de letter van
  // het toestel. Zonder deze ronde vond alleen CI ooit dat de vergelijkingstabel op 320 px overliep.
  const problems = (await Promise.all([[320], [390], [430], [320, 'DejaVu Sans']].map(([w, f]) => scan(w, bean, cup, other, f)))).flat();
  assert.deepEqual(problems, []);
});
