import { formatDe } from './format';
import { err, finiteResult, requireFinite, type Result } from './result';

/**
 * Pt1000 nach IEC 60751 (Callendar-Van-Dusen, Klasse-unabhängig, Nennkennlinie).
 *
 *  T >= 0 °C:  R = R0 · (1 + A·T + B·T²)
 *  T <  0 °C:  R = R0 · (1 + A·T + B·T² + C·(T − 100)·T³)
 * mit R0 = 1000 Ω, A = 3,9083e-3, B = −5,775e-7, C = −4,183e-12.
 * Gültiger Bereich der Norm: −200 … +850 °C; außerhalb wird ein Fehler gemeldet.
 * Toleranzklassen (A, B, …) des Fühlers sind nicht berücksichtigt.
 */
export const PT_R0 = 1000;
export const PT_A = 3.9083e-3;
export const PT_B = -5.775e-7;
export const PT_C = -4.183e-12;
export const PT_T_MIN = -200;
export const PT_T_MAX = 850;

function rawResistance(t: number): number {
  const base = 1 + PT_A * t + PT_B * t * t;
  return PT_R0 * (t < 0 ? base + PT_C * (t - 100) * t ** 3 : base);
}

export const PT_R_MIN = rawResistance(PT_T_MIN);
export const PT_R_MAX = rawResistance(PT_T_MAX);

/** Widerstand [Ω] aus Temperatur [°C]. */
export function pt1000Resistance(tempC: number): Result<number> {
  const e = requireFinite({ Temperatur: tempC });
  if (e) return err(e);
  if (tempC < PT_T_MIN || tempC > PT_T_MAX) {
    return err(`Temperatur außerhalb des Bereichs ${formatDe(PT_T_MIN)} … ${formatDe(PT_T_MAX)} °C`);
  }
  return finiteResult(rawResistance(tempC));
}

/**
 * Temperatur [°C] aus Widerstand [Ω].
 * R >= 1000 Ω: analytisch, T = (−A + √(A² − 4B(1 − R/R0))) / (2B).
 * R <  1000 Ω: Bisektion auf [−200, 0] °C (monoton steigend), 100 Schritte (weit unter 1e-9 K).
 */
export function pt1000Temperature(ohm: number): Result<number> {
  const e = requireFinite({ Widerstand: ohm });
  if (e) return err(e);
  if (ohm < PT_R_MIN || ohm > PT_R_MAX) {
    return err(`Widerstand außerhalb des Bereichs ${formatDe(PT_R_MIN, 2)} … ${formatDe(PT_R_MAX, 2)} Ω`);
  }
  if (ohm >= PT_R0) {
    const disc = PT_A * PT_A - 4 * PT_B * (1 - ohm / PT_R0);
    return finiteResult((-PT_A + Math.sqrt(Math.max(0, disc))) / (2 * PT_B));
  }
  let lo = PT_T_MIN;
  let hi = 0;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (rawResistance(mid) < ohm) lo = mid;
    else hi = mid;
  }
  return finiteResult((lo + hi) / 2);
}
