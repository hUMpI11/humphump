# Auftrag N – Auslagen und Stundensatz in der Oberfläche (ui-designer)

Es gilt `docs/auftraege/README.md` und das Designsystem in `docs/DESIGN.md` (schlicht im iOS-Stil). Parallel arbeitet `infra-connectivity` an Auftrag M (Prüfung, Abgleich) – dessen Dateien sind tabu. Die App ist mit echten Daten im Einsatz.

## Ausgangslage
Der Nutzer ist **Kleinunternehmer (§ 19 UStG)**: Beträge werden so erfasst und gerechnet, wie sie auf dem Beleg stehen. **Keine Umsatzsteuer-Logik, keine Steuerspalte, keine Netto/Brutto-Begriffe.** Seine echte Liste hatte Einträge wie „105 € Dosenbohrer“, „45 € Schaum“, „+120 € Jonas“ (Helfer).

## Vertrag (vorhanden, nicht ändern)
`src/db.ts`: `Expense` (Betrag in **ganzen Cent**), `ExpenseArt`, `EXPENSE_ARTEN`, `Project.stundensatzCent?`, `Profil.stundensatzCent?`; Tabelle `db.expenses`. Belegfoto als Blob `${id}:beleg` (verkleinert wie Fotos, `scaleImage` aus `src/lib/image.ts`, MIME `image/jpeg`). Route `#/p/:id/auslagen` (Tab-Id `auslagen`) – sie hat **keinen eigenen Tab** in der Leiste; der Tab „Material“ ist dabei aktiv. Helfer in `src/lib/util.ts`: `parseEuroCent`, `fmtEuro`. Gerüste: `src/views/ExpenseTab.tsx`, `src/lib/abrechnung.ts` (Signaturen bleiben).

## Betroffene Dateien (nur diese)
`src/views/ExpenseTab.tsx`, `src/views/MaterialTab.tsx` (nur der Umschalter oben), `src/views/ProjectForm.tsx` (Stundensatz-Feld), `src/views/Settings.tsx` (Standard-Stundensatz im Profil), `src/views/ProjectDetail.tsx` (nur die Übersicht: Abrechnungs-Karte), `src/views/Report.tsx` (Auslagen-Abschnitt, Abrechnung, CSV), `src/lib/abrechnung.ts` + `src/lib/abrechnung.test.ts`, `src/styles.css` (nur neue Klassen am Ende, Tokens aus dem Designsystem), `e2e/auslagen.spec.ts` (neu).

## Nicht ändern
`src/db.ts`, `src/sync/**`, `src/lib/export.ts`, `src/lib/router.ts`, andere Views, bestehende e2e-Specs und `e2e/helpers.ts`. **Alle bestehenden Beschriftungen, `aria-label`s und Rollen bleiben** (Tests hängen daran). Keine neuen Abhängigkeiten.

