import { describe, expect, it } from 'vitest';
import { formatDe, formatSig, parseDe } from './format';

describe('parseDe', () => {
  const good: [string, number][] = [
    ['1.234,5', 1234.5],
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['1.234', 1.234],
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
