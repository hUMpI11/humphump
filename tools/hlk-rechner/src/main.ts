// Platzhalter: Die Oberfläche folgt. Zeigt nur, dass die Bibliothek eingebunden ist.
import { flowFromPower } from './calc/water';
import { formatDe } from './calc/format';

const r = flowFromPower(10, 20);
const app = document.getElementById('app');
if (app) {
  app.textContent = `HLK/MSR-Rechner – Platzhalter. Beispiel: 10 kW bei 20 K = ${
    r.ok ? formatDe(r.value, 3) : r.error
  } m³/h`;
}
