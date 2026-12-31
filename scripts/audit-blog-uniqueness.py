#!/usr/bin/env python3
"""Detect duplicate and thin blog articles using visible article-body text."""
from html.parser import HTMLParser
from pathlib import Path
from collections import Counter
import argparse
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BLOG = ROOT / "blog"
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SKIP_TAGS = {"script", "style", "nav", "header", "footer", "aside", "noscript"}
SKIP_CLASSES = {"blog-header", "blog-meta", "author-box", "related-box", "tools-box", "ad-slot", "newsletter", "social-share"}

class ArticleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_article = False
        self.skip_depth = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set((attrs.get("class") or "").split())
        if tag == "article" and not self.in_article:
            self.in_article = True
            return
        if not self.in_article:
            return
        if self.skip_depth:
            if tag not in VOID:
                self.skip_depth += 1
            return
        if tag in SKIP_TAGS or classes.intersection(SKIP_CLASSES):
            if tag not in VOID:
                self.skip_depth = 1

    def handle_startendtag(self, tag, attrs):
        return

    def handle_endtag(self, tag):
        if not self.in_article:
            return
        if self.skip_depth:
            self.skip_depth -= 1
            return
        if tag == "article":
            self.in_article = False

    def handle_data(self, data):
        if self.in_article and not self.skip_depth:
            self.parts.append(data)

def article_text(path):
    parser = ArticleText()
    parser.feed(path.read_text(encoding="utf-8", errors="replace"))
    return re.sub(r"\s+", " ", " ".join(parser.parts)).strip()

def tokens(text):
    return re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", text.lower())

def shingles(words, size=5):
    if len(words) < size:
        return set()
    return {tuple(words[i:i + size]) for i in range(len(words) - size + 1)}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--threshold", type=float, default=0.22)
    ap.add_argument("--short-warning", type=int, default=800)
    args = ap.parse_args()

    pages = []
    short = []
    for path in sorted(BLOG.glob("*.html")):
        if path.stem == "index":
            continue  # the blog directory listing is not an article
        body = article_text(path)
        words = tokens(body)
        if not words:
            print(f"ERROR {path.relative_to(ROOT)}: no readable article body")
            sys.exit(1)
        if len(words) < args.short_warning:
            short.append((path.relative_to(ROOT).as_posix(), len(words)))
        pages.append((path.relative_to(ROOT).as_posix(), words, shingles(words)))

    duplicates = []
    for i, (a_path, a_words, a_shingles) in enumerate(pages):
        for b_path, b_words, b_shingles in pages[i + 1:]:
            if not a_shingles or not b_shingles:
                continue
            score = len(a_shingles & b_shingles) / len(a_shingles | b_shingles)
            if score >= args.threshold:
                duplicates.append((score, a_path, b_path))

    duplicates.sort(reverse=True)
    print(f"Blog uniqueness audit: {len(pages)} articles checked.")
    print(f"Near-duplicate pairs at or above {args.threshold:.2f}: {len(duplicates)}")
    for score, a_path, b_path in duplicates[:30]:
        print(f"DUPLICATE {score:.3f} {a_path} <> {b_path}")
    print(f"Articles below {args.short_warning} visible words: {len(short)}")
    for path, count in short:
        print(f"SHORT {count} words: {path}")

    if args.strict and (duplicates or short):
        sys.exit(1)

if __name__ == "__main__":
    main()
