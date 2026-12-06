import { innerDiameterMm, velocityFromDiameter } from '../../calc/pipe';
import type { CalcDef, FieldDef } from '../model';
import { single, dec } from './util';

const flow: FieldDef = { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 2' };

export const rohr: CalcDef = {
  id: 'rohr',
  group: 'rohr',
  title: 'Rohr: Durchmesser und Geschwindigkeit',
  subtitle: 'Aus Volumenstrom',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'd',
      label: 'Innendurchmesser',
      fields: [flow, { id: 'v', label: 'Geschwindigkeit', unit: 'm/s', libName: 'Geschwindigkeit', hint: 'Zielwert im Rohr', placeholder: 'z. B. 1' }],
      compute: (v) => single(innerDiameterMm(v.flow, v.v), 'Innendurchmesser d', 'mm', dec(1)),
    },
    {
      id: 'v',
      label: 'Geschwindigkeit',
      fields: [flow, { id: 'd', label: 'Innendurchmesser', unit: 'mm', libName: 'Innendurchmesser', hint: 'Innen, nicht Nennweite oder außen', placeholder: 'z. B. 32' }],
      compute: (v) => single(velocityFromDiameter(v.flow, v.d), 'Geschwindigkeit v', 'm/s', dec(2)),
    },
  ],
  formula: [
    'Kontinuität: V̇ = v · A, mit A = π · d² / 4.',
    'Innendurchmesser: d [mm] = 1000 · √(4 · V̇/3600 / (π · v)); Geschwindigkeit: v [m/s] = (V̇/3600) / (π · d² / 4), d in mm.',
    'Einheiten: V̇ in m³/h, v in m/s, d (Innendurchmesser) in mm. Annahmen: inkompressibel, voll durchströmtes Rohr. Ein Druckverlust ist bewusst nicht enthalten.',
  ],
};
