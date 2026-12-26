import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, brewToEnd } from './helpers.mjs';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

test('proeven: stappen in de juiste volgorde, blinde keuze vóór de zaknotities, opslaan verandert het volgende advies', async () => {
  const page = await app.browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await brewToEnd(page, app.base, 'Proefzak');
  const q = async () => (await page.locator('.q').first().innerText());
  assert.match(await q(), /Hoe sterk/);
  assert.equal(await page.locator('.choices.scale .radio, .choices.scale .box').count(), 0, 'de sterkteschaal heeft geen rondjes of vakjes');
  await page.click('button.choice:has-text("Iets slap")');
  await page.click('button:has-text("Volgende")');
  assert.match(await q(), /Zuurgraad/);
  await page.click('button.choice:has-text("Levendig")');
  await page.click('button.choice:has-text("Zoet en schoon")');
  // Review 17 nov (U2): één keuze heeft een rondje, meerdere keuzes een vierkant vakje; de sterkteschaal heeft geen teken
  const shape = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = getComputedStyle(e).borderTopLeftRadius; return r.endsWith('%') ? parseFloat(r) / 100 : parseFloat(r) / e.getBoundingClientRect().width; }), sel);
  assert.equal(await page.locator('[aria-label="Zuurgraad"] .choice .radio').count(), 3, 'elke keuze bij Zuurgraad heeft een rondje');
  assert.deepEqual((await shape('[aria-label="Zuurgraad"] .radio')).map(r => r >= .5), [true, true, true], 'rond');
  assert.deepEqual((await shape('[aria-label="Afdronk"] .box')).map(r => r < .35), [true, true, true, true], 'vierkant (licht afgerond)');
  assert.equal(await page.locator('[aria-label="Afdronk"] [role=checkbox][aria-checked=true]').count(), 1);
  await page.click('button:has-text("Volgende")');
  assert.match(await q(), /Welke smaakgroepen/);
  assert.equal(await page.locator('.notehit').count(), 0, 'zaknotities zijn nog niet te zien');
  await page.click('button:has-text("Volgende")'); // niets aanvinken mag
  assert.match(await q(), /Dit staat op de zak/);
  await page.click('.notehit >> nth=0 >> button:text-is("Ja")');
  await page.click('button:has-text("Volgende")');
  assert.match(await q(), /lekker/);
  await page.click('button.star[aria-label="4 sterren"]');
  await page.click('button:has-text("Volgende")');
  assert.match(await q(), /echt gebruikt/);
  await page.fill('input[name=doseG]', '999');
  await page.waitForSelector('[role=alert]:has-text("Koffie")');
  assert.equal(await page.locator('button:has-text("Opslaan")').isDisabled(), true);
  // Een komma mag: het veld gooide hem weg, en dan werd 18,5 het getal 185 (26 dec 2026).
  await page.fill('input[name=doseG]', '');
  await page.locator('input[name=doseG]').pressSequentially('18,5');
  assert.equal(await page.inputValue('input[name=doseG]'), '18,5');
  assert.equal(await page.locator('[role=alert]').count(), 0);
  await page.fill('input[name=doseG]', '');
  await page.click('button:has-text("Opslaan")');
  await page.waitForSelector('h1:has-text("Opgeslagen")');
  await page.click('a:has-text("Volgende kop")');
  await page.click('summary:has-text("Waarom dit recept")');
  await page.waitForSelector('.reasons');
  const reasons = await page.locator('.reasons').innerText();
  assert.match(reasons, /sterker/i, 'het oordeel "iets slap" werkt door in het advies');
  assert.deepEqual(errors, []);
  await page.close();
});

