#!/usr/bin/env node
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../tools/data-fixer.html', import.meta.url), 'utf8');
const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
const refs = new Set([...html.matchAll(/\$\(['"]([^'"]+)['"]\)/g)].map(m => m[1]));
for (const id of refs) assert(ids.has(id), 'missing DOM element: ' + id);

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.equal(scripts.length, 1, 'expected one inline application script');
new Function(scripts[0]);

const parseStart = scripts[0].indexOf('function parseCSV(');
const parseEnd = scripts[0].indexOf('\nfunction detect(', parseStart);
assert(parseStart >= 0 && parseEnd > parseStart, 'CSV parser function not found');
const parseCSV = new Function(scripts[0].slice(parseStart, parseEnd) + '; return parseCSV;')();
assert.deepEqual(parseCSV('name,notes\nA,"hello, world"\nB,"said ""yes"""', ','), [
  ['name', 'notes'], ['A', 'hello, world'], ['B', 'said "yes"'],
]);
assert.throws(() => parseCSV('name,notes\nA,"unfinished', ','), /unclosed quoted field/);

const escMatch = scripts[0].match(/function esc\(v\)\{[^\n]+\}/);
assert(escMatch, 'CSV export escaping function missing');
const esc = new Function(escMatch[0] + '; return esc;')();
assert.equal(esc('=1+1'), '"\'=1+1"');
assert.equal(esc('plain, text'), '"plain, text"');
assert(html.includes("replace(/^\\uFEFF/"), 'CSV UTF-8 BOM removal missing');
assert(html.includes("const width=Math.max(0,...rows.map(r=>r.length))"), 'ragged CSV columns are not preserved');
assert(html.includes("XLSX.read(await file.arrayBuffer()"), 'Excel import missing');
assert(html.includes('File is over 25 MB'), 'file size guard missing');

console.log('Data Fixer checks passed: DOM references, script syntax, quoted CSV parsing, malformed CSV rejection, formula-safe export, BOM handling, ragged rows, Excel import and size guard.');
