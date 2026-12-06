import type { Expense, TimeEntry } from '../db';

// GERÜST – wird von Auftrag N (ui-designer) implementiert. Signaturen bleiben.

export type AbrechnungsStatus = 'alle' | 'offen' | 'abgerechnet';

export interface Abrechnung {
  /** Summe der Minuten der berücksichtigten Stundeneinträge */
  minuten: number;
  /** Stunden × Stundensatz in Cent; null, wenn kein Stundensatz festgelegt ist */
  stundenCent: number | null;
  /** Summe der berücksichtigten Auslagen in Cent */
  auslagenCent: number;
  /** stundenCent + auslagenCent; null, wenn kein Stundensatz festgelegt ist */
  summeCent: number | null;
}

/**
 * Rechnet Stunden × Stundensatz plus Auslagen für einen Zeitraum und Abrechnungsstatus.
 * Kleinunternehmer: keine Umsatzsteuer, Beträge wie auf dem Beleg. Rundung erst am Ende auf ganze Cent.
 */
export function abrechnung(
  _zeiten: TimeEntry[],
  _auslagen: Expense[],
  _stundensatzCent: number | undefined,
  _opts: { von?: string; bis?: string; status?: AbrechnungsStatus; nurRegie?: boolean } = {},
): Abrechnung {
  return { minuten: 0, stundenCent: null, auslagenCent: 0, summeCent: null };
}
