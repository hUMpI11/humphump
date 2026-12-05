import { describe, expect, it } from 'vitest';
import { ambiguousMessage, classifyNumberInput, formatDe, formatSig, parseDe } from './format';

describe('parseDe', () => {
  const good: [string, number][] = [
    ['1.234,5', 1234.5],
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['1.2345', 1.2345],
    ['1.25', 1.25],
    ['1.23', 1.23],
    ['1.2', 1.2],
    ['1234.567', 1234.567],
    ['1,234', 1.234],
    ['1,000', 1],
    ['1000', 1000],
    ['0.5', 0.5],
    ['1.234.567', 1234567],
    ['1.234.567,89', 1234567.89],
    ['  42 ', 42],
    ['-3,25', -3.25],
    ['+3,25', 3.25],
    ['−3,5', -3.5],
    [',5', 0.5],
    ['.5', 0.5],
    ['0', 0],
    ['1 234,5', 1234.5],
    ['-0', 0],
  ];
  it.each(good)('%s -> %s', (input, expected) => {
    expect(parseDe(input)).toBe(expected);
  });
  it('liefert nie -0', () => expect(Object.is(parseDe('-0'), -0)).toBe(false));

  const bad = ['', ' ', 'abc', '1,2,3', '1,234.5', '1.2.3', '12.34.567', '5,', '5.', ',', '.', '-', '--5', '1e5', 'Infinity', 'NaN', '1,5€', '0x10', '1..2', '1.,5', '1,.5', '1.23,4,5'];
  it.each(bad)('Müll "%s" -> null', (input) => {
    expect(parseDe(input)).toBeNull();
  });
  it('Nicht-Strings -> null', () => {
    for (const x of [null, undefined, 5, NaN, {}, []]) expect(parseDe(x)).toBeNull();
  });
  it('riesige Zahl -> null statt Infinity', () => {
    expect(parseDe('9'.repeat(400))).toBeNull();
  });
});

describe('Mehrdeutigkeit „1.234“', () => {
  const ambiguous = ['1.234', '1.000', '0.500', '12.345', '123.456', '-1.234', '+1.000', ' 1.234 ', '1 .234'];
  it.each(ambiguous)('"%s" ist mehrdeutig, nicht still gelesen', (input) => {
    expect(classifyNumberInput(input)).toMatchObject({ ok: false, reason: 'ambiguous' });
    expect(parseDe(input)).toBeNull();
  });
  it('Grenzfälle sind NICHT mehrdeutig', () => {
    for (const x of ['1.5', '1.25', '1.2345', '1234.567', '1.234.567', '1,5', '1.234,5', '1,234', '.234', '1.23']) {
      expect(classifyNumberInput(x).ok).toBe(true);
    }
    expect(classifyNumberInput('1.2.3')).toEqual({ ok: false, reason: 'invalid' });
  });
  it('liefert den Text für die Meldung', () => {
    expect(classifyNumberInput(' 1.234 ')).toEqual({ ok: false, reason: 'ambiguous', text: '1.234' });
    expect(classifyNumberInput('−1.000')).toEqual({ ok: false, reason: 'ambiguous', text: '-1.000' });
  });
  it('Meldungstext', () => {
    expect(ambiguousMessage('1.234')).toBe('Mehrdeutig: ‚1.234‘ – bitte mit Komma (1,234) oder ohne Punkt (1234) schreiben.');
    expect(ambiguousMessage('-1.000')).toBe('Mehrdeutig: ‚-1.000‘ – bitte mit Komma (-1,000) oder ohne Punkt (-1000) schreiben.');
  });
});

describe('formatDe', () => {
  it('de-DE: Tausenderpunkt, Dezimalkomma', () => {
    expect(formatDe(1234.5)).toBe('1.234,5');
    expect(formatDe(1234567.891, 2)).toBe('1.234.567,89');
    expect(formatDe(1.5)).toBe('1,5');
  });
  it('rundet auf maxFractionDigits', () => {
    expect(formatDe(0.42992, 3)).toBe('0,43');
    expect(formatDe(0.42992, 4)).toBe('0,4299');
    expect(formatDe(2.5, 0)).toBe('3');
  });
  it('nicht endlich -> Strich; -0 -> 0', () => {
    expect(formatDe(NaN)).toBe('–');
    expect(formatDe(Infinity)).toBe('–');
    expect(formatDe(-0)).toBe('0');
    expect(formatDe(-0.0001, 2)).toBe('0');
  });
});

describe('formatSig', () => {
  it('signifikante Stellen', () => {
    expect(formatSig(0.42992)).toBe('0,4299');
    expect(formatSig(1385.055)).toBe('1.385');
    expect(formatSig(6.7)).toBe('6,7');
    expect(formatSig(0.000123456)).toBe('0,0001235');
  });
  it('nicht endlich -> Strich', () => expect(formatSig(NaN)).toBe('–'));
});

describe('Roundtrip', () => {
  it('parseDe(formatDe(x)) = x', () => {
    for (const x of [0, 1.5, -1234.56, 1234567.25]) expect(parseDe(formatDe(x, 2))).toBe(x);
  });
});
