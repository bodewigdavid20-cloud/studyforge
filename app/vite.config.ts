import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(WORKSPACE_ROOT, 'content');
const DATA_DIR = path.join(WORKSPACE_ROOT, 'data');
const CONFIG_FILE = path.join(WORKSPACE_ROOT, 'config.json');

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, filePath);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sendHtml(res: ServerResponse, status: number, html: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(html);
}

interface LanInterfaceInfo {
  name: string;
  ip: string;
}

function getLanInterfaces(): LanInterfaceInfo[] {
  const nets = os.networkInterfaces();
  const list: LanInterfaceInfo[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        list.push({ name, ip: net.address });
      }
    }
  }
  const isVirtual = (n: string) => /wsl|vethernet|hyper-v|virtualbox|vmware|docker|tailscale|zerotier|vbox/i.test(n);
  const isWifi = (n: string) => /wi-?fi|wlan|wireless/i.test(n);
  return list.sort((a, b) => {
    const score = (item: LanInterfaceInfo) => {
      if (isVirtual(item.name)) return 10;
      if (isWifi(item.name) && item.ip.startsWith('192.168.')) return 0;
      if (isWifi(item.name)) return 1;
      if (item.ip.startsWith('192.168.')) return 2;
      if (item.ip.startsWith('10.')) return 3;
      return 5;
    };
    return score(a) - score(b);
  });
}

function getLanIpv4Addresses(): string[] {
  return getLanInterfaces().map((x) => x.ip);
}

function encodeGzipBase64Url(obj: unknown): string {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(obj), 'utf-8'));
  return 'gz.' + gz.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSyncPayloadServer<T>(encoded: string): T {
  const isGz = encoded.startsWith('gz.');
  const rawB64 = isGz
    ? encoded.slice(3)
    : encoded.startsWith('raw.')
    ? encoded.slice(4)
    : encoded;
  const padded = rawB64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((rawB64.length + 3) % 4);
  const buf = Buffer.from(padded, 'base64');
  const jsonStr = isGz ? zlib.gunzipSync(buf).toString('utf-8') : buf.toString('utf-8');
  return JSON.parse(jsonStr) as T;
}

const MIME_MAP: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const EMPTY_PROGRESS = {
  version: 1,
  updatedAt: new Date().toISOString(),
  cardStates: {},
  questionStats: {},
  exerciseStats: {},
  guideStates: {},
  syncedEventIds: [] as string[],
  quizHistory: [] as unknown[],
  dailyActivity: {} as Record<string, { cardsReviewed: number; questionsAnswered: number; questionsCorrect: number }>,
};

interface RawModule {
  id: string;
  topics?: unknown[];
  cards?: unknown[];
  quizzes?: { id: string; questions?: { image?: string | null }[] }[];
  exercises?: unknown[];
  guides?: { id: string; sections?: { image?: string | null }[] }[];
  [key: string]: unknown;
}

function loadFullWorkspaceState() {
  const modules: RawModule[] = [];
  if (fs.existsSync(CONTENT_DIR)) {
    const dirs = fs
      .readdirSync(CONTENT_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const dir of dirs) {
      const modDir = path.join(CONTENT_DIR, dir.name);
      const modJson = readJsonSafe<Record<string, unknown> | null>(
        path.join(modDir, 'module.json'),
        null
      );
      if (!modJson) continue;
      const flashcardsJson = readJsonSafe<{ cards?: unknown[] }>(
        path.join(modDir, 'flashcards.json'),
        { cards: [] }
      );
      const quizzesJson = readJsonSafe<{ quizzes?: RawModule['quizzes'] }>(
        path.join(modDir, 'quizzes.json'),
        { quizzes: [] }
      );
      const exercisesJson = readJsonSafe<{ exercises?: unknown[] }>(
        path.join(modDir, 'exercises.json'),
        { exercises: [] }
      );
      const guidesJson = readJsonSafe<{ guides?: RawModule['guides'] }>(
        path.join(modDir, 'guides.json'),
        { guides: [] }
      );

      modules.push({
        ...(modJson as RawModule),
        cards: Array.isArray(flashcardsJson.cards) ? flashcardsJson.cards : [],
        quizzes: Array.isArray(quizzesJson.quizzes) ? quizzesJson.quizzes : [],
        exercises: Array.isArray(exercisesJson.exercises) ? exercisesJson.exercises : [],
        guides: Array.isArray(guidesJson.guides) ? guidesJson.guides : [],
      });
    }
  }

  const progress = readJsonSafe(path.join(DATA_DIR, 'progress.json'), EMPTY_PROGRESS);
  const flags = readJsonSafe(path.join(DATA_DIR, 'flags.json'), { flags: [] });
  const discuss = readJsonSafe(path.join(DATA_DIR, 'discuss.json'), { items: [] });
  const review = readJsonSafe(path.join(DATA_DIR, 'review.json'), { items: [] });
  const uxNotes = readJsonSafe(path.join(DATA_DIR, 'ux-notes.json'), { notes: [] });
  const analysis = readJsonSafe(path.join(DATA_DIR, 'analysis.json'), null);

  return { modules, progress, flags, discuss, review, uxNotes, analysis };
}

