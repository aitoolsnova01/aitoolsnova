# AIToolsNova production and preview release checklist

This branch is a pre-release candidate only. Do not merge PR #39 until the automated audits, editorial review, live preview tests and account-level configuration are complete.

## Cloudflare Pages project settings

For project `aitoolsnova`:

- Build command: `npm run build`
- Build output directory: `.`
- Ensure the Pages build environment has Node.js and Python 3 available.
- Keep preview deployments enabled for pull requests. Production deploys only from `main`.

## Required bindings

Open **Workers & Pages → aitoolsnova → Settings → Functions → Bindings**.

| Binding | Type | Purpose |
|---|---|---|
| `AI` | Workers AI | AI API provider |
| `CONTACT` | KV namespace | Stores contact-form submissions for up to 90 days |
| `API_LIMITER` | Rate Limiting | Shared AI API quota, keyed by Cloudflare client IP |
| `CONTACT_LIMITER` | Rate Limiting | Shared contact-form abuse throttle |

Recommended limits:
- `API_LIMITER`: 30 requests per 60 seconds per IP.
- `CONTACT_LIMITER`: 5 requests per 600 seconds per IP.

If either shared rate-limit binding is missing or unavailable, the code uses an isolate-local fallback. That fallback is best-effort and is not a global quota.

The `SUBSCRIBERS` KV binding is no longer required. Email newsletter collection is disabled until a verified mail provider, double opt-in, unsubscribe flow and retention process are implemented. The site currently offers RSS at `/feed.xml`. Daily blog and Web Story schedules are disabled; manual GitHub workflow dispatch requires an explicit editorial-approval checkbox.

## Secrets / environment variables

Set secrets in Cloudflare Pages; never commit them to source control.

- `GEMINI_API_KEY` (optional AI provider)
- `GROQ_API_KEY` (optional AI provider)
- `DEEPSEEK_API_KEY` (optional AI provider)
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` only if the REST Workers AI fallback is used

Optional model overrides: `GEMINI_MODEL`, `GROQ_MODEL`, `CLOUDFLARE_MODEL`.

## Preview smoke tests before merge

1. Open the latest Cloudflare Pages branch preview for the current PR head commit.
2. Test AI Chat, writer, resume, SEO and social tools with valid prompts and error cases.
3. Test a valid contact form submission; confirm the record is stored in CONTACT KV with a 90-day expiry.
4. Test missing/invalid origin, wrong content type, invalid JSON, oversized body, invalid email, honeypot submission and rate-limit response.
5. Confirm the newsletter API returns 503 and the RSS feed at `/feed.xml` loads.
6. Confirm every tool page works on mobile and desktop; test file uploads/downloads and local processing claims.
7. Confirm no AdSense loader appears on home, About, contact, legal, tools, directories or AMP Web Story pages.
8. Confirm the consent helper loads before AdSense and analytics on any page that loads those scripts.
9. Confirm all 301 redirect targets resolve directly to a 200 page; no redirect chains or loops.
10. Run `npm test`, `npm run audit-global-seo -- --strict`, `npm run audit-adsense -- --strict` and `npm run build` from a clean checkout.
11. Run PageSpeed Insights / Lighthouse on representative mobile and desktop pages. Do not claim a score until measured.

## AdSense and consent release gates

- Read [ADSENSE_READINESS.md](./ADSENSE_READINESS.md). Current verdict is **not ready to resubmit** until the archive's factual and source review is complete.
- The custom `js/consent.js` is a basic consent-mode preference helper, not a Google-certified CMP.
- For personalised ads to visitors in the EEA, UK or Switzerland, configure a Google-certified CMP integrated with IAB TCF in the AdSense account.
- Confirm AdSense site ownership, publisher account status, ads.txt and Privacy & Messaging settings directly in the account.
- Keep ads away from navigation, tool controls, downloads, forms and legal/publisher-information pages.
- Never claim AdSense approval, policy compliance or PageSpeed scores until Google and live tests confirm them.

## Release controls

- All changes remain on `hardening/global-seo-api-2026-12-07`.
- PR #39 creates a Cloudflare preview; production remains unchanged.
- Merging the PR to `main` triggers the production deployment configured by Cloudflare Git integration.
- Do not merge or publish until the release gates above are complete and the site owner approves.
