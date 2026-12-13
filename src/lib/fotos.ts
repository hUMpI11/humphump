import { db, touchProject } from '../db';
import { loadImage, scaleImage } from './image';
import { isoDate, uid } from './util';

export const PHOTO_MAX_EDGE = 1600;
const THUMB_EDGE = 400;

/**
 * Speichert Bilddateien als Fotos einer Baustelle (verkleinert, mit Vorschaubild) und liefert die Zahl der
 * gescheiterten Dateien. Eine gemeinsame Funktion für den Fotos-Reiter und den Foto-Knopf der Übersicht,
 * damit beide exakt dasselbe Datenformat schreiben.
 */
export async function fotosSpeichern(projectId: string, files: File[]): Promise<{ gespeichert: number; fehlgeschlagen: number }> {
  let fehlgeschlagen = 0;
  let gespeichert = 0;
  for (const file of files) {
    try {
      const img = await loadImage(file);
      const full = await scaleImage(img, PHOTO_MAX_EDGE, 0.8);
      const thumb = await scaleImage(img, THUMB_EDGE, 0.7);
      const id = uid();
      await db.transaction('rw', db.photos, db.blobs, async () => {
        await db.blobs.add({ id, projectId, data: full.data, mime: full.mime });
        await db.photos.add({ id, projectId, datum: isoDate(), caption: '', thumb: thumb.data, createdAt: Date.now() });
      });
      gespeichert++;
    } catch {
      fehlgeschlagen++;
    }
  }
  await touchProject(projectId);
  return { gespeichert, fehlgeschlagen };
}
