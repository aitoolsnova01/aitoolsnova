#!/usr/bin/env node
/**
 * AIToolsNova - Daily Web Story Auto Generator
 * ---------------------------------------------
 * - Reads the most recently added/updated blog post
 * - Generates a Google Web Story (AMP Story) with 12 pages:
 *      Cover + exactly 10 content slides + CTA (12 pages total)
 * - Uses HD portrait images from Pollinations.ai (free, no key), forced
 *   photorealistic so they read as real photos, not AI renders
 * - Each image slide has 2-3 readable caption lines beneath the image
 * - Modern Google Fonts (Poppins + Playfair Display) - no emoji-only slides
 * - Adds the new story URL to sitemap.xml
 * - Rebuilds web-stories.html index page listing all stories
 * - Pings Google/Bing sitemap + IndexNow so search engines discover it fast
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
 *            same time" look
…[1 chars truncated — re-run with head/grep/tail for full output]…
 (!pat) {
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

    // Generate every slide image with Gemini first (photorealistic, owned by
    // us, no hot-linking). Anything Gemini cannot produce keeps its Pollinations
    // URL and gets localized later by localizeHtmlImages().
    const localImgs = { cover: null, slides: {} };
    if (GEMINI_KEY) {
        console.log('🎨 Generating story images with Gemini AI (fallback: Pollinations)...');
        await fs.mkdir(IMG_DIR, { recursive: true });
        const coverDest = path.join(IMG_DIR, `${src.slug}-cover.jpg`);
        if (await generateGeminiImage(`${story.cover_image_prompt || story.story_title}${PHOTO_SUFFIX}`, coverDest, { aspect: '9:16', width: 1080, height: 1920 })) {
            localImgs.cover = `/web-stories/img/${src.slug}-cover.jpg`;
        }
        for (let i = 0; i < story.slides.length; i++) {
            const s = story.slides[i];
            const dest = path.join(IMG_DIR, `${src.slug}-s${i + 1}.jpg`);
            if (await generateGeminiImage(`${s.image_prompt || s.heading}${PHOTO_SUFFIX}`, dest, { aspect: '9:16', width: 1080, height: 1920 })) {
                localImgs.slides[i] = `/web-stories/img/${src.slug}-s${i + 1}.jpg`;
            }
            await sleep(1200);
        }
    }
    // Every story frame gets a distinct local asset. Never copy one bundled
    // photo across slides: unique filenames alone do not make images unique.
    if (!localImgs.cover) localImgs.cover = await writeStoryFallback({ title: story.story_title, heading: story.cover_caption || story.story_title, slug: src.slug, index: 0 });
    for (let i = 0; i < story.slides.length; i++) {
        if (!localImgs.slides[i]) localImgs.slides[i] = await writeStoryFallback({ title: story.story_title, heading: story.slides[i].heading, slug: src.slug, index: i + 1 });
    }
    const frameAssets = [localImgs.cover, ...story.slides.map((_, i) => localImgs.slides[i])];
    const fingerprints = new Set();
    for (let i = 0; i < frameAssets.length; i++) {
        const asset = frameAssets[i];
        const diskPath = path.join(ROOT, asset.replace(/^\//, ''));
        const digest = crypto.createHash('sha256').update(await fs.readFile(diskPath)).digest('hex');
        if (fingerprints.has(digest)) {
            const replacement = await writeStoryFallback({
                title: story.story_title,
                heading: i === 0 ? (story.cover_caption || story.story_title) : story.slides[i - 1].heading,
                slug: src.slug,
                index: i === 0 ? 0 : i,
            });
            if (i === 0) localImgs.cover = replacement;
            else localImgs.slides[i - 1] = replacement;
            const replacementDigest = crypto.createHash('sha256').update(await fs.readFile(path.join(ROOT, replacement.replace(/^\//, '')))).digest('hex');
            if (fingerprints.has(replacementDigest)) throw new PublishError('Story image bytes repeated after fallback; refusing publication.', { code: 'qa-duplicate-images' });
            fingerprints.add(replacementDigest);
        } else {
            fingerprints.add(digest);
        }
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
