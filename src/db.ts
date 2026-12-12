import Dexie, { type EntityTable } from 'dexie';
import type { SymbolId } from './lib/symbole';
import type { FieldValue } from './protocols/types';
import { installChangeTracking } from './sync/tracking';

export type ProjectStatus = 'aktiv' | 'abgeschlossen';

export interface Project {
  id: string;
  name: string;
  kunde: string;
  adresse: string;
  auftragsnr: string;
  gewerke: string[];
  status: ProjectStatus;
  beschreibung: string;
  ansprechpartner?: string;
  /** Rechnung für die abgeschlossene Baustelle ist geschrieben. */
  abgerechnet?: boolean;
  telefon?: string;
  /** Stundensatz in Cent (ganzzahlig), wie er dem Kunden berechnet wird. Fehlt = nicht festgelegt. */
  stundensatzCent?: number;
  createdAt: number;
  updatedAt: number;
}

/** Art einer Auslage – nur zur Gliederung, ohne steuerliche Bedeutung. */
export type ExpenseArt = 'material' | 'werkzeug' | 'fremdleistung' | 'fahrt' | 'sonstiges';

/**
 * Auslage mit Betrag (z. B. Dosenbohrer, Schaum, Helfer). Kleinunternehmer: Der Betrag wird so erfasst und
 * gerechnet, wie er auf dem Beleg steht – keine Umsatzsteuer-Logik. Belegfoto liegt in `blobs` unter `${id}:beleg`.
 */
export interface Expense {
  id: string;
  projectId: string;
  datum: string; // YYYY-MM-DD
  bezeichnung: string;
  /** Betrag in Cent (ganzzahlig, ≥ 0), wie auf dem Beleg. */
  betragCent: number;
  art: ExpenseArt;
  /** Händler, Lieferant oder Person (z. B. Helfer). */
  lieferant: string;
  /** Ein Belegfoto liegt in `blobs` unter `${id}:beleg`. */
  beleg: boolean;
  regie: boolean;
  /** Steht bereits auf einer Rechnung. */
  abgerechnet?: boolean;
  createdAt: number;
  updatedAt: number;
}

export const EXPENSE_ARTEN: { id: ExpenseArt; label: string }[] = [
  { id: 'material', label: 'Material' },
  { id: 'werkzeug', label: 'Werkzeug' },
  { id: 'fremdleistung', label: 'Fremdleistung / Helfer' },
  { id: 'fahrt', label: 'Fahrt' },
  { id: 'sonstiges', label: 'Sonstiges' },
];

export interface TimeEntry {
  id: string;
  projectId: string;
  datum: string; // YYYY-MM-DD
  mitarbeiter: string;
  von: string; // HH:MM oder ''
  bis: string;
  pauseMin: number;
  minuten: number; // Netto-Arbeitszeit
  taetigkeit: string;
  gewerk: string;
  regie: boolean;
  fahrtKm?: number;
  /** Diese Stunden stehen bereits auf einer Rechnung. */
  abgerechnet?: boolean;
  createdAt: number;
}

export interface MaterialEntry {
  id: string;
  projectId: string;
  datum: string;
  bezeichnung: string;
  menge: number;
  einheit: string;
  artikelnr: string;
  gewerk: string;
  regie: boolean;
  createdAt: number;
}

