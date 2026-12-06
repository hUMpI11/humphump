import { describe, expect, it } from 'vitest';
import { pt1000Resistance, pt1000Temperature } from './pt1000';

// Referenz: Pt100-Tabelle IEC 60751 (Werte ×10 für Pt1000): 0 °C 100,00; 100 °C 138,51;
// 200 °C 175,86; −50 °C 80,31. Handrechnung der Formel: 100 °C -> 1385,055 Ω.
describe('Pt1000', () => {
  const R = (t: number) => {
    const r = pt1000Resistance(t);
    if (!r.ok) throw new Error(r.error);
    return r.value;
  };
  it('0 °C -> 1000,00 Ω', () => expect(R(0)).toBeCloseTo(1000, 2));
  it('100 °C -> 1385,06 Ω (± 0,02)', () => expect(Math.abs(R(100) - 1385.06)).toBeLessThanOrEqual(0.02));
  it('200 °C -> 1758,56 Ω (Handrechnung; Pt100-Tabelle 175,86)', () => expect(R(200)).toBeCloseTo(1758.56, 1));
  // Handrechnung -50 °C: 1 − 0,195415 − 0,00144375 − 0,0000784 = 0,803063
  it('−50 °C -> 803,06 Ω (Handrechnung; Pt100-Tabelle 80,31)', () => expect(R(-50)).toBeCloseTo(803.06, 1));
  it('Roundtrip −50 … +200 °C', () => {
    for (let t = -50; t <= 200; t += 2.5) {
      const T = pt1000Temperature(R(t));
      expect(T.ok).toBe(true);
      if (T.ok) expect(Math.abs(T.value - t)).toBeLessThan(1e-6);
    }
  });
  it('Roundtrip an den Normgrenzen', () => {
    for (const t of [-200, -0.001, 0, 850]) {
      const T = pt1000Temperature(R(t));
      expect(T.ok && Math.abs(T.value - t)).toBeLessThan(1e-6);
    }
  });
  it('Temperatur aus Widerstand 1385,06 Ω -> ca. 100 °C', () => {
    const T = pt1000Temperature(1385.06);
    expect(T.ok && T.value).toBeCloseTo(100, 1);
  });
  it('Fehler außerhalb des Bereichs und bei Müll', () => {
    for (const bad of [NaN, Infinity, -Infinity, -201, 851]) expect(pt1000Resistance(bad).ok).toBe(false);
    for (const bad of [NaN, Infinity, 0, -5, 100, 5000]) expect(pt1000Temperature(bad).ok).toBe(false);
  });
});
