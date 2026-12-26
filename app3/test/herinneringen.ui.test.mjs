import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { webcrypto } from 'node:crypto';
import { startApp, importLog } from './helpers.mjs';
import { seedLog } from './seed.ts';
import { handleRequest, MemoryStore, sha256Hex } from '../../engine3/sync/server.ts';

// Review 26 dec 2026, stap 4: punt 11 (synchronisatie en datums), 13 en 14 (water en branddatum), 15 (molengrafiek) en 17 (nog te proeven).
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

const axe = async page => {
  await page.evaluate(axeSource);
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};
/** Telefoon in Nederlandse tijd, met de klok op een vast moment. */
async function phone(at) {
  const ctx = await app.browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  if (at) await page.clock.setFixedTime(new Date(at));
  return { page, errors, close: async () => { assert.deepEqual(errors, []); await ctx.close(); } };
}

test('branddatum ontbreekt: herinnering bij Zetten en bij de zak, meteen naar het veld, en uit te zetten', async () => {
  const { page, close } = await phone('2026-10-10T08:00:00Z');
  await importLog(page, app.base, (await seedLog(2)).json);
  await page.goto(app.base + '#/zetten');
  await page.waitForSelector('.asksdate-line');
  assert.match(await page.locator('.asksdate-line').innerText(), /branddatum van de zak ontbreekt/);
  await page.goto(app.base + '#/zakken'); await page.click('.item:has-text("Verloopzak")');
  await page.waitForSelector('.asksdate');
  assert.deepEqual(await axe(page), []);
  await page.click('.asksdate a:has-text("Branddatum invullen")');
  await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'roastDate');
  await page.fill('input[name=roastDate]', '2026-10-01');
  await page.click('button:has-text("Opslaan")');
  await page.waitForSelector('.item:has-text("9 d na branding")');
  await page.goto(app.base + '#/zetten'); await page.waitForSelector('.startbar');
  assert.equal(await page.locator('.asksdate-line').count(), 0, 'ingevuld: geen herinnering meer');
  await close();

  const b = await phone('2026-10-10T08:00:00Z');
  await importLog(b.page, app.base, (await seedLog(2)).json);
  await b.page.goto(app.base + '#/zakken'); await b.page.click('.item:has-text("Verloopzak")');
  await b.page.click('.asksdate button:has-text("Staat er niet op")');
  await b.page.waitForSelector('.asksdate', { state: 'detached' });
  await b.page.goto(app.base + '#/zetten'); await b.page.waitForSelector('.startbar');
  assert.equal(await b.page.locator('.asksdate-line').count(), 0);
  await b.close();
});

test('vlak na middernacht: de leeftijd van de koffie hoort bij de dag op je telefoon', async () => {
  // 00:30 op 11 oktober in Nederland; in UTC is het dan nog de 10e.
  const { page, close } = await phone('2026-10-10T22:30:00Z');
  await importLog(page, app.base, (await seedLog(1, { roastDate: '2026-09-25' })).json);
  await page.goto(app.base + '#/zakken');
  await page.waitForSelector('.item:has-text("Verloopzak")');
  assert.match(await page.locator('.item:has-text("Verloopzak")').innerText(), /16 d na branding/);
  await close();
});

test('nog te proeven: alleen bij koppen van de laatste week; oudere kun je nog wel proeven', async () => {
  const log = JSON.parse((await seedLog(3)).json); // koppen op 1, 2 en 3 oktober
  log.events = log.events.filter(e => e.kind !== 'tasting');
  const { page, close } = await phone('2026-10-09T06:00:00Z');
  await importLog(page, app.base, JSON.stringify(log));
  await page.goto(app.base + '#/logboek'); await page.waitForSelector('.logrow');
  assert.equal(await page.locator('.logrow').count(), 3);
  assert.equal(await page.locator('.logrow .totaste').count(), 2, 'die van 1 oktober is ouder dan een week');
  await page.locator('.logrow').last().click();
  await page.waitForSelector('.logdetail');
  assert.equal(await page.locator('.loghero .tag:has-text("Nog te proeven")').count(), 0);
  assert.ok(await page.locator('.logdetail a:has-text("Proeven")').isVisible());
  await close();
});

