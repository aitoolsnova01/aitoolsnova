#!/usr/bin/env python3
"""Rebuild canonical sitemap.xml (no redirect-alias stubs)."""
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://aitoolsnova.com'
SKIP = {'.git', 'frontend', 'node_modules', 'test_reports', 'backend', 'memory', 'data', 'functions', 'scripts', 'tests', '.emergent', '.github'}
EXCLUDE_NAMES = {'404.html', 'blog.html', 'search.html', 'home.html', 'terms.html'}
RETIRED_TOOLS = {
    'age-calculator', 'rain-calculator', 'snow-calculator', 'sleep-calculator',
    'meta-tag-generator', 'keyword-density', 'robots-generator', 'sitemap-generator',
    'facebook-description', 'youtube-title', 'youtube-description',
    'qr-generator', 'password-generator', 'background-remover',
}

def redirected_paths() -> set[str]:
    sources = set()
    redirects_file = ROOT / '_redirects'
    if not redirects_file.exists():
        return sources
    for line in redirects_file.read_text(encoding='utf-8', errors='replace').splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        parts = line.split()
        if len(parts) < 3 or parts[-1] not in {'301', '302', '308'}:
            continue
        source = parts[0].lstrip('/')
        if '*' in source or ':' in source:
            continue
        sources.add(source)
    return sources

REDIRECTED_PATHS = redirected_paths()

EXCLUDE_TOOL_ALIASES = {
    'bg-remover.html', 'remove-bg.html', 'compressor.html', 'qr.html', 'pdf.html',
    'chat.html', 'writer.html', 'resume.html',
}

def excluded(p: Path) -> bool:
    rel = p.relative_to(ROOT).as_posix()
    slug = rel[:-5] if rel.endswith('.html') else rel
    if slug in REDIRECTED_PATHS: return True
    if p.name in EXCLUDE_NAMES: return True
    # Only root-level Google verification/ownership files are excluded.
    # (The old blanket rule also dropped the real blog post
    # blog/google-adsense-approval-guide.html from the sitemap.)
    if '/' not in rel and p.name.startswith('google') and p.name.endswith('.html'): return True
    if p.parent.name == 'tools' and p.name in EXCLUDE_TOOL_ALIASES: return True
    if p.parent.name == 'tools' and p.stem in RETIRED_TOOLS: return True
    if p.parent.name == 'web-stories':
        story = p.read_text(encoding='utf-8', errors='replace')
        # Keep the public catalog/sitemap focused on complete visual stories.
        # Every AMP page must have an image and enough copy for a useful
        # 3–4-line informational caption. Legacy incomplete pages remain
        # directly reachable but are not promoted in search/catalog listings.
        pages = re.findall(r'<amp-story-page\b[\s\S]*?</amp-story-page>', story, re.I)
        if not pages or any(
            not re.search(r'<amp-img\b[^>]*\bsrc=["\']', page, re.I)
            or len(re.findall(r'[A-Za-z0-9₹]+', re.sub(r'<[^>]+>', ' ', page))) < 12
            for page in pages
        ):
            return True
        canonical = re.search(r"""<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']""", story, re.I)
        expected = f"{SITE}/" + (rel[:-5] if rel.endswith('.html') else rel)
        if canonical and canonical.group(1).rstrip('/') != expected.rstrip('/'):
            return True
    try:
        head = p.read_text(encoding='utf-8', errors='replace')[:600]
        if 'location.replace' in head and 'noindex' in head:
            return True
        if re.search(r'<meta[^>]*name=[\"]?robots[\"]?[^>]*content=[\"]?noindex', head, re.I):
            return True
    except Exception:
        pass
    return False

def main():
    pages = []
    for p in ROOT.rglob('*.html'):
        if set(p.parts) & SKIP: continue
        if any(part.startswith('.') for part in p.relative_to(ROOT).parts[:-1]): continue
        if excluded(p): continue
        rel = p.relative_to(ROOT).as_posix()
        if rel == 'index.html':
            url, pr, cf = f'{SITE}/', '1.0', 'daily'
        else:
            slug = rel[:-5] if rel.endswith('.html') else rel
            url = f'{SITE}/{slug}'
            if rel in ('tools.html', 'blogs.html', 'web-stories.html'):
                pr, cf = '0.9', 'daily'
            elif rel.startswith('tools/'):
                pr, cf = '0.85', 'weekly'
            elif rel.startswith('blog/'):
                pr, cf = '0.8', 'weekly'
            elif rel.startswith('web-stories/'):
                pr, cf = '0.8', 'weekly'
            elif rel.startswith('compare/'):
                pr, cf = '0.75', 'monthly'
            elif rel in ('about.html', 'contact.html', 'free-chatgpt-prompts.html', 'monetize-tools.html'):
                pr, cf = '0.7', 'monthly'
            elif rel in ('privacy-policy.html', 'terms-and-conditions.html', 'disclaimer.html', 'cookie-policy.html'):
                pr, cf = '0.3', 'yearly'
            else:
                pr, cf = '0.6', 'monthly'
        try:
            result = subprocess.run(
                ['git', 'log', '-1', '--format=%cs', '--', rel],
                cwd=ROOT, capture_output=True, text=True, check=True,
            )
            lastmod = result.stdout.strip() or None
        except (OSError, subprocess.CalledProcessError):
            lastmod = None
        pages.append((url, rel, pr, cf, lastmod))
    seen = {it[0]: it for it in pages}
    pages = sorted(seen.values(), key=lambda x: (-float(x[2]), x[0]))

    def images_for(rel):
        html = (ROOT / rel).read_text(encoding='utf-8', errors='replace')
        imgs = []
        m = re.search(r'property="og:image"\s+content="([^"]+)"', html)
        if m and 'logo.svg' not in m.group(1):
            imgs.append(m.group(1))
        for src in re.findall(r'(?:src|content)="((?:https://aitoolsnova\.com)?/(?:blog|web-stories)/img/[^"]+\.(?:jpg|jpeg|png|webp))"', html, re.I):
            imgs.append(src if src.startswith('http') else SITE + src)
        out, s = [], set()
        for i in imgs:
            i = i.replace('&', '&amp;')
            if i not in s and 'pollinations' not in i:
                s.add(i); out.append(i)
        return out[:6]

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
        '',
        '    <!-- Canonical sitemap; lastmod values come from Git commit dates when available. -->',
        '    <!-- AUTO-BLOG-SITEMAP-START -->',
    ]
    for url, rel, pr, cf, mtime in pages:
        lines += ['    <url>', f'        <loc>{url}</loc>']
        if mtime:
            lines.append(f'        <lastmod>{mtime}</lastmod>')
        lines += [f'        <changefreq>{cf}</changefreq>', f'        <priority>{pr}</priority>']
        for img in images_for(rel):
            lines += ['        <image:image>', f'            <image:loc>{img}</image:loc>', '        </image:image>']
        lines.append('    </url>')
    lines += ['    <!-- AUTO-BLOG-SITEMAP-END -->', '</urlset>', '']
    (ROOT / 'sitemap.xml').write_text('\n'.join(lines), encoding='utf-8')
    print(f'Wrote sitemap.xml with {len(pages)} canonical URLs')

if __name__ == '__main__':
    main()
