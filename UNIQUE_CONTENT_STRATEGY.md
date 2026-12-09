# AIToolsNova editorial and publishing standard

This document governs content drafts generated for AIToolsNova. The goal is useful, accurate pages—not publishing frequency or word count.

## 1. Research and experience claims

- AI-generated copy is a draft. It is never automatically publication-ready.
- Do not claim "I tested", "we tested", "hands-on benchmark", "real users", "verified earnings", or measured performance unless a dated test log records the sample, steps, device/account conditions, results and limitations.
- When no test log exists, label the article as desk research or a practical guide. Do not invent a personal voice, first-person experience, user testimonials, screenshots or performance numbers.
- Use at least two credible sources for factual product comparisons. Prefer official product documentation, pricing pages, terms, privacy policies and release notes.
- Store each source title, publisher, HTTPS URL and access date. An editor must open and verify every source link before publication.
- Pricing, free-tier quotas, feature availability and model names are time-sensitive. State the date checked and qualify details that may change.
- Never promise rankings, traffic, revenue, savings, accuracy, medical outcomes or job outcomes.

## 2. Article structure

Articles should answer a specific search intent with original explanation and practical utility.

Recommended structure:
1. A direct answer and scope statement.
2. Who the workflow is useful for—and who should avoid it.
3. Setup steps or a reproducible decision checklist.
4. Cost, privacy, accessibility and limitations.
5. Comparison criteria and use-case-specific conclusions.
6. A concise conclusion and relevant FAQs.

Use 1,400–2,000 words only when the subject needs that depth. Do not pad an article to hit a word target. Remove pages that repeat another article's intent; consolidate and redirect rather than publishing near-duplicates.

## 3. Affiliate and advertising rules

- Do not auto-insert generic affiliate products into every article.
- Include affiliate links only when a specific product is genuinely relevant and its current details have been checked.
- Disclose affiliate relationships clearly near the links and use `rel="sponsored nofollow"`.
- Ads must not obscure navigation, tool controls, downloads, forms or the primary content. Do not put ads on legal, contact, directory or utility-only pages.
- Never ask readers to click ads or imply that ad clicks support a specific user action.

## 4. Images and media

- AI-generated images must not be described as real photographs or authentic product screenshots.
- Use image alt text that describes the actual image, not keyword stuffing.
- Do not use generated logos, screenshots or product interfaces that imply an official endorsement.
- Confirm image rights and provider terms before publication.

## 5. Mandatory editorial approval

The blog and Web Story generators are draft-production tools only. Automated publishing is blocked unless a human editor explicitly sets `EDITORIAL_APPROVED=1` for the run.

Before approval, an editor must:
- verify every material factual claim and source link;
- check current pricing, feature availability and geographic restrictions;
- remove invented testing, earnings, rankings, testimonials and statistics;
- verify internal links, affiliate disclosures and image rights;
- check originality and overlap with existing pages;
- review the rendered page on mobile and desktop.

A Web Story may only be created from an already reviewed article and must not introduce new unsupported claims.

## 6. Publishing and indexation

- Do not publish daily simply to satisfy a schedule.
- Keep the sitemap limited to canonical, useful, indexable pages that return HTTP 200.
- Consolidate near-duplicate pages with redirects and remove their old sitemap entries.
- Use `noindex` for genuinely useful but non-search pages; remove thin or obsolete pages rather than relying on noindex alone.
- Update `dateModified` only when a meaningful editorial change has been made.
- Do not submit the site to AdSense until the public archive, navigation, privacy disclosures, ad placements and live functionality have been reviewed.
