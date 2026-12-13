# Offene Entscheidungen und manuelle Schritte

Hier steht, was nur ein Mensch entscheiden oder erledigen kann (`CLAUDE.md`, Regel 3).

## Entscheidungen

1. **Backend ja oder nein?** Ein Server bringt automatischen Abgleich und mehrere Mitarbeiter, kostet aber laufend Geld und macht den Betreiber zum Auftragsverarbeiter (DSGVO). Bis dahin: Abgleich per Sicherungsdatei. Entscheidungsgrundlage entsteht in `docs/BACKEND.md`.
2. **Für wen ist die App?** Nur für dich, für einen Betrieb mit Mitarbeitern oder als Produkt für andere Betriebe? Davon hängen Rollen, Mandanten und Abrechnung ab.
3. **Native App im App Store?** Braucht einen Mac mit Xcode und einen Apple-Developer-Account (kostenpflichtig). Die PWA lässt sich später verpacken.
4. **Fachliche Freigabe der Protokollvorlagen.** Die 16 Vorlagen in `src/protocols/templates.ts` sind Arbeitshilfen und von keinem Fachmann geprüft. Vor produktivem Einsatz je Gewerk gegenlesen, insbesondere:
   - **MSR Datenpunktprüfung:** Typenliste (AI/AO/DI/DO/Sonstige) und vorbelegte Parameter sind eine Annahme. Passt das zu deinen Datenpunktlisten?
   - **Elektro:** nur Isolationswiderstand und Schleifenimpedanz als Messwerte; Schutzleiter, FI-Auslösung, Drehfeld fehlen bewusst.
   - **Druckprobe Heizung/Sanitär:** Druckabfall = Start − Ende, ohne Haltezeit oder Temperaturausgleich; Gas ist nicht abgebildet.
   - **Hydraulischer Abgleich:** nur Voreinstellungen je Heizkörper, keine Volumenstromberechnung.
   - **Maurer, Maler, Trockenbau** haben keine eigene Vorlage; Wandflächen laufen über „Aufmaß Fläche“ mit Abzügen. Eigene Vorlagen gewünscht?
5. **Backend-Fragen im Einzelnen.** `docs/BACKEND.md`, Abschnitt 10, listet 17 Entscheidungen mit Optionen und Empfehlung (u. a. Eigenbau oder Fertigdienst, Hosting-Anbieter, Anmeldeverfahren, Rechte der Mitarbeiter, Aufbewahrungsfristen, Budget). Empfehlung des Entwurfs: vorerst kein Backend, solange nur eigene Geräte abgeglichen werden.
6. **Rechtliches vor einem Betrieb mit Mitarbeitern:** Auftragsverarbeitung, Information der Beschäftigten bei zentraler Arbeitszeiterfassung, Aufbewahrungs- und Löschfristen – mit Steuerberater bzw. Rechtsbeistand klären. Die Aussagen dazu im Entwurf sind Annahmen.

7. **Sicherungsdatei mit Passwort verschlüsseln?** Die Datei enthält Kunden- und Mitarbeiterdaten im Klartext (die App weist darauf hin). Verschlüsselung wäre machbar, aber: Passwort vergessen heißt Sicherung unbrauchbar. Bis zur Entscheidung gilt die Regel „nur an eigene Geräte, an sicherem Ort ablegen, alte Dateien löschen“.
8. **Grenzwerte beim Einspielen** (`src/sync/validate.ts`, `src/lib/export.ts`): 500 MB je Datei, 40 MB je Bild, Zeitstempel höchstens 5 Minuten nach Erstellung der Sicherung. 500 MB sind für ein iPhone vermutlich zu viel – auf einem echten Gerät ausprobieren. Bei Bedarf an den echten Umfang anpassen.
9. **Datenschutzinformation:** Beim Antippen der Adresse geht sie an Apple Karten. Falls die App an andere weitergegeben wird, gehört das (wie die lokale Speicherung insgesamt) in eine Datenschutzinformation.
10. **Konfliktmodell für ein späteres Backend:** Der Entwurf nimmt an: „zuerst am Server angekommen gewinnt, der Konflikt wird angezeigt“, dazu eine Rechte-Matrix je Tabelle. Beides sind Annahmen (`docs/BACKEND.md`, Entscheidungen 6 und 7).
11. **Updates der App:** Eine neue Version wird im Hintergrund geladen und beim nächsten Start aktiv, ohne Rückfrage. Alternative wäre ein Hinweis „Neue Version – jetzt laden?“.

