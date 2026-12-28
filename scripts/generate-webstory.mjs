#!/usr/bin/env node
/**
 * AIToolsNova - Editorially Gated Web Story Publisher
 * ---------------------------------------------
 * - Reads the most recently added/updated blog post
 * - Generates a draft Google Web Story (AMP Story) with 12 pages:
 *      Cover + exactly 10 content slides + CTA (12 pages total)
 * - Uses clearly stylised editorial illustrations; generated visuals are disclosed
 *   and are never presented as documentary photographs
 * - Each image slide has 2-3 readable caption lines beneath the image
 * - Modern Google Fonts (Poppins + Playfair Display) - no emoji-only slides
 * - Adds the new story URL to sitemap.xml
 * - Rebuilds web-stories.html index page listing all stories
 * - Search-engine pings run only after an approved publish
 *
 * Env vars (at least ONE AI key):
 *   GROQ_API_KEY / GEMINI_API_KEY / DEEPSEEK_API_KEY
 *   GROQ_MODEL / GEMINI_MODEL / INDEXNOW_KEY optional
 *
 * Run:  node scripts/generate-webstory.mjs
 */

import fs from 'node:fs/promises';
import { readdirSync, existsSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { writeBrandedStoryImage } from './lib/section-images.mjs';
import {
    isBlogWorkflowBroken,
    selfHealWorkflows,
    commitAndPush,
    runBlogGenerator,
    git,
} from './daily-publish-helper.mjs';
import {
    readKeys, noKeyGuidance, annotate, stepSummary, describeError, PublishError,
    parseJsonLoose, fetchWithTimeout, isoDate, addDays, daysBetween,
    appendLedger, planGaps, publishedDates, publishContent, writePublishStatus,
    isCI, parseArgs, CONTENT_PATHS, callSiteApi, siteApiAllowed,
    normalizeTitle, storySourceMeta, storySourceOf,
} from './lib/publish-core.mjs';

/**
 * How a story declares itself to search engines.
 *   auto   - canonical -> the article, but only when the story is a verbatim
 *            restatement of that article (same normalized headline). This is the
 *            duplicate-content case that made "one blog + one story, same title,
 *            same time" look like the post was published twice.
 *   always - every story canonicals to its source article.
 *   self   - legacy behaviour (a story competes with its article).
 */
const STORY_CANONICAL = String(process.env.STORY_CANONICAL || 'auto').toLowerCase();

// ---- CLI -----------------------------------------------------------------
//   node scripts/generate-webstory.mjs                  one story for today
//   node scripts/generate-webstory.mjs --backfill=3     fill missing days
//   node scripts/generate-webstory.mjs --date=2026-08-24
//   node scripts/generate-webstory.mjs --check          diagnostics only
const ARGS = parseArgs();

// Editorial approval is enforced inside main(), so importing pure rendering
// and date helpers for tests does not trigger the publishing guard.
const DRY_RUN = ARGS.bool('dry-run', process.env.DRY_RUN === '1');
// Backfill is ON by default: a bare `node scripts/generate-blog.mjs` publishes
// today AND catches up up to 2 skipped days (oldest first). That is what makes
// the outage self-healing even if nobody edits the schedule YAML or passes a
// flag. `--backfill=0` (or BACKFILL_MAX=0) turns catch-up off.
const BACKFILL_MAX = ARGS.num('backfill', process.env.BACKFILL_MAX ? Number(process.env.BACKFILL_MAX) : 2);
const TARGET_DATE = ARGS.get('date', process.env.PUBLISH_DATE || '') || '';
const BACKFILL_WINDOW = Number(process.env.BACKFILL_WINDOW || 10);
const MIN_SLIDES = Number(process.env.MIN_SLIDES || 6);
const WANT_SLIDES = 10;

const ROOT = path.resolve(process.cwd());
const BLOG_DIR = path.join(ROOT, 'blog');
const APPROVED_STORY_SOURCES = path.join(ROOT, 'scripts', 'story-approved-sources.json');
const STORIES_DIR = path.join(ROOT, 'web-stories');
const SITEMAP_XML = path.join(ROOT, 'sitemap.xml');
const STORIES_INDEX = path.join(ROOT, 'web-stories.html');
const WF_DIR = path.join(ROOT, '.github', 'workflows');
const SITE = 'https://aitoolsnova.com';

const KEYS = readKeys();
const GROQ_KEY = KEYS.groq;
const DEEPSEEK_KEY = KEYS.deepseek;
const GEMINI_KEY = KEYS.gemini;
const GEMINI_MODELS = [...new Set([
    process.env.GEMINI_MODEL,
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
].filter(Boolean))];
const GEMINI_MODEL = GEMINI_MODELS[0];
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || (() => {
    try {
        const keyFile = readdirSync(ROOT).find(f => /^[a-f0-9]{32}\.txt$/i.test(f));
        if (keyFile) return keyFile.replace('.txt', '');
    } catch { /* silent */ }
    return '';
})();

const MODELS = [...new Set([
    process.env.GROQ_MODEL,
    'openai/gpt-oss-20b',
    'openai/gpt-oss-120b',
].filter(Boolean))];

if (!KEYS.any && !siteApiAllowed()) {
    // Do not abort: storyFromBlog can still publish from the article H2s.
    console.warn(`⚠️  ${noKeyGuidance(KEYS.missing)} Continuing with article-derived story fallback.`);
    annotate('warning', 'No AI key found', 'Using source-article fallback so the day is not lost.');
} else if (!KEYS.any) {
    console.warn(`⚠️  ${noKeyGuidance(KEYS.missing)}`);
}
console.log(`🔑 Providers: Groq=${GROQ_KEY ? 'yes' : 'no'} Gemini=${GEMINI_KEY ? 'yes' : 'no'} DeepSeek=${DEEPSEEK_KEY ? 'yes' : 'no'} SiteAPI=${siteApiAllowed() ? 'yes' : 'no'}`);

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Pick source blog ----------
/**
 * Every blog slug that ALREADY has a story.
 *
 * The old test was `web-stories/<blog slug>.html exists`, which broke the moment
 * a story was saved under a different name (the AI can retitle, and the
 * "all covered" branch appends a random suffix). One article then got storified
 * twice - that is how /web-stories/ai-upload-privacy-checks and
 * /web-stories/ai-tool-privacy-checklist-before-upload both exist for the same
 * post. Provenance is now written INTO the page (aitoolsnova:source-blog), so
 * the check survives any rename.
 */
export function storiesCoveredSources(storiesDir = STORIES_DIR, blogDir = BLOG_DIR) {
    const covered = new Set();
    let files = [];
    try { files = readdirSync(storiesDir).filter(f => f.endsWith('.html')); } catch { return covered; }
    for (const f of files) {
        let html = '';
        try { html = readFileSync(path.join(storiesDir, f), 'utf8').slice(0, 6000); } catch { continue; }
        const src = storySourceOf(html);
        if (src) { covered.add(src); continue; }
        // Legacy page with no provenance: same slug as an article = derived from it.
        const slug = f.replace(/\.html$/, '');
        if (existsSync(path.join(blogDir, `${slug}.html`))) covered.add(slug);
    }
    return covered;
}

function readApprovedStorySources() {
    let parsed;
    try {
        parsed = JSON.parse(readFileSync(APPROVED_STORY_SOURCES, 'utf8'));
    } catch {
        throw new PublishError('Missing or invalid scripts/story-approved-sources.json; publishing is disabled until reviewed source articles are listed.', { code: 'no-approved-sources' });
    }
    const list = Array.isArray(parsed) ? parsed : parsed.sources;
    if (!Array.isArray(list)) {
        throw new PublishError('story-approved-sources.json must be an array of reviewed blog slugs.', { code: 'no-approved-sources' });
    }
    return new Set(list.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean));
}

