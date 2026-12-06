import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page, TestInfo } from '@playwright/test';
import { test, expect, hauptbereich, baustelleAnlegen, tabelle, sicherungErstellen, seitenleiste, FOTO_KLEIN } from './helpers';

/** Zweites „Gerät“: eigener Browser-Kontext mit leerer Datenbank. */
async function geraet(browser: Browser, info: TestInfo): Promise<{ kontext: BrowserContext; seite: Page }> {
  const u = info.project.use;
  const kontext = await browser.newContext({ baseURL: u.baseURL, locale: 'de-DE', viewport: u.viewport, userAgent: u.userAgent, isMobile: u.isMobile, hasTouch: u.hasTouch, acceptDownloads: true });
  const seite = await kontext.newPage();
  seite.on('dialog', (d) => d.accept());
  return { kontext, seite };
}

async function einspielen(page: Page, datei: string) {
  await page.goto('/#/einstellungen');
  await page.locator('input[type=file]').setInputFiles(datei);
  await expect(hauptbereich(page).getByText(/unverändert/)).toBeVisible();
}

/** Schreibt Datensätze direkt in die IndexedDB (ohne Änderungsverfolgung); `bytes` werden als ArrayBuffer abgelegt. */
async function schreibe(page: Page, store: string, rows: Record<string, unknown>[]) {
  await page.evaluate(
    ({ store, rows }) =>
      new Promise<void>((fertig, fehler) => {
        const q = indexedDB.open('baustellenbuch');
        q.onerror = () => fehler(q.error);
        q.onsuccess = () => {
          const db = q.result;
          const t = db.transaction(store, 'readwrite');
          for (const r of rows) {
            const { bytes, ...rest } = r as Record<string, unknown> & { bytes?: number[] };
            t.objectStore(store).put(bytes ? { ...rest, data: new Uint8Array(bytes).buffer } : rest);
          }
          t.oncomplete = () => {
            db.close();
            fertig();
          };
          t.onerror = () => fehler(t.error);
        };
      }),
    { store, rows },
  );
}

async function entferne(page: Page, store: string, key: string) {
  await page.evaluate(
    ({ store, key }) =>
      new Promise<void>((fertig, fehler) => {
        const q = indexedDB.open('baustellenbuch');
        q.onerror = () => fehler(q.error);
        q.onsuccess = () => {
          const db = q.result;
          const t = db.transaction(store, 'readwrite');
          t.objectStore(store).delete(key);
          t.oncomplete = () => {
            db.close();
            fertig();
          };
          t.onerror = () => fehler(t.error);
        };
      }),
    { store, key },
  );
}

/** Länge des Blobs in Bytes (die Prüfung läuft im Browser, ArrayBuffer überlebt den Rückweg nicht) oder undefined. */
const blobLaenge = (page: Page, id: string): Promise<number | undefined> =>
  page.evaluate(
    (key) =>
      new Promise<number | undefined>((fertig, fehler) => {
        const q = indexedDB.open('baustellenbuch');
        q.onerror = () => fehler(q.error);
        q.onsuccess = () => {
          const db = q.result;
          const g = db.transaction('blobs').objectStore('blobs').get(key);
          g.onsuccess = () => {
            db.close();
            fertig(g.result ? (g.result.data as ArrayBuffer).byteLength : undefined);
          };
          g.onerror = () => {
            db.close();
            fehler(g.error);
          };
        };
      }),
    id,
  );

const auslage = (o: Record<string, unknown>) => ({
  datum: '2026-05-04', bezeichnung: 'Dosenbohrer', betragCent: 1999, art: 'werkzeug', lieferant: 'Baumarkt', beleg: true, regie: false, ...o,
});

