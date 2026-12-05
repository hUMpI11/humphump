import { flowFromPower, powerFromFlow, spreadFromPowerFlow } from '../../calc/water';
import type { CalcDef } from '../model';
import { single, sig } from './util';

const power = { id: 'power', label: 'Leistung', unit: 'kW', libName: 'Leistung', placeholder: 'z. B. 10' };
const flow = { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 0,5' };
const spread = { id: 'spread', label: 'Spreizung', unit: 'K', libName: 'Spreizung', hint: 'Vorlauf minus Rücklauf', placeholder: 'z. B. 20' };

export const wasser: CalcDef = {
  id: 'wasser',
  group: 'wasser',
  title: 'Leistung, Volumenstrom, Spreizung',
  subtitle: 'Heizkreis mit Wasser',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'flow',
      label: 'Volumenstrom',
      fields: [power, spread],
      compute: (v) => single(flowFromPower(v.power, v.spread), 'Volumenstrom', 'm³/h', sig(4)),
    },
    {
      id: 'power',
      label: 'Leistung',
      fields: [flow, spread],
      compute: (v) => single(powerFromFlow(v.flow, v.spread), 'Leistung', 'kW', sig(4)),
    },
    {
      id: 'spread',
      label: 'Spreizung',
      fields: [power, flow],
      compute: (v) => single(spreadFromPowerFlow(v.power, v.flow), 'Spreizung', 'K', sig(4)),
    },
  ],
  formula: [
    'Formel: Q [kW] = 1,163 · V̇ [m³/h] · ΔT [K]',
    'Die Konstante 1,163 kWh/(m³·K) entspricht ρ·cp von Wasser (ca. 1000 kg/m³ · 4,18 kJ/(kg·K) / 3600).',
    'Annahmen: reines Wasser, Dichte und spezifische Wärme als konstant (nahe 20–60 °C); Glykolgemische weichen ab und werden hier nicht abgebildet.',
    'Einheiten: Leistung kW, Volumenstrom m³/h, Spreizung K (Vor- minus Rücklauftemperatur, größer 0).',
  ],
};
