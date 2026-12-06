import type { Page } from '@playwright/test';
import { FOTO, baustelleAnlegen, downloadText, expect, hauptbereich, speichern, stundenDirekt, tab, tabelle, test } from './helpers';

const euro = (betrag: string) => new RegExp(`${betrag.replace('.', '\\.')}\\s€`);

async function keinHorizontalesScrollen(page: Page) {
  const breiter = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1 || document.body.scrollWidth > window.innerWidth + 1);
  expect(breiter, 'horizontales Scrollen').toBe(false);
}

async function auslageErfassen(page: Page, bezeichnung: string, betrag: string, datum = '2026-03-10') {
  await page.getByRole('button', { name: 'Auslage erfassen' }).click();
  await page.getByLabel('Bezeichnung *').fill(bezeichnung);
  await page.getByLabel('Betrag (€) *').fill(betrag);
  await page.getByLabel('Datum').fill(datum);
  await speichern(page);
}

async function zuAuslagen(page: Page) {
  await tab(page, 'Material');
  await hauptbereich(page).getByRole('button', { name: 'Auslagen', exact: true }).click();
  await expect(hauptbereich(page).getByRole('button', { name: 'Auslagen', exact: true })).toHaveAttribute('aria-pressed', 'true');
}

test.describe('Auslagen', () => {
  test('Umschalter, Erfassen, Beleg hinzufügen und entfernen, Löschen räumt den Beleg auf', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Praxis Dr. Lang', gewerke: ['Elektro'] });
    await tab(page, 'Material');
    await expect(hauptbereich(page).getByRole('button', { name: 'Material', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await zuAuslagen(page);
    await expect(page).toHaveURL(/#\/p\/[^/]+\/auslagen$/);
    await expect(hauptbereich(page).getByRole('link', { name: 'Material', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(hauptbereich(page).getByText('Noch keine Auslagen')).toBeVisible();

    await auslageErfassen(page, 'Dosenbohrer', '45,50');
    await expect(hauptbereich(page).getByText('Dosenbohrer')).toBeVisible();
    await expect(hauptbereich(page).getByTestId('auslagen-summe')).toContainText('Offen: 45,50');
    await expect(hauptbereich(page).getByTestId('auslagen-summe')).toContainText('Abgerechnet: 0,00');
    expect((await tabelle(page, 'expenses'))[0]).toMatchObject({ bezeichnung: 'Dosenbohrer', betragCent: 4550, beleg: false });
    await keinHorizontalesScrollen(page);

    // Beleg hinzufügen
    await hauptbereich(page).getByRole('button', { name: /Dosenbohrer/ }).click();
    await page.locator('.sheet input[type=file]:not([capture])').setInputFiles(FOTO);
    await page.locator('.sheet img[alt="Belegfoto"]').waitFor();
    await speichern(page);
    await expect(hauptbereich(page).getByRole('img', { name: 'Beleg vorhanden' })).toBeVisible();
    const id = (await tabelle(page, 'expenses'))[0].id as string;
    expect((await tabelle(page, 'blobs')).map((b) => b.id)).toContain(`${id}:beleg`);
    expect((await tabelle(page, 'blobs')).find((b) => b.id === `${id}:beleg`).mime).toBe('image/jpeg');

    // Beleg entfernen
    await hauptbereich(page).getByRole('button', { name: /Dosenbohrer/ }).click();
    await page.getByRole('button', { name: 'Beleg entfernen' }).click();
    await speichern(page);
    await expect(hauptbereich(page).getByRole('img', { name: 'Beleg vorhanden' })).toHaveCount(0);
    expect((await tabelle(page, 'blobs')).map((b) => b.id)).not.toContain(`${id}:beleg`);
    expect((await tabelle(page, 'expenses'))[0].beleg).toBe(false);

    // Wieder mit Beleg, dann löschen: Beleg verschwindet mit
    await hauptbereich(page).getByRole('button', { name: /Dosenbohrer/ }).click();
    await page.locator('.sheet input[type=file]:not([capture])').setInputFiles(FOTO);
    await page.locator('.sheet img[alt="Belegfoto"]').waitFor();
    await speichern(page);
    expect((await tabelle(page, 'blobs')).map((b) => b.id)).toContain(`${id}:beleg`);
    await hauptbereich(page).getByRole('button', { name: /Dosenbohrer/ }).click();
    await page.getByRole('button', { name: 'Löschen' }).click(); // Rückfrage wird vom Test bestätigt
    await page.locator('.sheet').waitFor({ state: 'detached' });
    expect(await tabelle(page, 'expenses')).toHaveLength(0);
    expect((await tabelle(page, 'blobs')).map((b) => b.id)).not.toContain(`${id}:beleg`);
  });

  test('Betrag ist Pflicht und muss lesbar sein', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Test', gewerke: ['Elektro'] });
    await zuAuslagen(page);
    await page.getByRole('button', { name: 'Auslage erfassen' }).click();
    await page.getByLabel('Bezeichnung *').fill('Schaum');
    await page.getByLabel('Betrag (€) *').fill('abc');
    await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toBeDisabled();
    await expect(page.getByText('Bitte einen Betrag wie 45,50 eingeben.')).toBeVisible();
    await page.getByLabel('Betrag (€) *').fill('1.234,56');
    await speichern(page);
    expect((await tabelle(page, 'expenses'))[0].betragCent).toBe(123456);
  });

  test('Stundensatz, Abrechnung in der Übersicht, Alles Offene markieren, Bericht und CSV', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Praxis Dr. Lang', gewerke: ['Elektro'] });
    await tab(page, 'Stunden');
    await stundenDirekt(page, '7,5', 'Leitungen verlegt');
    await zuAuslagen(page);
    await auslageErfassen(page, 'Dosenbohrer', '45,50');

    // Ohne Stundensatz: Hinweis statt Eurobetrag
    await tab(page, 'Übersicht');
    await expect(hauptbereich(page).getByText('Ohne Stundensatz')).toBeVisible();
    await expect(hauptbereich(page).getByTestId('summe-offen')).toHaveCount(0);
    await hauptbereich(page).getByRole('link', { name: 'Stundensatz festlegen' }).click();
    await page.getByLabel('Stundensatz (€/h)').fill('45');
    await page.getByRole('button', { name: 'Speichern', exact: true }).click();
    await hauptbereich(page).getByText('Materialpositionen').waitFor();

    // 7,5 h × 45 € = 337,50 € plus 45,50 € = 383,00 €
    const summe = hauptbereich(page).getByTestId('summe-offen');
    await expect(summe).toHaveText(euro('383,00'));
    await expect(hauptbereich(page).getByText('Offen: Stunden')).toBeVisible();
    await expect(hauptbereich(page).locator('.abrechnung')).toContainText('337,50');
    await expect(hauptbereich(page).getByTestId('bereits-abgerechnet')).toContainText('0,00');
    await keinHorizontalesScrollen(page);

    // Alles Offene als abgerechnet markieren
    await hauptbereich(page).getByRole('button', { name: 'Alles Offene als abgerechnet markieren' }).click();
    await expect(summe).toHaveText(euro('0,00'));
    await expect(hauptbereich(page).getByTestId('bereits-abgerechnet')).toContainText('383,00');
    await expect(hauptbereich(page).getByRole('button', { name: 'Alles Offene als abgerechnet markieren' })).toHaveCount(0);
    expect((await tabelle(page, 'times')).every((t) => t.abgerechnet)).toBe(true);
    expect((await tabelle(page, 'expenses')).every((a) => a.abgerechnet)).toBe(true);

    // Bericht
    await page.getByRole('link', { name: 'Bericht / PDF / Export' }).click();
    const bericht = page.locator('.report');
    await expect(bericht.getByRole('heading', { name: 'Auslagen' })).toBeVisible();
    await expect(bericht.getByRole('heading', { name: 'Abrechnung' })).toBeVisible();
    await expect(bericht).toContainText('Dosenbohrer');
    await expect(bericht).toContainText('383,00');
    await expect(bericht).not.toContainText(/Netto|Brutto|MwSt|Rechnung/);
    await keinHorizontalesScrollen(page);
    // Nur offene: nichts mehr offen
    await page.getByRole('button', { name: 'Nur offene' }).click();
    await expect(bericht.getByRole('heading', { name: 'Auslagen' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Alle Stunden' }).click();
    // Inhalt-Schalter
    await page.getByRole('button', { name: 'Auslagen', exact: true }).click();
    await expect(bericht.getByRole('heading', { name: 'Auslagen' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Auslagen', exact: true }).click();
    await expect(bericht.getByRole('heading', { name: 'Auslagen' })).toBeVisible();

    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Auslagen als CSV' }).click()]);
    const csv = await downloadText(dl);
    expect(csv).toContain('Betrag (EUR)');
    expect(csv).toContain('Dosenbohrer;');
    expect(csv).toContain(';45,5;');
  });

  test('Standard-Stundensatz aus den Einstellungen gilt für neue Baustellen', async ({ page }) => {
    await page.goto('/#/einstellungen');
    await page.getByLabel('Standard-Stundensatz (€/h)').fill('52,50');
    await page.goto('/#/neu');
    await expect(page.getByLabel('Stundensatz (€/h)')).toHaveValue('52,50');
    await page.getByLabel('Bezeichnung *').fill('Neubau');
    await page.getByRole('button', { name: 'Elektro', exact: true }).click();
    await page.getByRole('button', { name: 'Baustelle anlegen' }).click();
    await hauptbereich(page).getByText('Materialpositionen').waitFor();
    expect((await tabelle(page, 'projects'))[0].stundensatzCent).toBe(5250);
  });
});
