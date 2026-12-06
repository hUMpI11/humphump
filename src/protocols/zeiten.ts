import { uid } from '../lib/util';
import type { TimeEntry } from '../db';
import type { Row, TableField } from './types';

type Spalten = NonNullable<TableField['quelle']>['spalten'];

/** Stundeneinträge → Tabellenzeilen (neue `_id`, nach Erstellzeit). Reine Funktion, liest und schreibt nichts. */
export function zeilenAusZeiten(zeiten: TimeEntry[], spalten: Spalten): Row[] {
  return [...zeiten]
    .filter((z) => z.minuten > 0)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .map((z) => {
      const taetigkeit = [z.taetigkeit.trim(), z.regie ? '(Regie)' : ''].filter(Boolean).join(' ');
      return {
        _id: uid(),
        [spalten.name]: z.mitarbeiter,
        [spalten.taetigkeit]: taetigkeit,
        [spalten.stunden]: // Vier Stellen: so ergibt die auf 2 Stellen gerundete Tabellensumme exakt die Summe der Minuten (3 x 20 min = 1,00 h).
        Math.round((z.minuten / 60) * 10000) / 10000,
      };
    });
}
