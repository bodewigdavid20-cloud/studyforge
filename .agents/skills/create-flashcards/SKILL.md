---
name: create-flashcards
description: >-
  Erstellt oder erweitert Lernkarten (Flashcards) für ein Fach oder Thema anhand der Obsidian-Notizen (.md).
  Nutze diesen Skill, wenn der Nutzer nach neuen Lernkarten, Karteikarten oder Wiederholungskarten fragt
  (z. B. "15 Lernkarten zu Gleichstromkreisen", "neue Karten zu Aussagenlogik").
---

# Lernkarten erstellen (`create-flashcards`)

## Ablauf

1. **Kontext & Obsidian-Notizen prüfen (MD-First):**
   - Lies `content/<moduleId>/module.json` für gültige `topicId`-Werte und `content/<moduleId>/flashcards.json` für freie IDs (`<kuerzel>-fc-<nr>`).
   - Suche passende `.md`-Notizen in `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (`ET1`, `Mathe 1`, `Informatik`). Ignoriere `.pdf`-Dateien, sofern der Nutzer sie nicht explizit anfordert oder keine `.md` zum Thema existiert.
   - Beachte [SCHEMA.md](../../../SCHEMA.md).
2. **Qualitätskriterien für gute Karten:**
   - **Atomar:** Pro Karte genau *ein* klares Konzept, eine Formel oder eine Unterscheidung abfragen.
   - **Formeln & Code:** Sauberes KaTeX (`$...$` / `$$...$$`) bzw. Markdown-Codeblöcke verwenden (in ET imaginäre Einheit `$j$`).
   - **Schaltbilder / Diagramme:** Bei Bedarf ein SVG in `content/<moduleId>/assets/` erstellen (oder ein aus der `.md` verlinktes Bild dorthin kopieren) und in `image` / `backImage` referenzieren.
   - **Quelle:** Konkretes `source`-Feld setzen (z. B. `"Obsidian: Gleichstromkreise.md"`).
3. **Speichern & Validieren:**
   - Aktualisiere `updatedAt` und füge die neuen Karten an `cards[]` in `content/<moduleId>/flashcards.json` an.
   - Führe `node scripts/validate-content.mjs` aus.
