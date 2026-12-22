# Daten- & JSON-Schema der Lernplattform (`SCHEMA.md`)

Diese Datei ist die verbindliche Referenz für alle Inhalte in `content/` und Lernstände in `data/`.
Nach jeder Änderung an JSON-Dateien muss `node scripts/validate-content.mjs` fehlerfrei durchlaufen.

---

## Grundprinzip der UX-Trennung: **Quiz** vs. **Übung**

Die Plattform unterscheidet strikt zwischen zwei Aufgabenformaten:

1. **Quiz (`content/<moduleId>/quizzes.json`) – „Handy & Bahn / Im Kopf lösbar“:**
   - Gedacht für unterwegs auf dem Smartphone **ohne Stift, Papier oder Taschenrechner**.
   - **Keine Text- oder Zahleneingabe nötig:** Ausschließlich Tipp-Fragen (`"mc"` und `"tf"`).
   - **100 % im Kopf lösbar:** Konzeptfragen, Formelerkennung, Vorzeichen-/Einheitenchecks, kurze Code-Ausgaben oder einfache Kopfrechen-Checks (z. B. $6\,\mu\text{F}$ in Reihe zu $3\,\mu\text{F}$, $\mathrm{i}^{41}$, `-7 // 2`). Keine mehrschrittigen Gleichungssysteme oder krummen Dezimalbrüche!

2. **Übung (`content/<moduleId>/exercises.json`) – „Schreibtisch / Übungsblatt- & Klausurnah“:**
   - Gedacht für die aktive Bearbeitung mit **Stift, Papier, Taschenrechner oder Code-Editor**.
   - Orientiert sich direkt an den Hochschul-Übungsblättern (z. B. `Übung ET1 - WS26_27.md`), Vorlesungsbeweisen und Altklausuraufgaben.
   - Besteht aus mehrteiligen Aufgaben (`subtasks`: **a), b), c) ...**) vom Typ `"numeric"` (Rechenergebnis mit Toleranz & Einheit prüfen) und `"open"` (allgemeine Herleitung, Gleichungssystem, Beweis, Skizze oder Python-Code mit Schritt-für-Schritt-Musterlösung und Selbsteinschätzung).

---

## 1. Formatierungsregeln für Texte, Formeln, Code & Bilder

