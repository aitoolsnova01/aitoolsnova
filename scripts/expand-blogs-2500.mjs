#!/usr/bin/env node
// AIToolsNova blog expansion (sir ki demand: ~2500 words per blog)
// - Har blog ke existing H2 sections parhta hai, LLM se topic-specific gehre
//   naye sections mangta hai (duplicate angles mana hai), page mein insert
//   karta hai, aur 2500 words tak repeat karta hai (max passes).
// - Idempotent: pehle se expanded blogs dobara touch nahi hote.
// Usage: manus-node scripts/expand-blogs-2500.mjs [--only=slug,slug] [--limit=N] [--target=2500]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BLOG_DIR = path.join(ROOT, 'blog');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find(x => x.startsWith(k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const TARGET = Number(opt('--target', '2500'));
const LIMIT = Number(opt('--limit', '0'));
const ONLY = opt('--only', '').split(',').map(s => s.trim()).filter(Boolean);
const MODEL = process.env.EXPAND_MODEL || 'gpt-6.1-sol';

const { LlmClient, messageText } = await import(pathToFileURL('/home/ubuntu/skills/builtin-llm-models/lib/llm.mjs').href);
const llm = new LlmClient({ timeoutMs: 240000, maxRetries: 2 });

function visibleWords(html) {
  const x = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
  return (x.replace(/<[^>]+>/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
}
function h2s(html) {
  return [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
}
function titleOf(html, slug) {
  const m = html.match(/<title>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/<[^>]+>/g, '').replace(/\s*\|\s*AIToolsNova\s*$/i, '').trim() : slug.replace(/-/g, ' ');
}

async function askSections(title, existing, need) {
  const prompt = `You are expanding an existing article titled "${title}" on AIToolsNova.

Sections already in the article (do NOT repeat these angles):
${existing.map(h => '- ' + h).join('\n')}

Write ${need} ADDITIONAL sections that go deeper on this specific topic.
Each section must contain 200-260 words of concrete, practical detail: real
trade-offs, numbers, named situations, step sequences, or checklists. No
filler, no restating the intro, no generic advice that would fit any article.
Do not invent prices, statistics or product claims; keep claims conditional
where facts can change. Plain, accessible English.

Return ONLY JSON:
{"sections":[{"h2":"...","body_html":"<p>...</p><p>...</p>"}]}
HTML allowed: p ul ol li strong em h3.`;
  const resp = await llm.chat({
    model: MODEL,
    messages: [{ role: 'user', content: prompt }],
    max_completion_tokens: 4000,
    reasoning: { effort: 'low' },
  });
  const text = messageText(resp);
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('LLM returned no JSON');
  return JSON.parse(m[0]).sections || [];
}

function insertBeforeConclusion(html, sectionsHtml) {
  const m = html.match(/<h2[^>]*>\s*Conclusion/i);
  if (m) return html.slice(0, m.index) + sectionsHtml + '\n' + html.slice(m.index);
  if (html.includes('</article>')) return html.replace('</article>', sectionsHtml + '\n</article>');
  if (html.includes('</main>')) return html.replace('</main>', sectionsHtml + '\n</main>');
  return html.replace('</body>', sectionsHtml + '\n</body>');
}

const files = fs.readdirSync(BLOG_DIR).filter(f => f.endsWith('.html') && f !== 'index.html')
  .filter(f => !ONLY.length || ONLY.includes(f.replace(/\.html$/, '')))
  .sort();
let done = 0, skipped = 0, failed = 0;

for (const file of files) {
  if (LIMIT && done >= LIMIT) break;
  const slug = file.replace(/\.html$/, '');
  const p = path.join(BLOG_DIR, file);
  let html = fs.readFileSync(p, 'utf8');
  let wc = visibleWords(html);
  if (wc >= TARGET) { skipped++; console.log(`SKIP ${slug}: ${wc} words already >= ${TARGET}`); continue; }
  const title = titleOf(html, slug);
  console.log(`\nEXPAND ${slug}: ${wc} -> target ${TARGET}`);
  let passes = 0;
  while (wc < TARGET && passes < 5) {
    passes++;
    const need = Math.max(2, Math.ceil((TARGET - wc + 150) / 230));
    try {
      const secs = await askSections(title, h2s(html), need);
      const seen = new Set(h2s(html).map(h => h.toLowerCase().trim()));
      const fresh = secs.filter(s => s && s.h2 && s.body_html && !seen.has(String(s.h2).toLowerCase().trim()));
      if (!fresh.length) { console.log(`  pass ${passes}: no fresh sections, stopping`); break; }
      const block = fresh.map(s => `<section class="blog-section">\n<h2>${s.h2.replace(/</g, '&lt;')}</h2>\n${s.body_html}\n</section>`).join('\n');
      html = insertBeforeConclusion(html, block);
      const nw = visibleWords(html);
      console.log(`  pass ${passes}: +${fresh.length} sections, ${wc} -> ${nw} words`);
      wc = nw;
    } catch (e) {
      console.error(`  pass ${passes} FAILED: ${e.message}`);
      if (e.fatal) { console.error('FATAL LLM error — stopping batch.'); process.exit(1); }
      break;
    }
  }
  fs.writeFileSync(p, html);
  done++;
  console.log(`DONE ${slug}: ${wc} words`);
}
console.log(`\nSummary: expanded ${done}, skipped ${skipped}, failed ${failed}, target ${TARGET}`);