function getConfiguredPwaUrl(): string {
  const cfg = readJsonSafe<{ mobileSync?: { pwaUrl?: string } }>(CONFIG_FILE, {});
  return (cfg.mobileSync?.pwaUrl || '').trim();
}

function buildObsidianFileIndex(): {
  enabled: boolean;
  vault: string;
  prefix: string;
  files: string[];
} {
  const cfg = readJsonSafe<{ materials?: { obsidianSemesterPath?: string } }>(CONFIG_FILE, {});
  const semesterPath = (cfg.materials?.obsidianSemesterPath || '').trim();
  if (!semesterPath || !fs.existsSync(semesterPath)) {
    return { enabled: false, vault: '', prefix: '', files: [] };
  }

  // Vault-Root durch Aufsteigen nach ".obsidian" ermitteln (strikt Read-Only)
  let vaultRoot = '';
  let cur = path.resolve(semesterPath);
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(cur, '.obsidian'))) {
      vaultRoot = cur;
      break;
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }

  const vault = vaultRoot ? path.basename(vaultRoot) : '';
  const prefix = vaultRoot
    ? path.relative(vaultRoot, path.resolve(semesterPath)).split(path.sep).join('/')
    : '';

  // Ausschließlich .md-Dateien innerhalb von obsidianSemesterPath einsammeln (Read-Only)
  const files: string[] = [];
  const walk = (dir: string, rel: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, nextRel);
      } else if (entry.name.toLowerCase().endsWith('.md')) {
        files.push(nextRel);
      }
    }
  };
  walk(path.resolve(semesterPath), '');

  return {
    enabled: Boolean(vault && files.length > 0),
    vault,
    prefix,
    files,
  };
}

function saveConfiguredPwaUrl(pwaUrl: string) {
  const cfg = readJsonSafe<Record<string, unknown>>(CONFIG_FILE, {});
  const mobileSync = (cfg.mobileSync as Record<string, unknown> | undefined) || {};
  cfg.mobileSync = { ...mobileSync, pwaUrl: pwaUrl.trim() };
  writeJsonAtomic(CONFIG_FILE, cfg);
}

interface StoredFirebaseConfig {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
  email: string;
  password: string;
}

function getConfiguredFirebaseSync(): StoredFirebaseConfig | null {
  const cfg = readJsonSafe<{ mobileSync?: { firebase?: StoredFirebaseConfig | null } }>(
    CONFIG_FILE,
    {}
  );
  const fb = cfg.mobileSync?.firebase;
  if (!fb || !fb.apiKey || !fb.projectId) return null;
  return {
    enabled: Boolean(fb.enabled),
    apiKey: String(fb.apiKey || '').trim(),
    authDomain: String(fb.authDomain || '').trim(),
    projectId: String(fb.projectId || '').trim(),
    appId: fb.appId ? String(fb.appId).trim() : '',
    email: String(fb.email || '').trim(),
    password: String(fb.password || ''),
  };
}

function saveConfiguredFirebaseSync(firebase: StoredFirebaseConfig | null) {
  const cfg = readJsonSafe<Record<string, unknown>>(CONFIG_FILE, {});
  const mobileSync = (cfg.mobileSync as Record<string, unknown> | undefined) || {};
  if (!firebase) {
    delete mobileSync.firebase;
    cfg.mobileSync = mobileSync;
  } else {
    cfg.mobileSync = {
      ...mobileSync,
      firebase: {
        enabled: Boolean(firebase.enabled),
        apiKey: String(firebase.apiKey || '').trim(),
        authDomain: String(firebase.authDomain || '').trim(),
        projectId: String(firebase.projectId || '').trim(),
        appId: firebase.appId ? String(firebase.appId).trim() : '',
        email: String(firebase.email || '').trim(),
        password: String(firebase.password || ''),
      },
    };
  }
  writeJsonAtomic(CONFIG_FILE, cfg);
}

function computeBundleVersionHash(bundle: ReturnType<typeof buildMobileBundle>): string {
  const stable = {
    modules: bundle.modules,
    assets: bundle.assets,
    progress: bundle.progress,
    discuss: bundle.discuss,
    review: bundle.review,
    uxNotes: bundle.uxNotes,
    flags: bundle.flags,
    analysis: bundle.analysis,
  };
  return crypto.createHash('sha256').update(JSON.stringify(stable)).digest('hex').slice(0, 20);
}

