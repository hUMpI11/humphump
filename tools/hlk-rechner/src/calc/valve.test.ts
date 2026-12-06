import { describe, expect, it } from 'vitest';
import { dpFromKvFlow, flowFromKvDp, kvFromFlowDp, valveAuthority } from './valve';

describe('kv', () => {
  // Handrechnung: 2 / √0,25 = 2 / 0,5 = 4
  it('2 m³/h bei 0,25 bar -> kv 4,0', () => {
    const r = kvFromFlowDp(2, 0.25);
    expect(r.ok && r.value).toBeCloseTo(4, 9);
  });
  it('Umkehrung V̇: kv 4 bei 0,25 bar -> 2 m³/h', () => {
    const r = flowFromKvDp(4, 0.25);
    expect(r.ok && r.value).toBeCloseTo(2, 9);
  });
  it('Umkehrung Δp: kv 4, 2 m³/h -> (2/4)² = 0,25 bar', () => {
    const r = dpFromKvFlow(4, 2);
    expect(r.ok && r.value).toBeCloseTo(0.25, 9);
  });
  it('Grenzfälle', () => {
    for (const bad of [0, -1, NaN, Infinity]) {
      expect(kvFromFlowDp(bad, 0.25).ok).toBe(false);
      expect(kvFromFlowDp(2, bad).ok).toBe(false);
      expect(flowFromKvDp(bad, 1).ok).toBe(false);
      expect(dpFromKvFlow(bad, 1).ok).toBe(false);
      expect(dpFromKvFlow(1, bad).ok).toBe(false);
    }
  });
  it('kein Infinity bei Überlauf', () => {
    expect(dpFromKvFlow(1e-200, 1e200).ok).toBe(false);
  });
});

describe('Ventilautorität', () => {
  // Handrechnung: 10/(10+30) = 0,25; 30/60 = 0,5; 80/100 = 0,8
  it('a = 0,25 -> zu niedrig, Hinweis nennt Faustregel', () => {
    const r = valveAuthority(10, 30);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.a).toBeCloseTo(0.25, 9);
      expect(r.value.rating).toBe('zu-niedrig');
      expect(r.value.hint).toMatch(/Faustregel/);
    }
  });
  it('a = 0,5 -> ok, kein Hinweis', () => {
    const r = valveAuthority(30, 30);
    expect(r.ok && r.value.rating).toBe('ok');
    expect(r.ok && r.value.hint).toBeNull();
  });
  it('a = 0,8 -> hoch, Hinweis', () => {
    const r = valveAuthority(80, 20);
    expect(r.ok && r.value.rating).toBe('hoch');
    expect(r.ok && r.value.hint).toMatch(/Faustregel/);
  });
  it('Grenzen 0,3 und 0,7 sind noch ok', () => {
    const lo = valveAuthority(3, 7);
    const hi = valveAuthority(7, 3);
    expect(lo.ok && lo.value.rating).toBe('ok');
    expect(hi.ok && hi.value.rating).toBe('ok');
  });
  it('Reststrang 0 -> a = 1; Ventil 0 oder negativ/NaN -> Fehler', () => {
    const r = valveAuthority(5, 0);
    expect(r.ok && r.value.a).toBe(1);
    expect(valveAuthority(0, 5).ok).toBe(false);
    expect(valveAuthority(5, -1).ok).toBe(false);
    expect(valveAuthority(NaN, 5).ok).toBe(false);
    expect(valveAuthority(5, Infinity).ok).toBe(false);
  });
});