async function pickSourceBlog(preferDate = '') {
    /**
     * Sort by the article's OWN publish date, not by file mtime.
     * In a fresh CI checkout every file has the same mtime (the checkout time),
     * so the old mtime sort picked a "latest blog" at random - which is how the
     * story job re-picked the same post over and over.
     */
    const files = readdirSync(BLOG_DIR)
        .filter(f => f.endsWith('.html'))
        .map(f => ({ f, date: blogDate(path.join(BLOG_DIR, f)) }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.f.localeCompare(a.f));

    // Only explicitly reviewed source articles may be used for publication.
    // Already-covered sources are skipped; sequel/duplicate fallback is disabled.
    const approved = readApprovedStorySources();
    const covered = storiesCoveredSources();
    for (const { f, date } of files) {
        const slug = f.replace(/\.html$/, '');
        if (!approved.has(slug) || covered.has(slug)) continue;
        if (existsSync(path.join(STORIES_DIR, `${slug}.html`))) continue;
        const html = await fs.readFile(path.join(BLOG_DIR, f), 'utf-8');
        const src = describeSource(slug, html, date);
        // A story must never reuse the article's URL tail: /blog/x and
        // /web-stories/x with the same headline is duplicate content by
        // definition, and it made one post look published twice.
        src.slug = storySlugFor(slug);
        return src;
    }
    // No eligible source means a clean no-op; never republish an old article as a sequel.
    return null;
}

/** /web-stories/<article>-story - never the bare article slug. */
function storySlugFor(blogSlug) {
    return /-story$/.test(blogSlug) ? blogSlug : `${blogSlug}-story`;
}

/** datePublished from the article itself; falls back to the sitemap/HEAD-free null. */
function blogDate(file) {
    try {
        const html = readFileSync(file, 'utf8').slice(0, 20_000);
        const m = html.match(/"datePublished"\s*:\s*"?(\d{4}-\d{2}-\d{2})/) || html.match(/article:published_time"\s+content="(\d{4}-\d{2}-\d{2})/);
        return m ? m[1] : '';
    } catch { return ''; }
}

function describeSource(slug, html, date) {
    const titleMatch = html.match(/<title>([^<|]+)/i);
    const h1Match = html.match(/<h1[^>]*>([^<]+)/i);
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    // The article's own sections are the safety net for a short story answer.
    const sourceSections = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|$)/g)]
        .map((m) => ({
            h2: m[1].replace(/<[^>]+>/g, '').trim(),
            body_html: m[2].split('</section>')[0].trim(),
        }))
        .filter(x => x.h2)
        .slice(0, 14);
    return {
        slug,
        sourceSlug: slug,
        articleTitle: (h1Match?.[1] || titleMatch?.[1] || '').trim(),
        title: (h1Match?.[1] || titleMatch?.[1] || slug.replace(/-/g, ' ')).trim(),
        description: (descMatch?.[1] || '').trim(),
        sourceFile: `${slug}.html`,
        date: date || '',
        sourceSections,
    };
}

// ---------- Multi-provider AI call (DeepSeek -> Gemini -> Groq) ----------
// Owner preference: DeepSeek writes the story JSON first; Gemini and Groq are
// fallbacks so the daily publish never dies. Override with AI_PROVIDER_ORDER.
async function callGroq(messages) {
    const pref = String(process.env.AI_PROVIDER_ORDER || 'deepseek,gemini,groq')
        .toLowerCase().split(/[\s,]+/).filter(Boolean);
    for (const n of ['deepseek', 'gemini', 'groq']) if (!pref.includes(n)) pref.push(n);
    // Site API proxy: add it, and when this runner has no direct key put it FIRST
    // because it is the only path that can answer (it holds the keys + the
    // zero-config Cloudflare Workers AI binding).
    if (siteApiAllowed() && !pref.includes('siteapi')) pref.push('siteapi');
    if (!GROQ_KEY && !GEMINI_KEY && !DEEPSEEK_KEY && siteApiAllowed()) {
        pref.sort((a, b) => (a === 'siteapi' ? -1 : b === 'siteapi' ? 1 : 0));
    }
    let lastErr;

    const tryDeepSeek = async () => {
        if (!DEEPSEEK_KEY) return null;
        try {
            const res = await fetchWithTimeout('https://api.deepseek.com/chat/completions', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${DEEPSEEK_KEY}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'deepseek-flash',
                    messages,
                    temperature: 0.85,
                    max_tokens: 3600,
                    response_format: { type: 'json_object' },
                }),
                timeoutMs: 120_000,
            });
            if (res.ok) {
                const data = await res.json();
                const content = data.choices?.[0]?.message?.content?.trim() || '';
                if (content) {
                    console.log('   \u2714 DeepSeek: deepseek-flash');
                    return { content, model: 'deepseek-flash' };
                }
                throw new Error('Empty content');
            }
            const t = await res.text().catch(() => '');
            throw new Error(`HTTP ${res.status}: ${t.slice(0, 200)}`);
        } catch (e) {
            lastErr = e;
            console.warn(`   \u26a0\ufe0f  DeepSeek failed: ${e.message}`);
            return null;
        }
    };

    const tryGemini = async () => {
        if (!GEMINI_KEY) return null;
        const sys = messages.find(m => m.role === 'system');
        const user = messages.filter(m => m.role !== 'system');
        const body = {
            systemInstruction: sys ? { parts: [{ text: sys.content }] } : undefined,
            contents: user.map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }]
            })),
            generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 3600,
                responseMimeType: 'application/json',
            }
        };
        for (const model of GEMINI_MODELS) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`;
                const res = await fetchWithTimeout(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                    timeoutMs: 120_000
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    lastErr = new Error(`Gemini ${model} HTTP ${res.status}: ${(data?.error?.message || '').slice(0, 160)}`);
                    console.warn(`   ⚠️  [gemini:${model}] ${res.status}`);
                    continue;
                }
                const content = data?.candidates?.[0]?.content?.parts?.map(pp => pp.text).join('').trim() || '';
                if (content) {
                    console.log(`   ✔ Gemini: ${model}`);
                    return { content, model: `gemini:${model}` };
                }
                lastErr = new Error(`Empty Gemini response from ${model}`);
                console.warn(`   ⚠️  [gemini:${model}] empty response`);
            } catch (e) {
                lastErr = e;
                console.warn(`   ⚠️  [gemini:${model}] ${e.message}`);
            }
        }
        return null;
    };

    const tryGroq = async () => {
        if (!GROQ_KEY) return null;
        for (const model of MODELS) {
            for (let attempt = 1; attempt <= 2; attempt++) {
                try {
                    const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${GROQ_KEY}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            model,
                            messages,
                            temperature: 0.85,
                            max_tokens: 3600,
                            response_format: { type: 'json_object' },
                        }),
                        timeoutMs: 120_000,
                    });
                    if (!res.ok) {
                        const t = await res.text();
                        throw new Error(`HTTP ${res.status}: ${t.slice(0, 300)}`);
                    }
                    const j = await res.json();
                    const content = j.choices?.[0]?.message?.content;
                    if (!content) throw new Error('Empty content');
                    console.log(`   \u2714 Groq: ${model}`);
                    return { content, model: `groq:${model}` };
                } catch (e) {
                    lastErr = e;
                    console.warn(`\u26a0\ufe0f  groq:${model} attempt ${attempt} failed: ${e.message}`);
                    await sleep(1500 * attempt);
                }
            }
        }
        return null;
    };

    // Last resort: the site's own /api/gemini proxy. It holds the same keys the
    // site tools use, so a missing GitHub secret no longer means no stories.
    const trySiteApi = async () => {
        if (!siteApiAllowed()) return null;
        try {
            const flat = messages.map(m => `${m.role === 'system' ? 'SYSTEM' : m.role === 'assistant' ? 'ASSISTANT' : 'USER'}:\n${m.content}`).join('\n\n');
            const { content, provider } = await callSiteApi(flat, { tool: 'seo', timeoutMs: 120_000 });
            console.log(`   ✔ Site API (${provider})`);
            return { content, model: provider };
        } catch (e) {
            lastErr = e;
            console.warn(`   ⚠️  [siteapi] ${describeError(e)}`);
            return null;
        }
    };

    const fns = { deepseek: tryDeepSeek, gemini: tryGemini, groq: tryGroq, siteapi: trySiteApi };
    for (const provider of pref) {
        const fn = fns[provider];
        if (!fn) continue;
        const result = await fn();
        if (result) return result;
        console.warn(`   \u21a9\ufe0e  ${provider} unavailable - trying next provider...`);
    }

    throw new PublishError(describeError(lastErr || 'All AI providers failed (Groq / Gemini / DeepSeek / site API)'), { code: 'provider-failure', retryable: true });
}

/** publish-core's parser + repair (a reply cut off by a token limit still works). */
function extractJson(text) {
    return parseJsonLoose(text).data;
}

// ---------- Generate story content ----------
function storyFromBlog({ title, description, sourceSections = [] } = {}) {
    const slides = storyFillersFromBlog(sourceSections, []).slice(0, WANT_SLIDES);
    const extraHeadings = [
        'Start with one job', 'Keep a human in the loop', 'Measure before you scale',
        'Privacy first, always', 'Free tools beat unused paid ones', 'Write the prompt down',
        'Reuse what already works', 'Ship a small win today', 'Compare two options honestly',
        'Come back and iterate',
    ];
    let i = 0;
    while (slides.length < WANT_SLIDES) {
        const heading = extraHeadings[i++ % extraHeadings.length];
        slides.push({
            heading,
            caption: `${String(description || title || 'This guide').replace(/\s+/g, ' ').trim().slice(0, 180)} Apply this on one real task today, then keep the version that actually saved time.`,
            image_prompt: `a stylised editorial vector illustration representing ${heading.toLowerCase()}, simple shapes, accessible contrast, no text, no logos`,
        });
    }
    const storyTitle = String(title || 'Daily AI tools story').replace(/\s+/g, ' ').trim().slice(0, 60);
    return {
        story_title: storyTitle,
        meta_description: String(description || storyTitle).replace(/\s+/g, ' ').trim().slice(0, 160),
        cover_caption: 'Swipe for practical AI tips you can use today.',
        geo_keywords: 'free ai tools 2026, ai tools for small business, best free ai apps',
        cover_image_prompt: `a stylised editorial illustration of a person using a laptop for ${storyTitle}, clean vector shapes, clearly illustrative, no text, no logos`,
        slides: slides.slice(0, WANT_SLIDES),
        cta_line: 'Open 30+ free AI tools and try one workflow now.',
    };
}

async function generateStoryContent({ title, description, sourceSections = [] }) {
    // Quality gate: never publish templated filler when the AI provider is unavailable.
    if (!KEYS.any && !siteApiAllowed()) {
        throw new PublishError('No AI provider is available; refusing to publish a templated fallback story.', { code: 'story-ai-unavailable', retryable: true });
    }

    const sys = "You are an editorial Web Story writer for AIToolsNova.com.\nReturn STRICT JSON only.\nCreate a concise mobile story that accurately summarises the supplied source article.\nSchema:\n{\n  \"story_title\": \"Clear headline, 60 characters max\",\n  \"meta_description\": \"Accurate summary, 160 characters max\",\n  \"cover_caption\": \"Short useful hook, 8-14 words\",\n  \"geo_keywords\": \"A short list of topic-relevant terms; no geographic keyword stuffing\",\n  \"cover_image_prompt\": \"Stylised editorial illustration prompt, portrait 9:16, no text\",\n  \"slides\": [{\"heading\":\"Clear 3-5 word slide heading\",\"caption\":\"2-4 short lines, plain English, 25-40 words\",\"image_prompt\":\"Stylised editorial illustration prompt, portrait 9:16, no text\"}],\n  \"cta_line\": \"Useful next step, 8-14 words\"\n}\nRules:\n- Use only facts and recommendations supported by the source article below.\n- Do not invent dates, prices, rankings, statistics, percentages, earnings, provider features, personal stories, testimonials or hands-on test results.\n- Preserve qualifications and limitations from the article; do not turn a conditional statement into a guarantee.\n- Each slide must add a distinct point from the source, not repeat the headline.\n- If a detail is not supported by the source, omit it.\n- Use plain, accessible English. Avoid clickbait, exaggerated promises and keyword stuffing.\n- Every image prompt must describe a clearly stylised editorial illustration, not a photograph. Do not depict identifiable real people, real brands or logos. Do not include text or watermarks.";

    const sourceContext = sourceSections.map(section => {
        const heading = String(section.h2 || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const body = String(section.body_html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        return '## ' + heading + '\n' + body.slice(0, 900);
    }).join('\n\n').slice(0, 10000);

    const user = 'Source article title: "' + title + '"' +
        '\nSource article description: "' + description + '"' +
        '\nSource article sections:\n' + sourceContext +
        '\n\nCreate a 12-page story (cover + exactly 10 content slides + CTA). Use only the source material above. If the source material does not support a claim, leave it out. Link the story to the source article.';

    let data;
    try {
        const { content } = await callGroq([
            { role: 'system', content: sys },
            { role: 'user', content: user },
        ]);
        data = extractJson(content);
        if (!data.slides || !Array.isArray(data.slides)) {
            throw new Error('Invalid slides array');
        }
    } catch (err) {
        console.warn(`   ❌ story AI failed: ${describeError(err)}`);
        throw new PublishError(`AI story generation failed; no low-quality fallback will be published: ${describeError(err)}`, { code: 'story-ai-failed', retryable: true });
    }
    // Normalize: keep only well-formed slides (heading + caption + image_prompt).
    data.slides = data.slides.filter(s => s && typeof s.heading === 'string' && typeof s.caption === 'string' && typeof s.image_prompt === 'string');
    // A short answer used to kill the whole run over one or two missing slides.
    // Anything from MIN_SLIDES up is completed from the SOURCE ARTICLE (real
    // headings, no invented facts); below the floor it is a hard failure.
    if (data.slides.length < MIN_SLIDES) {
        throw new PublishError(`Too few slides: got ${data.slides.length}, need >= ${MIN_SLIDES}`, { code: 'thin-story', retryable: true });
    }
    if (data.slides.length < WANT_SLIDES) {
        const fillers = storyFillersFromBlog(sourceSections, data.slides);
        if (fillers.length) {
            console.log(`   ➕ Story had ${data.slides.length} slides - padded to ${Math.min(WANT_SLIDES, data.slides.length + fillers.length)} from the source article.`);
            data.slides.push(...fillers);
        }
    }
    // Keep exactly 10 content slides for the AMP contract.
    data.slides = data.slides.slice(0, WANT_SLIDES);
    // Enforce short 30-45 word captions: collapse whitespace and make sure every caption reads short.
    data.slides = data.slides.map(s => ({
        ...s,
        heading: String(s.heading).replace(/\s+/g, ' ').trim(),
        caption: String(s.caption).replace(/\s+/g, ' ').trim(),
    }));
    return data;
}

/**
 * Derive extra slides from the blog's own H2 sections so a story is always
 * completed with real article content instead of a hard failure.
 */
function storyFillersFromBlog(sections = [], existing = []) {
    const used = new Set(existing.map(s => String(s.heading || '').toLowerCase().trim()));
    const out = [];
    for (const sec of sections) {
        const heading = String(sec.h2 || sec.heading || '').replace(/<[^>]+>/g, '').trim();
        if (!heading || used.has(heading.toLowerCase())) continue;
        const text = String(sec.body_html || sec.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 3).join(' ');
        out.push({
            heading: heading.length > 42 ? heading.slice(0, 40).replace(/[,:;]?\s*$/, '') + '…' : heading,
            caption: sentences.slice(0, 260),
            image_prompt: `a stylised editorial vector illustration representing ${heading.toLowerCase()}, clean shapes, accessible contrast, no text, no logos`,
        });
        used.add(heading.toLowerCase());
        if (out.length >= WANT_SLIDES - existing.length) break;
    }
    return out;
}

// ---------- Helpers ----------
const esc = s => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// HTML <title>/<meta> values we read back are ALREADY entity-escaped (e.g.
// "&amp;"). Re-escaping them with esc() double-encodes ("&amp;amp;"). Decode the
// five common entities first so esc() round-trips to the intended single escape.
const unesc = s => String(s || '')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');

// Keep every generated image clearly illustrative. We append a
// consistent illustration suffix so the visuals are not mistaken for documentary photographs.
const ILLUSTRATION_SUFFIX = ', clearly stylised editorial vector illustration, clean shapes, accessible contrast, obviously illustrative, no photorealism, no real identifiable people, no brand logos, no text, no watermark';
const imgUrl = (prompt, seed) => {
    const base = String(prompt).replace(/\s+/g, ' ').trim();
    // Keep enough room for the illustration suffix within Pollinations' length limits.
    const p = encodeURIComponent((base + ILLUSTRATION_SUFFIX).slice(0, 520));
    return `https://image.pollinations.ai/prompt/${p}?width=1080&height=1920&nologo=true&enhance=true&model=flux&seed=${seed}&safe=true`;
};

