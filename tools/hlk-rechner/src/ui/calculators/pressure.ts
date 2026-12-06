import type { Choices } from '../model';

/** Druckeinheiten (Datenliste; Faktor = Einheit je bar). */
export const PRESSURE_UNITS = {
  bar: { label: 'bar', perBar: 1 },
  kPa: { label: 'kPa', perBar: 100 },
  mbar: { label: 'mbar', perBar: 1000 },
} as const;

export type PressureUnit = keyof typeof PRESSURE_UNITS;

/** Gewählte Einheit aus den Choices; unbekannte Werte fallen auf bar zurück. */
export function resolveUnit(c: Choices): { label: string; perBar: number } {
  const u = c.punit;
  return Object.prototype.hasOwnProperty.call(PRESSURE_UNITS, u) ? PRESSURE_UNITS[u as PressureUnit] : PRESSURE_UNITS.bar;
}

/** Wert in gewählter Einheit -> bar (vor dem Bibliotheksaufruf). */
export const toBar = (value: number, c: Choices): number => value / resolveUnit(c).perBar;

/** bar -> gewählte Einheit (für die Anzeige). */
export const fromBar = (valueBar: number, c: Choices): number => valueBar * resolveUnit(c).perBar;
