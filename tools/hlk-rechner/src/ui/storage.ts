import { sanitizeState, serializableState, type CalcDef, type CalcState, defaultState } from './model';

const key = (id: string) => `hlk-rechner:v1:${id}`;

/** Lädt gemerkte Eingaben. Kaputte oder unerwartete Daten werden verworfen. */
export function loadState(def: CalcDef): CalcState {
  try {
    const raw = window.localStorage.getItem(key(def.id));
    if (!raw) return defaultState(def);
    return sanitizeState(def, JSON.parse(raw));
  } catch {
    return defaultState(def);
  }
}

export function saveState(def: CalcDef, st: CalcState): void {
  try {
    window.localStorage.setItem(key(def.id), JSON.stringify(serializableState(st)));
  } catch {
    /* Speicher voll oder gesperrt: App läuft ohne Merken weiter */
  }
}

export function clearState(def: CalcDef): void {
  try {
    window.localStorage.removeItem(key(def.id));
  } catch {
    /* ignorieren */
  }
}
