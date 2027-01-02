# Daten- & JSON-Schema der Lernplattform (`SCHEMA.md`)

Diese Datei ist die verbindliche Referenz für alle Inhalte in `content/` und Lernstände in `data/`.
Nach jeder Änderung an JSON-Dateien muss `node scripts/validate-content.mjs` fehlerfrei durchlaufen.

---

## Grundprinzip der 3 Lernformate

Die Plattform unterscheidet klar zwischen drei Aufgaben- und Lernformaten:

1. **Erklärseiten & Zusammenfassungen (`content/<moduleId>/guides.json`) – „Verstehen & Visualisieren“:**
   - Ersetzen klassische Lernkarten! Gedacht für Themen, bei denen der Nutzer sich schwertut oder Zusammenhänge visuell durchdringen möchte.
   - Strukturierte Abschnitte (`sections[]`) mit kompakten Erklärungen, Merk-/Warnboxen (`callout`), Grafiken (`image`) und **interaktiven Darstellungen (`interactive`)** (z. B. Slider für $U = R \cdot I$, belasteter Spannungsteiler mit Kennlinie, Plattenkondensator mit Dielektrikum, Gaußsche Ebene, Python-Floor-Division oder generischer `formula-explorer`).

2. **Bahn-Quizze (`content/<moduleId>/quizzes.json`) – „Handy & Bahn / Im Kopf lösbar“:**
   - Gedacht für unterwegs auf dem Smartphone **ohne Stift, Papier oder Taschenrechner**.
   - **Auch für simple Abfragen wie Einheiten, Formeln, Definitionen und Vorzeichen!**
   - Ausschließlich Tipp-Fragen (`"mc"` und `"tf"`) – kein `"numeric"`!
   - 100 % im Kopf lösbar.

3. **Übungen (`content/<moduleId>/exercises.json`) – „Schreibtisch / Übungsblatt- & Klausurnah“:**
   - Schriftliche, mehrteilige Aufgaben (`subtasks[]`: **a), b), c) ...**) mit `"numeric"` (Zahlenwert-Kontrolle mit Toleranz & Einheit) und `"open"` (Herleitung, Beweis, Gleichungssystem, Python-Code mit Musterlösung & Selbsteinschätzung).

---

## 1. Formatierungsregeln für Texte, Formeln, Code, Tabellen & Bilder