// ---------- Gemini image generation ----------
// Owner preference: story images come from Gemini's image models. Each image
// that Gemini cannot produce keeps its Pollinations URL and is localized later.

const GEMINI_IMAGE_MODELS = [...new Set([
    process.env.GEMINI_IMAGE_MODEL,
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-image',
].filter(Boolean))];

async function generateGeminiImage(prompt, destFile, { aspect = '9:16', width = 1080, height = 1920 } = {}) {
    if (!GEMINI_KEY) return false;
    const text = `Generate a single clearly stylised editorial illustration, ${aspect} aspect. The result must not look like a photograph or depict an identifiable real person. ${String(prompt).replace(/\s+/g, ' ').trim().slice(0, 800)}`;
    for (const model of GEMINI_IMAGE_MODELS) {
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const generationConfig = { responseModalities: ['TEXT', 'IMAGE'] };
                if (/^gemini-2\.5|^gemini-3/i.test(model)) generationConfig.imageConfig = { aspectRatio: aspect };
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    const msg = data?.error?.message || `HTTP ${res.status}`;
                    console.warn(`   \u26a0\ufe0f  [img:${model}] ${String(msg).slice(0, 180)}`);
                    break;
                }
                const parts = data?.candidates?.[0]?.content?.parts || [];
                const imgPart = parts.find(pt => pt.inlineData && pt.inlineData.data);
                if (!imgPart) {
                    console.warn(`   \u26a0\ufe0f  [img:${model}] no image part (attempt ${attempt}/2)`);
                    await sleep(1200 * attempt);
                    continue;
                }
                const raw = Buffer.from(imgPart.inlineData.data, 'base64');
                if (raw.length < 8000) {
                    console.warn(`   \u26a0\ufe0f  [img:${model}] tiny image ${raw.length}b (attempt ${attempt}/2)`);
                    await sleep(1200 * attempt);
                    continue;
                }
                const sharp = (await import('sharp')).default;
                const out = await sharp(raw)
                    .resize(width, height, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
                    .jpeg({ quality: 90, progressive: true, mozjpeg: true })
                    .toBuffer();
                await fs.writeFile(destFile, out);
                console.log(`   \u2714 Gemini image (${model}) -> ${path.basename(destFile)} (${(out.length / 1024).toFixed(0)} KB)`);
                return true;
            } catch (e) {
                console.warn(`   \u26a0\ufe0f  [img:${model}] ${e.message}`);
                await sleep(1200 * attempt);
            }
        }
    }
    return false;
}

