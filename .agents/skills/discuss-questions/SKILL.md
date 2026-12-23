---
name: discuss-questions
description: >-
  Bespricht Quizfragen, Übungen oder Erklärseiten, die der Nutzer in der App mit "Besprechen" markiert hat
  (data/discuss.json). Nutze diesen Skill bei "besprich meine vorgemerkten Fragen", "erkläre die markierten
  Fragen" oder "Besprechungsbedarf".
---

# Vorgemerkte Fragen besprechen (`discuss-questions`)

Die App speichert Items mit Besprechungsbedarf in `data/discuss.json` (Schema: Abschnitt 6 in [SCHEMA.md](../../../SCHEMA.md)). Das ist **keine Fehlermeldung** (dafür gibt es `flags.json`), sondern ein Wunsch nach tieferer Erklärung.

## Ablauf

1. Lies `data/discuss.json` und nimm alle Einträge mit `"resolved": false`.
2. Lade pro Eintrag die zugehörige Quizfrage (`quizzes.json`), Übung (`exercises.json`) oder Erklärseite (`guides.json`) anhand `moduleId` / `itemId`. Schaue bei Bedarf in `data/progress.json` (`questionStats`, `exerciseStats`), welche Antwort der Nutzer zuletzt gegeben hat.
3. Besprich die Einträge **im Chat**: gehe gezielt auf eine eventuell vom Nutzer notierte Rückfrage im Feld `note` sowie auf die konkrete Verwechslung ein, erkläre Schritt für Schritt mit Beispiel/Merkschema. Wenn nötig, lies die Quelle im Obsidian Vault (MD-First, Read-Only).
4. Falls der Nutzer sich mit dem Thema besonders schwertut, **schlage** optional eine **Erklärseite mit interaktiver Grafik** (`guides.json`) dazu vor – erstelle sie aber **niemals** ohne ausdrückliches Einverständnis des Nutzers!
5. Setze besprochene Einträge in `data/discuss.json` auf `"resolved": true` und ergänze `"resolutionNote"` (1 Satz).
