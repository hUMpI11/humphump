# Designsystem

Eine Quelle: `:root` in `src/styles.css` (Hell) und der `prefers-color-scheme: dark`-Block direkt darunter. Komponenten-CSS (`styles.css`, `protocols/protocols.css`) verwendet nur `var(--…)`.

## Tokens
| Gruppe | Tokens | Bedeutung |
|---|---|---|
| Fläche | `--bg`, `--surface`, `--surface-2` | Seitengrund, Karte/Eingabe, Knopf/Chip/Segment-Grund |
| Text | `--text`, `--muted` | Haupttext, Zweittext (beide >= 4,5:1 auf allen drei Flächen) |
| Linien | `--line`, `--line-strong` | Trenner; Rand von Eingaben und Bedienelementen (>= 3:1) |
| Akzent | `--accent`, `--accent-text`, `--accent-soft` | Hauptaktion, Text darauf, Auswahlgrund |
| Status | `--success(-bg)`, `--warn-bg/-text`, `--danger(-bg)`, `--danger-solid(-text)` | Erfolg, Warnung, Fehler/Löschen; Text liegt immer dabei, Farbe allein trägt nie die Bedeutung |
| Papier | `--paper`, `--paper-ink`, `--paper-muted`, `--paper-line(-strong)` | Bericht, Unterschrift, Skizze: in beiden Modi schwarz auf weiß |
| Abstände | `--sp-1` … `--sp-7` (0,25 – 3 rem) | einzige Abstandsleiter |
| Radien | `--radius-s/-m`, `--radius`, `--radius-l`, `--radius-pill` | |
| Schrift | `--fs-xs` … `--fs-num`, `--fw-*`, `--font` | rem-Stufen, Systemschrift |
| Maße | `--touch` (44 px), `--touch-lg`, `--input-h`, `--tabbar-h`, `--page-max`, `--sidebar-w`, `--sheet-max` | |
| Sonstiges | `--shadow-*`, `--overlay`, `--ease`, `--sat/sab/sal/sar` | |

## Komponenten
Kopfzeile (`.header`, `.hbtn`), Tab-Leiste (`.tabbar`: unten am iPhone, oben am iPad), Karte (`.card`, `.block`, `.stat`), Liste (`.rows`/`.row`, `.group`), Chip (`.chip`, `.chip.warn`, `.chip.billed`, `.chip.on`), Segment (`.segmented`), Knöpfe (`.btn`, `.btn.primary`, `.btn.danger`, `.link`), Formular (`.field`, Eingaben), Formular-Dialog (`.sheet`), Hinweis (`.warnbox`), Kennzahl (`.num`: `tabular-nums`). Protokolle: `.proto-*`.

## Regeln
- Keine Farb-, Abstands-, Radius- oder Schriftwerte in Komponenten-CSS; neue Werte zuerst als Token. Neue Farbe immer für Hell und Dunkel, Textpaare >= 4,5:1 (prüft `e2e/design.spec.ts`).
- Jedes Bedienelement mindestens 44 px hoch (`--touch`); Eingaben mindestens 16 px Schrift, sonst zoomt iOS.
- Schrift in `rem`, Layouts brechen um statt abzuschneiden.
- Animationen nur in `@media (prefers-reduced-motion: no-preference)`.
- Ausnahmen mit Begründung: Druck des Berichts und Skizzen-/Unterschrifts-Leinwand (Canvas-Farben `#fff`, `#0b1f4b` in `SketchEditor.tsx`/`SignaturePad.tsx`, Export soll unabhängig vom Modus gleich sein); `1px`-Linien und Ränder.

## Die Safari-Falle
Safari auf dem iPhone beschneidet `position: fixed`-Elemente, die in einem scrollbaren Bereich (`overflow: auto`, `.scroll`) stecken, auf diesen Bereich. Formulare lagen dadurch unter Kopfzeile und Tab-Leiste, „Speichern“ war nicht erreichbar. Deshalb hängen `Sheet` (`ui.tsx`) und das Unterschriftsfeld (`SignaturePad.tsx`) per Portal direkt an `<body>`; `e2e/design.spec.ts` prüft das. Daraus folgt: nichts Neues mit `fixed`/`sticky` in Scrollbereichen, kein `-webkit-overflow-scrolling`.
