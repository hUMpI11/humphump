import type { Page } from '@playwright/test';
import { FOTO, baustelleAnlegen, einfuegen, expect, hauptbereich, istIpad, seitenleiste, stundenDirekt, tab, tabelle, test } from './helpers';

const SHOTS = process.env.SHOTS_DIR;
const shot = async (page: Page, name: string, projekt: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${projekt}-${name}.png` });
};

async function keinHorizontalesScrollen(page: Page) {
  const r = await page.evaluate(() => {
    const zu = (e: Element) => e.scrollWidth - e.clientWidth;
    return { dok: zu(document.documentElement), bereiche: Array.from(document.querySelectorAll('.scroll, .main')).map(zu) };
  });
  expect(r.dok).toBeLessThanOrEqual(1);
  for (const b of r.bereiche) expect(b).toBeLessThanOrEqual(1);
}

/** Baustelle mit 2 h (offen), Stundensatz und einer Auslage, abgeschlossen. Landet in der Übersicht. */
async function abgeschlosseneMitOffenem(page: Page) {
  await baustelleAnlegen(page, { name: 'Praxis Dr. Lang' });
  const [p] = await tabelle(page, 'projects');
  await einfuegen(page, 'projects', [{ ...p, stundensatzCent: 5000 }]);
  await page.reload();
  await tab(page, 'Stunden');
  await stundenDirekt(page, '2', 'Verteiler');
  const [pr] = await tabelle(page, 'projects');
  const jetzt = Date.now();
  await einfuegen(page, 'expenses', [
    { id: 'a1', projectId: pr.id, datum: '2026-10-01', bezeichnung: 'Dosen', betragCent: 1250, art: 'material', lieferant: '', beleg: false, regie: false, createdAt: jetzt, updatedAt: jetzt },
  ]);
  await page.reload();
  await tab(page, 'Übersicht');
  await hauptbereich(page).getByRole('button', { name: 'Baustelle abschließen' }).click();
  await expect(hauptbereich(page).getByRole('button', { name: 'Als abgerechnet markieren', exact: true })).toBeVisible();
  return pr.id as string;
}

test.describe('Feinschliff 0.4.1', () => {
  test('Baustelle abrechnen markiert auch alle offenen Einträge; Abbrechen ändert nichts', async ({ page }, testInfo) => {
    await abgeschlosseneMitOffenem(page);
    const main = hauptbereich(page);
    await expect(main.getByText('Offen: Stunden')).toBeVisible();
    await shot(page, 'abrechnung-offen', testInfo.project.name);

    // Abbrechen
    page.removeAllListeners('dialog');
    const fragen: string[] = [];
    page.once('dialog', (d) => {
      fragen.push(d.message());
      void d.dismiss();
    });
    await main.getByRole('button', { name: 'Als abgerechnet markieren', exact: true }).click();
    await expect.poll(() => fragen.length).toBe(1);
    expect(fragen[0]).toMatch(/1 Stundeneinträge \(2,00 h, 100,00\s€\)/);
    expect(fragen[0]).toMatch(/1 Auslagen \(12,50\s€\)/);
    expect(fragen[0]).toMatch(/Summe: 112,50\s€/);
    expect((await tabelle(page, 'projects'))[0].abgerechnet).toBeFalsy();
    expect((await tabelle(page, 'times')).every((t) => !t.abgerechnet)).toBe(true);
    expect((await tabelle(page, 'expenses')).every((a) => !a.abgerechnet)).toBe(true);

    // Bestätigen
    page.once('dialog', (d) => void d.accept());
    await main.getByRole('button', { name: 'Als abgerechnet markieren', exact: true }).click();
    await expect(main.getByRole('button', { name: 'Abrechnung zurücknehmen' })).toBeVisible();
    await expect(main.locator('.abrechnung')).toContainText('0,00 h');
    await expect(main.getByTestId('bereits-abgerechnet')).toContainText('112,50');
    await expect(main.locator('.chip', { hasText: /^abgerechnet$/ })).toBeVisible();
    await expect(main.getByTestId('teils-offen')).toHaveCount(0);
    expect((await tabelle(page, 'times')).every((t) => t.abgerechnet === true)).toBe(true);
    expect((await tabelle(page, 'expenses')).every((a) => a.abgerechnet === true)).toBe(true);
    expect((await tabelle(page, 'projects'))[0].abgerechnet).toBe(true);
    await expect(main.getByText('Ohne Stundensatz')).toHaveCount(0);

    // Zurücknehmen betrifft nur die Baustelle
    await main.getByRole('button', { name: 'Abrechnung zurücknehmen' }).click();
    await expect(main.getByRole('button', { name: 'Als abgerechnet markieren', exact: true })).toBeVisible();
    expect((await tabelle(page, 'projects'))[0].abgerechnet).toBe(false);
    expect((await tabelle(page, 'times')).every((t) => t.abgerechnet === true)).toBe(true);
  });

  test('Altdaten: Baustelle abgerechnet, Eintrag offen zeigt Hinweis und Chip „teils offen“', async ({ page }, testInfo) => {
    const id = await abgeschlosseneMitOffenem(page);
    const [p] = await tabelle(page, 'projects');
    await einfuegen(page, 'projects', [{ ...p, abgerechnet: true }]);
    await page.reload();
    const main = hauptbereich(page);
    const hinweis = main.getByTestId('teils-offen');
    await expect(hinweis).toContainText(/Baustelle ist als abgerechnet markiert, aber 2,00 h \/ 112,50\s€ sind noch offen\./);
    await expect(main.getByRole('button', { name: 'Alles Offene als abgerechnet markieren' })).toBeVisible();
    await expect(main.locator('.chip.warn', { hasText: 'teils offen' })).toBeVisible();
    await shot(page, 'teils-offen', testInfo.project.name);

    await page.goto('/#/');
    await page.getByRole('button', { name: /Abgeschlossen/ }).click();
    await expect(seitenleiste(page).locator('.project-card .chip.warn', { hasText: 'teils offen' })).toBeVisible();
    expect(id).toBeTruthy();
  });

  test('Stundensatz-Hinweis nur bei offenen Stunden', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Praxis Dr. Lang' });
    await expect(hauptbereich(page).getByText('Ohne Stundensatz')).toHaveCount(0);
    await tab(page, 'Stunden');
    await stundenDirekt(page, '1');
    await tab(page, 'Übersicht');
    await expect(hauptbereich(page).getByText('Ohne Stundensatz')).toBeVisible();
  });

  test('Aktionen als gruppierte Liste, kein waagerechtes Scrollen', async ({ page }, testInfo) => {
    await baustelleAnlegen(page, { name: 'Praxis Dr. Lang', kunde: 'Dr. Lang', adresse: 'Hauptstraße 1, Musterstadt' });
    const main = hauptbereich(page);
    await expect(main.getByRole('link', { name: 'Bericht / PDF / Export' })).toHaveClass(/primary/);
    const listen = main.locator('ul.rows.card.aktionen');
    await expect(listen).toHaveCount(2);
    await expect(listen.first().getByText('Stammdaten bearbeiten')).toBeVisible();
    await expect(listen.first().getByText('Baustelle abschließen')).toBeVisible();
    await expect(listen.last().getByText('Baustelle löschen')).toBeVisible();
    await expect(listen.last().locator('.row.danger')).toHaveCount(1);
    await keinHorizontalesScrollen(page);
    await shot(page, 'uebersicht', testInfo.project.name);
    if (istIpad(testInfo.project.name)) {
      const a = (await main.locator('.abrechnung').boundingBox())!;
      const s = (await main.locator('.facts').last().boundingBox())!;
      expect(Math.abs(a.y - (await main.locator('.uebersicht-spalten .card').nth(1).boundingBox())!.y)).toBeLessThan(2);
      expect(s.x).toBeGreaterThan(a.x + a.width - 2);
    }
  });

  test('Foto aus der Übersicht: gleiches Datenformat wie im Fotos-Reiter', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Schule Musterstadt' });
    const main = hauptbereich(page);
    await expect(main.getByRole('button', { name: 'Foto', exact: true })).toBeVisible();
    await page.locator('input[type=file][capture=environment]').setInputFiles(FOTO);
    await expect(main.getByText('Foto gespeichert.')).toBeVisible();
    await expect.poll(async () => (await tabelle(page, 'photos')).length).toBe(1);

    // Zum Vergleich dasselbe Bild über den Fotos-Reiter
    await main.getByRole('link', { name: 'Zu den Fotos' }).click();
    await page.locator('input[type=file][multiple]').setInputFiles(FOTO);
    await expect(main.locator('.thumb img')).toHaveCount(2);

    const fotos = await tabelle(page, 'photos');
    const blobs = await tabelle(page, 'blobs');
    expect(fotos).toHaveLength(2);
    const [a, b] = fotos;
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    expect(a.projectId).toBe(b.projectId);
    expect(a.datum).toBe(b.datum);
    expect(a.caption).toBe('');
    expect(a.thumb.byteLength).toBe(b.thumb.byteLength);
    const [ba, bb] = [blobs.find((x) => x.id === a.id), blobs.find((x) => x.id === b.id)];
    expect(Object.keys(ba).sort()).toEqual(Object.keys(bb).sort());
    expect(ba.mime).toBe(bb.mime);
    expect(ba.data.byteLength).toBe(bb.data.byteLength);
    expect(ba.projectId).toBe(a.projectId);
  });

  test('Abgeschlossene Baustelle hat keinen Foto-Knopf', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Schule Musterstadt' });
    await hauptbereich(page).getByRole('button', { name: 'Baustelle abschließen' }).click();
    await expect(hauptbereich(page).getByRole('button', { name: 'Wieder aktivieren' })).toBeVisible();
    await expect(hauptbereich(page).getByRole('button', { name: 'Foto', exact: true })).toHaveCount(0);
    await expect(hauptbereich(page).getByRole('button', { name: 'Zeit starten' })).toHaveCount(0);
  });
});