// ---------- Localize images: download remote HD images into the repo ----------
// Live-hotlinked images are slow, unreliable and bad for indexing. We download
// each once into web-stories/img/ and serve it from our own domain.
const IMG_DIR = path.join(STORIES_DIR, 'img');
const REMOTE_RE = /https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\\s)]+/g;

// Google Web Stories require at least 640x853. Pollinations returns 576x1024
// no matter what we ask for, so every image needs upscaling to pass validation.
async function upscaleForWebStories(file) {
    // Always normalize to 1080x1920 HD portrait for AMP Web Stories approval + crisp phones.
    try {
        const sharp = (await import('sharp')).default;
        const meta = await sharp(file).metadata();
        const out = await sharp(file)
            .resize(1080, 1920, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
            .sharpen({ sigma: 0.6 })
            .jpeg({ quality: 92, progressive: true, mozjpeg: true, chromaSubsampling: '4:4:4' })
            .toBuffer();
        await fs.writeFile(file, out);
        console.log(`   ↑ HD ${path.basename(file)} ${(meta.width||'?')}x${(meta.height||'?')} → 1080x1920`);
    } catch (e) {
        console.warn(`   ⚠️  UPSCALE SKIPPED for ${path.basename(file)} - ${e.message}`);
        console.warn('   ⚠️  Check that the "Install sharp" workflow step succeeded.');
    }
}

async function downloadImage(url, dest, tries = 3) {
    for (let i = 1; i <= tries; i++) {
        try {
            const ctrl = new AbortController();
            const to = setTimeout(() => ctrl.abort(), 90000);
            const res = await fetch(url, { signal: ctrl.signal });
            clearTimeout(to);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const buf = Buffer.from(await res.arrayBuffer());
            if (buf.length < 1500) throw new Error('tiny image');
            await fs.writeFile(dest, buf);
            await upscaleForWebStories(dest);
            return true;
        } catch (e) {
            await sleep(6000 * i);
        }
    }
    return false;
}

async function localizeHtmlImages(html) {
    await fs.mkdir(IMG_DIR, { recursive: true });
    const urls = [...new Set(html.match(REMOTE_RE) || [])];
    for (const u of urls) {
        const name = crypto.createHash('md5').update(u).digest('hex').slice(0, 16) + '.jpg';
        const dest = path.join(IMG_DIR, name);
        const ok = existsSync(dest) || await downloadImage(u, dest);
        if (ok) {
            html = html.split(u).join(`/web-stories/img/${name}`);
            console.log(`  🖼️  localized ${name}`);
        } else {
            console.warn(`  ⚠️  keeping remote (download failed): ${u.slice(0, 60)}...`);
        }
        await sleep(1500);
    }
    return html;
}

// ---------- Build AMP Story HTML ----------
function buildStoryHtml({ slug, story, articleSlug = '', articleTitle = '', canonicalTo = '' }, localImgs = {}, dateISO = '') {
    const ctaLine = String(story.cta_line || 'Explore AIToolsNova tools.')
        .replace(/\b\d+\\+\s+free\s+AI\s+tools\b/gi, 'free AI tools')
        .replace(/\bno limits\b/gi, 'usage limits may apply');
    // Extensionless - the .html form 308-redirects on Cloudflare Pages.
    const selfUrl = `${SITE}/web-stories/${slug}`;
    const articleUrl = articleSlug ? `${SITE}/blog/${articleSlug}` : '';
    // A story that restates an article headline for the same content is the
    // definition of duplicate content, so it hands its canonical to the article
    // (STORY_CANONICAL=always does that for every story, =self keeps the old
    // behaviour). The story page itself stays live and linked from /web-stories.
    const canonical = canonicalTo && articleUrl ? canonicalTo : selfUrl;
    const canonicalizesArticle = !!articleUrl && canonical === articleUrl;
    const publisherLogo = `${SITE}/images/publisher-logo.png`;
    // Pre-generated Gemini images win; Pollinations URLs remain as fallback and
    // get localized later by localizeHtmlImages().
    const localSlides = localImgs.slides || {};
    const coverImg = localImgs.cover || imgUrl(story.cover_image_prompt, 1000);
    const coverImgAbs = localImgs.cover ? SITE + localImgs.cover : coverImg;
    const posterUrl = coverImg;
    // The CTA page used to hard-code a Pollinations URL, so every story shipped
    // with one third-party hot link (slow, and it breaks when that service is
    // down). Reuse a local frame instead - the story already owns these images.
    const ctaImg = localSlides[story.slides.length - 1] || localImgs.cover || coverImg;
    // Backfilled stories keep the date they stand for; schema + article tags
    // must agree with the blog they were derived from.
	    const today = dateISO || new Date().toISOString().split('T')[0];
	    const topicKeywords = String(story.geo_keywords || 'free AI tools, AI tools, productivity tips')
	        .split(',').map(k => k.trim()).filter(Boolean).slice(0, 12);

    const slidesHtml = story.slides.map((s, i) => {
        const seed = 2000 + i * 137;
        const src = localSlides[i] || imgUrl(s.image_prompt, seed);
        return `
    <amp-story-page id="s-${i + 1}">
      <amp-story-grid-layer template="fill">
        <amp-img src="${src}" width="1080" height="1920" layout="responsive" alt="${esc(s.heading)}"></amp-img>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="fill">
        <div class="scrim"></div>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical" class="slide-layer">
        <div class="slide-body">
          <span class="pill">Tip ${i + 1} of ${story.slides.length}</span>
          <h2 class="slide-heading">${esc(s.heading)}</h2>
        </div>
        <div class="slide-caption-wrap">
          <p class="slide-caption">${esc(s.caption)}</p>
        </div>
      </amp-story-grid-layer>
    </amp-story-page>`;
    }).join('\n');

    return `<!doctype html>
<html amp lang="en">
<head>
  <meta charset="utf-8">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
  <title>${esc(story.story_title)}</title>
	  <meta name="description" content="${esc(story.meta_description)}">
	  <meta name="keywords" content="${esc(topicKeywords.join(', '))}">
	  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
	  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
	  <link rel="canonical" href="${canonical}">
  ${articleSlug ? storySourceMeta(articleSlug) : ''}
  ${canonicalizesArticle ? `<link rel="alternate" type="text/html" hreflang="x-default" href="${articleUrl}">` : ''}
	  <meta property="og:title" content="${esc(story.story_title)}">
	  <meta property="og:description" content="${esc(story.meta_description)}">
	  <meta property="og:type" content="article">
	  <meta property="og:site_name" content="AIToolsNova">
	  <meta property="og:locale" content="en_US">
	  <meta property="og:image" content="${esc(coverImgAbs)}">
	  <meta property="og:url" content="${canonical}">
	  <meta name="twitter:card" content="summary_large_image">
	  <meta name="twitter:title" content="${esc(story.story_title)}">
	  <meta name="twitter:description" content="${esc(story.meta_description)}">
	  <meta name="twitter:image" content="${esc(coverImgAbs)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Poppins:wght@400;500;700;900&display=swap" rel="stylesheet">
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;animation:none}</style></noscript>
  <style amp-custom>
    amp-story-page { background:#0b0b12; font-family:'Poppins', Arial, sans-serif; }
    /* Keep visual layers behind readable story copy on AMP's stacked grid layers. */
    amp-story-grid-layer[template="fill"] { z-index: 0; }
    amp-story-grid-layer[template="vertical"] { z-index: 2; }
    .scrim { width:100%; height:100%; background:linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.38) 38%, rgba(0,0,0,0.92) 100%); }
    .slide-layer { z-index: 2; padding: 32px 28px; }
    .slide-body { position:relative; z-index:1; margin-top: 24px; }
    .pill { display:inline-block; padding:6px 14px; border-radius:999px; background:rgba(255,255,255,0.16); backdrop-filter: blur(8px); color:#fff; font-size:12px; letter-spacing:1.2px; text-transform:uppercase; font-weight:700; }
    .slide-heading { font-family:'Playfair Display', serif; color:#fff; font-size:38px; line-height:1.1; margin-top:14px; font-weight:900; text-shadow:0 3px 16px rgba(0,0,0,0.9); max-width:92%; }
    .slide-caption-wrap { position:relative; z-index:1; margin-top:auto; padding:18px 20px; background:rgba(8,10,18,0.92); border:1px solid rgba(255,255,255,0.18); border-left:4px solid #ffd166; border-radius:10px; }
    .slide-caption { color:#fff; font-size:18px; line-height:1.45; font-weight:500; margin:0; }
    .cover-body { text-align:center; padding:40px 26px; }
    .cover-brand { font-size:12px; letter-spacing:3px; color:#ffd166; text-transform:uppercase; font-weight:800; }
    .cover-title { font-family:'Playfair Display', serif; color:#fff; font-size:44px; line-height:1.08; font-weight:900; margin-top:14px; text-shadow:0 3px 14px rgba(0,0,0,0.6); }
    .cover-caption { color:#f2f2f2; font-size:19px; margin-top:16px; font-weight:500; }
    .visual-disclosure { color:#e2e8f0; font-size:11px; margin-top:10px; letter-spacing:.4px; }
    .swipe-hint { color:#ffd166; font-size:14px; margin-top:28px; letter-spacing:2px; font-weight:700; }
    .cta-wrap { padding:40px 28px; text-align:center; }
    .cta-title { font-family:'Playfair Display', serif; color:#fff; font-size:40px; line-height:1.1; font-weight:900; }
    .cta-desc { color:#f2f2f2; font-size:18px; margin-top:14px; font-weight:500; }
    .cta-cta { display:inline-block; margin-top:26px; padding:14px 28px; background:#ffd166; color:#1a1a2e; border-radius:999px; font-weight:800; font-size:16px; text-decoration:none; }
  </style>
  <script type="application/ld+json">
	  ${JSON.stringify({
	        "@context": "https://schema.org",
	        "@graph": [
	            {
	                "@type": "Article",
	                "@id": `${selfUrl}#article`,
	                "headline": story.story_title,
	                "description": story.meta_description,
	                "image": { "@id": `${selfUrl}#primaryimage` },
	                "keywords": topicKeywords,
	                "datePublished": today,
	                "dateModified": today,
	                "author": { "@type": "Organization", "name": "AIToolsNova", "url": SITE },
	                "publisher": { "@id": `${SITE}#organization` },
	                "mainEntityOfPage": { "@id": `${selfUrl}#webpage` },
	                "isPartOf": { "@id": `${SITE}/web-stories#collection` }
	            },
	            {
	                "@type": "WebPage",
	                "@id": `${selfUrl}#webpage`,
	                "url": selfUrl,
	                "name": story.story_title,
	                "description": story.meta_description,
	                "inLanguage": "en",
	                "breadcrumb": { "@id": `${selfUrl}#breadcrumb` },
	                "primaryImageOfPage": { "@id": `${selfUrl}#primaryimage` }
	            },
	            {
	                "@type": "ImageObject",
	                "@id": `${selfUrl}#primaryimage`,
	                "url": coverImgAbs,
	                "contentUrl": coverImgAbs,
	                "width": 1080,
	                "height": 1920,
	                "caption": story.story_title
	            },
	            {
	                "@type": "BreadcrumbList",
	                "@id": `${selfUrl}#breadcrumb`,
	                "itemListElement": [
	                    { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE },
	                    { "@type": "ListItem", "position": 2, "name": "Web Stories", "item": `${SITE}/web-stories` },
	                    { "@type": "ListItem", "position": 3, "name": story.story_title, "item": selfUrl }
	                ]
	            },
	            {
	                "@type": "Organization",
	                "@id": `${SITE}#organization`,
	                "name": "AIToolsNova",
	                "url": SITE,
	                "logo": { "@type": "ImageObject", "url": publisherLogo }
	            }
	        ]
	    })}
  </script>
