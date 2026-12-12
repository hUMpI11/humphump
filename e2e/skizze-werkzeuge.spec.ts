import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { ZEICHENFLAECHE, anzahl, expect, hauptbereich, sicherungErstellen, tab, tabelle, test } from './helpers';

/** Zeichenflächen-Koordinaten (Einheiten der Skizze) → Bildschirm. */
async function bildschirm(flaeche: Locator, p: [number, number]): Promise<[number, number]> {
  // Beim Werkzeugwechsel (z. B. Symbol-Palette zu) passt ein ResizeObserver die Fläche einen Frame später an.
  // Erst messen, wenn die Lage über zwei Frames gleich bleibt – sonst trifft der Test daneben.
  let box = (await flaeche.boundingBox())!;
  for (let i = 0; i < 20; i++) {
    await flaeche.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const neu = (await flaeche.boundingBox())!;
    if (neu.x === box.x && neu.y === box.y && neu.width === box.width && neu.height === box.height) break;
    box = neu;
  }
  const [w, h] = await flaeche.evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  return [box.x + (p[0] * box.width) / w, box.y + (p[1] * box.height) / h];
}

async function ziehe(page: Page, flaeche: Locator, weg: [number, number][]) {
  const pt = await Promise.all(weg.map((p) => bildschirm(flaeche, p)));
  await page.mouse.move(pt[0][0], pt[0][1]);
  await page.mouse.down();
  for (const [x, y] of pt.slice(1)) await page.mouse.move(x, y, { steps: 5 });
  await page.mouse.up();
}

async function tippe(page: Page, flaeche: Locator, p: [number, number]) {
  const [x, y] = await bildschirm(flaeche, p);
  await page.mouse.click(x, y);
}

async function neueSkizze(page: Page) {
  await tab(page, 'Skizzen');
  await page.getByLabel('Neue Skizze').click();
  const flaeche = page.locator(ZEICHENFLAECHE);
  await flaeche.waitFor();
  return flaeche;
}

const werkzeug = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function fertig(page: Page) {
  await page.getByRole('button', { name: 'Fertig' }).click();
  await hauptbereich(page).locator('.thumbs.wide .thumb').first().waitFor();
}

const skizzen = (page: Page) => tabelle(page, 'sketches');

test.beforeEach(async ({ page }) => {
  // Eigene Anlage statt baustelleAnlegen: Eine Gewerke-Auswahl gibt es je nach Stand des Formulars (noch) oder nicht mehr.
  await page.goto('/#/neu');
  await page.getByLabel('Bezeichnung *').fill('Wohnhaus Sanierung');
  const gewerk = page.getByRole('button', { name: 'Elektro', exact: true });
  const msr = page.getByRole('button', { name: 'MSR', exact: true });
  if (await gewerk.count()) await gewerk.click();
  else if (await msr.count()) await msr.click();
  await page.getByRole('button', { name: 'Baustelle anlegen' }).click();
  await hauptbereich(page).getByText('Materialpositionen').waitFor();
});

