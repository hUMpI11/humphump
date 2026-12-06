# Architektur

Stand: Ausbaustufe 0.2. Dieses Dokument beschreibt den Aufbau, die Verträge zwischen den Modulen und die Regeln, nach denen erweitert wird.

## Grundsätze

1. **Local-first.** Alle Daten liegen in IndexedDB auf dem Gerät (Dexie). Die App funktioniert vollständig ohne Netz. Es gibt kein Backend und kein Konto.
2. **Ein Datenzugang.** Nur `src/db.ts` definiert Tabellen und Typen. Views lesen über `useLiveQuery` und schreiben direkt über `db.<tabelle>`. Große Binärdaten liegen getrennt in `blobs`.
3. **Fachlogik ohne UI.** Rechnen, Formatieren, Exportieren, Zusammenführen liegt in `src/lib`, `src/protocols`, `src/sync` – als reine Funktionen mit Unit-Tests. Views enthalten keine Rechenregeln.
4. **Daten statt Code für Gewerke.** Was ein Gewerk ausmacht, steht als Daten in `src/gewerke.ts` (Vorschläge) und `src/protocols/templates.ts` (Protokollvorlagen). Ein neues Gewerk braucht keine neue View.
5. **Abgleich ohne Server.** Geräte tauschen Sicherungsdateien aus. Zusammengeführt wird je Datensatz nach Zeitstempel; Löschungen werden als Löschvermerk mitgeführt. Dieselbe Logik trägt später einen echten Sync, falls er gebraucht wird.

## Schichten

```
src/views/*            Bildschirme (React). Kennen db, lib, protocols – keine Rechenregeln.
src/components/*       Wiederverwendbare UI-Bausteine (Sheet, Header, SignaturePad …)
src/protocols/*        Protokoll-Engine: types (Vertrag), templates (Daten), calc (Rechnen), ProtocolPrint (Druck)
src/sync/*             Änderungsverfolgung (Dexie-Hooks) und Zusammenführen von Sicherungen
src/lib/*              Zeitrechnung, Export/Sicherung, Bilder, Routing, Zeichenlogik, Vorschlagshistorie
src/db.ts              Schema, Typen, Kaskadenlöschung
src/gewerke.ts         Gewerke mit Vorschlagslisten
e2e/*                  Browser-Tests (Playwright) gegen den gebauten Stand
```

Abhängigkeiten zeigen nur nach unten. `src/sync/tracking.ts` darf `db.ts` nicht importieren (bekommt die Datenbank als Parameter).

## Datenmodell (Dexie, Version 3)

| Tabelle | Schlüssel / Indizes | Inhalt |
|---|---|---|
| projects | id, status, updatedAt | Baustelle, Kontakt, Gewerke, Status, abgerechnet, optional `stundensatzCent` |
| times | id, projectId, datum | Stunden, Pause, Tätigkeit, Regie, km |
| materials | id, projectId, datum | Material mit Menge/Einheit, Regie |
| notes | id, projectId, datum | Notizen und offene Punkte |
| photos | id, projectId, datum | Metadaten + Vorschaubild; Vollbild in `blobs` |
| sketches | id, projectId, updatedAt | Vektordaten; gerendertes Bild in `blobs` |
| blobs | id, projectId | Binärdaten (ArrayBuffer + MIME); Belegfoto einer Auslage unter `${id}:beleg` |
| signatures | id, projectId | Kundenunterschrift je Berichtszeitraum |
| expenses | id, projectId, datum | Auslagen mit Betrag in Cent (0 … 100 000 000), Art, Lieferant, Beleg-Flag, Regie |
| protocols | id, projectId, datum | Ausgefüllte Protokolle (`values` je Feld-id der Vorlage) |
| tombstones | key (`tabelle:id`), table | Löschvermerke für den Geräteabgleich |
| settings | key | Profil, laufender Timer, letzte Sicherung |

