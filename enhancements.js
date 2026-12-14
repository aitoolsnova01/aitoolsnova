/**
 * AIToolsNova - Enhancements
 * Traffic Booster Package: Newsletter, Social Share, Trending, Related, Free Prompts
 * Auto-detects page type and injects relevant UI.
 */
(function () {
  "use strict";

  const path = location.pathname.replace(/\/+$/, "") || "/";
  // Cloudflare Pages serves extensionless URLs (/blog/slug, /tools/ai-chat).
  // Also accept .html for local previews.
  const isHome = path === "/" || path.endsWith("/index") || path.endsWith("/index.html");
  const isBlogList = /\/blogs(\.html)?$/.test(path);
  const isToolsHub = /\/tools(\.html)?$/.test(path);
  const isBlog = path.includes("/blog/") && !isBlogList;
  const isTool = path.includes("/tools/") && !isToolsHub;

  const BASE = path.includes("/blog/") || path.includes("/tools/") ? "../" : "";

  // ---------- Related Content Data ----------
  const RELATED_TOOLS = [
    {"name":"AI Chat","url":"ai-chat","icon":"💬","desc":"AI assistant for questions and everyday tasks"},
    {"name":"AI Writer","url":"ai-writer","icon":"✍️","desc":"Draft and edit content"},
    {"name":"AI Code Assistant","url":"ai-code-assistant","icon":"💻","desc":"Explain and improve code"},
    {"name":"Text Summarizer","url":"text-summarizer","icon":"📝","desc":"Summarize long text"},
    {"name":"AI Image Generator","url":"ai-image-generator","icon":"🎨","desc":"Generate images from prompts"},
    {"name":"Resume Builder","url":"resume-builder","icon":"📄","desc":"Create a resume draft"},
    {"name":"ATS Resume Checker","url":"ats-resume-checker","icon":"🎯","desc":"Review resume structure"},
    {"name":"Email Generator","url":"email-generator","icon":"📧","desc":"Draft professional emails"},
    {"name":"Social Media Caption Studio","url":"instagram-caption","icon":"📸","desc":"Write social captions"},
    {"name":"Hashtag Idea Generator","url":"hashtag-generator","icon":"#️⃣","desc":"Generate relevant hashtag ideas"},
    {"name":"YouTube Kit","url":"youtube-kit","icon":"🎬","desc":"Prepare YouTube titles and descriptions"},
    {"name":"Image Compressor","url":"image-compressor","icon":"🖼️","desc":"Reduce image file size"},
    {"name":"Image Converter","url":"image-converter","icon":"🔄","desc":"Convert image formats"},
    {"name":"Image Resizer","url":"image-resizer","icon":"📐","desc":"Resize images"},
    {"name":"PDF Converter","url":"pdf-converter","icon":"📄","desc":"Create PDFs from text and images"},
    {"name":"PDF Merger","url":"pdf-merger","icon":"📚","desc":"Combine PDF files"},
    {"name":"PDF Splitter","url":"pdf-splitter","icon":"✂️","desc":"Split PDF pages"}
  ];

  const RELATED_BLOGS = [
    { title: "Best Free AI Tools in 2026", url: "best-free-ai-tools-2026" },
    { title: "ChatGPT Alternatives You Must Try", url: "chatgpt-alternatives" },
    { title: "Top 100 AI Tools 2026", url: "top-100-ai-tools-2026" },
    { title: "How to Make Money with AI", url: "how-to-make-money-ai-tools" },
    { title: "AI Tools for Bloggers", url: "ai-writing-tools-bloggers" },
    { title: "AI Productivity Tools", url: "ai-productivity-tools" },
    { title: "AI Tools for Students", url: "ai-tools-for-students" },
    { title: "Complete SEO Guide", url: "seo-guide" }
  ];

  const TRENDING_TOOLS = [
    {"name":"AI Chat","url":"tools/ai-chat","icon":"💬","tag":"Featured","desc":"AI assistant for questions, writing and ideas; provider limits may apply"},
    {"name":"AI Writer","url":"tools/ai-writer","icon":"✍️","tag":"Featured","desc":"Draft and edit content with AI; review generated facts"},
    {"name":"AI Code Assistant","url":"tools/ai-code-assistant","icon":"💻","tag":"Featured","desc":"Generate and explain code; test before deployment"},
    {"name":"AI Image Generator","url":"tools/ai-image-generator","icon":"🎨","tag":"Featured","desc":"Create images from prompts; provider limits may apply"},
    {"name":"ATS Resume Checker","url":"tools/ats-resume-checker","icon":"🎯","tag":"Featured","desc":"Review structure and keyword coverage; no hiring score is guaranteed"},
    {"name":"YouTube Kit","url":"tools/youtube-kit","icon":"🎬","tag":"Featured","desc":"Draft video titles, descriptions and tags"}
  ];

  // Rotating "Tool of the Day" picks — deterministic daily rotation.
  const TOOL_OF_THE_DAY = [
    {"name":"AI Chat","url":"tools/ai-chat","icon":"💬","desc":"Ask questions and develop ideas with AI"},
    {"name":"AI Writer","url":"tools/ai-writer","icon":"✍️","desc":"Draft and edit written content"},
    {"name":"AI Code Assistant","url":"tools/ai-code-assistant","icon":"💻","desc":"Explain and debug code"},
    {"name":"Text Summarizer","url":"tools/text-summarizer","icon":"📝","desc":"Condense long text into key points"},
    {"name":"AI Image Generator","url":"tools/ai-image-generator","icon":"🎨","desc":"Create images from text prompts"},
    {"name":"Resume Builder","url":"tools/resume-builder","icon":"📄","desc":"Build a resume draft from your experience"},
    {"name":"ATS Resume Checker","url":"tools/ats-resume-checker","icon":"🎯","desc":"Review resume structure and keywords"},
    {"name":"Email Generator","url":"tools/email-generator","icon":"📧","desc":"Draft professional emails"},
    {"name":"Social Media Caption Studio","url":"tools/instagram-caption","icon":"📸","desc":"Create captions for social platforms"},
    {"name":"Hashtag Idea Generator","url":"tools/hashtag-generator","icon":"#️⃣","desc":"Generate hashtag suggestions"},
    {"name":"YouTube Kit","url":"tools/youtube-kit","icon":"🎬","desc":"Prepare YouTube titles and descriptions"},
    {"name":"Image Compressor","url":"tools/image-compressor","icon":"🖼️","desc":"Reduce image file size"},
    {"name":"Image Converter","url":"tools/image-converter","icon":"🔄","desc":"Convert supported image formats"},
    {"name":"Image Resizer","url":"tools/image-resizer","icon":"📐","desc":"Resize images for web and social use"},
    {"name":"PDF Converter","url":"tools/pdf-converter","icon":"📄","desc":"Create PDF files from text and images"},
    {"name":"PDF Merger","url":"tools/pdf-merger","icon":"📚","desc":"Combine PDF files"},
    {"name":"PDF Splitter","url":"tools/pdf-splitter","icon":"✂️","desc":"Split PDF pages"}
  ];

  // ---------- Inject Styles ----------
  const style = document.createElement("style");
  style.textContent = `
    .atn-fade-in { animation: atnFadeIn .5s ease }
    @keyframes atnFadeIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:none} }

    /* Newsletter */
    .atn-newsletter { max-width:720px; margin:40px auto; padding:32px 28px; background:linear-gradient(135deg,#4F46E5 0%,#06B6D4 100%); color:#fff; border-radius:20px; text-align:center; box-shadow:0 20px 40px rgba(79,70,229,.25) }
    .atn-newsletter h3 { font-size:1.6rem; font-weight:800; margin-bottom:8px }
    .atn-newsletter p { opacity:.92; margin-bottom:20px; font-size:.98rem }
    .atn-nl-form { display:flex; gap:10px; max-width:480px; margin:0 auto; flex-wrap:wrap }
    .atn-nl-form input { flex:1; min-width:220px; padding:14px 18px; border:none; border-radius:50px; font-size:1rem; outline:none; color:#0F172A }
    .atn-nl-form button { padding:14px 28px; border:none; border-radius:50px; background:#0F172A; color:#fff; font-weight:700; cursor:pointer; transition:transform .2s; font-size:.95rem }
    .atn-nl-form button:hover { transform:translateY(-2px); background:#020617 }
    .atn-nl-msg { margin-top:12px; font-size:.9rem; min-height:20px }

    /* Social Share Sticky */
    .atn-share-bar { position:fixed; left:20px; top:50%; transform:translateY(-50%); display:flex; flex-direction:column; gap:10px; z-index:900 }
    .atn-share-bar a { width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; color:#4F46E5; box-shadow:0 4px 12px rgba(0,0,0,.12); text-decoration:none; font-size:1.15rem; transition:all .2s; border:1px solid #E2E8F0 }
    .atn-share-bar a:hover { transform:scale(1.12); background:#4F46E5; color:#fff }
    .atn-share-bar .atn-share-label { font-size:.7rem; text-align:center; color:#64748B; margin-bottom:2px; font-weight:600; letter-spacing:.5px }
    @media(max-width:900px){ .atn-share-bar{position:static;transform:none;flex-direction:row;justify-content:center;margin:20px auto;padding:12px;background:#F8FAFC;border-radius:14px;max-width:340px} .atn-share-bar .atn-share-label{display:none} }

    /* Related grid */
    .atn-related { max-width:900px; margin:36px auto; padding:0 16px }
    .atn-related h3 { font-size:1.4rem; font-weight:800; margin-bottom:16px; color:#0F172A }
    .atn-related-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:14px }
    .atn-related-card { background:#fff; border:1px solid #E2E8F0; border-radius:14px; padding:16px 18px; text-decoration:none; color:#0F172A; transition:all .2s; display:block }
    .atn-related-card:hover { transform:translateY(-3px); box-shadow:0 10px 24px rgba(79,70,229,.12); border-color:#4F46E5 }
    .atn-related-card .atn-rc-icon { font-size:1.6rem; margin-bottom:6px; display:block }
    .atn-related-card .atn-rc-title { font-weight:700; font-size:.98rem; margin-bottom:2px }
    .atn-related-card .atn-rc-desc { font-size:.82rem; color:#64748B }

    /* Trending Section (home) */
    .atn-trending { max-width:1280px; width:92%; margin:60px auto; padding:0 8px }
    .atn-trending-title { text-align:center; margin-bottom:32px }
    .atn-trending-title h2 { font-size:clamp(1.6rem,3.5vw,2.4rem); font-weight:800; color:#0F172A; margin-bottom:8px }
    .atn-trending-title p { color:#64748B }
    .atn-trending-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:18px }
    .atn-trending-card { background:#fff; border:1px solid #E2E8F0; border-radius:18px; padding:22px; text-decoration:none; color:#0F172A; transition:all .25s; position:relative; overflow:hidden }
    .atn-trending-card:hover { transform:translateY(-4px); box-shadow:0 18px 40px rgba(79,70,229,.15); border-color:#4F46E5 }
    .atn-trending-card::before { content:""; position:absolute; top:0; left:0; right:0; height:4px; background:linear-gradient(90deg,#4F46E5,#06B6D4) }
    .atn-trending-tag { display:inline-block; padding:3px 10px; background:#FEF3C7; color:#92400E; font-size:.72rem; font-weight:700; border-radius:50px; margin-bottom:10px }
    .atn-trending-card .atn-tc-icon { font-size:2rem; margin-bottom:10px; display:block }
    .atn-trending-card .atn-tc-name { font-weight:800; font-size:1.15rem; margin-bottom:4px }
    .atn-trending-card .atn-tc-desc { font-size:.9rem; color:#64748B; margin-bottom:10px }
    .atn-trending-card .atn-tc-cta { color:#4F46E5; font-weight:700; font-size:.88rem }

    /* Free Prompts Banner */
    .atn-freebie { max-width:900px; margin:30px auto; padding:24px 28px; background:#0F172A; color:#fff; border-radius:18px; display:flex; gap:20px; align-items:center; flex-wrap:wrap; justify-content:space-between }
    .atn-freebie h4 { font-size:1.2rem; font-weight:800; margin-bottom:6px }
    .atn-freebie p { color:#CBD5E1; font-size:.92rem }
    .atn-freebie a { display:inline-block; padding:12px 24px; background:linear-gradient(135deg,#4F46E5,#06B6D4); color:#fff; text-decoration:none; border-radius:50px; font-weight:700; font-size:.9rem; white-space:nowrap; transition:transform .2s }
    .atn-freebie a:hover { transform:translateY(-2px) }

    body.dark .atn-related-card { background:#0F172A; border-color:#1E293B; color:#F1F5F9 }
    body.dark .atn-related-card .atn-rc-desc { color:#94A3B8 }
    body.dark .atn-trending-card { background:#0F172A; border-color:#1E293B; color:#F1F5F9 }
    body.dark .atn-trending-card .atn-tc-desc { color:#94A3B8 }
    body.dark .atn-trending-title h2 { color:#F1F5F9 }
    body.dark .atn-related h3 { color:#F1F5F9 }
    body.dark .atn-share-bar a { background:#0F172A; color:#F1F5F9; border-color:#1E293B }
  

    /* Floating buttons: smaller + soft on mobile (desktop stays larger) */
    @media (max-width: 768px) {
      a.floating-donate, a.floating-support,
      .floating-donate, .floating-support {
        padding: 7px 11px !important;
        font-size: 0.68rem !important;
        font-weight: 700 !important;
        opacity: 0.78 !important;
        box-shadow: 0 4px 14px rgba(15,23,42,.18) !important;
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        right: 10px !important;
        line-height: 1.2 !important;
      }
      a.floating-donate, .floating-donate {
        bottom: 62px !important;
        background: linear-gradient(135deg, rgba(255,77,77,.82), rgba(255,123,0,.82)) !important;
      }
      a.floating-support, .floating-support {
        bottom: 14px !important;
        background: linear-gradient(135deg, rgba(79,70,229,.82), rgba(6,182,212,.82)) !important;
      }
      a.floating-donate:active, a.floating-support:active,
      .floating-donate:active, .floating-support:active {
        opacity: 1 !important;
      }
    }

    /* Tool of the Day banner (home + tools hub) */
    .atn-totd { max-width:1280px; width:92%; margin:18px auto 0; padding:0 8px }
    .atn-totd a { display:flex; align-items:center; gap:14px; padding:14px 20px; background:linear-gradient(135deg,#4F46E5 0%,#06B6D4 100%); color:#fff; border-radius:16px; text-decoration:none; box-shadow:0 10px 26px rgba(79,70,229,.28); transition:transform .2s, box-shadow .2s }
    .atn-totd a:hover { transform:translateY(-2px); box-shadow:0 14px 32px rgba(79,70,229,.38) }
    .atn-totd-label { font-size:.68rem; font-weight:800; letter-spacing:1.5px; background:rgba(255,255,255,.18); padding:5px 10px; border-radius:50px; white-space:nowrap }
    .atn-totd-icon { font-size:1.7rem; line-height:1 }
    .atn-totd-body { flex:1; min-width:0 }
    .atn-totd-name { font-size:1.02rem; font-weight:800; line-height:1.3 }
    .atn-totd-desc { font-size:.85rem; opacity:.92; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
    .atn-totd-cta { font-weight:700; font-size:.88rem; white-space:nowrap }
    @media (max-width:640px) {
      .atn-totd a { padding:12px 14px; gap:10px }
      .atn-totd-label { font-size:.6rem; padding:4px 8px }
      .atn-totd-name { font-size:.95rem }
      .atn-totd-desc { display:none }
      .atn-totd-cta { font-size:.8rem }
    }
`;
  document.head.appendChild(style);

  // ---------- Helper: Insert HTML at footer or end of article ----------
  function insertBeforeFooter(node) {
    const footer = document.querySelector("footer, .footer");
    if (footer && footer.parentNode) {
      footer.parentNode.insertBefore(node, footer);
    } else {
      document.body.appendChild(node);
    }
  }

  function insertAfterElement(selector, node) {
    const el = document.querySelector(selector);
    if (el) el.after(node);
    else insertBeforeFooter(node);
  }

  // ---------- Newsletter (all pages except tool pages to keep them focused) ----------
  function buildNewsletter() {
    // Static pages may already contain a data-atn-newsletter placeholder that
    // js/newsletter.js turns into the RSS follow block. Avoid duplicate blocks.
    if (document.querySelector('[data-atn-newsletter]')) return;
    const div = document.createElement("section");
    div.className = "atn-newsletter atn-fade-in";
    div.setAttribute("aria-label", "Follow AIToolsNova updates");
    div.innerHTML = `
      <h3>📬 Follow AIToolsNova updates</h3>
      <p>Follow new guides and tools through the public RSS feed. No email address is collected.</p>
      <a href="${BASE}feed.xml" rel="alternate" type="application/rss+xml" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#0F172A;color:#fff;font-weight:700;text-decoration:none">Open RSS Feed</a>
    `;
    insertBeforeFooter(div);
  }

  // ---------- Social Share (blogs only) ----------
  function buildShareBar() {
    const url = encodeURIComponent(location.href);
    const title = encodeURIComponent(document.title);
    const bar = document.createElement("aside");
    bar.className = "atn-share-bar";
    bar.setAttribute("aria-label", "Share this article");
    bar.innerHTML = `
      <div class="atn-share-label">SHARE</div>
      <a href="https://api.whatsapp.com/send?text=${title}%20${url}" target="_blank" rel="noopener" title="WhatsApp" aria-label="Share on WhatsApp">💚</a>
      <a href="https://twitter.com/intent/tweet?url=${url}&text=${title}" target="_blank" rel="noopener" title="Twitter/X" aria-label="Share on Twitter">𝕏</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener" title="Facebook" aria-label="Share on Facebook">f</a>
      <a href="https://www.linkedin.com/sharing/share-offsite/?url=${url}" target="_blank" rel="noopener" title="LinkedIn" aria-label="Share on LinkedIn">in</a>
      <a href="https://t.me/share/url?url=${url}&text=${title}" target="_blank" rel="noopener" title="Telegram" aria-label="Share on Telegram">✈️</a>
      <a href="#" id="atnCopyLink" title="Copy Link" aria-label="Copy Link">🔗</a>
    `;
    document.body.appendChild(bar);
    bar.querySelector("#atnCopyLink").addEventListener("click", (e) => {
      e.preventDefault();
      navigator.clipboard.writeText(location.href).then(() => {
        const orig = e.currentTarget.textContent;
        e.currentTarget.textContent = "✅";
        setTimeout(() => { e.currentTarget.textContent = orig; }, 1400);
      });
    });
  }

  // ---------- Cookie preference control ----------
  function buildCookieSettingsLink() {
    if (document.querySelector('[data-atn-cookie-settings], button[onclick*="atnOpenCookieSettings"]')) return;
    if (typeof window.atnOpenCookieSettings !== 'function') return;
    const footer = document.querySelector('footer .footer-bottom, footer .container, footer');
    if (!footer) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Cookie settings';
    button.setAttribute('data-atn-cookie-settings', '1');
    button.style.cssText = 'margin:8px;padding:6px 10px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer;';
    button.addEventListener('click', function () { window.atnOpenCookieSettings(); });
    footer.appendChild(button);
  }

  // ---------- Related Tools / Blogs ----------
  function buildRelated() {
    const isToolPage = isTool;
    const isBlogPage = isBlog;
    if (!isToolPage && !isBlogPage) return;

    // Random shuffle helper
    const pick = (arr, n, exclude) => arr.filter(x => !exclude || !x.url.includes(exclude))
      .sort(() => Math.random() - 0.5).slice(0, n);

    const currentSlug = path.split("/").pop().replace("", "");

    const section = document.createElement("section");
    section.className = "atn-related atn-fade-in";

    // Related tools
    const tools = pick(RELATED_TOOLS, 4, currentSlug);
    const toolsHtml = tools.map(t => `
      <a class="atn-related-card" href="${BASE}tools/${t.url}">
        <span class="atn-rc-icon">${t.icon}</span>
        <div class="atn-rc-title">${t.name}</div>
        <div class="atn-rc-desc">${t.desc}</div>
      </a>`).join("");

    // Related blogs
    const blogs = pick(RELATED_BLOGS, 4, currentSlug);
    const blogsHtml = blogs.map(b => `
      <a class="atn-related-card" href="${BASE}blog/${b.url}">
        <span class="atn-rc-icon">📖</span>
        <div class="atn-rc-title">${b.title}</div>
        <div class="atn-rc-desc">Read the guide →</div>
      </a>`).join("");

    section.innerHTML = `
      <h3>🛠️ You Might Also Like</h3>
      <div class="atn-related-grid">${toolsHtml}</div>
      <h3 style="margin-top:28px">📚 More From Our Blog</h3>
      <div class="atn-related-grid">${blogsHtml}</div>
    `;
    insertBeforeFooter(section);
  }

  // ---------- Free ChatGPT Prompts Banner (blogs only) ----------
  function buildFreebieBanner() {
    if (!isBlog && !isBlogList) return;
    const banner = document.createElement("section");
    banner.className = "atn-freebie atn-fade-in";
    banner.innerHTML = `
      <div style="flex:1; min-width:240px;">
        <h4>🎁 Free: 100 Powerful ChatGPT Prompts</h4>
        <p>Instant download. No signup needed. Boost productivity today.</p>
      </div>
      <a href="${BASE}free-chatgpt-prompts">Get Free PDF →</a>
    `;
    insertBeforeFooter(banner);
  }

  // ---------- Trending Tools (home only) ----------
  function buildTrending() {
    if (!isHome) return;
    if (document.getElementById('trending-widget') || document.getElementById('trending-tools')) return;
    const section = document.createElement("section");
    section.className = "atn-trending atn-fade-in";
    section.id = "trending-tools";
    // Reserve min-height to prevent CLS when content is injected
    section.style.minHeight = "420px";
    section.innerHTML = `
      <div class="atn-trending-title">
        <h2>Featured Tools</h2>
        <p>A selection of tools across AI, documents and everyday tasks</p>
      </div>
      <div class="atn-trending-grid">
        ${TRENDING_TOOLS.map(t => `
          <a class="atn-trending-card" href="${t.url}">
            <span class="atn-trending-tag">${t.tag}</span>
            <span class="atn-tc-icon">${t.icon}</span>
            <div class="atn-tc-name">${t.name}</div>
            <div class="atn-tc-desc">${t.desc}</div>
            <div class="atn-tc-cta">Try Free →</div>
          </a>`).join("")}
      </div>
    `;
    // Insert BELOW-FOLD (before footer) to avoid above-the-fold layout shift
    insertBeforeFooter(section);
  }

  // ---------- Tool of the Day (home + tools hub) ----------
  function buildToolOfDay() {
    if (!isHome && !isToolsHub) return;
    if (document.getElementById("atn-tool-of-day")) return; // inject once
    // Deterministic pick: same tool all day, rotates daily.
    const tool = TOOL_OF_THE_DAY[Math.floor(Date.now() / 86400000) % TOOL_OF_THE_DAY.length];
    const banner = document.createElement("section");
    banner.className = "atn-totd atn-fade-in";
    banner.id = "atn-tool-of-day";
    banner.setAttribute("aria-label", "Tool of the day");
    banner.innerHTML = `
      <a href="${BASE}${tool.url}">
        <span class="atn-totd-label">⭐ TOOL OF THE DAY</span>
        <span class="atn-totd-icon" aria-hidden="true">${tool.icon}</span>
        <span class="atn-totd-body">
          <span class="atn-totd-name">${tool.name}</span>
          <span class="atn-totd-desc">${tool.desc}</span>
        </span>
        <span class="atn-totd-cta">Try free →</span>
      </a>
    `;
    // Insert right after the hero/header section.
    const hero = document.querySelector(".hero, .page-hero");
    if (hero) hero.insertAdjacentElement("afterend", banner);
    else insertBeforeFooter(banner);
  }

  // ---------- Mid-article ad injection for blog posts ----------
  function buildMidArticleAd() {
    if (!isBlog) return;
    // Find the main article body
    const article = document.querySelector('article, .blog-content, main article, main .container');
    if (!article) return;
    // Skip if already injected
    if (article.querySelector('.atn-mid-ad')) return;
    // Get all <p> tags inside article
    const paragraphs = article.querySelectorAll(':scope > p, :scope .container > p, :scope section > p');
    if (paragraphs.length < 4) return;
    // Insert after the 3rd paragraph (~mid-article for average reading start)
    const insertAfter = paragraphs[Math.min(3, Math.floor(paragraphs.length / 2))];

    const adWrap = document.createElement('div');
    adWrap.className = 'atn-mid-ad';
    adWrap.setAttribute('aria-label', 'Advertisement');
    adWrap.style.cssText = 'margin:32px auto;padding:14px;max-width:728px;text-align:center;';
    adWrap.innerHTML = `
      <div style="color:#94A3B8;font-size:.68rem;letter-spacing:1px;margin-bottom:6px;">ADVERTISEMENT</div>
      <ins class="adsbygoogle"
           style="display:block;text-align:center;min-height:100px;"
           data-ad-client="ca-pub-2278101269918728"
           data-ad-slot="1700790558"
           data-ad-format="fluid"
           data-ad-layout="in-article"
           data-full-width-responsive="true"></ins>
    `;
    insertAfter.insertAdjacentElement('afterend', adWrap);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  }

  // ---------- Init (deferred to idle to avoid blocking main thread) ----------
  const isLegal = /\/(privacy-policy|terms-and-conditions|disclaimer|cookie-policy)(\.html)?$/.test(path)
    || /\/(404)(\.html)?$/.test(path);

  function initEnhancements() {
    try { if (!isTool && !isLegal) buildNewsletter(); } catch (e) {}
    try { buildCookieSettingsLink(); } catch (e) {}
    try { if (isBlog) buildShareBar(); } catch (e) {}
    try { buildRelated(); } catch (e) {}
    try { buildFreebieBanner(); } catch (e) {}
    try { buildTrending(); } catch (e) {}
    try { buildToolOfDay(); } catch (e) {}
    try { buildMidArticleAd(); } catch (e) {}
  }
  function scheduleInit() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(initEnhancements, { timeout: 2000 });
    } else {
      setTimeout(initEnhancements, 400);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener("DOMContentLoaded", scheduleInit);
  } else {
    scheduleInit();
  }
})();
