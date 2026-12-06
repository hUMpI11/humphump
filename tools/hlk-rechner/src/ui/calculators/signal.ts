import { signalToValue, valueToSignal, SIGNALS, type SignalType } from '../../calc/signal';
import { ok, type Result } from '../../calc/result';
import type { CalcDef, Choices, Outcome } from '../model';
import { line, sig, dec } from './util';

const type = (c: Choices) => c.type as SignalType;
const sigUnit = (c: Choices) => SIGNALS[type(c)]?.unit ?? '';
const range = (c: Choices) => {
  const s = SIGNALS[type(c)];
  return s ? `${s.lo} bis ${s.hi} ${s.unit}` : '';
};

const minMax = [
  { id: 'min', label: 'Messbereich Min', unit: '', libName: 'Min', signed: true, hint: (c: Choices) => `Messwert am Signalanfang (${SIGNALS[type(c)]?.lo ?? ''} ${sigUnit(c)})`, placeholder: 'z. B. 0' },
  { id: 'max', label: 'Messbereich Max', unit: '', libName: 'Max', signed: true, hint: (c: Choices) => `Messwert am Signalende (${SIGNALS[type(c)]?.hi ?? ''} ${sigUnit(c)})`, placeholder: 'z. B. 100' },
];

export const signal: CalcDef = {
  id: 'signal',
  group: 'msr',
  title: 'Signalskalierung',
  subtitle: '4–20 mA, 0–10 V und Messwert',
  modeLabel: 'Was berechnen?',
  choices: [
    {
      id: 'type',
      label: 'Signalart',
      options: [
        { value: '4-20mA', label: '4–20 mA' },
        { value: '0-20mA', label: '0–20 mA' },
        { value: '0-10V', label: '0–10 V' },
        { value: '2-10V', label: '2–10 V' },
      ],
    },
  ],
  modes: [
    {
      id: 'toValue',
      label: 'Messwert',
      fields: [
        { id: 'signal', label: 'Signal', unit: sigUnit, libName: 'Signal', hint: range, placeholder: 'z. B. 12' },
        ...minMax,
      ],
      compute: (v, c): Result<Outcome> => {
        const r = signalToValue(type(c), v.signal, v.min, v.max);
        if (!r.ok) return r;
        return ok({ main: line('Messwert', r.value.value, '', sig(5)), extras: [], warnings: r.value.warning ? [r.value.warning] : [] });
      },
    },
    {
      id: 'toSignal',
      label: 'Signal',
      fields: [{ id: 'value', label: 'Messwert', unit: '', libName: 'Messwert', signed: true, placeholder: 'z. B. 50' }, ...minMax],
      compute: (v, c): Result<Outcome> => {
        const r = valueToSignal(type(c), v.value, v.min, v.max);
        if (!r.ok) return r;
        return ok({ main: line('Signal', r.value.value, sigUnit(c), dec(3)), extras: [], warnings: r.value.warning ? [r.value.warning] : [] });
      },
    },
  ],
  formula: [
    'Linear: Messwert = Min + (Signal − S0) / (S1 − S0) · (Max − Min), wobei S0/S1 Anfang und Ende des Normsignals sind (4–20 mA, 0–20 mA, 0–10 V, 2–10 V).',
    'Min und Max sind frei wählbar; Min = Max ist ungültig, Min > Max ergibt eine fallende Skala und ist erlaubt.',
    'Fehlerhinweis bei 4–20 mA: Drahtbruch/Kurzschluss möglich unter ca. 3,6 mA oder über ca. 21 mA. Die Werte sind an NAMUR NE 43 angelehnt, die genauen Grenzen sind geräteabhängig und keine Normaussage.',
  ],
};
