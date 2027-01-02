#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const DATA_DIR = path.join(ROOT, 'data');

const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

function readJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    fail(`Ungültiges JSON in ${path.relative(ROOT, filePath)}: ${err.message}`);
    return null;
  }
}

const VALID_WEIGHTS = new Set(['high', 'medium', 'low']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_WIDGET_TYPES = new Set([
  'ohms-law',
  'voltage-divider',
  'capacitor-dielectric',
  'current-boundary',
  'complex-plane',
  'python-floor-div',
  'formula-explorer',
]);
const VALID_CALLOUT_KINDS = new Set(['tip', 'warning', 'formula']);

const globalGuideIds = new Set();
const globalQuizIds = new Set();
const globalQuestionIds = new Set();
const globalExerciseIds = new Set();
const globalSubtaskIds = new Set();
const knownModules = new Map();

if (!fs.existsSync(CONTENT_DIR)) {
  fail('Ordner content/ existiert nicht.');
} else {
  const entries = fs.readdirSync(CONTENT_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  if (entries.length === 0) {
    warn('Noch keine Modul-Ordner in content/ vorhanden.');
  }

  for (const dir of entries) {
    const modDir = path.join(CONTENT_DIR, dir.name);
    const modFile = path.join(modDir, 'module.json');
    if (!fs.existsSync(modFile)) {
      fail(`content/${dir.name}/module.json fehlt.`);
      continue;
    }

    const mod = readJson(modFile);
    if (!mod) continue;

    if (mod.id !== dir.name) {
      fail(`content/${dir.name}/module.json: "id" ("${mod.id}") muss mit Ordnernamen "${dir.name}" übereinstimmen.`);
    }
    if (!mod.title || typeof mod.title !== 'string') {
      fail(`content/${dir.name}/module.json: "title" fehlt.`);
    }
    if (!Array.isArray(mod.topics) || mod.topics.length === 0) {
      fail(`content/${dir.name}/module.json: "topics" muss ein nicht-leeres Array sein.`);
    }

    const topicIds = new Set();
    for (const topic of mod.topics || []) {
      if (!topic.id || typeof topic.id !== 'string') {
        fail(`content/${dir.name}/module.json: Topic ohne gültige "id".`);
        continue;
      }
      if (topicIds.has(topic.id)) {
        fail(`content/${dir.name}/module.json: Doppelte Topic-ID "${topic.id}".`);
      }
      topicIds.add(topic.id);
      if (!topic.title) fail(`Topic "${topic.id}" in ${dir.name}: "title" fehlt.`);
      if (!VALID_WEIGHTS.has(topic.examWeight)) {
        fail(`Topic "${topic.id}" in ${dir.name}: "examWeight" muss high, medium oder low sein.`);
      }
    }
    knownModules.set(dir.name, topicIds);

    // 1. Guides (Erklärseiten & interaktive Darstellungen) prüfen
    const gdFile = path.join(modDir, 'guides.json');
    if (fs.existsSync(gdFile)) {
      const gd = readJson(gdFile);
      if (gd) {
        if (gd.moduleId !== dir.name) {
          fail(`content/${dir.name}/guides.json: "moduleId" muss "${dir.name}" sein.`);
        }
        if (!Array.isArray(gd.guides)) {
          fail(`content/${dir.name}/guides.json: "guides" muss ein Array sein.`);
        } else {
          for (const guide of gd.guides) {
            if (!guide.id) fail(`Erklärseite ohne "id" in ${dir.name}/guides.json.`);
            if (globalGuideIds.has(guide.id)) fail(`Doppelte Erklärseiten-ID "${guide.id}".`);
            globalGuideIds.add(guide.id);

            if (!topicIds.has(guide.topicId)) {
              fail(`Erklärseite "${guide.id}": Unbekannte topicId "${guide.topicId}" (nicht in ${dir.name}/module.json).`);
            }
            if (!guide.title || !guide.summary || !guide.source) {
              fail(`Erklärseite "${guide.id}": "title", "summary" und "source" sind Pflichtfelder.`);
            }
            if (!VALID_DIFFICULTIES.has(guide.difficulty)) {
              fail(`Erklärseite "${guide.id}": "difficulty" muss easy, medium oder hard sein.`);
            }
            if (!Array.isArray(guide.sections) || guide.sections.length === 0) {
              fail(`Erklärseite "${guide.id}": "sections" muss mindestens einen Abschnitt enthalten.`);
              continue;
            }
            for (const [sIdx, sec] of guide.sections.entries()) {
              if (!sec.heading || !sec.content) {
                fail(`Erklärseite "${guide.id}" Abschnitt ${sIdx + 1}: "heading" und "content" sind Pflichtfelder.`);
              }
              if (sec.image) {
                const imgPath = path.join(modDir, sec.image);
                if (!fs.existsSync(imgPath)) {
                  fail(`Erklärseite "${guide.id}": Bilddatei "${sec.image}" existiert nicht in content/${dir.name}/.`);
                }
              }
              if (sec.callout && !VALID_CALLOUT_KINDS.has(sec.callout.kind)) {
                fail(`Erklärseite "${guide.id}": callout.kind "${sec.callout.kind}" ungültig (erlaubt: tip, warning, formula).`);
              }
              if (sec.interactive) {
                if (!VALID_WIDGET_TYPES.has(sec.interactive.type)) {
                  fail(`Erklärseite "${guide.id}": Unbekannter interaktiver Widget-Typ "${sec.interactive.type}".`);
                }
                if (sec.interactive.type === 'formula-explorer') {
                  if (!Array.isArray(sec.interactive.sliders) || sec.interactive.sliders.length === 0) {
                    fail(`Erklärseite "${guide.id}": formula-explorer benötigt mindestens einen Slider in "sliders[]".`);
                  }
                }
              }
            }
          }
        }
      }
    }

    // 2. Quizzes prüfen (Handy/Bahn: nur "mc" und "tf", kein "numeric"!)
    const qzFile = path.join(modDir, 'quizzes.json');
    if (fs.existsSync(qzFile)) {
      const qz = readJson(qzFile);
      if (qz) {
        if (qz.moduleId !== dir.name) {
          fail(`content/${dir.name}/quizzes.json: "moduleId" muss "${dir.name}" sein.`);
        }
        if (!Array.isArray(qz.quizzes)) {
          fail(`content/${dir.name}/quizzes.json: "quizzes" muss ein Array sein.`);
        } else {
          for (const quiz of qz.quizzes) {
            if (!quiz.id) fail(`Quiz ohne "id" in ${dir.name}/quizzes.json.`);
            if (globalQuizIds.has(quiz.id)) fail(`Doppelte Quiz-ID "${quiz.id}".`);
            globalQuizIds.add(quiz.id);

            if (!quiz.title) fail(`Quiz "${quiz.id}": "title" fehlt.`);
            if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) {
              fail(`Quiz "${quiz.id}": "questions" darf nicht leer sein.`);
              continue;
            }

            for (const q of quiz.questions) {
              if (!q.id) fail(`Frage ohne "id" in Quiz "${quiz.id}".`);
              if (globalQuestionIds.has(q.id)) fail(`Doppelte Fragen-ID "${q.id}".`);
              globalQuestionIds.add(q.id);

              if (!topicIds.has(q.topicId)) {
                fail(`Frage "${q.id}": Unbekannte topicId "${q.topicId}" in ${dir.name}.`);
              }
              if (!q.question || !q.explanation || !q.source) {
                fail(`Frage "${q.id}": "question", "explanation" und "source" sind Pflichtfelder.`);
              }
              if (!VALID_DIFFICULTIES.has(q.difficulty)) {
                fail(`Frage "${q.id}": "difficulty" muss easy, medium oder hard sein.`);
              }
              if (q.image) {
                const imgPath = path.join(modDir, q.image);
                if (!fs.existsSync(imgPath)) {
                  fail(`Frage "${q.id}": Bilddatei "${q.image}" existiert nicht in content/${dir.name}/.`);
                }
              }

              if (q.type === 'mc') {
                if (!Array.isArray(q.options) || q.options.length < 2) {
                  fail(`MC-Frage "${q.id}": "options" muss mindestens 2 Einträge haben.`);
                } else if (
                  typeof q.correctIndex !== 'number' ||
                  q.correctIndex < 0 ||
                  q.correctIndex >= q.options.length
                ) {
                  fail(`MC-Frage "${q.id}": "correctIndex" außerhalb des gültigen Bereichs.`);
                } else if (
                  q.optionExplanations !== undefined &&
                  (!Array.isArray(q.optionExplanations) || q.optionExplanations.length !== q.options.length)
                ) {
                  fail(
                    `MC-Frage "${q.id}": "optionExplanations" muss genau so viele Einträge wie "options" haben.`
                  );
                }
              } else if (q.type === 'tf') {
                if (typeof q.correctBoolean !== 'boolean') {
                  fail(`TF-Frage "${q.id}": "correctBoolean" muss true oder false sein.`);
                }
              } else if (q.type === 'numeric') {
                fail(
                  `Frage "${q.id}" in ${dir.name}/quizzes.json verwendet type="numeric". Quizze sind für Handy/Bahn (ohne Tippen/Schreiben, nur "mc" oder "tf") reserviert – lege Rechenaufgaben in exercises.json an!`
                );
              } else {
                fail(`Frage "${q.id}": Unbekannter Fragetyp "${q.type}" (in Quizzen erlaubt: mc, tf).`);
              }
            }
          }
        }
      }
    }

    // 3. Exercises prüfen (Klausur- & Übungsblattnah mit subtasks[])
    const exFile = path.join(modDir, 'exercises.json');
    if (fs.existsSync(exFile)) {
      const exData = readJson(exFile);
      if (exData) {
        if (exData.moduleId !== dir.name) {
          fail(`content/${dir.name}/exercises.json: "moduleId" muss "${dir.name}" sein.`);
        }
        if (!Array.isArray(exData.exercises)) {
          fail(`content/${dir.name}/exercises.json: "exercises" muss ein Array sein.`);
        } else {
          for (const ex of exData.exercises) {
            if (!ex.id) fail(`Übung ohne "id" in ${dir.name}/exercises.json.`);
            if (globalExerciseIds.has(ex.id)) fail(`Doppelte Übungs-ID "${ex.id}".`);
            globalExerciseIds.add(ex.id);

            if (!topicIds.has(ex.topicId)) {
              fail(`Übung "${ex.id}": Unbekannte topicId "${ex.topicId}" in ${dir.name}.`);
            }
            if (!ex.title || !ex.scenario || !ex.source) {
              fail(`Übung "${ex.id}": "title", "scenario" und "source" sind Pflichtfelder.`);
            }
            if (!VALID_DIFFICULTIES.has(ex.difficulty)) {
              fail(`Übung "${ex.id}": "difficulty" muss easy, medium oder hard sein.`);
            }
            if (ex.image) {
              const imgPath = path.join(modDir, ex.image);
              if (!fs.existsSync(imgPath)) {
                fail(`Übung "${ex.id}": Bilddatei "${ex.image}" existiert nicht in content/${dir.name}/.`);
              }
            }
            if (!Array.isArray(ex.subtasks) || ex.subtasks.length === 0) {
              fail(`Übung "${ex.id}": "subtasks" muss mindestens eine Teilaufgabe enthalten.`);
              continue;
            }

            for (const sub of ex.subtasks) {
              if (!sub.id) fail(`Teilaufgabe ohne "id" in Übung "${ex.id}".`);
              if (globalSubtaskIds.has(sub.id)) fail(`Doppelte Teilaufgaben-ID "${sub.id}".`);
              globalSubtaskIds.add(sub.id);

              if (!sub.label || !sub.task || !sub.solution) {
                fail(`Teilaufgabe "${sub.id}": "label", "task" und "solution" sind Pflichtfelder.`);
              }

              if (sub.type === 'numeric') {
                if (typeof sub.correctAnswer !== 'number' || Number.isNaN(sub.correctAnswer)) {
                  fail(`Teilaufgabe "${sub.id}" (numeric): "correctAnswer" muss eine Zahl sein.`);
                }
                if (typeof sub.tolerance !== 'number' || sub.tolerance < 0) {
                  fail(`Teilaufgabe "${sub.id}" (numeric): "tolerance" muss eine Zahl >= 0 sein.`);
                }
              } else if (sub.type === 'open') {
                // OK
              } else {
                fail(`Teilaufgabe "${sub.id}": Unbekannter Typ "${sub.type}" (erlaubt: numeric, open).`);
              }
            }
          }
        }
      }
    }
  }
}

// Data-Dateien prüfen (falls vorhanden)
for (const dataFile of ['progress.json', 'flags.json', 'discuss.json', 'review.json', 'ux-notes.json', 'analysis.json']) {
  const full = path.join(DATA_DIR, dataFile);
  if (fs.existsSync(full)) {
    readJson(full);
  }
}

if (warnings.length > 0) {
  for (const w of warnings) console.warn(`WARNUNG: ${w}`);
}

if (errors.length > 0) {
  console.error(`\nValidierung fehlgeschlagen (${errors.length} Fehler):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
} else {
  console.log(
    `OK: ${knownModules.size} Module, ${globalGuideIds.size} Erklärseiten, ${globalQuizIds.size} Quizze (${globalQuestionIds.size} Bahn-Fragen), ${globalExerciseIds.size} Übungen (${globalSubtaskIds.size} Teilaufgaben) erfolgreich validiert.`
  );
}
