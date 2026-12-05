import { ok } from '../../calc/result';
import { valveAuthority, AUTHORITY_HIGH, AUTHORITY_LOW } from '../../calc/valve';
import { formatDe } from '../../calc/format';
import type { CalcDef } from '../model';
import { dec } from './util';

const RATING_TEXT = {
  'zu-niedrig': 'Zu niedrig (Faustregel)',
  ok: `Im üblichen Bereich (${formatDe(AUTHORITY_LOW)} bis ${formatDe(AUTHORITY_HIGH)}, Faustregel)`,
  hoch: 'Hoch (Faustregel)',
} as const;

export const ventilautoritaet: CalcDef = {
  id: 'ventilautoritaet',
  group: 'wasser',
  title: 'Ventilautorität',
  subtitle: 'Regelbarkeit eines Regelventils',
  modeLabel: 'Was berechnen?',
  choices: [],
  modes: [
    {
      id: 'a',
      label: 'Ventilautorität',
      fields: [
        { id: 'dpValve', label: 'Δp Ventil (offen)', unit: '', libName: 'Δp Ventil (offen)', hint: 'Druckverlust am voll geöffneten Ventil; gleiche Einheit für beide (bar, kPa …)', placeholder: 'z. B. 0,15' },
        { id: 'dpRest', label: 'Δp Reststrang', unit: '', libName: 'Δp Reststrang', hint: '0 ist erlaubt; gleiche Einheit wie Δp Ventil', placeholder: 'z. B. 0,3' },
      ],
      compute: (v) => {
        const r = valveAuthority(v.dpValve, v.dpRest);
        if (!r.ok) return r;
        const { a, rating, hint } = r.value;
        return ok({
          main: { label: 'Ventilautorität a', text: dec(3)(a) },
          extras: [{ label: 'Bewertung', text: RATING_TEXT[rating] }],
          warnings: hint ? [hint] : [],
        });
      },
    },
  ],
  formula: [
    'Formel: a = Δp_Ventil(offen) / (Δp_Ventil(offen) + Δp_Reststrang).',
    'Einheiten: Die Einheit ist egal, aber beide Drücke müssen dieselbe haben (z. B. beide in bar oder beide in kPa); a ist dimensionslos, 0 < a ≤ 1. Δp_Reststrang darf 0 sein (dann a = 1).',
    'Bewertung (Faustregel, keine Norm): a < 0,3 schlechte Regelbarkeit (Kennlinie verzerrt); a > 0,7 gute Regelbarkeit, aber der Ventil-Druckverlust kann unnötig hoch sein.',
  ],
};
