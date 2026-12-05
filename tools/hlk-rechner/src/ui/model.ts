/**
 * Reines Anzeigemodell: Eingabetexte -> Bibliotheksaufruf -> ViewModel.
 * Kein DOM, kein localStorage. Alles hier ist ohne Browser testbar.
 */
import { ambiguousMessage, classifyNumberInput, formatDe } from '../calc/format';
import type { Result } from '../calc/result';

export type Choices = Record<string, string>;
/** Wert, der von der gewählten Variante (Choices) abhängen darf. */
export type Dyn<T> = T | ((c: Choices) => T);

export interface FieldDef {
  id: string;
  label: Dyn<string>;
  unit: Dyn<string>;
  /** Kurzer Hinweis unter dem Label (z. B. Beispielwert). */
  hint?: Dyn<string>;
  placeholder?: string;
  /** Name, mit dem die Bibliothek das Feld in Fehlermeldungen nennt (zum Zuordnen am Feld). */
  libName?: string;
  /** Negative Werte erlaubt: dann wird ein Vorzeichen-Knopf angeboten (iOS-Zahlentastatur hat kein Minus). */
  signed?: boolean;
  showIf?: (c: Choices) => boolean;
}

export interface ChoiceDef {
  id: string;
  label: string;
  options: { value: string; label: string }[];
}

export interface OutputLine {
  label: string;
  text: string;
  unit?: string;
}

export interface Outcome {
  main: OutputLine;
  extras: OutputLine[];
  warnings: string[];
}

export interface ModeDef {
  id: string;
  label: string;
  fields: FieldDef[];
  compute: (values: Record<string, number>, choices: Choices) => Result<Outcome>;
}

export interface CalcDef {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  /** Beschriftung des Umschalters, wenn es mehrere Modi gibt. */
  modeLabel: string;
  choices: ChoiceDef[];
  modes: ModeDef[];
  /** Absätze für „Formel und Annahmen“ (aus den Doc-Kommentaren der Bibliothek). */
  formula: string[];
}

export interface CalcState {
  mode: string;
  choices: Choices;
  values: Record<string, string>;
}

export const resolve = <T>(d: Dyn<T>, c: Choices): T => (typeof d === 'function' ? (d as (c: Choices) => T)(c) : d);

export function getMode(def: CalcDef, state: CalcState): ModeDef {
  return def.modes.find((m) => m.id === state.mode) ?? def.modes[0];
}

export function visibleFields(def: CalcDef, state: CalcState): FieldDef[] {
  return getMode(def, state).fields.filter((f) => !f.showIf || f.showIf(state.choices));
}

export function defaultState(def: CalcDef): CalcState {
  const choices: Choices = {};
  for (const ch of def.choices) choices[ch.id] = ch.options[0].value;
  return { mode: def.modes[0].id, choices, values: {} };
}

/** Maximale Länge eines gespeicherten Feldwerts (Lade- und Speichergrenze). */
export const MAX_FIELD_TEXT = 24;
const SAFE_TEXT = new RegExp(`^[0-9.,+\\-−\\s ]{0,${MAX_FIELD_TEXT}}$`);
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Prüft Daten aus dem Speicher; alles Unbekannte oder Kaputte wird verworfen (nie ausgewertet). */
export function sanitizeState(def: CalcDef, raw: unknown): CalcState {
  const st = defaultState(def);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return st;
  const r = raw as Record<string, unknown>;
  if (typeof r.mode === 'string' && def.modes.some((m) => m.id === r.mode)) st.mode = r.mode;
  if (typeof r.choices === 'object' && r.choices !== null && !Array.isArray(r.choices)) {
    const rc = r.choices as Record<string, unknown>;
    for (const ch of def.choices) {
      const v = has(rc, ch.id) ? rc[ch.id] : undefined;
      if (typeof v === 'string' && ch.options.some((o) => o.value === v)) st.choices[ch.id] = v;
    }
  }
  if (typeof r.values === 'object' && r.values !== null && !Array.isArray(r.values)) {
    const rv = r.values as Record<string, unknown>;
    const ids = new Set(def.modes.flatMap((m) => m.fields.map((f) => f.id)));
    for (const id of ids) {
      const v = has(rv, id) ? rv[id] : undefined;
      if (typeof v === 'string' && SAFE_TEXT.test(v)) st.values[id] = v;
    }
  }
  return st;
}

/**
 * Zustand für den Speicher: nur Feldwerte, die beim Laden wieder akzeptiert würden
 * (gleiche Prüfung wie sanitizeState, max. 24 Zeichen). Alles andere wird nicht gespeichert.
 */
