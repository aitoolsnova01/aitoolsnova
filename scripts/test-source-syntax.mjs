#!/usr/bin/env node
/**
 * Syntax-check every server/API and automation source file without executing it.
 * This catches broken edits in Pages Functions and publishing scripts before merge.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'aitoolsnova-syntax-'));
const ROOTS = ['functions', 'scripts', 'js'];
const SKIP = new Set(['node_modules', '.git', '.wrangler', 'dist', 'coverage']);
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) walk(path.join(dir, entry.name));
    } else if (entry.isFile() && /\.(?:mjs|js)$/i.test(entry.name)) {
      files.push(path.join(dir, entry.name));
    }
  }
}

for (const rel of ROOTS) {
  const dir = path.join(ROOT, rel);
  if (fs.existsSync(dir)) walk(dir);
}
for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (entry.isFile() && /\\.js$/i.test(entry.name)) files.push(path.join(ROOT, entry.name));
}

const failures = [];
for (let i = 0; i < files.length; i++) {
  const file = files[i];
  const tempFile = path.join(TEMP, `source-${i}.mjs`);
  fs.copyFileSync(file, tempFile);
  try {
    execFileSync(process.execPath, ['--check', tempFile], { stdio: 'pipe' });
  } catch (error) {
    failures.push({
      file: path.relative(ROOT, file),
      detail: error.stderr ? error.stderr.toString() : error.message,
    });
  }
}

try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch {}

if (failures.length) {
  console.error('Server and automation JavaScript syntax check failed:');
  for (const failure of failures) {
    console.error('\n' + failure.file);
    console.error(failure.detail);
  }
  process.exit(1);
}
console.log(`Server and automation syntax check passed: ${files.length} files checked.`);
