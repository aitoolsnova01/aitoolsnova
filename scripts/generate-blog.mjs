#!/usr/bin/env node
/**
 * AIToolsNova - Daily Auto Blog Generator (Session 5 - Bulletproof)
 * ------------------------------------------------------------------
 * - Generates ONE unique, professional, SEO-optimized blog post per run
 * - Multi-model fallback (openai/gpt-oss-120b → llama-3.3-70b-versatile → openai/gpt-oss-20b)
 * - Retries on transient failures (3x per model)
 * - Robust JSON extraction (balanced-brace, sanitized)
 * - Auto hero image via Pollinations (free, no key)
 * - IndexNow ping so Google/Bing pick up new URL instantly
 * - Never overwrites: uses safe marker-based insertion only
 * - Preserves all AdSense, Google Analytics, meta tags (only ADDS)
 *
 * Env vars (at least ONE AI key required):
 *   GROQ_API_KEY      - free: https://console.groq.com/keys
 *   GEMINI_API_KEY    - free: https://aistudio.google.com/apikey  (used when Groq hits limit)
 *   DEEPSEEK_API_KEY  - https://platform.deepseek.com (used when Groq/Gemini fail)
 * Optional:
 *   GROQ_MODEL / GEMINI_MODEL / INDEXNOW_KEY
 *
 * Run:  node scripts/generate-blog.mjs
 */

import fs from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { existsSync } from 'node:fs';
import crypto from 'node:crypto';
import {
    readKeys, noKeyGuidance, annotate, stepSummary, describeError, PublishError,
    parseJsonLoose, isTransientStatus, fetchWithTimeout, retry as withRetry,
    isoDate, addDays, daysBetween, readLedger, appendLedger, planGaps, publishedDates,
    publishContent, writePublishStatus, visibleWords, isCI, parseArgs, dedupeBy,
    callSiteApi, siteApiAllowed, CONTENT_PATHS, normalizeTitle, dedupeManagedCards,
} from './lib/publish-core.mjs';
import {
    generateGeminiImage, generateUniqueSectionImage, downloadToLocalImage,
    writeBrandedSectionImage, pollinationsUrl, seedFor, duplicateSectionSrc,
} from './lib/section-images.mjs';

