import { formatDe } from './format';
import { err, finiteResult, ok, requireFinite, type Result } from './result';

/**
 * Signalskalierung analoger Normsignale <-> Messwert.
 * Linear: Messwert = Min + (Signal − S0) / (S1 − S0) · (Max − Min). Min/Max frei wählbar
 * (Min = Max ist ungültig; Min > Max ergibt eine fallende Skala und ist erlaubt).
 */
export type SignalType = '4-20mA' | '0-20mA' | '0-10V' | '2-10V';

export const SIGNALS: Record<SignalType, { lo: number; hi: number; unit: 'mA' | 'V' }> = {
  '4-20mA': { lo: 4, hi: 20, unit: 'mA' },
  '0-20mA': { lo: 0, hi: 20, unit: 'mA' },
  '0-10V': { lo: 0, hi: 10, unit: 'V' },
  '2-10V': { lo: 2, hi: 10, unit: 'V' },
};

/**
 * Schwellen für den Fehlerhinweis bei 4–20 mA [mA]. Übliche, an NAMUR NE 43 angelehnte Werte
 * (Ausfall unter ca. 3,6 mA, über ca. 21 mA); die genauen Grenzen sind geräteabhängig und
 * hier keine Normaussage. Bei Bedarf anpassen.
 */
export const FAULT_LOW_MA = 3.6;
export const FAULT_HIGH_MA = 21;

export interface Scaled {
  value: number;
  /** Hinweis, z. B. Drahtbruch/Kurzschluss oder Signal außerhalb des Nennbereichs. */
  warning: string | null;
}

function checkScale(min: number, max: number): string | null {
  const e = requireFinite({ Min: min, Max: max });
  if (e) return e;
  if (min === max) return 'Min und Max dürfen nicht gleich sein';
  return null;
}

/** Messwert aus Signal (mA bzw. V). */
export function signalToValue(type: SignalType, signal: number, min: number, max: number): Result<Scaled> {
  const s = SIGNALS[type];
  if (!s) return err('Unbekannter Signaltyp');
  const e = requireFinite({ Signal: signal }) ?? checkScale(min, max);
  if (e) return err(e);
  const r = finiteResult(min + ((signal - s.lo) / (s.hi - s.lo)) * (max - min));
  if (!r.ok) return r;
  let warning: string | null = null;
  if (type === '4-20mA' && (signal < FAULT_LOW_MA || signal > FAULT_HIGH_MA)) {
    warning = `Drahtbruch/Kurzschluss möglich (Signal < ${formatDe(FAULT_LOW_MA)} mA oder > ${formatDe(FAULT_HIGH_MA)} mA)`;
  } else if (signal < s.lo || signal > s.hi) {
    warning = `Signal außerhalb des Nennbereichs ${formatDe(s.lo)}–${formatDe(s.hi)} ${s.unit}`;
  }
  return ok({ value: r.value, warning });
}

/** Signal (mA bzw. V) aus Messwert. Warnung, wenn der Messwert außerhalb von Min/Max liegt. */
export function valueToSignal(type: SignalType, value: number, min: number, max: number): Result<Scaled> {
  const s = SIGNALS[type];
  if (!s) return err('Unbekannter Signaltyp');
  const e = requireFinite({ Messwert: value }) ?? checkScale(min, max);
  if (e) return err(e);
  const r = finiteResult(s.lo + ((value - min) / (max - min)) * (s.hi - s.lo));
  if (!r.ok) return r;
  const lowEnd = Math.min(min, max);
  const highEnd = Math.max(min, max);
  const warning = value < lowEnd || value > highEnd ? 'Messwert außerhalb des eingestellten Bereichs Min–Max' : null;
  return ok({ value: r.value, warning });
}