Schemaänderungen: nur additiv über eine neue `db.version(n)`. Neue fachliche Tabellen gehören in `TABLES`, `SYNC_TABLES` und in `deleteProject`.

## Protokoll-Engine

- **Vertrag:** `src/protocols/types.ts`. Eine `Template` besteht aus Abschnitten mit Feldern der Typen `text`, `longtext`, `date`, `number`, `select`, `check` (i. O. / Mangel / n. z. + Bemerkung) und `table`.
- **Tabellen** haben typisierte Spalten; Zahlspalten können eine `formula` über andere Spalten derselben Zeile tragen (`l * b * anzahl - abzug`). Ausgewertet wird in `calc.ts` mit eigenem Parser – kein `eval`.
- **Aufmaß ist ein Protokoll** mit Tabelle und Summenzeile, kein eigenes Modul.
- **Versionierung:** Ein Protokoll merkt sich `templateId` und `templateVersion`. Felder, die es in der aktuellen Vorlage nicht mehr gibt, werden ignoriert; neue Felder sind leer.
- **Vorlagen sind Arbeitshilfen**, keine normkonformen Prüfprotokolle. Sie dürfen keine Normkonformität behaupten.

## Geräteabgleich per Datei

- `tracking.ts` stempelt `updatedAt` bei jedem Anlegen/Ändern in `SYNC_TABLES` und schreibt beim Löschen einen `tombstone`.
- `merge.ts` entscheidet je Datensatz (`decide`): neuerer Stand gewinnt; ein Löschvermerk gewinnt, wenn er neuer ist als der Datensatz; bei Gleichstand bleibt der lokale.
- Die Einspiel-Transaktion ist von den Hooks ausgenommen (`untrackCurrentTransaction`), damit Zeitstempel erhalten bleiben. Nur diese Transaktion: Eingaben in der Oberfläche während des Einspielens werden weiter gestempelt und erzeugen Löschvermerke.
- `blobs` haben keinen eigenen Zeitstempel und folgen ihrem Foto bzw. ihrer Skizze (gleiche id, Skizzenhintergrund `id:bg`).
- Belegfotos (`blobs` mit id `auslageId:beleg`) folgen ihrer Auslage: angelegt/ersetzt → Beleg aus der Sicherung, außer die neue Fassung hat `beleg: false` (lokaler Beleg wird entfernt); gelöscht → Beleg gelöscht; Auslage bleibt lokal → fehlender Beleg wird ergänzt, vorhandener nie überschrieben. `expenses` und das optionale `stundensatzCent` (Baustelle, Profil; ganze Zahl 0 … 10 000 000) werden wie die übrigen Daten geprüft; Sicherungen ohne diese Felder und Tabellen werden unverändert eingespielt.
- Datensätze, deren Baustelle lokal nicht (mehr) existiert, werden nicht angelegt.
- Löschvermerke werden nach Abschluss der löschenden Transaktion in einer eigenen geschrieben; so kann ein Vermerk das Löschen nie verhindern. Vermerke älter als 180 Tage werden beim Einspielen entfernt.
- Einspielen ist alles oder nichts: Die Sicherung wird vollständig gelesen, je Zeile geprüft (`src/sync/validate.ts`, bei Protokollen auch rekursiv die Feldwerte: Text, Zahl, Prüfpunkt, Tabellenzeilen mit `_id`) und dekodiert, danach in einer Transaktion geschrieben. Das Aufräumen alter Löschvermerke danach hat ein eigenes `try/catch`; sein Scheitern meldet das bereits geschriebene Zusammenführen nicht als fehlgeschlagen. Ungültige Zeilen werden übersprungen und gezählt. Dateien über 500 MB werden abgelehnt; der Speicherbedarf liegt beim etwa 1,5- bis 2-Fachen der Dateigröße.
- Zeitstempel, die mehr als 5 Minuten nach dem Erstellzeitpunkt der Sicherung liegen, werden auf diesen begrenzt. So kann eine falsch gestellte Uhr oder eine präparierte Datei den Abgleich nicht dauerhaft gewinnen. Fehlt `erstellt`, ist ungültig, liegt in der Zukunft oder vor dem 1.1.2024, gilt „jetzt“ als Bezug und die Rückfrage vor dem Einspielen zeigt die Warnung „Sicherungsdatum unplausibel“ (`RestorePlan.warnung`).
- Vor dem Schreiben liefert `planRestore` eine Vorschau (neu, aktualisiert, gelöscht), die der Nutzer bestätigt.
- „Alle Daten löschen“ läuft nur nach einer wirklich erstellten Sicherung (`shareOrDownload` meldet `geteilt`, `heruntergeladen` oder `abgebrochen`; bei Abbruch gilt keine Sicherung als erstellt) oder nach ausdrücklicher Bestätigung, ohne Sicherung fortzufahren.
- Grenzen: Uhren der Geräte müssen ungefähr stimmen; zusammengeführt wird je Datensatz, nicht je Feld; verwaiste Einträge nach gegenläufigem Löschen werden nicht bereinigt; die Sicherungsdatei wird als Ganzes eingelesen.

