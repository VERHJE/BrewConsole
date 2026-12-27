// Eén zak: toevoegen (plakken, foto, QR), de branddatum, een nieuwe zak van dezelfde koffie, en wat de zak over zichzelf vertelt.
// De plank en de rest van de zak staan in koffie.ui.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { startApp, open, addBean, violations, tooWide, choosePhoto, photoShown, closeSheet } from './helpers.mjs';
import { seedLog, SEED_BEAN } from './seed.ts';

let app, seed;
before(async () => { [app, seed] = await Promise.all([startApp(), seedLog(8)]); });
after(async () => { await app.close(); });

const beanOf = s => '#/zakken/' + encodeURIComponent(s.events.find(e => e.kind === 'bean.upsert').data.beanId);
/** De zak uit een voorbeeldlogboek, vlak na de laatste kop. */
const bag = (s, rest = {}) => open(app, beanOf(s), { json: s.json, at: '2026-10-10T08:00:00Z', wait: '.n-zak h1', ...rest });
const row = (page, label) => page.locator(`.n-lijst li:has-text("${label}") > *`);
const sheet = async (page, label) => { await row(page, label).click(); await page.waitForSelector('.n-blad'); return page.locator('.n-blad').innerText(); };
const save = page => page.click('button:text-is("Opslaan")');
const KENYA = 'Name: Kenia Kiambu\nOrigin: Kenya\nProcess: Washed\nRoast: Light';

