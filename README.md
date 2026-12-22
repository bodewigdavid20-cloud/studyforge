# StudyForge – Persönliche KI-Lernplattform (MVP / Phase 1)

Schlanke, lokale Lernplattform für **Mathematik, Elektrotechnik und Informatik** – komplett ohne API-Key und ohne laufende Kosten über deinen Projektordner + Chat-Skills.

---

## 1. Schnellstart

- **Per Doppelklick (Windows):** Starte [start.bat](./start.bat) → öffnet automatisch `http://localhost:5173`.
- **Über das Terminal:**
  ```powershell
  npm.cmd run dev
  ```
- **Daten validieren:**
  ```powershell
  node scripts/validate-content.mjs
  ```
- **Handy-Sync (Android Offline-PWA + lokales WLAN):** Siehe [HANDY-SYNC.md](./HANDY-SYNC.md) (und den Button *„Handy-Sync“* oben rechts in der App).

---

## 2. So arbeitest du im Alltag (Einzeiler im Chat)

Dank [AGENTS.md](./AGENTS.md) und den Skills in `.agents/skills/` kennt jeder neue Chat automatisch alle Ordner und JSON-Formate:

1. **Obsidian-Notizen einpflegen (automatisch MD-First & Read-Only):**
   Deine Notizen werden direkt aus `C:\Users\Bodew\David Bodewig\Brian\Elektotechnik\Studium\Beachlor\Semester 1` (`ET1`, `Mathe 1`, `Informatik`) gelesen – PDFs im selben Ordner bleiben unberührt, solange du sie nicht explizit anforderst:
   > *„Pflege meine Obsidian-Notizen aus ET1 (Basics & Gleichstromkreise) ein“*
2. **Neues Quiz aus Obsidian-Kapitel anfordern:**
   > *„Erstelle ein neues Quiz (8 Fragen inkl. Rechenaufgaben) aus meinen Mathe-1-Notizen zu Komplexe Zahlen“*
3. **Gezielt auch eine PDF einbeziehen (optional):**
   > *„Erstelle ein Übungs-Quiz für ET1 und nimm `Übung ET1 - WS26_27.pdf` dazu“*
4. **Lernstand analysieren & markierte Fehler korrigieren:**
   > *„Analysiere meinen aktuellen Lernstand und korrigiere markierte Fragen“*

Sobald der Chat fertig ist, aktualisiert sich die geöffnete Web-App automatisch beim Wechsel zurück ins Browserfenster.

---

## 3. Ordnerübersicht

- `materials/<modul>/` – Deine PDFs (Vorlesungen, Übungen, Altklausuren)
- `content/<modul>/` – Generierte Themen (`module.json`), Karten (`flashcards.json`), Quizze (`quizzes.json`) & Skizzen (`assets/`)
- `data/` – Dein Lernstand (`progress.json`), Fehlermeldungen (`flags.json`) & KI-Analysen (`analysis.json`)
- `SCHEMA.md` – Exakte JSON-Spezifikation
- `app/` – React + TypeScript + Vite + Tailwind + KaTeX Frontend
