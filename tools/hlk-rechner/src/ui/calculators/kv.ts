import { dpFromKvFlow, flowFromKvDp, kvFromFlowDp } from '../../calc/valve';
import type { CalcDef, FieldDef } from '../model';
import { single, sig } from './util';

const kv: FieldDef = { id: 'kv', label: 'kv-Wert', unit: 'm³/h', libName: 'kv', placeholder: 'z. B. 4' };
const flow: FieldDef = { id: 'flow', label: 'Volumenstrom', unit: 'm³/h', libName: 'Volumenstrom', placeholder: 'z. B. 1,2' };
const dp: FieldDef = { id: 'dp', label: 'Druckverlust Δp', unit: 'bar', libName: 'Druckverlust', hint: '1 bar = 100 kPa', placeholder: 'z. B. 0,1' };

export const kvCalc: CalcDef = {
  id: 'kv',
  group: 'wasser',
  title: 'kv-Wert',
  subtitle: 'Ventil: kv, Volumenstrom, Δp',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    { id: 'kv', label: 'kv-Wert', fields: [flow, dp], compute: (v) => single(kvFromFlowDp(v.flow, v.dp), 'kv-Wert', 'm³/h', sig(4)) },
    { id: 'flow', label: 'Volumenstrom', fields: [kv, dp], compute: (v) => single(flowFromKvDp(v.kv, v.dp), 'Volumenstrom', 'm³/h', sig(4)) },
    { id: 'dp', label: 'Druckverlust', fields: [kv, flow], compute: (v) => single(dpFromKvFlow(v.kv, v.flow), 'Druckverlust Δp', 'bar', sig(4)) },
  ],
  formula: [
    'Formel: kv = V̇ / √Δp; umgestellt V̇ = kv · √Δp und Δp = (V̇ / kv)².',
    'Einheiten: kv in m³/h bei 1 bar Druckabfall, V̇ in m³/h, Δp in bar.',
    'Annahmen: Wasser (ca. 20 °C), turbulente Strömung, keine Kavitation.',
  ],
};
