import { describe, expect, it } from 'vitest';
import { CALCULATORS, CALC_IDS, findCalc } from './calculators';
import { defaultState, evaluate, localizeDecimals, sanitizeState, toggleSign, type CalcState } from './model';
import { parseRoute } from './router';

const calc = (id: string) => {
  const c = findCalc(id);
  if (!c) throw new Error(id);
  return c;
};
const st = (id: string, values: Record<string, string>, mode?: string, choices: Record<string, string> = {}): CalcState => {
  const s = defaultState(calc(id));
  if (mode) s.mode = mode;
  Object.assign(s.choices, choices);
  s.values = values;
  return s;
};

describe('evaluate', () => {
  it('leere Eingabe ist kein Fehler', () => {
    const vm = evaluate(calc('kv'), defaultState(calc('kv')));
    expect(vm.result.kind).toBe('incomplete');
  });

  it('teilweise Eingabe nennt das fehlende Feld', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '2' }));
    expect(vm.result).toEqual({ kind: 'incomplete', message: 'Noch ausfüllen: Druckverlust Δp' });
  });

  it('kv aus 1,5 m³/h und 0,25 bar', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '1,5', dp: '0,25' }));
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') {
      expect(vm.result.main.text).toBe('3');
      expect(vm.result.copyText).toBe('3 m³/h');
    }
    expect(vm.fields.every((f) => f.note === null)).toBe(true);
  });

  it('Punkt-Eingabe liefert „gelesen als“', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '1.234', dp: '1' }));
    expect(vm.fields[0].note).toContain('gelesen als 1,234');
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') expect(vm.result.main.text).toBe('1,234');
  });

  it('Tausenderpunkt mit Komma wird nicht als Dezimal gelesen', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '1.234,5', dp: '1' }));
    expect(vm.fields[0].note).toContain('gelesen als 1.234,5');
  });

  it('ungültige Eingabe ist ein Fehler am Feld, nie NaN', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '1,2,3', dp: '1' }));
    expect(vm.result.kind).toBe('invalid');
    expect(vm.fields[0]).toMatchObject({ status: 'invalid', syntaxError: true });
    expect(JSON.stringify(vm)).not.toMatch(/NaN|Infinity/);
  });

  it('Fehler der Bibliothek landet am passenden Feld und im Ergebnis', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '0', dp: '1' }));
    expect(vm.result.kind).toBe('error');
    expect(vm.fields[0].error).toBe('Volumenstrom muss größer als 0 sein');
    expect(vm.fields[1].error).toBeNull();
  });

  it('Modus „Leistung“ und „Spreizung“ rechnen', () => {
    const p = evaluate(calc('wasser'), st('wasser', { flow: '1', spread: '20' }, 'power'));
    expect(p.result.kind === 'ok' && p.result.main.text).toBe('23,26');
    const s = evaluate(calc('wasser'), st('wasser', { power: '11,63', flow: '0,5' }, 'spread'));
    expect(s.result.kind === 'ok' && s.result.main.text).toBe('20');
  });

  it('Werte anderer Modi werden ignoriert', () => {
    const vm = evaluate(calc('wasser'), st('wasser', { flow: 'abc', power: '10', spread: '20' }, 'flow'));
    expect(vm.result.kind).toBe('ok');
  });

  it('Ventilautorität: Warnung mit Dezimalkomma und Bewertung als Text', () => {
    const vm = evaluate(calc('ventilautoritaet'), st('ventilautoritaet', { dpValve: '0,1', dpRest: '0,9' }));
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') {
      expect(vm.result.main.text).toBe('0,1');
      expect(vm.result.warnings[0]).toContain('Faustregel: a < 0,3');
      expect(vm.result.extras[0].text).toContain('Zu niedrig');
    }
  });

  it('Ventilautorität: Reststrang 0 ist erlaubt', () => {
    const vm = evaluate(calc('ventilautoritaet'), st('ventilautoritaet', { dpValve: '0,1', dpRest: '0' }));
    expect(vm.result.kind).toBe('ok');
  });

  it('Kanal rechteckig nutzt Breite und Höhe, rund nur Durchmesser', () => {
    const rect = evaluate(calc('kanal'), st('kanal', { flow: '3600', w: '1000', hgt: '1000' }, undefined, { shape: 'rect' }));
    expect(rect.result.kind === 'ok' && rect.result.main.text).toBe('1');
    const round = evaluate(calc('kanal'), st('kanal', { flow: '3600', w: '1000', hgt: '1000' }));
    expect(round.result.kind).toBe('incomplete');
  });

  it('Pt1000: negative Temperatur, Bereichsfehler am Feld', () => {
    const ok = evaluate(calc('pt1000'), st('pt1000', { temp: '-10' }));
    expect(ok.result.kind === 'ok' && ok.result.main.text).toBe('960,86');
    const bad = evaluate(calc('pt1000'), st('pt1000', { temp: '900' }));
    expect(bad.result.kind).toBe('error');
    expect(bad.fields[0].error).toContain('außerhalb');
  });

  it('Pt1000: Widerstand außerhalb zeigt deutsche Dezimalzeichen', () => {
    const bad = evaluate(calc('pt1000'), st('pt1000', { ohm: '10' }, 'temp'));
    expect(bad.result.kind === 'error' && bad.result.message).toMatch(/\d,\d\d … \d+,\d\d Ω/);
  });

  it('Signal: Drahtbruch-Warnung bei 4–20 mA', () => {
    const vm = evaluate(calc('signal'), st('signal', { signal: '3', min: '0', max: '100' }, 'toValue'));
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') expect(vm.result.warnings[0]).toContain('Drahtbruch');
  });

  it('Signal: Messwert -> Signal mit Einheit je Signalart', () => {
    const mA = evaluate(calc('signal'), st('signal', { value: '50', min: '0', max: '100' }, 'toSignal'));
    expect(mA.result.kind === 'ok' && mA.result.copyText).toBe('12 mA');
    const v = evaluate(calc('signal'), st('signal', { value: '50', min: '0', max: '100' }, 'toSignal', { type: '0-10V' }));
    expect(v.result.kind === 'ok' && v.result.copyText).toBe('5 V');
  });

  it('Signal: Min = Max ist ein Fehler im Ergebnisbereich', () => {
    const vm = evaluate(calc('signal'), st('signal', { signal: '12', min: '5', max: '5' }, 'toValue'));
    expect(vm.result).toEqual({ kind: 'error', message: 'Min und Max dürfen nicht gleich sein' });
  });

  it('kein Rechner liefert NaN oder Infinity bei extremen Werten', () => {
    for (const c of CALCULATORS) {
      for (const m of c.modes) {
        for (const v of ['1e308', '0', '-1', '999999999999999999999', '0,0000001']) {
          const s = defaultState(c);
          s.mode = m.id;
          s.values = Object.fromEntries(m.fields.map((f) => [f.id, v]));
          const vm = evaluate(c, s);
          expect(JSON.stringify(vm)).not.toMatch(/NaN|Infinity/);
        }
      }
    }
  });
});

