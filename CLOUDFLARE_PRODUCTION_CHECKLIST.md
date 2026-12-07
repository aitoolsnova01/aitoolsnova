# AIToolsNova production release checklist

This checklist is for the Cloudflare Pages project `aitoolsnova`. Do not merge the hardening branch until the preview has passed the checks below.

## Cloudflare Pages bindings

Open **Workers & Pages → aitoolsnova → Settings → Functions → Bindings** and verify:

| Binding | Type | Purpose |
|---|---|---|
| `AI` | Workers AI | Primary AI provider used by `/api/gemini` |
| `SUBSCRIBERS` | KV namespace | Newsletter persistence |
| `CONTACT` | KV namespace | Contact form persistence |
| `API_LIMITER` | Rate Limiting | Shared per-IP API quota; optional but recommended |

For `API_LIMITER`, set a key-based limit of **30 requests per 60 seconds** and bind it with the exact variable name `API_LIMITER`. The code uses an isolate-local best-effort limiter if this binding is absent; that fallback is not a global quota.

## Secrets / environment variables

Set secrets in the Cloudflare Pages environment, never in source control:

- `GEMINI_API_KEY` (optional provider)
- `GROQ_API_KEY` (optional provider)
- `DEEPSEEK_API_KEY` (optional provider)
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` only if the REST Workers AI fallback is used

Optional model overrides: `GEMINI_MODEL`, `GROQ_MODEL`, `CLOUDFLARE_MODEL`.

## Preview smoke tests before merge

1. Open the Cloudflare Pages branch preview.
2. Test the AI chat, writer, resume, SEO and social tools. Confirm fallback works if a provider is unavailable.
3. Submit a newsletter signup and confirm the record is written to `SUBSCRIBERS`.
4. Submit a contact form and confirm the record is written to `CONTACT`.
5. Confirm malformed JSON, oversized requests, unsupported origins and repeated requests return 4xx/429 responses rather than success.
6. Confirm clean URLs and their canonical URLs match (for example `/tools/ai-chat`, not `.html`).
7. Run `npm run audit-global-seo`, `npm run audit-seo`, and `npm test` from a local checkout.
8. Run PageSpeed Insights / Lighthouse on mobile and desktop. Do not claim a score until measured.

## Release controls

- This PR branch creates a Cloudflare preview only.
- Merging the PR to `main` triggers the production deployment configured by the Cloudflare Git integration.
- Search rankings and indexing cannot be guaranteed by code changes; submit the sitemap and inspect Search Console after production deployment.