export function serializableState(st: CalcState): CalcState {
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(st.values)) {
    if (typeof v === 'string' && SAFE_TEXT.test(v)) values[k] = v;
  }
  return { mode: st.mode, choices: { ...st.choices }, values };
}

export type FieldStatus = 'empty' | 'ok' | 'invalid';

export interface FieldView {
  id: string;
  status: FieldStatus;
  /** „gelesen als …“, sobald die Eingabe einen Punkt enthält. */
  note: string | null;
  /** Fehler, der unmittelbar zum Wert gehört (Syntax oder Meldung der Bibliothek). */
  error: string | null;
  /** Nur Syntaxfehler: werden am Feld erst nach dem Verlassen des Feldes gezeigt. */
  syntaxError: boolean;
}

export type ResultView =
  | { kind: 'incomplete'; message: string }
  | { kind: 'invalid'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'ok'; main: OutputLine; extras: OutputLine[]; warnings: string[]; copyText: string };

export interface ViewModel {
  fields: FieldView[];
  result: ResultView;
}

export const SYNTAX_ERROR = 'Keine gültige Zahl. Beispiel: 1,5';

export function readNote(text: string, value: number): string | null {
  if (!text.includes('.')) return null;
  return `gelesen als ${formatDe(value, 10)} (Punkt gilt als Dezimalzeichen)`;
}

function labelOf(f: FieldDef, c: Choices): string {
  return resolve(f.label, c);
}

function matchesField(f: FieldDef, error: string): boolean {
  if (!f.libName) return false;
  const esc = f.libName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${esc}(:| muss| darf| außerhalb)`).test(error);
}

export function evaluate(def: CalcDef, state: CalcState): ViewModel {
  const mode = getMode(def, state);
  const fields = visibleFields(def, state);
  const views: FieldView[] = [];
  const values: Record<string, number> = {};
  const missing: string[] = [];
  const invalid: string[] = [];

  for (const f of fields) {
    const text = (state.values[f.id] ?? '').trim();
    if (text === '') {
      views.push({ id: f.id, status: 'empty', note: null, error: null, syntaxError: false });
      missing.push(labelOf(f, state.choices));
      continue;
    }
    const parsed = classifyNumberInput(text);
    if (!parsed.ok && parsed.reason === 'ambiguous') {
      // Mehrdeutig: nie still lesen. Sofort am Feld melden (nicht erst nach dem Verlassen), kein Ergebnis.
      views.push({ id: f.id, status: 'invalid', note: null, error: ambiguousMessage(parsed.text), syntaxError: false });
      invalid.push(labelOf(f, state.choices));
      continue;
    }
    if (!parsed.ok) {
      views.push({ id: f.id, status: 'invalid', note: null, error: SYNTAX_ERROR, syntaxError: true });
      invalid.push(labelOf(f, state.choices));
      continue;
    }
    values[f.id] = parsed.value;
    views.push({ id: f.id, status: 'ok', note: readNote(text, parsed.value), error: null, syntaxError: false });
  }

  if (invalid.length > 0) {
    return { fields: views, result: { kind: 'invalid', message: `Bitte Eingabe prüfen: ${invalid.join(', ')}` } };
  }
  if (missing.length > 0) {
    const all = missing.length === fields.length;
    return {
      fields: views,
      result: {
        kind: 'incomplete',
        message: all ? 'Werte eingeben, das Ergebnis erscheint sofort.' : `Noch ausfüllen: ${missing.join(', ')}`,
      },
    };
  }

  let r: Result<Outcome>;
  try {
    r = mode.compute(values, state.choices);
  } catch {
    return { fields: views, result: { kind: 'error', message: 'Die Berechnung ist mit diesen Werten nicht möglich.' } };
  }
  if (!r.ok) {
    const message = r.error;
    for (const f of fields) {
      if (matchesField(f, r.error)) {
        const v = views.find((x) => x.id === f.id);
        if (v) v.error = message;
      }
    }
    return { fields: views, result: { kind: 'error', message } };
  }
  const o = r.value;
  if (o.main.text === '–' || /NaN|Infinity/.test(o.main.text)) {
    return { fields: views, result: { kind: 'error', message: 'Ergebnis nicht darstellbar (Wert zu groß oder zu klein).' } };
  }
  const copyText = `${o.main.text}${o.main.unit ? ' ' + o.main.unit : ''}`;
  return {
    fields: views,
    result: { kind: 'ok', main: o.main, extras: o.extras, warnings: o.warnings, copyText },
  };
}

/** Vorzeichen umschalten (für Felder ohne Minus auf der Tastatur). */
export function toggleSign(text: string): string {
  const t = text.trim().replace(/−/g, '-');
  if (t.startsWith('-')) return t.slice(1);
  if (t.startsWith('+')) return '-' + t.slice(1);
  return '-' + t;
}
