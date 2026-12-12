import { test, expect, baustelleAnlegen, einfuegen, hauptbereich, speichern, tab, tabelle } from './helpers';

test.describe('Elektro-Fokus', () => {
  test('Baustelle anlegen ohne Gewerke-Auswahl speichert gewerke: [elektro]', async ({ page }) => {
    await page.goto('/#/neu');
    await expect(page.getByLabel('Bezeichnung *')).toBeVisible();
    await expect(page.getByText('Gewerke')).toHaveCount(0);
    for (const g of ['MSR', 'Heizung', 'Lüftung', 'Sanitär', 'Schreiner', 'Maurer']) await expect(page.getByRole('button', { name: g, exact: true })).toHaveCount(0);
    await baustelleAnlegen(page, { name: 'EFH Neubau' });
    const [p] = await tabelle(page, 'projects');
    expect(p.gewerke).toEqual(['elektro']);
    await expect(hauptbereich(page).getByText('Gewerke')).toHaveCount(0);
  });

  test('Stunden und Material zeigen Elektro-Vorschläge, ohne Gewerk-Auswahl; Einträge sind Elektro', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'EFH Neubau' });
    await tab(page, 'Stunden');
    await page.getByRole('button', { name: 'Stunden eintragen' }).click();
    await expect(page.locator('.sheet').getByLabel('Gewerk')).toHaveCount(0);
    await expect(page.locator('.sheet .suggest').getByRole('button', { name: 'Leitungen verlegt' })).toBeVisible();
    await page.getByRole('button', { name: 'Leitungen verlegt' }).click();
    await page.getByLabel('… oder Stunden direkt').fill('3');
    await speichern(page);

    await tab(page, 'Material');
    await page.getByRole('button', { name: 'Material erfassen' }).click();
    await expect(page.locator('.sheet').getByLabel('Gewerk')).toHaveCount(0);
    await page.getByLabel('Bezeichnung *').fill('leerrohr');
    await page.getByRole('button', { name: 'Leerrohr M20' }).click();
    await expect(page.getByLabel('Einheit')).toHaveValue('m');
    await page.getByLabel('Menge *').fill('25');
    await speichern(page);

    expect((await tabelle(page, 'times'))[0].gewerk).toBe('elektro');
    expect((await tabelle(page, 'materials'))[0]).toMatchObject({ gewerk: 'elektro', bezeichnung: 'Leerrohr M20', einheit: 'm', menge: 25 });
  });

  test('Alte Baustelle mit gewerke [msr, elektro] und alten Einträgen: keine Fehler, alte Werte bleiben beim Bearbeiten', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Noch keine Baustelle').waitFor();
    const jetzt = Date.UTC(2026, 2, 10);
    await einfuegen(page, 'projects', [
      { id: 'alt', name: 'Schule alt', kunde: 'Stadt', adresse: '', auftragsnr: '', gewerke: ['msr', 'elektro'], status: 'aktiv', beschreibung: '', createdAt: jetzt, updatedAt: jetzt },
    ]);
    await einfuegen(page, 'times', [
      { id: 't1', projectId: 'alt', datum: '2026-03-10', mitarbeiter: 'Max', von: '', bis: '', pauseMin: 0, minuten: 120, taetigkeit: 'Fühler montiert', gewerk: 'msr', regie: false, createdAt: jetzt },
    ]);
    await einfuegen(page, 'materials', [
      { id: 'm1', projectId: 'alt', datum: '2026-03-10', bezeichnung: 'Temperaturfühler PT1000', menge: 3, einheit: 'Stk', artikelnr: '', gewerk: 'msr', regie: false, createdAt: jetzt },
    ]);
    await page.goto('/#/p/alt/uebersicht');
    await page.reload(); // die App liest die direkt geschriebenen Daten neu ein
    await expect(hauptbereich(page).getByText('Materialpositionen')).toBeVisible();
    await expect(page.locator('.project-card')).toContainText('Schule alt');
    await expect(page.locator('.project-card .chip').filter({ hasText: /MSR|Elektro/ })).toHaveCount(0);
    await tab(page, 'Stunden');
    await expect(hauptbereich(page).getByText('Fühler montiert')).toBeVisible();
    await hauptbereich(page).getByText('Fühler montiert').click();
    await expect(page.locator('.sheet').getByLabel('Gewerk')).toHaveCount(0);
    await speichern(page);
    expect((await tabelle(page, 'times'))[0].gewerk).toBe('msr');
    await tab(page, 'Material');
    await expect(hauptbereich(page).getByText('Temperaturfühler PT1000')).toBeVisible();
    await tab(page, 'Protokolle');
    await page.getByRole('button', { name: 'Neues Protokoll' }).click();
    await expect(page.locator('.sheet').getByText('Raumbuch Elektro')).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await page.goto('/#/p/alt/bericht');
    await expect(page.locator('.report')).toContainText('Schule alt');
    expect((await tabelle(page, 'projects'))[0].gewerke).toEqual(['msr', 'elektro']);

    // Bearbeiten der Stammdaten verändert die gespeicherten Gewerke nicht.
    await page.goto('/#/p/alt/bearbeiten');
    await page.getByLabel('Kunde / Auftraggeber').fill('Stadt Musterstadt');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(hauptbereich(page).getByText('Materialpositionen')).toBeVisible();
    const [p] = await tabelle(page, 'projects');
    expect(p.gewerke).toEqual(['msr', 'elektro']);
    expect(p.kunde).toBe('Stadt Musterstadt');
  });

  test('Übersicht: Zeit mit einem Tipp starten, danach läuft die Zeit', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'EFH Neubau' });
    await hauptbereich(page).getByRole('button', { name: 'Zeit starten' }).click();
    await expect(hauptbereich(page).getByText(/Zeit läuft seit/)).toBeVisible();
    await expect(hauptbereich(page).getByRole('button', { name: 'Zeit starten' })).toHaveCount(0);
    expect((await tabelle(page, 'settings')).some((s) => s.key === 'timer')).toBe(true);
  });

  test('Notizen: Offenen Punkt mit einem Tipp anlegen (Haken ist schon gesetzt)', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'EFH Neubau' });
    await tab(page, 'Notizen');
    await hauptbereich(page).getByRole('button', { name: 'Offenen Punkt anlegen' }).click();
    await expect(page.locator('.sheet').getByRole('checkbox')).toBeChecked();
    await page.locator('.sheet textarea').fill('Schalter Küche tauschen');
    await speichern(page);
    await expect(hauptbereich(page).getByText('Offene Punkte')).toBeVisible();
    expect((await tabelle(page, 'notes'))[0]).toMatchObject({ todo: true, done: false });
  });
});
