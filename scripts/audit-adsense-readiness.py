#!/usr/bin/env python3
"""AdSense and editorial-readiness audit for AIToolsNova.

Offline source audit. It does not certify legal compliance or guarantee Google approval.
Run: python3 scripts/audit-adsense-readiness.py
Strict release gate: python3 scripts/audit-adsense-readiness.py --strict
"""
from pathlib import Path
from html.parser import HTMLParser
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
errors = []
warnings = []

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.hidden = 0
    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript", "svg"}:
            self.hidden += 1
    def handle_endtag(self, tag):
        if tag in {"script", "style", "noscript", "svg"} and self.hidden:
            self.hidden -= 1
    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)
    def text(self):
        return re.sub(r"\s+", " ", " ".join(self.parts)).strip()

def read(rel):
    p = ROOT / rel
    return p.read_text(encoding="utf-8", errors="replace") if p.exists() else ""

def html_pages():
    for p in sorted(ROOT.rglob("*.html")):
        rel = p.relative_to(ROOT)
        if any(x in {".git", "node_modules", "frontend"} for x in rel.parts):
            continue
        if rel.as_posix() in {"404.html", "googled852ab827a5d507c.html"}:
            continue
        yield rel.as_posix(), p.read_text(encoding="utf-8", errors="replace")

def issue(rel, message):
    errors.append((rel, message))

def warn(rel, message):
    warnings.append((rel, message))

pages = list(html_pages())
blog_pages = [(p, s) for p, s in pages if p.startswith("blog/")]
non_content_ad_pages = [
    p for p, _ in pages
    if p == "index.html" or p in {
        "about.html", "contact.html", "tools.html", "blogs.html",
        "privacy-policy.html", "terms-and-conditions.html",
        "disclaimer.html", "cookie-policy.html", "web-stories.html"
    } or p.startswith("tools/") or p.startswith("web-stories/")
]

for rel, source in pages:
    has_ads = "pagead2.googlesyndication.com/pagead/js/adsbygoogle.js" in source or re.search(r"<ins[^>]+class=[\'\"][^\'\"]*adsbygoogle", source, re.I) is not None
    if rel in non_content_ad_pages and has_ads:
        issue(rel, "AdSense loader present on a utility, directory, legal, contact or publisher-information page")
    if rel.startswith(("blog/", "compare/")) and has_ads:
        ad_pos = source.find("pagead2.googlesyndication.com/pagead/js/adsbygoogle.js")
        consent_pos = source.find("/js/consent.js")
        if consent_pos < 0:
            issue(rel, "AdSense page does not load the consent helper")
        elif consent_pos > ad_pos:
            issue(rel, "consent helper loads after AdSense; consent defaults may arrive too late")
    if rel.startswith("blog/"):
        visible = VisibleText()
        visible.feed(source)
        body = visible.text().lower()
        claim_patterns = [
            r"\bi tested\b", r"\bwe tested\b", r"\btested on real\b",
            r"\bhands[- ]on benchmark\b", r"\branked by verified earnings\b",
            r"\bearn up to\s*[$₹€£]?\s*\d+\s*(?:per hour|/hour|a month|per month)\b",
            r"\bno limits\b", r"\b100% free\b", r"\bguaranteed income\b",
            r"\breal users say\b", r"\bI personally\b", r"\bI found\b",
            r"\bwe found\b", r"\bmy test\b", r"\bour test\b",
            r"\bwe spent\b", r"\bI spent\b", r"\bno daily limits?\b",
            r"\bfree forever\b", r"\bcompletely free\b", r"\bno watermark\b",
            r"\b(?:I|we) (?:actually )?(?:used|tried|ran|benchmarked)\b",
            r"\b(?:my|our) (?:hands-on )?(?:test|testing|benchmark)\b",
            r"\b(?:a friend (?:of mine|I know)|my cousin|an? (?:accountant|product manager|marketing manager|business owner) I know|a client I know|a customer I know)\b",
            r"\b(?:in a pilot|we piloted|in our tests|a case study|a real-world test)\b",
            r"\b(?:increased|reduced|improved|boosted|raised) (?:by )?\d+(?:\.\d+)?%\b",
            r"\b(?:earn|earned|earnings)\b[^.]{0,70}[$₹€£]\s?\d",
            r"\b(?:my|our) (?:site|portfolio|free[- ]tools project)\b",
            r"\btested on\b",
            r"\bI (?:audited|measured|tracked|cancelled|reviewed|helped|spent|built|created|emailed)\b",
            r"\b(?:we|I) (?:measured|tracked|benchmarked|piloted|cancelled|saved)\b",
            r"\b(?:my|our) (?:actual|tracked|timesheet|spreadsheet|audit|experience|results|customer|client)\b",
            r"\b(?:a friend I know|my aunt|a restaurant owner who showed me|a postgrad I help|a physiotherapist friend)\b",
            r"\b(?:a student|a site owner)\b[^.]{0,100}\b(?:emailed|showed|asked|told|contacted) me\b",
            r"\b(?:saved|reduced|increased|boosted|tripled|cut) (?:me|my|our|the) [^.]{0,80}\d+\s*(?:hours?|minutes?|%|percent)\b"
        ]
        # Only flag positive claims. Disclaimers such as "not a hands-on test"
        # must not trigger the same warning as an unsupported test claim.
        hits = []
        for pat in claim_patterns:
            for match in re.finditer(pat, body, re.I):
                sentence_prefix = body[max(0, match.start() - 100):match.start()].rsplit(".", 1)[-1]
                if re.search(r"\b(?:not|never|without|does not|doesn't|is not|isn't|no longer)\b(?:\W+\w+){0,8}\W*$", sentence_prefix, re.I):
                    continue
                hits.append(pat)
                break
        if hits:
            warn(rel, "Unsubstantiated experience, availability or earnings wording needs editorial review: " + ", ".join(hits))
        if len(body.split()) < 700:
            warn(rel, "Article body appears short; assess whether it answers the search intent with original value")
        affiliate_markup = re.search(r'<(?:aside|div|section)\b[^>]*class=["\'][^"\']*\baffiliate-box\b', source, re.I)
        generic_recommendation = re.search(r'<h[2-4]\b[^>]*>\s*Recommended products\b', source, re.I)
        if affiliate_markup or generic_recommendation:
            warn(rel, "Generic affiliate product block needs removal or a documented relevance review")
        if re.search(r"(?:amazon\.in/s\?k=|flipkart\.com/search\?q=)", source, re.I):
            warn(rel, "Generic marketplace search affiliate link needs a specific, relevant recommendation review")
        external_links = re.findall(r"""href=["']https?://(?!aitoolsnova\.com)[^"']+""", source, re.I)
        if len(external_links) < 2:
            warn(rel, "Fewer than two external reference links; verify material claims against credible sources")

    if rel.startswith("web-stories/"):
        visible = VisibleText()
        visible.feed(source)
        story_text = visible.text().lower()
        story_hits = []
        for pat in claim_patterns:
            for match in re.finditer(pat, story_text, re.I):
                sentence_prefix = story_text[max(0, match.start() - 100):match.start()].rsplit(".", 1)[-1]
                if re.search(r"\b(?:not|never|without|does not|doesn't|is not|isn't|no longer)\b(?:\W+\w+){0,8}\W*$", sentence_prefix, re.I):
                    continue
                story_hits.append(pat)
                break
        if story_hits:
            warn(rel, "Unsubstantiated experience, availability or earnings wording needs editorial review: " + ", ".join(story_hits))

