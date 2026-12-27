// De app openen: opstartplaatjes en iconen van iOS, kleuren en letters, de statusbalk vrij, en snel van scherm wisselen.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startApp, open, start } from './helpers.mjs';
import { seedLog } from './seed.ts';
import { opstartPlaatjes } from '../../scripts/opstartscherm-maten.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ONYX = '#0f0e0d', ONYX_RGB = 'rgb(15, 14, 13)';
let app, json;
before(async () => { app = await startApp(); json = (await seedLog(2)).json; });
after(async () => { await app.close(); });

describe('de app openen', { concurrency: 4 }, () => {
  test('het menu: drie schermen, elk met zijn eigen titel, en niets in de console', async () => {
    const { page, close } = await open(app, ''), errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    assert.deepEqual(await page.locator('.n-menu a').allInnerTexts(), ['Vandaag', 'Koffie', 'Inzicht']);
    for (const [name, sel] of [['Koffie', '.n-koffie h1:text-is("Koffie")'], ['Inzicht', '.n-inzicht h1:text-is("Inzicht")'], ['Vandaag', '.welkom h1']]) {
      await page.click(`.n-menu a:text-is("${name}")`);
      await page.waitForSelector(sel);
      assert.equal(await page.locator('.n-menu [aria-current=page]').innerText(), name);
    }
    assert.deepEqual(errors, []);
    await close();
  });

  test('opstartschermen: elk plaatje bestaat in de juiste pixelmaat, blijft klein en heeft een link met de exacte schermmaat', () => {
    const html = fs.readFileSync(path.join(ROOT, 'app3/index.html'), 'utf8'), pictures = opstartPlaatjes(), media = new Set();
    assert.ok(pictures.length >= 20);
    for (const p of pictures) {
      const file = path.join(ROOT, 'icons', p.file);
      assert.ok(fs.existsSync(file), `${p.file} ontbreekt (node scripts/maak-opstartschermen.mjs)`);
      const b = fs.readFileSync(file);
      assert.equal(b.subarray(1, 4).toString(), 'PNG');
      assert.equal(b.readUInt32BE(16), p.w, `${p.file}: breedte`);
      assert.equal(b.readUInt32BE(20), p.h, `${p.file}: hoogte`);
      assert.ok(b.length < 250_000, `${p.file} is ${Math.round(b.length / 1024)} kB`);
      assert.ok(html.includes(`href="icons/${p.file}" media="${p.media}"`), `index.html mist de link voor ${p.file}`);
      assert.equal(media.has(p.media), false, `dubbele mediaquery ${p.media}`); media.add(p.media);
    }
    assert.ok(pictures.some(p => p.w === 1170 && p.h === 2532), 'de maat 390 x 844 punten, drievoudig, staat erbij');
  });

  test('het opstartplaatje en het eerste scherm lopen in elkaar over: zelfde ondergrond, en daarna de app', async () => {
    const { page, close } = await open(app, '#/zetten', { init: () => {
      // Vangt het allereerste scherm, voordat de app het vervangt.
      new MutationObserver((_, o) => { const b = document.querySelector('.boot'); if (b) { o.disconnect(); window.__boot = b.innerText || b.textContent; } }).observe(document, { childList: true, subtree: true });
    } });
    assert.match(await page.evaluate(() => window.__boot), /Brew Console/);
    assert.equal(await page.locator('.boot').count(), 0, 'het eerste scherm maakt plaats voor de app');
    const corner = await page.evaluate(async url => {
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      return [...x.getImageData(2, img.height - 3, 1, 1).data].slice(0, 3);
    }, app.base + 'icons/splash/splash-1170x2532.png');
    const ground = ONYX_RGB.match(/\d+/g).map(Number);
    assert.ok(corner.every((v, i) => Math.abs(v - ground[i]) <= 1), `hoek van het plaatje: ${corner.join()}`);
    await close();
  });

  test('één thema, op een licht en een donker toestel: onyx tot achter de statusbalk, met eigen letters', async () => {
    for (const colorScheme of ['light', 'dark']) {
      const { page, close } = await open(app, '#/meer', { colorScheme });
      for (const [n, v] of [['apple-mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-status-bar-style', 'black-translucent'], ['theme-color', ONYX]]) assert.equal(await page.locator(`meta[name="${n}"]`).getAttribute('content'), v, n);
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), ONYX_RGB, colorScheme);
      await page.evaluate(() => document.fonts.ready);
      const fonts = await page.evaluate(() => [getComputedStyle(document.querySelector('h1')).fontFamily, getComputedStyle(document.body).fontFamily, document.fonts.check('24px Marcellus'), document.fonts.check('500 16px "Hanken Grotesk"')]);
      assert.match(fonts[0], /^Marcellus/); assert.match(fonts[1], /^"Hanken Grotesk"/); assert.deepEqual(fonts.slice(2), [true, true]);
      await close();
    }
  });

  test('publicatie: licenties naast de letters, opstartplaatjes en iconen niet in de voorraad van de service worker', async () => {
    const { page, close } = await open(app, '#/meer'), get = async f => { const r = await page.request.get(app.base + f); return [r.status(), await r.text()]; };
    const files = await page.evaluate(() => [...new Set([...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r instanceof CSSFontFaceRule).map(r => /url\("?([^")]+)/.exec(r.cssText)[1]))]);
    assert.ok(files.length >= 2);
    for (const f of files) assert.equal((await get(f))[0], 200, f);
    for (const f of ['fonts/Marcellus-OFL.txt', 'fonts/HankenGrotesk-OFL.txt']) assert.match((await get(f))[1], /SIL Open Font License/i, f);
    assert.equal((await get('icons/splash/splash-1170x2532.png'))[0], 200);
    assert.doesNotMatch((await get('sw.js'))[1], /"icons\/|icons\/splash/, 'het toestel haalt ze zelf op (audit 15 nov, P3-02)');
    await close();
  });

  test('app-iconen: juiste pixelmaat, ondoorzichtig (iOS maakt doorzichtige hoeken zwart) en het manifest verwijst ernaar', async () => {
    const want = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };
    for (const [f, px] of Object.entries(want)) {
      const b = fs.readFileSync(path.join(ROOT, 'icons', f));
      assert.equal(b.subarray(1, 4).toString(), 'PNG', f);
      assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [px, px], f);
    }
    const bron = fs.readFileSync(path.join(ROOT, 'assets/icoon-bron-1024.png'));
    assert.deepEqual([bron.readUInt32BE(16), bron.readUInt32BE(20)], [1024, 1024]);
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'app3/manifest.webmanifest'), 'utf8'));
    for (const i of manifest.icons) assert.ok(fs.existsSync(path.join(ROOT, 'app3', i.src.startsWith('icons/') ? '../' + i.src : i.src)), i.src);
    assert.ok(manifest.icons.some(i => i.purpose === 'maskable' && i.src === 'icons/icon-512.png'), 'maskable gebruikt hetzelfde 512-bestand');
    assert.deepEqual([manifest.background_color, manifest.theme_color], [ONYX, ONYX]);
    const { page, close } = await open(app, '#/meer');
    assert.equal((await page.request.get(app.base + 'icons/icon-maskable-512.png')).status(), 404, 'geen apart maskable-bestand');
    for (const f of Object.keys(want)) {
      const alphas = await page.evaluate(async url => {
        const img = new Image(); img.src = url; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const a = (px, py) => x.getImageData(px, py, 1, 1).data[3];
        return [a(0, 0), a(img.width - 1, 0), a(0, img.height - 1), a(img.width - 1, img.height - 1), a(img.width >> 1, img.height >> 1)];
      }, app.base + 'icons/' + f);
      assert.deepEqual(alphas, [255, 255, 255, 255, 255], `${f} heeft doorzichtige delen`);
    }
    await close();
  });

  // iPhone met Dynamic Island: met viewport-fit=cover loopt de pagina onder de statusbalk en de streep onderin.
  test('veilige zone: titels blijven onder de statusbalk en knoppen boven de streep onderin', async () => {
    const { page, close } = await open(app, '#/zetten', { json, at: '2026-10-10T08:00:00Z', viewport: { width: 393, height: 852 }, wait: '.n-toneel.klaar' });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
    const bean = (await page.locator('.n-kop a').first().getAttribute('href')), bad = [];
    const check = async name => {
      await page.waitForTimeout(80);
      const m = await page.evaluate(() => ({
        top: Math.min(...[...document.querySelectorAll('#main h1, #main a, #main button, .n-getal')].map(e => e.getBoundingClientRect()).filter(r => r.width && r.bottom > 0).map(r => r.top)),
        low: Math.max(...[...document.querySelectorAll('.n-menu, .n-timer .n-voet button')].map(e => e.getBoundingClientRect().bottom), 0), h: innerHeight
      }));
      if (m.top < 59) bad.push(`${name}: iets begint op ${Math.round(m.top)} px`);
      if (m.low > m.h - 20) bad.push(`${name}: onderste knop eindigt op ${Math.round(m.low)} van ${m.h} px`);
    };
    await check('Vandaag');
    for (const h of [bean, '#/zakken', '#/zakken/nieuw', '#/logboek', '#/meer', '#/meer/water', '#/meer/sync']) {
      await page.goto(app.base + h); await page.waitForSelector('#main h1'); await page.evaluate(() => scrollTo(0, 0)); await check(h);
    }
    await page.goto(app.base + '#/zetten'); await start(page); await check('timer');
    assert.deepEqual(bad, []);
    await close();
  });

  // Overgangen (View Transitions): snel achter elkaar navigeren laat de browser ze overslaan. Dat mag geen fout geven.
  test('snel wisselen tussen schermen: geen fouten, het laatste scherm staat er', async () => {
    const { page, close } = await open(app, '#/zetten', { json, reducedMotion: 'no-preference' });
    await page.evaluate(async () => {
      for (const h of ['#/zakken', '#/logboek', '#/meer', '#/meer/gegevens', '#/zakken', '#/logboek', '#/meer/water', '#/zetten', '#/logboek']) { location.hash = h; await new Promise(r => setTimeout(r, 15)); }
    });
    await page.waitForSelector('.n-logboek .n-koppen a');
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#main h1').innerText(), 'Koffie');
    await close();
  });

  test('het adres wisselt meteen na het eerste tekenen: de app volgt', async () => {
    const { page, close } = await open(app, '#/meer/gegevens', { wait: 'input[name=name]', init: () => {
      new MutationObserver((_, o) => { if (document.querySelector('h1')) { o.disconnect(); location.hash = '#/zakken/nieuw'; } }).observe(document, { childList: true, subtree: true });
    } });
    assert.match(page.url(), /#\/zakken\/nieuw$/);
    await close();
  });
});