12. ~~Stunden im Bautagesbericht~~ – entschieden und umgesetzt: Der Knopf „Stunden vom Tag übernehmen“ kopiert die Einträge des Tages einmalig aus dem Stunden-Reiter in den Bericht. Der Stunden-Reiter wird dabei nicht verändert.
13. **Abgerechnet-Kennzeichen und Geräteabgleich:** Der Abgleich entscheidet je Eintrag, nicht je Feld. Wird ein Eintrag auf einem Gerät als abgerechnet markiert und danach auf dem anderen Gerät (mit altem Stand) bearbeitet, geht die Markierung beim Zusammenführen verloren. Daher: erst abgleichen, dann abrechnen.

14. **HLK/MSR-Rechner (Branch `claude/fervent-goldberg-b88rhh`, aus einer anderen Sitzung):** Er würde beim Zusammenführen unter `humpi11.github.io/humphump/rechner/` ausgeliefert – unter derselben Adresse (Origin) wie das Baustellenbuch. Browser trennen gespeicherte Daten nach Origin, nicht nach Unterordner; ein Fehler im Rechner könnte die Baustellendaten lesen. Empfehlung: den Rechner in ein eigenes Repository legen (eigene Pages-Adresse). Der Branch ändert außerdem `deploy.yml` und `vite.config.ts` und kollidiert mit dem Sicherheits-Update vom 06.12.2026.
15. **Hell/Dunkel-Schalter:** Die App folgt der Systemeinstellung. Ein eigener Schalter in den Einstellungen wäre möglich – gewünscht?
16. **Build-Werkzeuge mit bekannten, mittleren Meldungen** (`glob`/`minimatch` über `workbox-build`): nur beim Bauen benutzt, nicht ausgeliefert, nicht ausnutzbar mit eigenen Mustern. Bewusst hingenommen, bis `vite-plugin-pwa` nachzieht; Dependabot meldet das Update.

17. **Auslagen und Stundensatz (seit 06.12.2026):** Kleinunternehmer – Beträge werden wie auf dem Beleg gerechnet, ohne Umsatzsteuer. Sollte sich das ändern (Regelbesteuerung), muss die Abrechnung um Netto/MwSt erweitert werden.
18. **Stundensatz je Mitarbeiter oder Gewerk?** Heute gilt ein Satz je Baustelle für alle Stunden.
19. **Unterschrift und spätere Änderungen:** Der Bericht weist darauf hin, wenn nach der Unterschrift etwas erfasst oder geändert wurde. Eine strengere Lösung (Unterschrift nur für einen festgehaltenen Stand) wäre möglich, falls Berichte als Nachweis gegenüber Kunden dienen sollen.
20. **Anzeige im Bericht:** Die Abrechnung rechnet exakt mit Minuten; angezeigt werden auf zwei Stellen gerundete Stunden (7 h 20 min erscheint als 7,33 h). Nachgerechnet kann das um wenige Cent abweichen – Hinweis oder Anzeige als „h:mm“ gewünscht?
21. **Elektro-Kataloge (seit 0.4):** Tätigkeiten (27) und Material (57) samt Reihenfolge der Schnellauswahl sind ein Vorschlag, nicht vom Elektriker geprüft. Bitte durchsehen; was man selbst erfasst, rückt automatisch nach vorn. Änderungen in `src/gewerke.ts`.
22. **Skizzen-Symbole:** „Taster“ und „CEE-Steckdose“ sind vereinfacht gezeichnet. Passen die Symbole so, oder sollen sie näher an die gewohnte Darstellung (DIN EN 60617)?
23. **Gewerk im CSV-Export:** Die Spalte „Gewerk“ bleibt (Daten unverändert). Weglassen?
24. **„Abrechnung zurücknehmen“ (seit 0.4.1):** nimmt nur das Kennzeichen der Baustelle zurück; Stunden und Auslagen bleiben abgerechnet (einzeln oder über die Stundenliste zurücksetzen). Sollen die Einträge mit zurückgesetzt werden? Dann mit Rückfrage, weil sich früher einzeln markierte Einträge nicht unterscheiden lassen.

