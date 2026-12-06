import { airPower } from '../../calc/air';
import type { CalcDef } from '../model';
import { single, sig } from './util';

export const luftleistung: CalcDef = {
  id: 'luftleistung',
  group: 'luft',
  title: 'Luftleistung',
  subtitle: 'Heiz-/Kühlleistung der Luft',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'q',
      label: 'Leistung',
      fields: [
        { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 2000' },
        { id: 'dt', label: 'Temperaturdifferenz', unit: 'K', libName: 'Temperaturdifferenz', hint: 'Betrag, größer 0', placeholder: 'z. B. 15' },
      ],
      compute: (v) => single(airPower(v.flow, v.dt), 'Leistung (fühlbar)', 'kW', sig(4)),
    },
  ],
  formula: [
    'Formel: Q [kW] = V̇ [m³/h] · ρ · cp · ΔT / 3600, mit ρ = 1,2 kg/m³ und cp = 1,005 kJ/(kg·K).',
    'ΔT [K] ist der Betrag der Temperaturdifferenz (größer 0). Die Luftdichte ist ein fester Näherungswert (ca. 20 °C, Meereshöhe) ohne Höhen- oder Temperaturkorrektur. Feuchte (latente Last) ist nicht berücksichtigt.',
  ],
};
