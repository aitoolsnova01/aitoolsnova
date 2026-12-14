#!/usr/bin/env python3
"""Repair malformed AdSense/consent loader markup in legacy blog HTML.

Only normalises script tags. It does not add ad slots, alter article text,
or change pages outside blog/.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BLOG = ROOT / "blog"
BROKEN = re.compile(
    r'<script\s+async\s+src="https://<script\s+src="(?P<consent>/js/consent\.js\?v=[^"]+)"></script>'
    r'\s*pagead2\.googlesyndication\.com/pagead/js/adsbygoogle\.js\?client=(?P<client>[^"]+)"'
    r'\s*crossorigin="anonymous"></script>'
    r'(?:\s*<script>\s*\(adsbygoogle\s*=\s*window\.adsbygoogle\s*\|\|\s*\[\]\)\.push\('
    r'\s*\{\s*google_ad_client:\s*"(?P=client)",\s*enable_page_level_ads:\s*true\s*\}\s*\);\s*</script>)?',
    re.I,
)
AD_LOADER = re.compile(
    r'<script\s+async\s+src="https://pagead2\.googlesyndication\.com/pagead/js/adsbygoogle\.js\?client=[^"]+"[^>]*></script>',
    re.I,
)
CONSENT = re.compile(r'<script\s+src="(?P<src>/js/consent\.js\?v=[^"]+)"></script>', re.I)

def repair(source: str):
    original = source
    source, fixed = BROKEN.subn(
        lambda m: (
            f'<script src="{m.group("consent")}"></script>\n'
            f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={m.group("client")}" crossorigin="anonymous"></script>'
        ),
        source,
    )
    # If the loader exists but the consent helper is missing or comes later,
    # put the helper immediately before the loader.
    ad = AD_LOADER.search(source)
    consent = CONSENT.search(source)
    if ad and not consent:
        source = source[:ad.start()] + '<script src="/js/consent.js?v=20261214"></script>\n' + source[ad.start():]
        fixed += 1
    elif ad and consent and consent.start() > ad.start():
        tag = consent.group(0)
        source = source[:consent.start()] + source[consent.end():]
        ad = AD_LOADER.search(source)
        if ad:
            source = source[:ad.start()] + tag + "\n" + source[ad.start():]
            fixed += 1
    if 'https://<script' in source:
        raise ValueError("Malformed nested script tag remains after repair")
    if ad and not CONSENT.search(source):
        raise ValueError("AdSense loader has no consent helper")
    return source, fixed, source != original

def main():
    check_only = "--check" in sys.argv
    changed = []
    failures = []
    for path in sorted(BLOG.glob("*.html")):
        try:
            source = path.read_text(encoding="utf-8")
            output, fixed, did_change = repair(source)
            if did_change:
                changed.append((path.relative_to(ROOT).as_posix(), fixed))
                if not check_only:
                    path.write_text(output, encoding="utf-8")
        except Exception as exc:
            failures.append((path.relative_to(ROOT).as_posix(), str(exc)))
    if failures:
        for path, error in failures:
            print(f"ERROR {path}: {error}")
        sys.exit(1)
    print(f"Blog loader audit: {len(changed)} file(s) need repair.")
    for path, fixed in changed:
        print(f"{'NEEDS' if check_only else 'REPAIRED'} {path} ({fixed} adjustment(s))")
    if check_only and changed:
        sys.exit(1)

if __name__ == "__main__":
    main()
