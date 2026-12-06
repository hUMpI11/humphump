import { describe, expect, it } from 'vitest';
import { innerDiameterMm, velocityFromDiameter } from './pipe';

describe('pipe', () => {
  // Handrechnung: A = (1/3600)/1 = 2,7778e-4 m²; d = √(4A/π) = 0,018806 m = 18,81 mm
  it('1 m³/h bei 1 m/s -> d = 18,81 mm', () => {
    const r = innerDiameterMm(1, 1);
    expect(r.ok && r.value).toBeCloseTo(18.806, 2);
  });
  // Handrechnung: 36 m³/h = 0,01 m³/s; A(100 mm) = 7,854e-3 m²; v = 1,2732 m/s
  it('36 m³/h in DN 100 -> 1,2732 m/s', () => {
    const r = velocityFromDiameter(36, 100);
    expect(r.ok && r.value).toBeCloseTo(1.2732, 4);
  });
  it('Roundtrip', () => {
    const d = innerDiameterMm(5, 0.8);
    expect(d.ok).toBe(true);
    if (d.ok) {
      const v = velocityFromDiameter(5, d.value);
      expect(v.ok && v.value).toBeCloseTo(0.8, 9);
    }
  });
  it('Grenzfälle', () => {
    for (const bad of [0, -1, NaN, Infinity]) {
      expect(innerDiameterMm(bad, 1).ok).toBe(false);
      expect(innerDiameterMm(1, bad).ok).toBe(false);
      expect(velocityFromDiameter(bad, 20).ok).toBe(false);
      expect(velocityFromDiameter(1, bad).ok).toBe(false);
    }
  });
});
