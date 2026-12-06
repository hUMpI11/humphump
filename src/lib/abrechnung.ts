import type { Expense, TimeEntry } from '../db';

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
  zeiten: TimeEntry[],
  auslagen: Expense[],
  stundensatzCent: number | undefined,
  opts: { von?: string; bis?: string; status?: AbrechnungsStatus; nurRegie?: boolean } = {},
): Abrechnung {
  const { von = '', bis = '', status = 'alle', nurRegie = false } = opts;
  const passt = (e: { datum: string; regie: boolean; abgerechnet?: boolean }) =>
    (!von || e.datum >= von) && (!bis || e.datum <= bis) && (!nurRegie || e.regie) && (status === 'alle' || (status === 'abgerechnet') === !!e.abgerechnet);
  const minuten = zeiten.filter(passt).reduce((s, t) => s + t.minuten, 0);
  const auslagenCent = auslagen.filter(passt).reduce((s, a) => s + a.betragCent, 0);
  // Erst die Gesamtminuten mit dem Satz multiplizieren, dann einmal runden – sonst summieren sich Rundungsfehler je Eintrag.
  const stundenCent = stundensatzCent !== undefined && stundensatzCent >= 0 ? Math.round((minuten * stundensatzCent) / 60) : null;
  return { minuten, stundenCent, auslagenCent, summeCent: stundenCent === null ? null : stundenCent + auslagenCent };
}