test('molen: de grafiek van je laatste techniek, met een keuze voor de andere', async () => {
  const k = 'kasuya_46', h = 'hoffmann_ultimate';
  const { page, close } = await phone('2026-10-10T08:00:00Z');
  await importLog(page, app.base, (await seedLog(7, { techniques: [k, k, k, k, h, h, h] })).json);
  await page.goto(app.base + '#/meer/molen'); await page.waitForSelector('.grindchart svg');
  assert.equal(await page.locator('.grindchart circle.dot').count(), 3);
  assert.match(await page.locator('.grindchart svg').getAttribute('aria-label'), /Hoffmann/);
  await page.selectOption('select[name=grindtech]', `v60|${k}`);
  await page.waitForFunction(() => document.querySelectorAll('.grindchart circle.dot').length === 4);
  assert.match(await page.locator('.grindchart svg').getAttribute('aria-label'), /Kasuya/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(await axe(page), []);
  await close();
});

test('water: je eigen waarden als knop bij Snel invullen, en de bron over waterstofcarbonaat', async () => {
  const { page, close } = await phone();
  await page.goto(app.base + '#/meer/water'); await page.waitForSelector('h1:text-is("Water")');
  assert.equal(await page.locator('.chip:has-text("Mijn waarden")').count(), 0);
  assert.match(await page.locator('.panel').first().innerText(), /Staat je waterbedrijf er niet bij\?/);
  await page.fill('input[name=hardness]', '100');
  await page.fill('input[name=alkalinity]', '90');
  await page.selectOption('select[name=alkunit]', 'HCO3');
  await page.click('button:text-is("Opslaan")');
  await page.waitForSelector('.chip:has-text("Mijn waarden")[aria-pressed=true]');
  await page.click('.chip:has-text("SCA-richtwaarde")');
  await page.click('button:text-is("Opslaan")');
  assert.equal(await page.inputValue('input[name=hardness]'), '68');
  await page.click('.chip:has-text("Mijn waarden")');
  assert.deepEqual([await page.inputValue('input[name=hardness]'), await page.inputValue('input[name=alkalinity]'), await page.inputValue('select[name=alkunit]')], ['100', '90', 'HCO3']);
  assert.match(await page.locator('.panel').first().innerText(), /hardheid 100 mg\/L, waterstofcarbonaat 90 mg\/L/);
  await page.click('summary:has-text("Waarom verandert dit geen receptgetal?")');
  assert.equal(await page.locator('a[href="https://doi.org/10.1111/1750-3841.71434"]').isVisible(), true);
  assert.deepEqual(await axe(page), []);
  await close();
});

test('synchroniseren: een typefout in de wachtwoordzin verbindt niet, en een blok dat dicht blijft staat op het scherm', async () => {
  const TOKEN = 'token-voor-de-test-0123456789';
  const store = new MemoryStore();
  const env = { store, photos: new MemoryStore(), tokenHashes: [await sha256Hex(webcrypto.subtle, TOKEN)], subtle: webcrypto.subtle, allowOrigin: '*' };
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length && req.method !== 'GET' && req.method !== 'DELETE' ? Buffer.concat(chunks) : undefined;
    const r = await handleRequest(new Request(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, body }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}`;
  const connect = async (page, phrase) => {
    await page.fill('input[name=url]', url); await page.fill('input[name=token]', TOKEN); await page.fill('input[name=phrase]', phrase);
    await page.click('button:has-text("Verbinden")');
  };
  try {
    const { page, close } = await phone();
    await importLog(page, app.base, (await seedLog(1)).json);
    await page.goto(app.base + '#/meer/sync'); await page.waitForSelector('input[name=url]');
    await connect(page, 'correct paard batterij');
    await page.waitForSelector('.banner:has-text("Gelukt")', { timeout: 60_000 });
    const n = store.blocks.size;

    const other = await phone();
    await importLog(other.page, app.base, (await seedLog(2)).json);
    await other.page.goto(app.base + '#/meer/sync'); await other.page.waitForSelector('input[name=url]');
    await connect(other.page, 'corect paard batterij');
    await other.page.waitForSelector('.banner:has-text("Controleer de wachtwoordzin")', { timeout: 60_000 });
    assert.match(await other.page.locator('.syncstatus').innerText(), /Niet verbonden/);
    assert.equal(store.blocks.size, n, 'niets op de server gezet');
    await other.close();

    // Een blok van een andere sleutel, van vóór deze verbetering: gemeld, ook na een automatische synchronisatie.
    await store.put('blk-oud-00000001', 'een restje');
    await page.click('button:has-text("Nu synchroniseren")');
    await page.waitForSelector('.banner:has-text("Eén blok op de server is niet te openen")');
    await page.reload();
    await page.waitForSelector('.sync-unreadable:has-text("andere wachtwoordzin")', { timeout: 30_000 });
    await page.goto(app.base + '#/meer');
    await page.waitForFunction(() => /niet alles is te openen/.test(document.querySelector('a[href="#/meer/sync"]')?.textContent ?? ''));
    await close();
  } finally { server.close(); }
});