## Navigation

Hash-Routing (`src/lib/router.ts`), damit die App unter jedem Pfad und offline läuft. Telefon: eine Spalte (Liste **oder** Detail). Ab 900 px: Liste und Detail nebeneinander. Vollbild nur für Skizze und Unterschrift.

## Tests

- **Unit** (`npm test`, Vitest): reine Funktionen in `src/**/*.test.ts`.
- **Browser** (`npm run e2e`, Playwright/Chromium im iPhone- und iPad-Format): komplette Abläufe gegen `vite preview`.
- Nicht automatisiert prüfbar: Kamera, Apple Pencil, Teilen-Dialog, Drucken und Speicherverhalten unter Safari/iOS.

## Arbeitsweise

Nach `CLAUDE.md`: Die Hauptsession plant, legt Verträge und Gerüst an, führt zusammen und prüft. Umsetzung liegt bei den Subagents `ui-designer` und `infra-connectivity`; `security-auditor` prüft nach jedem größeren Feature. Die Aufträge dieser Ausbaustufe stehen in `docs/auftraege/`. Offene Entscheidungen stehen in `TODO-MANUELL.md`.

Gemeinsame Dateien (`db.ts`, `router.ts`, `App.tsx`, `ProjectDetail.tsx`, `Report.tsx`, `styles.css`, `protocols/types.ts`) ändert nur die Hauptsession.

## Lieferkette

- Abhängigkeiten werden mit `npm audit fix` (nie `--force`) und gezielten Minor/Patch-Updates gepflegt; Dependabot (`.github/dependabot.yml`) schlägt wöchentlich gruppierte Updates für npm und GitHub Actions vor (höchstens 5 offene Pull Requests je Ökosystem).
- Actions in `.github/workflows/deploy.yml` sind auf Commit-SHAs gepinnt, der Tag steht im Kommentar. SHAs stammen aus `git ls-remote --tags` der jeweiligen Action. Dependabot hebt sie samt Kommentar an.
- Bewusst hingenommen: `npm audit` meldet weiter `glob`/`minimatch` (moderat) über `workbox-build` und `vite-plugin-pwa`. Sie laufen nur beim Build und verarbeiten ausschließlich eigene Dateien im Projekt, keine fremden Eingaben; ausgeliefert wird davon nichts (`npm audit --omit=dev` meldet 0). `npm audit fix --force` würde `vite-plugin-pwa` auf 1.1.0 zurücksetzen, das Vite 8 nicht unterstützt.
- Textzellen im CSV-Export, die mit `=`, `+`, `-`, `@`, Tab oder Wagenrücklauf beginnen, erhalten ein vorangestelltes `'` (Schutz vor Formel-Injection in Excel/Numbers).