for rel, source in pages:
    if rel.startswith("web-stories/") and ("amp-story-auto-ads" in source or "amp-analytics" in source):
        issue(rel, "AMP Story ads or analytics are present without a compliant consent integration")

ads_txt = read("ads.txt")
if "google.com, pub-2278101269918728" not in ads_txt:
    issue("ads.txt", "Google seller declaration missing or publisher ID mismatch")

consent = read("js/consent.js")
for token in ["ad_storage: state", "analytics_storage: state", "atnOpenCookieSettings", "setDefault('denied')", "IAB TCF"]:
    if token not in consent:
        issue("js/consent.js", f"Consent helper missing expected control: {token}")
if "Google-certified CMP" not in consent:
    issue("js/consent.js", "CMP limitation is not documented")

privacy = read("privacy-policy.html")
for token in ["90 days", "newsletter", "Cloudflare", "Google Analytics"]:
    if token.lower() not in privacy.lower():
        issue("privacy-policy.html", f"Privacy Policy missing actual data-flow disclosure: {token}")

cookie = read("cookie-policy.html")
if "By continuing to use our website, you consent" in cookie:
    issue("cookie-policy.html", "Cookie Policy still uses implied-consent language")
if "atn_consent_v1" not in cookie:
    warn("cookie-policy.html", "Consent preference storage is not described")

contact_api = read("functions/api/contact.js")
if "expirationTtl: 60 * 60 * 24 * 90" not in contact_api:
    issue("functions/api/contact.js", "Contact submissions do not have the documented 90-day KV TTL")
if "CONTACT_LIMITER" not in contact_api:
    warn("functions/api/contact.js", "Shared Cloudflare contact rate-limit binding is not supported")

subscribe_api = read("functions/api/subscribe.js")
if "503" not in subscribe_api or "RSS" not in subscribe_api:
    issue("functions/api/subscribe.js", "Newsletter API must remain disabled until verified email delivery and unsubscribe exist")

blog_generator = read("scripts/generate-blog.mjs")
story_generator = read("scripts/generate-webstory.mjs")
for name, source in [("scripts/generate-blog.mjs", blog_generator), ("scripts/generate-webstory.mjs", story_generator)]:
    if "EDITORIAL_APPROVED" not in source:
        issue(name, "Human editorial approval gate missing")
if "buildSourcesSection" not in blog_generator:
    issue("scripts/generate-blog.mjs", "Generated article source references are not rendered")
if "We test free AI and productivity tools" in blog_generator:
    issue("scripts/generate-blog.mjs", "Generated author bio contains unsupported testing claim")

print(f"AdSense/editorial audit: {len(pages)} public HTML pages; {len(blog_pages)} blog articles")
print(f"Errors: {len(errors)} | Editorial warnings: {len(warnings)}")
for rel, message in errors:
    print(f"ERROR  {rel}: {message}")
for rel, message in warnings:
    print(f"WARN   {rel}: {message}")
if "--strict" in sys.argv and (errors or warnings):
    sys.exit(1)
if errors:
    sys.exit(1)
print("Audit complete. Strict mode also requires all editorial warnings to be resolved.")