// Review 17 nov 2026, D2: op de telefoon staan de knoppen van Proeven onderaan het scherm, ook bij een korte stap.
test('proeven op de telefoon: de knoppen staan onderaan; op een breed scherm direct onder de stap', async () => {
  const phone = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  await brewToEnd(phone, app.base, 'Duimzak');
  await phone.waitForTimeout(200);
  const p = await phone.evaluate(() => ({ bottom: document.querySelector('.pactions').getBoundingClientRect().bottom, vh: innerHeight }));
  assert.ok(p.vh - p.bottom <= 24, `knoppen onderaan (${Math.round(p.vh - p.bottom)} px van de onderrand)`);
  await phone.close();
  const wide = await app.browser.newPage({ viewport: { width: 1180, height: 820 } });
  await brewToEnd(wide, app.base, 'Breedzak');
  await wide.waitForTimeout(200);
  const w = await wide.evaluate(() => ({ bottom: document.querySelector('.pactions').getBoundingClientRect().bottom, vh: innerHeight }));
  assert.ok(w.vh - w.bottom > 200, 'op een breed scherm niet naar de onderrand geduwd');
  await wide.close();
});

// Verbeterronde 28 nov 2026, U8: vanaf de tweede stap kun je opslaan; wat je overslaat blijft leeg.
test('proeven: vroeg opslaan na de sterkte; de rest blijft leeg en het logboek toont de sterkte', async () => {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await brewToEnd(page, app.base, 'Snelzak');
  const save = page.locator('.pactions button:text-is("Opslaan")');
  assert.equal(await save.count(), 0, 'op de eerste stap nog geen Opslaan');
  await page.click('button.choice:has-text("Precies goed")');
  await page.click('button:has-text("Volgende")');
  assert.equal(await save.count(), 1, 'vanaf de tweede stap wel');
  // Alle knoppen passen naast elkaar op een telefoon.
  const boxes = await page.locator('.pactions .btn').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top]; }));
  assert.equal(boxes.length, 3);
  assert.ok(boxes.every(([l, r]) => l >= 0 && r <= 390), JSON.stringify(boxes));
  assert.ok(new Set(boxes.map(b => Math.round(b[2]))).size === 1, 'op één rij');
  await save.click();
  await page.waitForSelector('h1:text-is("Opgeslagen")');
  await page.click('a:has-text("Logboek")');
  await page.waitForSelector('.item:has-text("Precies goed")');
  assert.deepEqual(errors, []);
  await page.close();
});

// Verbeterronde 28 nov 2026, D6 en U7.
test('sterkte op een telefoon: vijf keuzes onder elkaar over de hele breedte, elk op één regel; breed blijft het een rij', async () => {
  const page = await app.browser.newPage({ viewport: { width: 390, height: 844 } });
  await brewToEnd(page, app.base, 'Schaalzak');
  const boxes = () => page.locator('.choices.scale .choice').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, lines: Math.round(r.height / parseFloat(getComputedStyle(e).lineHeight)) }; }));
  const phone = await boxes();
  assert.equal(phone.length, 5);
  assert.equal(new Set(phone.map(b => Math.round(b.x))).size, 1, 'onder elkaar');
  assert.ok(phone.every(b => b.w > 300), 'over de hele breedte');
  assert.ok(phone.every(b => b.h >= 44 && b.h < 70), 'groot genoeg om te tikken, en één regel tekst');
  for (let i = 1; i < 5; i++) assert.ok(phone[i].y > phone[i - 1].y, 'van slap naar sterk');
  assert.ok((await page.locator('.choices.scale .choice').first().innerText()).includes('Veel te slap'));
  await page.setViewportSize({ width: 1024, height: 800 });
  const wide = await boxes();
  assert.equal(new Set(wide.map(b => Math.round(b.y))).size, 1, 'breed: op één rij');
  // U7: de tegel op de zak zegt "branddatum onbekend" (was "branding onbekend", vlak onder de branding "Licht").
  await page.goto(app.base + '#/zakken');
  await page.click('.item:has-text("Schaalzak")');
  await page.waitForSelector('.detail .numbers');
  const tiles = await page.locator('.detail .numbers').innerText();
  assert.match(tiles, /branddatum onbekend/i);
  assert.doesNotMatch(tiles, /branding onbekend/i);
  await page.close();
});