function buildMobileBundle(opts: {
  quizIds?: string[];
  guideIds?: string[];
  exerciseIds?: string[];
  pcOrigin?: string;
}) {
  const full = loadFullWorkspaceState();
  const hasQuizFilter = Array.isArray(opts.quizIds);
  const hasGuideFilter = Array.isArray(opts.guideIds);
  const hasExerciseFilter = Array.isArray(opts.exerciseIds);
  const quizSet = new Set(opts.quizIds || []);
  const guideSet = new Set(opts.guideIds || []);
  const exerciseSet = new Set(opts.exerciseIds || []);

  const assets: Record<string, string> = {};
  const collectAsset = (moduleId: string, relPath?: string | null) => {
    if (!relPath) return;
    const clean = relPath.replace(/^\/+/, '');
    const key = `${moduleId}/${clean}`;
    if (assets[key]) return;
    const abs = path.resolve(CONTENT_DIR, moduleId, clean);
    if (!abs.startsWith(CONTENT_DIR) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) return;
    const ext = path.extname(abs).toLowerCase();
    const mime = MIME_MAP[ext] || 'application/octet-stream';
    const b64 = fs.readFileSync(abs).toString('base64');
    assets[key] = `data:${mime};base64,${b64}`;
  };

  const selectedModules = full.modules
    .map((mod) => {
      const quizzes = (mod.quizzes || []).filter((q) => !hasQuizFilter || quizSet.has(q.id));
      const guides = (mod.guides || []).filter((g) => !hasGuideFilter || guideSet.has(g.id));
      const exercises = ((mod.exercises || []) as { id: string; image?: string | null }[]).filter(
        (ex) => !hasExerciseFilter || exerciseSet.has(ex.id)
      );
      for (const qz of quizzes) {
        for (const q of qz.questions || []) collectAsset(mod.id, q.image);
      }
      for (const gd of guides) {
        for (const sec of gd.sections || []) collectAsset(mod.id, sec.image);
      }
      for (const ex of exercises) {
        collectAsset(mod.id, ex.image);
      }
      return {
        ...mod,
        cards: [],
        exercises,
        quizzes,
        guides,
      };
    })
    .filter((mod) => mod.quizzes.length > 0 || mod.guides.length > 0 || mod.exercises.length > 0);

  return {
    version: 1,
    kind: 'studyforge-bundle',
    createdAt: new Date().toISOString(),
    pcOrigin: opts.pcOrigin || '',
    modules: selectedModules,
    assets,
    progress: full.progress,
    discuss: full.discuss,
    review: full.review,
    uxNotes: full.uxNotes,
    flags: full.flags,
    analysis: full.analysis,
  };
}

interface IncomingDelta {
  version: number;
  kind?: string;
  questionEvents?: {
    id: string;
    timestamp: string;
    moduleId: string;
    topicId: string;
    questionId: string;
    isCorrect: boolean;
    userAnswer: string;
  }[];
  exerciseEvents?: {
    id: string;
    timestamp: string;
    moduleId: string;
    topicId: string;
    exerciseId: string;
    subtaskId: string;
    status: 'correct' | 'partial' | 'wrong';
    answer: string;
  }[];
  quizHistory?: {
    id: string;
    quizId: string;
    quizTitle: string;
    moduleId: string;
    timestamp: string;
    score: number;
    total: number;
    durationSec: number;
  }[];
  guideStates?: Record<string, { understood: boolean; lastVisitedAt: string }>;
  discussAdds?: {
    id: string;
    itemType: string;
    itemId: string;
    itemPreview: string;
    moduleId: string;
    topicId: string;
    note?: string;
    createdAt: string;
    resolved: boolean;
  }[];
  discussRemovedItemIds?: string[];
  reviewAdds?: {
    id: string;
    itemType: string;
    itemId: string;
    itemPreview: string;
    moduleId: string;
    topicId: string;
    createdAt: string;
    resolved: boolean;
  }[];
  reviewRemovedItemIds?: string[];
  uxNoteAdds?: {
    id: string;
    text: string;
    createdAt: string;
    resolved: boolean;
  }[];
  flagAdds?: {
    id: string;
    itemType: string;
    itemId: string;
    itemPreview: string;
    moduleId: string;
    topicId: string;
    reason: string;
    note?: string;
    createdAt: string;
    resolved: boolean;
  }[];
}

