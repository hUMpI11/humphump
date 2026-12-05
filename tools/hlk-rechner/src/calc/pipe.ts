import { err, finiteResult, requirePositive, type Result } from './result';

/**
 * Rohr: Innendurchmesser und Geschwindigkeit aus Volumenstrom.
 * Kontinuität: V̇ = v · A, A = π · d² / 4.
 * Einheiten: V̇ in m³/h, v in m/s, d (Innendurchmesser) in mm.
 * Annahmen: inkompressibel, voll durchströmtes Rohr.
 * Ein Druckverlust ist in v1 bewusst NICHT enthalten.
 */

/** Innendurchmesser d [mm] = 1000 · √(4 · V̇/3600 / (π · v)). */
export function innerDiameterMm(flowM3h: number, velocityMs: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Geschwindigkeit: velocityMs });
  if (e) return err(e);
  return finiteResult(1000 * Math.sqrt((4 * (flowM3h / 3600)) / (Math.PI * velocityMs)));
}

/** Geschwindigkeit v [m/s] = (V̇/3600) / (π · d² / 4), d in mm. */
export function velocityFromDiameter(flowM3h: number, innerDiameterMmValue: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Innendurchmesser: innerDiameterMmValue });
  if (e) return err(e);
  const d = innerDiameterMmValue / 1000;
  return finiteResult(flowM3h / 3600 / ((Math.PI * d * d) / 4));
}
