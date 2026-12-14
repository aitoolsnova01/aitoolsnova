#!/usr/bin/env python3
"""Global on-page SEO audit for AIToolsNova. Offline, dependency-free.

Scans every public HTML page (home, hubs, tools, blogs, stories, compare pages).
Run: python3 scripts/audit-global-seo.py
Use --strict to return exit 1 when any SEO issue is found.
"""
from pathlib import Path
from html.parser import HTMLParser
import json, re, sys

ROOT = Path(__file__).resolve().parents[1]
EXCLUDE = {"frontend", "node_modules", ".git"}
issues = []
warnings = []
seen_titles = {}
seen_descriptions = {}

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = False
        self.title_text = []
        self.in_title = False
        self.meta = {}
        self.links = []
        self.h1 = 0
        self.lang = None
        self.jsonld = []
        self.in_jsonld = False
        self.jsonld_text = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if tag == "title":
            self.title = True
            self.in_title = True
        if tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            if key:
                self.meta[key] = a.get("content", "")
        if tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.links.append(a.get("href", ""))
        if tag == "h1":
            self.h1 += 1
        if tag == "script" and a.get("type", "").lower() == "application/ld+json":
            self.in_jsonld = True
            self.jsonld_text = []

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.in_jsonld:
            self.in_jsonld = False
            self.jsonld.append("".join(self.jsonld_text))

    def handle_data(self, data):
        if self.in_title:
            self.title_text.append(data)
        if self.in_jsonld:
            self.jsonld_text.append(data)

def public_pages():
    for p in sorted(ROOT.rglob("*.html")):
        rel = p.relative_to(ROOT)
        if any(part in EXCLUDE for part in rel.parts):
            continue
        if rel.parts[0].startswith(".") or rel.as_posix() in {"404.html", "googled852ab827a5d507c.html"}:
            continue
        yield p

def check(path):
    rel = path.relative_to(ROOT).as_posix()
    source = path.read_text(encoding="utf-8", errors="replace")
    page = Page()
    try:
        page.feed(source)
    except Exception as e:
        issues.append((rel, f"HTML parse: {e}"))
        return

    title = " ".join(page.title_text).strip()
    desc = page.meta.get("description", "").strip()
    canonical = page.links[0].strip() if page.links else ""
    expected = "https://aitoolsnova.com/" + ("" if rel == "index.html" else rel[:-5])
    if rel.startswith("blog/"):
        expected = "https://aitoolsnova.com/" + rel[:-5]
    if rel.startswith("tools/"):
        expected = "https://aitoolsnova.com/" + rel[:-5]
    if rel.startswith("web-stories/"):
        expected = "https://aitoolsnova.com/" + rel[:-5]

    if not title:
        issues.append((rel, "missing title"))
    else:
        if title.lower() in seen_titles:
            warnings.append((rel, f"duplicate title also used by {seen_titles[title.lower()]}"))
        else:
            seen_titles[title.lower()] = rel
        if not (30 <= len(title) <= 70):
            warnings.append((rel, f"title length {len(title)} (target 30–70)"))
    if not desc:
        issues.append((rel, "missing meta description"))
    else:
        normalized_desc = re.sub(r"\s+", " ", desc).strip().lower()
        if normalized_desc in seen_descriptions:
            warnings.append((rel, f"duplicate description also used by {seen_descriptions[normalized_desc]}"))
        else:
            seen_descriptions[normalized_desc] = rel
        if not (70 <= len(desc) <= 170):
            warnings.append((rel, f"description length {len(desc)} (target 70–170)"))
    if not page.lang:
        issues.append((rel, "missing html lang attribute"))
    if len(page.links) != 1:
        issues.append((rel, f"expected one canonical link, found {len(page.links)}"))
    elif rel.startswith("web-stories/"):
        source_slug = page.meta.get("aitoolsnova:source-blog", "").strip()
        allowed_story_canonicals = {expected}
        if source_slug and re.fullmatch(r"[a-z0-9-]+", source_slug):
            allowed_story_canonicals.add("https://aitoolsnova.com/blog/" + source_slug)
        if canonical.rstrip("/") not in {x.rstrip("/") for x in allowed_story_canonicals}:
            issues.append((rel, f"story canonical is neither self nor its declared source article: {canonical}"))
    elif canonical.rstrip("/") != expected.rstrip("/"):
        issues.append((rel, f"canonical mismatch: expected {expected}, found {canonical}"))
    if page.h1 != 1:
        warnings.append((rel, f"expected one H1, found {page.h1}"))
    for key in ("og:title", "og:description", "og:url", "og:image", "twitter:card"):
        if not page.meta.get(key, "").strip():
            issues.append((rel, f"missing {key}"))
    if canonical and page.meta.get("og:url", "").strip().rstrip("/") != canonical.rstrip("/"):
        warnings.append((rel, "og:url does not match canonical URL"))
    gtag_pos = source.find("googletagmanager.com/gtag/js")
    consent_pos = source.find("/js/consent.js")
    if gtag_pos >= 0 and (consent_pos < 0 or consent_pos > gtag_pos):
        issues.append((rel, "consent helper must load before Google Analytics"))
    for block in page.jsonld:
        try:
            json.loads(block)
        except Exception:
            issues.append((rel, "invalid JSON-LD block"))

