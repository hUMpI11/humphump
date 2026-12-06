import { airChangeRate } from '../../calc/air';
import type { CalcDef } from '../model';
import { single, sig } from './util';

export const luftwechsel: CalcDef = {
  id: 'luftwechsel',
  group: 'luft',
  title: 'Luftwechsel',
  subtitle: 'Luftwechselrate eines Raums',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'n',
      label: 'Luftwechsel',
      fields: [
        { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 600' },
        { id: 'room', label: 'Raumvolumen', unit: 'm³', libName: 'Raumvolumen', hint: 'Fläche mal Raumhöhe', placeholder: 'z. B. 120' },
      ],
      compute: (v) => single(airChangeRate(v.flow, v.room), 'Luftwechsel n', '1/h', sig(4)),
    },
  ],
  formula: ['Formel: Luftwechsel n [1/h] = V̇ [m³/h] / V_Raum [m³].'],
};
