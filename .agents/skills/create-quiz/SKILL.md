---
name: create-quiz
description: >-
  Erstellt ein neues Handy-/Bahn-Quiz (ausschließlich Multiple-Choice und Wahr/Falsch, 100 % im Kopf ohne
  Stift, Papier oder Taschenrechner lösbar) – inkl. schneller Formel-, Einheiten- und Begriffsabfragen –
  anhand der Obsidian-Notizen (.md). Nutze diesen Skill bei "neues Quiz zu ...", "Formel-/Einheiten-Quiz",
  "Bahn-Quiz zu ..." oder "Schwachstellen-Quiz".
---

# Handy- & Bahn-Quiz erstellen (`create-quiz`)

> **WICHTIGE ABGRENZUNG:**
> - **Quiz (`quizzes.json`)**: Für unterwegs auf dem Handy **ohne Schreiben, 100 % im Kopf lösbar** – perfekt auch für **simple Abfragen wie Einheiten, Formeln, Vorzeichen, Definitionen und kurze Code-Ausgaben**!
> - **Übung (`exercises.json` / `create-exercise`)**: Schriftliche Rechen-, Herleitungs-, Beweis- oder Programmieraufgaben für den Schreibtisch.
> - **Erklärseite (`guides.json` / `create-guide`)**: Tiefere visuelle Zusammenfassungen & interaktive Darstellungen für schwierige Themen.

## Ablauf

1. **Modul, Themen & Obsidian-Notizen prüfen (MD-First):**
   - Lies `content/<moduleId>/module.json` (gültige `topicId`-Werte) und `content/<moduleId>/quizzes.json` (für freie Quiz- und Fragen-IDs).
   - Lies die relevanten `.md`-Notizen in `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (bei großen konvertierten Folien über `node scripts/read-obsidian-md.mjs`). Öffne `.pdf`-Dateien nur auf expliziten Wunsch.
   - Lies zusätzlich `data/review.json` (offene Einträge mit `"resolved": false`)! Falls der Nutzer ein *Schwachstellen-Quiz* wünscht, lies außerdem `data/progress.json` und `data/discuss.json`.
   - Halte dich strikt an [SCHEMA.md](../../../SCHEMA.md).

2. **Fragen-Design für die Bahn (standardmäßig 6–10 Fragen):**
   - **Nur Tipp-Bedienung (`"mc"` und `"tf"`) – NIEMALS `"numeric"` in `quizzes.json`!**
   - **Kopfrechen-Check („Bahn-Test“):** Jede Frage muss stehend in der Bahn in 15–45 Sekunden **ohne Zettel und ohne Taschenrechner** im Kopf lösbar sein:
     - **Ideal:** Einheiten- und Vorsatz-Abfragen, Formel-Erkennung, Vorzeichen-/Grenzfall-Checks, Konzeptverständnis, kurze Python-Snippets (5–8 Zeilen) sowie glatte 1-Schritt-Kopfrechnungen.
     - **Verboten im Quiz:** Mehrschrittige Gleichungssysteme, Fallunterscheidungen oder krumme Dezimalrechnungen (gehören in `exercises.json`!).
   - Variiere `correctIndex` bei `"mc"`-Fragen (nicht immer `0`!) und formuliere plausible Distraktoren aus typischen Denkfehlern.
   - **Transfer-Wiederholung aus `data/review.json` (Pflicht!):**
     - Zur Wiederholung markierte Fragen dürfen nicht nur 1:1 kopiert werden. Greife die **dahinterliegende Problematik / das Prinzip** gezielt in künftigen Quizzen desselben Moduls **in neuem Gewand** wieder auf (z. B. anderes Beispiel, umgekehrte Fragestellung, vertauschte Seiten/Werte oder anderer Kontext), damit echtes Verständnis statt Auswendiglernen entsteht.
   - **Gedankenfehler-Erklärung (Pflicht bei neuen Quizzen):**
     - Hinterlege bei `"mc"`-Fragen `optionExplanations` (Array gleicher Länge wie `options`), das für jede falsche Antwortoption kurz und präzise erklärt, **welcher konkrete Gedankenfehler** hinter dieser Auswahl steckt (beim richtigen Index einfach `""`).
     - Hinterlege bei `"tf"`-Fragen `wrongExplanation`, das den typischen Denkfehler bei falscher Wahl erklärt.
   - Hinterlege bei jeder Frage eine prägnante `explanation` und `source`.

3. **Speichern & Validieren:**
   - Hänge das neue Quiz an `quizzes[]` in `content/<moduleId>/quizzes.json` an.
   - Führe `node scripts/validate-content.mjs` aus.
