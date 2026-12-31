#!/usr/bin/env python3
"""Strict inventory and redirect audit for AIToolsNova's curated tool set."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
ACTIVE = {
    "ai-chat", "ai-writer", "ai-code-assistant", "text-summarizer", "ai-image-generator",
    "resume-builder", "ats-resume-checker", "ai-resume-builder", "email-generator",
    "instagram-caption", "hashtag-generator", "youtube-kit", "youtube-title-generator",
    "facebook-description", "youtube-description",
    "meta-tag-generator", "keyword-density", "robots-generator", "sitemap-generator",
    "image-compressor", "image-converter", "image-resizer", "qr-generator",
    "pdf-converter", "pdf-merger", "pdf-splitter", "data-fixer", "password-generator",
    "emi-calculator", "roi-calculator", "salary-calculator", "bmi-calculator",
    "age-calculator", "percentage-calculator", "rain-calculator", "snow-calculator",
    "sleep-calculator",
}
RETIRED = set()  # retired only when the page file is removed
DESTINATIONS = {
    "youtube-title": "/tools/youtube-kit",
    "background-remover": "/tools",
}
errors = []

def require(condition, message):
    if not condition:
        errors.append(message)

index = (ROOT / "index.html").read_text(encoding="utf-8")
directory = (ROOT / "tools.html").read_text(encoding="utf-8")
sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
sitemap_urls = set(re.findall(r"<loc>([^<]+)</loc>", sitemap))
redirects = (ROOT / "_redirects").read_text(encoding="utf-8")
image_page = (ROOT / "tools" / "ai-image-generator.html").read_text(encoding="utf-8")
pdf_page = (ROOT / "tools" / "pdf-converter.html").read_text(encoding="utf-8")

for slug in sorted(ACTIVE):
    require((ROOT / "tools" / f"{slug}.html").is_file(), f"Missing active tool file: {slug}")
    route = f"tools/{slug}"
    # The homepage is a curated selection of headline tools; the tools
    # directory is the complete index, so only the directory must list all.
    require(route in directory, f"Tools directory does not link to active tool: {slug}")
    require(route in directory, f"Tools directory does not link to active tool: {slug}")
    require(f"https://aitoolsnova.com/{route}" in sitemap_urls, f"Sitemap missing active tool: {slug}")

for slug in sorted(RETIRED):
    route = f"/tools/{slug}"
    href = f"tools/{slug}"
    require(href not in index, f"Retired tool still linked from homepage: {slug}")
    require(href not in directory, f"Retired tool still linked from directory: {slug}")
    require(f"https://aitoolsnova.com{route}" not in sitemap_urls, f"Retired tool still in sitemap: {slug}")
    destination = DESTINATIONS.get(slug, "/tools")
    for old in (route, route + ".html"):
        require(re.search(rf"^{re.escape(old)}\s+{re.escape(destination)}\s+301$", redirects, re.M) is not None,
                f"Missing 301 redirect: {old} -> {destination}")

# Exact redirected blog aliases must not remain in the sitemap.
for line in redirects.splitlines():
    parts = line.split()
    if len(parts) < 3 or parts[-1] not in {"301", "302", "308"}:
        continue
    source = parts[0].lstrip("/")
    if "*" in source or ":" in source or not source.startswith("blog/"):
        continue
    slug = source[:-5] if source.endswith(".html") else source
    require(f"https://aitoolsnova.com/{slug}" not in sitemap_urls,
            f"Redirected blog alias remains in sitemap: {slug}")

require("xhtml:link" not in sitemap and "xmlns:xhtml" not in sitemap,
        "Sitemap must not publish fake language alternates for the single English site.")
require("image.pollinations.ai" not in image_page and "pollinations.ai" not in image_page,
        "AI Image Generator still references deprecated Pollinations endpoint.")
require("fetch('/api/image'" in image_page,
        "AI Image Generator is not wired to the protected /api/image endpoint.")
require((ROOT / "functions" / "api" / "image.js").is_file(),
        "Missing protected image-generation API.")
require('accept=".txt,.jpg,.jpeg,.png"' in pdf_page or 'accept=".txt,.jpg,.jpeg,.png"' in pdf_page.replace(" ", ""),
        "PDF Converter should advertise only its supported TXT/JPG/PNG formats.")
require(".docx" not in pdf_page.lower() or "not supported" in pdf_page.lower(),
        "PDF Converter still appears to claim DOCX conversion support.")
require("RETIRED_TOOLS" in (ROOT / "scripts" / "rebuild-sitemap.py").read_text(encoding="utf-8"),
        "Sitemap generator does not exclude retired tools.")

# Prevent stale retired-tool links from resurfacing in blogs, Web Stories, 404s,
# injected recommendations, or Search Console submission lists.
retired_link = re.compile(
    r'href=["\'](?:https?://(?:www\.)?aitoolsnova\.com)?(?:/|(?:\.\./)*)?(?:tools/)?(?:'
    + "|".join(map(re.escape, sorted(RETIRED)))
    + r')(?:\.html)?(?:[?#][^"\']*)?["\']',
    re.I,
)
if RETIRED:
    for page in ROOT.rglob("*.html"):
        rel = page.relative_to(ROOT).as_posix()
        if rel.startswith("tools/") and page.stem in RETIRED:
            continue  # legacy route is redirected and excluded from the sitemap
        content = page.read_text(encoding="utf-8", errors="ignore")
        require(retired_link.search(content) is None,
                f"Public page still links to a retired tool: {rel}")

enhancements = (ROOT / "enhancements.js").read_text(encoding="utf-8")
for slug in RETIRED:
    require(f"tools/{slug}" not in enhancements and f'"{slug}"' not in enhancements,
            f"Injected tool recommendations still reference retired tool: {slug}")

for list_name in ("gsc-url-list.txt", "gsc-priority-urls.txt"):
    url_list = (ROOT / list_name).read_text(encoding="utf-8")
    for slug in RETIRED:
        require(f"/tools/{slug}" not in url_list,
                f"{list_name} still submits retired tool URL: {slug}")

sitemap_builder = (ROOT / "scripts" / "rebuild-sitemap.py").read_text(encoding="utf-8")
for slug in RETIRED:
    require(f"'{slug}'" in sitemap_builder or f'"{slug}"' in sitemap_builder,
            f"Sitemap generator does not exclude retired tool: {slug}")

require("Background Remover" not in (ROOT / "404.html").read_text(encoding="utf-8"),
        "404 page still recommends retired Background Remover.")
require("/tools/background-remover*" not in (ROOT / "_headers").read_text(encoding="utf-8"),
        "Headers still contain obsolete Background Remover isolation rule.")

if errors:
    print(f"Tool inventory audit failed with {len(errors)} error(s):")
    for error in errors:
        print(" - " + error)
    sys.exit(1)

print(f"Tool inventory audit passed: {len(ACTIVE)} active tools, {len(RETIRED)} redirected legacy routes.")
