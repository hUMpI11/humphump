import { test, expect, baustelleAnlegen, stundenDirekt, tab, hauptbereich, istIpad } from './helpers';
import type { Page } from '@playwright/test';

/** Läuft in beiden Projekten (iPhone, iPad quer) und je in Hell und Dunkel. */
const SCHEMAS = ['light', 'dark'] as const;

const TABS = ['Übersicht', 'Stunden', 'Material', 'Notizen', 'Fotos', 'Skizzen', 'Protokolle'];

async function keinHorizontalesScrollen(page: Page, wo: string) {
  const r = await page.evaluate(() => {
    const zu = (e: Element) => e.scrollWidth - e.clientWidth;
    const bereiche = Array.from(document.querySelectorAll('.scroll, .sidebar, .main')).map((e) => zu(e));
    return { dok: zu(document.documentElement), bereiche, innen: window.innerWidth };
  });
  expect(r.dok, `${wo}: Dokument scrollt waagerecht`).toBeLessThanOrEqual(1);
  for (const b of r.bereiche) expect(b, `${wo}: Bereich scrollt waagerecht`).toBeLessThanOrEqual(1);
}

/** Sichtbare Bedienelemente, die kleiner als 44 px sind (Höhe; Breite bei reinen Symbolknöpfen). */
async function zuKleineBedienelemente(page: Page) {
  return page.evaluate(() => {
    const MIN = 43.5; // 44 px minus Rundung
    const treffer: string[] = [];
    const sichtbar = (e: Element) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    for (const e of Array.from(document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]'))) {
      if (!sichtbar(e)) continue;
      // Ausnahme: Kontrollkästchen/Radio – die umgebende Beschriftung (.check) ist die Touch-Fläche und mindestens 44 px hoch.
      if (e instanceof HTMLInputElement && (e.type === 'checkbox' || e.type === 'radio')) {
        const l = e.closest('label, .check');
        if (l && l.getBoundingClientRect().height >= MIN) continue;
      }
      // Ausnahme: Link, der Fließtext-Teil eines größeren Elements ist, wird über das Elternelement bedient (Karten-Link).
      const r = e.getBoundingClientRect();
      if (r.height < MIN) treffer.push(`${e.tagName.toLowerCase()}.${(e as HTMLElement).className} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.height)}px hoch`);
      if (!(e instanceof HTMLInputElement) && !(e instanceof HTMLSelectElement) && r.width < MIN && (e.textContent || '').trim().length < 3) treffer.push(`${e.tagName.toLowerCase()}.${(e as HTMLElement).className} ${Math.round(r.width)}px breit`);
    }
    return treffer;
  });
}

async function seed(page: Page) {
  await baustelleAnlegen(page, { name: 'Schule – MSR', kunde: 'Stadt', adresse: 'Schulweg 4', telefon: '0170 1234567', gewerke: ['MSR'] });
  await tab(page, 'Stunden');
  await stundenDirekt(page, '4,5', 'Regler montiert');
  await stundenDirekt(page, '2', 'Zusatzarbeit', true);
}

