import { err, finiteResult, requirePositive, type Result } from './result';

/**
 * Wasser-Heizkreis: Leistung, Volumenstrom, Spreizung.
 *
 * Formel: Q [kW] = 1,163 · V̇ [m³/h] · ΔT [K]
 * Die Konstante 1,163 kWh/(m³·K) entspricht ρ·cp von Wasser (ca. 1000 kg/m³ · 4,18 kJ/(kg·K) / 3600).
 * Annahmen: reines Wasser, Dichte und spezifische Wärme als konstant (nahe 20–60 °C);
 * Glykolgemische weichen ab und werden hier NICHT abgebildet.
 * Einheiten: Leistung kW, Volumenstrom m³/h, Spreizung K (Vor- minus Rücklauftemperatur, > 0).
 */
export const WATER_KWH_PER_M3K = 1.163;

/** Volumenstrom V̇ [m³/h] = Q / (1,163 · ΔT). */
export function flowFromPower(powerKw: number, spreadK: number): Result<number> {
  const e = requirePositive({ Leistung: powerKw, Spreizung: spreadK });
  if (e) return err(e);
  return finiteResult(powerKw / (WATER_KWH_PER_M3K * spreadK));
}

/** Leistung Q [kW] = 1,163 · V̇ · ΔT. */
export function powerFromFlow(flowM3h: number, spreadK: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Spreizung: spreadK });
  if (e) return err(e);
  return finiteResult(WATER_KWH_PER_M3K * flowM3h * spreadK);
}

/** Spreizung ΔT [K] = Q / (1,163 · V̇). */
export function spreadFromPowerFlow(powerKw: number, flowM3h: number): Result<number> {
  const e = requirePositive({ Leistung: powerKw, Volumenstrom: flowM3h });
  if (e) return err(e);
  return finiteResult(powerKw / (WATER_KWH_PER_M3K * flowM3h));
}
