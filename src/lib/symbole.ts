/**
 * Elektro-Installationssymbole für Skizzen (angelehnt an DIN EN 60617 / Installationspläne).
 * Nur die Kennungen und Namen – gezeichnet wird in src/lib/sketch.ts. Die Liste ist Teil des
 * Datenformats: Kennungen nie umbenennen oder entfernen, nur ergänzen (sonst lehnt die Prüfung
 * beim Einspielen Skizzen anderer Geräte ab).
 */
export const SKIZZEN_SYMBOLE = [
  { id: 'steckdose', name: 'Steckdose' },
  { id: 'steckdose-2', name: 'Steckdose 2-fach' },
  { id: 'steckdose-3', name: 'Steckdose 3-fach' },
  { id: 'steckdose-cee', name: 'CEE / Drehstrom' },
  { id: 'schalter', name: 'Ausschalter' },
  { id: 'serienschalter', name: 'Serienschalter' },
  { id: 'wechselschalter', name: 'Wechselschalter' },
  { id: 'kreuzschalter', name: 'Kreuzschalter' },
  { id: 'taster', name: 'Taster' },
  { id: 'dimmer', name: 'Dimmer' },
  { id: 'leuchte', name: 'Leuchte / Auslass' },
  { id: 'wandleuchte', name: 'Wandleuchte' },
  { id: 'abzweigdose', name: 'Abzweigdose' },
  { id: 'verteiler', name: 'Verteiler' },
  { id: 'netzwerk', name: 'Netzwerkdose' },
  { id: 'antenne', name: 'Antennendose' },
  { id: 'bewegungsmelder', name: 'Bewegungsmelder' },
  { id: 'rauchmelder', name: 'Rauchmelder' },
  { id: 'herd', name: 'Herdanschluss' },
] as const;

export type SymbolId = (typeof SKIZZEN_SYMBOLE)[number]['id'];
export const SYMBOL_IDS: readonly string[] = SKIZZEN_SYMBOLE.map((s) => s.id);
