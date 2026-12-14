# AIToolsNova — Cloudflare Pages deployment and operations

This guide reflects the current 17-tool portfolio and Pages Functions architecture. It replaces older instructions that referred to retired tools, retired model IDs, or unsupported free-tier guarantees.

## 1. Hosting and build configuration

- Repository: `aitoolsnova01/aitoolsnova`
- Hosting: Cloudflare Pages
- Framework/build command: none; the site is static HTML/CSS/vanilla JavaScript with Pages Functions.
- Build output directory: repository root (`/`).
- Functions directory: `functions/`.
- Keep production deployments connected to `main`; use branch preview deployments for validation before merging.

**Preview deployments do include Pages Functions.** Test `/api/gemini`, `/api/image` and `/api/contact` on a preview URL after configuring the Preview environment bindings and secrets. A preview with missing bindings can return a configuration error even when Production is configured.

## 2. Required Cloudflare bindings

Configure these under the Pages project settings for both Preview and Production environments:

| Binding | Type | Purpose |
|---|---|---|
| `AI` | Workers AI | Required AI provider fallback for text tools and image generation |
| `CONTACT` | KV namespace | Stores contact-form submissions for up to 90 days |

The site does not currently collect email newsletter subscriptions. The newsletter area links to the RSS feed; `/api/subscribe` intentionally returns 503 until a real opt-in, confirmation, unsubscribe and delivery flow is configured. A `SUBSCRIBERS` KV namespace is not required.

### Recommended shared rate limits

Configure Cloudflare Rate Limiting bindings where available:

| Binding | Recommended limit | Purpose |
|---|---:|---|
| `API_LIMITER` | 30 requests / 60 seconds / IP | Text AI API |
| `IMAGE_LIMITER` | 5 requests / 60 seconds / IP | AI image generation |
| `CONTACT_LIMITER` | 5 requests / 600 seconds / IP | Contact form |

If these bindings are absent, the code uses isolate-local best-effort throttles. Those are not a substitute for shared account-level limits.

## 3. Optional provider secrets

Workers AI is the fallback provider, so these external provider keys are optional but can improve model choice and resilience:

| Secret | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google Gemini Developer API |
| `GROQ_API_KEY` | Groq Chat Completions API |
| `DEEPSEEK_API_KEY` | DeepSeek API |
| `CLOUDFLARE_API_TOKEN` | Optional Cloudflare REST fallback |
| `CLOUDFLARE_ACCOUNT_ID` | Required only if using the optional Cloudflare REST fallback |

Optional model overrides:

- `GEMINI_MODEL` — default fallback chain uses Gemini 3.x Flash models.
- `GROQ_MODEL` — optional extra Groq model after the built-in supported models.
- `DEEPSEEK_MODEL` — default is `deepseek-flash`.
- `CLOUDFLARE_MODEL` — optional Workers AI model override.

Do not copy old values such as `gemini-2.0-flash`, `gemini-2.5-flash`, `gemini-flash-latest`, `deepseek-chat`, `llama-3.1-8b-instant` or `llama-3.3-70b-versatile` into Cloudflare settings. Those IDs have been retired or removed from the supported fallback chain.

Provider pricing, rate limits and free allowances change. Check each provider's current pricing and set account-level usage controls before sending public traffic. Do not advertise unlimited or guaranteed-free AI usage.

## 4. Current active tools

AIToolsNova currently exposes 17 tools:

- **AI and productivity:** AI Chat, AI Writer, AI Code Assistant, Text Summarizer, Email Generator.
- **Careers:** Resume Builder, ATS Resume Checker.
- **Creator and social:** Social Media Caption Studio, Hashtag Idea Generator, YouTube Kit.
- **Image workflows:** AI Image Generator, Image Compressor, Image Converter, Image Resizer.
- **PDF workflows:** PDF Converter (text/image to PDF), PDF Merger, PDF Splitter.

Retired calculators, standalone SEO utilities, QR/password generators, old YouTube sub-tools and Background Remover are removed from active navigation and sitemap. Their old URLs redirect to the tools hub or their current replacement. The Background Remover was retired because the Pages deployment does not expose the Images binding used by its previous implementation.

## 5. Contact form and RSS

- Contact submissions are stored in the `CONTACT` KV namespace for up to 90 days.
- The contact form does not send an automatic email receipt. Review submissions in the Cloudflare KV dashboard.
- Email newsletter subscriptions are disabled. Use `/feed.xml` for RSS updates.
- Do not tell visitors that newsletter signup or automatic contact email delivery is active until those services are configured and tested.

## 6. Editorial publishing controls

Scheduled automatic publishing is disabled. Blog and Web Story workflows are manual-only and require explicit editorial approval.

- Dry-run/check mode can be used without publishing approval.
- A real publish run requires `EDITORIAL_APPROVED=1`.
- Verify facts, provider pricing, external links, images/licensing and affiliate disclosures before approving any AI-generated draft.
- Never publish AI drafts solely to increase page count or publishing frequency.

## 7. Pre-merge verification

Run these checks in the repository environment:

```bash
npm test
npm run build
```

The quality gate includes tool inventory, global SEO, broken-link, AdSense-readiness, ATS, API regression and JavaScript syntax checks. If GitHub Actions reports a startup failure with no jobs created, that is an Actions runner/account-level blocker; it is not a successful test run.

Then verify the Cloudflare Pages preview:

1. Open the homepage, tools directory, blog directory and all 17 active tools.
2. Test AI Chat, Writer, Code Assistant, Summarizer, Email, Caption, Hashtag, YouTube and Resume Builder with valid prompts.
3. Test AI Image Generator with a small prompt; confirm error handling, output type and rate limiting.
4. Test image compression, conversion and resizing with JPG, PNG and WebP inputs.
5. Test PDF Converter, Merger and Splitter with valid and invalid files.
6. Submit the contact form and confirm the record appears in the `CONTACT` KV namespace.
7. Confirm retired tool routes redirect and are absent from sitemap, active navigation and indexing lists.
8. Check browser console/network errors, mobile navigation, form states and 404 handling.
9. Run mobile and desktop Lighthouse/PageSpeed tests and record the actual scores; do not invent or assume a score.
10. Review Search Console indexing, canonical URLs, sitemap processing, Manual Actions and Core Web Vitals.

## 8. AdSense release requirements

Code changes cannot guarantee AdSense approval. Before resubmission:

- Confirm About, Contact and Privacy Policy accurately describe the actual operator, contact process and data flows.
- Keep ads away from navigation, forms, download buttons and tool controls.
- Keep the publisher declaration in `ads.txt` consistent with the actual AdSense account.
- Configure Google's certified Privacy & Messaging CMP (or another currently Google-certified CMP integrated with IAB TCF) for personalised advertising in the EEA, UK and Switzerland.
- Review every article for originality, factual accuracy, current external sources, affiliate disclosures and useful reader intent.
- Check Search Console for indexing, manual actions and security issues.

**Do not merge or publish this branch until the preview, account bindings, API tests, editorial checks and AdSense prerequisites are verified.**
