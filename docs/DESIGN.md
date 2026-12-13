# Designsystem

Richtung: schlicht wie eine Standard-iPhone-App (Apple Human Interface Guidelines, Vorbilder Einstellungen, Erinnerungen, Kontakte): gruppierter grauer Grund, weiße Gruppen ohne Schatten und Rahmen, Haarlinien, ein Akzent in iOS-Blau, Systemschrift mit 17 px Fließtext.

Eine Quelle: `:root` in `src/styles.css` (Hell) und der `prefers-color-scheme: dark`-Block direkt darunter. Komponenten-CSS (`styles.css`, `protocols/protocols.css`) verwendet nur `var(--…)`.

## Tokens
| Gruppe | Tokens | Bedeutung |
|---|---|---|
| Fläche | `--bg`, `--surface`, `--surface-2`, `--thumb`, `--bar` | Gruppengrund (iOS #F2F2F7 / schwarz), weiße Gruppe (#1C1C1E dunkel), Füllung von Chip und Segment-Spur, Segment-Daumen, durchscheinende Tab-Leiste (mit undurchsichtigem Rückfall) |
| Text | `--text`, `--muted` | Haupttext, Zweittext (beide >= 4,5:1 auf allen Flächen; das iOS-Grau #8E8E93 ist dafür zu hell und wurde abgedunkelt) |
| Linien | `--line`, `--line-strong` | Trenner; Rand von Eingaben und Bedienelementen (>= 3:1) |
| Akzent | `--accent`, `--accent-text`, `--accent-soft` | Hauptaktion, Text darauf, Auswahlgrund |
| Status | `--success(-bg)`, `--warn-bg/-text`, `--danger(-bg)`, `--danger-solid(-text)` | Erfolg, Warnung, Fehler/Löschen; Text liegt immer dabei, Farbe allein trägt nie die Bedeutung |
| Papier | `--paper`, `--paper-ink`, `--paper-muted`, `--paper-line(-strong)` | Bericht, Unterschrift, Skizze: in beiden Modi schwarz auf weiß |
| Abstände | `--sp-1` … `--sp-7` (0,25 – 3 rem) | einzige Abstandsleiter |
| Radien | `--radius-s/-m`, `--radius`, `--radius-l`, `--radius-pill` | |
| Schrift | `--fs-xs` … `--fs-num`, `--fw-*`, `--font` | rem-Stufen, Systemschrift |
| Maße | `--touch` (44 px), `--touch-lg`, `--input-h`, `--tabbar-h`, `--page-max`, `--sidebar-w`, `--sheet-max` | |
| Sonstiges | `--shadow-thumb/-float` (Karten haben keinen Schatten), `--overlay`, `--ease`, `--sat/sab/sal/sar` | |

## Komponenten
Kopfzeile (`.header`: Large Title auf der Startseite, sonst schlanke Navigationsleiste mit Zurück-Pfeil in Akzent), Liste „inset grouped“ (`.rows`, `.cards`, `.card`: abgerundete Gruppe, eingerückte Haarlinie, Chevron bei Zeilen die weiterführen), Segment (`.segmented`: graue Spur, weißer Daumen), Tab-Leiste (`.tabbar`: unten am iPhone, oben am iPad), Karte (`.block`, `.stat`), Zeile (`.row`, `.group` mit Überschrift in Großbuchstaben), Chip (`.chip`, `.chip.warn`, `.chip.billed`, `.chip.on`), Knöpfe (`.btn`: Textknopf in Akzent, nur `.btn.primary` gefüllt, `.btn.danger` roter Text, `.link`), Formular (`.field`, Eingaben), Formular (`.sheet`: unter 700 px vollflächig bis unter die Statusleiste mit „Abbrechen“ links und Titel mittig, Speichern/Löschen am unteren Rand; ab 700 px mittiger Dialog), Hinweis (`.warnbox`), Kennzahl (`.num`: `tabular-nums`). Protokolle: `.proto-*`.

## Regeln
- Keine Farb-, Abstands-, Radius- oder Schriftwerte in Komponenten-CSS; neue Werte zuerst als Token. Neue Farbe immer für Hell und Dunkel, Textpaare >= 4,5:1 (prüft `e2e/design.spec.ts`).
- Jedes Bedienelement mindestens 44 px hoch (`--touch`); Eingaben mindestens 16 px Schrift, sonst zoomt iOS.
- Schrift in `rem`, Layouts brechen um statt abzuschneiden.
- Animationen nur in `@media (prefers-reduced-motion: no-preference)`.
- Ausnahmen mit Begründung: Druck des Berichts und Skizzen-/Unterschrifts-Leinwand (Canvas-Farben `#fff`, `#0b1f4b` in `SketchEditor.tsx`/`SignaturePad.tsx`, Export soll unabhängig vom Modus gleich sein); `1px`-Linien und Ränder.

## Die Safari-Falle
Safari auf dem iPhone beschneidet `position: fixed`-Elemente, die in einem scrollbaren Bereich (`overflow: auto`, `.scroll`) stecken, auf diesen Bereich. Formulare lagen dadurch unter Kopfzeile und Tab-Leiste, „Speichern“ war nicht erreichbar. Deshalb hängen `Sheet` (`ui.tsx`) und das Unterschriftsfeld (`SignaturePad.tsx`) per Portal direkt an `<body>`; `e2e/design.spec.ts` prüft das. Daraus folgt: nichts Neues mit `fixed`/`sticky` in Scrollbereichen, kein `-webkit-overflow-scrolling`.

## Unscharfer Titel unter der Statusleiste (iOS, installierte App)

Am iPhone legt iOS bei Web-Apps vom Home-Bildschirm einen weichgezeichneten Streifen unter die Statusleiste. Dabei beginnt der Inhalt bereits unterhalb der Statusleiste, `env(safe-area-inset-top)` ist **0** (am Gerät gemessen, iOS-Stand Dezember 2026). Ein Abstand, der an die Safe-Area gekoppelt ist, hilft deshalb nicht.

Lösung: Im Modus `display-mode: standalone` setzt `--sat-luft` einen festen Zusatzabstand von 1,5 rem über Kopfzeile, Formular-Kopf, Skizzen-Editor und Unterschrift. Am Gerät bestätigt: Titel scharf. Die Diagnosezeile in den Einstellungen zeigt Modus, Einrückung und Zusatzabstand – bei künftigen iOS-Änderungen dort zuerst nachsehen.


## Elektro-Fokus (Auftrag P)
- Keine Gewerke-Oberfläche: neue Baustellen, Stunden und Material bekommen `STANDARD_GEWERK` (`'elektro'`, `src/gewerke.ts`). Gespeicherte Werte werden beim Bearbeiten nie überschrieben. Die übrigen Einträge in `GEWERKE` und alle Vorlagen bleiben nur registriert, damit alte Daten Namen und Vorlagen behalten.
- Vorschlags-Chips (Tätigkeit, Material): die ersten acht Katalogeinträge sind die Schnellauswahl, danach „mehr …“. Chips erscheinen erst, wenn die eigenen Vorschläge geladen sind; sonst springt die Reihenfolge unter dem Finger um (und der Design-Test maß einen Zwischenstand).
- Formulare als Seite (`.form.page`): Kinder haben volle Breite; die `auto`-Ränder von `.page > *` ließen Felder in der Flex-Spalte auf Inhaltsbreite schrumpfen.
- Schnellaktionen: „Zeit starten“ steht in der Übersicht der Baustelle (ein Tipp), „Offenen Punkt anlegen“ in Notizen.

## Skizze (Auftrag O)
Eigene Styles in `src/sketch.css`, nur Tokens. Aufbau des Editors: Kopfzeile (Fertig, Titel, Rückgängig, Wiederholen, Mehr), Leiste „Maßstab / Einpassen / Raster / Lineal“ über der Zeichenfläche (verdeckt nichts), Zeichenfläche mit Ebenen Foto, Raster, Zeichnung, Hilfsebene (Auswahl, Lineal; nie im gespeicherten Bild), unten Werkzeuge (8, je 44 px), Strichstärke, Farben; bei „Symbol“ zusätzlich die wischbare Palette. „Mehr“ öffnet Raster, Einrasten, Rastergröße, Maßstab, Kalibrieren, Skizze löschen. Zoom und Verschieben mit zwei Fingern (Mausrad am Desktop) als CSS-Transformation, „Einpassen“ setzt zurück. Canvas-Farben (Raster, Lineal, Auswahl, Symbol-Saum) sind wie bei den anderen Leinwänden bewusst feste Werte, damit der Export unabhängig vom Modus gleich ist. Symbolgröße steckt in `Stroke.width` (Größe = Breite × 10), damit der Datenvertrag kein Zusatzfeld braucht.

## Feinschliff 0.4.1 (Auftrag Q)
- Übersicht: ein Hauptknopf „Bericht / PDF / Export“, darunter die übrigen Aktionen als gruppierte Liste (`ul.rows.card.aktionen`), „Baustelle löschen“ in eigener roter Gruppe. Ab 700 px stehen Abrechnung und Stammdaten nebeneinander (`.uebersicht-spalten`).
- Schnellaktionen `.schnell`: „Zeit starten“ und „Foto“ (Kamera direkt, `src/lib/fotos.ts` gemeinsam mit dem Fotos-Reiter). Bestätigung `.okbox`.
- Abrechnung: „Als abgerechnet markieren“ (Baustelle) markiert nach Rückfrage auch alle offenen Einträge in einer Transaktion. Zurücknehmen betrifft nur die Baustelle. Altdaten mit offenen Einträgen: Hinweis in der Karte, Chip „teils offen“ (Warnfarbe) in Liste und Übersicht.
