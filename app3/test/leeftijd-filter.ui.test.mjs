import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startApp, importLog } from './helpers.mjs';
import { seedLog, SEED_BEAN } from './seed.ts';

// Review 6 dec 2026, stap 5: de leeftijd van de koffie als informatie met bron, en wat het filter doet als je het bijhoudt.
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

test('zak: versheid met bron (na drie weken), de bronnen als links; per kop hoe oud de koffie was; per filter op Molen', async () => {
  const { json } = await seedLog(8, { roastDate: '2026-09-20', filters: ['hario', 'cafec_th3'] });
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await importLog(page, app.base, json);
  await page.clock.install({ time: new Date('2026-12-07T08:00:00Z') });
  await page.goto(app.base + '#/zakken');
  await page.click(`.item:has-text("${SEED_BEAN}")`);
  await page.waitForSelector('.beantiles');
  const tiles = await page.locator('.beantiles').innerText();
  assert.match(tiles, /78 d\s*na branding/i);
  assert.match(tiles, /Na 3 weken\s*versheid/i);
  assert.equal(await page.locator('.beandetail .rest p').first().innerText(), 'Volgens de SCA geldt koffie tot ongeveer drie weken na branding als vers. Daarna gaat het aroma verder achteruit, sneller in een geopende zak die niet goed sluit.');
  await page.click('.agesources summary');
  const links = await page.locator('.agesources a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')]));
  assert.ok(links.length >= 2 && links.every(([h, t, r]) => h.startsWith('https://') && t === '_blank' && r.includes('noopener')), JSON.stringify(links));
  assert.match(await page.locator('.agesources').innerText(), /De app past het recept niet aan op de leeftijd van de koffie/);
  assert.deepEqual(await axe(page), []);

  // De oudste kop (1 okt, 11 dagen na branding) staat onderaan het logboek.
  await page.goto(app.base + '#/logboek');
  await page.locator('.logrow').last().click();
  await page.waitForSelector('.logdetail .numbers');
  assert.match(await page.locator('.logdetail .numbers').innerText(), /11 d\s*na branding/i);

  await page.goto(app.base + '#/meer/molen');
  await page.waitForSelector('.calib');
  await page.waitForSelector('.byfilter');
  const rows = await page.locator('.filtertable tbody tr').allInnerTexts();
  assert.equal(rows.length, 2, rows.join(' | '));
  assert.ok(rows.some(r => r.startsWith('Hario V60-papier')) && rows.some(r => r.startsWith('Cafec TH-3')), rows.join(' | '));
  assert.equal(await page.locator('.filterhint').count(), 0);
  assert.deepEqual(await axe(page), []);
  assert.deepEqual(errors, []);
  await page.close();
});

test('molen zonder filters: een regel hoe je het filter bijhoudt; zak zonder branddatum: geen versheid', async () => {
  const { json } = await seedLog(8);
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  await importLog(page, app.base, json);
  await page.goto(app.base + '#/meer/molen');
  await page.waitForSelector('.calib .filterhint');
  assert.match(await page.locator('.filterhint').innerText(), /^Wil je zien wat je filter doet\? Kies bij Zetten onder Filter welk papier je gebruikt/);
  assert.equal(await page.locator('.byfilter').count(), 0);
  await page.goto(app.base + '#/zakken');
  await page.click(`.item:has-text("${SEED_BEAN}")`);
  await page.waitForSelector('.beantiles');
  assert.match(await page.locator('.beantiles').innerText(), /branddatum onbekend/i);
  assert.equal(await page.locator('.beandetail .rest').count(), 0);
  await page.close();
});
