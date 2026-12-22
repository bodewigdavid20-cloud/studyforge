---
name: ingest-lecture
description: >-
  Pflegt Vorlesungsnotizen (.md) oder auf Wunsch PDFs/Altklausuren aus dem Obsidian-Ordner (Semester 1)
  bzw. materials/ in die Lernplattform ein. Nutze diesen Skill bei "pflege ... ein", "verarbeite Notizen zu ..."
  oder wenn ein neues Fach/Kapitel aus Obsidian übernommen werden soll.
---

# Vorlesung / Obsidian-Notizen einpflegen (`ingest-lecture`)

## Ablauf

1. **Material im Obsidian-Ordner sichten (MD-First & Read-Only!):**
   - Primärer Quellpfad: `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (Unterordner `ET1`, `Mathe 1`, `Informatik`; optional zusätzlich `./materials/`).
   - **MD-First-Regel:** Suche und lies standardmäßig **nur `.md`-Dateien** (nutze bei konvertierten Folien mit Base64-Bildern `node scripts/read-obsidian-md.mjs "<relativer-pfad>"`). Öffne `.pdf`-Dateien nur auf ausdrücklichen Wunsch oder wenn keine `.md`-Datei existiert.
   - **Read-Only:** Verändere niemals Dateien im Obsidian Vault!

2. **Modul & Themenbaum aktualisieren (`content/<moduleId>/module.json`):**
   - Falls das Modul noch nicht existiert, lege `content/<moduleId>/` inkl. `assets/` und `module.json` gemäß [SCHEMA.md](../../../SCHEMA.md) an.
   - Ergänze neue Themen in `topics[]` mit sinnvoller `examWeight` (`"high"`, `"medium"`, `"low"`).

3. **Starter-Lernpaket generieren (sofern der Nutzer nichts anderes wünscht):**
   - **Handy-/Bahn-Quiz (`quizzes.json`):** Ergänze **1 neues Quiz (6–10 Fragen)** für Einheiten, Formeln, Konzepte & Kopfrechnen (ausschließlich `"mc"` und `"tf"`).
   - **Klausurnahe Übungen (`exercises.json`):** Ergänze **2–3 mehrteilige Übungsaufgaben (`subtasks` a, b, c)** zum schriftlichen Rechnen, Herleiten, Beweisen oder Programmieren.
   - **Erklärseiten (`guides.json`) – NUR nach Freigabe:** Erstelle **keine** Erklärseiten automatisch ungefragt mit! Schlage dem Nutzer am Ende höchstens 1–2 konkrete schwierige Themen für eine mögliche Erklärseite vor und erstelle sie erst, wenn der Nutzer zustimmt.

4. **Validieren:**
   - Führe `node scripts/validate-content.mjs` aus und behebe eventuelle Schema-Fehler sofort.