describe('zak', { concurrency: 4 }, () => {
  test('toevoegen: tekst plakken, controleren, opslaan en herladen; lege velden blijven dicht tot ze iets bevatten', async () => {
    const { page, close } = await open(app, '#/zakken/nieuw');
    assert.equal(await page.locator('details.fold[open]').count(), 0);
    assert.equal(await page.locator('input[name=region]').isVisible(), false);
    assert.equal(await page.locator('input[name=roastDate]').isVisible() && await page.locator('input[name=bagSizeG]').isVisible(), true);
    assert.equal(await page.locator('button:text-is("Herken velden")').isDisabled(), true, 'nog niets geplakt');
    await page.fill('textarea[name=paste]', 'Finca La Esperanza\nColombia, Huila\nVariety: Caturra\nProcess: Washed\nRoast: Light\nRoasted on: 2026-10-20\nNotes: jasmine, peach, black tea\n250g');
    await page.click('button:text-is("Herken velden")');
    assert.equal(await page.inputValue('input[name=country]'), 'Colombia');
    assert.equal(await page.inputValue('select[name=roastLevel]'), 'light');
    assert.equal(await page.inputValue('input[name=bagSizeG]'), '250');
    assert.equal(await page.locator('select[name=roastLevel]').isVisible() && await page.locator('input[name=notes]').isVisible(), true, 'herkende velden staan open');
    assert.ok((await page.locator('.badge').allInnerTexts()).some(t => t.includes('geplakte tekst')));
    await page.fill('input[name=name]', 'Esperanza');
    assert.ok((await page.locator('.badge.user').allInnerTexts()).some(t => t.includes('door jou')));
    // Een open groep gaat niet onder je vingers dicht als je alles weer leegmaakt.
    await page.fill('input[name=notes]', '');
    assert.equal(await page.locator('input[name=notes]').isVisible(), true);
    assert.deepEqual(await violations(page), []);
    await save(page);
    await page.waitForSelector('.n-zak h1:text-is("Esperanza")');
    await page.reload();
    await page.waitForSelector('.n-zak h1:text-is("Esperanza")');
    assert.match(await page.locator('.n-zakkop').innerText(), /Colombia, gewassen/);
    await close();
  });

  test('toevoegen: zonder naam een melding en niets opgeslagen; bij een bekende naam een verwijzing', async () => {
    const { page, close } = await open(app, '#/zakken/nieuw', { json: seed.json });
    await save(page);
    await page.waitForSelector('[role=alert]:has-text("naam")');
    assert.match(page.url(), /#\/zakken\/nieuw$/);
    assert.equal(await page.locator('.banner:has-text("Er is al een zak")').count(), 0);
    await page.fill('input[name=name]', SEED_BEAN.toUpperCase());
    await page.waitForSelector('.banner:has-text("Er is al een zak")');
    await close();
  });

  // Review 17 nov 2026, U3: één fotoknop; de QR-code in de zakfoto vult alleen lege velden, de foto wordt de zakfoto.
  test('één fotoknop: een QR-code op de foto vult lege velden aan en laat staan wat je typte', async () => {
    const { page, close } = await open(app, '#/zakken/nieuw');
    assert.equal(await page.locator('input[type=file]').count(), 1);
    await page.fill('input[name=name]', 'Mijn eigen naam');
    await choosePhoto(page, KENYA);
    await page.waitForSelector('text=QR-code gelezen');
    assert.equal(await page.inputValue('input[name=name]'), 'Mijn eigen naam');
    assert.equal(await page.inputValue('input[name=country]'), 'Kenia');
    assert.equal(await page.inputValue('select[name=process]'), 'washed');
    assert.ok((await page.locator('.badge').allInnerTexts()).some(t => t.includes('QR')));
    await save(page);
    await photoShown(page, '.n-zak .n-foto img.photo');
    // Bij bewerken zoekt de app niet naar een QR-code: velden blijven zoals ze zijn.
    await page.click('a:text-is("Bewerken")');
    await page.fill('input[name=country]', '');
    await choosePhoto(page, KENYA);
    await page.waitForSelector('text=Foto klaar');
    assert.equal(await page.inputValue('input[name=country]'), '');
    await close();
  });

  // Review 17 nov 2026: een foto die niet opgeslagen kon worden, viel stil weg.
  test('kan de foto niet opgeslagen worden, dan staat de zak er wel, met één keer een melding', async () => {
    const { page, close } = await open(app, '#/zakken/nieuw', { init: () => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) { if (this.name === 'photos') throw new DOMException('Error preparing Blob/File data', 'UnknownError'); return put.apply(this, args); };
    } });
    await page.fill('input[name=name]', 'Zak zonder foto');
    await page.setInputFiles('input[name=photo]', { name: 'zak.png', mimeType: 'image/png', buffer: await QRCode.toBuffer('foto', { margin: 4, scale: 12 }) });
    await page.waitForSelector('text=Foto klaar');
    await save(page);
    await page.waitForSelector('.n-zak h1:text-is("Zak zonder foto")');
    assert.match(await page.locator('.n-let[role=alert]').innerText(), /De zak is opgeslagen, maar de foto niet/);
    assert.equal(await page.locator('img.photo').count(), 0);
    await page.goto(app.base + '#/zakken'); await page.click('a.n-open'); await page.waitForSelector('.n-zak h1');
    assert.equal(await page.locator('.n-let[role=alert]').count(), 0);
    await close();
  });

  test('zonder foto een etiket: hoogtelijnen, in het groot ook de branding; voor een schermlezer alleen versiering', async () => {
    const { page, close } = await bag(seed);
    assert.ok(await page.locator('.n-zakkop .bagart.label .l-topo path').count() > 0);
    await page.click('.n-zakkop button.n-foto');
    const big = page.locator('.n-blad .bagart.label.large');
    await big.waitFor();
    assert.match(await big.locator('.l-roast').textContent(), /licht/i);
    assert.equal(await big.locator('.l-beans i.on').count(), 1, 'licht = één gevuld boontje');
    assert.equal(await big.getAttribute('aria-hidden'), 'true');
    await close();
  });

  test('branddatum ontbreekt: gevraagd op Vandaag en bij de zak, meteen naar het veld, en uit te zetten', async () => {
    const s = await seedLog(2);
    const { page, close } = await bag(s);
    await page.goto(app.base + '#/zetten');
    await page.waitForSelector('.n-kop a:text-is("branddatum invullen")');
    await page.goto(app.base + beanOf(s));
    await page.waitForSelector('.n-vraagt:has-text("Geen branddatum.")');
    assert.deepEqual(await violations(page), []);
    await page.click('.n-vraagt a:text-is("Invullen")');
    await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'roastDate');
    await page.fill('input[name=roastDate]', '2026-10-01');
    await save(page);
    await page.waitForSelector('.n-zakkop:has-text("9 dagen na branding")');
    assert.equal(await page.locator('.n-vraagt').count(), 0);
    await close();

    const other = await bag(s);
    await other.page.click('.n-vraagt button:text-is("Staat er niet op")');
    await other.page.waitForSelector('.n-vraagt', { state: 'detached' });
    await other.page.goto(app.base + '#/zetten');
    await other.page.waitForSelector('.n-vandaag h1');
    assert.equal(await other.page.locator('a:text-is("branddatum invullen")').count(), 0);
    await other.close();
  });

  test('vlak na middernacht: de leeftijd van de koffie hoort bij de dag op je telefoon', async () => {
    // 00:30 op 11 oktober in Nederland; in UTC is het dan nog de 10e.
    const { page, close } = await bag(await seedLog(1, { roastDate: '2026-09-25' }), { at: '2026-10-10T22:30:00Z' });
    assert.match(await page.locator('.n-zakkop').innerText(), /16 dagen na branding/);
    await close();
  });

  // Review 6 dec 2026, stap 5: de leeftijd van de koffie is informatie met bron, geen regel.
  test('versheid: wat de bron na drie weken zegt, met links; zonder branddatum staat het er niet', async () => {
    const { page, close } = await bag(await seedLog(2, { roastDate: '2026-09-20' }), { at: '2026-12-07T08:00:00Z' });
    assert.match(await page.locator('.n-zakkop').innerText(), /78 dagen na branding/);
    assert.match(await row(page, 'Versheid').innerText(), /na 3 weken/);
    const text = await sheet(page, 'Versheid');
    assert.match(text, /Volgens de SCA geldt koffie tot ongeveer drie weken na branding als vers\./);
    assert.match(text, /De app past het recept niet aan op de leeftijd van de koffie/);
    const links = await page.locator('.n-blad a.n-bron').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')]));
    assert.ok(links.length >= 2 && links.every(([h, t, r]) => h.startsWith('https://') && t === '_blank' && r.includes('noopener')), JSON.stringify(links));
    assert.deepEqual(await violations(page), []);
    await close();
    const none = await bag(seed);
    assert.equal(await row(none.page, 'Versheid').count(), 0);
    await none.close();
  });

  test('bijna op: Opnieuw kopen met het adres van de winkel, zonder adres Nieuwe zak gekocht; een vreemd adres mag niet', async () => {
    const { page, close } = await bag(await seedLog(8, { bagSizeG: '100', shopUrl: 'https://brander.nl/zak' }));
    const link = page.locator('.n-vraagt:has-text("Bijna op.") a');
    assert.deepEqual([await link.getAttribute('href'), await link.getAttribute('target')], ['https://brander.nl/zak', '_blank']);
    assert.match(await link.getAttribute('rel'), /noopener/);
    assert.match(await link.innerText(), /^Opnieuw kopen/);
    await page.click('a:text-is("Bewerken")');
    assert.equal(await page.inputValue('input[name=shopUrl]'), 'https://brander.nl/zak');
    await page.fill('input[name=shopUrl]', 'javascript:alert(1)');
    await save(page);
    await page.waitForSelector('[role=alert]:has-text("webadres")');
    await page.fill('input[name=shopUrl]', '');
    await save(page);
    await page.waitForSelector('.n-vraagt:has-text("Bijna op.") a:text-is("Nieuwe zak gekocht")');
    assert.equal(await page.locator('a:has-text("Opnieuw kopen")').count(), 0);
    await close();
  });

  // Dezelfde koffie opnieuw gekocht (26 dec 2026).
  test('nieuwe zak gekocht: verse voorraad, een oude kop houdt zijn leeftijd, en weer weg te halen', async () => {
    const s = await seedLog(4, { bagSizeG: '250', roastDate: '2026-09-25' });
    const { page, close } = await bag(s, { viewport: { width: 375, height: 844 } });
    const facts = () => page.locator('.n-zakkop').innerText(), before = await facts();
    assert.equal(await row(page, 'Gekochte zakken').count(), 0, 'met één zak staat er geen lijst');
    await row(page, 'Nieuwe zak gekocht').click();
    await page.waitForSelector('h1:text-is("Nieuwe zak")');
    assert.equal(await page.inputValue('input[name=bagSizeG]'), '250', 'dezelfde maat staat klaar');
    assert.equal(await page.locator('select[name=fromCup] option').count(), 4, 'volgende kop en drie eerdere koppen');
    await page.fill('input[name=roastDate]', '2099-01-01');
    await page.click('button:text-is("Nieuwe zak openen")');
    await page.waitForSelector('.err:has-text("toekomst")');
    assert.deepEqual(await violations(page), []);
    await page.fill('input[name=roastDate]', '2026-10-03');
    await page.waitForSelector('.err', { state: 'detached' });
    await page.fill('input[name=bagSizeG]', '340');
    await page.click('button:text-is("Nieuwe zak openen")');
    await page.waitForSelector('.n-zakkop:has-text("340 g over")');
    await sheet(page, 'Gekochte zakken');
    assert.match(await page.locator('.bags li').first().innerText(), /Zak 2, nu open[\s\S]*3 okt 2026, 340\sg, 0 koppen/);
    assert.match(await page.locator('.bags li').nth(1).innerText(), /Zak 1[\s\S]*25 sep 2026, 250\sg, 4 koppen/);
    assert.equal(await tooWide(page), 0);
    assert.deepEqual(await violations(page), []);
    page.on('dialog', d => d.accept());
    await page.goto(app.base + '#/logboek/' + encodeURIComponent(s.events.find(e => e.kind === 'brew.plan').data.brewId));
    await page.waitForSelector('.n-eenkop');
    assert.match(await page.locator('.n-gezet .n-feiten').innerText(), /Koffie\s+6 dagen na branding/, 'de eerste kop: 25 sep tot 1 okt');
    await page.goto(app.base + beanOf(s));
    await page.waitForSelector('.n-zak h1');
    await sheet(page, 'Gekochte zakken');
    await page.click('button:text-is("Zak 2 weghalen")');
    await page.waitForFunction(t => document.querySelector('.n-zakkop').innerText === t, before);
    await close();
  });

  test('nieuwe zak: koppen die er al uit kwamen gaan mee', async () => {
    const { page, close } = await bag(await seedLog(4, { bagSizeG: '250', roastDate: '2026-09-25' }));
    await row(page, 'Nieuwe zak gekocht').click();
    await page.selectOption('select[name=fromCup]', { index: 2 });
    await page.fill('input[name=roastDate]', '2026-09-30');
    await page.click('button:text-is("Nieuwe zak openen")');
    await page.waitForSelector('.n-zak h1');
    await sheet(page, 'Gekochte zakken');
    for (const i of [0, 1]) assert.match(await page.locator('.bags li').nth(i).innerText(), /2 koppen/);
    await close();
  });

  test('een bekende koffie die op is toevoegen: verder bij Nieuwe zak, met wat je al invulde', async () => {
    const { page, close } = await bag(await seedLog(4, { bagSizeG: '250', roastDate: '2026-09-25' }));
    await row(page, 'Deze zak is op').click();
    await page.waitForSelector('a:text-is("Nieuwe zak van deze koffie")');
    await page.goto(app.base + '#/zakken/nieuw');
    await page.fill('input[name=name]', SEED_BEAN);
    await page.fill('input[name=roastDate]', '2026-10-05');
    await page.fill('input[name=bagSizeG]', '500');
    await page.click('.banner:has-text("bij Op") a:text-is("Nieuwe zak van deze koffie")');
    await page.waitForSelector('h1:text-is("Nieuwe zak")');
    assert.deepEqual([await page.inputValue('input[name=roastDate]'), await page.inputValue('input[name=bagSizeG]')], ['2026-10-05', '500']);
    await page.click('button:text-is("Nieuwe zak openen")');
    await page.waitForSelector('.n-zakkop:has-text("500 g over")');
    await page.goto(app.base + '#/zakken');
    await page.waitForSelector('a.n-open');
    assert.equal(await page.locator(`.n-koffie :text("${SEED_BEAN}")`).count(), 1, 'één zak, geen tweede met dezelfde naam');
    await close();
  });

  test('meer verloop: vier grafieken met uitleg, aan te wijzen met muis, vinger en toetsenbord, en als tabel', async () => {
    const { page, close } = await bag(seed);
    await sheet(page, 'Meer verloop');
    assert.deepEqual(await page.locator('.chart h3').allInnerTexts(), ['Koffie per kop', 'Klaar na', 'Sterkte-oordeel', 'Waardering']);
    const notes = await page.locator('.chart .chart-note').allInnerTexts();
    assert.equal(notes.length, 4);
    for (const [i, re] of [/^(Van \d+(,\d)? g naar|Steeds ongeveer)/, /^Laatste kop klaar na \d+:\d\d, gemiddeld/, /^Je vond de laatste 3 koppen/, /^Gemiddeld \d(,\d+)? van 5 over 8 koppen/].entries()) assert.match(notes[i], re);
    const last = page.locator('.chart').nth(3);
    assert.equal(await last.locator('circle.dot').count(), 8);
    assert.equal(await last.locator('path.line').count(), 1);
    await last.locator('circle.hit').nth(2).hover();
    assert.match(await last.locator('.tip').innerText(), /Kop 3/);
    await page.locator('.chart').nth(1).locator('circle.hit').first().focus();
    assert.match(await page.locator('.chart').nth(1).locator('.tip').innerText(), /Kop 1/);
    // Elk punt heeft een raakvlak van minstens 44 px, ook op een smalle telefoon (audit 15 nov, P3-03).
    for (const width of [390, 320, 1180]) {
      await page.setViewportSize({ width, height: 844 });
      // De grafiek tekent zich op ware grootte zodra hij zijn nieuwe breedte kent; dan pas meten.
      await page.waitForFunction(() => [...document.querySelectorAll('.chart > svg')].every(e => Math.abs(e.viewBox.baseVal.width - e.getBoundingClientRect().width) <= 1));
      const size = await page.locator('.chart circle.hit').evaluateAll(cs => Math.min(...cs.map(c => { const b = c.getBoundingClientRect(); return Math.min(b.width, b.height); })));
      assert.ok(size >= 44, `${width} px: kleinste raakvlak ${size.toFixed(1)} px`);
    }
    await last.locator('summary').click();
    assert.equal(await last.locator('tbody tr').count(), 8);
    assert.deepEqual(await violations(page), []);
    await closeSheet(page);
    assert.match(await sheet(page, 'Past bij je smaak'), /Verwachte waardering/);
    await close();
  });

  test('met één kop nog geen lijn, zonder koppen uitleg', async () => {
    const { page, close } = await bag(await seedLog(1));
    assert.match(await sheet(page, 'Meer verloop'), /Na twee koppen verschijnt hier een lijn/);
    assert.equal(await page.locator('path.line, .chart-note').count(), 0);
    await closeSheet(page);
    await addBean(page, app.base, 'Leegzak');
    assert.match(await page.locator('.n-leeg').innerText(), /Nog geen koppen met deze koffie/);
    assert.equal(await row(page, 'Meer verloop').count(), 0);
    assert.deepEqual(await violations(page), []);
    await close();
  });
});
