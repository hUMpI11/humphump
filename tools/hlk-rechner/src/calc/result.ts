/**
 * Gemeinsame Ergebnis- und Prüfhilfen der Rechenbibliothek.
 * Alle Funktionen sind rein (keine Seiteneffekte) und werfen nie bei ungültiger Eingabe,
 * sondern liefern `{ ok: false, error }`. Ein erfolgreiches Ergebnis ist immer endlich
 * (kein NaN, kein Infinity).
 */
export type Ok<T> = { ok: true; value: T };
export type Err = { ok: false; error: string };
export type Result<T> = Ok<T> | Err;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = (error: string): Err => ({ ok: false, error });

/** Endliche Zahl (weder NaN noch ±Infinity, und wirklich vom Typ number). */
export const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Prüft, dass alle Werte endlich und > 0 sind. Gibt eine Fehlermeldung oder null zurück. */
export function requirePositive(fields: Record<string, unknown>): string | null {
  for (const [name, v] of Object.entries(fields)) {
    if (!isNum(v)) return `${name}: keine gültige Zahl`;
    if (v <= 0) return `${name} muss größer als 0 sein`;
  }
  return null;
}

/** Prüft, dass alle Werte endlich und >= 0 sind. */
export function requireNonNegative(fields: Record<string, unknown>): string | null {
  for (const [name, v] of Object.entries(fields)) {
    if (!isNum(v)) return `${name}: keine gültige Zahl`;
    if (v < 0) return `${name} darf nicht negativ sein`;
  }
  return null;
}

/** Prüft, dass alle Werte endlich sind (Vorzeichen egal). */
export function requireFinite(fields: Record<string, unknown>): string | null {
  for (const [name, v] of Object.entries(fields)) {
    if (!isNum(v)) return `${name}: keine gültige Zahl`;
  }
  return null;
}

/** Schließt Überlauf aus: liefert das Ergebnis nur, wenn es endlich ist. */
export function finiteResult(x: number): Result<number> {
  return Number.isFinite(x) ? ok(x) : err('Ergebnis nicht darstellbar (Wert zu groß oder zu klein)');
}
