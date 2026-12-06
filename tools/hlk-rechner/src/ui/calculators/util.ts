import { formatDe, formatSig } from '../../calc/format';
import { ok, type Result } from '../../calc/result';
import type { Outcome, OutputLine } from '../model';

export type Fmt = (n: number) => string;
/**
 * Feste Nachkommastellen, aber ein von null verschiedener Wert erscheint nie als „0“:
 * Wird er auf 0 gerundet, zeigt die Anzeige stattdessen 2 signifikante Stellen (z. B. 0,0040).
 */
export const dec = (digits: number): Fmt => (n) => {
  const text = formatDe(n, digits);
  if (n !== 0 && Number.isFinite(n) && /^-?0$/.test(text)) {
    return new Intl.NumberFormat('de-DE', { minimumSignificantDigits: 2, maximumSignificantDigits: 2 }).format(n);
  }
  return text;
};
export const sig = (digits: number): Fmt => (n) => formatSig(n, digits);

export const line = (label: string, value: number, unit: string, fmt: Fmt): OutputLine => ({
  label,
  text: fmt(value),
  unit: unit || undefined,
});

/** Einzelnes Zahlenergebnis der Bibliothek -> Outcome. Fehler werden unverändert durchgereicht. */
export function single(r: Result<number>, label: string, unit: string, fmt: Fmt): Result<Outcome> {
  if (!r.ok) return r;
  return ok({ main: line(label, r.value, unit, fmt), extras: [], warnings: [] });
}