function mergeMobileDeltaIntoWorkspace(delta: IncomingDelta) {
  const progress = readJsonSafe<typeof EMPTY_PROGRESS & {
    questionStats: Record<
      string,
      {
        moduleId: string;
        topicId: string;
        attempts: number;
        correct: number;
        wrong: number;
        lastCorrect: boolean;
        consecutiveCorrect: number;
        lastUserAnswer?: string;
        lastAnsweredAt: string;
      }
    >;
    exerciseStats?: Record<
      string,
      {
        moduleId: string;
        topicId: string;
        exerciseId: string;
        attempts: number;
        correct: number;
        partial: number;
        wrong: number;
        lastStatus: 'correct' | 'partial' | 'wrong';
        lastAnswer?: string;
        lastAnsweredAt: string;
      }
    >;
    guideStates?: Record<string, { understood: boolean; lastVisitedAt: string }>;
    syncedEventIds?: string[];
    quizHistory: { id: string; [k: string]: unknown }[];
  }>(path.join(DATA_DIR, 'progress.json'), {
    ...EMPTY_PROGRESS,
    questionStats: {},
    guideStates: {},
    syncedEventIds: [],
    quizHistory: [],
  });

  const discuss = readJsonSafe<{ items: { id: string; itemId: string; resolved?: boolean; [k: string]: unknown }[] }>(
    path.join(DATA_DIR, 'discuss.json'),
    { items: [] }
  );
  const review = readJsonSafe<{ items: { id: string; itemId: string; resolved?: boolean; [k: string]: unknown }[] }>(
    path.join(DATA_DIR, 'review.json'),
    { items: [] }
  );
  const uxNotes = readJsonSafe<{ notes: { id: string; text: string; createdAt: string; resolved: boolean }[] }>(
    path.join(DATA_DIR, 'ux-notes.json'),
    { notes: [] }
  );
  const flags = readJsonSafe<{ flags: { id: string; [k: string]: unknown }[] }>(
    path.join(DATA_DIR, 'flags.json'),
    { flags: [] }
  );

  const seenEvents = new Set<string>(progress.syncedEventIds || []);
  let newAnswers = 0;
  let duplicateSkipped = 0;

  for (const ev of delta.questionEvents || []) {
    if (!ev.id || seenEvents.has(ev.id)) {
      duplicateSkipped += 1;
      continue;
    }
    seenEvents.add(ev.id);
    newAnswers += 1;

    const prev = progress.questionStats[ev.questionId];
    progress.questionStats[ev.questionId] = {
      moduleId: ev.moduleId,
      topicId: ev.topicId,
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (ev.isCorrect ? 1 : 0),
      wrong: (prev?.wrong ?? 0) + (ev.isCorrect ? 0 : 1),
      lastCorrect: ev.isCorrect,
      consecutiveCorrect: ev.isCorrect ? (prev?.consecutiveCorrect ?? 0) + 1 : 0,
      lastUserAnswer: ev.userAnswer,
      lastAnsweredAt: ev.timestamp || new Date().toISOString(),
    };

    const dayKey = (ev.timestamp || new Date().toISOString()).slice(0, 10);
    const prevDay = progress.dailyActivity[dayKey] || {
      cardsReviewed: 0,
      questionsAnswered: 0,
      questionsCorrect: 0,
    };
    progress.dailyActivity[dayKey] = {
      ...prevDay,
      questionsAnswered: prevDay.questionsAnswered + 1,
      questionsCorrect: prevDay.questionsCorrect + (ev.isCorrect ? 1 : 0),
    };
  }

  // Exercise-Events zusammenführen
  progress.exerciseStats = progress.exerciseStats || {};
  let newExercises = 0;
  for (const ev of delta.exerciseEvents || []) {
    if (!ev.id || seenEvents.has(ev.id)) {
      duplicateSkipped += 1;
      continue;
    }
    seenEvents.add(ev.id);
    newExercises += 1;

    const prev = progress.exerciseStats[ev.subtaskId];
    progress.exerciseStats[ev.subtaskId] = {
      moduleId: ev.moduleId,
      topicId: ev.topicId,
      exerciseId: ev.exerciseId,
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (ev.status === 'correct' ? 1 : 0),
      partial: (prev?.partial ?? 0) + (ev.status === 'partial' ? 1 : 0),
      wrong: (prev?.wrong ?? 0) + (ev.status === 'wrong' ? 1 : 0),
      lastStatus: ev.status,
      lastAnswer: ev.answer,
      lastAnsweredAt: ev.timestamp || new Date().toISOString(),
    };

    const dayKey = (ev.timestamp || new Date().toISOString()).slice(0, 10);
    const prevDay = progress.dailyActivity[dayKey] || {
      cardsReviewed: 0,
      questionsAnswered: 0,
      questionsCorrect: 0,
    };
    progress.dailyActivity[dayKey] = {
      ...prevDay,
      questionsAnswered: prevDay.questionsAnswered + 1,
      questionsCorrect: prevDay.questionsCorrect + (ev.status === 'correct' ? 1 : 0),
    };
  }

  // Max 2000 letzte Event-IDs behalten, damit progress.json kompakt bleibt
  progress.syncedEventIds = Array.from(seenEvents).slice(-2000);

  // QuizHistory dedupliziert zusammenführen
  const existingHistoryIds = new Set((progress.quizHistory || []).map((h) => h.id));
  let newQuizRuns = 0;
  for (const h of delta.quizHistory || []) {
    if (h.id && !existingHistoryIds.has(h.id)) {
      progress.quizHistory.push(h);
      existingHistoryIds.add(h.id);
      newQuizRuns += 1;
    }
  }

  // GuideStates nach neuerem Zeitstempel zusammenführen
  progress.guideStates = progress.guideStates || {};
  let newGuides = 0;
  for (const [gId, st] of Object.entries(delta.guideStates || {})) {
    const prev = progress.guideStates[gId];
    if (!prev || (st.lastVisitedAt || '') >= (prev.lastVisitedAt || '')) {
      if (!prev || prev.understood !== st.understood) newGuides += 1;
      progress.guideStates[gId] = st;
    }
  }

  // Discuss-Einträge zusammenführen
  let newDiscuss = 0;
  const removedIds = new Set(delta.discussRemovedItemIds || []);
  if (removedIds.size > 0) {
    discuss.items = discuss.items.filter((i) => i.resolved || !removedIds.has(i.itemId));
  }
  const existingDiscussIds = new Set(discuss.items.map((i) => i.id));
  for (const d of delta.discussAdds || []) {
    const existingOpen = discuss.items.find((i) => !i.resolved && i.itemId === d.itemId);
    if (existingOpen) {
      if (d.note !== undefined && d.note !== existingOpen.note) {
        existingOpen.note = d.note;
        newDiscuss += 1;
      }
    } else if (!existingDiscussIds.has(d.id)) {
      discuss.items.push(d);
      existingDiscussIds.add(d.id);
      newDiscuss += 1;
    }
  }

  // Review-Einträge (Wiederholen) zusammenführen
  let newReview = 0;
  const removedReviewIds = new Set(delta.reviewRemovedItemIds || []);
  if (removedReviewIds.size > 0) {
    review.items = review.items.filter((i) => i.resolved || !removedReviewIds.has(i.itemId));
  }
  const existingReviewIds = new Set(review.items.map((i) => i.id));
  const openReviewItemIds = new Set(review.items.filter((i) => !i.resolved).map((i) => i.itemId));
  for (const r of delta.reviewAdds || []) {
    if (!existingReviewIds.has(r.id) && !openReviewItemIds.has(r.itemId)) {
      review.items.push(r);
      existingReviewIds.add(r.id);
      openReviewItemIds.add(r.itemId);
      newReview += 1;
    }
  }

  // UX-Notizen zusammenführen
  const existingUxIds = new Set(uxNotes.notes.map((n) => n.id));
  for (const u of delta.uxNoteAdds || []) {
    if (u.id && !existingUxIds.has(u.id)) {
      uxNotes.notes.push(u);
      existingUxIds.add(u.id);
    }
  }

  // Flags zusammenführen
  let newFlags = 0;
  const existingFlagIds = new Set(flags.flags.map((f) => f.id));
  for (const f of delta.flagAdds || []) {
    if (f.id && !existingFlagIds.has(f.id)) {
      flags.flags.push(f);
      existingFlagIds.add(f.id);
      newFlags += 1;
    }
  }

  progress.updatedAt = new Date().toISOString();
  writeJsonAtomic(path.join(DATA_DIR, 'progress.json'), progress);
  writeJsonAtomic(path.join(DATA_DIR, 'discuss.json'), discuss);
  writeJsonAtomic(path.join(DATA_DIR, 'review.json'), review);
  writeJsonAtomic(path.join(DATA_DIR, 'ux-notes.json'), uxNotes);
  writeJsonAtomic(path.join(DATA_DIR, 'flags.json'), flags);

  return {
    newAnswers,
    newExercises,
    newQuizRuns,
    newGuides,
    newDiscuss,
    newReview,
    newFlags,
    duplicateSkipped,
  };
}

