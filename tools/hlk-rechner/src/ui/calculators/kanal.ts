import { velocityRect, velocityRound } from '../../calc/air';
import type { CalcDef } from '../model';
import { single, dec } from './util';

export const kanal: CalcDef = {
  id: 'kanal',
  group: 'luft',
  title: 'Kanalgeschwindigkeit',
  subtitle: 'Luftgeschwindigkeit im Kanal',
  modeLabel: 'Was berechnen?',
  choices: [
    {
      id: 'shape',
      label: 'Kanalform',
      options: [
        { value: 'round', label: 'Rund' },
        { value: 'rect', label: 'Rechteckig' },
      ],
    },
  ],
  modes: [
    {
      id: 'v',
      label: 'Geschwindigkeit',
      fields: [
        { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 1500' },
        { id: 'd', label: 'Durchmesser', unit: 'mm', libName: 'Durchmesser', placeholder: 'z. B. 250', showIf: (c) => c.shape === 'round' },
        { id: 'w', label: 'Breite', unit: 'mm', libName: 'Breite', placeholder: 'z. B. 400', showIf: (c) => c.shape === 'rect' },
        { id: 'hgt', label: 'Höhe', unit: 'mm', libName: 'Höhe', placeholder: 'z. B. 200', showIf: (c) => c.shape === 'rect' },
      ],
      compute: (v, c) =>
        single(
          c.shape === 'rect' ? velocityRect(v.flow, v.w, v.hgt) : velocityRound(v.flow, v.d),
          'Geschwindigkeit v',
          'm/s',
          dec(2),
        ),
    },
  ],
  formula: [
    'Rund: v [m/s] = (V̇ [m³/h] / 3600) / A, mit A = π · d² / 4 und d in mm (intern in m umgerechnet).',
    'Rechteckig: v = (V̇ / 3600) / (a · b), Seiten in mm.',
  ],
};