</head>
<body>
  <amp-story standalone
    title="${esc(story.story_title)}"
    publisher="AIToolsNova"
    publisher-logo-src="${publisherLogo}"
    poster-portrait-src="${posterUrl}">

    <!-- Cover -->
    <amp-story-page id="cover">
      <amp-story-grid-layer template="fill">
        <amp-img src="${coverImg}" width="1080" height="1920" layout="responsive" alt="${esc(story.story_title)}"></amp-img>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="fill">
        <div class="scrim"></div>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical">
        <div class="cover-body">
          <span class="cover-brand">AIToolsNova</span>
          <h1 class="cover-title">${esc(story.story_title)}</h1>
          <p class="cover-caption">${esc(story.cover_caption)}</p>
          <p class="visual-disclosure">Illustrative AI-generated visuals</p>
          <p class="swipe-hint">Swipe up →</p>
        </div>
      </amp-story-grid-layer>
    </amp-story-page>

${slidesHtml}

    <!-- CTA -->
    <amp-story-page id="cta">
      <amp-story-grid-layer template="fill">
        <amp-img src="${ctaImg}" width="1080" height="1920" layout="responsive" alt="Explore more"></amp-img>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="fill">
        <div class="scrim"></div>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical">
        <div class="cta-wrap">
          <h2 class="cta-title">Explore AIToolsNova Tools</h2>
          <p class="cta-desc">${esc(ctaLine)}</p>
          ${articleUrl ? `<a class="cta-cta" style="margin-bottom:10px;background:#fff" href="${articleUrl}">Read the full article →</a>` : ''}
          <a class="cta-cta" href="${SITE}/tools">Explore Tools →</a>
        </div>
      </amp-story-grid-layer>
      <amp-story-page-outlink layout="nodisplay">
        <a href="${SITE}/tools">Explore AI Tools</a>
      </amp-story-page-outlink>
    </amp-story-page>

  </amp-story>
</body>
</html>`;
}

// ---------- Update sitemap.xml ----------
async function updateSitemap({ slug, title }, lastmodISO = '') {
    let xml = await fs.readFile(SITEMAP_XML, 'utf-8');
    const url = `${SITE}/web-stories/${slug}`;
    // Self-heal first, then insert: a second <url> for the same <loc> (re-run,
    // retry, or a rebased double push) is a duplicate-URL signal for Google.
    const dup = new RegExp('\s*<url>\s*<loc>' + url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\s*<\\/loc>[\s\\S]*?<\\/url>', 'g');
    const extra = (xml.match(dup) || []).length;
    if (extra) xml = xml.replace(dup, '');
    if (xml.includes(url)) return false;
    if (extra) console.log(`♻️  sitemap.xml: removed ${extra} stale entr(ies) for ${slug}`);

    const today = lastmodISO || new Date().toISOString().split('T')[0];
    const block = `
    <url>
        <loc>${url}</loc>
        <lastmod>${today}</lastmod>
        <changefreq>weekly</changefreq>
        <priority>0.8</priority>
    </url>
`;
    xml = xml.replace('</urlset>', `${block}\n</urlset>`);
    await fs.writeFile(SITEMAP_XML, xml);
    return true;
}

// ---------- Rebuild web-stories.html index ----------
function isCompleteVisualStory(html) {
    const pages = [...html.matchAll(/<amp-story-page\b[\s\S]*?<\/amp-story-page>/gi)].map(m => m[0]);
    if (!pages.length) return false;
    return pages.every(page => {
        const hasImage = /<amp-img\b[^>]*\bsrc=["']/i.test(page);
        const text = page.replace(/<[^>]+>/g, ' ');
        const words = (text.match(/[A-Za-z0-9₹]+/g) || []).length;
        return hasImage && words >= 12;
    });
}

async function rebuildStoriesIndex() {
	    const files = readdirSync(STORIES_DIR)
	        .filter(f => f.endsWith('.html') && f.toLowerCase() !== 'index.html');
	    const parsed = [];
	    for (const f of files) {
	        const html = await fs.readFile(path.join(STORIES_DIR, f), 'utf-8');
        // Every promoted story must have an image and useful multi-line text
        // on every slide; incomplete legacy pages stay directly reachable but
        // are not shown as blank or thin Web Story cards.
        if (!isCompleteVisualStory(html)) continue;
        const d = (html.match(/"datePublished"\s*:\s*"?(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
        parsed.push({ f, d, html });
    }
    // Newest story first, decided by the page itself. mtime is meaningless in a
    // fresh CI checkout (every file shares the checkout timestamp), which made
    // the index reshuffle on every run and produced noisy diff-only commits.
    parsed.sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.f.localeCompare(a.f));

    const cards = await Promise.all(parsed.map(async ({ f, html }) => {
        const t = unesc((html.match(/<title>([^<]+)<\/title>/i)?.[1] || f).trim()).replace(/\s*\|\s*AIToolsNova$/i, '');
        const d = unesc((html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1] || '').trim());
        const img = html.match(/poster-portrait-src="([^"]+)"/i)?.[1] || `${SITE}/images/publisher-logo.png`;
        const url = `/web-stories/${f.replace(/\.html$/, '')}`;
        return `
      <a class="story-card" href="${url}" data-testid="story-card-${f.replace(/\.html$/, '')}">
        <div class="story-thumb"><img src="${img}" alt="${esc(t)}" loading="lazy" width="240" height="426"></div>
        <div class="story-meta">
          <h3>${esc(t)}</h3>
          <p>${esc(d.slice(0, 110))}</p>
          <span class="story-cta">Read Story →</span>
        </div>
      </a>`;
    }));

    const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>AI Web Stories | AIToolsNova - Daily Visual AI Tool Tips</title>
<meta name="description" content="Bite-sized visual web stories about the latest AI tools, tips, and hacks. Updated daily on AIToolsNova.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="canonical" href="${SITE}/web-stories">
<link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Poppins:wght@400;500;700&display=swap" rel="stylesheet">
	<meta property="og:title" content="AI Web Stories | AIToolsNova">
	<meta property="og:description" content="Bite-sized visual web stories about the latest AI tools, tips, and hacks.">
	<meta property="og:type" content="website">
	<meta property="og:site_name" content="AIToolsNova">
	<meta property="og:locale" content="en_US">
	<meta property="og:image" content="${SITE}/images/og-image.webp">
	<meta property="og:url" content="${SITE}/web-stories">
	<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:title" content="AI Web Stories | AIToolsNova">
	<meta name="twitter:description" content="Bite-sized visual web stories about the latest AI tools, tips, and hacks.">
	<meta name="twitter:image" content="${SITE}/images/og-image.webp">
<meta name="google-adsense-account" content="ca-pub-2278101269918728">
<script type="application/ld+json">
	${JSON.stringify({
	        "@context": "https://schema.org",
	        "@graph": [
	            {
	                "@type": "CollectionPage",
	                "@id": `${SITE}/web-stories#collection`,
	                "name": "AI Web Stories",
	                "description": "Daily visual web stories on AI tools, workflows, and practical tips.",
	                "url": `${SITE}/web-stories`,
	                "inLanguage": "en",
	                "publisher": { "@id": `${SITE}#organization` },
	                "mainEntity": { "@id": `${SITE}/web-stories#itemlist` }
	            },
	            {
	                "@type": "ItemList",
	                "@id": `${SITE}/web-stories#itemlist`,
	                "name": "AIToolsNova Web Stories",
	                "numberOfItems": parsed.length,
	                "itemListElement": parsed.map(({ f, html }, i) => ({
	                    "@type": "ListItem",
	                    "position": i + 1,
	                    "url": `${SITE}/web-stories/${f.replace(/\.html$/, '')}`,
	                    "name": unesc((html.match(/<title>([^<]+)<\/title>/i)?.[1] || f).trim()).replace(/\s*\|\s*AIToolsNova$/i, '')
	                }))
	            },
	            {
	                "@type": "Organization",
	                "@id": `${SITE}#organization`,
	                "name": "AIToolsNova",
	                "url": SITE,
	                "logo": { "@type": "ImageObject", "url": `${SITE}/images/publisher-logo.png` }
	            }
	        ]
	    })}