Alle Textfelder (`content`, `question`, `options[]`, `explanation`, `scenario`, `task`, `solution`, `summary`) unterstützen **Markdown + LaTeX (KaTeX)**:
- **Inline-Mathe:** `$U_2 = R_2 \cdot I$` (in JSON Backslashes doppelt escapen: `"$U_2 = R_2 \\cdot I$"`)
- **Block-Mathe:** `$$\int_0^\pi \sin(x)\,dx = 2$$`
- **Code-Blöcke:** Dreifache Backticks mit Sprachkürzel, z. B. ```` ```python ````
- **Tabellen:** Standard Markdown-Tabellen (`| Spalte A | Spalte B |`).
- **Bilder & Schaltpläne:** Relative Pfade ab `content/<moduleId>/`, z. B. `"assets/ersatzquelle-leistungsanpassung.svg"`.
- **Quellenangabe (`source`):** Pflichtfeld bei jeder Erklärseite, Quizfrage und Übung.

---

## 2. Modul-Definition: `content/<moduleId>/module.json`

`<moduleId>` ist `kebab-case` (z. B. `elektrotechnik-1`, `mathe-1`, `informatik-1`).
- `color`: `"indigo" | "amber" | "emerald" | "rose" | "cyan" | "violet"`
- `icon`: `"calculator" | "zap" | "cpu" | "book" | "layers" | "code"`
- `topics[].examWeight`: `"high" | "medium" | "low"`

---

## 3. Erklärseiten & Interaktive Darstellungen: `content/<moduleId>/guides.json`

```json
{
  "moduleId": "elektrotechnik-1",
  "updatedAt": "2026-12-21",
  "guides": [
    {
      "id": "et1-guide-ohm",
      "topicId": "strom-widerstand-leistung",
      "title": "Ohmsches Gesetz, Kennlinie & elektrische Leistung",
      "subtitle": "Das Zusammenspiel von U, R, I und P visuell mit Slidern verstehen",
      "difficulty": "easy",
      "estimatedMinutes": 5,
      "summary": "Kompakte Zusammenfassung zu U = R · I, Leitwert G, Leistung P und Pfeilsystemen.",
      "source": "Obsidian: ET1/MD/Kapitel 2.md",
      "sections": [
        {
          "heading": "Interaktiv: U = R · I und die I(U)-Kennlinie",
          "content": "Erhöhe die Spannung $U$ oder verändere den Widerstand $R$ und beobachte die Steigung $G = 1/R$.",
          "callout": {
            "kind": "tip",
            "title": "Merkhilfe",
            "text": "Je kleiner $R$, desto steiler die $I(U)$-Kennlinie und desto größer der Strom!"
          },
          "image": null,
          "interactive": {
            "type": "ohms-law"
          }
        }
      ]
    }
  ]
}
```

### Unterstützte `interactive.type`-Widgets:
1. **`"ohms-law"`**: Interaktive Slider für $U$ und $R$ mit Live-Kennlinie $I(U)$, Arbeitspunkt, Leistungsfläche $P = U \cdot I$ und Mini-Schaltkreis.
2. **`"voltage-divider"`**: Interaktive Kennlinie $U_2(k)$ eines belasteten Spannungsteilers / Potentiometers mit Slidern für $U_0$, $R_{\text{ges}}$, $k$ und Lastwiderstand $R_B$ (inkl. Leerlauf-Vergleich, Belastungsfehler $\Delta U$ und Strömen $I_1, I_2, I_B$).
3. **`"capacitor-dielectric"`**: Plattenkondensator mit Umschalter „Quelle verbunden ($U = \text{konst.}$)“ vs. „Quelle getrennt ($Q = \text{konst.}$)“, Slidern für $\varepsilon_r$, $d$, $U_0$ und Live-Wirkung auf $C, Q, D, E, U, W$.
4. **`"current-boundary"`**: Interaktive Grenzfläche zweier Leiter ($\kappa_1 \neq \kappa_2$) im elektrischen Strömungsfeld mit Slidern für $\kappa_1, \kappa_2, \alpha_1$, Umschalter zwischen $\vec{J}$- und $\vec{E}$-Ansicht, einblendbaren Normal-/Tangentialkomponenten ($J_{1n}=J_{2n}$, $E_{1t}=E_{2t}$) und Live-Brechungsgesetz $\frac{\tan\alpha_1}{\tan\alpha_2} = \frac{\kappa_1}{\kappa_2}$.
5. **`"complex-plane"`**: Gaußsche Zahlenebene mit Slidern für $a = \operatorname{Re}(z)$ und $b = \operatorname{Im}(z)$, Live-Polarform $r e^{\mathrm{i}\varphi}$, Quadranten-Regel für $\varphi \in (-\pi, \pi]$ und konjugierter Zahl $\overline{z}$.
6. **`"python-floor-div"`**: Zahlenstrahl-Visualizer für Python `/` vs. `//` (Richtung $-\infty$) vs. `int()` vs. `%` mit Slidern für Dividend $a$ und Divisor $b$.
7. **`"formula-explorer"`**: Generisches, rein per JSON konfigurierbares Slider- & Funktionsplot-Widget für beliebige neue Themen! Format:
   ```json
   {
     "type": "formula-explorer",
     "title": "Titel des Widgets",
     "description": "Kurze Anleitung zum Ausprobieren.",
     "sliders": [
       { "id": "q", "label": "Faktor q", "min": -0.9, "max": 0.9, "step": 0.05, "default": 0.5, "unit": "" }
     ],
     "outputs": [
       { "label": "Grenzwert 1/(1-q)", "expr": "1 / (1 - q)", "unit": "", "decimals": 2 }
     ],
     "plot": {
       "xVar": "n",
       "xMin": 0,
       "xMax": 12,
       "xLabel": "Index n",
       "yLabel": "Partialsumme s_n",
       "expr": "(1 - q^(n + 1)) / (1 - q)",
       "refExpr": "1 / (1 - q)",
       "refLabel": "Grenzwert",
       "highlightX": "n"
     }
   }
   ```
   *(Erlaubte Operatoren/Funktionen in `expr`: `+`, `-`, `*`, `/`, `^`, Klammern, `sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `sqrt`, `abs`, `pi`, `e`.)*

---

## 4. Bahn-Quizze (Handy / Im Kopf / Formeln & Einheiten): `content/<moduleId>/quizzes.json`

Erlaubte Fragetypen in Quizzen (reine Tipp-Bedienung, **ohne Schreiben im Kopf lösbar**):
1. **`"mc"`** (Multiple Choice: `options` Array mit 3–5 Strings + `correctIndex` 0-basiert)
2. **`"tf"`** (Wahr/Falsch: `correctBoolean`: `true` oder `false`)

Simple Formel-, Einheiten- und Begriffsabfragen gehören genau hierher!

---

## 5. Übungen (Übungsblatt- & Klausurnah): `content/<moduleId>/exercises.json`

Mehrstufige Aufgaben mit Teilaufgaben (`subtasks[]`: `"numeric"` oder `"open"`).

---

## 6. Laufzeitdaten in `data/` (von App & Chat genutzt)

- **`data/progress.json`**: Speichert `questionStats`, `exerciseStats`, `guideStates` (gelesen/verstanden pro Erklärseite), `quizHistory` & `dailyActivity` (sowie optional `cardStates` aus älteren Ständen).
- **`data/flags.json`**: Fehlermeldungen (`itemType: "question" | "exercise" | "guide" | "flashcard"`).
- **`data/discuss.json`**: Per „Besprechen“-Button vorgemerkte Fragen, Übungen oder Erklärseiten (`itemType: "question" | "exercise" | "guide" | "flashcard"`) → abgearbeitet durch Skill `discuss-questions`.
- **`data/review.json`**: Per „Wiederholen“-Button vorgemerkte Fragen, Übungen oder Erklärseiten (`items[]`, gleiche Struktur wie `discuss.json`) für gezielte Wiederholungssitzungen in der App.
- **`data/ux-notes.json`**: Vom Nutzer im UI-Textfeld notierte UX-Änderungswünsche (`notes: [{ id, text, createdAt, resolved }]`). Werden bei einer Lernstand-Analyse **nicht** sofort umgesetzt, sondern danach als Hinweis aufgelistet.
- **`data/analysis.json`**: Vom Chat (Skill `analyze-progress`) geschrieben und im Dashboard dargestellt.
