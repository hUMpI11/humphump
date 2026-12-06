import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// base './' => läuft unter jedem Pfad (z. B. /humphump/rechner/ auf GitHub Pages).
export default defineConfig({
  base: './',
  test: { include: ['src/**/*.test.ts'] },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['rechner-icon.svg'],
      manifest: {
        name: 'HLK/MSR-Rechner',
        short_name: 'HLK-Rechner',
        description: 'Offline-Rechner für Heizung, Lüftung und MSR.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f2f2f7',
        theme_color: '#0f5c63',
        icons: [
          { src: 'rechner-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'rechner-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'rechner-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
