import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { ErrorBoundary, GlobalErrors } from './components/Problems';
import './styles.css';

registerSW({
  immediate: true,
  // Der Browser sucht nur unregelmäßig nach einer neuen Version (am iPhone teils erst nach mehreren Starts).
  // Deshalb selbst nachsehen: beim Start und jedes Mal, wenn die App aus dem Hintergrund zurückkommt.
  // Bewusst kein Zeitintervall: Ein Update lädt die Seite neu, das soll nicht mitten in einer Eingabe passieren.
  onRegisteredSW(_url, registrierung) {
    if (!registrierung) return;
    const pruefe = () => void registrierung.update().catch(() => undefined);
    pruefe();
    document.addEventListener('visibilitychange', () => {
      // Ein gefundenes Update lädt die App sofort neu. Daher nicht prüfen, solange ein Formular, die Skizze oder
      // die Unterschrift offen ist (auch der Kamera-Dialog kann die App kurz in den Hintergrund schicken).
      if (document.visibilityState === 'visible' && !document.querySelector('.sheet-backdrop, .editor, .signpad')) pruefe();
    });
  },
});

// Bittet den Browser, die Daten nicht automatisch zu löschen. Keine Garantie – Sicherung bleibt Pflicht.
navigator.storage?.persist?.().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <GlobalErrors />
  </StrictMode>,
);
