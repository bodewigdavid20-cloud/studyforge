---
name: create-exercise
description: >-
  Erstellt übungsblatt- und klausurnahe Übungen (mehrteilige Aufgaben a, b, c zum schriftlichen Rechnen,
  Herleiten, Beweisen oder Programmieren) in content/<moduleId>/exercises.json anhand der Obsidian-Notizen,
  Übungsblätter oder Altklausuren. Nutze diesen Skill bei "neue Übung zu ...", "Klausuraufgaben zu ...",
  "Übungsaufgaben wie auf dem Blatt" oder wenn der Nutzer Übungs-/Klausuraufgaben einreicht.
---

# Übungsblatt- & klausurnahe Übungen erstellen (`create-exercise`)

> **WICHTIGE ABGRENZUNG:** Eine **Übung** (`exercises.json`) wird am Schreibtisch mit Stift, Papier, Taschenrechner oder Code-Editor gelöst und orientiert sich nah an echten Hochschul-Übungsblättern und Klausuren. Für schnelle Kopfrechen-/Tipp-Fragen auf dem Handy in der Bahn nutze stattdessen **`create-quiz`** (`quizzes.json`).

## Ablauf

1. **Modul, Themen & Quellen sichten (MD-First & Read-Only):**
   - Lies `content/<moduleId>/module.json` (gültige `topicId`-Werte) und `content/<moduleId>/exercises.json` (für freie IDs `<kuerzel>-ex-<nr>`).
   - Lies die passenden `.md`-Notizen bzw. Übungsblätter im Obsidian Vault (`C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1`, bei großen Folien-MDs über `node scripts/read-obsidian-md.mjs`) oder vom Nutzer übergebene Übungs-/Klausuraufgaben. Öffne `.pdf`-Dateien nur auf ausdrücklichen Wunsch oder wenn keine `.md` existiert.
   - Halte dich strikt an Abschnitt 5 von [SCHEMA.md](../../../SCHEMA.md).

2. **Aufgaben-Struktur wie in echten Übungen & Klausuren (standardmäßig 2–4 mehrteilige Aufgaben):**
   - Jede Übung besitzt ein klares `scenario` (Aufgabenstellung mit allen gegebenen Größen/Formeln/Schaltbildern oder Code-Kontext), `difficulty`, `estimatedMinutes`, `examRelevance` und `source`.
   - Gliedere jede Übung in aufeinander aufbauende Teilaufgaben `subtasks[]` (`label`: `"a)"`, `"b)"`, `"c)"` ...):
     - **`type: "numeric"`**: Für konkrete Rechenergebnisse. Rechne die Lösung **immer selbst Schritt für Schritt nach**, setze `correctAnswer`, eine faire Rundungs-`tolerance` (z. B. `0.05` oder `0.5`), `unit` (z. B. `"V"`, `"kΩ"`, `"mA"`, `"%"`), einen hilfreichen `hint` (Ansatz/Formel ohne Spoiler) und den kompletten Rechenweg in `solution`.
     - **`type: "open"`**: Für symbolische Herleitungen (z. B. Größengleichung $U_2(k, R, R_B)$), Gleichungssysteme (MSV/KPV-Matrix), mathematische Beweise (Vollständige Induktion, Fallunterscheidungen mit Probe) oder Python-Implementierungen / Testfälle. Hinterlege einen `hint` für den Einstieg und eine vollständige, klausurtaugliche Schritt-für-Schritt-Musterlösung in `solution`.
   - Erstelle bei Netzwerken, Geometrien oder UML-Strukturen nach Möglichkeit eine saubere `.svg`-Skizze in `content/<moduleId>/assets/` und verlinke sie im Feld `"image"`.

3. **Speichern & Validieren:**
   - Speichere die neuen Aufgaben in `content/<moduleId>/exercises.json`.
   - Führe `node scripts/validate-content.mjs` aus und stelle sicher, dass 0 Fehler gemeldet werden.