interface PreparedPkg {
  encoded: string;
  bundle: ReturnType<typeof buildMobileBundle>;
  pwaUrl: string;
  pcOrigin: string;
  createdAt: string;
}

const preparedPackages = new Map<string, PreparedPkg>();

function attachApiMiddleware(middlewares: {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}) {
  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const urlPath = parsedUrl.pathname;

    if (urlPath === '/api/state' && req.method === 'GET') {
      sendJson(res, 200, loadFullWorkspaceState());
      return;
    }

    if (urlPath === '/api/obsidian-files' && req.method === 'GET') {
      sendJson(res, 200, buildObsidianFileIndex());
      return;
    }

    if (urlPath === '/api/progress' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        body.updatedAt = new Date().toISOString();
        writeJsonAtomic(path.join(DATA_DIR, 'progress.json'), body);
        sendJson(res, 200, { ok: true, progress: body });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/progress/reset' && req.method === 'POST') {
      const fresh = { ...EMPTY_PROGRESS, updatedAt: new Date().toISOString() };
      writeJsonAtomic(path.join(DATA_DIR, 'progress.json'), fresh);
      sendJson(res, 200, { ok: true, progress: fresh });
      return;
    }

    if (urlPath === '/api/flags' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        writeJsonAtomic(path.join(DATA_DIR, 'flags.json'), body);
        sendJson(res, 200, { ok: true, flags: body });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/discuss' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        writeJsonAtomic(path.join(DATA_DIR, 'discuss.json'), body);
        sendJson(res, 200, { ok: true, discuss: body });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/review' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        writeJsonAtomic(path.join(DATA_DIR, 'review.json'), body);
        sendJson(res, 200, { ok: true, review: body });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/ux-notes' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        writeJsonAtomic(path.join(DATA_DIR, 'ux-notes.json'), body);
        sendJson(res, 200, { ok: true, uxNotes: body });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    // === HANDY-SYNC ENDPOINTS (LOKALES WLAN + PWA HANDOFF) ===

    if (urlPath === '/api/sync/info' && req.method === 'GET') {
      const lanInterfaces = getLanInterfaces();
      sendJson(res, 200, {
        lanIps: lanInterfaces.map((x) => x.ip),
        lanInterfaces,
        port: Number(req.headers.host?.split(':')[1] || 5173),
        pwaUrl: getConfiguredPwaUrl(),
        firebase: getConfiguredFirebaseSync(),
      });
      return;
    }

    if (urlPath === '/api/sync/config' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req)) as { pwaUrl?: string };
        const cleaned = (body.pwaUrl || '').trim();
        saveConfiguredPwaUrl(cleaned);
        sendJson(res, 200, { ok: true, pwaUrl: cleaned });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/sync/firebase-config' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req)) as { firebase?: StoredFirebaseConfig | null };
        saveConfiguredFirebaseSync(body.firebase ?? null);
        sendJson(res, 200, { ok: true, firebase: getConfiguredFirebaseSync() });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/sync/cloud-bundle' && req.method === 'GET') {
      try {
        const hashOnly = parsedUrl.searchParams.get('hashOnly') === '1';
        const defaultIp = getLanIpv4Addresses()[0] || 'localhost';
        const port = Number(req.headers.host?.split(':')[1] || 5173);
        const bundle = buildMobileBundle({ pcOrigin: `http://${defaultIp}:${port}` });
        const version = computeBundleVersionHash(bundle);
        if (hashOnly) {
          sendJson(res, 200, { ok: true, version });
        } else {
          sendJson(res, 200, { ok: true, version, bundle });
        }
      } catch (err) {
        sendJson(res, 500, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/sync/prepare' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req)) as {
          quizIds?: string[];
          guideIds?: string[];
          exerciseIds?: string[];
          pcOrigin?: string;
          pwaUrl?: string;
        };
        const pwaUrl = (body.pwaUrl ?? getConfiguredPwaUrl()).trim();
        if (body.pwaUrl !== undefined) saveConfiguredPwaUrl(pwaUrl);

        const defaultIp = getLanIpv4Addresses()[0] || 'localhost';
        const pcOrigin = (body.pcOrigin || `http://${defaultIp}:5173`).replace(/\/+$/, '');
        const bundle = buildMobileBundle({
          quizIds: body.quizIds,
          guideIds: body.guideIds,
          exerciseIds: body.exerciseIds,
          pcOrigin,
        });
        const rawBytes = Buffer.byteLength(JSON.stringify(bundle), 'utf-8');
        const encoded = encodeGzipBase64Url(bundle);
        const pkgId = crypto.randomBytes(4).toString('hex');
        const entry: PreparedPkg = {
          encoded,
          bundle,
          pwaUrl,
          pcOrigin,
          createdAt: new Date().toISOString(),
        };
        preparedPackages.set(pkgId, entry);
        preparedPackages.set('latest', entry);

        sendJson(res, 200, {
          ok: true,
          pkgId,
          rawBytes,
          encodedBytes: encoded.length,
          pullUrl: `${pcOrigin}/sync-pull?pkg=${pkgId}`,
          bundle,
        });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    if (urlPath === '/api/sync/merge' && req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req)) as {
          encoded?: string;
          delta?: IncomingDelta;
        };
        const delta = body.encoded
          ? decodeSyncPayloadServer<IncomingDelta>(body.encoded)
          : body.delta;
        if (!delta) {
          sendJson(res, 400, { ok: false, error: 'Kein Sync-Delta enthalten.' });
          return;
        }
        const summary = mergeMobileDeltaIntoWorkspace(delta);
        sendJson(res, 200, { ok: true, summary });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err) });
      }
      return;
    }

    // Datei-Download des letzten Pakets (Fallback ohne Weiterleitung)
    if (urlPath === '/sync-download' && req.method === 'GET') {
      const pkgId = parsedUrl.searchParams.get('pkg') || 'latest';
      let pkg = preparedPackages.get(pkgId) || preparedPackages.get('latest');
      if (!pkg) {
        const host = req.headers.host || `${getLanIpv4Addresses()[0] || 'localhost'}:5173`;
        const bundle = buildMobileBundle({ pcOrigin: `http://${host}` });
        pkg = {
          encoded: encodeGzipBase64Url(bundle),
          bundle,
          pwaUrl: getConfiguredPwaUrl(),
          pcOrigin: `http://${host}`,
          createdAt: new Date().toISOString(),
        };
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="studyforge-paket.studyforge.json"');
      res.end(JSON.stringify(pkg.bundle, null, 2));
      return;
    }

    // PC -> Handy WLAN-Abholseite (leitet sofort per #import= an die GitHub-Pages-PWA weiter!)
    if (urlPath === '/sync-pull' && req.method === 'GET') {
      const pkgId = parsedUrl.searchParams.get('pkg') || 'latest';
      const syncedFlag = parsedUrl.searchParams.get('synced') === '1';
      const host = req.headers.host || `${getLanIpv4Addresses()[0] || 'localhost'}:5173`;
      let pkg = preparedPackages.get(pkgId) || preparedPackages.get('latest');
      if (!pkg) {
        const bundle = buildMobileBundle({ pcOrigin: `http://${host}` });
        pkg = {
          encoded: encodeGzipBase64Url(bundle),
          bundle,
          pwaUrl: getConfiguredPwaUrl(),
          pcOrigin: `http://${host}`,
          createdAt: new Date().toISOString(),
        };
      }
      const pwaUrl = (pkg.pwaUrl || getConfiguredPwaUrl()).trim().replace(/#.*$/, '');
      const hashParts = [`import=${pkg.encoded}`];
      if (syncedFlag) hashParts.push(`synced=${Date.now()}`);
      const targetUrl = pwaUrl ? `${pwaUrl}#${hashParts.join('&')}` : '';

      const quizCount = pkg.bundle.modules.reduce((acc, m) => acc + (m.quizzes?.length || 0), 0);
      const guideCount = pkg.bundle.modules.reduce((acc, m) => acc + (m.guides?.length || 0), 0);
      const exerciseCount = pkg.bundle.modules.reduce((acc, m) => acc + (m.exercises?.length || 0), 0);

      sendHtml(
        res,
        200,
        `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>StudyForge WLAN-Sync</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#020617;color:#f1f5f9;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
    .card{max-width:420px;width:100%;background:#0f172a;border:1px solid #1e293b;border-radius:18px;padding:24px;text-align:center}
    .btn{display:block;width:100%;box-sizing:border-box;padding:13px 16px;border-radius:12px;text-decoration:none;font-weight:600;font-size:15px;margin-top:12px}
    .primary{background:#4f46e5;color:#fff}
    .secondary{background:#1e293b;color:#cbd5e1;border:1px solid #334155}
    .muted{color:#94a3b8;font-size:13px;line-height:1.5}
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 8px">StudyForge Paket bereit</h2>
    <p class="muted">${quizCount} Quiz(ze) · ${guideCount} Erklärseite(n) · ${exerciseCount} Übung(en) über lokales WLAN geladen (${Math.round(pkg.encoded.length / 1024)} KB komprimiert).</p>
    ${
      targetUrl
        ? `<p class="muted" id="msg">Öffne deine installierte StudyForge-PWA...</p>
           <a class="btn primary" id="go" href="${targetUrl}">Jetzt in StudyForge-App öffnen</a>
           <a class="btn secondary" href="/sync-download?pkg=${encodeURIComponent(pkgId)}">Als Datei herunterladen (Fallback)</a>
           <script>setTimeout(function(){ window.location.replace(${JSON.stringify(targetUrl)}); }, 250);</script>`
        : `<p class="muted">Hinweis: Am PC ist noch keine GitHub-Pages-URL hinterlegt. Du kannst das Paket direkt als Datei herunterladen oder erst die PWA-URL im PC-Sync-Fenster eintragen.</p>
           <a class="btn primary" href="/sync-download?pkg=${encodeURIComponent(pkgId)}">Paket als Datei herunterladen</a>
           <a class="btn secondary" href="/">Lokale Web-App im WLAN öffnen</a>`
    }
  </div>
</body>
</html>`
      );
      return;
    }

    // Handy -> PC WLAN-Empfangsseite (liest #payload=... und merged Same-Origin per POST /api/sync/merge)
    if (urlPath === '/sync-push' && req.method === 'GET') {
      const pwaUrl = getConfiguredPwaUrl();
      sendHtml(
        res,
        200,
        `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>StudyForge – Rück-Sync zum PC</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#020617;color:#f1f5f9;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
    .card{max-width:440px;width:100%;background:#0f172a;border:1px solid #1e293b;border-radius:18px;padding:24px;text-align:center}
    .btn{display:block;width:100%;box-sizing:border-box;padding:13px 16px;border-radius:12px;text-decoration:none;font-weight:600;font-size:15px;margin-top:12px}
    .primary{background:#10b981;color:#022c22}
    .secondary{background:#4f46e5;color:#fff}
    .ghost{background:#1e293b;color:#cbd5e1;border:1px solid #334155}
    .muted{color:#94a3b8;font-size:13px;line-height:1.5}
    .stat{background:#020617;border:1px solid #1e293b;border-radius:12px;padding:12px;margin:14px 0;font-size:14px;color:#e2e8f0}
  </style>
</head>
<body>
  <div class="card">
    <h2 id="title" style="margin:0 0 8px">Synchronisiere mit PC...</h2>
    <p class="muted" id="sub">Führe deinen Bahn-Fortschritt verlustfrei mit data/progress.json &amp; data/discuss.json zusammen.</p>
    <div id="details" class="stat" style="display:none"></div>
    <div id="actions" style="display:none"></div>
  </div>
  <script>
    (async function(){
      const hash = window.location.hash.replace(/^#/, '');
      const params = new URLSearchParams(hash);
      const payload = params.get('payload');
      const retUrl = params.get('return') || ${JSON.stringify(pwaUrl)};
      const titleEl = document.getElementById('title');
      const subEl = document.getElementById('sub');
      const detailsEl = document.getElementById('details');
      const actionsEl = document.getElementById('actions');

      if (!payload) {
        titleEl.textContent = 'Keine Sync-Daten gefunden';
        subEl.textContent = 'Öffne in deiner Handy-App „Mit PC synchronisieren“, um Fortschritt zu übertragen.';
        return;
      }

      try {
        const res = await fetch('/api/sync/merge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ encoded: payload })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Unbekannter Fehler');

        const s = data.summary;
        titleEl.textContent = '✅ Mit PC synchronisiert!';
        subEl.textContent = 'Alle Änderungen wurden sicher in data/progress.json, data/discuss.json und data/flags.json zusammengeführt.';
        detailsEl.style.display = 'block';
        detailsEl.innerHTML =
          '<strong>' + s.newAnswers + '</strong> neue Antworten · ' +
          '<strong>' + (s.newExercises || 0) + '</strong> Übungen · ' +
          '<strong>' + s.newQuizRuns + '</strong> Quiz-Durchläufe<br/>' +
          '<strong>' + s.newDiscuss + '</strong> Besprechen-Markierungen · ' +
          '<strong>' + s.newGuides + '</strong> Erklärseiten · ' +
          '<strong>' + s.newFlags + '</strong> Fehlermeldungen';

        const backLink = retUrl ? (retUrl.replace(/#.*$/, '') + '#synced=' + Date.now()) : '';
        actionsEl.style.display = 'block';
        actionsEl.innerHTML =
          '<a class="btn secondary" href="/sync-pull?pkg=latest&synced=1">Neueste Inhalte vom PC direkt mitnehmen</a>' +
          (backLink ? '<a class="btn primary" href="' + backLink + '">Fertig – zurück zur Handy-App</a>' : '');
      } catch (err) {
        titleEl.textContent = '❌ Sync fehlgeschlagen';
        subEl.textContent = String(err);
      }
    })();
  </script>
</body>
</html>`
      );
      return;
    }

    if (urlPath.startsWith('/content-assets/') && req.method === 'GET') {
      const rel = decodeURIComponent(urlPath.slice('/content-assets/'.length));
      const target = path.resolve(CONTENT_DIR, rel);
      if (!target.startsWith(CONTENT_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
      fs.createReadStream(target).pipe(res);
      return;
    }

    next();
  });
}

function lernplattformLocalApi(): Plugin {
  return {
    name: 'lernplattform-local-api',
    configureServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    closeBundle() {
      // Injiziert automatisch alle gebauten JS/CSS/woff2-Dateien in dist/sw.js für 100 % Offline-PWA!
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const precache: string[] = [
        './',
        './index.html',
        './manifest.webmanifest',
        './icon-192.png',
        './icon-512.png',
        './icon.svg',
      ];
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        for (const f of fs.readdirSync(assetsDir)) {
          // woff2 + js + css precachen (Android Chrome nutzt ausschließlich woff2 für KaTeX)
          if (f.endsWith('.js') || f.endsWith('.css') || f.endsWith('.woff2')) {
            precache.push(`./assets/${f}`);
          }
        }
      }

      const versionTag = `studyforge-pwa-${Date.now().toString(36)}`;
      let swContent = fs.readFileSync(swPath, 'utf-8');
      swContent = swContent
        .replace('__PRECACHE_MANIFEST__', JSON.stringify(precache))
        .replace("'studyforge-pwa-v1'", `'${versionTag}'`);
      fs.writeFileSync(swPath, swContent, 'utf-8');
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: mode === 'pwa' ? './' : '/',
  plugins: [react(), lernplattformLocalApi()],
  server: {
    host: true,
    port: 5173,
  },
}));