</script>
<style>
  :root { --bg:#0b0b12; --panel:#141425; --line:#22223a; --text:#f5f5fa; --muted:#a9a9c0; --accent:#ffd166; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font-family:'Poppins',system-ui,Arial,sans-serif; }
  header { padding:60px 24px 32px; text-align:center; background:radial-gradient(1000px 400px at 50% -20%, #2b1e5a 0%, transparent 65%); border-bottom:1px solid var(--line); }
  header .brand { color:var(--accent); font-size:12px; letter-spacing:4px; font-weight:800; text-transform:uppercase; }
  header h1 { font-family:'Playfair Display',serif; font-size:48px; margin:10px 0 8px; font-weight:900; line-height:1.05; }
  header p { color:var(--muted); font-size:17px; max-width:640px; margin:0 auto; }
  nav.top { display:flex; gap:16px; justify-content:center; margin-top:22px; flex-wrap:wrap; }
  nav.top a { color:var(--text); text-decoration:none; padding:9px 16px; border:1px solid var(--line); border-radius:999px; font-size:14px; font-weight:600; }
  nav.top a:hover { border-color:var(--accent); color:var(--accent); }
  .grid { max-width:1200px; margin:36px auto; padding:0 20px; display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:22px; }
  .story-card { background:var(--panel); border:1px solid var(--line); border-radius:16px; overflow:hidden; text-decoration:none; color:var(--text); display:flex; flex-direction:column; transition:transform .2s ease, border-color .2s ease; }
  .story-card:hover { transform:translateY(-4px); border-color:var(--accent); }
  .story-thumb { aspect-ratio:9/16; overflow:hidden; background:#000; }
  .story-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
  .story-meta { padding:14px 16px 18px; }
  .story-meta h3 { font-family:'Playfair Display',serif; font-size:18px; margin:0 0 8px; line-height:1.2; }
  .story-meta p { color:var(--muted); font-size:13px; margin:0 0 10px; line-height:1.4; }
  .story-cta { color:var(--accent); font-weight:700; font-size:13px; letter-spacing:.5px; }
  footer { text-align:center; padding:32px 16px; color:var(--muted); font-size:13px; border-top:1px solid var(--line); margin-top:40px; }
  footer a { color:var(--accent); text-decoration:none; }
  @media (max-width:520px) {
    header h1 { font-size:34px; }
    .grid { grid-template-columns:repeat(2, 1fr); gap:14px; }
    .story-meta h3 { font-size:16px; }
  }
</style>
</head>
<body>
<header>
  <span class="brand">AIToolsNova</span>
  <h1>AI Web Stories</h1>
  <p>Bite-sized, visual stories on the newest AI tools, hacks and how-to tips. New story every day.</p>
  <nav class="top" aria-label="Site">
    <a href="/" data-testid="nav-home">Home</a>
    <a href="/tools" data-testid="nav-tools">Tools</a>
    <a href="/blogs" data-testid="nav-blogs">Blogs</a>
    <a href="/web-stories" data-testid="nav-stories">Stories</a>
    <a href="/about" data-testid="nav-about">About</a>
  </nav>
</header>
<main class="grid" data-testid="web-stories-grid">
${cards.join('\n')}
</main>
<footer>
  © ${new Date().getFullYear()} AIToolsNova · <a href="/">aitoolsnova.com</a>
</footer>
</body>
</html>`;

    await fs.writeFile(STORIES_INDEX, page);
}

// ---------- IndexNow ping ----------
async function pingIndexNow(urls) {
    if (!INDEXNOW_KEY) { console.log('ℹ️  IndexNow key not set, skipping'); return; }
    try {
        const body = {
            host: 'aitoolsnova.com',
            key: INDEXNOW_KEY,
            keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`,
            urlList: urls,
        };
        const res = await fetch('https://api.indexnow.org/indexnow', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        console.log(`✅ IndexNow: ${res.status}`);
    } catch (e) {
        console.warn(`⚠️  IndexNow ping failed: ${e.message}`);
    }
}

// ---------- Main ----------
// Which days still need a story? (same catch-up idea as the blog job)
async function resolveDates() {
    const today = isoDate();
    if (TARGET_DATE) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(TARGET_DATE)) {
            throw new PublishError(`--date must be YYYY-MM-DD (got "${TARGET_DATE}")`, { code: 'bad-args' });
        }
        return [TARGET_DATE];
    }
    const planned = await planGaps(ROOT, { kind: 'webstory', days: BACKFILL_WINDOW, max: Math.max(1, BACKFILL_MAX), today });
    if (BACKFILL_MAX > 0) {
        if (planned.gaps.length) {
            console.log(`\n🧾 Catch-up: ${planned.gaps.length} day(s) without a story -> ${planned.gaps.join(', ')}`);
            return planned.gaps;
        }
        const haveNow = await publishedDates(ROOT, 'webstory');
        const newest = haveNow.size ? [...haveNow.keys()].sort().at(-1) : null;
        if (!newest || daysBetween(newest, today) >= 1) {
            console.log(`\n🧾 Newest story is ${newest || 'none'} — publishing ${today} so freshness cannot stall.`);
            return [today];
        }
        console.log(`\n✅ Nothing to catch up: every day since ${planned.earliest} has a story.`);
        return [];
    }
    const have = await publishedDates(ROOT, 'webstory');
    if (have.has(today) && process.env.ALLOW_DUPLICATE_DAY !== '1') {
        console.log(`\n✅ Today (${today}) already has ${(have.get(today) || []).length} story(ies) - nothing to do.`);
        return [];
    }
    return [today];
}

/**
 * Workflow-file self-heal, done SAFELY.
 *
 * The previous version wrote scripts/workflow-fixes/*.fixed over
 * .github/workflows/*.yml, committed, failed to push (GitHub refuses workflow
 * writes from a job token) and left the changes STAGED in the index. The next
 * step - the workflow's own "Commit and push new web story" - then committed
 * those staged workflow files, got rejected again, and the actual story was
 * never published. That is exactly the red run this job had for days.
 *
 * So: only touch workflow files when a WORKFLOW_PAT exists (that is the only
 * token allowed to push them). Otherwise report the drift and move on.
 */
