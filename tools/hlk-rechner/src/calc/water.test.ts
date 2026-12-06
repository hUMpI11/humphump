import { describe, expect, it } from 'vitest';
import { flowFromPower, powerFromFlow, spreadFromPowerFlow } from './water';

// Handrechnung: 10 / (1,163 · 20) = 10 / 23,26 = 0,42992...
describe('water', () => {
  it('10 kW, 20 K -> 0,4299 m³/h', () => {
    const r = flowFromPower(10, 20);
    expect(r.ok && r.value).toBeCloseTo(0.4299, 4);
  });
  it('Umkehrung Leistung: 0,5 m³/h, 15 K -> 1,163·7,5 = 8,7225 kW', () => {
    const r = powerFromFlow(0.5, 15);
    expect(r.ok && r.value).toBeCloseTo(8.7225, 4);
  });
  it('Umkehrung Spreizung: 11,63 kW bei 1 m³/h -> 10 K', () => {
    const r = spreadFromPowerFlow(11.63, 1);
    expect(r.ok && r.value).toBeCloseTo(10, 9);
  });
  it('lehnt 0, negativ, NaN, Infinity ab', () => {
    for (const bad of [0, -1, NaN, Infinity, -Infinity]) {
      expect(flowFromPower(bad, 20).ok).toBe(false);
      expect(flowFromPower(10, bad).ok).toBe(false);
      expect(powerFromFlow(bad, 20).ok).toBe(false);
      expect(spreadFromPowerFlow(10, bad).ok).toBe(false);
    }
  });
  it('kein Infinity bei Überlauf', () => {
    expect(flowFromPower(Number.MAX_VALUE, 1e-300).ok).toBe(false);
  });
  it('lehnt Nicht-Zahlen ab', () => {
    expect(flowFromPower('10' as unknown as number, 20).ok).toBe(false);
  });
});
