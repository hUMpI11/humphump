# Auftrag P – Elektro-Fokus, Kataloge, Vorlagen, Bedienung (ui-designer)

Es gilt `docs/auftraege/README.md`, das Konzept `docs/KONZEPT-ELEKTRO.md` und `docs/DESIGN.md`. Parallel arbeitet ein zweiter ui-designer an Auftrag O (Skizze) – dessen Dateien sind tabu. Die App ist mit echten Daten im Einsatz (eine Baustelle mit über 250 Stunden, Auslagen, Notizen).

## Ziel
Die App wird eine schlanke Elektro-App: alles Gewerke-Übergreifende verschwindet aus der Oberfläche, die Kataloge passen zu einem Elektriker, die Abläufe werden auf unnötige Schritte geprüft und verbessert.

## Betroffene Dateien
`src/gewerke.ts`, `src/protocols/templates.ts`, `src/protocols/templates.test.ts`, `src/components/**`, `src/views/**` **außer** `SketchEditor.tsx` und `SketchTab.tsx`, `src/styles.css`, `src/lib/history.ts`, `e2e/**` (bestehende Specs nur anpassen, wo eine bewusste Änderung der Oberfläche es verlangt – Prüfungen von Daten und Summen nie abschwächen), `docs/DESIGN.md` (nur eigene Abschnitte).

## Nicht ändern
`src/db.ts`, `src/sync/**`, `src/lib/export.ts`, `src/lib/sketch.ts`, `src/lib/symbole.ts`, `src/views/SketchEditor.tsx`, `src/views/SketchTab.tsx`, `src/sketch.css`, `package.json`, `vite.config.ts`, `index.html`. Keine neuen Abhängigkeiten. Keine Datenmigration: gespeicherte `gewerke`/`gewerk`-Werte bleiben, wie sie sind.

## Anforderungen
1. **Gewerke aus der Oberfläche entfernen:** keine Gewerke-Auswahl im Baustellen-Formular (neue Baustellen: `gewerke: ['elektro']`), keine Gewerk-Auswahl in Stunden und Material (Wert `'elektro'`), keine Gewerke-Kapseln in Liste, Übersicht und Bericht. `gewerkName` bleibt für alte Daten nutzbar.
2. **Elektro-Kataloge** (`src/gewerke.ts`, Eintrag `elektro`): rund 25 Tätigkeiten und 50 Materialien eines Elektro-Handwerkers mit passenden Einheiten (z. B. NYM-J 3×1,5 / 5×1,5 / 3×2,5 / 5×2,5 / 5×6 / 5×10, NYY-J, H07V-K, Leerrohr M16/M20/M25, Unterputz-/Hohlwand-/Geräte-/Abzweigdosen, Schalter- und Steckdosen-Einsätze und Rahmen, LS B16/C16, RCD 40/0,03 A, RCBO, Hauptschalter, Überspannungsschutz, Reihenklemmen, Wago, Kabelkanal, Kabelrinne, Schellen, Dübel, Cat.7/Cat.6A, Netzwerkdosen, Patchfeld, Leuchten, Bewegungsmelder, Rauchmelder …). Vorschläge in sinnvoller Reihenfolge; eigene, häufig verwendete Einträge weiterhin zuerst.
3. **Protokollvorlagen:** Die Auswahl bietet nur noch Elektro- und allgemeine Vorlagen an. Neu: **„Raumbuch Elektro“** (Tabelle je Raum: Raum, Steckdosen, Schalter, Lichtauslässe, Netzwerk, Sonstiges, Bemerkung; Summen je Spalte) und **„Verteilerbelegung“** (Stromkreis, Bezeichnung, Absicherung, RCD, Querschnitt, Räume/Verbraucher, Bemerkung). Arbeitshilfe-Hinweis wie bei den übrigen Elektro-Vorlagen, keine erfundenen Normwerte. Andere Vorlagen bleiben registriert (alte Protokolle öffnen weiter), werden aber nicht mehr angeboten. Konsistenztests anpassen und ergänzen.
4. **Bedienung prüfen und verbessern** – denke wie ein Elektriker auf der Baustelle (eine Hand, Handschuhe, wenig Zeit): Gehe jeden Ablauf durch (Baustelle anlegen, Zeit starten/stoppen, Stunden nachtragen, Material und Auslagen erfassen, Foto + Beleg, offene Punkte, Bericht/PDF, Abrechnung, Sicherung/Abgleich) und beseitige unnötige Schritte, unklare Beschriftungen und Sackgassen. Beispiele, die du prüfen sollst: schneller Zugriff auf „Zeit starten“ und „Foto“ ohne viele Taps; sinnvolle Vorbelegungen (Datum, letzter Mitarbeiter); klare Leerzustände mit dem nächsten Schritt; Bestätigungen nur bei Löschen/Massenänderungen. Halte deine Änderungen schlicht und im Stil von `docs/DESIGN.md`; keine neuen Funktionen außerhalb dieses Auftrags. Liste im Abschlussbericht jede Änderung mit Begründung auf.
5. **Wackelnden Test beheben:** `e2e/design.spec.ts` „Vorschlags-Chips im Stundenformular fließen nebeneinander“ schlägt gelegentlich fehl (iPad, dunkel). Ursache finden (Test oder Darstellung) und sauber beheben – nicht durch Lockern der Prüfung.
6. Bestehende Beschriftungen nur ändern, wenn es der Bedienung dient; dann die betroffenen Tests anpassen und das im Bericht nennen.

## Akzeptanzkriterien
1. `npm test` und `E2E_PORT=4202 npm run e2e` grün; die bisher wackelnde Design-Prüfung 20-mal in Folge grün (`--repeat-each 10` auf beiden Projekten).
2. Neue e2e-Prüfungen: Baustelle anlegen ohne Gewerke-Auswahl → `gewerke: ['elektro']`; Elektro-Vorschläge erscheinen bei Stunden und Material; Protokollauswahl zeigt „Raumbuch Elektro“ und „Verteilerbelegung“, aber keine Vorlagen anderer Gewerke; Raumbuch-Summen stimmen; eine Baustelle mit `gewerke: ['msr', 'elektro']` (alte Daten, direkt in die DB) zeigt keine Fehler.
3. Screenshots vorher/nachher (iPhone hell und dunkel, iPad quer) aller geänderten Bildschirme selbst angesehen; Ordner außerhalb des Repos im Bericht nennen.

## Commit-Nachricht
`Elektro-Fokus: Kataloge, Vorlagen, schlankere Bedienung`