## Manuelle Schritte

1. ~~GitHub Pages einschalten~~ – erledigt: Das Repo ist öffentlich, `main` ist Standard-Branch und in der Pages-Umgebung freigegeben. Die App liegt unter https://humpi11.github.io/humphump/ und wird bei jedem Push auf `main` gebaut, getestet und veröffentlicht.
2. **Test auf echten Geräten** (iPhone und iPad, Safari): Kamera, Apple Pencil, Teilen-Dialog, Drucken/PDF, Installation auf dem Home-Bildschirm, Verhalten bei vollem Speicher.
3. **Uhrzeit der Geräte** auf „automatisch“ lassen – der Abgleich entscheidet nach Zeitstempel.
4. **Abgleich iPhone ↔ iPad auf echten Geräten ausprobieren** (Sicherung erstellen, per AirDrop/Dateien übertragen, einspielen), auch mit vielen Fotos: Die Datei wird als Ganzes eingelesen, das ist mit großen Sicherungen ungetestet.
5. **GitHub-Konto absichern – wichtigster Punkt der Sicherheitsprüfung vom 06.12.2026:** ✔ Zwei-Faktor-Anmeldung eingerichtet (12.12.2026). Offen: Jeder Stand auf `main` landet ohne Rückfrage auf dem iPhone. Wer das GitHub-Konto übernimmt, kann also Code mit Zugriff auf alle Kundendaten ausliefern. Deshalb: **Zwei-Faktor-Anmeldung** (Profil → Settings → Password and authentication), **Branch-Schutz für `main`** (Repository → Settings → Branches), **Dependabot-Warnungen und Secret-Scanning** (Repository → Settings → Code security). Dependabot-Updates sind seit dem 06.12.2026 im Repo konfiguriert (`.github/dependabot.yml`) und brauchen die eingeschaltete Funktion.
   Zuvor notiert:  Branch-Schutz für `main`, Dependabot und Secret-Scanning einschalten, Zwei-Faktor-Anmeldung für alle mit Schreibrecht, Workflows aus Forks nur nach Freigabe ausführen. Die Actions im Workflow sind per Versions-Tag eingebunden, nicht per Commit-SHA; Dependabot kann das übernehmen.
6. **Geräte absichern:** Sperrcode auf iPhone und iPad (damit sind die Daten auf dem Gerät verschlüsselt), „Wo ist?“ aktiv.
7. **Nach einem Update mit präparierten Dateien gegenprüfen** ist automatisiert (`e2e/einspielen-haertung.spec.ts`); auf echten Geräten einmal mit einer großen echten Sicherung wiederholen.
8. **Ab 0.4: erst beide Geräte aktualisieren, dann abgleichen.** Eine ältere App-Version lehnt Skizzen mit Bemaßung, Symbolen oder Raster beim Einspielen ab (sie kennt das Format nicht). Also iPad und iPhone zuerst öffnen, bis in den Einstellungen „0.4.0“ steht.
9. **Skizze am Gerät ausprobieren:** Zoomen/Verschieben mit zwei Fingern, Apple Pencil (nur der Stift zeichnet, der Finger verschiebt), Lineal mit dem Finger drehen. Das ließ sich im Test-Browser nur eingeschränkt nachstellen.
