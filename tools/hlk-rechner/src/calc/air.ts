import { err, finiteResult, requirePositive, type Result } from './result';

/** Luftdichte [kg/m³], fester Normwert-Näherung (ca. 20 °C, Meereshöhe). Keine Höhen-/Temperaturkorrektur. */
export const AIR_DENSITY = 1.2;
/** Spezifische Wärmekapazität der Luft [kJ/(kg·K)]. */
export const AIR_CP = 1.005;

/** Luftwechsel n [1/h] = V̇ [m³/h] / V_Raum [m³]. */
export function airChangeRate(flowM3h: number, roomVolumeM3: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Raumvolumen: roomVolumeM3 });
  if (e) return err(e);
  return finiteResult(flowM3h / roomVolumeM3);
}

/**
 * Heiz-/Kühlleistung (fühlbar) der Luft.
 * Formel: Q [kW] = V̇ [m³/h] · ρ · cp · ΔT / 3600, mit ρ = 1,2 kg/m³, cp = 1,005 kJ/(kg·K).
 * ΔT [K] ist der Betrag der Temperaturdifferenz (> 0). Keine Feuchte (latente Last) berücksichtigt.
 */
export function airPower(flowM3h: number, deltaTK: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Temperaturdifferenz: deltaTK });
  if (e) return err(e);
  return finiteResult((flowM3h * AIR_DENSITY * AIR_CP * deltaTK) / 3600);
}

/**
 * Luftgeschwindigkeit im runden Kanal.
 * Formel: v [m/s] = (V̇ [m³/h] / 3600) / A, A = π · d² / 4, d in mm (intern in m umgerechnet).
 */
export function velocityRound(flowM3h: number, diameterMm: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Durchmesser: diameterMm });
  if (e) return err(e);
  const d = diameterMm / 1000;
  return finiteResult(flowM3h / 3600 / ((Math.PI * d * d) / 4));
}

/** Luftgeschwindigkeit im Rechteckkanal: v = (V̇/3600) / (a · b), Seiten in mm. */
export function velocityRect(flowM3h: number, widthMm: number, heightMm: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Breite: widthMm, Höhe: heightMm });
  if (e) return err(e);
  return finiteResult(flowM3h / 3600 / ((widthMm / 1000) * (heightMm / 1000)));
}
