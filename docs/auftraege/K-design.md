# Auftrag K – Design überarbeiten (ui-designer)

Die App ist mit echten Daten im Einsatz (iPhone, Safari, installiert auf dem Home-Bildschirm). Es gilt `docs/auftraege/README.md`. Parallel läuft nur ein lesender Sicherheits-Review; danach folgt ein Auftrag für Abhängigkeiten.

## Ziel
Ein ruhigeres, klareres, baustellentaugliches Erscheinungsbild auf einem zentralen Designsystem – **ohne** Verhalten, Daten oder Abläufe zu ändern. Wer die App heute bedient, findet jeden Knopf an derselben Stelle wieder.

## Ausgangslage
- Gestaltung in `src/styles.css` (≈ 360 Zeilen, CSS-Variablen, Hell/Dunkel) und `src/protocols/protocols.css`; Komponenten in `src/components/ui.tsx`.
- Einzelne fest verdrahtete Farben (u. a. Bericht, Skizze) und gewachsene Einzelwerte für Abstände und Schriftgrößen.
- Ein echter Fehler aus dem Einsatz: Safari auf dem iPhone beschneidet fest positionierte Elemente, die in einem scrollbaren Bereich stecken. Formulare (`Sheet`) und das Unterschriftsfeld werden deshalb per Portal an `<body>` gehängt (`src/components/ui.tsx`, `src/components/SignaturePad.tsx`). **Das muss so bleiben.**

## Betroffene Dateien
- `src/styles.css`, `src/protocols/protocols.css`
- `src/components/ui.tsx` (nur Darstellung; Portal-Logik und Props bleiben)
- Views in `src/views/*.tsx` und `src/protocols/ProtocolPrint.tsx`: **nur** Klassennamen, Struktur-Wrapper und Icons, wo das Designsystem es verlangt
- `index.html` (nur `theme-color` u. ä. Metaangaben; die Content-Security-Policy bleibt unverändert)
- `public/` (Icons nur, wenn du sie im Zuge des Designs erneuerst – dann alle Größen inkl. `apple-touch-icon.png`)
- `docs/DESIGN.md` (neu)
- `e2e/design.spec.ts` (neu)

## Nicht ändern
- `src/db.ts`, `src/sync/**`, `src/lib/**`, `src/protocols/calc.ts`, `src/protocols/types.ts`, `src/protocols/templates.ts`, `src/protocols/zeiten.ts`, `vite.config.ts`, `package.json`, `.github/**`, bestehende e2e-Specs, `e2e/helpers.ts`.
- **Keine Datenänderungen, keine neuen Einstellungen, keine neuen Funktionen.**
- **Alle sichtbaren Beschriftungen, `aria-label`s und Rollen bleiben wörtlich gleich** – die Browser-Tests hängen daran.
- Keine neuen Abhängigkeiten, keine Webfonts von außen (die CSP erlaubt nur `'self'`), Systemschrift bleibt.

## Anforderungen
1. **Designsystem an einer Stelle** (`:root` in `src/styles.css`): Farben (Grund, Fläche, Text, gedämpft, Linie, Akzent, Erfolg, Warnung, Gefahr – je Hell und Dunkel), Abstände in einer Stufenleiter, Radien, Schriftgrößen-Stufen, Schatten, Mindest-Touch-Höhe. Danach **keine** fest verdrahteten Farb-, Abstands- oder Schriftwerte mehr in Komponenten-CSS, außer im Druck des Berichts (Papier bleibt schwarz auf weiß) und im Canvas der Skizze (dort nur dokumentierte Ausnahmen).
2. **Baustellentauglich:** Kontrast für Text mindestens 4,5:1, für große Ziffern und Bedienelemente mindestens 3:1, in beiden Modi; Touch-Ziele mindestens 44 × 44 px; nichts Wichtiges nur über Farbe unterscheidbar; gut lesbar bei Sonne (eher kräftiger Akzent, keine hellgrauen Texte auf Weiß).
3. **Hierarchie und Ruhe:** klare Kopfzeilen, einheitliche Karten, Listen und Abstände; Kennzahlen (Stunden) als Ziffern mit `tabular-nums` deutlich hervorgehoben; Status-Chips (Regie, abgerechnet, offen, Mängel) einheitlich; Startseite, Stunden-Reiter mit Gliederung und Abrechnungsstatus, Protokoll-Editor und Einstellungen sehen aus wie aus einem Guss.
4. **iPhone und iPad:** iPhone einspaltig mit Tab-Leiste unten (Daumen), iPad zweispaltig – beides wie bisher, aber sauber. Sichere Bereiche (`env(safe-area-inset-*)`) berücksichtigen. **Kein** `position: fixed`/`sticky` innerhalb eines scrollbaren Bereichs neu einführen; **kein** `-webkit-overflow-scrolling`. Bei 390 px kein horizontales Scrollen.
5. **Dynamic Type grob respektieren:** Schriftgrößen relativ (`rem`), Layout bricht bei größerer Systemschrift um statt abzuschneiden. Eingabefelder mindestens 16 px (sonst zoomt iOS).
6. **Bewegung:** dezente Übergänge sind erlaubt, aber nur mit `@media (prefers-reduced-motion: no-preference)`.
7. **`docs/DESIGN.md`**, höchstens zwei Seiten: Tokens mit Bedeutung, Komponenten, Regeln (was erlaubt ist, was nicht), die Safari-Falle mit Begründung.

## Akzeptanzkriterien
1. `npm test` und die **gesamte** Suite `E2E_PORT=4194 npm run e2e` sind grün, ohne bestehende Specs anzufassen.
2. `e2e/design.spec.ts` prüft automatisch auf iPhone- und iPad-Format, hell und dunkel: kein horizontales Scrollen auf Startseite, Baustelle (alle Tabs), Bericht, Einstellungen; alle sichtbaren Buttons/Links/Eingaben mindestens 44 px hoch (Ausnahmen begründet); Kontrast von Text- zu Hintergrundfarbe für die zentralen Tokens ≥ 4,5:1 (aus den berechneten Styles gerechnet); Formulare (`.sheet-backdrop`) und Unterschrift hängen weiterhin direkt an `<body>`.
3. Vorher-/Nachher-Screenshots (iPhone hell und dunkel, iPad quer) für Startseite, Stunden-Reiter (Monate), Stundenformular, Protokoll-Editor, Bericht, Einstellungen – selbst angesehen, Mängel behoben. Lege sie **nicht** ins Repo; nenne im Abschlussbericht den Ordner (außerhalb des Repos) und beschreibe die wichtigsten Änderungen in Worten.
4. Der gedruckte Bericht (`page.pdf` im Bericht) sieht weiterhin sauber aus.

## Commit-Nachricht
`Design überarbeitet: zentrales Designsystem, baustellentauglicher Kontrast`
