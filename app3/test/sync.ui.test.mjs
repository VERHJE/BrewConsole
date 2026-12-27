// Synchroniseren tussen twee toestellen, met een echte (lokale) server.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open, addBean, choosePhoto, photoShown } from './helpers.mjs';
import { connect, SLOW, startSync } from './sync-server.mjs';
import { seedLog } from './seed.ts';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error(`te lang gewacht op: ${what}`); };
const row = page => page.locator('.n-lijst a[href="#/meer/sync"]');

describe('synchroniseren', { concurrency: 2 }, () => {
  test('automatisch: een nieuwe zak gaat vanzelf naar de server, en een ander toestel haalt hem op bij openen', async () => {
    const sync = await startSync(), blocks = async () => (await sync.store.list(null, 500)).ids.length;
    const [a, b] = await Promise.all([open(app, '#/zakken'), open(app, '#/zakken')]);
    await a.page.clock.install(); // de rustpauze van 15 s wordt hieronder vooruitgespoeld
    // A verbindt eerst en voegt pas daarna een zak toe: die kan alleen automatisch op de server komen.
    await connect(a.page, app.base, sync.url);
    await a.page.waitForSelector('.banner:has-text("Gelukt")', SLOW);
    assert.match(await a.page.locator('#main').innerText(), /Synchroniseert vanzelf/);
    const n0 = await blocks();
    await addBean(a.page, app.base, 'Autozak');
    await a.page.clock.fastForward(14_000);
    await new Promise(r => setTimeout(r, 500));
    assert.equal(await blocks(), n0, 'binnen de rustpauze nog niets verstuurd');
    await a.page.clock.fastForward(2_000);
    await until(async () => (await blocks()) > n0, 'het blok van A');
    // B verbindt en heeft de zak van A, zonder dat A op de knop drukte.
    await connect(b.page, app.base, sync.url);
    await b.page.waitForSelector('.banner:has-text("Gelukt")', SLOW);
    await b.page.goto(app.base + '#/zakken');
    await b.page.waitForSelector('.n-koffie :text("Autozak")');
    // A voegt nog een zak toe; B haalt hem op door de app opnieuw te openen.
    const n1 = await blocks();
    await addBean(a.page, app.base, 'Tweede autozak');
    await a.page.clock.fastForward(16_000);
    await until(async () => (await blocks()) > n1, 'het tweede blok van A');
    await b.page.reload();
    await b.page.waitForSelector('.n-koffie :text("Tweede autozak")', SLOW);
    // Inzicht zegt hoe het ervoor staat.
    await b.page.goto(app.base + '#/meer');
    await b.page.waitForFunction(() => /gelijk, vandaag/.test(document.querySelector('.n-lijst a[href="#/meer/sync"]')?.textContent ?? ''));
    await a.close(); await b.close(); sync.close();
  });

  test('foto’s: maken, ophalen op het andere toestel, en verwijderen', async () => {
    const sync = await startSync();
    const [a, b] = await Promise.all([open(app, '#/zakken/nieuw'), open(app, '#/zakken')]);
    await a.page.fill('input[name=name]', 'Syncfotozak');
    await choosePhoto(a.page, 'sync');
    await a.page.waitForSelector('text=Foto klaar');
    await a.page.click('button:text-is("Opslaan")');
    await photoShown(a.page, '.n-zak .n-foto img.photo');
    await connect(a.page, app.base, sync.url);
    await a.page.waitForSelector('.banner:has-text("Foto’s: 1 verstuurd")', SLOW);
    await connect(b.page, app.base, sync.url);
    await b.page.waitForSelector('.banner:has-text("Foto’s: 1 opgehaald")', SLOW);
    await b.page.goto(app.base + '#/zakken');
    await photoShown(b.page, '.n-koffie img.photo');
    // A verwijdert de foto en synchroniseert; B volgt.
    await a.page.goto(app.base + '#/zakken');
    await a.page.click('a.n-open');
    await a.page.click('a:text-is("Bewerken")');
    await a.page.click('button:has-text("Foto verwijderen")');
    await a.page.click('button:text-is("Opslaan")');
    await a.page.waitForSelector('.n-zak .n-foto .bagart.label');
    await a.page.goto(app.base + '#/meer/sync');
    await a.page.click('button:text-is("Nu synchroniseren")');
    await a.page.waitForSelector('.banner:has-text("Foto’s: 1 verstuurd")', SLOW);
    await b.page.goto(app.base + '#/meer/sync');
    await b.page.click('button:text-is("Nu synchroniseren")');
    await b.page.waitForSelector('.banner:has-text("Foto’s: 1 verwijderd")', SLOW);
    await b.page.goto(app.base + '#/zakken');
    await b.page.waitForSelector('.n-koffie .bagart.label');
    assert.equal(await b.page.locator('img.photo').count(), 0);
    await a.close(); await b.close(); sync.close();
  });

  test('een typefout in de wachtwoordzin verbindt niet, en een blok dat dicht blijft staat op het scherm', async () => {
    const sync = await startSync();
    const { page, close } = await open(app, '#/zakken', { json: (await seedLog(1)).json });
    await connect(page, app.base, sync.url);
    await page.waitForSelector('.banner:has-text("Gelukt")', SLOW);
    const n = sync.store.blocks.size;
    const other = await open(app, '#/zakken', { json: (await seedLog(2)).json });
    await connect(other.page, app.base, sync.url, 'corect paard batterij');
    await other.page.waitForSelector('.banner:has-text("Controleer de wachtwoordzin")', SLOW);
    assert.match(await other.page.locator('.syncstatus').innerText(), /Niet verbonden/);
    assert.equal(sync.store.blocks.size, n, 'niets op de server gezet');
    await other.close();
    // Een blok van een andere sleutel: gemeld, ook na een automatische synchronisatie.
    await sync.store.put('blk-oud-00000001', 'een restje');
    await page.click('button:text-is("Nu synchroniseren")');
    await page.waitForSelector('.banner:has-text("Eén blok op de server is niet te openen")', SLOW);
    await page.reload();
    await page.waitForSelector('.sync-unreadable:has-text("andere wachtwoordzin")', SLOW);
    await page.goto(app.base + '#/meer');
    await page.waitForFunction(() => /niet alles is te openen/.test(document.querySelector('.n-lijst a[href="#/meer/sync"]')?.textContent ?? ''));
    await close(); sync.close();
  });

  test('Verbinden kan pas als alles is ingevuld; een onveilig adres geeft uitleg', async () => {
    const { page, close } = await open(app, '#/meer');
    assert.equal(await row(page).count(), 1);
    await row(page).click();
    await page.waitForSelector('button:text-is("Verbinden")');
    assert.equal(await page.locator('button:text-is("Verbinden")').isDisabled(), true);
    await connect(page, app.base, 'http://evil.example');
    await page.waitForSelector('.banner:has-text("https://")');
    await close();
  });
});
