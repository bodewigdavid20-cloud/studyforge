# Projekt-Regeln: Persönliche KI-Lernplattform

Dieses Repository enthält eine lokale, dateibasierte Lernplattform (**Elektrotechnik, Mathematik, Informatik**). Neue Lerninhalte und Lernstand-Analysen werden über den Chat erzeugt und als JSON-Dateien hier im Projekt gespeichert.

## Primäre Materialquelle (Obsidian Vault – STRIKT READ-ONLY & MD-FIRST!)
Die Vorlesungsnotizen, Übungen und Unterlagen liegen im Obsidian-Ordner des Nutzers:
- **Pfad:** `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1`
  - Unterordner u. a.: `ET1` (inkl. `ET1\MD`), `Mathe 1` (Kapitelordner `01 ...` bis `11 ...`), `Informatik` (inkl. `Informatik\Informatik`).
- **Lokaler Zusatz-Ordner (optional):** `materials/<moduleId>/` hier im Projekt (nur falls dort zusätzlich Dateien abgelegt wurden).

### Verbindliche Regeln für den Vault-Zugriff:
1. **Strikt Read-Only & Scope-Grenze:**
   - Suche und lies **nur** innerhalb von `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (niemals in anderen Vault-Ordnern wie `Privat`).
   - **Verändere, verschiebe oder lösche niemals Dateien im Obsidian Vault!**
   - Wenn eine Obsidian-Notiz ein Bild/Schaltbild einbettet (`![[bild.png]]`), **kopiere** die Bilddatei bei Bedarf nach `content/<moduleId>/assets/` und verlinke die Kopie.
2. **MD-First (Kontext & Tokens sparen):**
   - Lies standardmäßig **ausschließlich `.md`-Dateien** (Markdown-Notizen) im passenden Fach-/Themenordner!
   - **Base64-Schutz bei großen Folien-MDs:** Die konvertierten Dateien in `ET1\MD\` und `Informatik\Informatik\` enthalten eingebettete Base64-Bilder (mehrere MB groß). Lies diese Dateien **immer** über das bereitgestellte Read-Only-Hilfsskript, das Base64-Blobs automatisch entfernt und ~99 % Tokens spart:
     ```powershell
     node scripts/read-obsidian-md.mjs "ET1/MD/Kapitel 2.md"
     ```
   - **Ignoriere `.pdf`-Dateien**, die im selben Ordner liegen – öffne eine PDF **nur dann**, wenn der Nutzer es ausdrücklich wünscht oder zu einem gewünschten Thema überhaupt keine `.md`-Datei existiert.

## Verbindliche UX-Trennung der 3 Formate
Erstelle keine klassischen Lernkarten mehr für simple Einheiten-/Formel-Abfragen! Nutze strikt diese drei Formate:

1. **Erklärseiten & Zusammenfassungen (`content/<moduleId>/guides.json`) – „Verstehen & Visualisieren“:**
   - Für Themen, bei denen der Nutzer sich schwertut oder Zusammenhänge anschaulich nachvollziehen will.
   - **STRIKTE OPT-IN-REGEL (KEINE UNGEFRAGTEN ERKLÄRSEITEN):** Erstelle **niemals** eigenständig neue Erklärseiten ohne ausdrücklichen Auftrag oder explizite Zustimmung (Approval) des Nutzers! Du darfst bei Schwierigkeiten oder beim Einpflegen neuer Themen eine passende Erklärseite **vorschlagen**, darfst sie aber erst nach Freigabe durch den Nutzer anlegen.
   - Enthält strukturierte Abschnitte (`sections[]`), Merkboxen (`callout`), SVG-Grafiken (`image`) und **interaktive Darstellungen (`interactive`)** (entweder eingebaute Widgets wie `ohms-law`, `voltage-divider`, `capacitor-dielectric`, `complex-plane`, `python-floor-div` oder den per JSON konfigurierbaren `formula-explorer` mit Slidern und Live-Plot).
2. **Bahn-Quizze (`content/<moduleId>/quizzes.json`) – „Handy & Bahn / Im Kopf lösbar“:**
   - Auch für **simple Abfragen wie Einheiten, Formeln, Vorzeichen, Definitionen** und kurze Code-Snippets!
   - Muss unterwegs auf dem Handy **ohne Stift, Papier, Taschenrechner und ohne Tastatureingabe** machbar sein.
   - Nutze in `quizzes.json` **nur** `"mc"` und `"tf"` – kein `"numeric"`!
3. **Übungen (`content/<moduleId>/exercises.json`) – „Schreibtisch / Übungsblatt- & Klausurnah“:**
   - Schriftliche, mehrteilige Aufgaben (`subtasks[]`: **a), b), c) ...**) mit `"numeric"` (exakte Zahlenwert-Kontrolle mit Toleranz & Einheit) und `"open"` (Herleitung, Beweis, Gleichungssystem oder Python-Programmierung mit Musterlösung).

## Verzeichnisstruktur hier im Projekt (`Lern App/`)
- `config.json`: Pfad- und Quellen-Konfiguration.
- `content/<moduleId>/`: Generierte Lerninhalte der App:
  - `module.json` (Modul-Metadaten, Themenbaum & Klausur-Gewichtung)
  - `guides.json` (Erklärseiten, Zusammenfassungen & interaktive Darstellungen)
  - `quizzes.json` (Handy-/Bahn-Quizze inkl. Formel- & Einheiten-Checks: nur `mc` & `tf`)
  - `exercises.json` (Übungsblatt- & klausurnahe Aufgaben mit Teilaufgaben `subtasks[]`)
  - `assets/` (SVG-Schaltpläne, Diagramme oder aus dem Vault kopierte Bilder)
- `data/`: Laufzeitdaten der App (`progress.json`, `flags.json` = Fehlermeldungen, `discuss.json` = per „Besprechen“ vorgemerkte Fragen/Übungen/Erklärseiten → Skill `discuss-questions`, `review.json` = per „Wiederholen“ vorgemerkte Fragen/Übungen/Erklärseiten, `ux-notes.json` = vom Nutzer notierte UX-Änderungswünsche, `analysis.json`, `submissions/`).

## Verbindliche Regel für UX-Änderungswünsche (`data/ux-notes.json`)
- Wenn der Nutzer eine **Lernstand-Analyse** anfordert (`analyze-progress`), setze **zuerst ausschließlich die Lernstand-Analyse** (und ggf. `flags.json`) um – **setze Einträge aus `data/ux-notes.json` NICHT automatisch direkt mit um!**
- Prüfe am Ende der Lernstand-Analyse `data/ux-notes.json` auf offene Einträge (`resolved: false`) und **weise den Nutzer ausdrücklich darauf hin**, welche UX-Änderungswünsche noch notiert sind (mit Frage, ob sie als Nächstes umgesetzt werden sollen).
- `SCHEMA.md`: Verbindliche JSON-Spezifikation für alle Dateien in `content/` und `data/`.
- `app/`: Lokale React/Vite-Web-App.

## Verbindliche Qualitäts- und Arbeitsregeln
1. **Schema & Themen-Konsistenz:** Lies vor dem Erstellen oder Ändern von Inhalten die bestehende `content/<moduleId>/module.json` (und bei Bedarf `SCHEMA.md`), damit `topicId`-Referenzen exakt stimmen.
2. **Mathematische & fachliche Präzision:**
   - Nutze KaTeX-kompatibles LaTeX (`$...$` inline, `$$...$$` für abgesetzte Formeln). Beachte die Fachnotation (in ET 1 `$j$`, in Mathe 1 `$\mathrm{i}$`).
   - Rechne jede Zahlenaufgabe vor dem Speichern selbst Schritt für Schritt nach und hinterlege den vollständigen Rechenweg in `explanation` bzw. `solution`.
   - Jede Erklärseite, jede Quizfrage und jede Übung **muss** eine konkrete Quellenangabe im Feld `source` besitzen.
3. **Schaltbilder & Skizzen:** Erstelle bei Bedarf eine saubere `.svg`-Datei in `content/<moduleId>/assets/` (oder kopiere ein in der `.md`-Notiz referenziertes Bild dorthin) und verlinke es über `"image": "assets/<datei>.svg"`.
4. **Pflicht-Validierung:** Führe nach **jeder** Änderung in `content/` oder `data/` immer folgenden Check aus:
   ```powershell
   node scripts/validate-content.mjs
   ```
5. **Windows PowerShell Hinweis:** Nutze für npm-Befehle auf diesem System `npm.cmd` statt `npm`.