export interface Note {
  id: string;
  projectId: string;
  datum: string;
  titel: string;
  text: string;
  /** Offener Punkt (To-do) statt reiner Notiz */
  todo?: boolean;
  done?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Unterschrift des Auftraggebers für einen Berichtszeitraum. */
export interface Signature {
  id: string;
  projectId: string;
  name: string;
  von: string;
  bis: string;
  /** Unterschrift gilt für den Regiebericht (nur Zusatzleistungen). */
  nurRegie?: boolean;
  data: ArrayBuffer; // PNG
  createdAt: number;
}

/** Foto-Metadaten + Vorschaubild. Das Vollbild liegt in `blobs` unter derselben id. */
export interface Photo {
  id: string;
  projectId: string;
  datum: string;
  caption: string;
  thumb: ArrayBuffer;
  createdAt: number;
}

/**
 * Werkzeuge einer Skizze. Seit Version 0.4 zusätzlich:
 *  - 'mass':   Bemaßung zwischen points[0] und points[1]; `text` überschreibt die berechnete Länge (optional).
 *  - 'symbol': Elektro-Symbol `symbol` an points[0], gedreht um `rotation` Grad.
 * Neue Werkzeuge nur ergänzen und zugleich in src/sync/validate.ts zulassen.
 */
export type SketchTool = 'pen' | 'line' | 'rect' | 'text' | 'eraser' | 'mass' | 'symbol';

export interface Stroke {
  tool: SketchTool;
  color: string;
  width: number;
  points: [number, number][];
  text?: string;
  /** nur bei tool 'symbol' */
  symbol?: SymbolId;
  /** Drehung in Grad (−360 … 360), nur bei 'symbol' und 'text' */
  rotation?: number;
}

/**
 * Raster und Maßstab einer Skizze. `zelle` ist die Kantenlänge eines Rasterkästchens in
 * Zeichenflächen-Einheiten, `meterProZelle` der reale Wert dafür (z. B. 0,5 m).
 */
export interface SketchRaster {
  zelle: number;
  meterProZelle: number;
  sichtbar: boolean;
  einrasten: boolean;
}

/**
 * Skizze als Vektordaten (bleibt editierbar). Gerendertes Bild liegt in `blobs`
 * unter der id, ein optionales Hintergrundfoto unter `${id}:bg`.
 */
export interface Sketch {
  id: string;
  projectId: string;
  titel: string;
  width: number;
  height: number;
  strokes: Stroke[];
  /** Raster und Maßstab; fehlt bei älteren Skizzen (dann ohne Raster und ohne Maßstab). */
  raster?: SketchRaster;
  hasBackground: boolean;
  thumb: ArrayBuffer | null;
  createdAt: number;
  updatedAt: number;
}

/** Große Binärdaten getrennt, damit Listen nicht alle Vollbilder laden. */
export interface BlobRecord {
  id: string;
  projectId: string;
  data: ArrayBuffer; // ArrayBuffer statt Blob: robuster in iOS-IndexedDB
  mime: string;
}

/** Ausgefülltes Protokoll (Prüfprotokoll, Checkliste, Aufmaß) auf Basis einer Vorlage aus src/protocols/templates.ts. */
export interface Protocol {
  id: string;
  projectId: string;
  templateId: string;
  /** Version der Vorlage beim Anlegen – Vorlagen dürfen sich später ändern. */
  templateVersion: number;
  titel: string;
  datum: string;
  /** Werte je Feld-id der Vorlage. */
  values: Record<string, FieldValue>;
  abgeschlossen: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Löschvermerk, damit eine Löschung beim Geräteabgleich nicht als „fehlt, also wieder anlegen“ gilt. */
export interface Tombstone {
  /** `${table}:${id}` */
  key: string;
  table: string;
  id: string;
  deletedAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface Profil {
  name: string;
  firma: string;
  /** Timer-Zeiten auf so viele Minuten runden (0 = aus). */
  rundung?: number;
  /** Vorschlag für den Stundensatz neuer Baustellen, in Cent. */
  stundensatzCent?: number;
}

export const DEFAULT_RUNDUNG = 15;

export interface RunningTimer {
  projectId: string;
  start: number;
}

export const db = new Dexie('baustellenbuch') as Dexie & {
  projects: EntityTable<Project, 'id'>;
  times: EntityTable<TimeEntry, 'id'>;
  materials: EntityTable<MaterialEntry, 'id'>;
  notes: EntityTable<Note, 'id'>;
  photos: EntityTable<Photo, 'id'>;
  sketches: EntityTable<Sketch, 'id'>;
  blobs: EntityTable<BlobRecord, 'id'>;
  signatures: EntityTable<Signature, 'id'>;
  expenses: EntityTable<Expense, 'id'>;
  protocols: EntityTable<Protocol, 'id'>;
  tombstones: EntityTable<Tombstone, 'key'>;
  settings: EntityTable<Setting, 'key'>;
};

db.version(1).stores({
  projects: 'id, status, updatedAt',
  times: 'id, projectId, datum',
  materials: 'id, projectId, datum',
  notes: 'id, projectId, datum',
  photos: 'id, projectId, datum',
  sketches: 'id, projectId, updatedAt',
  blobs: 'id, projectId',
  settings: 'key',
});

db.version(2).stores({ signatures: 'id, projectId' });

db.version(3).stores({ protocols: 'id, projectId, datum', tombstones: 'key, table' });

// Version 4: Auslagen. Rein additiv – bestehende Daten bleiben unverändert.
db.version(4).stores({ expenses: 'id, projectId, datum' });

export const TABLES = ['projects', 'times', 'materials', 'notes', 'photos', 'sketches', 'blobs', 'signatures', 'protocols', 'expenses', 'tombstones', 'settings'] as const;

/** Tabellen mit fachlichen Datensätzen (id-Schlüssel), die beim Geräteabgleich zusammengeführt werden. */
export const SYNC_TABLES = ['projects', 'times', 'materials', 'notes', 'photos', 'sketches', 'blobs', 'signatures', 'protocols', 'expenses'] as const;

installChangeTracking(db);

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row ? (row.value as T) : fallback;
}

export function setSetting(key: string, value: unknown) {
  return db.settings.put({ key, value });
}

export const DEFAULT_PROFIL: Profil = { name: '', firma: '' };

export function touchProject(id: string) {
  return db.projects.update(id, { updatedAt: Date.now() });
}

export async function deleteProject(id: string) {
  await db.transaction('rw', [db.projects, db.times, db.materials, db.notes, db.photos, db.sketches, db.blobs, db.signatures, db.protocols, db.expenses, db.settings], async () => {
    await Promise.all([
      db.times.where('projectId').equals(id).delete(),
      db.materials.where('projectId').equals(id).delete(),
      db.notes.where('projectId').equals(id).delete(),
      db.photos.where('projectId').equals(id).delete(),
      db.sketches.where('projectId').equals(id).delete(),
      db.blobs.where('projectId').equals(id).delete(),
      db.signatures.where('projectId').equals(id).delete(),
      db.protocols.where('projectId').equals(id).delete(),
      db.expenses.where('projectId').equals(id).delete(),
    ]);
    const timer = await db.settings.get('timer');
    if (timer && (timer.value as RunningTimer | null)?.projectId === id) await db.settings.delete('timer');
    await db.projects.delete(id);
  });
}
