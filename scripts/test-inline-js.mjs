#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMP = path.join(os.tmpdir(), 'aitoolsnova-inline-js-' + process.pid);
fs.mkdirSync(TEMP, { recursive: true });
const SKIP = new Set(['node_modules', '.git', '.wrangler', 'dist', 'coverage', '.next']);
const htmlFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) walk(path.join(dir, entry.name));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      htmlFiles.push(path.join(dir, entry.name));
    }
  }
}
walk(ROOT);

let checked = 0;
const failures = [];
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let index = 0;
  for (const match of scripts) {
    const attrs = match[1] || '';
    const source = match[2] || '';
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/type\s*=\s*["'](?:application\/ld\+json|application\/json|text\/template|text\/plain)["']/i.test(attrs)) continue;
    if (/type\s*=\s*["'](?!text\/javascript|application\/javascript|module)[^"']+["']/i.test(attrs)) continue;
    const js = source.replace(/^\s*<!--/, '').replace(/-->\s*$/, '');
    if (!js.trim()) continue;
    const tempFile = path.join(TEMP, 'inline-' + checked + '-' + index + '.mjs');
    fs.writeFileSync(tempFile, js);
    try {
      execFileSync(process.execPath, ['--check', tempFile], { stdio: 'pipe' });
      checked++;
    } catch (error) {
      const detail = error.stderr ? error.stderr.toString() : error.message;
      failures.push({ file: path.relative(ROOT, file), script: index, detail });
    }
    index++;
  }
}
try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch {}

if (failures.length) {
  console.error('Inline JavaScript syntax audit failed:');
  for (const failure of failures) {
    console.error('\n' + failure.file + ' (inline script ' + failure.script + ')');
    console.error(failure.detail);
  }
  process.exit(1);
}
console.log('Inline JavaScript syntax audit passed: ' + checked + ' scripts checked across ' + htmlFiles.length + ' HTML pages.');
