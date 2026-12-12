# Konzept: Baustellenbuch für Elektro (Ausbaustufe 0.4)

Stand 12.12.2026. Der Nutzer setzt die App ausschließlich für eigene Elektro-Projekte ein (Kleinunternehmer, eine Person, iPhone und iPad). Andere Gewerke sind vorerst kein Ziel.

## Leitlinien
1. **Elektro statt Gewerke-Baukasten.** Keine Gewerke-Auswahl mehr in der Oberfläche; neue Baustellen sind Elektro. Gespeicherte Daten (`gewerke`, `gewerk`) bleiben unverändert im Datenmodell – nichts wird gelöscht oder umgeschrieben.
2. **Weniger tippen.** Elektro-typische Vorschläge für Tätigkeiten und Material, sinnvolle Einheiten, eigene Einträge zuerst.
3. **Skizze als Werkzeug, nicht als Malprogramm.** Raster mit Maßstab, Bemaßung, Lineal und Elektro-Symbole – damit wird aus der Skizze ein brauchbarer Installationsplan oder ein bemaßtes Foto.
4. **Schlicht im iOS-Stil** (`docs/DESIGN.md`), mit einer Hand bedienbar, kräftiger Kontrast.
5. **Daten heilig.** Kein Umbau bestehender Daten, alte Sicherungen bleiben einspielbar, neue Felder nur additiv.

## Reduzieren
- Gewerke-Auswahl im Baustellen-Formular, Gewerk-Auswahl in Stunden und Material, Gewerke-Kapseln in Liste, Übersicht und Bericht.
- Protokollvorlagen anderer Gewerke werden nicht mehr angeboten (bleiben aber registriert, damit vorhandene Protokolle weiter öffnen).

## Erweitern
- **Skizze:** Raster (ein-/ausblendbar, Einrasten), Maßstab („1 Kästchen = 0,5 m“, auch aus einer bekannten Länge kalibrierbar, wichtig für Fotos), Bemaßungs-Werkzeug mit automatischer Länge, Lineal (verschieb- und drehbar, Striche rasten an der Kante ein), Linie mit Live-Länge und Winkelraster, Elektro-Symbole (Steckdose, Schalter, Leuchte, Verteiler …), Zoomen und Verschieben mit zwei Fingern.
- **Elektro-Kataloge:** Tätigkeiten und Material eines Elektrikers (Leitungstypen, Dosen, Schutzorgane, Klemmen, Kanäle, Netzwerk).
- **Protokolle:** neue Vorlagen „Raumbuch Elektro“ (je Raum Steckdosen, Schalter, Auslässe, Netzwerk – mit Summen als Grundlage für Material und Angebot) und „Verteilerbelegung“ (Stromkreis, Bezeichnung, Absicherung, RCD, Querschnitt, Räume).
- **Bedienung:** Prüfung aller Abläufe auf unnötige Schritte; Ergebnisse in den Abschlussberichten der Aufträge O und P.

## Aufteilung
| Auftrag | Agent | Inhalt |
|---|---|---|
| [O](auftraege/O-skizze.md) | ui-designer (Sonnet) | Skizzen-Werkzeuge |
| [P](auftraege/P-elektro-bedienung.md) | ui-designer (Sonnet) | Elektro-Fokus, Kataloge, Vorlagen, Bedienung |
| danach | Hauptsession (Opus) + security-auditor | Prüfung, Upgrade-Test mit echten Datenkopien, Nachbesserung, Veröffentlichung |
