# Auftrag O – Skizze: Raster, Maßstab, Bemaßung, Lineal, Elektro-Symbole (ui-designer)

Es gilt `docs/auftraege/README.md`, das Konzept `docs/KONZEPT-ELEKTRO.md` und `docs/DESIGN.md`. Parallel arbeitet ein zweiter ui-designer an Auftrag P (übrige Oberfläche) – dessen Dateien sind tabu. Die App ist mit echten Daten im Einsatz.

## Ziel
Aus der Freihand-Skizze wird ein Werkzeug für Elektro-Installationspläne und bemaßte Fotos – am iPhone mit dem Finger, am iPad mit dem Apple Pencil.

## Vertrag (vorhanden, nicht ändern)
- `src/db.ts`: `SketchTool` mit `'mass'` (Bemaßung: `points[0]`→`points[1]`, optional `text` als feste Beschriftung) und `'symbol'` (`symbol`, `points[0]`, optional `rotation` in Grad); `Stroke.rotation` auch für `'text'`; `Sketch.raster?: { zelle, meterProZelle, sichtbar, einrasten }` (`zelle` in Zeichenflächen-Einheiten).
- `src/lib/symbole.ts`: `SKIZZEN_SYMBOLE` (19 Elektro-Symbole, Kennungen sind Datenformat – nicht ändern).
- `src/sync/validate.ts` prüft genau dieses Format beim Einspielen. **Alles, was du speicherst, muss diesem Format entsprechen** (keine zusätzlichen Felder an Strichen oder Skizze – sie würden beim Abgleich verworfen).

## Betroffene Dateien (nur diese)
`src/views/SketchEditor.tsx`, `src/views/SketchTab.tsx` (Voreinstellungen für neue Skizzen), `src/lib/sketch.ts`, `src/lib/sketch.test.ts` (neu), `src/sketch.css` (neu, in `SketchEditor.tsx` importieren), `e2e/skizze-werkzeuge.spec.ts` (neu), `docs/DESIGN.md` (kurzer Abschnitt Skizze).

## Nicht ändern
`src/db.ts`, `src/lib/symbole.ts`, `src/sync/**`, `src/styles.css`, alle anderen Views und Komponenten (auch `PhotosTab.tsx`), bestehende e2e-Specs und `e2e/helpers.ts`, `package.json`. Keine neuen Abhängigkeiten.

## Anforderungen
1. **Raster:** eigene Ebene unter der Zeichnung; ein-/ausblendbar; **Einrasten** für Linie, Rechteck, Bemaßung, Symbol und Text auf Rasterpunkte (Freihand-Stift rastet nicht). Rastergröße in drei Stufen (fein/mittel/grob). Neue leere Skizzen: Raster sichtbar, Einrasten an, `meterProZelle` 0,5. Skizzen auf Fotos (`hasBackground`): Raster aus. Skizzen **ohne** `raster` (alt) öffnen unverändert ohne Raster; erst eine Änderung der Raster-Einstellungen legt `raster` an.
2. **Maßstab:** Anzeige „1 Kästchen = 0,5 m“; Auswahl gängiger Werte (0,1 / 0,25 / 0,5 / 1 / 2 m) und **Kalibrieren aus bekannter Länge**: Linie über eine bekannte Strecke ziehen (z. B. Türbreite auf einem Foto), Länge eingeben → `meterProZelle` wird daraus berechnet. Ohne Raster gilt der Maßstab trotzdem (dann nur für Längen).
3. **Bemaßung** (`'mass'`): von A nach B ziehen; Maßlinie mit Begrenzungsstrichen an beiden Enden und Beschriftung mittig über der Linie, entlang der Linie gedreht, immer lesbar (nie auf dem Kopf). Beschriftung = Länge aus Maßstab, deutsch formatiert („2,45 m“, unter 1 m in cm: „85 cm“). Mit fester Beschriftung (`text`) wird diese angezeigt. Nach dem Zeichnen kann die Beschriftung über ein kleines Sheet überschrieben werden (z. B. für gemessene Werte).
4. **Lineal:** einblendbares Lineal (wie in den Apple-Notizen): mit einem Finger verschieben, mit zwei Fingern oder einem Dreh-Griff drehen; Winkel wird angezeigt und rastet bei Vielfachen von 15° ein. Skala in Metern nach Maßstab. Freihand- und Linien-Striche, die nahe an der Kante beginnen, laufen exakt an der Kante entlang. Das Lineal ist kein Teil der gespeicherten Zeichnung.
5. **Linie mit Live-Maß:** Beim Ziehen von Linie und Bemaßung Länge und Winkel live anzeigen; Winkel rastet bei 0/45/90° (± 4°) ein.
6. **Elektro-Symbole** (`'symbol'`): Palette mit allen 19 Symbolen (Vorschau + Name); antippen, dann auf die Zeichenfläche tippen, um zu setzen (mit Einrasten). Größe folgt der Rastergröße bzw. Strichstärke. Drehen in 90°-Schritten für das zuletzt gesetzte Symbol. Die Zeichnung der Symbole in `src/lib/sketch.ts` – klar, schlicht, an gängige Installationsplan-Symbole angelehnt; eine Legende der verwendeten Symbole wird beim Speichern **nicht** ins Bild gebrannt.
7. **Zoomen und Verschieben** mit zwei Fingern (Pinch/Pan) – am iPhone und iPad. Mit Apple Pencil zeichnet nur der Stift (Handballen-Schutz wie bisher), ein Finger verschiebt dann. Knopf „Einpassen“.
8. **Auswählen** (Werkzeug „Auswahl“): Element antippen → hervorheben; verschieben (ziehen), drehen (Symbole/Text, 90°), löschen. Rückgängig/Wiederholen wirken auch darauf.
9. **Gespeichertes Bild** (Blob für Bericht und Vorschau): Zeichnung inklusive Bemaßungen und Symbole; Raster nur, wenn sichtbar, und dann dezent hell.
10. Bedienung: Werkzeugleiste übersichtlich halten (selten Benutztes in ein „Mehr“-Menü), Touch-Ziele ≥ 44 px, Hell/Dunkel, iPhone hoch und iPad quer.

## Akzeptanzkriterien
1. Unit-Tests (`sketch.test.ts`): Längenberechnung und Formatierung (m/cm, deutsch), Einrasten auf Raster, Winkelraster, Projektion auf die Lineal-Kante, Kalibrieren des Maßstabs, Treffertest für Auswahl, jedes Symbol zeichnet ohne Fehler auf einen Canvas-Ersatz.
2. `e2e/skizze-werkzeuge.spec.ts` (iPhone und iPad): neue Skizze hat Raster; Linie mit Einrasten landet auf Rasterpunkten; Bemaßung über 4 Kästchen bei 0,5 m zeigt „2,00 m“ und wird als `'mass'` gespeichert; Symbol setzen, drehen, verschieben, löschen; Lineal ein-/ausblenden; Maßstab kalibrieren ändert `meterProZelle`; alte Skizze (direkt in die DB geschrieben, ohne `raster`, mit alten Werkzeugen) öffnet und speichert ohne Verlust; gespeicherte Skizze besteht `validateRecord` (über Sicherung erstellen → in frischem Kontext einspielen → Striche vollständig da).
3. `npm test` und `E2E_PORT=4201 npm run e2e` grün (falls der Browser fehlt: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Screenshots iPhone hell/dunkel und iPad quer selbst angesehen.

## Commit-Nachricht
`Skizze: Raster, Maßstab, Bemaßung, Lineal, Elektro-Symbole, Zoomen`