for (const schema of SCHEMAS) {
  test.describe(`Design (${schema})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: schema });
    });

    test('kein waagerechtes Scrollen und Bedienelemente mindestens 44 px', async ({ page }) => {
      await seed(page);
      const id = page.url().match(/\/p\/([^/]+)/)![1];

      await page.goto('/#/');
      await page.locator('.card-link').first().waitFor();
      await keinHorizontalesScrollen(page, 'Startseite');
      expect(await zuKleineBedienelemente(page), 'Startseite').toEqual([]);

      for (const t of TABS) {
        await page.goto(`/#/p/${id}/uebersicht`);
        await tab(page, t);
        await expect(hauptbereich(page).getByRole('link', { name: t, exact: true })).toHaveAttribute('aria-current', 'page');
        await keinHorizontalesScrollen(page, `Baustelle ${t}`);
        expect(await zuKleineBedienelemente(page), `Baustelle ${t}`).toEqual([]);
      }

      await page.goto(`/#/p/${id}/stunden`);
      await page.getByRole('button', { name: 'Stunden eintragen' }).click();
      await expect(page.locator('.sheet')).toBeVisible();
      expect(await zuKleineBedienelemente(page), 'Stundenformular').toEqual([]);
      await page.getByRole('button', { name: 'Abbrechen' }).click();

      await page.goto(`/#/p/${id}/bericht`);
      await page.locator('.report').waitFor();
      await keinHorizontalesScrollen(page, 'Bericht');
      expect(await zuKleineBedienelemente(page), 'Bericht').toEqual([]);

      await page.goto('/#/einstellungen');
      await page.getByRole('heading', { name: 'Einstellungen' }).first().waitFor();
      await keinHorizontalesScrollen(page, 'Einstellungen');
      expect(await zuKleineBedienelemente(page), 'Einstellungen').toEqual([]);
    });

    test('Kontrast der zentralen Farbpaare mindestens 4,5:1 (Bedienelemente und Linien 3:1)', async ({ page }) => {
      await page.goto('/#/');
      const werte = await page.evaluate(() => {
        const namen = ['bg', 'surface', 'surface-2', 'text', 'muted', 'line-strong', 'accent', 'accent-text', 'accent-soft', 'success', 'success-bg', 'warn-bg', 'warn-text', 'danger', 'danger-bg', 'danger-solid', 'danger-solid-text'];
        // Farbe über ein Canvas in RGB umrechnen (unabhängig von der Schreibweise im CSS).
        const c = document.createElement('canvas').getContext('2d')!;
        const rgb = (v: string): [number, number, number] => {
          c.fillStyle = '#000';
          c.fillStyle = v.trim();
          c.fillRect(0, 0, 1, 1);
          const d = c.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2]];
        };
        const out: Record<string, [number, number, number]> = {};
        for (const n of namen) out[n] = rgb(getComputedStyle(document.documentElement).getPropertyValue('--' + n));
        return out;
      });
      const lum = ([r, g, b]: number[]) => {
        const f = (x: number) => {
          const s = x / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const kontrast = (a: string, b: string) => {
        const [l1, l2] = [lum(werte[a]), lum(werte[b])].sort((x, y) => y - x);
        return (l1 + 0.05) / (l2 + 0.05);
      };
      const text: [string, string][] = [
        ['text', 'bg'], ['text', 'surface'], ['text', 'surface-2'],
        ['muted', 'bg'], ['muted', 'surface'], ['muted', 'surface-2'],
        ['accent', 'bg'], ['accent', 'surface'], ['accent', 'accent-soft'], ['accent-text', 'accent'],
        ['warn-text', 'warn-bg'], ['danger', 'bg'], ['danger', 'surface'], ['danger', 'danger-bg'],
        ['success', 'success-bg'], ['success', 'surface'], ['danger-solid-text', 'danger-solid'],
      ];
      for (const [a, b] of text) expect(kontrast(a, b), `${a} auf ${b} (${schema})`).toBeGreaterThanOrEqual(4.5);
      const bedienung: [string, string][] = [['line-strong', 'bg'], ['line-strong', 'surface'], ['accent', 'surface']];
      for (const [a, b] of bedienung) expect(kontrast(a, b), `${a} auf ${b} (${schema})`).toBeGreaterThanOrEqual(3);
    });

    test('Vorschlags-Chips im Stundenformular fließen nebeneinander', async ({ page }) => {
      await seed(page);
      await page.getByRole('button', { name: 'Stunden eintragen' }).click();
      const chips = page.locator('.sheet .suggest button.chip');
      await expect(chips.nth(1)).toBeVisible();
      const tops = await chips.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(tops.filter((t) => t === tops[0]).length, 'mindestens zwei Chips in der ersten Zeile').toBeGreaterThanOrEqual(2);
    });

    test('iPad: Tab-Beschriftungen sind nicht abgeschnitten', async ({ page }, info) => {
      test.skip(!istIpad(info.project.name), 'nur iPad');
      await seed(page);
      const abgeschnitten = await page.locator('.main .tabbar a span').evaluateAll((els) =>
        els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent),
      );
      expect(abgeschnitten).toEqual([]);
    });

    test('Formular deckt am schmalen Bildschirm alles ab, am iPad bleibt es ein Dialog', async ({ page }) => {
      await seed(page);
      await page.getByRole('button', { name: 'Stunden eintragen' }).click();
      const sheet = page.locator('.sheet');
      await expect(sheet).toBeVisible();
      const r = await page.evaluate(() => {
        const b = document.querySelector('.sheet')!.getBoundingClientRect();
        const oben = document.elementFromPoint(window.innerWidth / 2, 3);
        return { top: b.top, left: b.left, width: b.width, height: b.height, w: window.innerWidth, h: window.innerHeight, obenImSheet: !!oben?.closest('.sheet') };
      });
      if (r.w < 700) {
        expect(r.top).toBeLessThanOrEqual(0.5);
        expect(r.height).toBeGreaterThanOrEqual(r.h - 1);
        expect(r.width).toBeGreaterThanOrEqual(r.w - 1);
        expect(r.obenImSheet, 'oben liegt kein Seiteninhalt frei').toBe(true);
      } else {
        expect(r.height).toBeLessThan(r.h);
      }
      // Speichern liegt am unteren Rand der Fläche (Daumen), nicht mitten im Formular
      const speichern = page.getByRole('button', { name: 'Speichern', exact: true });
      await speichern.scrollIntoViewIfNeeded();
      const sb = (await speichern.boundingBox())!;
      expect(sb.y + sb.height).toBeGreaterThan(r.h * 0.6);
    });

    test('Formulare und Unterschrift hängen weiterhin direkt an body', async ({ page }) => {
      await seed(page);
      await page.getByRole('button', { name: 'Stunden eintragen' }).click();
      await expect(page.locator('.sheet-backdrop')).toBeVisible();
      expect(await page.evaluate(() => document.querySelector('.sheet-backdrop')!.parentElement === document.body)).toBe(true);
      await page.getByRole('button', { name: 'Abbrechen' }).click();

      const id = page.url().match(/\/p\/([^/]+)/)![1];
      await page.goto(`/#/p/${id}/bericht`);
      await page.getByRole('button', { name: 'Kunde unterschreiben lassen' }).click();
      await expect(page.locator('.signpad')).toBeVisible();
      expect(await page.evaluate(() => document.querySelector('.signpad')!.parentElement === document.body)).toBe(true);
    });
  });
}
