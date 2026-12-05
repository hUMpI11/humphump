/**
 * Zahlenformat für deutsche Ein- und Ausgabe.
 */

/**
 * Parst eine Zahl in deutscher (oder punktierter) Schreibweise. Liefert null bei Müll.
 * Regeln:
 *  - Leerzeichen (auch geschützte) werden ignoriert, optionales Vorzeichen + oder −/-.
 *  - Nur Ziffern, '.' und ',' erlaubt; keine Exponenten, kein „Infinity“.
 *  - Beide Zeichen vorhanden: das letzte ist das Dezimalzeichen, das andere muss
 *    Tausendertrennung in Dreiergruppen sein („1.234,5“; „1,234.5“ gilt als ungültig).
 *    Es gilt also nur '.' als Tausender- und ',' als Dezimalzeichen; die Umkehrung ist ungültig.
 *  - Nur ',': genau ein Komma = Dezimalzeichen.
 *  - Nur '.': genau ein Punkt = Dezimalzeichen („1.5“ = 1,5; „1.234“ = 1,234, NICHT 1234);
 *    mehrere Punkte nur als korrekte Tausendergruppen („1.234.567“).
 *  - Abschließendes oder alleinstehendes Trennzeichen („5,“, „.“) ist ungültig.
 */
export function parseDe(input: unknown): number | null {
  if (typeof input !== 'string') return null;
  let s = input.replace(/[\s  ]/g, '').replace(/−/g, '-');
  let sign = 1;
  if (s.startsWith('-')) { sign = -1; s = s.slice(1); }
  else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s) || !/\d$/.test(s)) return null;

  const commas = (s.match(/,/g) ?? []).length;
  const dots = (s.match(/\./g) ?? []).length;
  let normalized: string;
  if (commas > 1) return null;
  if (commas === 1) {
    const [intPart, frac] = s.split(',');
    if (dots > 0 && !/^\d{1,3}(\.\d{3})+$/.test(intPart)) return null;
    if (dots === 0 && !/^\d*$/.test(intPart)) return null;
    if (!/^\d+$/.test(frac)) return null;
    normalized = `${intPart.replace(/\./g, '') || '0'}.${frac}`;
  } else if (dots === 1) {
    if (!/^\d*\.\d+$/.test(s)) return null;
    normalized = s.startsWith('.') ? `0${s}` : s;
  } else if (dots > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return null;
    normalized = s.replace(/\./g, '');
  } else {
    normalized = s;
  }
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return sign * n || 0; // vermeidet -0
}

/** Formatiert mit höchstens `maxFractionDigits` Nachkommastellen (de-DE, Tausenderpunkt). */
export function formatDe(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '–';
  const digits = Math.min(20, Math.max(0, Math.trunc(maxFractionDigits)));
  const out = new Intl.NumberFormat('de-DE', { maximumFractionDigits: digits }).format(value);
  return out === '-0' ? '0' : out;
}

/** Formatiert mit `sig` signifikanten Stellen (Standard 4), de-DE; sinnvoll für Ergebnisse unterschiedlicher Größe. */
export function formatSig(value: number, sig = 4): string {
  if (!Number.isFinite(value)) return '–';
  const s = Math.min(21, Math.max(1, Math.trunc(sig)));
  const out = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: s }).format(value);
  return out === '-0' ? '0' : out;
}
