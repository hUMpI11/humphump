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
14. **Ni1000-Fühler im HLK/MSR-Rechner (`tools/hlk-rechner`):** Bewusst nicht enthalten, weil die Varianten voneinander abweichen (z. B. DIN 43760 gegenüber Landis & Staefa LG-Ni1000 und weitere Hersteller-Tabellen) und keine Koeffizienten geraten werden. Zu entscheiden: Welche Ni1000-Variante wird gebraucht, und welche Quelle (Norm, Herstellerdatenblatt, Tabelle) gilt als Referenz?
15. **HLK/MSR-Rechner: fachliche Freigabe** (`tools/hlk-rechner`). Formeln, Konstanten (1,163 kWh/(m³·K); Luft ρ = 1,2 kg/m³, cp = 1,005 kJ/kgK), Pt1000-Koeffizienten und die Drahtbruch-Schwellen (3,6 / 21 mA, „NAMUR-nah“) sind aus Handrechnung und Gedächtnis, nicht an Norm oder Datenblatt geprüft. Die App sagt das selbst („nicht fachlich freigegeben“). Vor produktivem Einsatz von einer Fachperson gegenlesen lassen. Der Wortlaut des Haftungshinweises ist keine Rechtsberatung.
16. **HLK/MSR-Rechner: gleicher Ursprung wie die Baustellen-App.** Beide liegen unter `humpi11.github.io`. Der Rechner hat eine strikte CSP, trotzdem könnte ein Fehler im Rechner theoretisch an die IndexedDB der Baustellen-App kommen. Sauberer wäre eine eigene Domain oder ein eigenes Repo. Entscheiden, ob das nötig ist, sobald der Rechner an andere weitergegeben wird.
17. **`npm audit`:** Wurzel 6 Funde (1 kritisch: `cross-spawn`, nur Build-Werkzeug), Rechner 4 moderate (nur Build-Zeit). `npm audit fix --force` nicht blind ausführen (würde `vite-plugin-pwa` herabstufen). Dependabot einschalten und die Funde bewerten.
18. **Mehrdeutige Zahl „1.234“ im Rechner wird abgelehnt** (nicht still als 1,234 gelesen). Das war meine Entscheidung zur Sicherheit; wer lieber „1.234“ als 1234 lesen möchte, muss das hier entscheiden.
19. **HLK/MSR-Rechner: Geräte mit altem Service Worker der Baustellen-App.** Ein Gerät, das die Baustellen-App schon vor dem Fix installiert hat, liefert unter `/rechner/` vielleicht noch einmal die Baustellen-App aus, bis dessen Service Worker aktualisiert ist. Dann die Baustellen-App einmal öffnen und danach den Rechner. Nicht belegbar ohne echten Pages-Lauf und Gerät (siehe Manuelle Schritte, Nr. 8).

## Manuelle Schritte

1. ~~GitHub Pages einschalten~~ – erledigt: Das Repo ist öffentlich, `main` ist Standard-Branch und in der Pages-Umgebung freigegeben. Die App liegt unter https://humpi11.github.io/humphump/ und wird bei jedem Push auf `main` gebaut, getestet und veröffentlicht.
2. **Test auf echten Geräten** (iPhone und iPad, Safari): Kamera, Apple Pencil, Teilen-Dialog, Drucken/PDF, Installation auf dem Home-Bildschirm, Verhalten bei vollem Speicher.
3. **Uhrzeit der Geräte** auf „automatisch“ lassen – der Abgleich entscheidet nach Zeitstempel.
4. **Abgleich iPhone ↔ iPad auf echten Geräten ausprobieren** (Sicherung erstellen, per AirDrop/Dateien übertragen, einspielen), auch mit vielen Fotos: Die Datei wird als Ganzes eingelesen, das ist mit großen Sicherungen ungetestet.
5. **GitHub absichern:** Branch-Schutz für `main`, Dependabot und Secret-Scanning einschalten, Zwei-Faktor-Anmeldung für alle mit Schreibrecht, Workflows aus Forks nur nach Freigabe ausführen. Die Actions im Workflow sind per Versions-Tag eingebunden, nicht per Commit-SHA; Dependabot kann das übernehmen.
6. **Geräte absichern:** Sperrcode auf iPhone und iPad (damit sind die Daten auf dem Gerät verschlüsselt), „Wo ist?“ aktiv.
7. **Nach einem Update mit präparierten Dateien gegenprüfen** ist automatisiert (`e2e/einspielen-haertung.spec.ts`); auf echten Geräten einmal mit einer großen echten Sicherung wiederholen.
8. **HLK/MSR-Rechner auf echten Geräten testen** (iPhone/iPad, Safari): (a) erst Baustellen-App öffnen, dann `/humphump/rechner/`; (b) umgekehrt; jeweils auch offline und als Home-Bildschirm-App. Der Service-Worker-Konflikt ist in Chromium behoben und per e2e-Test abgesichert, auf iOS-Safari aber ungeprüft. Außerdem: Zahlentastatur (Minus über „±“-Knopf), Zwischenablage, Hinweis-Dialog.
