import { formatDe } from './format';
import { err, finiteResult, ok, requireNonNegative, requirePositive, type Result } from './result';

/**
 * kv-Wert (Wasser, ca. 20 °C).
 *
 * Formel: kv = V̇ / √Δp
 * Einheiten: kv in m³/h bei 1 bar Druckabfall, V̇ in m³/h, Δp in bar.
 * Annahmen: Wasser, turbulente Strömung, keine Kavitation.
 */
export function kvFromFlowDp(flowM3h: number, dpBar: number): Result<number> {
  const e = requirePositive({ Volumenstrom: flowM3h, Druckverlust: dpBar });
  if (e) return err(e);
  return finiteResult(flowM3h / Math.sqrt(dpBar));
}

/** Volumenstrom V̇ [m³/h] = kv · √Δp. */
export function flowFromKvDp(kv: number, dpBar: number): Result<number> {
  const e = requirePositive({ kv, Druckverlust: dpBar });
  if (e) return err(e);
  return finiteResult(kv * Math.sqrt(dpBar));
}

/** Druckverlust Δp [bar] = (V̇ / kv)². */
export function dpFromKvFlow(kv: number, flowM3h: number): Result<number> {
  const e = requirePositive({ kv, Volumenstrom: flowM3h });
  if (e) return err(e);
  return finiteResult((flowM3h / kv) ** 2);
}

/** Faustregel-Grenzen der Ventilautorität (keine Norm, übliche Praxiswerte). */
export const AUTHORITY_LOW = 0.3;
export const AUTHORITY_HIGH = 0.7;

export type AuthorityRating = 'zu-niedrig' | 'ok' | 'hoch';

export interface Authority {
  a: number;
  rating: AuthorityRating;
  /** Hinweistext; immer als Faustregel gekennzeichnet, wenn eine Warnung vorliegt. */
  hint: string | null;
}

/**
 * Ventilautorität a = Δp_Ventil(offen) / (Δp_Ventil(offen) + Δp_Reststrang).
 * Einheiten: beide Drücke in derselben Einheit (z. B. bar oder kPa); a ist dimensionslos, 0 < a <= 1.
 * Δp_Reststrang darf 0 sein (dann a = 1).
 * Bewertung (Faustregel, keine Norm): a < 0,3 schlechte Regelbarkeit (Kennlinie verzerrt),
 * a > 0,7 Ventil kann überdimensioniert hart/klein sein bzw. Druckverlust unnötig hoch.
 */
export function valveAuthority(dpValveOpen: number, dpRest: number): Result<Authority> {
  const e1 = requirePositive({ 'Δp Ventil (offen)': dpValveOpen });
  if (e1) return err(e1);
  const e2 = requireNonNegative({ 'Δp Reststrang': dpRest });
  if (e2) return err(e2);
  const r = finiteResult(dpValveOpen / (dpValveOpen + dpRest));
  if (!r.ok) return r;
  const a = r.value;
  if (a < AUTHORITY_LOW) {
    return ok({
      a,
      rating: 'zu-niedrig',
      hint: `Faustregel: a < ${formatDe(AUTHORITY_LOW)} – Regelverhalten oft schlecht, Ventil evtl. zu groß gewählt.`,
    });
  }
  if (a > AUTHORITY_HIGH) {
    return ok({
      a,
      rating: 'hoch',
      hint: `Faustregel: a > ${formatDe(AUTHORITY_HIGH)} – gute Regelbarkeit, aber Ventil-Druckverlust ggf. unnötig hoch.`,
    });
  }
  return ok({ a, rating: 'ok', hint: null });
}
