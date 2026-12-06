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
      if (document.visibilityState === 'visible') pruefe();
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