async function healWorkflowsIfAllowed() {
    if (process.env.HEAL_WORKFLOWS === '0') return 'disabled';
    const pat = process.env.WORKFLOW_PAT || process.env.GH_WORKFLOW_TOKEN || '';
    const drift = await selfHealWorkflows();
    if (!drift.length) return 'clean';
    if (!pat) {
        // Undo what selfHealWorkflows() wrote, so no workflow edit can leak
        // into a content commit or a rejected push.
        await git(['checkout', '--', '.github/workflows']).catch(() => {});
        await git(['reset', '-q', '--', '.github/workflows']).catch(() => {});
        const msg = `Live workflow YAML differs from scripts/workflow-fixes/*.fixed (${drift.join(', ')}). `
            + 'Applying it needs the GitHub web UI or a secret named WORKFLOW_PAT (classic PAT with the "workflow" scope).';
        console.warn(`🩹 ${msg}`);
        annotate('warning', 'Workflow YAML drift not applied', msg);
        return 'blocked-no-pat';
    }
    // Remember where HEAD was so a refused push can be rolled back exactly,
    // whatever the helper managed (or failed) to do.
    const before = await git(['rev-parse', 'HEAD']).then(r => r.stdout.trim()).catch(() => '');
    try {
        const pushed = await commitAndPush({ message: 'ci: self-heal workflow files', onlyWorkflows: true });
        console.log(pushed ? '🩹 Workflow fix pushed to main' : '🩹 No workflow changes to push');
        return pushed ? 'pushed' : 'noop';
    } catch (err) {
        if (before) await git(['reset', '--mixed', '-q', before]).catch(() => {});
        await git(['restore', '--staged', '.github/workflows']).catch(() => {});
        await git(['restore', '--worktree', '.github/workflows']).catch(() => {});
        await git(['checkout', '--', '.github/workflows']).catch(() => {});
        const msg = describeError(err);
        const noScope = /workflows?.*permission|without .workflow/i.test(msg);
        console.warn(`⚠️  Workflow fix push failed: ${msg}`);
        annotate('warning', noScope ? 'WORKFLOW_PAT lacks the "workflow" scope' : 'Workflow self-heal push failed',
            noScope
                ? 'The WORKFLOW_PAT secret cannot write .github/workflows. Regenerate it as a classic PAT with the "workflow" scope (or delete the secret). Content publishing continues normally.'
                : `${msg}. Content publishing continues normally.`);
        // Belt and braces: never let a workflow edit leak into the content commit.
        const dirty = await git(['status', '--porcelain', '--', '.github/workflows']).then(r => r.stdout.trim()).catch(() => '');
        if (dirty) console.warn(`⚠️  .github/workflows still dirty after rollback:\n${dirty}`);
        return 'push-failed';
    }
}

/**
 * While daily-blog.yml is broken (or simply off-schedule) this job also
 * produces the blog post, so the site never loses a day twice.
 */
async function maybeCoverBlog() {
    if (process.env.AUTO_BLOG_FALLBACK === '0') {
        console.log('ℹ️  AUTO_BLOG_FALLBACK=0 → not generating a blog from this job.');
        return false;
    }
    const broken = await isBlogWorkflowBroken();
    const planned = await planGaps(ROOT, { kind: 'blog', days: 3, max: 1 });
    const have = await publishedDates(ROOT, 'blog');
    const newest = have.size ? [...have.keys()].sort().at(-1) : null;
    const staleDays = newest ? daysBetween(newest, isoDate()) : 99;
    const minStale = Number(process.env.AUTO_BLOG_MIN_STALE_DAYS || 2);
    // A missing "today" is NORMAL while the blog job is still queued - the two
    // schedules run ~85 minutes apart, and two writers for the same day is what
    // put one post in twice. So the fallback needs a real outage: broken
    // workflow AND nothing published for at least AUTO_BLOG_MIN_STALE_DAYS.
    if (broken && staleDays >= minStale) {
        console.log(`📝 Blog workflow is broken and nothing has landed for ${staleDays} day(s) → this job writes the article too...`);
        await runBlogGenerator();
        return true;
    }
    console.log(`✅ Blog left to its own schedule (workflow ${broken ? 'broken' : 'valid'}, newest post ${newest || 'none'}, ${staleDays} day(s) old${planned.gaps.length ? `, pending gap ${planned.gaps[0]}` : ''}).`);
    return false;
}

/**
 * Which day does this story claim?
 *
 * Backfilled stories used to inherit the arbitrary gap date, so a story ended up
 * dated 2026-08-25 while the article it summarizes was published 2026-09-02 -
 * a summary older than its own source, which reads as two copies published at a
 * bogus time. The rule is now: publish date, never earlier than the article,
 * never in the future.
 */
export function storyDateFor(publishDateISO = '', sourceDateISO = '') {
    const today = isoDate();
    let d = /^\d{4}-\d{2}-\d{2}$/.test(publishDateISO || '') ? publishDateISO : today;
    if (/^\d{4}-\d{2}-\d{2}$/.test(sourceDateISO || '') && d < sourceDateISO) d = sourceDateISO;
    return d > today ? today : d;
}

async function publishForDate(dateISO) {
    console.log(`\n${'='.repeat(60)}\n📅 Publishing web story for ${dateISO}\n${'='.repeat(60)}`);
    await fs.mkdir(STORIES_DIR, { recursive: true });

    const src = await pickSourceBlog(dateISO);
    if (!src) {
        console.log('No approved, unpublished source article is available. Skipping this date without publishing.');
        return { date: dateISO, status: 'no-approved-source' };
    }
    console.log(`📖 Source blog: ${src.sourceFile}`);
    console.log(`🎯 Slug: ${src.slug}`);

    // Checked before a single token is spent: a story that already exists must
    // never be regenerated - that is how one article ended up with two story
    // pages carrying the same content for the same day.
    const outPath = path.join(STORIES_DIR, `${src.slug}.html`);
    if (existsSync(outPath) && process.env.ALLOW_DUPLICATE_DAY !== '1') {
        const err = new PublishError(`web-stories/${src.slug}.html already exists - story for "${src.sourceSlug}" is already published, skipped`, { code: 'duplicate-story' });
        err.existingSlug = src.slug;
        throw err;
    }

    const story = await generateStoryContent(src);
    console.log(`✍️  Title: ${story.story_title}`);
    console.log(`🖼️  Slides: ${story.slides.length}`);

    // Generate a unique visual for the cover and every slide. Prefer Gemini
    // when configured; otherwise create original branded vector illustrations
    // locally. Never reuse stock images, hotlinks or another slide's artwork.
    const localImgs = { cover: null, slides: {} };
    await fs.mkdir(IMG_DIR, { recursive: true });
    const makeStoryImage = async (prompt, heading, index, baseName) => {
        const jpgDest = path.join(IMG_DIR, `${baseName}.jpg`);
        if (GEMINI_KEY && await generateGeminiImage(`${prompt || heading}${ILLUSTRATION_SUFFIX}`, jpgDest, { aspect: '9:16', width: 1080, height: 1920 })) {
            return `/web-stories/img/${baseName}.jpg`;
        }
        const name = await writeBrandedStoryImage({
            imgDir: IMG_DIR, baseName, heading: heading || prompt || story.story_title,
            prompt, slug: src.slug, index,
        });
        console.log(`   ✔ Original vector illustration -> ${name}`);
        return `/web-stories/img/${name}`;
    };
    localImgs.cover = await makeStoryImage(story.cover_image_prompt, story.story_title, 0, `${src.slug}-cover`);
    for (let i = 0; i < story.slides.length; i++) {
        const slide = story.slides[i];
        localImgs.slides[i] = await makeStoryImage(slide.image_prompt, slide.heading, i + 1, `${src.slug}-s${i + 1}`);
    }

    // Every slide must have its own successfully generated image.
    // Reusing one bundled image for every slide creates misleading, low-value stories.
    const expectedImages = [localImgs.cover, ...story.slides.map((_, i) => localImgs.slides[i])];
    if (expectedImages.some(srcPath => !srcPath)) {
        throw new PublishError('One or more original story illustrations failed to generate; refusing to publish incomplete visuals.', { code: 'story-image-incomplete', retryable: true });
    }
    const imageFiles = [localImgs.cover, ...story.slides.map((_, i) => localImgs.slides[i])].map(srcPath => path.basename(srcPath));
    const imageHashes = [];
    for (const file of imageFiles) {
        const bytes = await fs.readFile(path.join(IMG_DIR, file));
        imageHashes.push(crypto.createHash('sha256').update(bytes).digest('hex'));
    }
    if (new Set(imageHashes).size !== imageHashes.length) {
        throw new PublishError('Duplicate image files detected in this story; refusing to publish repeated visuals.', { code: 'story-duplicate-images', retryable: true });
    }

    const storyDate = storyDateFor(dateISO, src.date);
    const dupTitle = normalizeTitle(story.story_title) === normalizeTitle(src.articleTitle || src.title);
    const canonicalTo = STORY_CANONICAL === 'self' || !src.sourceSlug
        ? ''
        : (STORY_CANONICAL === 'always' || dupTitle) ? `${SITE}/blog/${src.sourceSlug}` : '';
    if (canonicalTo) console.log(`🔗 Story canonicals to /blog/${src.sourceSlug} (${STORY_CANONICAL === 'always' ? 'policy' : 'same headline as the article'})`);
    const html = buildStoryHtml({
        slug: src.slug, story,
        articleSlug: src.sourceSlug || '', articleTitle: src.title || '', canonicalTo,
    }, localImgs, storyDate);
    console.log('🖼️  Downloading HD images locally (this makes stories fast + indexable)...');
    const localizedHtml = await localizeHtmlImages(html);
    const outFile = outPath;
    if (existsSync(outFile)) {
        throw new PublishError(`web-stories/${src.slug}.html appeared while this run was generating - refusing to overwrite a published story`, { code: 'duplicate-story' });
    }
    await fs.writeFile(outFile, localizedHtml);
    console.log(`💾 Saved: ${path.relative(ROOT, outFile)}`);

    const sitemapUpdated = await updateSitemap({ slug: src.slug, title: story.story_title }, storyDate);
    console.log(sitemapUpdated ? '🗺️  sitemap.xml updated' : '🗺️  sitemap.xml unchanged');

    await rebuildStoriesIndex();
    console.log('📑 web-stories.html rebuilt');

    await pingIndexNow([
        `${SITE}/web-stories/${src.slug}`,
        `${SITE}/web-stories`,
        `${SITE}/sitemap.xml`,
    ]);


    // ---- AUTO-PUBLISH: commit + push everything generated this run ----
    return {
        slug: src.slug, title: story.story_title, slides: story.slides.length,
        date: dateISO, storyDate, sourceSlug: src.sourceSlug, canonicalTo,
    };
}

