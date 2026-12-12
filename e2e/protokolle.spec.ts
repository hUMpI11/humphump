import { test, expect, hauptbereich, baustelleAnlegen, tab, tabelle } from './helpers';

async function neuesProtokoll(page: import('@playwright/test').Page, vorlage: string | RegExp) {
  await tab(page, 'Protokolle');
  await page.getByRole('button', { name: 'Neues Protokoll' }).click();
  await page.locator('.sheet').getByText(vorlage).first().click();
  await page.waitForURL(/\/protokoll\//);
}

test.describe('Protokolle', () => {
  test('Auswahl bietet Elektro und allgemeine Vorlagen, keine anderer Gewerke', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Praxis – Elektro' });
    await tab(page, 'Protokolle');
    await page.getByRole('button', { name: 'Neues Protokoll' }).click();
    const auswahl = page.locator('.sheet');
    await expect(auswahl.getByText('Raumbuch Elektro')).toBeVisible();
    await expect(auswahl.getByText('Verteilerbelegung')).toBeVisible();
    await expect(auswahl.getByText('Prüf-Checkliste Stromkreise')).toBeVisible();
    await expect(auswahl.getByText('Aufmaß Fläche')).toBeVisible(); // allgemeine Vorlagen immer
    for (const fremd of ['Datenpunktprüfung', 'Luftmengenmessung', 'Druckprobe', 'Dichtheitsprüfung', 'Türen und Fenster', 'Fühlerabgleich'])
      await expect(auswahl.getByText(fremd), fremd).toHaveCount(0);
  });

  test('Raumbuch Elektro: Summen je Spalte stimmen, werden gespeichert und stehen im Bericht', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'EFH – Raumbuch' });
    await neuesProtokoll(page, 'Raumbuch Elektro');
    const main = hauptbereich(page);
    const raum = async (n: number, name: string, werte: [string, string][]) => {
      await main.getByRole('button', { name: '+ Raum', exact: true }).click();
      await main.getByLabel(`Raum, Raum ${n}`, { exact: true }).fill(name);
      for (const [spalte, wert] of werte) await main.getByLabel(`${spalte}, Raum ${n}`, { exact: true }).fill(wert);
    };
    await raum(1, 'Wohnzimmer', [['Steckdosen', '8'], ['Schalter', '2'], ['Lichtauslässe', '3'], ['Netzwerk', '2']]);
    await raum(2, 'Küche', [['Steckdosen', '12'], ['Schalter', '3'], ['Lichtauslässe', '2'], ['Sonstiges', '4']]);
    await raum(3, 'Flur', [['Steckdosen', '2'], ['Schalter', '1'], ['Lichtauslässe', '2']]);
    const summen = main.locator('.proto-sums');
    await expect(summen).toContainText('Steckdosen gesamt22');
    await expect(summen).toContainText('Schalter gesamt6');
    await expect(summen).toContainText('Lichtauslässe gesamt7');
    await expect(summen).toContainText('Netzwerkdosen gesamt2');
    await expect(summen).toContainText('Sonstiges gesamt4');

    await expect.poll(async () => JSON.stringify((await tabelle(page, 'protocols'))[0]?.values ?? {})).toContain('Küche');
    await page.reload();
    await expect(hauptbereich(page).getByLabel('Steckdosen, Raum 2', { exact: true })).toHaveValue('12');
    await expect(hauptbereich(page).locator('.proto-sums')).toContainText('Steckdosen gesamt22');

    const [p] = await tabelle(page, 'protocols');
    expect(p.templateId).toBe('elektro-raumbuch');
    await page.goto(`/#/p/${p.projectId}/bericht`);
    const bericht = page.locator('.report');
    await expect(bericht.getByText('Raumbuch Elektro')).toBeVisible();
    await expect(bericht.getByText('Wohnzimmer')).toBeVisible();
    await expect(bericht.getByText('Steckdosen gesamt')).toBeVisible();
  });

  test('Verteilerbelegung lässt sich ausfüllen und bleibt gespeichert', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'EFH – Verteiler' });
    await neuesProtokoll(page, 'Verteilerbelegung');
    const main = hauptbereich(page);
    await main.getByRole('button', { name: '+ Stromkreis', exact: true }).click();
    await main.getByLabel('Stromkreis, Stromkreis 1', { exact: true }).fill('F1');
    await main.getByLabel('Absicherung, Stromkreis 1', { exact: true }).fill('B16');
    await main.getByLabel('Querschnitt, Stromkreis 1', { exact: true }).fill('3x1,5');
    await expect.poll(async () => JSON.stringify((await tabelle(page, 'protocols'))[0]?.values ?? {})).toContain('B16');
    await page.reload();
    await expect(hauptbereich(page).getByLabel('Querschnitt, Stromkreis 1', { exact: true })).toHaveValue('3x1,5');
  });

  test('Alte Protokolle anderer Vorlagen öffnen weiter (Luftmengenmessung, direkt in der DB)', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Halle – alt' });
    const id = page.url().match(/\/p\/([^/]+)/)![1];
    await page.evaluate(
      (projectId) =>
        new Promise<void>((fertig, fehler) => {
          const q = indexedDB.open('baustellenbuch');
          q.onerror = () => fehler(q.error);
          q.onsuccess = () => {
            const db = q.result;
            const t = db.transaction('protocols', 'readwrite');
            t.objectStore('protocols').put({
              id: 'alt-1', projectId, templateId: 'lueftung-luftmengen', templateVersion: 1, titel: '', datum: '2026-03-10',
              values: {}, abgeschlossen: false, createdAt: 1, updatedAt: 1,
            });
            t.oncomplete = () => {
              db.close();
              fertig();
            };
            t.onerror = () => fehler(t.error);
          };
        }),
      id,
    );
    await page.goto(`/#/p/${id}/protokoll/alt-1`);
    const main = hauptbereich(page);
    await main.getByRole('button', { name: '+ Auslass' }).click();
    await main.getByLabel(/Soll/).first().fill('100');
    await main.getByLabel(/Ist/).first().fill('112,5');
    await expect(main.locator('.proto-calc').first()).toHaveText(/12,5/);
  });

  test('Prüfpunkte: Mangel erscheint in der Liste, abgeschlossenes Protokoll ist gesperrt', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Büro – Abnahme' });
    await neuesProtokoll(page, /Abnahme/);
    const main = hauptbereich(page);
    const pruefpunkte = main.locator('.proto-choice');
    await expect(pruefpunkte.first()).toBeVisible();
    await pruefpunkte.nth(0).getByRole('button', { name: 'i. O.' }).click();
    await pruefpunkte.nth(1).getByRole('button', { name: 'Mangel' }).click();
    await expect.poll(async () => JSON.stringify((await tabelle(page, 'protocols'))[0]?.values ?? {})).toContain('mangel');

    await main.getByRole('button', { name: 'Protokoll abschließen' }).click();
    await expect.poll(async () => (await tabelle(page, 'protocols'))[0]?.abgeschlossen).toBe(true);
    await expect(pruefpunkte.nth(0).getByRole('button', { name: 'i. O.' })).toBeDisabled();

    const [p] = await tabelle(page, 'protocols');
    await page.goto(`/#/p/${p.projectId}/protokolle`);
    const zeile = hauptbereich(page).locator('.rows li').first();
    await expect(zeile).toContainText('1 Mangel');
    await expect(zeile).toContainText('abgeschlossen');
  });

  test('Bautagesbericht: Personal und Stunden werden summiert, gespeichert und im Bericht gezeigt', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Neubau – Tagesbericht' });
    await neuesProtokoll(page, 'Bautagesbericht');
    const main = hauptbereich(page);
    await main.getByRole('button', { name: '+ Person' }).click();
    await main.getByLabel('Name, Person 1', { exact: true }).fill('Anna Muster');
    await main.getByLabel('Tätigkeit, Person 1', { exact: true }).fill('Rohrleitungen');
    await main.getByLabel('Stunden (h), Person 1', { exact: true }).fill('7,5');
    await main.getByRole('button', { name: '+ Person' }).click();
    await main.getByLabel('Name, Person 2', { exact: true }).fill('Bernd Beispiel');
    await main.getByLabel('Stunden (h), Person 2', { exact: true }).fill('8');
    await expect(main.locator('.proto-sums')).toContainText('Stunden gesamt');
    await expect(main.locator('.proto-sums')).toContainText('15,5 h');

    await expect.poll(async () => JSON.stringify((await tabelle(page, 'protocols'))[0]?.values ?? {})).toContain('Bernd Beispiel');
    await page.reload();
    await expect(hauptbereich(page).getByLabel('Name, Person 2', { exact: true })).toHaveValue('Bernd Beispiel');
    await expect(hauptbereich(page).getByLabel('Stunden (h), Person 1', { exact: true })).toHaveValue('7,5');
    await expect(hauptbereich(page).locator('.proto-sums')).toContainText('15,5 h');

    const [p] = await tabelle(page, 'protocols');
    await page.goto(`/#/p/${p.projectId}/bericht`);
    const bericht = page.locator('.report');
    await expect(bericht.getByText('Bautagesbericht')).toBeVisible();
    await expect(bericht.getByText('Anna Muster')).toBeVisible();
    await expect(bericht.getByText('Rohrleitungen')).toBeVisible();
    await expect(bericht.getByText('Stunden gesamt')).toBeVisible();
    await expect(bericht.getByText('15,5').first()).toBeVisible();
  });
});

