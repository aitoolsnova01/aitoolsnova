# AIToolsNova — Earnings Roadmap (2027-2030)
## Step-by-step: website ready hai, ab earning kaise start hogi

### STEP 1 — Publish karo (Manus)
- Preview mein site dekho. Dashboard se **Publish** karo.
- Custom domain `aitoolsnova.com` connect karo (Dashboard → Domains). Domain purane Cloudflare setup par hai to DNS Manus publish URL ki taraf point karo.

### STEP 2 — Google Search Console (indexing)
1. https://search.google.com/search-console → Add property → `aitoolsnova.com`
2. Ownership verify karo (DNS TXT ya HTML file).
3. Left menu → Sitemaps → `sitemap.xml` submit karo. (Hamari sitemap har page auto-list karti hai — 36 URLs.)
4. URL Inspection mein homepage + 2-3 tool pages → Request Indexing.
5. Har hafte: Pages report dekho. "Indexed" badhna chahiye. Errors (404/soft-404) fix karo.

### STEP 3 — Traffic badhao (2027-2030 SEO routine)
- Har month 2 naye guides blog mein add karo (generator mein ARTICLES array).
- Har tool page par monthly: nayi FAQ, example, screenshot-type content.
- Backlinks: free tool directories, Product Hunt, Reddit/Quora helpful answers (spam nahi).
- AI Search: robots.txt mein GPTBot/ClaudeBot/PerplexityBot allowed hai — pages AI answers mein cite honge.

### STEP 4 — Google AdSense (approval)
1. Domain par site live + GSC mein pages indexed ho jaye (min. 20-30 pages hamare paas ready hain).
2. https://adsense.google.com → apply → site URL add karo → ad code `public/index.html` ke `<head>` mein jo commented placeholder hai, wahan apna `ca-pub-XXXX` lagao.
3. `ads.txt` mein `pub-YOUR_ADSENSE_ID` ko apni ID se replace karo, regenerate karo.
4. Approval 1-4 hafte lag sakta hai. Rejection aaye to reason fix karke re-apply (hamara `google-adsense-approval-guide` article checklist hai).
5. Rules: apne ads par click mat karo, tool buttons ke upar ad mat lagao.

### STEP 5 — Affiliate commission (turant shuru ho sakta hai)
Abhi links placeholder hain (`YOUR_AFFILIATE_ID`). In programs mein free join karo, apni ID lo, phir `scripts/generate.mjs` mein AFF + picks URLs replace karke regenerate karo:
- Jasper AI (30% recurring) — jasper.ai affiliate program
- Copy.ai — copy.ai affiliate program
- Canva — canva.com affiliate program
- Semrush — semrush.com affiliates (high payout)
- vidIQ — vidiq.com affiliate
- Resume.io — resume.io affiliate

Har tool page + Best AI Tools 2027 page par already affiliate boxes lage hain — bas ID badalna hai.

### STEP 6 — Monthly routine (30 min/week)
- GSC: kaunse pages impressions la rahe hain → unhi topics par content badhao.
- AdSense dashboard: RPM dekho; kam RPM pages par content depth badhao.
- Affiliate dashboard: clicks vs sales → best-converting tool pages par placement sudharo.
- Nayi trending tool demand aaye (e.g. AI video) → generator mein tool add karo, regenerate, sitemap auto-update.

### Honest expectations
- Indexing: days-weeks. Pehli ranking: 1-3 months (competition par depend).
- AdSense approval: content + traffic signals par depend, guarantee nahi.
- Earning: traffic × RPM + affiliate sales. Consistent publishing hi lever hai — 2027-2030 mein calculators + AI tools evergreen demand mein rahenge.

## Files
- `scripts/generate.mjs` — poori site generator (tools, pages, sitemap auto)
- `public/` — publish output (36 pages + sitemap.xml + robots.txt + llms.txt)
- `architecture.md` / `requirements.md` — strategy docs
