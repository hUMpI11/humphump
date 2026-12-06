import type { Page } from '@playwright/test';
import { test, expect } from './helpers';

/**
 * Der HLK/MSR-Rechner liegt unter /rechner/ (eigener Service Worker, eigener Scope) und teilt sich den
 * Ursprung mit der Baustellen-App. Der Wurzel-SW darf die Navigation dorthin nicht abfangen
 * (workbox navigateFallbackDenylist). Voraussetzung: dist/rechner existiert (npm run build:rechner).
 */

/**
 * Wartet, bis der SW der aktuellen Seite aktiv ist und sie kontrolliert. Die SWs rufen clients.claim()
 * (autoUpdate), ein erzwungenes Neuladen ist unnötig und kollidiert mit der Erstregistrierung.
 */
async function swKontrolliert(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null).catch(() => false))
    .toBe(true);
}

async function baustellenAppAktiv(page: Page) {
  await page.goto('/');
  await expect(page).toHaveTitle('Baustellenbuch');
  await swKontrolliert(page);
}

async function rechnerOeffnen(page: Page) {
  await page.goto('/rechner/');
  await expect(page).toHaveTitle('HLK/MSR-Rechner');
  await expect(page.getByRole('heading', { level: 1, name: 'HLK/MSR-Rechner' }).first()).toBeVisible();
}

async function kvRechnen(page: Page) {
  await page.getByRole('link', { name: /kv-Wert/ }).first().click();
  await page.locator('#f-flow').fill('2');
  await page.locator('#f-dp').fill('0,25');
  const ergebnis = page.getByRole('region', { name: 'Ergebnis' });
  await expect(ergebnis).toContainText(/kv-Wert\s*4\s*m³\/h/);
}

test.describe('HLK/MSR-Rechner unter /rechner/', () => {
  test('nach der Baustellen-App geöffnet: Rechner erscheint, rechnet, hat eigenen SW', async ({ page }) => {
    await baustellenAppAktiv(page);
    await rechnerOeffnen(page);
    await kvRechnen(page);
    await swKontrolliert(page);
    const scopes = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => new URL(r.scope).pathname));
    expect(scopes).toContain('/rechner/');
    expect(scopes).toContain('/');
  });

  test('umgekehrte Reihenfolge: erst Rechner, dann Baustellen-App, beide funktionieren', async ({ page }) => {
    await rechnerOeffnen(page);
    await swKontrolliert(page);
    await kvRechnen(page);

    await page.goto('/');
    await expect(page).toHaveTitle('Baustellenbuch');
    await swKontrolliert(page);

    await rechnerOeffnen(page);
    await kvRechnen(page);
  });

  test('Einheitenwechsel leert Druckfeld: keine Zahl wird unbemerkt in anderer Einheit gelesen', async ({ page }) => {
    await rechnerOeffnen(page);
    await page.getByRole('link', { name: /kv-Wert/ }).first().click();
    await page.locator('#f-flow').fill('2');
    await page.locator('#f-dp').fill('0,25');
    await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText(/kv-Wert\s*4\s*m³\/h/);
    await page.getByRole('radio', { name: 'kPa' }).check();
    await expect(page.locator('#f-dp')).toHaveValue('');
    await expect(page.locator('#f-flow')).toHaveValue('2');
    // Dieselbe Rechnung in kPa liefert denselben kv-Wert.
    await page.locator('#f-dp').fill('25');
    await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText(/kv-Wert\s*4\s*m³\/h/);
  });

  test('Rechner startet ohne Netz, auch wenn die Baustellen-App ebenfalls installiert ist', async ({ page: startSeite, context, seitenfehler }) => {
    let page = startSeite;
    seitenfehler.erlaube(/ERR_INTERNET_DISCONNECTED/);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await baustellenAppAktiv(page);
    await rechnerOeffnen(page);
    await swKontrolliert(page);

    await context.setOffline(true);
    // Frische Seite statt erneutem goto auf derselben: Der Service Worker übernimmt die Seite per
    // clients.claim(), das konnte eine zweite Navigation derselben Seite unterbrechen (flaky).
    await page.close();
    const offlineSeite = await context.newPage();
    // Die Fixture hört nur auf die erste Seite; dieselben Fehlerquellen (u. a. CSP-Verletzungen) hier anbinden.
    offlineSeite.on('console', (m) => m.type() === 'error' && seitenfehler.liste.push(m.text()));
    offlineSeite.on('pageerror', (e) => seitenfehler.liste.push('PAGEERROR ' + e.message));
    try {
      await offlineSeite.goto('/rechner/');
      page = offlineSeite;
      await expect(page).toHaveTitle('HLK/MSR-Rechner');
      await kvRechnen(page);
      // Kopieren (Zwischenablage) geht unter der strengen CSP; Konsolenfehler würden die Fixture melden.
      await page.getByRole('button', { name: /kopieren/ }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/4/);
      // Hinweis-Dialog (natives <dialog>) geht auch offline.
      await page.getByRole('button', { name: 'Hinweis zur Nutzung anzeigen' }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: 'Schließen' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    } finally {
      await context.setOffline(false);
    }
  });
});