describe('sanitizeState', () => {
  const def = calc('signal');
  it('übernimmt gültige Daten', () => {
    const s = sanitizeState(def, { mode: 'toSignal', choices: { type: '0-10V' }, values: { min: '0', max: '1,5' } });
    expect(s).toMatchObject({ mode: 'toSignal', choices: { type: '0-10V' }, values: { min: '0', max: '1,5' } });
  });
  it('verwirft Unbekanntes und Kaputtes', () => {
    const s = sanitizeState(def, { mode: 'x', choices: { type: '<b>' }, values: { min: '<img onerror=1>', foo: '1', max: 5 } });
    expect(s).toEqual(defaultState(def));
  });
  it('verträgt Nicht-Objekte und Prototyp-Schlüssel', () => {
    for (const raw of [null, 'abc', 42, [], undefined, JSON.parse('{"values":{"__proto__":"1"},"mode":["a"]}')]) {
      expect(sanitizeState(def, raw)).toEqual(defaultState(def));
    }
  });
});

describe('Hilfsfunktionen', () => {
  it('toggleSign', () => {
    expect(toggleSign('5')).toBe('-5');
    expect(toggleSign('-5')).toBe('5');
    expect(toggleSign('')).toBe('-');
  });
  it('localizeDecimals', () => {
    expect(localizeDecimals('a < 0.3 und 18.52 … 3904.81 Ω')).toBe('a < 0,3 und 18,52 … 3904,81 Ω');
  });
  it('alle Rechner haben eindeutige IDs und Pflichtfelder', () => {
    expect(new Set(CALC_IDS).size).toBe(CALCULATORS.length);
    for (const c of CALCULATORS) {
      expect(c.formula.length).toBeGreaterThan(0);
      for (const m of c.modes) expect(m.fields.length).toBeGreaterThan(0);
    }
  });
});

describe('parseRoute', () => {
  it('erkennt Rechner, alles andere ist Startseite', () => {
    expect(parseRoute('#/kv', CALC_IDS)).toEqual({ name: 'calc', id: 'kv' });
    expect(parseRoute('#/kv/', CALC_IDS)).toEqual({ name: 'calc', id: 'kv' });
    expect(parseRoute('', CALC_IDS)).toEqual({ name: 'home' });
    expect(parseRoute('#/', CALC_IDS)).toEqual({ name: 'home' });
    expect(parseRoute('#/gibtsnicht', CALC_IDS)).toEqual({ name: 'home' });
    expect(parseRoute('#/__proto__', CALC_IDS)).toEqual({ name: 'home' });
  });
});