test.describe('Skizzen-Werkzeuge', () => {
  test('neue Skizze hat Raster, Einrasten und Maßstab 0,5 m', async ({ page }) => {
    await neueSkizze(page);
    const [s] = await skizzen(page);
    expect(s.raster).toEqual({ zelle: 80, meterProZelle: 0.5, sichtbar: true, einrasten: true });
    await expect(page.getByRole('button', { name: 'Raster', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.sk-massstab')).toHaveText('1 Kästchen = 0,5 m');
    // alle Werkzeuge sind direkt erreichbar und groß genug
    for (const n of ['Auswahl', 'Stift', 'Linie', 'Rechteck', 'Bemaßung', 'Symbol', 'Text / Maß', 'Radierer']) {
      const b = (await werkzeug(page, n).boundingBox())!;
      expect(b.width, n).toBeGreaterThanOrEqual(43.5);
      expect(b.height, n).toBeGreaterThanOrEqual(43.5);
    }
  });

  test('Linie rastet auf Rasterpunkte ein', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [[85, 90], [325, 170]]);
    await fertig(page);
    const [s] = await skizzen(page);
    expect(s.strokes).toHaveLength(1);
    expect(s.strokes[0].tool).toBe('line');
    expect(s.strokes[0].points).toEqual([[80, 80], [320, 160]]);
  });

  test('Einrasten lässt sich ausschalten: Linie bleibt frei', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await page.getByRole('button', { name: 'Mehr' }).click();
    await page.getByRole('switch', { name: 'Am Raster einrasten' }).click();
    await page.getByRole('button', { name: 'Schließen' }).click();
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [[85, 90], [325, 190]]);
    await fertig(page);
    const [s] = await skizzen(page);
    expect(s.raster.einrasten).toBe(false);
    const [a, b] = s.strokes[0].points;
    expect(a[0] % 80 !== 0 || a[1] % 80 !== 0).toBe(true);
    expect(b[0] % 80 !== 0 || b[1] % 80 !== 0).toBe(true);
  });

  test('Bemaßung über 4 Kästchen zeigt 2,00 m live und wird als mass gespeichert; Beschriftung überschreibbar', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Bemaßung').click();
    const [x0, y0] = await bildschirm(flaeche, [82, 242]);
    const [x1, y1] = await bildschirm(flaeche, [402, 238]);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps: 6 });
    await expect(page.locator('.sk-hud')).toHaveText('2,00 m · 0°');
    await page.mouse.up();

    // Nach dem Zeichnen ist die Bemaßung gewählt: Beschriftung ändern.
    await page.getByRole('button', { name: 'Beschriftung' }).click();
    await expect(page.locator('input[name=beschriftung]')).toHaveValue('2,00 m');
    await page.locator('input[name=beschriftung]').fill('2,47 m');
    await page.getByRole('button', { name: 'Übernehmen' }).click();
    await fertig(page);

    const [s] = await skizzen(page);
    expect(s.strokes).toHaveLength(1);
    expect(s.strokes[0]).toMatchObject({ tool: 'mass', points: [[80, 240], [400, 240]], text: '2,47 m' });
    expect(Object.keys(s.strokes[0]).sort()).toEqual(['color', 'points', 'text', 'tool', 'width']);
  });

  test('Bemaßung ohne eigene Beschriftung speichert keinen Text', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Bemaßung').click();
    await ziehe(page, flaeche, [[80, 400], [80, 720]]);
    await fertig(page);
    const [s] = await skizzen(page);
    expect(s.strokes[0].tool).toBe('mass');
    expect('text' in s.strokes[0]).toBe(false);
  });

  test('Symbole: Palette mit 19 Symbolen, setzen, drehen, verschieben, löschen', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    // Eine Linie als Anker, damit die Skizze nicht als leer verworfen wird.
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [[80, 800], [400, 800]]);

    await werkzeug(page, 'Symbol').click();
    await expect(page.locator('.sk-symbol')).toHaveCount(19);
    await page.getByRole('button', { name: 'Leuchte / Auslass', exact: true }).click();
    await tippe(page, flaeche, [245, 238]);
    await page.getByRole('button', { name: 'Drehen' }).click();

    await werkzeug(page, 'Auswahl').click();
    await ziehe(page, flaeche, [[240, 240], [395, 325]]);

    await werkzeug(page, 'Symbol').click();
    await page.getByRole('button', { name: 'Steckdose 2-fach', exact: true }).click();
    await tippe(page, flaeche, [600, 600]);
    await page.getByRole('button', { name: 'Löschen' }).click();
    await fertig(page);

    const [s] = await skizzen(page);
    expect(s.strokes.map((t: any) => t.tool)).toEqual(['line', 'symbol']);
    expect(s.strokes[1]).toMatchObject({ tool: 'symbol', symbol: 'leuchte', rotation: 90, points: [[400, 320]] });
    expect(Object.keys(s.strokes[1]).sort()).toEqual(['color', 'points', 'rotation', 'symbol', 'tool', 'width']);
    // Größe folgt dem Raster: 0,9 Kästchen
    expect(s.strokes[1].width * 10).toBeCloseTo(72, 0);
  });

  test('Rückgängig und Wiederholen wirken auch auf Verschieben und Löschen', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Symbol').click();
    await tippe(page, flaeche, [240, 240]);
    await werkzeug(page, 'Auswahl').click();
    await ziehe(page, flaeche, [[240, 240], [480, 480]]);
    await page.getByRole('button', { name: 'Löschen' }).click();
    await page.getByLabel('Rückgängig').click(); // Löschen zurück
    await page.getByLabel('Rückgängig').click(); // Verschieben zurück
    await page.getByLabel('Wiederholen').click(); // Verschieben erneut
    await fertig(page);
    const [s] = await skizzen(page);
    expect(s.strokes).toHaveLength(1);
    expect(s.strokes[0].points).toEqual([[480, 480]]);
  });

  test('Lineal: ein- und ausblenden, Strich läuft exakt an der Kante, drehbar am Griff', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    const lineal = page.getByRole('button', { name: 'Lineal', exact: true });
    await expect(lineal).toHaveAttribute('aria-pressed', 'false');
    await lineal.click();
    await expect(lineal).toHaveAttribute('aria-pressed', 'true');

    const [w, h] = await flaeche.evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
    const cx = w / 2;
    const cy = h / 2;
    const kanteY = cy - 56; // Dicke = 7 % der langen Kante (1600)

    // Stift knapp außerhalb der oberen Kante, dann wild darüber hinaus
    await werkzeug(page, 'Stift').click();
    await ziehe(page, flaeche, [[cx - 200, kanteY - 12], [cx, kanteY - 60], [cx + 200, kanteY + 4]]);
    // Lineal drehen: Griff am rechten Ende auf 30° ziehen
    const griff: [number, number] = [cx + 480 - 61.6, cy];
    const r = 400;
    await ziehe(page, flaeche, [griff, [cx + r * Math.cos(Math.PI / 6), cy + r * Math.sin(Math.PI / 6)]]);
    // Linie entlang der gedrehten oberen Kante (Normale zeigt nach „oben links“)
    const n = [-Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];
    const o: [number, number] = [cx - n[0] * 56 - n[0] * 12, cy - n[1] * 56 - n[1] * 12];
    const u = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [o, [o[0] + u[0] * 300 + n[0] * 30, o[1] + u[1] * 300 + n[1] * 30]]);

    // Lineal weg: derselbe Zug ist wieder frei
    await lineal.click();
    await expect(lineal).toHaveAttribute('aria-pressed', 'false');
    await ziehe(page, flaeche, [o, [o[0] + u[0] * 300 + n[0] * 30, o[1] + u[1] * 300 + n[1] * 30]]);
    await fertig(page);

    const [s] = await skizzen(page);
    const [stift, schraeg, frei] = s.strokes;
    expect(stift.tool).toBe('pen');
    for (const p of stift.points) expect(p[1]).toBeCloseTo(kanteY, 0);
    const winkel = (st: any) => (Math.atan2(st.points[1][1] - st.points[0][1], st.points[1][0] - st.points[0][0]) * 180) / Math.PI;
    expect(winkel(schraeg)).toBeCloseTo(30, 0);
    // Ohne Lineal (aber mit Einrasten am Raster) wird am Raster eingerastet statt an der Kante
    expect(frei.points[0][0] % 80).toBe(0);
  });

  test('Maßstab: Auswahl gängiger Werte und Kalibrieren aus bekannter Länge', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [[80, 80], [400, 80]]);

    await page.getByRole('button', { name: 'Mehr' }).click();
    for (const wert of ['0,1 m', '0,25 m', '0,5 m', '1 m', '2 m']) await expect(page.getByRole('button', { name: wert, exact: true })).toBeVisible();
    await page.getByRole('button', { name: '2 m', exact: true }).click();
    await expect(page.locator('.sk-massstab-gross')).toHaveText('1 Kästchen = 2 m');
    await page.getByRole('button', { name: 'Aus bekannter Länge kalibrieren' }).click();
    await expect(page.locator('.sk-hud')).toContainText('bekannte Strecke');
    // 10 Kästchen = 800 Einheiten sind in Wirklichkeit 4 m → 0,4 m je Kästchen
    await ziehe(page, flaeche, [[100, 1000], [900, 1000]]);
    await page.getByLabel('Echte Länge').fill('4 m');
    await page.getByRole('button', { name: 'Maßstab übernehmen' }).click();
    await expect(page.locator('.sk-massstab')).toHaveText('1 Kästchen = 0,4 m');
    await fertig(page);

    const [s] = await skizzen(page);
    expect(s.raster.meterProZelle).toBeGreaterThan(0.39);
    expect(s.raster.meterProZelle).toBeLessThan(0.41);
    // Die Kalibrierlinie ist nur Hilfe und wird nicht gespeichert.
    expect(s.strokes).toHaveLength(1);
  });

  test('Rastergröße wechseln erhält den echten Maßstab', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Linie').click();
    await ziehe(page, flaeche, [[80, 80], [400, 80]]);
    await page.getByRole('button', { name: 'Mehr' }).click();
    await page.getByRole('button', { name: 'Grob', exact: true }).click();
    await page.getByRole('button', { name: 'Schließen' }).click();
    await fertig(page);
    const [s] = await skizzen(page);
    expect(s.raster.zelle).toBe(160);
    expect(s.raster.meterProZelle).toBeCloseTo(1);
  });

  test('Zoomen: Mausrad vergrößert, Einpassen stellt zurück', async ({ page }) => {
    const flaeche = await neueSkizze(page);
    const vorher = (await flaeche.boundingBox())!;
    const mitte = { x: vorher.x + vorher.width / 2, y: vorher.y + vorher.height / 2 };
    await page.mouse.move(mitte.x, mitte.y);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -300);
    await expect.poll(async () => (await flaeche.boundingBox())!.width).toBeGreaterThan(vorher.width * 1.5);
    await page.getByRole('button', { name: 'Einpassen' }).click();
    await expect.poll(async () => Math.round((await flaeche.boundingBox())!.width)).toBe(Math.round(vorher.width));
  });

  test('alte Skizze ohne Raster öffnet unverändert und speichert verlustfrei', async ({ page }) => {
    const [projekt] = await tabelle(page, 'projects');
    const alt = [
      { tool: 'pen', color: '#111111', width: 9.6, points: [[10, 10], [200, 80], [300, 60]] },
      { tool: 'line', color: '#d92d20', width: 9.6, points: [[100, 400], [900, 420]] },
      { tool: 'rect', color: '#1d6fd8', width: 4.8, points: [[200, 600], [700, 900]] },
      { tool: 'text', color: '#111111', width: 9.6, points: [[300, 300]], text: 'DN100' },
      { tool: 'eraser', color: '#111111', width: 9.6, points: [[0, 0], [5, 5]] },
    ];
    await page.evaluate(
      ({ projectId, strokes }) =>
        new Promise<void>((fertig, fehler) => {
          const q = indexedDB.open('baustellenbuch');
          q.onerror = () => fehler(q.error);
          q.onsuccess = () => {
            const db = q.result;
            const t = db.transaction('sketches', 'readwrite');
            t.objectStore('sketches').put({ id: 'alt1', projectId, titel: 'Altbestand', width: 1200, height: 1600, strokes, hasBackground: false, thumb: null, createdAt: 1, updatedAt: 1 });
            t.oncomplete = () => {
              db.close();
              fertig();
            };
            t.onerror = () => fehler(t.error);
          };
        }),
      { projectId: projekt.id, strokes: alt },
    );
    await page.goto(`/#/p/${projekt.id}/skizze/alt1`);
    const flaeche = page.locator(ZEICHENFLAECHE);
    await flaeche.waitFor();
    await expect(page.getByRole('button', { name: 'Raster', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.sk-massstab')).toHaveText('Maßstab setzen');

    // Eine Änderung an der Zeichnung: Raster-Feld bleibt weg, alte Striche bleiben exakt.
    await werkzeug(page, 'Stift').click();
    await ziehe(page, flaeche, [[100, 1200], [500, 1300], [800, 1250]]);
    await page.getByRole('button', { name: 'Fertig' }).click();
    await hauptbereich(page).locator('.thumbs.wide .thumb').first().waitFor();
    let [s] = await skizzen(page);
    expect('raster' in s).toBe(false);
    expect(s.strokes.slice(0, 5)).toEqual(alt);
    expect(s.strokes).toHaveLength(6);

    // Erst eine Änderung der Raster-Einstellungen legt `raster` an.
    await hauptbereich(page).locator('.thumbs.wide .thumb').first().click();
    await flaeche.waitFor();
    await page.getByRole('button', { name: 'Raster', exact: true }).click();
    await page.getByRole('button', { name: 'Fertig' }).click();
    await hauptbereich(page).locator('.thumbs.wide .thumb').first().waitFor();
    [s] = await skizzen(page);
    expect(s.raster).toEqual({ zelle: 80, meterProZelle: 0.5, sichtbar: true, einrasten: false });
    expect(s.strokes.slice(0, 5)).toEqual(alt);
  });

  test('Skizze mit allen neuen Werkzeugen übersteht Sicherung und Einspielen (Prüfung beim Einspielen)', async ({ page, browser }, testInfo) => {
    const flaeche = await neueSkizze(page);
    await werkzeug(page, 'Bemaßung').click();
    await ziehe(page, flaeche, [[80, 240], [400, 240]]);
    await werkzeug(page, 'Symbol').click();
    await page.getByRole('button', { name: 'Verteiler', exact: true }).click();
    await tippe(page, flaeche, [640, 480]);
    await page.getByRole('button', { name: 'Drehen' }).click();
    await werkzeug(page, 'Text / Maß').click();
    await tippe(page, flaeche, [320, 640]);
    await page.locator('input[name=text]').fill('Küche');
    await page.getByRole('button', { name: 'Einfügen' }).click();
    await werkzeug(page, 'Auswahl').click();
    await tippe(page, flaeche, [320 + 20, 640]);
    await page.getByRole('button', { name: 'Drehen' }).click();
    await page.getByRole('button', { name: 'Fertig' }).click();
    await hauptbereich(page).locator('.thumbs.wide .thumb').first().waitFor();
    const vorher = (await skizzen(page))[0];
    expect(vorher.strokes.map((t: any) => t.tool)).toEqual(['mass', 'symbol', 'text']);
    expect(vorher.strokes[2].rotation).toBe(90);

    // Ein Pfad ohne Umlaute: Der Testtitel (mit „ü“) steckt sonst im Ausgabeordner und Chromium nimmt die Datei nicht an.
    const datei = join(mkdtempSync(join(tmpdir(), 'skizze-')), 'sicherung.json');
    await sicherungErstellen(page, datei);
    const u = testInfo.project.use;
    const kontext = await browser.newContext({
      baseURL: u.baseURL,
      locale: 'de-DE',
      viewport: u.viewport,
      userAgent: u.userAgent,
      deviceScaleFactor: u.deviceScaleFactor,
      isMobile: u.isMobile,
      hasTouch: u.hasTouch,
      acceptDownloads: true,
    });
    try {
      const neu = await kontext.newPage();
      neu.on('dialog', (d) => d.accept());
      await neu.goto('/#/');
      await neu.getByText('Noch keine Baustelle').waitFor();
      await neu.goto('/#/einstellungen');
      await neu.locator('input[type=file]').setInputFiles(datei);
      await expect.poll(() => anzahl(neu, ['sketches'])).toBe(1);
      const [nachher] = await tabelle(neu, 'sketches');
      expect(nachher.strokes).toEqual(vorher.strokes);
      expect(nachher.raster).toEqual(vorher.raster);
    } finally {
      await kontext.close();
    }
  });
});
