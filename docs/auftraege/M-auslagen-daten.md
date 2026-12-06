# Auftrag M – Auslagen: Abgleich, Prüfung, Datensicherheit (infra-connectivity)

Es gilt `docs/auftraege/README.md`. Parallel arbeitet der `ui-designer` an Auftrag N (Oberfläche) – seine Dateien sind tabu. Die App ist mit echten Daten im Einsatz.

## Ziel
Die neue Tabelle `expenses` (Auslagen) und das neue Feld `Project.stundensatzCent` / `Profil.stundensatzCent` sind in Sicherung, Einspielen, Geräteabgleich und Löschkaskade genauso sicher abgedeckt wie alle übrigen Daten. Belegfotos folgen ihrer Auslage.

## Vertrag (vorhanden, nicht ändern)
`src/db.ts`: `Expense`, `ExpenseArt`, `EXPENSE_ARTEN`, `Project.stundensatzCent?`, `Profil.stundensatzCent?`, Dexie-Version 4 mit `expenses: 'id, projectId, datum'`, `TABLES`/`SYNC_TABLES` enthalten `expenses`, `deleteProject` löscht Auslagen. `src/sync/tracking.ts` verfolgt `expenses`. Belegfoto als Blob mit id `${expenseId}:beleg`, MIME `image/jpeg`.

## Betroffene Dateien (nur diese)
`src/sync/validate.ts`, `src/sync/validate.test.ts`, `src/sync/merge.ts`, `src/sync/merge.test.ts`, `e2e/auslagen-abgleich.spec.ts` (neu), `docs/ARCHITEKTUR.md` (Datenmodell-Tabelle und Abschnitt Geräteabgleich).

## Nicht ändern
`src/db.ts`, `src/sync/tracking.ts`, `src/lib/**`, `src/views/**`, `src/components/**`, CSS, bestehende e2e-Specs und `e2e/helpers.ts`, `package.json`.

## Anforderungen
1. **Validierung:** Spezifikation für `expenses` nach dem Muster der übrigen Tabellen: `id`, `projectId`, `datum` (Format wie bei den Stunden), `bezeichnung` (Text, begrenzt), `betragCent` (ganze Zahl, 0 … 100 000 000), `art` (nur die Werte aus `ExpenseArt`), `lieferant` (Text, begrenzt), `beleg` (bool), `regie` (bool), optional `abgerechnet` (bool). `projects` bekommt optional `stundensatzCent` (ganze Zahl, 0 … 10 000 000). `validateProfil` übernimmt optional `stundensatzCent` gleicher Grenzen. **Bestehende Regeln für alle anderen Tabellen bleiben exakt so** – Sicherungen ohne `expenses` und ohne die neuen Felder müssen unverändert eingespielt werden.
2. **Blobs:** Die zulässige Länge der Blob-id (heute `MAX_ID + 3` wegen `:bg`) so erweitern, dass `:beleg` passt; ebenso bei Löschvermerken. In `merge.ts` folgt ein Blob `${id}:beleg` der Entscheidung für die Auslage `id` – genau wie Foto-Blobs ihrem Foto folgen (anlegen/ersetzen → Blob aus der Sicherung; gelöscht → Blob löschen; Auslage hat in der neuen Fassung `beleg: false` → lokalen Beleg-Blob entfernen). Löschvermerke für `expenses` gelten wie für die übrigen Tabellen.
3. **Waisen:** Auslagen ohne lokal vorhandene Baustelle werden wie die übrigen Kinddatensätze behandelt (nicht anlegen).

## Akzeptanzkriterien
1. Unit-Tests: gültige Auslage; je ein ungültiger Fall pro Feldgruppe (Betrag negativ/Kommazahl/zu groß, unbekannte `art`, falsche Typen); Projekt und Profil mit und ohne `stundensatzCent`; eine **alte Sicherung ohne `expenses`** wird unverändert verarbeitet; Blob-Regel für `:beleg`.
2. `e2e/auslagen-abgleich.spec.ts` mit zwei Geräte-Kontexten (Vorbild: `e2e/abgleich.spec.ts`; Temp-Dateien in einem Pfad ohne Umlaute): Auslagen und Stundensatz direkt in die IndexedDB von Gerät A schreiben (die Oberfläche entsteht parallel – Tabelle `expenses`, Blob `id:beleg` mit kleinem JPEG/PNG), Sicherung erstellen, auf Gerät B einspielen → Auslagen, Betrag, Stundensatz und Beleg-Blob vollständig da; Auslage auf B löschen, Sicherung zurück auf A → Auslage und Beleg-Blob auf A weg; „Baustelle löschen“ auf A entfernt auch Auslagen und Beleg-Blobs.
3. `npm test` und `E2E_PORT=4198 npm run e2e` grün (falls der Browser fehlt: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`).

## Commit-Nachricht
`Auslagen: Prüfung, Abgleich und Belegfotos in der Sicherung`
