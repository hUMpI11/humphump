import { describe, expect, it } from 'vitest';
import { signalToValue, valueToSignal } from './signal';

const v = (r: ReturnType<typeof signalToValue>) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('Signalskalierung', () => {
  it('12 mA (4–20) auf 0–100 -> 50', () => expect(v(signalToValue('4-20mA', 12, 0, 100)).value).toBeCloseTo(50, 9));
  it('4 mA -> Min, 20 mA -> Max', () => {
    expect(v(signalToValue('4-20mA', 4, -20, 80)).value).toBeCloseTo(-20, 9);
    expect(v(signalToValue('4-20mA', 20, -20, 80)).value).toBeCloseTo(80, 9);
  });
  it('0–20 mA: 5 mA auf 0–100 -> 25', () => expect(v(signalToValue('0-20mA', 5, 0, 100)).value).toBeCloseTo(25, 9));
  it('0–10 V: 5 V auf −20…80 -> 30', () => expect(v(signalToValue('0-10V', 5, -20, 80)).value).toBeCloseTo(30, 9));
  it('2–10 V: 6 V auf 0–100 -> 50', () => expect(v(signalToValue('2-10V', 6, 0, 100)).value).toBeCloseTo(50, 9));
  it('fallende Skala (Min > Max): 12 mA auf 100…0 -> 50; 8 mA -> 75', () => {
    expect(v(signalToValue('4-20mA', 8, 100, 0)).value).toBeCloseTo(75, 9);
  });
  it('Rückrichtung: 50 auf 0–100 -> 12 mA, 4–20 mA', () => expect(v(valueToSignal('4-20mA', 50, 0, 100)).value).toBeCloseTo(12, 9));
  it('Rückrichtung: 25 auf 0–100 -> 2,5 V (0–10 V) und 4 V (2–10 V)', () => {
    expect(v(valueToSignal('0-10V', 25, 0, 100)).value).toBeCloseTo(2.5, 9);
    expect(v(valueToSignal('2-10V', 25, 0, 100)).value).toBeCloseTo(4, 9);
  });
  it('Roundtrip', () => {
    const s = v(valueToSignal('4-20mA', 37.5, -10, 90)).value;
    expect(v(signalToValue('4-20mA', s, -10, 90)).value).toBeCloseTo(37.5, 9);
  });
  it('Drahtbruch/Kurzschluss-Hinweis nur bei 4–20 mA außerhalb 3,6…21', () => {
    expect(v(signalToValue('4-20mA', 3.5, 0, 100)).warning).toMatch(/Drahtbruch\/Kurzschluss/);
    expect(v(signalToValue('4-20mA', 21.1, 0, 100)).warning).toMatch(/Drahtbruch\/Kurzschluss/);
    expect(v(signalToValue('4-20mA', 0, 0, 100)).warning).toMatch(/Drahtbruch\/Kurzschluss/);
    expect(v(signalToValue('4-20mA', 3.6, 0, 100)).warning).not.toMatch(/Drahtbruch/);
    expect(v(signalToValue('4-20mA', 21, 0, 100)).warning).not.toMatch(/Drahtbruch/);
    expect(v(signalToValue('4-20mA', 12, 0, 100)).warning).toBeNull();
    expect(v(signalToValue('0-20mA', 0, 0, 100)).warning).toBeNull();
  });
  it('Signal außerhalb Nennbereich bei Spannung -> Warnung', () => {
    expect(v(signalToValue('0-10V', 11, 0, 100)).warning).not.toBeNull();
  });
  it('Messwert außerhalb Min–Max -> Warnung', () => {
    expect(v(valueToSignal('4-20mA', 120, 0, 100)).warning).not.toBeNull();
    expect(v(valueToSignal('4-20mA', 50, 100, 0)).warning).toBeNull();
  });
  it('Fehler: Min = Max, NaN, Infinity, unbekannter Typ', () => {
    expect(signalToValue('4-20mA', 12, 5, 5).ok).toBe(false);
    expect(valueToSignal('4-20mA', 12, 5, 5).ok).toBe(false);
    expect(signalToValue('4-20mA', NaN, 0, 100).ok).toBe(false);
    expect(signalToValue('4-20mA', 12, 0, Infinity).ok).toBe(false);
    expect(valueToSignal('0-10V', Infinity, 0, 1).ok).toBe(false);
    expect(signalToValue('foo' as never, 12, 0, 100).ok).toBe(false);
  });
});
