import { formatDe, formatSig } from '../../calc/format';
import { ok, type Result } from '../../calc/result';
import type { Outcome, OutputLine } from '../model';

export type Fmt = (n: number) => string;
export const dec = (digits: number): Fmt => (n) => formatDe(n, digits);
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
