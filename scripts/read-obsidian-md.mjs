#!/usr/bin/env node
/**
 * Liest eine Markdown-Datei aus dem konfigurierten Obsidian Semester-1-Ordner (Read-Only)
 * und entfernt eingebettete Base64-Bilder (data:image/...), um bis zu 99% Kontext-Tokens zu sparen.
 *
 * Aufruf: node scripts/read-obsidian-md.mjs "ET1/MD/Kapitel 2.md"
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf-8'));
const VAULT_SEMESTER = path.resolve(config.materials.obsidianSemesterPath);

const relArg = process.argv[2];
if (!relArg) {
  console.error('Nutzung: node scripts/read-obsidian-md.mjs "<relativer-pfad-ab-Semester-1>"');
  process.exit(1);
}

const target = path.resolve(VAULT_SEMESTER, relArg);
if (!target.startsWith(VAULT_SEMESTER)) {
  console.error('Zugriff verweigert: Pfad liegt außerhalb des Semester-1-Ordners.');
  process.exit(1);
}
if (!target.toLowerCase().endsWith('.md')) {
  console.error('MD-First-Schutz: Dieses Hilfsskript liest nur .md-Dateien.');
  process.exit(1);
}

const raw = fs.readFileSync(target, 'utf-8');
const cleaned = raw
  .replace(/!\[([^\]]*)\]\(data:image\/[^)]+\)/g, '[Eingebettetes Bild: $1]')
  .replace(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=\r\n]+/g, '[Base64-Bild entfernt]');

console.log(cleaned);
