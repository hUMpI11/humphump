# Auftrag L – Sicherheits-Update (infra-connectivity)

Folge aus dem vollständigen Sicherheits-Review vom 06.12.2026 (kein kritischer oder hoher Befund; die ausgelieferte App hat keine bekannten Schwachstellen). Die App ist mit echten Daten im Einsatz. Es gilt `docs/auftraege/README.md`. Parallel arbeitet der `ui-designer` an Auftrag K (Design) – seine Dateien sind tabu.

## Ziel
Abhängigkeiten aktualisieren, Lieferkette absichern, zwei kleine Fehler im Code beheben – ohne Datenmodell oder Einspiel-Prüfung zu verändern.

## Betroffene Dateien (nur diese)
`package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `.github/dependabot.yml` (neu), `src/lib/export.ts` (nur `toCsv`), `src/lib/util.ts` (nur Sortierung in `groupByDate`), `src/lib/util.test.ts`, `src/protocols/zeiten.ts`, `src/protocols/zeiten.test.ts`, `docs/ARCHITEKTUR.md` (kurzer Abschnitt „Lieferkette“).

## Nicht ändern
`src/db.ts`, `src/sync/**` (insbesondere **keine** Änderung an `validate.ts` – bestehende echte Daten dürfen beim Einspielen nicht plötzlich verworfen werden), `src/views/**`, `src/components/**`, `src/styles.css`, `src/protocols/protocols.css`, `index.html`, `vite.config.ts`, alle e2e-Dateien.

## Anforderungen
1. **Abhängigkeiten:** `npm audit fix` **ohne** `--force` (behebt `cross-spawn` und `terser`). Danach `npm update @playwright/test @types/react @vitejs/plugin-react vite vitest`. **Kein** `npm audit fix --force` – das würde `vite-plugin-pwa` auf 1.1.0 zurücksetzen, die Vite 8 nicht unterstützt. Für `glob`/`minimatch` über `workbox-build` nichts erzwingen; in `docs/ARCHITEKTUR.md` als bewusst hingenommen begründen (nur Build-Zeit, keine fremden Eingaben). Hinweis: Die CI installiert Chromium passend zur Playwright-Version; lokal ist nur der vorinstallierte Browser da – wenn `@playwright/test` nach dem Update lokal keinen Browser findet, `PW_CHROMIUM_PATH` auf den vorinstallierten Chromium setzen (siehe `playwright.config.ts`), nichts installieren.
2. **Dependabot:** `.github/dependabot.yml` für `npm` und `github-actions`, wöchentlich, Minor- und Patch-Updates je Ökosystem gruppiert, höchstens 5 offene Pull Requests.
3. **Actions auf Commit-SHAs pinnen** (`uses: actions/checkout@<sha> # v4.x.y`). Die SHAs ausschließlich aus einer verlässlichen Quelle ermitteln, z. B. `git ls-remote https://github.com/actions/checkout 'refs/tags/v4*'`, und den Tag, auf den gepinnt wird, im Kommentar nennen. **Keine SHA raten oder aus dem Gedächtnis eintragen.** Ist keine Quelle erreichbar, diesen Punkt auslassen und im Abschlussbericht sagen.
4. **CSV-Injection:** In `toCsv` Textzellen, die mit `=`, `+`, `-`, `@`, Tab oder Wagenrücklauf beginnen, ein `'` voranstellen; Zahlen und Wahrheitswerte unverändert. Unit-Tests.
5. **Rundung beim Übernehmen der Stunden** (`zeiten.ts`): Nicht mehr je Zeile auf 2 Stellen runden, sondern so genau speichern, dass die Summe der Tabelle exakt der Summe der Minuten entspricht (z. B. auf 4 Stellen). Test: drei Einträge à 20 Minuten ergeben in der Tabellensumme 1,00 h.
6. **Sortierung robust:** In `zeiten.ts` und `groupByDate` fehlendes `createdAt` als 0 behandeln, damit die Reihenfolge nie von `NaN` abhängt. Test.

## Akzeptanzkriterien
1. `npm audit --omit=dev` meldet 0; `npm audit` meldet nur noch die begründet hingenommenen Build-Pakete.
2. `npm test`, `npm run build` und `E2E_PORT=4195 npm run e2e` grün.
3. `deploy.yml` ist gültiges YAML; Rechte bleiben wie sie sind (`contents: read` oben, `pages`/`id-token` nur im Deploy-Job).
4. Abschlussbericht mit Versionsliste vorher → nachher und dem `npm audit`-Ergebnis.

## Commit-Nachricht
`Sicherheits-Update: Abhängigkeiten, Dependabot, gepinnte Actions, CSV-Schutz, exakte Stunden`
