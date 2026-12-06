import { describe, expect, it } from 'vitest';
import type { Expense, TimeEntry } from '../db';
import { abrechnung } from './abrechnung';

const zeit = (o: Partial<TimeEntry>): TimeEntry => ({ id: 'z', projectId: 'p', datum: '2026-03-10', mitarbeiter: '', von: '', bis: '', pauseMin: 0, minuten: 60, taetigkeit: '', gewerk: 'sonstiges', regie: false, createdAt: 1, ...o });
const ausl = (o: Partial<Expense>): Expense => ({ id: 'a', projectId: 'p', datum: '2026-03-10', bezeichnung: 'x', betragCent: 1000, art: 'material', lieferant: '', beleg: false, regie: false, createdAt: 1, updatedAt: 1, ...o });

describe('abrechnung', () => {
  it('7,5 h × 45 € = 337,50 €', () => {
    const r = abrechnung([zeit({ minuten: 450 })], [], 4500);
    expect(r.stundenCent).toBe(33750);
    expect(r.summeCent).toBe(33750);
  });

  it('krumme Minuten: 20 min × 45 €/h = 15,00 €', () => {
    expect(abrechnung([zeit({ minuten: 20 })], [], 4500).stundenCent).toBe(1500);
  });

  it('rundet erst am Ende', () => {
    // 3 × 1 min bei 1,00 €/h: je Eintrag gerundet wären es 3 × 2 Cent = 6, gesamt 3 min = 5 Cent
    const z = [zeit({ minuten: 1 }), zeit({ minuten: 1 }), zeit({ minuten: 1 })];
    expect(abrechnung(z, [], 100).stundenCent).toBe(5);
  });

  it('addiert Auslagen', () => {
    const r = abrechnung([zeit({ minuten: 120 })], [ausl({ betragCent: 10500 }), ausl({ betragCent: 4550 })], 5000);
    expect(r.auslagenCent).toBe(15050);
    expect(r.summeCent).toBe(10000 + 15050);
  });

  it('ohne Stundensatz: Stunden und Summe null, Auslagen trotzdem', () => {
    const r = abrechnung([zeit({})], [ausl({ betragCent: 4500 })], undefined);
    expect(r).toEqual({ minuten: 60, stundenCent: null, auslagenCent: 4500, summeCent: null });
  });

  it('filtert nach Status', () => {
    const z = [zeit({ minuten: 60 }), zeit({ minuten: 120, abgerechnet: true })];
    const a = [ausl({ betragCent: 100 }), ausl({ betragCent: 200, abgerechnet: true })];
    expect(abrechnung(z, a, 6000, { status: 'offen' })).toMatchObject({ minuten: 60, auslagenCent: 100, summeCent: 6100 });
    expect(abrechnung(z, a, 6000, { status: 'abgerechnet' })).toMatchObject({ minuten: 120, auslagenCent: 200, summeCent: 12200 });
    expect(abrechnung(z, a, 6000).summeCent).toBe(18300);
  });

  it('filtert nach Zeitraum (Grenzen eingeschlossen) und Regie', () => {
    const z = [zeit({ datum: '2026-03-01' }), zeit({ datum: '2026-03-10', regie: true }), zeit({ datum: '2026-03-20' })];
    const a = [ausl({ datum: '2026-03-10', regie: true, betragCent: 300 }), ausl({ datum: '2026-03-25', betragCent: 900 })];
    expect(abrechnung(z, a, 6000, { von: '2026-03-10', bis: '2026-03-20' })).toMatchObject({ minuten: 120, auslagenCent: 300 });
    expect(abrechnung(z, a, 6000, { nurRegie: true })).toMatchObject({ minuten: 60, auslagenCent: 300 });
  });
});