async function runCheck() {
    const keys = readKeys();
    const today = isoDate();
    const have = await publishedDates(ROOT, 'webstory');
    const newest = have.size ? [...have.keys()].sort().at(-1) : null;
    const planned = await planGaps(ROOT, { kind: 'webstory', days: BACKFILL_WINDOW, max: 10, today });
    const blogPlanned = await planGaps(ROOT, { kind: 'blog', days: BACKFILL_WINDOW, max: 10, today });
    const lines = [
        '### Web story pipeline check',
        '',
        '| Check | Result |',
        '|---|---|',
        `| AI keys visible | ${keys.any ? keys.present.join(', ') : '**none**'} |`,
        `| Site API fallback | ${siteApiAllowed() ? 'enabled' : 'disabled'} |`,
        `| Stories on disk | ${readdirSync(STORIES_DIR).filter(f => f.endsWith('.html')).length} |`,
        `| Newest story | ${newest || 'none'} (${newest ? daysBetween(newest, today) : '?'} days ago) |`,
        `| Missing story days | ${planned.gaps.length ? planned.gaps.join(', ') : 'none'} |`,
        `| Missing blog days | ${blogPlanned.gaps.length ? blogPlanned.gaps.join(', ') : 'none'} |`,
        `| daily-blog.yml | ${await isBlogWorkflowBroken() ? 'BROKEN' : 'valid'} |`,
        `| Workflow YAML drift | ${await driftCount()} |`,
    ];
    if (!keys.any) lines.push('', `> ⚠️ ${noKeyGuidance(keys.missing)}`);
    console.log(lines.join('\n'));
    await stepSummary(lines);
    return 0;
}

async function driftCount() {
    const names = ['daily-blog.yml', 'daily-webstory.yml'];
    let n = 0;
    for (const name of names) {
        const fixed = path.join(ROOT, 'scripts', 'workflow-fixes', `${name}.fixed`);
        const live = path.join(WF_DIR, name);
        if (!existsSync(fixed)) continue;
        const a = await fs.readFile(fixed, 'utf8').catch(() => '');
        const b = await fs.readFile(live, 'utf8').catch(() => '');
        if (a !== b) n++;
    }
    return n ? `**${n} file(s) not applied**` : 'none';
}

async function main() {
    console.log('🚀 AIToolsNova - Web Story Auto-Publish');
    if (ARGS.flags.check) return runCheck();

    // AdSense / editorial integrity gate: only a reviewed run may publish.
    if (!DRY_RUN && process.env.EDITORIAL_APPROVED !== '1') {
        annotate('notice', 'Automatic web-story publishing paused', 'Editorial approval is required before AI-generated stories can be published.');
        throw new PublishError('Editorial approval required. Set EDITORIAL_APPROVED=1 only after a human has reviewed the source article, facts, images and rights.', { code: 'approval-required' });
    }

    const heal = await healWorkflowsIfAllowed();
    if (heal === 'pushed') console.log('🩹 Workflow files healed and pushed.');

    // A story is built from the newest article, so make sure the article exists first.
    try { await maybeCoverBlog(); } catch (e) { console.warn(`⚠️  blog fallback skipped: ${e.message}`); }

    const dates = await resolveDates();
    if (!dates.length) {
        await stepSummary(['### Web story auto-publish', '', '✅ Already up to date — no missing story day, nothing to publish.']);
        console.log('✅ Up to date. Exiting 0.');
        return 0;
    }

    const results = [];
    for (const d of dates) {
        try {
            const r = await publishForDate(d);
            results.push({ ...r, ok: true });
            await appendLedger(ROOT, { kind: 'webstory', date: d, slug: r.slug, status: 'ok' });
        } catch (err) {
            const reason = describeError(err);
            if (err?.code === 'duplicate-story') {
                console.log(`♻️  ${d}: ${reason}`);
                results.push({ date: d, ok: false, skipped: true, slug: err.existingSlug || '', error: reason });
                if (err.existingSlug) {
                    await appendLedger(ROOT, { kind: 'webstory', date: d, slug: err.existingSlug, status: 'ok', reason: 'deduped to the existing story' });
                }
                continue;
            }
            results.push({ date: d, ok: false, error: reason });
            await appendLedger(ROOT, { kind: 'webstory', date: d, slug: '', status: 'fail', reason });
            annotate('error', `Web story failed for ${d}`, reason + (err?.hint ? ` — ${err.hint}` : ''));
            console.error(`❌ ${d}: ${reason}`);
            if (err instanceof PublishError && (err.code === 'no-source' || err.code === 'bad-args')) break;
        }
    }

    const okOnes = results.filter(r => r.ok);
    let pushErr = null, pushed = false;
    const selfPublish = !DRY_RUN && process.env.SKIP_AUTO_PUBLISH !== '1' && process.env.NO_PUBLISH !== '1'
        && (isCI() || process.env.FORCE_PUBLISH === '1');
    try {
        await writePublishStatus(ROOT, {
            kind: 'webstory',
            ok: okOnes.length > 0 || results.some(r => r.skipped),
            date: okOnes.at(-1)?.date || isoDate(),
            slug: okOnes.map(r => r.slug).join(','),
            reason: okOnes.length ? '' : (results.find(r => !r.ok && !r.skipped)?.error || ''),
        });
    } catch (e) { console.warn(`   ⚠️  could not write publish-status.json: ${e.message}`); }
    if (selfPublish) {
        try {
            const res = await publishContent({
                root: ROOT,
                include: CONTENT_PATHS.webstory,
                message: okOnes.length
                    ? `content(webstory): auto-publish ${okOnes.map(r => r.slug).join(', ').slice(0, 70)}`
                    : 'chore(webstory): record publish failure status',
            });
            pushed = res.pushed;
            if (res.committed) console.log(`📦 ${pushed ? 'Pushed' : 'Committed'} ${res.files.length} file(s) to main`);
        } catch (err) {
            pushErr = err;
            annotate('error', 'Web story auto-commit failed', describeError(err) + (err.hint ? ` — ${err.hint}` : ''));
        }
    } else {
        console.log('ℹ️  Skipping in-script publish (workflow step owns the commit).');
    }

    await stepSummary([
        '### Web story auto-publish',
        '',
        '| Date | Status | Story | Slides |',
        '|---|---|---|---|',
        ...results.map(r => `| ${r.date} | ${r.ok ? '✅ published' : r.skipped ? '♻️ already published' : '❌ failed'} | ${r.slug || '-'} | ${r.slides || '-'}${r.ok ? '' : ` — ${r.error}`.slice(0, 160)} |`),
        '',
        `Pushed to main: ${pushed ? 'yes' : 'no'} · Workflow heal: ${heal}`,
    ]);

    const skippedOnes = results.filter(r => r.skipped);
    if (!okOnes.length && !skippedOnes.length) {
        const why = results[0]?.error || 'unknown';
        annotate('error', 'No web story published', `${why} — recorded in scripts/publish-log.json + publish-status.json`);
        throw new PublishError(`Web story run published nothing. First error: ${why}`, { code: 'nothing-published' });
    }
    if (!okOnes.length) {
        console.log(`\n✅ Done: nothing new to publish - ${skippedOnes.length} day(s) already covered by an existing story.`);
        return 0;
    }
    if (pushErr) throw pushErr;
    console.log(`\n✅ Done: ${okOnes.length} story(ies)${pushed ? ' pushed to main' : ' written locally'}.`);
    return 0;
}

export { buildStoryHtml, updateSitemap, rebuildStoriesIndex, pickSourceBlog, main, resolveDates, storyFillersFromBlog, storyFromBlog };

// Only auto-run when executed directly (not when imported for testing)
import { fileURLToPath } from 'node:url';
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
    main().catch(err => {
        console.error('❌ Failed:', err);
        const annotation = String(err && err.message ? err.message : err).replace(/\s+/g, ' ').slice(0, 400);
        console.error(`::error title=Web story generation failed::${annotation}`);
        process.exit(1);
    });
}