test.describe('Auslagen im Geräteabgleich', () => {
  test('Auslagen, Stundensatz und Belegfotos wandern mit; Löschen folgt; Baustelle löschen räumt auf', async ({ page, browser }, info) => {
    const png = [...readFileSync(FOTO_KLEIN)];
    await baustelleAnlegen(page, { name: 'Bad Huber', gewerke: ['Sanitär'] });
    const [projekt] = await tabelle(page, 'projects');
    const pid: string = projekt.id;
    const jetzt = Date.now();

    await schreibe(page, 'projects', [{ ...projekt, stundensatzCent: 6500, updatedAt: jetzt - 20_000 }]);
    await schreibe(page, 'expenses', [
      auslage({ id: 'ex-1', projectId: pid, bezeichnung: 'Dosenbohrer', betragCent: 1999, createdAt: jetzt - 20_000, updatedAt: jetzt - 20_000 }),
      auslage({ id: 'ex-2', projectId: pid, bezeichnung: 'Helfer', betragCent: 12050, art: 'fremdleistung', regie: true, createdAt: jetzt - 20_000, updatedAt: jetzt - 20_000 }),
      auslage({ id: 'ex-3', projectId: pid, bezeichnung: 'Schaum', betragCent: 0, art: 'material', beleg: false, createdAt: jetzt - 20_000, updatedAt: jetzt - 20_000 }),
    ]);
    await schreibe(page, 'blobs', [
      { id: 'ex-1:beleg', projectId: pid, mime: 'image/png', bytes: png },
      { id: 'ex-2:beleg', projectId: pid, mime: 'image/png', bytes: png },
    ]);
    await schreibe(page, 'settings', [{ key: 'profil', value: { name: 'Test', firma: 'Test GmbH', rundung: 15, stundensatzCent: 7200 } }]);

    const ordner = mkdtempSync(join(tmpdir(), 'auslagen-'));
    const a1 = join(ordner, 'a1.json');
    await sicherungErstellen(page, a1);

    const { kontext, seite: b } = await geraet(browser, info);
    try {
      // Gerät B übernimmt alles.
      await b.goto('/#/');
      await b.getByText('Noch keine Baustelle').waitFor();
      await einspielen(b, a1);
      const ex = await tabelle(b, 'expenses');
      expect(ex.map((e) => e.id).sort()).toEqual(['ex-1', 'ex-2', 'ex-3']);
      expect(ex.find((e) => e.id === 'ex-1')).toMatchObject({ betragCent: 1999, art: 'werkzeug', beleg: true, regie: false });
      expect(ex.find((e) => e.id === 'ex-2')).toMatchObject({ betragCent: 12050, art: 'fremdleistung', regie: true });
      expect((await tabelle(b, 'projects'))[0].stundensatzCent).toBe(6500);
      expect((await tabelle(b, 'settings')).find((s) => s.key === 'profil')?.value.stundensatzCent).toBe(7200);
      expect(await blobLaenge(b, 'ex-1:beleg')).toBe(png.length);
      expect(await blobLaenge(b, 'ex-2:beleg')).toBe(png.length);

      // B: ex-1 samt Beleg gelöscht (mit Löschvermerk, wie die Oberfläche es täte); ex-2 wird auf B ohne Beleg neu gespeichert
      // (Beleg-Blob entfernt); ex-3 bleibt unberührt.
      await entferne(b, 'expenses', 'ex-1');
      await entferne(b, 'blobs', 'ex-1:beleg');
      await schreibe(b, 'tombstones', [{ key: 'expenses:ex-1', table: 'expenses', id: 'ex-1', deletedAt: Date.now() - 5_000 }]);
      const ex2 = (await tabelle(b, 'expenses')).find((e) => e.id === 'ex-2')!;
      await schreibe(b, 'expenses', [{ ...ex2, beleg: false, updatedAt: Date.now() - 4_000 }]);
      await entferne(b, 'blobs', 'ex-2:beleg');
      const b1 = join(ordner, 'b1.json');
      await sicherungErstellen(b, b1);

      // Zurück auf A: ex-1 und sein Beleg sind weg; ex-2 ohne Beleg (lokaler Beleg-Blob entfernt); ex-3 bleibt.
      await einspielen(page, b1);
      const exA = await tabelle(page, 'expenses');
      expect(exA.map((e) => e.id).sort()).toEqual(['ex-2', 'ex-3']);
      expect(exA.find((e) => e.id === 'ex-2')!.beleg).toBe(false);
      expect(await blobLaenge(page, 'ex-1:beleg')).toBeUndefined();
      expect(await blobLaenge(page, 'ex-2:beleg')).toBeUndefined();

      // Baustelle löschen auf A entfernt Auslagen und Belege restlos.
      await schreibe(page, 'blobs', [{ id: 'ex-3:beleg', projectId: pid, mime: 'image/png', bytes: png }]);
      expect(await blobLaenge(page, 'ex-3:beleg')).toBe(png.length);
      await page.goto('/#/');
      await seitenleiste(page).locator('.card-link').click();
      await page.getByRole('button', { name: 'Baustelle löschen' }).click();
      await expect(page.getByText('Noch keine Baustelle')).toBeVisible();
      expect(await tabelle(page, 'expenses')).toHaveLength(0);
      expect((await tabelle(page, 'blobs')).filter((x) => String(x.id).endsWith(':beleg'))).toHaveLength(0);
    } finally {
      await kontext.close();
    }
  });
});
