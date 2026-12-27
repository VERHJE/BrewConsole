// Water en back-up bij Instellingen. De timer staat in signalen.ui.test.mjs, synchroniseren in sync.ui.test.mjs, de rest van Inzicht in inzicht.ui.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, open as openPage, tooWide, violations } from './helpers.mjs';
import { seedLog } from './seed.ts';
import { BACKUP_V3 } from '../../engine3/test/fixtures.ts';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

const open = (screen, rest) => openPage(app, '#/meer/' + screen, rest);
const save = page => page.locator('button:text-is("Opslaan")');
const saved = async page => { await save(page).click(); await page.waitForSelector('.banner:has-text("Opgeslagen")'); };
const alk = async page => [await page.inputValue('input[name=hardness]'), await page.inputValue('input[name=alkalinity]'), await page.inputValue('select[name=alkunit]')];

describe('water en back-up', { concurrency: 4 }, () => {
  test('water: snelkeuze, verdunning, oordeel tegen de SCA-richtwaarde, opslaan en herladen', async () => {
    const { page, close } = await open('water');
    const result = () => page.locator('.resultcard').innerText();
    assert.equal(await save(page).isDisabled(), true, 'niets gewijzigd: geen opslaan');
    await page.click('.chip:has-text("Dunea")');
    assert.equal(await page.inputValue('input[name=hardness]'), '140');
    assert.equal(await page.inputValue('select[name=alkunit]'), 'HCO3');
    assert.match(await result(), /140 mg\/L[\s\S]*binnen de SCA-richtwaarde[\s\S]*139,4 mg\/L CaCO3[\s\S]*boven de SCA-richtwaarde/);
    await page.selectOption('select[name=dilution]', '1:1');
    assert.match(await result(), /70 mg\/L[\s\S]*binnen de SCA-richtwaarde[\s\S]*69,7 mg\/L CaCO3[\s\S]*binnen de SCA-richtwaarde/);
    await page.fill('input[name=hardness]', '-3');
    await page.waitForSelector('[role=alert]:has-text("hardheid")');
    assert.equal(await save(page).isDisabled(), true);
    await page.fill('input[name=hardness]', '140');
    await saved(page);
    await page.reload();
    await page.waitForSelector('h1:text-is("Water")');
    assert.equal(await page.inputValue('input[name=hardness]'), '140');
    assert.equal(await page.inputValue('select[name=dilution]'), '1:1');
    await close();
  });

  test('water (meetronde 26 dec): de eenheid van de alkaliniteit kies je zelf; zonder eenheid niet op te slaan', async () => {
    const { page, close } = await open('water', { viewport: { width: 320, height: 844 } });
    // Review 28 nov 2026, U6: leegmaken is een losse knop, geen waterbedrijf.
    await page.locator('[aria-label="Snel invullen"] .chip').first().click();
    assert.notEqual(await page.inputValue('input[name=hardness]'), '');
    await page.click('button:text-is("Velden leegmaken")');
    assert.deepEqual(await alk(page), ['', '', '']);
    assert.equal(await page.locator('.chip[aria-pressed=true], .chip:has-text("Wissen")').count(), 0);
    await page.fill('input[name=hardness]', '129');
    await page.fill('input[name=alkalinity]', '123');
    await page.waitForSelector('.err:has-text("Kies de eenheid")');
    assert.equal(await save(page).isDisabled(), true);
    assert.equal(await page.locator('.mixtable').count(), 0, 'niet rekenen met een onbekende eenheid');
    await page.selectOption('select[name=alkunit]', 'CaCO3');
    await page.waitForSelector('.alkunithint');
    await page.selectOption('select[name=alkunit]', 'HCO3');
    assert.equal(await page.locator('.alkunithint').count(), 0);
    assert.match(await page.locator('.resultcard table').innerText(), /1:0\s+101\s+129\s+nee/);
    // Ook met bredere letters loopt niets buiten beeld.
    const wide = await page.addStyleTag({ content: '* { letter-spacing: .09em !important }' });
    assert.equal(await tooWide(page), 0);
    await wide.evaluate(e => e.remove());
    await saved(page);
    await page.reload();
    await page.waitForSelector('select[name=alkunit]');
    assert.equal(await page.inputValue('select[name=alkunit]'), 'HCO3');
    await close();
  });

  test('water: je eigen waarden als knop bij Snel invullen, en de bron over waterstofcarbonaat', async () => {
    const { page, close } = await open('water');
    const fill = page.locator('.panel').first();
    assert.equal(await page.locator('.chip:has-text("Mijn waarden")').count(), 0);
    assert.match(await fill.innerText(), /Staat je waterbedrijf er niet bij\?/);
    await page.fill('input[name=hardness]', '100');
    await page.fill('input[name=alkalinity]', '90');
    await page.selectOption('select[name=alkunit]', 'HCO3');
    await saved(page);
    await page.waitForSelector('.chip:has-text("Mijn waarden")[aria-pressed=true]');
    await page.click('.chip:has-text("SCA-richtwaarde")');
    await saved(page);
    assert.equal(await page.inputValue('input[name=hardness]'), '68');
    await page.click('.chip:has-text("Mijn waarden")');
    assert.deepEqual(await alk(page), ['100', '90', 'HCO3']);
    assert.match(await fill.innerText(), /hardheid 100 mg\/L, waterstofcarbonaat 90 mg\/L/);
    await page.click('summary:has-text("Waarom verandert dit geen receptgetal?")');
    assert.equal(await page.locator('a[href="https://doi.org/10.1111/1750-3841.71434"]').isVisible(), true);
    assert.deepEqual(await violations(page), []);
    await close();
  });

  test('back-up: die van de oude app inlezen, een nieuwe maken, en alles wissen na een getypte bevestiging', async () => {
    const { page, close } = await open('gegevens', { acceptDownloads: true });
    await page.setInputFiles('input[type=file]', { name: 'oud.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(BACKUP_V3)) });
    await page.waitForSelector('.previewbox:has-text("Back-up van de oude app")');
    await page.click('button:has-text("toevoegen")');
    await page.waitForSelector('.banner:has-text("nieuwe gebeurtenissen toegevoegd")');
    assert.equal(await page.locator('.meertiles .num').count(), 3);
    await page.goto(app.base + '#/zakken');
    await page.waitForSelector('a.n-open');
    await page.goto(app.base + '#/meer/gegevens');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('button:text-is("Back-up maken")')]);
    assert.match(download.suggestedFilename(), /^brewconsole-\d{4}-\d{2}-\d{2}\.json$/);
    const wipe = page.locator('button:text-is("Alles wissen")');
    assert.equal(await wipe.isDisabled(), true);
    await page.fill('input[name=confirm]', 'WISSEN');
    await wipe.click();
    await page.waitForSelector('.banner:has-text("gewist")');
    await page.goto(app.base + '#/zakken');
    await page.waitForSelector('.n-leeg:has-text("Nog geen zak open")');
    await close();
  });

  test('een bestand dat geen back-up is: gezegd, en niets toegevoegd; het aantal zakken en koppen klopt', async () => {
    const { page, close } = await open('gegevens', { json: (await seedLog(8)).json });
    assert.match(await page.locator('.meertiles').innerText(), /1\s*zak\b[\s\S]*8\s*koppen/i);
    await page.setInputFiles('input[type=file]', { name: 'iets.json', mimeType: 'application/json', buffer: Buffer.from('{"iets":1}') });
    await page.waitForSelector('.previewbox .banner');
    assert.equal(await page.locator('button:has-text("toevoegen")').count(), 0);
    await close();
  });
});