async function stundeAmTag(page: import('@playwright/test').Page, datum: string, name: string, stunden: string, taetigkeit: string, regie = false) {
  await page.getByRole('button', { name: 'Stunden eintragen' }).click();
  const sheet = page.locator('.sheet');
  await sheet.getByLabel('Datum').fill(datum);
  await sheet.getByLabel('Mitarbeiter').fill(name);
  await sheet.getByLabel('… oder Stunden direkt').fill(stunden);
  await sheet.getByLabel('Tätigkeit').fill(taetigkeit);
  if (regie) await sheet.getByText('Regiearbeit').click();
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.locator('.sheet').waitFor({ state: 'detached' });
}

test.describe('Bautagesbericht: Stunden vom Tag übernehmen', () => {
  test('füllt die Tabelle aus dem Stunden-Reiter, ersetzt statt zu verdoppeln und lässt db.times unberührt', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Neubau – Stundenübernahme' });
    await tab(page, 'Stunden');
    await stundeAmTag(page, '2026-03-10', 'Anna Muster', '7,5', 'Rohrleitungen');
    await stundeAmTag(page, '2026-03-10', 'Bernd Beispiel', '4', 'Pumpe tauschen', true);
    await stundeAmTag(page, '2026-03-11', 'Anna Muster', '8', 'Isolierung');
    const zeitenVorher = JSON.stringify(await tabelle(page, 'times'));
    expect(JSON.parse(zeitenVorher)).toHaveLength(3);

    await neuesProtokoll(page, 'Bautagesbericht');
    const main = hauptbereich(page);
    await main.getByLabel('Datum', { exact: true }).first().fill('2026-03-10');
    const knopf = main.getByRole('button', { name: 'Stunden vom Tag übernehmen' });
    await expect(knopf).toBeVisible();
    expect((await knopf.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(main.getByText(/Dort wird nichts verändert/)).toBeVisible();

    await knopf.click();
    await expect(main.getByLabel('Name, Person 1', { exact: true })).toHaveValue('Anna Muster');
    await expect(main.getByLabel('Stunden (h), Person 1', { exact: true })).toHaveValue('7,5');
    await expect(main.getByLabel('Tätigkeit, Person 2', { exact: true })).toHaveValue('Pumpe tauschen (Regie)');
    await expect(main.getByLabel('Name, Person 3', { exact: true })).toHaveCount(0);
    await expect(main.locator('.proto-sums')).toContainText('11,5 h');
    await page.screenshot({ path: test.info().outputPath('uebernommen.png') });

    // Zweites Übernehmen: Rückfrage (vom Basistest bestätigt), ersetzt, keine Dubletten.
    // Vorher einen Wert verändern: Erst wenn er wieder 7,5 ist, ist das Ersetzen wirklich durch.
    // (Ohne diese Marke liefe die nächste Eingabe in das noch laufende Übernehmen hinein.)
    await main.getByLabel('Stunden (h), Person 1', { exact: true }).fill('9');
    await knopf.click();
    await expect(main.getByLabel('Stunden (h), Person 1', { exact: true })).toHaveValue('7,5');
    await expect(main.getByLabel('Name, Person 3', { exact: true })).toHaveCount(0);
    await expect(main.locator('.proto-sums')).toContainText('11,5 h');

    // Rückfrage mit „Nein“: nichts ändert sich.
    await main.getByLabel('Stunden (h), Person 1', { exact: true }).fill('1');
    await page.evaluate(() => {
      window.confirm = () => false;
    });
    await knopf.click();
    await expect(main.getByLabel('Stunden (h), Person 1', { exact: true })).toHaveValue('1');

    // Tag ohne Einträge: Meldung, Tabelle bleibt.
    await main.getByLabel('Datum', { exact: true }).first().fill('2026-03-12');
    await knopf.click();
    await expect(main.getByRole('status')).toContainText('keine Stundeneinträge');
    await expect(main.getByLabel('Stunden (h), Person 1', { exact: true })).toHaveValue('1');

    // Gespeichert und Stunden-Reiter unverändert.
    await expect.poll(async () => JSON.stringify((await tabelle(page, 'protocols'))[0]?.values ?? {})).toContain('Bernd Beispiel');
    expect(JSON.stringify(await tabelle(page, 'times'))).toBe(zeitenVorher);
  });

  test('abgeschlossenes Protokoll: Knopf ist gesperrt', async ({ page }) => {
    await baustelleAnlegen(page, { name: 'Neubau – gesperrt' });
    await neuesProtokoll(page, 'Bautagesbericht');
    const main = hauptbereich(page);
    await main.getByRole('button', { name: 'Protokoll abschließen' }).click();
    await expect.poll(async () => (await tabelle(page, 'protocols'))[0]?.abgeschlossen).toBe(true);
    await expect(main.getByRole('button', { name: 'Stunden vom Tag übernehmen' })).toBeDisabled();
  });
});
