import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// base './' => die App läuft unter jedem Pfad (z. B. GitHub Pages /repo-name/).
function baustand(): string {
  const sha = (process.env.GITHUB_SHA ?? '').slice(0, 7) || (() => {
    try {
      return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      return 'lokal';
    }
  })();
  const datum = new Date().toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${datum} (${sha})`;
}

export default defineConfig({
  base: './',
  // Unit-Tests liegen neben dem Code; e2e/ gehört Playwright.
  test: { include: ['src/**/*.test.ts'] },
  // Version mit Baustand, damit man in den Einstellungen sieht, ob ein Update angekommen ist.
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version} · Stand ${baustand()}`) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Baustellenbuch',
        short_name: 'Baustelle',
        description: 'Baustellenerfassung für Handwerker: Stunden, Material, Notizen, Fotos, Skizzen.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f2f2f7',
        theme_color: '#1f3a5f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
