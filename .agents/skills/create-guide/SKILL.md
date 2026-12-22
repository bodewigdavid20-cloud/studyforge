---
name: create-guide
description: >-
  Erstellt oder erweitert eine anschauliche Erklärseite / Zusammenfassung mit Grafiken und interaktiven
  Darstellungen (Slider, Kennlinien, Simulationen) in content/<moduleId>/guides.json – besonders für
  schwierige Themen oder Schwachstellen aus data/progress.json / data/discuss.json. Nutze diesen Skill bei
  "erkläre ... visuell", "Erklärseite zu ...", "Zusammenfassung zu ..." oder "interaktive Grafik zu ...".
---

# Erklärseite & interaktive Darstellung erstellen (`create-guide`)

> **WICHTIG:**
> - **Nur mit Einverständnis des Nutzers:** Erstelle **niemals** eigenständig neue Erklärseiten ohne ausdrücklichen Auftrag oder explizite Freigabe (Approval) des Nutzers. Du darfst eine Erklärseite vorschlagen, aber erst nach Zustimmung anlegen!
> - Klassische Lernkarten für simple Formel-/Einheiten-Abfragen werden **nicht** mehr erstellt – simple Abfragen gehören als Bahn-Quiz in `quizzes.json` (`create-quiz`). Erklärseiten (`guides.json`) dienen zum **tiefen Verstehen schwieriger Themen** mit visuellen Grafiken und interaktiven Simulationen.

## Ablauf

1. **Modul, Thema & Schwachstellen prüfen (MD-First):**
   - Lies `content/<moduleId>/module.json` (gültige `topicId`-Werte) und `content/<moduleId>/guides.json` (für freie IDs `<kuerzel>-guide-<slug>`).
   - Lies die relevanten `.md`-Notizen in `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (bei großen konvertierten Folien über `node scripts/read-obsidian-md.mjs`).
   - Falls der Nutzer nach einer Erklärseite für seine Schwachstellen fragt, prüfe zusätzlich `data/progress.json` und `data/discuss.json`.
   - Halte dich strikt an Abschnitt 3 von [SCHEMA.md](../../../SCHEMA.md).

2. **Didaktischer Aufbau (klar, anschaulich, interaktiv):**
   - Gliedere die Erklärseite in 3–5 gut lesbare `sections[]`:
     - **Intuition / Grundidee** (alltagsnahes Bild statt trockener Wand aus Text).
     - **Interaktive Darstellung (`interactive`)**:
       - Nutze ein passendes Spezial-Widget (`ohms-law`, `voltage-divider`, `capacitor-dielectric`, `complex-plane`, `python-floor-div`) **oder** konfiguriere für jedes beliebige andere Thema direkt ein **`formula-explorer`**-Widget mit `sliders[]`, `outputs[]` und `plot` (z. B. Wirkungsgrad $\eta(R_L)$, Arrhenius-Lebensdauer $L(T)$, geometrische Reihe, gedämpfte Schwingung, Ableitung/Tangente)!
     - **Formeln, Sonderfälle & typische Klausurfallen** (nutze `callout` mit `kind: "formula" | "warning" | "tip"`, Tabellen und ggf. eine `.svg`-Skizze in `content/<moduleId>/assets/`).
     - **Kompaktes Schritt-für-Schritt-Kochrezept** für die Klausur.
   - Hinterlege eine konkrete `source`.

3. **Speichern & Validieren:**
   - Hänge die neue Erklärseite an `guides[]` in `content/<moduleId>/guides.json` an.
   - Führe `node scripts/validate-content.mjs` aus.
