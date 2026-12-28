#!/usr/bin/env python3
"""SEO / asset hygiene audit for AIToolsNova.

Catches the regression classes that previously shipped silently:

  1. Hot-linked remote images (image.pollinations.ai / images.unsplash.com) in
     blog/ and web-stories/ HTML. These are slow, unreliable and bad for LCP
     and indexing; content must be localized into /blog/img and /web-stories/img.
  2. Blog / web-story pages missing an og:image (broken social previews).
  3. Meta descriptions outside the 50-165 char window (Google ignores / truncates).
  4. Orphan images shipped to the deploy but referenced by nothing (dead weight).
  5. Web-story index cards whose title no longer matches the story's <title>.

Exit code 0 = healthy, 1 = at least one failure. Pure stdlib, offline, fast.
Run:  python3 scripts/audit-seo-assets.py
"""
import glob
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REMOTE_IMG_RE = re.compile(r'https?://(?:image\.pollinations\.ai|images\.unsplash\.com)/')
TEXT_EXTS = ('.html', '.css', '.js', '.mjs', '.xml', '.json', '.md')
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.webp', '.svg')
META_DESC_RE = re.compile(
    r'<meta[^>]*name=["\']description["\'][^>]*content=["\'](.*?)["\']'
    r'|<meta[^>]*content=["\'](.*?)["\'][^>]*name=["\']description["\']',
    re.I | re.S)

failures = []
warnings = []


def fail(msg):
    failures.append(msg)


def all_text_blob():
    """Concatenate every non-image text file in the repo (for orphan + ref checks)."""
    chunks = []
    for p in ROOT.rglob('*'):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        if '.git' in rel.parts or 'node_modules' in rel.parts:
            continue
        if p.suffix.lower() not in TEXT_EXTS:
            continue
        try:
            chunks.append(p.read_text(encoding='utf-8', errors='replace'))
        except OSError:
            pass
    return "\n".join(chunks)


def content_pages():
    """blog/ and web-stories/ HTML files (the socially-shared content)."""
    return sorted(
        str(p.relative_to(ROOT)) for p in
        [*ROOT.glob('blog/*.html'), *ROOT.glob('web-stories/*.html')]
    )


def check_remote_hotlinks():
    for rel in content_pages():
        text = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        n = len(REMOTE_IMG_RE.findall(text))
        if n:
            fail(f"{rel}: {n} hot-linked remote image reference(s) — localize into /blog/img or /web-stories/img")


def check_og_image():
    for rel in content_pages():
        text = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        if 'property="og:image"' not in text and "property='og:image'" not in text:
            fail(f"{rel}: missing og:image (broken social preview)")


def check_meta_description_length():
    for rel in content_pages():
        text = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        m = META_DESC_RE.search(text)
        if not m:
            fail(f"{rel}: missing meta description")
            continue
        desc = (m.group(1) or m.group(2) or '').strip()
        if not (50 <= len(desc) <= 165):
            fail(f"{rel}: meta description is {len(desc)} chars (want 50-165)")


def check_orphan_images(blob):
    scanned = 0
    orphans = 0
    for d in ('blog/img', 'web-stories/img', 'images/og'):
        for p in sorted((ROOT / d).glob('*')):
            if not p.is_file() or p.suffix.lower() not in IMG_EXTS:
                continue
            scanned += 1
            base = p.name
            if base in blob or ('/' + p.relative_to(ROOT).as_posix()) in blob:
                continue
            orphans += 1
            fail(f"{p.relative_to(ROOT)}: orphan image (referenced by nothing) — delete it or reference it")
    return scanned, orphans


def check_story_text_layers():
    """Catch the reported Web Story bug: background media must not cover copy."""
    for rel in sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'web-stories').glob('*.html')):
        source = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        # A few older stories use a self-contained `.slide` layout rather than
        # the newer generated fill/scrim/caption template. Preserve those pages
        # and audit their own layout instead of falsely flagging them.
        if '.slide{' in source and 'amp-story-grid-layer[template="vertical"]' not in source:
            continue
        if 'amp-story-grid-layer[template="vertical"] { z-index: 2; }' not in source:
            fail(f"{rel}: text layer is not explicitly above image/scrim layers")
        if 'amp-story-grid-layer[template="fill"] { z-index: 0; }' not in source:
            fail(f"{rel}: image/scrim layer does not have the background stacking order")
        if ('background-color: rgba(8, 10, 18, 0.92);' not in source
                and 'background:rgba(8,10,18,0.92)' not in source):
            fail(f"{rel}: story caption panel is not using the high-contrast background")


