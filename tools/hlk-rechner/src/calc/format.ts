/**
 * Zahlenformat für deutsche Ein- und Ausgabe.
 */

export type NumberInput =
  | { ok: true; value: number }
  /** Einzelner Punkt mit genau drei Ziffern dahinter und 1–3 davor („1.234“): Dezimal oder Tausender? Nicht entscheidbar. */
  | { ok: false; reason: 'ambiguous'; text: string }
  | { ok: false; reason: 'invalid' };

const AMBIGUOUS = /^\d{1,3}\.\d{3}$/;

/**
 * Ordnet eine Eingabe ein: Zahl, mehrdeutig oder ungültig.
 * Regeln:
 *  - Leerzeichen (auch geschützte) werden ignoriert, optionales Vorzeichen + oder −/-.
 *  - Nur Ziffern, '.' und ',' erlaubt; keine Exponenten, kein „Infinity“.
 *  - Beide Zeichen vorhanden: das letzte ist das Dezimalzeichen, das andere muss
 *    Tausendertrennung in Dreiergruppen sein („1.234,5“; „1,234.5“ gilt als ungültig).
 *  - Nur ',': genau ein Komma = Dezimalzeichen.
 *  - Nur '.': genau ein Punkt = Dezimalzeichen („1.5“, „1.25“, „1.2345“, „.5“);
 *    AUSNAHME: Muster ^\d{1,3}\.\d{3}$ („1.234“, „1.000“) ist mehrdeutig (1,234 oder 1234?)
 *    und wird NICHT gelesen. Mehrere Punkte nur als korrekte Tausendergruppen („1.234.567“).
 *  - Abschließendes oder alleinstehendes Trennzeichen („5,“, „.“) ist ungültig.
 */
export function classifyNumberInput(input: unknown): NumberInput {
  const bad: NumberInput = { ok: false, reason: 'invalid' };
  if (typeof input !== 'string') return bad;
  let s = input.replace(/[\s\u00a0\u202f]/g, '').replace(/\u2212/g, '-');
  let sign = 1;
  let signText = '';
  if (s.startsWith('-')) { sign = -1; signText = '-'; s = s.slice(1); }
  else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s) || !/\d$/.test(s)) return bad;

  const commas = (s.match(/,/g) ?? []).length;
  const dots = (s.match(/\./g) ?? []).length;
  let normalized: string;
  if (commas > 1) return bad;
  if (commas === 1) {
    const [intPart, frac] = s.split(',');
    if (dots > 0 && !/^\d{1,3}(\.\d{3})+$/.test(intPart)) return bad;
    if (dots === 0 && !/^\d*$/.test(intPart)) return bad;
    if (!/^\d+$/.test(frac)) return bad;
    normalized = `${intPart.replace(/\./g, '') || '0'}.${frac}`;
  } else if (dots === 1) {
    if (!/^\d*\.\d+$/.test(s)) return bad;
    if (AMBIGUOUS.test(s)) return { ok: false, reason: 'ambiguous', text: signText + s };
    normalized = s.startsWith('.') ? `0${s}` : s;
  } else if (dots > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return bad;
    normalized = s.replace(/\./g, '');
  } else {
    normalized = s;
  }
  const n = Number(normalized);
  if (!Number.isFinite(n)) return bad;
  return { ok: true, value: sign * n || 0 }; // vermeidet -0
}

/** Meldung für eine mehrdeutige Eingabe (`text` wie von classifyNumberInput geliefert, z. B. „1.234“). */
export function ambiguousMessage(text: string): string {
  const unsigned = text.replace(/^[+-]/, '');
  const sign = text.slice(0, text.length - unsigned.length);
  return `Mehrdeutig: ‚${text}‘ – bitte mit Komma (${sign}${unsigned.replace('.', ',')}) oder ohne Punkt (${sign}${unsigned.replace('.', '')}) schreiben.`;
}

/**
 * Parst eine Zahl in deutscher (oder punktierter) Schreibweise (Regeln siehe classifyNumberInput).
 * Liefert null bei Müll UND bei mehrdeutigen Eingaben („1.234“); wer den Grund braucht, nutzt classifyNumberInput.
 */
export function parseDe(input: unknown): number | null {
  const r = classifyNumberInput(input);
  return r.ok ? r.value : null;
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
