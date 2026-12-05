import { describe, expect, it } from 'vitest';
import { airChangeRate, airPower, velocityRect, velocityRound } from './air';

describe('air', () => {
  it('300 m³/h in 50 m³ -> 6 1/h', () => {
    const r = airChangeRate(300, 50);
    expect(r.ok && r.value).toBeCloseTo(6, 9);
  });
  // Handrechnung: 1000·1,2·1,005·20/3600 = 24120/3600 = 6,7
  it('1000 m³/h, 20 K -> 6,7 kW', () => {
    const r = airPower(1000, 20);
    expect(r.ok && r.value).toBeCloseTo(6.7, 9);
  });
  // Handrechnung: A = 0,4·0,3 = 0,12 m²; v = (1000/3600)/0,12 = 2,3148 m/s
  it('Rechteckkanal 400x300 mm, 1000 m³/h -> 2,3148 m/s', () => {
    const r = velocityRect(1000, 400, 300);
    expect(r.ok && r.value).toBeCloseTo(2.3148, 4);
  });
  // Handrechnung: A = π·0,25²/4 = 0,0490874 m²; v = 0,277778/0,0490874 = 5,6588 m/s
  it('Rundkanal 250 mm, 1000 m³/h -> 5,659 m/s', () => {
    const r = velocityRound(1000, 250);
    expect(r.ok && r.value).toBeCloseTo(5.6588, 3);
  });
  it('Grenzfälle', () => {
    for (const bad of [0, -2, NaN, Infinity]) {
      expect(airChangeRate(bad, 50).ok).toBe(false);
      expect(airChangeRate(300, bad).ok).toBe(false);
      expect(airPower(bad, 20).ok).toBe(false);
      expect(airPower(1000, bad).ok).toBe(false);
      expect(velocityRound(1000, bad).ok).toBe(false);
      expect(velocityRect(1000, bad, 300).ok).toBe(false);
      expect(velocityRect(1000, 400, bad).ok).toBe(false);
    }
  });
  it('kein Infinity bei Überlauf', () => {
    expect(velocityRound(1e300, 1e-300).ok).toBe(false);
  });
});