def check_sitemap(pages):
    """Ensure every indexable self-canonical page is in the sitemap, and no
    redirected, noindex or non-canonical URL is submitted."""
    redirects = set()
    redirect_file = ROOT / "_redirects"
    if redirect_file.exists():
        for line in redirect_file.read_text(encoding="utf-8", errors="replace").splitlines():
            parts = line.split()
            if len(parts) < 3 or parts[-1] not in {"301", "302", "308"}:
                continue
            source = parts[0].lstrip("/")
            if "*" in source or ":" in source:
                continue
            # Only extensionless redirect sources replace a canonical page.
            # A legacy /page.html -> /page rule must not hide page.html's
            # canonical /page URL from sitemap coverage checks.
            redirects.add(source)

    sitemap_path = ROOT / "sitemap.xml"
    if not sitemap_path.exists():
        issues.append(("sitemap.xml", "missing sitemap file"))
        return
    sitemap = sitemap_path.read_text(encoding="utf-8", errors="replace")
    submitted = set(re.findall(r"<loc>\s*(https://aitoolsnova\.com/[^<]+)\s*</loc>", sitemap))
    canonical_pages = set()

    for path in pages:
        rel = path.relative_to(ROOT).as_posix()
        slug = rel[:-5] if rel.endswith(".html") else rel
        if slug in redirects:
            continue
        source = path.read_text(encoding="utf-8", errors="replace")
        page = Page()
        page.feed(source)
        if "noindex" in page.meta.get("robots", "").lower():
            continue
        expected = "https://aitoolsnova.com/" + ("" if rel == "index.html" else slug)
        canonical = page.links[0].strip() if page.links else ""
        # A Web Story that canonicals to its source article is not an
        # independently indexable URL and must not appear in the sitemap.
        if canonical.rstrip("/") != expected.rstrip("/"):
            continue
        canonical_pages.add(expected)

    for url in sorted(canonical_pages - submitted):
        issues.append(("sitemap.xml", f"missing indexable canonical page: {url}"))
    for url in sorted(submitted - canonical_pages):
        issues.append(("sitemap.xml", f"contains redirected, noindex or non-canonical URL: {url}"))


pages = list(public_pages())
for p in pages:
    check(p)
check_sitemap(pages)

print(f"Global SEO audit: {len(pages)} public HTML pages")
print(f"Errors: {len(issues)} | Warnings: {len(warnings)}")
for rel, msg in issues:
    print(f"ERROR  {rel}: {msg}")
for rel, msg in warnings:
    print(f"WARN   {rel}: {msg}")
if issues and "--strict" in sys.argv:
    sys.exit(1)
print("Audit complete. Use --strict in CI to enforce zero errors.")
