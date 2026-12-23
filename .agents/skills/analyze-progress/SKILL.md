---
name: analyze-progress
description: >-
  Analysiert den themenspezifischen Lernstand aus data/progress.json (Bahn-Quizze, Übungen und Erklärseiten),
  bearbeitet markierte Fehlermeldungen aus data/flags.json und aktualisiert die KI-Analyse in data/analysis.json
  für das UI-Dashboard. Nutze diesen Skill bei "analysiere meinen Lernstand", "aktualisiere Dashboard" oder
  "korrigiere markierte Fragen".
---

# Lernstand analysieren & Fehlermeldungen abarbeiten (`analyze-progress`)

## Ablauf

1. **Daten einlesen:**
   - Lies `data/progress.json` (`questionStats`, `exerciseStats`, `guideStates`), `data/flags.json`, `data/discuss.json`, `data/review.json` und `data/ux-notes.json`.
   - Lies alle `content/*/module.json` (für `examWeight`) sowie die in `questionStats`, `exerciseStats` oder `flags` betroffenen Fragen, Übungen und Erklärseiten.

2. **Markierte Fehlermeldungen prüfen (`data/flags.json`):**
   - Falls Einträge mit `"resolved": false` existieren: Prüfe jede gemeldete Frage (`quizzes.json`), Übung (`exercises.json`) oder Erklärseite (`guides.json`) fachlich und mathematisch genau.
   - Korrigiere Fehler direkt in den JSON-Dateien, setze die Einträge in `data/flags.json` auf `"resolved": true` und ergänze `"resolutionNote"`.

3. **Themenspezifische KI-Analyse erstellen (`data/analysis.json`):**
   - Bewerte pro Modul und Thema die Kombination aus **Beherrschung** (Bahn-Quiz-Trefferquote + schriftliche Übungen + durchgearbeitete Erklärseiten) und **Klausur-Gewichtung** (`examWeight`).
   - Identifiziere konkrete inhaltliche Fehlermuster und schlage bei schwierigen Themen in `suggestedPrompt` gezielt eine **Erklärseite mit interaktiver Grafik**, ein **Bahn-Quiz** oder eine **klausurnahe Übung** vor.

4. **Validieren, Kurzbericht & Hinweis auf UX-Notizen (`data/ux-notes.json`):**
   - Führe `node scripts/validate-content.mjs` aus.
   - Fasse dem Nutzer im Chat kurz die wichtigsten 2–3 Erkenntnisse und ggf. behobenen Fehler zusammen.
   - **WICHTIG (UX-Änderungen nicht ungefragt umsetzen!):** Falls in `data/ux-notes.json` offene Einträge (`"resolved": false`) stehen, setze sie während der Lernstand-Analyse **nicht** automatisch um, sondern **weise am Ende der Antwort klar auf sie hin** (kurz auflisten) und frage, ob sie als Nächstes umgesetzt werden sollen.