Alle Textfelder (`front`, `back`, `hint`, `question`, `options[]`, `explanation`, `scenario`, `task`, `solution`, `summary`) unterstützen **Markdown + LaTeX (KaTeX)**:
- **Inline-Mathe:** `$U_2 = R_2 \cdot I$` (in JSON Backslashes doppelt escapen: `"$U_2 = R_2 \\cdot I$"`)
- **Block-Mathe:** `$$\int_0^\pi \sin(x)\,dx = 2$$`
- **Code-Blöcke:** Dreifache Backticks mit Sprachkürzel, z. B. ```` ```python ````
- **Bilder & Schaltpläne:** Relative Pfade ab dem jeweiligen Modul-Ordner `content/<moduleId>/`, z. B. `"assets/ersatzquelle-leistungsanpassung.svg"`.
- **Quellenangabe (`source`):** Pflichtfeld bei jeder Karte, jeder Quizfrage und jeder Übung (z. B. `"Obsidian: ET1/MD/Übung ET1 - WS26_27.md (Aufgabe 9)"`).

---

## 2. Modul-Definition: `content/<moduleId>/module.json`

`<moduleId>` ist `kebab-case` (z. B. `elektrotechnik-1`, `mathe-1`, `informatik-1`).

```json
{
  "id": "elektrotechnik-1",
  "title": "Grundlagen der Elektrotechnik 1",
  "shortTitle": "ET 1",
  "color": "amber",
  "icon": "zap",
  "description": "Physikalische Größen, Gleichstromkreise, Netzwerkberechnung (MSV/KPV), elektrostatisches Feld.",
  "topics": [
    {
      "id": "gleichstromnetzwerke-verfahren",
      "title": "Gleichstromnetzwerke, Ersatzquellen & MSV/KPV",
      "chapter": "Kapitel 2 (Teil 2)",
      "examWeight": "high",
      "examFrequencyNote": "Hauptschwerpunkt in ET 1 (Übung Aufg. 8–23)",
      "summary": "Kirchhoffsche Regeln, Spannungs-/Stromteiler, Ersatzquellen, Leistungsanpassung, MSV & KPV."
    }
  ]
}
```

- `color`: `"indigo" | "amber" | "emerald" | "rose" | "cyan" | "violet"`
- `icon`: `"calculator" | "zap" | "cpu" | "book" | "layers" | "code"`
- `topics[].examWeight`: `"high" | "medium" | "low"`

---

## 3. Lernkarten: `content/<moduleId>/flashcards.json`

```json
{
  "moduleId": "elektrotechnik-1",
  "updatedAt": "2026-12-21",
  "cards": [
    {
      "id": "et1-fc-001",
      "topicId": "gleichstromnetzwerke-verfahren",
      "front": "Wie lautet die Bedingung für **Leistungsanpassung** und wie groß ist dabei der Wirkungsgrad $\\eta$?",
      "back": "Bedingung: $R_L = R_i$, maximale Lastleistung $P_{\\max} = \\dfrac{U_0^2}{4 R_i}$, Wirkungsgrad $\\eta = 50\\,\\%$.",
      "hint": "Spannung teilt sich je zur Hälfte auf $R_i$ und $R_L$ auf.",
      "image": "assets/ersatzquelle-leistungsanpassung.svg",
      "backImage": null,
      "difficulty": "medium",
      "source": "Obsidian: ET1/MD/Kapitel 2.md (Leistungsanpassung)"
    }
  ]
}
```

---

## 4. Quizze (Handy / Bahn / Kopfrechnen): `content/<moduleId>/quizzes.json`

Erlaubte Fragetypen in Quizzen (reine Tipp-Bedienung, **ohne Schreiben im Kopf lösbar**):
1. **`"mc"`** (Multiple Choice: `options` Array mit 3–5 Strings + `correctIndex` 0-basiert)
2. **`"tf"`** (Wahr/Falsch: `correctBoolean`: `true` oder `false`)

```json
{
  "moduleId": "elektrotechnik-1",
  "updatedAt": "2026-12-21",
  "quizzes": [
    {
      "id": "et1-quiz-dc-bahn",
      "title": "Bahn-Quiz: Größen, Strom & Netzwerke",
      "description": "Schnelle Verständnis- und Kopfrechenfragen für unterwegs – ohne Stift & Papier.",
      "topicIds": ["strom-widerstand-leistung", "gleichstromnetzwerke-verfahren"],
      "estimatedMinutes": 5,
      "questions": [
        {
          "id": "et1-q-007",
          "topicId": "gleichstromnetzwerke-verfahren",
          "type": "mc",
          "difficulty": "medium",
          "question": "Eine Quelle mit $U_0 = 12\\text{ V}$ und $R_i = 6\\,\\Omega$ arbeitet bei **Leistungsanpassung** ($R_L = 6\\,\\Omega$). Welche maximale Leistung $P_{\\max}$ nimmt die Last auf?",
          "image": "assets/ersatzquelle-leistungsanpassung.svg",
          "options": [
            "$6\\text{ W}$",
            "$12\\text{ W}$",
            "$24\\text{ W}$",
            "$3\\text{ W}$"
          ],
          "correctIndex": 0,
          "explanation": "Im Kopf: Gesamtstrom $I = \\frac{12\\text{ V}}{6\\,\\Omega + 6\\,\\Omega} = 1\\text{ A}$ und halbe Spannung $U_L = 6\\text{ V} \\Rightarrow P_{\\max} = 6\\text{ V} \\cdot 1\\text{ A} = 6\\text{ W}$.",
          "source": "Obsidian: ET1/MD/Kapitel 2.md (Leistungsanpassung)"
        }
      ]
    }
  ]
}
```

---

## 5. Übungen (Übungsblatt- & Klausurnah): `content/<moduleId>/exercises.json`

Mehrstufige Aufgaben mit Teilaufgaben (`subtasks[]`) zum schriftlichen Rechnen, Herleiten, Beweisen oder Programmieren:
- **`subtasks[].type: "numeric"`**: Zahlenwert-Prüfung mit `correctAnswer` (Zahl), `tolerance` ($\ge 0$), optional `unit` (z. B. `"kΩ"`, `"V"`, `"%"`), optional `hint` und vollständiger `solution`.
- **`subtasks[].type: "open"`**: Offene Herleitung / Formel / Gleichungssystem / Beweis / Python-Code mit optionalem `hint`, ausführlicher Schritt-für-Schritt-`solution` und Selbsteinschätzung in der UI (`"correct" | "partial" | "wrong"`).

```json
{
  "moduleId": "elektrotechnik-1",
  "updatedAt": "2026-12-21",
  "exercises": [
    {
      "id": "et1-ex-001",
      "topicId": "gleichstromnetzwerke-verfahren",
      "title": "Belastetes Potentiometer & Mindest-Lastwiderstand",
      "difficulty": "medium",
      "estimatedMinutes": 12,
      "examRelevance": "Originalaufgabe vom ET1-Übungsblatt (Spannungsteiler unter Last)",
      "scenario": "Gegeben ist ein Potentiometer mit Gesamtwiderstand $R = R_1 + R_2$ an der Spannung $U$. Zwischen Schleifer (Stellung $k = x/L \\in [0, 1]$, d. h. $R_2 = kR$) und Bezugspotenzial liegt der Lastwiderstand $R_B$ parallel zu $R_2$.",
      "image": null,
      "source": "Obsidian: ET1/MD/Übung ET1 - WS26_27.md (Aufgabe 9)",
      "subtasks": [
        {
          "id": "et1-ex-001-a",
          "label": "a)",
          "type": "open",
          "task": "Leite die Formel für die Ausgangsspannung $U_2$ in Abhängigkeit von $k$, $R_B$, $R$ und $U$ her.",
          "hint": "Setze $R_1 = (1-k)R$ sowie $R_2 = kR$ und bilde zuerst den Ersatzwiderstand $R_{2B} = R_2 \\parallel R_B$.",
          "solution": "Mit $R_{2B} = \\frac{kR \\cdot R_B}{kR + R_B}$ folgt über die Spannungsteilerregel:\n$$U_2 = U \\cdot \\frac{R_{2B}}{R_1 + R_{2B}} = U \\cdot \\frac{k R_B}{R_B + k(1-k)R}$$"
        },
        {
          "id": "et1-ex-001-b",
          "label": "b)",
          "type": "numeric",
          "task": "Berechne für $U = 30\\text{ V}$ die erforderliche Schleiferstellung $k$, um im Leerlauf ($R_B \\to \\infty$) $U_2 = 12\\text{ V}$ einzustellen.",
          "correctAnswer": 0.4,
          "tolerance": 0.01,
          "unit": "",
          "hint": "Für $R_B \\to \\infty$ gilt $U_2 = k \\cdot U$.",
          "solution": "Im Leerlauf teilt sich die Spannung direkt im Verhältnis $k$ auf: $k = \\frac{U_2}{U} = \\frac{12\\text{ V}}{30\\text{ V}} = 0{,}4$."
        }
      ]
    }
  ]
}
```

---

## 6. Laufzeitdaten in `data/` (von App & Chat genutzt)

- **`data/progress.json`**: Von der Web-App geschrieben. Speichert:
  - `cardStates`: Spaced-Repetition-Status der Lernkarten
  - `questionStats`: Trefferstatistik der Bahn-Quizfragen
  - `exerciseStats`: Bearbeitungsstatus der Teilaufgaben aus `exercises.json` (`status: "correct" | "partial" | "wrong"`, `attempts`, `lastAnsweredAt`)
  - `quizHistory` & `dailyActivity`
- **`data/flags.json`**: Markierte Lernkarten, Quizfragen oder Übungsaufgaben (`itemType: "flashcard" | "question" | "exercise"`) als **Fehlermeldung**.
- **`data/discuss.json`**: Items, die der Nutzer per „Besprechen“-Button als **Besprechungsbedarf** vormerkt (kein Fehler, sondern Erklärwunsch). Wird vom Chat (Skill `discuss-questions`) abgearbeitet:
  ```json
  {
    "items": [
      {
        "id": "discuss-1797880000000",
        "itemType": "question",
        "itemId": "et1-q-010",
        "itemPreview": "Ein Plattenkondensator wird aufgeladen, von der Quelle getrennt ...",
        "moduleId": "elektrotechnik-1",
        "topicId": "elektrisches-feld-kondensator",
        "createdAt": "2026-12-21T18:30:00Z",
        "resolved": false,
        "resolutionNote": "optional, nach der Besprechung"
      }
    ]
  }
  ```
- **`data/analysis.json`**: Vom Chat (Skill `analyze-progress`) geschrieben und im Dashboard dargestellt.
