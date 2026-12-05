import { pt1000Resistance, pt1000Temperature, PT_T_MAX, PT_T_MIN } from '../../calc/pt1000';
import { formatDe } from '../../calc/format';
import type { CalcDef } from '../model';
import { single, dec } from './util';

export const pt1000: CalcDef = {
  id: 'pt1000',
  group: 'msr',
  title: 'Pt1000',
  subtitle: 'Temperatur und Widerstand',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'ohm',
      label: 'Widerstand',
      fields: [{ id: 'temp', label: 'Temperatur', unit: '°C', libName: 'Temperatur', signed: true, hint: `${formatDe(PT_T_MIN)} bis ${formatDe(PT_T_MAX)} °C`, placeholder: 'z. B. 20' }],
      compute: (v) => single(pt1000Resistance(v.temp), 'Widerstand', 'Ω', dec(2)),
    },
    {
      id: 'temp',
      label: 'Temperatur',
      fields: [{ id: 'ohm', label: 'Widerstand', unit: 'Ω', libName: 'Widerstand', hint: 'Gemessen am Fühler', placeholder: 'z. B. 1078' }],
      compute: (v) => single(pt1000Temperature(v.ohm), 'Temperatur', '°C', dec(2)),
    },
  ],
  formula: [
    'Pt1000 nach IEC 60751 (Callendar-Van-Dusen, Nennkennlinie): T ≥ 0 °C: R = R0 · (1 + A·T + B·T²); T < 0 °C: R = R0 · (1 + A·T + B·T² + C·(T − 100)·T³).',
    'Mit R0 = 1000 Ω, A = 3,9083e-3, B = −5,775e-7, C = −4,183e-12. Gültiger Bereich der Norm: −200 … +850 °C; außerhalb wird ein Fehler gemeldet.',
    'Die Toleranzklasse des Fühlers ist nicht berücksichtigt. Rückrechnung: R ≥ 1000 Ω analytisch, darunter per Bisektion im Bereich −200 … 0 °C.',
  ],
};