const ROOT = path.resolve(process.env.REPO_ROOT || process.cwd());
const BLOG_DIR = path.join(ROOT, 'b
…[1 chars truncated — re-run with head/grep/tail for full output]…
in(BLOG_DIR, 'img'),
                baseName: `${topic.slug}-hero`,
                heading: topic.title,
                slug: topic.slug,
                index: 0,
            });
            heroLocal = { rel: `/blog/img/${name}`, abs: `${SITE_URL}/blog/img/${name}` };
        } catch { /* heroRemote stays in the HTML; localizeBlogHero gets one more chance */ }
        console.warn(`   ⚠️  Hero image step failed (${e.message}) — branded offline fallback used.`);
    }

    console.log(`\n🖼️  Generating ${content.sections.length} unique section images (Gemini → Pollinations → branded fallback)...`);
    // EVERY section gets its own file through the shared chain in
    // lib/section-images.mjs. The chain always succeeds (branded offline card
    // as the last step), so there is never an excuse to wrap/reuse another
    // section's image — that bug shipped 11 posts with 4 identical pictures.
    const sectionLocals = {};
    for (let i = 0; i < content.sections.length; i++) {
        const heading = content.sections[i].h2 || topic.title;
        const baseName = `${topic.slug}-section-${i + 1}`;
        // A file left behind by an earlier interrupted run for THIS section is
        // still unique to it — keep it instead of regenerating.
        const existing = ['jpg', 'jpeg', 'png', 'webp', 'svg']
            .map(ext => `${baseName}.${ext}`)
            .find(f => existsSync(path.join(BLOG_DIR, 'img', f)));
        if (existing) {
            sectionLocals[i] = `/blog/img/${existing}`;
            continue;
        }
        const name = await generateUniqueSectionImage({
            imgDir: path.join(BLOG_DIR, 'img'),
            slug: topic.slug,
            index: i + 1,
            heading,
        });
        sectionLocals[i] = `/blog/img/${name}`;
    }
    // Hard invariant: no two sections may point at the same file.
    {
        const used = Object.values(sectionLocals);
        if (new Set(used).size !== used.length) {
            throw new PublishError('Section image uniqueness invariant violated — refusing to publish duplicate section images.', { code: 'qa-duplicate-images' });
        }
    }
    // Byte-level duplicate guard across the existing blog image library and
    // this post's hero/sections. A different filename is not a different image.
    {
        const imgDir = path.join(BLOG_DIR, 'img');
        const currentNames = new Set([`${topic.slug}-hero.jpg`, ...Object.values(sectionLocals).map(v => path.basename(v))]);
        const seen = new Set();
        for (const file of await fs.readdir(imgDir)) {
            if (!/\.(jpg|jpeg|png|webp)$/i.test(file) || currentNames.has(file)) continue;
            try { seen.add(crypto.createHash('sha256').update(await fs.readFile(path.join(imgDir, file))).digest('hex')); } catch {}
        }
        const candidates = [
            { key: 'hero', rel: heroLocal?.rel, heading: topic.title, index: 0 },
            ...Object.entries(sectionLocals).map(([i, rel]) => ({ key: Number(i), rel, heading: content.sections[Number(i)]?.h2 || topic.title, index: Number(i) + 1 })),
        ];
        for (const item of candidates) {
            if (!item.rel || !item.rel.startsWith('/blog/img/')) continue;
            const abs = path.join(ROOT, item.rel.replace(/^\//, ''));
            let digest = '';
            try { digest = crypto.createHash('sha256').update(await fs.readFile(abs)).digest('hex'); } catch {}
            if (digest && !seen.has(digest)) { seen.add(digest); continue; }
            const base = item.key === 'hero' ? `${topic.slug}-hero-unique` : `${topic.slug}-section-${item.index}-unique`;
            const uniqueName = await writeBrandedSectionImage({ imgDir, baseName: base, heading: item.heading, slug: topic.slug, index: item.index + 100 });
            const replacementRel = `/blog/img/${uniqueName}`;
            if (item.key === 'hero') heroLocal = { rel: replacementRel, abs: `${SITE_URL}${replacementRel}` };
            else sectionLocals[item.key] = replacementRel;
            const replacementDigest = crypto.createHash('sha256').update(await fs.readFile(path.join(imgDir, uniqueName))).digest('hex');
            if (seen.has(replacementDigest)) throw new PublishError('Blog image bytes repeated after fallback; refusing publication.', { code: 'qa-duplicate-images' });
            seen.add(replacementDigest);
        }
    }

    console.log('\n📄 Building HTML file...');
    let finalHtml = buildHtml(topic, content, todayISO, todayHuman, heroLocal, sectionLocals);
    console.log('   🖼️  Localizing hero image (fast + reliable)...');
    finalHtml = await localizeBlogHero(finalHtml);
    const finalPath = path.join(BLOG_DIR, `${topic.slug}.html`);
    await fs.writeFile(finalPath, finalHtml);
    // Final on-disk QA: refuse to leave thin HTML in the repo
    {
        const plain = finalHtml.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ');
        const wc2 = (plain.match(/[A-Za-z0-9']+/g) || []).length;
        if (wc2 < MIN_WORDS) {
            await fs.unlink(finalPath).catch(()=>{});
            throw new PublishError(`Word count QA failed after write (${wc2} words, floor ${MIN_WORDS}). Thin posts are not published.`, { code: 'qa-word-count' });
        }
        console.log(`   ➤ On-disk visible words ~= ${wc2}`);
    }
    // On-disk resource QA: every local /blog/img/* <img> must exist, and every
    // root-relative internal href must map to a real page. Broken images/links
    // are a "low value content" signal for AdSense reviewers and Googlebot, so
    // we repair (or fail loudly) rather than ship a dead page.
    {
        let html2 = await fs.readFile(finalPath, 'utf-8');
        const missingImgs = [...new Set(html2.match(/\/blog\/img\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|svg)/g) || [])]
            .filter(p => !existsSync(path.join(ROOT, p.replace(/^\//, ''))));
        if (missingImgs.length) {
            // Self-heal WITHOUT reuse: write a fresh branded card (carrying the
            // tag's alt/heading text) into every missing slot. Copying the hero
            // or section-1 file here is what used to create duplicate images.
            for (const miss of missingImgs) {
                const escRe = miss.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const altMatch = html2.match(new RegExp(`<img[^>]*src="${escRe}"[^>]*alt="([^"]*)"`, 'i'))
                    || html2.match(new RegExp(`<img[^>]*alt="([^"]*)"[^>]*src="${escRe}"`, 'i'));
                const base = path.basename(miss).replace(/\.(jpg|jpeg|png|webp|svg)$/i, '');
                const secMatch = base.match(/-section-(\d+)$/);
                const name = await writeBrandedSectionImage({
                    imgDir: path.join(BLOG_DIR, 'img'),
                    baseName: base,
                    heading: altMatch ? altMatch[1] : topic.title,
                    slug: topic.slug,
                    index: secMatch ? Number(secMatch[1]) : 0,
                });
                if (name !== path.basename(miss)) {
                    // sharp was unavailable, so the card was saved as .svg even
                    // though the HTML referenced a raster extension — point the
                    // HTML at the file that actually exists.
                    html2 = html2.split(miss).join(miss.slice(0, miss.lastIndexOf('.')) + path.extname(name));
                }
            }
            await fs.writeFile(finalPath, html2);
            console.warn(`   🔧 self-healed ${missingImgs.length} missing image(s) with fresh branded fallbacks (no reuse)`);
        }
        const blogRoutes = new Set(readdirSync(BLOG_DIR).filter(f => f.endsWith('.html')).map(f => '/blog/' + f.slice(0, -5)));
        const toolRoutes = new Set(readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('.html')).map(f => '/tools/' + f.slice(0, -5)));
        const links = [...new Set((html2.match(/href="(\/[a-z0-9/-]+?)"/g) || []).map(h => h.match(/href="([^"]+)"/)[1]))]
            .filter(l => !/\.(jpg|jpeg|png|webp|svg|css|js|ico|xml|txt|json|webmanifest|pdf)$/i.test(l));
        const hardBad = links.filter(l =>
            (l.startsWith('/blog/') && !blogRoutes.has(l)) ||
            (l.startsWith('/tools/') && !toolRoutes.has(l)));
        if (hardBad.length) {
            throw new PublishError(`Internal link QA failed — these routes do not exist: ${hardBad.join(', ')}`, { code: 'qa-bad-links' });
        }
        // Final invariant (same gate verify-publish.mjs applies): no section
        // image may appear twice in the post.
        const dupeSrcs = duplicateSectionSrc(html2);
        if (dupeSrcs.length) {
            throw new PublishError(`Duplicate section images in blog/${topic.slug}.html: ${dupeSrcs.join(', ')} — every section needs its own unique image`, { code: 'qa-duplicate-images' });
        }
    }
    console.log(`   ✅ Written: blog/${topic.slug}.html (${(finalHtml.length/1024).toFixed(1)} KB)`);

    console.log('\n🔗 Updating blogs.html and sitemap.xml...');
    const heroImageName = heroLocal && heroLocal.rel.startsWith('/blog/img/')
        ? path.basename(heroLocal.rel)
        : `${topic.slug}-hero.jpg`;
    await updateBlogsList(topic, content, todayHuman, heroImageName);
    await updateSitemap(topic, todayISO);
    await rebuildFeedBestEffort();

    history.topics.push(topic.title);
    if (history.topics.length > 200) history.topics = history.topics.slice(-200);
    await saveHistory(history);

    console.log('\n📣 Pinging search engines...');
    await pingIndexNow(topic);

    const words = visibleWords(finalHtml);
    console.log(`\n🎉 Created blog/${topic.slug}.html (${words} words) for ${todayISO}`);
    return { slug: topic.slug, title: topic.title, words, date: todayISO };
}

// ---------- Diagnostics-only mode ----------
async function runCheck() {
    const keys = readKeys();
    const today = isoDate();
    const planned = await planGaps(ROOT, { kind: 'blog', days: BACKFILL_WINDOW, max: 10, today });
    const have = await publishedDatesForBlog();
    const newest = have.size ? [...have.keys()].sort().at(-1) : null;
    const lines = [
        '### Blog pipeline check',
        '',
        `| Check | Result |`,
        `|---|---|`,
        `| AI keys visible | ${keys.any ? keys.present.join(', ') : '**none**'} |`,
        `| Site API fallback | ${siteApiAllowed() ? 'enabled' : 'disabled'} |`,
        `| IndexNow key | ${INDEXNOW_KEY ? 'found' : 'not set (optional)'} |`,
        `| Newest post | ${newest || 'none'} (${newest ? daysBetween(newest, today) : '?'} days ago) |`,
        `| Missing days in last ${BACKFILL_WINDOW} | ${planned.gaps.length ? planned.gaps.join(', ') : 'none'} |`,
        `| Quality bar | >= ${MIN_WORDS} words, >= ${MIN_SECTIONS} sections (target ${TARGET_WORDS}) |`,
    ];
    if (!keys.any) {
        lines.push('', `> ⚠️ ${noKeyGuidance(keys.missing)}`);
        annotate('warning', 'Blog pipeline: no AI keys', noKeyGuidance(keys.missing));
    }
    console.log(lines.join('\n'));
    await stepSummary(lines);
    return 0;
}

// ---------- Publish bookkeeping (ledger + live status file) ----------
async function recordAndPublish({ results, pushErr }) {
    const okOnes = results.filter(r => r.ok);
    const covered = results.filter(r => r.ok || r.skipped);
    const firstErr = results.find(r => !r.ok && !r.skipped);
    let pushed = false;
    const selfPublish = !DRY_RUN && process.env.SKIP_AUTO_PUBLISH !== '1' && process.env.NO_PUBLISH !== '1'
        && (isCI() || process.env.FORCE_PUBLISH === '1');
    try {
        await writePublishStatus(ROOT, {
            kind: 'blog',
            ok: covered.length > 0 && !pushErr,
            date: okOnes.at(-1)?.date || isoDate(),
            slug: okOnes.map(r => r.slug).join(','),
            pushed,
            reason: pushErr ? `git push failed: ${describeError(pushErr)}` : (firstErr ? firstErr.error : ''),
        });
    } catch (e) {
        console.warn(`   ⚠️  could not write publish-status.json: ${e.message}`);
    }
    if (selfPublish) {
        try {
            const res = await publishContent({
                root: ROOT,
                include: CONTENT_PATHS.blog,
                message: okOnes.length
                    ? `content(blog): auto-publish ${okOnes.map(r => r.slug).join(', ').slice(0, 70)}`
                    : 'chore(blog): record publish failure status',
            });
            pushed = res.pushed;
            if (res.committed) console.log(`📦 ${pushed ? 'Pushed' : 'Committed'} ${res.files.length} file(s) to main`);
            else if (res.skipped) console.log(`📦 Nothing to commit (${res.skipped})`);
        } catch (err) {
            pushErr = err;
            annotate('error', 'Blog auto-commit failed', describeError(err) + (err.hint ? ` — ${err.hint}` : ''));
        }
    } else {
        console.log('ℹ️  Local run: files are written but not committed (auto-publish runs inside GitHub Actions).');
    }
    return { pushed, pushErr };
}

async function main() {
    console.log('🚀 AIToolsNova - Blog Auto-Publish starting...\n');
    console.log(`🔑 Groq=${readKeys().groq ? 'yes' : 'no'} Gemini=${readKeys().gemini ? 'yes' : 'no'} DeepSeek=${readKeys().deepseek ? 'yes' : 'no'} SiteAPI=${siteApiAllowed() ? 'yes' : 'no'}  DRY_RUN=${DRY_RUN ? 'yes' : 'no'}`);
    if (ARGS.flags.check) return runCheck();

    const dates = await resolveDates();
    if (!dates.length) {
        await stepSummary(['### Blog auto-publish', '', '✅ Already up to date — no missing day in the window, nothing to publish.']);
        console.log('✅ Up to date. Exiting 0.');
        return 0;
    }

    const results = [];
    for (const d of dates) {
        try {
            const r = await publishForDate(d);
            results.push({ ...r, ok: true });
            await appendLedger(ROOT, { kind: 'blog', date: d, slug: r.slug, status: 'ok', words: r.words });
        } catch (err) {
            const reason = describeError(err);
            // A duplicate is NOT a failed day: the day already has content, it
            // just lives at another slug. Record it against the existing post so
            // the gap planner stops re-publishing the same topic every run.
            if (err?.code === 'duplicate-topic') {
                const covered = err.existingKind === 'blog' ? err.existingSlug : '';
                console.log(`♻️  ${d}: ${reason}`);
                results.push({ date: d, ok: false, skipped: true, slug: covered, error: reason, code: 'duplicate-topic' });
                if (covered) {
                    await appendLedger(ROOT, { kind: 'blog', date: d, slug: covered, status: 'ok', reason: 'deduped to the existing post' });
                }
                continue;
            }
            results.push({ date: d, ok: false, error: reason, code: err?.code || 'error' });
            await appendLedger(ROOT, { kind: 'blog', date: d, slug: '', status: 'fail', reason });
            annotate('error', `Blog publish failed for ${d}`, reason + (err?.hint ? ` — ${err.hint}` : ''));
            console.error(`❌ ${d}: ${reason}`);
            if (err instanceof PublishError && (err.code === 'no-ai-key' || err.code === 'bad-args')) break;
        }
    }

    const { pushed, pushErr } = await recordAndPublish({ results, pushErr: null });
    const okOnes = results.filter(r => r.ok);
    await stepSummary([
        '### Blog auto-publish',
        '',
        '| Date | Status | Slug | Words |',
        '|---|---|---|---|',
        ...results.map(r => `| ${r.date} | ${r.ok ? '✅ published' : r.skipped ? '♻️ already published' : '❌ failed'} | ${r.slug || '-'} | ${r.words || '-'}${r.ok ? '' : ` — ${r.error}`.slice(0, 160)} |`),
        '',
        `Pushed to main: ${pushed ? 'yes' : 'no'} · Keys: ${readKeys().present.join(', ') || 'none (site API used)'} · Providers: Groq/Gemini/DeepSeek/site-api chain`,
    ]);

    const skipped = results.filter(r => r.skipped);
    if (!okOnes.length && !skipped.length) {
        const why = results[0]?.error || 'unknown';
        annotate('error', 'No blog published', `${why} (see the run log above; publish-status.json records this)`);
        throw new PublishError(`Blog run published nothing. First error: ${why}`, { code: 'nothing-published' });
    }
    if (pushErr) throw pushErr;
    if (!okOnes.length) {
        console.log(`\n✅ Done: nothing new to publish - ${skipped.length} day(s) already covered by an existing post.`);
        return 0;
    }
    console.log(`\n✅ Done: ${okOnes.length} post(s)${pushed ? ' pushed to main' : ' written locally'}.`);
    return 0;
}

// Records an unrecoverable startup failure so the outage is visible in the repo,
// on the live site (publish-status.json) and in the Actions log - then exits 1.
async function failFast(code, message) {
    annotate('error', `Blog pipeline cannot start (${code})`, message);
    console.error(`❌ ${message}`);
    try {
        await appendLedger(ROOT, { kind: 'blog', date: isoDate(), slug: '', status: 'fail', reason: message, code });
        await writePublishStatus(ROOT, { kind: 'blog', ok: false, reason: `${code}: ${message}`, slug: '', pushed: false });
        if (isCI() && process.env.SKIP_AUTO_PUBLISH !== '1') {
            await publishContent({
                root: ROOT,
                include: ['scripts/publish-log.json', 'publish-status.json'],
                message: `chore(blog): publish failure status (${code})`,
            }).catch(() => {});
        }
    } catch { /* never mask the original error */ }
    process.exit(1);
}

main().then((code) => process.exit(typeof code === 'number' ? code : 0)).catch(async err => {
    console.error('\n❌ FATAL:', describeError(err));
    if (err.stack) console.error(err.stack);
    await stepSummary(['### ❌ Blog auto-publish failed', '', '```', describeError(err), '```',
        ...(err?.hint ? ['', `> ${err.hint}`] : [])]);
    process.exit(1);
});
