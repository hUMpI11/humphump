import { describe, expect, it } from 'vitest';
import { CALCULATORS, CALC_IDS, findCalc } from './calculators';
import { MAX_FIELD_TEXT, defaultState, evaluate, sanitizeState, serializableState, toggleSign, type CalcState } from './model';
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
    const vm = evaluate(calc('kv'), st('kv', { flow: '1.5', dp: '1' }));
    expect(vm.fields[0].note).toBe('gelesen als 1,5 (Punkt gilt als Dezimalzeichen)');
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') expect(vm.result.main.text).toBe('1,5');
  });

  it('„1.234“ ist mehrdeutig: Fehler sofort am Feld, kein Ergebnis', () => {
    const vm = evaluate(calc('kv'), st('kv', { flow: '1.234', dp: '1' }));
    expect(vm.result.kind).toBe('invalid');
    expect(vm.fields[0]).toMatchObject({
      status: 'invalid',
      note: null,
      syntaxError: false,
      error: 'Mehrdeutig: ‚1.234‘ – bitte mit Komma (1,234) oder ohne Punkt (1234) schreiben.',
    });
  });

  it('Kanal: Durchmesser „1.000“ mehrdeutig, „1,000“ und „1000“ rechnen', () => {
    const base = { flow: '1000' };
    const amb = evaluate(calc('kanal'), st('kanal', { ...base, d: '1.000' }));
    expect(amb.result.kind).toBe('invalid');
    const a = evaluate(calc('kanal'), st('kanal', { ...base, d: '1,000' }));
    const b = evaluate(calc('kanal'), st('kanal', { ...base, d: '1000' }));
    expect(a.result.kind).toBe('ok');
    expect(b.result.kind).toBe('ok');
    if (a.result.kind === 'ok' && b.result.kind === 'ok') expect(a.result.main.text).not.toBe(b.result.main.text);
  });

  it('kv: kPa und mbar liefern dasselbe wie bar', () => {
    const kv = (dp: string, punit: string) => {
      const vm = evaluate(calc('kv'), st('kv', { flow: '2', dp }, 'kv', { punit }));
      return vm.result.kind === 'ok' ? vm.result.main.text : vm.result.kind;
    };
    expect(kv('0,25', 'bar')).toBe('4');
    expect(kv('25', 'kPa')).toBe('4');
    expect(kv('250', 'mbar')).toBe('4');
  });

  it('kv: Δp-Ergebnis in gewählter Einheit', () => {
    const dp = (punit: string) => {
      const vm = evaluate(calc('kv'), st('kv', { kv: '4', flow: '2' }, 'dp', { punit }));
      return vm.result.kind === 'ok' ? vm.result.copyText : vm.result.kind;
    };
    expect(dp('bar')).toBe('0,25 bar');
    expect(dp('kPa')).toBe('25 kPa');
    expect(dp('mbar')).toBe('250 mbar');
  });

  it('kv: Feldeinheit folgt der Auswahl', () => {
    const def = calc('kv');
    const dpField = def.modes[0].fields.find((f) => f.id === 'dp');
    expect(typeof dpField?.unit === 'function' && dpField.unit({ punit: 'kPa' })).toBe('kPa');
    expect(typeof dpField?.unit === 'function' && dpField.unit({ punit: '<x>' })).toBe('bar');
  });

  it('Kleine Ergebnisse erscheinen nie als „0“ (Anzeige und Kopiertext)', () => {
    // Geschwindigkeit: 1 m³/h in 1000 mm Kanal ≈ 0,00035 m/s -> würde mit 2 Stellen 0 ergeben
    const vm = evaluate(calc('kanal'), st('kanal', { flow: '1', d: '1000' }));
    expect(vm.result.kind).toBe('ok');
    if (vm.result.kind === 'ok') {
      expect(vm.result.main.text).toBe('0,00035');
      expect(vm.result.copyText).toBe('0,00035 m/s');
    }
    const v2 = evaluate(calc('kanal'), st('kanal', { flow: '7', d: '1000' }));
    expect(v2.result.kind === 'ok' && v2.result.copyText).toBe('0,0025 m/s');
    const a = evaluate(calc('ventilautoritaet'), st('ventilautoritaet', { dpValve: '0,001', dpRest: '1000' }));
    expect(a.result.kind === 'ok' && a.result.main.text).toBe('0,0000010');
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
    expect(bad.result.kind === 'error' && bad.result.message).toBe('Widerstand außerhalb des Bereichs 185,2 … 3.904,81 Ω');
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

describe('Speichern', () => {
  it('kv: Druckeinheit wird nur aus der Whitelist geladen', () => {
    const def = calc('kv');
    expect(sanitizeState(def, { choices: { punit: 'kPa' } }).choices.punit).toBe('kPa');
    expect(sanitizeState(def, { choices: { punit: 'psi' } }).choices.punit).toBe('bar');
    expect(sanitizeState(def, { choices: { punit: { x: 1 } } }).choices.punit).toBe('bar');
  });
  it('Werte über der Ladegrenze werden nicht gespeichert, Speichern und Laden sind konsistent', () => {
    const def = calc('kv');
    const s = defaultState(def);
    s.values = { flow: '1'.repeat(MAX_FIELD_TEXT), dp: '1'.repeat(MAX_FIELD_TEXT + 1), kv: 'abc' };
    const saved = serializableState(s);
    expect(saved.values).toEqual({ flow: '1'.repeat(MAX_FIELD_TEXT) });
    expect(sanitizeState(def, JSON.parse(JSON.stringify(saved))).values).toEqual(saved.values);
  });
  it('alles Gespeicherte würde beim Laden akzeptiert', () => {
    const def = calc('kv');
    const s = defaultState(def);
    s.values = { flow: '1,5', dp: '<b>'.padEnd(30, '1') };
    const saved = serializableState(s);
    expect(sanitizeState(def, saved).values).toEqual(saved.values);
  });
});

describe('Hilfsfunktionen', () => {
  it('toggleSign', () => {
    expect(toggleSign('5')).toBe('-5');
    expect(toggleSign('-5')).toBe('5');
    expect(toggleSign('')).toBe('-');
  });
  it('Bibliotheksmeldungen haben Dezimalkomma (ohne UI-Ersatz)', () => {
    const w = evaluate(calc('ventilautoritaet'), st('ventilautoritaet', { dpValve: '0,9', dpRest: '0,05' }));
    expect(w.result.kind === 'ok' && w.result.warnings[0]).toContain('a > 0,7');
    const s = evaluate(calc('signal'), st('signal', { signal: '3', min: '0', max: '100' }, 'toValue'));
    expect(s.result.kind === 'ok' && s.result.warnings[0]).toContain('< 3,6 mA');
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