## Anforderungen
1. **Umschalter Material | Auslagen** oben in den Tabs Material und Auslagen (iOS-Segment wie im Stunden-Reiter): Links zu `#/p/:id/material` bzw. `#/p/:id/auslagen`. Die bestehende Material-Ansicht bleibt darunter unverändert.
2. **Auslagen-Liste** (`ExpenseTab`): nach Datum gruppiert wie Material; je Zeile Bezeichnung, Lieferant/Art, Betrag rechts (`tabular-nums`), Kapseln „Regie“, „abgerechnet“, Beleg-Symbol wenn Foto da. Oben die Summen „Offen: … · Abgerechnet: …“. FAB „Auslage erfassen“. Leerzustand mit Erklärung.
3. **Formular** (`Sheet`): Bezeichnung (Pflicht), Betrag in € (Pflicht, `inputMode="decimal"`, Komma erlaubt, `parseEuroCent`), Datum, Art (Auswahl aus `EXPENSE_ARTEN`), Lieferant/Person, „Regie“, „Bereits abgerechnet“, **Belegfoto**: Kamera direkt (`capture="environment"`) oder Mediathek; Vorschau, ersetzen, entfernen (Blob löschen, `beleg: false`). Löschen mit Rückfrage entfernt auch den Beleg-Blob (in einer Transaktion). Doppeltipp-Schutz wie bei den Stunden (`useLock`). Vorschläge für Bezeichnung aus eigenen früheren Auslagen (wie bei Material).
4. **Stundensatz:** Im Formular der Baustelle Feld „Stundensatz (€/h)“ (optional, `parseEuroCent`); neue Baustellen übernehmen den Standard aus dem Profil. In den Einstellungen (Profil) Feld „Standard-Stundensatz (€/h)“.
5. **Abrechnung** (`src/lib/abrechnung.ts`, reine Funktion mit Tests): Stunden × Satz plus Auslagen für Zeitraum, Status (alle/offen/abgerechnet) und „nur Regie“; **Rundung erst am Ende** auf ganze Cent (Minuten × Satz / 60). Ohne Stundensatz: `stundenCent` und `summeCent` sind `null`, Auslagen werden trotzdem summiert.
6. **Übersicht der Baustelle:** Karte „Abrechnung“ mit „Offen“: Stunden (h und €), Auslagen (€), **Summe offen**; darunter klein „Bereits abgerechnet: …“. Ohne Stundensatz statt Eurobetrag ein Hinweis mit Link „Stundensatz festlegen“ (zum Bearbeiten der Baustelle). Knopf „Alles Offene als abgerechnet markieren“ mit Rückfrage, die Stunden, Auslagen und Summe nennt; schreibt Stunden und Auslagen in **einer** Transaktion.
7. **Bericht:** Abschnitt „Auslagen“ (Tabelle Datum, Bezeichnung, Lieferant, Betrag; Summe) – folgt dem Zeitraum, „Nur Regie“ und der Auswahl Alle/Nur offene/Nur abgerechnete wie die Stunden; im Inhalt-Schalter ein Eintrag „Auslagen“. Abschnitt „Abrechnung“ (nur wenn ein Stundensatz gesetzt ist): Stunden × Satz, Auslagen, Summe. Belegfotos im Bericht **nicht** (nur ein Hinweis „Beleg vorhanden“). CSV-Knopf „Auslagen als CSV“ (mit `toCsv` aus `src/lib/export.ts`, Betrag als Zahl in Euro). Unterschrift: Regeln wie bisher unverändert.
8. Texte: „Auslage“, „Betrag“, „Beleg“, „Stundensatz“, „offen“, „abgerechnet“ – keine Begriffe wie Netto, Brutto, MwSt, Rechnung.

## Akzeptanzkriterien
1. Unit-Tests `abrechnung.test.ts`: 7,5 h × 45 € = 337,50 €; krumme Minuten (z. B. 20 min × 45 €/h = 15,00 €); Status- und Zeitraumfilter; ohne Satz → `null`; Auslagen-Summe.
2. `e2e/auslagen.spec.ts` (iPhone und iPad): Umschalter Material ↔ Auslagen; Auslage mit „45,50“ erfassen → Liste und Summe; Belegfoto hinzufügen (Datei `public/icon-512.png` über das Mediathek-Eingabefeld) und wieder entfernen; Auslage löschen entfernt auch den Blob; Stundensatz setzen → Übersicht zeigt Summe offen korrekt (Stunden + Auslagen); „Alles Offene als abgerechnet markieren“ → offen 0, abgerechnet = vorherige Summe; Bericht zeigt Auslagen und Abrechnung; CSV „Auslagen“ enthält den Betrag; kein horizontales Scrollen bei 390 px.
3. `npm test` und `E2E_PORT=4199 npm run e2e` grün (falls der Browser fehlt: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Screenshots iPhone hell und dunkel der neuen Ansichten selbst angesehen.

## Commit-Nachricht
`Auslagen mit Betrag und Beleg, Stundensatz und Abrechnung`
