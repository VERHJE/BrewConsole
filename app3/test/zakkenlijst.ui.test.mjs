// De plank bij Koffie sorteren en filteren; zoeken en de rest van het scherm staan in koffie.ui.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open as openPage, addBean, closeSheet, violations } from './helpers.mjs';
import { seedLog, SEED_BEAN } from './seed.ts';

let app, json;
before(async () => { app = await startApp(); json = (await seedLog(8, { bagSizeG: '100' })).json; });
after(async () => { await app.close(); });

/** Vier zakken: de zak uit het logboek (bijna op, zonder datum), Alfa (3 dagen oud), Charlie (60 dagen) en Bravo (zonder datum). */
async function open() {
  const p = await openPage(app, '#/zakken', { json, at: '2026-10-10T08:00:00Z' });
  for (const [name, roastDate] of [['Alfa', '2026-10-07'], ['Charlie', '2026-08-11'], ['Bravo', '']]) await addBean(p.page, app.base, name, roastDate ? { roastDate } : {});
  await p.page.goto(app.base + '#/zakken');
  await p.page.waitForSelector('.n-koffie');
  return p;
}
const names = page => page.locator('.n-koffie .n-open .n-naam, .n-schap b').allInnerTexts().then(a => a.map(t => t.replace(/^★\s*/, '').trim()));
const count = (page, n) => page.waitForFunction(n => document.querySelectorAll('.n-koffie .n-open, .n-schap a').length === n, n);
const filter = page => page.click('.n-zoekrij button:has-text("Filter")');
/** Eén keuze in het blad Sorteren en filteren. */
const set = async (page, { sort, only }) => { await filter(page); if (sort) await page.selectOption('select[name=sorteer]', sort); if (only) await page.click(`.n-blad button:text-is("${only}")`); await closeSheet(page); };

test('sorteren en filteren: het blijft na herladen, het aantal staat erbij, en Toon alles wist het', async () => {
  const { page, close } = await open();
  // De zak van Vandaag ligt altijd groot vooraan (eigen plek); de plank eronder volgt de volgorde.
  const shelf = async sort => { await set(page, { sort }); return page.locator('.n-schap b').allInnerTexts(); };
  const big = (await page.locator('.n-open .n-naam').innerText()).trim(), order = l => l.filter(n => n !== big);
  assert.deepEqual(await shelf('naam'), order(['Alfa', 'Bravo', 'Charlie', SEED_BEAN]));
  const fresh = await shelf('vers');
  assert.ok(!fresh.includes('Alfa') || fresh[0] === 'Alfa', fresh.join());
  assert.ok(fresh.indexOf('Charlie') < fresh.indexOf('Bravo') || big === 'Bravo', 'zonder datum achteraan');
  await set(page, { sort: 'gezet', only: 'Bijna op' });
  await count(page, 1);
  assert.deepEqual(await names(page), [SEED_BEAN]);
  assert.match(await page.locator('.n-koffie [role=status]').innerText(), /1 van 4 zakken/);
  await set(page, { only: 'Vers (tot 3 weken)' });
  await page.waitForSelector('.n-leeg:has-text("Geen zak past bij deze filters")');
  await page.reload();
  await page.waitForSelector('.n-koffie .n-leeg');
  assert.equal(await page.locator('.n-tel').innerText(), '3', 'de volgorde en twee filters blijven na herladen');
  await filter(page);
  assert.equal(await page.inputValue('select[name=sorteer]'), 'gezet');
  assert.equal(await page.locator('.n-blad .n-keuze [aria-pressed=true]').count(), 2);
  assert.deepEqual(await violations(page), []);
  await closeSheet(page);
  await page.click('button:text-is("Toon alles")');
  await count(page, 4);
  await filter(page);
  assert.equal(await page.inputValue('select[name=sorteer]'), 'standaard');
  await close();
});

test('favorieten staan eerst, en Vers vindt de zak van drie dagen oud', async () => {
  const { page, close } = await open();
  await page.click('.n-koffie a:has-text("Charlie")');
  await page.click('.n-zak button[aria-label=Favoriet]');
  await page.goto(app.base + '#/zakken');
  await page.waitForSelector('.n-fav');
  const shelf = await page.locator('.n-schap b').allInnerTexts(), big = await page.locator('.n-open .n-naam').innerText();
  assert.ok(big.includes('Charlie') || shelf[0].includes('Charlie'), shelf.join());
  await set(page, { only: 'Favorieten' });
  await count(page, 1);
  await set(page, { only: 'Favorieten' });
  await set(page, { only: 'Vers (tot 3 weken)' });
  await count(page, 1);
  assert.deepEqual(await names(page), ['Alfa']);
  await close();
});