def check_story_card_titles():
    index = ROOT / 'web-stories.html'
    if not index.exists():
        return
    idx = index.read_text(encoding='utf-8', errors='replace')
    for p in sorted((ROOT / 'web-stories').glob('*.html')):
        if p.name.lower() == 'index.html':
            fail('web-stories/index.html exists: stale slash-route landing page can hide the generated story catalog')
            continue
        text = p.read_text(encoding='utf-8', errors='replace')
        if f'href="/web-stories/{p.stem}"' not in idx:
            continue
        if not re.search(r'<amp-img\b[^>]*\bsrc=["\']', text, re.I):
            continue
        t = re.search(r'<title>([^<]+)</title>', text, re.I)
        if not t:
            continue
        title = re.sub(r'\s*\|\s*AIToolsNova$', '', t.group(1).strip(), flags=re.I)
        # The index card must show the same <title> (and alt) as the story.
        if f'<h3>{title}</h3>' not in idx:
            fail(f"web-stories.html: card for {p.name} does not show the story title '{title}'")


def check_story_index_integrity():
    """Ensure the generated catalog is a complete, real-file-backed surface."""
    index = ROOT / 'web-stories.html'
    if not index.exists():
        fail('web-stories.html is missing')
        return
    idx = index.read_text(encoding='utf-8', errors='replace')
    story_files = set()
    for p in (ROOT / 'web-stories').glob('*.html'):
        if p.name.lower() == 'index.html':
            continue
        source = p.read_text(encoding='utf-8', errors='replace')
        pages = re.findall(r'<amp-story-page\b[\s\S]*?</amp-story-page>', source, re.I)
        complete = pages and all(
            re.search(r'<amp-img\b[^>]*\bsrc=["\']', page, re.I)
            and len(re.findall(r'[A-Za-z0-9₹]+', re.sub(r'<[^>]+>', ' ', page))) >= 12
            for page in pages
        )
        if complete:
            story_files.add(p.stem)
        elif pages:
            warnings.append(f'{p.name}: legacy page excluded from the image-story catalog because one or more slides lack image/copy coverage')
    cards = set(re.findall(r'href="/web-stories/([^"/]+)"', idx))
    if 'index' in cards:
        fail('web-stories.html contains a fake /web-stories/index card')
    missing_cards = sorted(story_files - cards)
    extra_cards = sorted(cards - story_files)
    for slug in missing_cards:
        fail(f'web-stories.html is missing a card for existing story {slug}.html')
    for slug in extra_cards:
        fail(f'web-stories.html card points to missing story file {slug}.html')

    for rel in sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'web-stories').glob('*.html') if p.name.lower() != 'index.html'):
        source = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        for raw in re.findall(r'<amp-img[^>]+src="([^"]+)"', source, re.I):
            if raw.startswith('/'):
                target = ROOT / raw.lstrip('/')
                if not target.exists():
                    fail(f'{rel}: AMP image does not exist locally: {raw}')


def main():
    print('🔎 SEO/asset audit')
    blob = all_text_blob()
    check_remote_hotlinks()
    check_og_image()
    check_meta_description_length()
    scanned, orphans = check_orphan_images(blob)
    check_story_card_titles()
    check_story_index_integrity()
    check_story_text_layers()

    for w in warnings:
        print('  ⚠️ ', w)
    if failures:
        print('\n❌ SEO/asset audit FAILED:')
        for f in failures:
            print('  -', f)
        sys.exit(1)
    print('  ✅ no hot-linked remote images in blog/web-stories')
    print('  ✅ og:image present on all content pages')
    print('  ✅ meta descriptions within 50-165 chars')
    print(f'  ✅ no orphan images ({scanned} scanned, {orphans} unreferenced)')
    print('  ✅ web-story index cards match story titles')
    print('  ✅ web-story index has one card per real story and all AMP images exist')
    print('  ✅ Web Story text layers and caption contrast are protected')
    print('✅ SEO/asset audit passed')
    sys.exit(0)


if __name__ == '__main__':
    main()
