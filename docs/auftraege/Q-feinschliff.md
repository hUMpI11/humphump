# Auftrag Q – Feinschliff 0.4.1 (ui-designer)

Herkunft: Opus-Durchsicht der Live-Version 0.4 auf iPhone und iPad mit realistischen Daten (225 h, Auslagen, abgeschlossene Baustelle).
Ein Arbeitsbaum, Port `E2E_PORT=4203`, Vorschau-Server ab 4350.

## Ziel

Drei konkrete Schwächen beheben. Keine weiteren Funktionen, kein Umbau anderer Bereiche.

### 1. „Abgerechnet“ widerspricht sich
Heute gibt es zwei unabhängige Kennzeichen: die Baustelle (`Project.abgerechnet`, nur bei abgeschlossenen) und die Einträge (`TimeEntry.abgerechnet`, `Expense.abgerechnet`). Folge: Eine abgeschlossene Baustelle mit Chip „abgerechnet“ zeigt trotzdem „Offen: Stunden 2,00 h“ und „Alles Offene als abgerechnet markieren“. Das verwirrt.

- Tippt man „Als abgerechnet markieren“ (Baustelle) und es sind Einträge offen: Rückfrage wie bei `alleMarkieren` (Anzahl, Stunden, Betrag). Bei Ja werden Baustelle **und** alle offenen Einträge in **einer** Transaktion markiert. Bei Nein passiert nichts.
- Sind keine Einträge offen: wie heute, ohne Rückfrage.
- „Abrechnung zurücknehmen“ nimmt nur das Baustellen-Kennzeichen zurück (Einträge bleiben, die Rückgängig-Wirkung auf Einträge wäre gefährlich). Hinweistext danach nicht nötig.
- Alte Daten, bei denen die Baustelle abgerechnet ist, aber Einträge offen sind: In der Abrechnungskarte ein deutlicher Hinweis „Baustelle ist als abgerechnet markiert, aber X h / Y € sind noch offen.“ mit dem bestehenden Knopf. In der Baustellenliste statt Chip „abgerechnet“ dann Chip (warn) „teils offen“.
- Den Stundensatz-Hinweis („Ohne Stundensatz …“) nur zeigen, wenn offene Stunden existieren.
- Beim Markieren von Zeiten `updatedAt` mitsetzen, wie es bei Auslagen schon passiert (prüfen, ob die Tracking-Hooks das ohnehin tun – `src/sync/tracking.ts` lesen, nicht ändern; im Bericht sagen, was zutrifft).

### 2. Aktionen der Übersicht
Heute fünf gestapelte, volle Knöpfe (Bericht, Stammdaten, Abrechnung, Abschließen, Löschen) – am iPad wirkt das wie ein Formular, nicht wie eine iOS-App.
- „Bericht / PDF / Export“ bleibt der eine Hauptknopf.
- Die übrigen als gruppierte iOS-Liste (`rows card`, bestehende Klassen aus `docs/DESIGN.md`), „Baustelle löschen“ in einer eigenen Gruppe, rot.
- iPad (Breite ≥ 700 px): Kennzahlen und Abrechnung nebeneinander, wenn es passt; sonst wie iPhone. Keine horizontale Scrollleiste bei 390 px.

### 3. Foto direkt aus der Übersicht
Auf der Baustelle ist „Foto machen“ der häufigste Griff nach „Zeit starten“. Heute: Fotos-Reiter → Plus → Kamera.
- In der Übersicht neben/unter „Zeit starten“ ein Knopf „Foto“, der direkt die Kamera öffnet (`<input type="file" accept="image/*" capture="environment">`) und das Foto in diese Baustelle speichert – exakt wie der Fotos-Reiter (gleiche Verkleinerung, gleiches Datenformat, gleiche Vorschaubilder).
- Dafür die Speicherlogik aus `PhotosTab.tsx` in `src/lib/fotos.ts` herausziehen, **ohne** Verhaltensänderung; `PhotosTab` nutzt dieselbe Funktion. Nach dem Speichern kurze Bestätigung „Foto gespeichert“ mit Link zum Fotos-Reiter.
- Bei abgeschlossener Baustelle kein Foto-Knopf (wie bei „Zeit starten“).

## Betroffene Dateien
`src/views/ProjectDetail.tsx`, `src/views/ProjectList.tsx`, `src/views/PhotosTab.tsx`, neu `src/lib/fotos.ts` (+ Unit-Test falls sinnvoll), `src/styles.css` (nur ergänzen), `e2e/**` (neue Spec `e2e/feinschliff.spec.ts`; bestehende Specs nur bei bewusster Oberflächenänderung anpassen, Daten- und Summenprüfungen nie abschwächen), `docs/DESIGN.md` (kurzer Abschnitt).

## Nicht ändern
`src/db.ts`, `src/sync/**`, `src/lib/export.ts`, `src/lib/abrechnung.ts` (nur benutzen), Skizzen-Dateien (`SketchEditor.tsx`, `SketchTab.tsx`, `lib/sketch.ts`, `lib/symbole.ts`, `sketch.css`), `package.json`, `vite.config.ts`, `index.html`. Keine Datenmigration: alte Daten werden nur angezeigt, nicht automatisch umgeschrieben.

## Akzeptanzkriterien
- Abgeschlossene Baustelle mit offenen Einträgen → „Als abgerechnet markieren“ → Rückfrage → danach Offen 0,00 h / 0,00 €, Chip „abgerechnet“, alle Einträge `abgerechnet: true`. Abbrechen ändert nichts (e2e).
- Altdaten-Fall (Baustelle abgerechnet, Eintrag offen, direkt in die DB geschrieben) zeigt Hinweis und Chip „teils offen“ (e2e).
- Übersicht: Aktionen als gruppierte Liste; iPhone 390 px ohne horizontales Scrollen; iPad-Screenshot angesehen.
- Foto aus der Übersicht landet in `photos` + `blobs` mit identischem Format wie aus dem Fotos-Reiter (e2e mit Testbild; Vergleich der Felder).
- `npx tsc --noEmit`, `npm test`, `npm run build`, `E2E_PORT=4203 npm run e2e` grün; Design-Test bleibt grün.

Commit-Nachricht: „Feinschliff: Abrechnung eindeutig, Aktionen als Liste, Foto aus der Übersicht“
