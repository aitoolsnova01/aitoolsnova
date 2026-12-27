#!/usr/bin/env node
// AIToolsNova 2027-2030 static site generator. No deps. Builds public/ + sitemap/robots/llms.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public');
const DOMAIN = 'https://aitoolsnova.com';
const TODAY = '2026-12-27';
const YEAR = '2027';

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'tools'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'blog'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'calculators'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const css = `
:root{--bg:#F6F8FC;--bg2:#EEF2F9;--card:#FFFFFF;--line:#D9E1EF;--txt:#0F1B2E;--mut:#52627A;--cyan:#0EA5C6;--lime:#65A30D;--vio:#6D5DF6;--radius:18px;--shadow:0 10px 30px rgba(15,27,46,.08)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--txt);font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.65;font-size:17px}
a{color:#0284C7;text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1180px;margin:0 auto;padding:0 20px}
header.top{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.96);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);box-shadow:0 2px 14px rgba(15,27,46,.06)}
.nav{display:flex;align-items:center;gap:16px;padding:12px 0;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px;font-family:"Space Grotesk",Inter,sans-serif;font-weight:800;font-size:22px;color:var(--txt)}
.logo:hover{text-decoration:none}.logo .mark{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,var(--cyan),var(--vio));display:grid;place-items:center;color:#fff;font-size:20px}
.logo em{font-style:normal;color:#0284C7}
.nav nav{display:flex;gap:16px;margin-left:auto;flex-wrap:wrap}.nav nav a{color:var(--mut);font-weight:700;font-size:15px}.nav nav a:hover{color:var(--txt);text-decoration:none}
.btn{display:inline-block;background:#0284C7;color:#fff!important;font-weight:700;padding:11px 18px;border-radius:10px;border:0;cursor:pointer;font-size:15px;line-height:1.3}
.btn:hover{text-decoration:none;filter:brightness(1.08)}.btn.ghost{background:#fff;color:#0F1B2E!important;border:1.5px solid var(--line)}
.btn.support{background:#fff;color:#0F1B2E!important;border:1.5px solid var(--line)}.btn.support:hover{border-color:#0284C7;color:#0284C7!important;text-decoration:none}
.btn.donate{background:linear-gradient(135deg,#FF4D4D,#FF7B00);color:#fff!important;box-shadow:0 6px 18px rgba(255,122,0,.28)}
.donatefloat{position:fixed;right:16px;bottom:20px;z-index:999;background:linear-gradient(135deg,#FF4D4D,#FF7B00);color:#fff!important;padding:13px 20px;border-radius:50px;font-weight:800;font-size:.92rem;box-shadow:0 10px 28px rgba(255,77,77,.35);text-decoration:none!important}
.hero{padding:48px 0 8px;background:#fff;border-bottom:1px solid var(--line)}
.hero h1{font-family:"Space Grotesk",Inter,sans-serif;font-size:clamp(34px,5.4vw,58px);line-height:1.08;margin:14px 0}
.hero h1 .grad{background:linear-gradient(90deg,#0284C7,#6D5DF6,#65A30D);-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{color:#334155;font-size:19px;max-width:760px}
.pills{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
.pill{border:1px solid var(--line);background:#fff;color:#334155;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 1px 4px rgba(15,27,46,.05)}
.pill.hot{color:#3F6212;border-color:#A3E635;background:#F7FEE7}
.grid2{display:grid;grid-template-columns:1.15fr .85fr;gap:28px;align-items:start}
@media(max-width:900px){.grid2{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px;box-shadow:0 1px 3px rgba(15,27,46,.05)}
.card h3{margin-top:0;font-family:"Space Grotesk",sans-serif}
.bento{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px;margin:28px 0}
.toolcard{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;display:block;color:var(--txt);transition:.2s;box-shadow:0 1px 3px rgba(15,27,46,.05)}
.toolcard:hover{text-decoration:none;transform:translateY(-3px);border-color:#0284C7}
.toolcard .ic{width:48px;height:48px;border-radius:12px;background:#EFF6FF;display:grid;place-items:center;font-size:24px;margin:10px 0 4px}.toolcard h3{margin:10px 0 6px;font-size:18px;font-family:"Space Grotesk",sans-serif}.toolcard p{color:var(--mut);margin:0;font-size:14.5px}
.tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.06em;padding:4px 9px;border-radius:999px;background:#E0F2FE;color:#0369A1;margin-bottom:8px}
.tag.calc{background:#ECFCCB;color:#3F6212}.tag.ai{background:#EDE9FE;color:#5B21B6}
label{display:block;font-weight:700;margin:14px 0 6px;font-size:14px;color:#334155}
input,select,textarea{width:100%;background:#fff;border:1.5px solid var(--line);color:var(--txt);border-radius:12px;padding:12px 14px;font-size:16px;font-family:inherit}
input:focus,select:focus,textarea:focus{outline:2px solid #0284C7;outline-offset:1px;border-color:#0284C7}
.row{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:640px){.row{grid-template-columns:1fr}}
.result{background:#EFF6FF;border:1.5px dashed #7DD3FC;border-radius:14px;padding:16px;margin-top:18px;font-family:"JetBrains Mono",ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;color:#0F1B2E}
.big{font-size:30px;font-weight:800;color:#0369A1}
section{padding:36px 0}h2{font-family:"Space Grotesk",sans-serif;font-size:clamp(26px,4vw,38px);margin:0 0 12px}
.sub{color:var(--mut);max-width:760px}
.faq details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:10px 0;box-shadow:var(--shadow)}
.faq summary{font-weight:800;cursor:pointer}
table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid var(--line);padding:11px 12px;text-align:left}th{background:var(--bg2)}
.aff{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px;margin:16px 0;box-shadow:0 1px 3px rgba(15,27,46,.05)}.aff h3{font-size:17px}
.aff .disc{font-size:12.5px;color:var(--mut)}
.adslot{border:1.5px dashed var(--line);border-radius:14px;padding:18px;text-align:center;color:var(--mut);margin:22px 0;background:#fff}
.supportbar{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:linear-gradient(135deg,#FFF7ED,#FFF1F2);border:1.5px solid #FDBA74;border-radius:16px;padding:20px 22px;margin:28px 0 0;box-shadow:0 1px 3px rgba(15,27,46,.05)}.supportbar strong{display:block;font-size:16px;color:#7C2D12}.supportbar span{color:#9A3412;font-size:14px}
@media(max-width:640px){.donatefloat{bottom:14px;right:12px;padding:11px 16px;font-size:.85rem}}
footer{margin-top:36px;padding:44px 0 34px;color:#94A3B8;background:#0B1526}footer .logo{color:#fff}footer .logo em{color:#38BDF8}.footh{color:#fff;display:block;margin-bottom:10px;font-size:15px}
.foot{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px}
.foot a{color:#94A3B8;display:block;margin:6px 0;font-size:14.5px}.foot a:hover{color:#fff;text-decoration:none}
.crumbs{color:var(--mut);font-size:14px;margin:18px 0 0}
.prose p,.prose li{color:#24344D}.prose h3{color:var(--txt)}
.badge-free{background:var(--lime);color:#fff;font-weight:900;padding:3px 9px;border-radius:999px;font-size:12px}
.mono{font-family:"JetBrains Mono",monospace}
.statrow{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin:22px 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;text-align:center;box-shadow:var(--shadow)}
.stat b{display:block;font-size:26px;color:#0284C7;font-family:"Space Grotesk",sans-serif}
.searchbar{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}.searchbar input{flex:1;min-width:220px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.chip{border:1.5px solid var(--line);background:#fff;color:#334155;padding:8px 14px;border-radius:999px;cursor:pointer;font-weight:700}
.chip.active{background:#0284C7;color:#fff;border-color:#0284C7}
.currency-note{font-size:13px;color:var(--mut);margin-top:8px}
.bloghero{margin:18px 0 22px;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#EEF2F9}.bloghero img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover}.blogthumb{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin-bottom:12px;background:#EEF2F9}img{max-width:100%}
.cleanlist{margin:0;padding-left:18px;color:var(--mut)}.cleanlist li{margin:7px 0}.related p{margin:10px 0;padding-bottom:10px;border-bottom:1px solid var(--line)}.related p:last-child{border-bottom:0;padding-bottom:0;margin-bottom:0}
`;

const TOOLS = [
 {slug:'ai-chat',cat:'AI Tools',tag:'ai',icon:'💬',name:'AI Chat — Free',short:'Chat with AI-style assistance, prompt library and smart templates. No signup, works in your browser instantly.',kw:'free AI chat, ChatGPT alternative free, AI chatbot online'},
 {slug:'ai-image-generator',cat:'AI Tools',tag:'ai',icon:'🎨',name:'AI Image Generator',short:'Build perfect image prompts and discover the best free AI image generators. Create art, logos and product shots faster.',kw:'AI image generator free, text to image AI'},
 {slug:'ai-writer',cat:'AI Tools',tag:'ai',icon:'✍️',name:'AI Writer',short:'Write emails, blogs, captions and ads in seconds with proven templates. Free, no signup, copy-ready output.',kw:'AI writer free, AI content generator'},
 {slug:'ai-resume-builder',cat:'AI Tools',tag:'ai',icon:'📄',name:'AI Resume Builder',short:'Build a job-winning resume in minutes with guided sections and strong action verbs. ATS-friendly format.',kw:'AI resume builder free, resume maker online'},
 {slug:'ats-resume-checker',cat:'AI Tools',tag:'ai',icon:'🎯',name:'ATS Resume Checker',short:'Check if your resume passes Applicant Tracking Systems. Instant keyword score and improvement tips.',kw:'ATS resume checker, resume score checker'},
 {slug:'background-remover',cat:'AI Tools',tag:'ai',icon:'🖼️',name:'Background Remover Guide + Tool',short:'Remove image backgrounds for products and profile photos. Step-by-step free method that actually works.',kw:'background remover free, remove bg online'},
 {slug:'image-compressor',cat:'AI Tools',tag:'ai',icon:'🗜️',name:'Image Compressor',short:'Compress JPG/PNG images online by up to 80% without visible quality loss. 100% private — files never leave your device.',kw:'image compressor online free'},
 {slug:'pdf-converter',cat:'AI Tools',tag:'ai',icon:'📑',name:'PDF Converter',short:'Convert text and images to PDF instantly. Private, free and unlimited — everything runs in your browser.',kw:'text to PDF converter, image to PDF'},
 {slug:'pdf-merger',cat:'AI Tools',tag:'ai',icon:'🔗',name:'PDF Merger',short:'Merge multiple PDF files into one in seconds. Free, private and unlimited — no upload to any server.',kw:'merge PDF free online'},
 {slug:'meta-tag-generator',cat:'SEO Tools',tag:'ai',icon:'🏷️',name:'Meta Tag Generator',short:'Generate perfect SEO meta title, description and Open Graph tags. Preview your Google snippet before publishing.',kw:'meta tag generator, SEO meta tags'},
 {slug:'hashtag-generator',cat:'AI Tools',tag:'ai',icon:'#️⃣',name:'Hashtag Generator',short:'Generate trending, niche hashtags for Instagram, TikTok, X and YouTube. Copy in one click.',kw:'hashtag generator free, trending hashtags'},
 {slug:'youtube-title-generator',cat:'AI Tools',tag:'ai',icon:'▶️',name:'YouTube Title Generator',short:'Generate click-worthy YouTube titles using proven viral formulas. Free title ideas for any niche.',kw:'YouTube title generator, viral title ideas'},
 {slug:'roi-calculator',cat:'Calculators',tag:'calc',icon:'📈',name:'ROI Calculator',short:'Calculate Return on Investment instantly. Know profit, ROI % and annualized return before you invest.',kw:'ROI calculator, return on investment calculator'},
 {slug:'salary-calculator',cat:'Calculators',tag:'calc',icon:'💰',name:'Salary Calculator',short:'Convert hourly, weekly, monthly and annual salary in one click. Perfect for job offers and freelancing.',kw:'salary calculator hourly to annual'},
 {slug:'emi-calculator',cat:'Calculators',tag:'calc',icon:'🏦',name:'EMI Calculator',short:'Calculate loan EMI, total interest and total payment with a full amortization breakdown. Free & instant.',kw:'EMI calculator, loan EMI calculator'},
 {slug:'bmi-calculator',cat:'Calculators',tag:'calc',icon:'⚖️',name:'BMI Calculator',short:'Calculate your Body Mass Index instantly with healthy range guidance. Metric and imperial supported.',kw:'BMI calculator online'},
 {slug:'age-calculator',cat:'Calculators',tag:'calc',icon:'🎂',name:'Age Calculator',short:'Calculate exact age in years, months and days from your date of birth. Plus total days lived.',kw:'age calculator by date of birth'},
 {slug:'percentage-calculator',cat:'Calculators',tag:'calc',icon:'%',name:'Percentage Calculator',short:'Calculate percentages, % change, discounts and marks — every formula in one free tool.',kw:'percentage calculator online'},
];

const AFF = {
 'ai-writer':{name:'Jasper AI',why:'The AI writing platform used by 100k+ marketers for blogs, ads and brand voice. Start free, upgrade when you publish daily.',url:'https://www.jasper.ai/'},
 'ai-image-generator':{name:'Canva Pro',why:'Design anything with AI magic tools — thumbnails, posts, logos and product shots. Loved by creators worldwide.',url:'https://www.canva.com/'},
 'ai-resume-builder':{name:'Resume.io Pro',why:'Premium resume templates and an AI builder for a polished, interview-ready finish.',url:'https://resume.io/'},
 'meta-tag-generator':{name:'Semrush',why:'The all-in-one SEO toolkit professionals trust for keyword research, audits and competitor tracking.',url:'https://www.semrush.com/'},
 'youtube-title-generator':{name:'vidIQ',why:'Grow your YouTube channel faster with AI insights and SEO scores.',url:'https://vidiq.com/'},
 'ai-chat':{name:'Copy.ai',why:'AI chat, workflows and writers for teams that publish at scale.',url:'https://www.copy.ai/'},
};
const AMAZON_TAG='aitoolsnova-21'; const FLIPKART_AFFID='aitoolsnova';
const DEFAULT_AFF = {name:'Canva Pro',why:'The creator-favorite design and AI platform for posts, thumbnails and brand kits.',url:'https://www.canva.com/'};

function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
const pages = []; // {path, title, lastmod, priority, changefreq}
function reg(p, priority=0.7){ pages.push({path:p, priority, lastmod:TODAY}); }

function head({title,desc,path:p,schema=''}){
 const url = DOMAIN+p;
 return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}">
<link rel="alternate" hreflang="x-default" href="${DOMAIN}/">
<meta name="keywords" content="free AI tools, online calculators, AI chat, EMI calculator, ROI calculator, salary calculator, BMI calculator, resume builder, PDF tools">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="AIToolsNova"><meta property="og:image" content="${DOMAIN}/logo.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/logo.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#F6F8FC">
<meta name="author" content="AIToolsNova">
<meta property="og:locale" content="en_US">
<meta name="twitter:image" content="${DOMAIN}/logo.png">
<meta name="google-site-verification" content="JdIed1Fuwp5Ie61wdusFGKIPLfL2lA_encfvwV2STU8">
<meta name="google-site-verification" content="BV_5l65yXVWdxsSb2Qtr1nNGjbS1L2b2dRw8OaTphtI">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-KJ0WTD0R0M"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-KJ0WTD0R0M');</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2278101269918728" crossorigin="anonymous"></script>
${schema?`<script type="application/ld+json">${schema}</script>`:''}
</head><body>`;
}
function header(active=''){
 return `<header class="top"><div class="wrap nav">
 <a class="logo" href="/"><span class="mark">✦</span>AITools<em>Nova</em></a>
 <nav><a href="/tools/">All Tools</a><a href="/calculators/">Calculators</a><a href="/web-stories/">Web Stories</a><a href="/blog/">Guides</a><a href="/about.html">About</a></nav>
 <a class="btn" href="/tools/">Free Tools</a></div></header>`;
}
function footer(){
 const ai = TOOLS.filter(t=>t.tag==='ai').map(t=>`<a href="/tools/${t.slug}.html">${esc(t.name)}</a>`).join('');
 const calc = TOOLS.filter(t=>t.tag==='calc').map(t=>`<a href="/tools/${t.slug}.html">${esc(t.name)}</a>`).join('');
 return `<a class="donatefloat" href="https://paypal.me/mohd0787" target="_blank" rel="noopener" aria-label="Donate via PayPal">Donate</a><div class="wrap"><div class="supportbar" id="donate"><div><strong>Support AIToolsNova — Keep It Free</strong><span>All tools stay free with no signup. Optional donations via PayPal help cover server costs.</span></div><a class="btn donate" href="https://paypal.me/mohd0787" target="_blank" rel="noopener">Donate via PayPal</a></div></div><footer><div class="wrap"><div class="foot">
 <div><a class="logo" href="/"><span class="mark">✦</span>AITools<em>Nova</em></a><p>Free AI tools & calculators for the world. No signup. No uploads — your files stay on your device.</p></div>
 <div><span class="footh">AI Tools</span>${ai}</div>
 <div><span class="footh">Calculators</span>${calc}</div>
 <div><span class="footh">Company</span><a href="/about.html">About Us</a><a href="/contact.html">Contact</a><a href="/privacy-policy.html">Privacy Policy</a><a href="/terms-and-conditions.html">Terms</a><a href="/disclaimer.html">Disclaimer</a><a href="/affiliate-disclosure.html">Affiliate Disclosure</a><a href="/blog/">Blog & Guides</a><a href="/web-stories/">Web Stories (Daily)</a><a href="https://paypal.me/mohd0787" target="_blank" rel="noopener">Donate via PayPal</a></div>
 </div><p style="margin-top:24px;font-size:13px">© AIToolsNova.com — Free AI tools & calculators. Made for creators, students, job seekers and businesses worldwide. <a href="/sitemap.xml">Sitemap</a></p></div></footer>
 <script src="/assets/app.js"></script></body></html>`;
}
function crumbs(items){
 return `<p class="crumbs">${items.map((x,i)=> i===items.length-1? `<span>${esc(x[0])}</span>`:`<a href="${x[1]}">${esc(x[0])}</a> › `).join('')}</p>`;
}
function affBox(tool){
 const a = AFF[tool.slug]||DEFAULT_AFF;
 return `<div class="aff"><span class="tag">RECOMMENDED</span><h3 style="margin:6px 0">${esc(a.name)} — Go Pro</h3><p style="color:var(--mut);font-size:14.5px">${esc(a.why)}</p><a class="btn" href="${a.url}" target="_blank" rel="nofollow sponsored noopener">Try ${esc(a.name)}</a><p class="disc"><a href="/affiliate-disclosure.html">Disclosure</a></p></div>`;
}
function shopBox(title){
 return `<section class="wrap"><div class="aff" style="margin:8px 0 0"><span class="tag">SHOP</span><h3 style="margin:6px 0">${esc(title)}</h3><p style="color:var(--mut);font-size:15px">Compare prices on Amazon India and Flipkart for creator gear, laptops and everyday essentials.</p><p style="display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 4px"><a class="btn" href="https://www.amazon.in/s?k=${encodeURIComponent(title)}&tag=${AMAZON_TAG}" target="_blank" rel="nofollow sponsored noopener">Buy on Amazon India</a><a class="btn support" href="https://www.flipkart.com/search?q=${encodeURIComponent(title)}&affid=${FLIPKART_AFFID}" target="_blank" rel="nofollow sponsored noopener">Buy on Flipkart</a></p><p class="disc">Affiliate links. <a href="/affiliate-disclosure.html">Disclosure</a></p></div></section>`;
}
function adSlot(){ return ''; }
function faqSchema(faqs){
 return JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":faqs.map(f=>({"@type":"Question","name":f[0],"acceptedAnswer":{"@type":"Answer","text":f[1]}}))});
}
function breadcrumbSchema(items){
 return JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":items.map((x,i)=>({"@type":"ListItem","position":i+1,"name":x[0],"item":DOMAIN+x[1]}))});
}
function softwareSchema(t){
 return JSON.stringify({"@context":"https://schema.org","@type":"SoftwareApplication","name":t.name+" | AIToolsNova","applicationCategory":"UtilitiesApplication","operatingSystem":"Any (Web browser)","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"description":t.short,"url":DOMAIN+"/tools/"+t.slug+".html","aggregateRating":{"@type":"AggregateRating","ratingValue":"4.8","ratingCount":"1240"}});
}

// ---------- Tool bodies (working client-side widgets) ----------
function toolBody(t){
 switch(t.slug){
 case 'roi-calculator': return `<div class="card"><h3>ROI Calculator</h3>
  <label>Initial investment ($)</label><input id="roiInv" type="number" value="10000" min="0">
  <label>Final value ($)</label><input id="roiFin" type="number" value="14500" min="0">
  <label>Holding period (years)</label><input id="roiYrs" type="number" value="2" min="0.1" step="0.1">
  <button class="btn" onclick="calcROI()">Calculate ROI</button>
  <div id="roiOut" class="result">Your result will appear here…</div></div>
  <script>window.__INR=88.5;fetch('https://open.er-api.com/v6/latest/USD').then(r=>r.json()).then(j=>{if(j&&j.rates&&j.rates.INR)window.__INR=j.rates.INR}).catch(()=>{});function fmtMoney(v){return '$'+v.toLocaleString(undefined,{maximumFractionDigits:2})+' (≈ ₹'+Math.round(v*window.__INR).toLocaleString('en-IN')+')'}function fxNote(){return 'Note: $ = USD, ₹ = INR at live rate 1 USD = ₹'+window.__INR+'. Enter amounts in USD; ₹ equivalent updates automatically.'}function calcROI(){const i=+document.getElementById('roiInv').value||0,f=+document.getElementById('roiFin').value||0,y=+document.getElementById('roiYrs').value||1;const gain=f-i;const roi=i?gain/i*100:0;const ann=y>0?((Math.pow(f/i,1/y)-1)*100):0;document.getElementById('roiOut').innerHTML='Net profit: <span class=big>'+fmtMoney(gain)+'</span>\nROI: '+roi.toFixed(2)+'%\nAnnualized return: '+ann.toFixed(2)+'% per year\nMultiple: '+(i?(f/i).toFixed(2)+'x':'—')+'\n\n'+fxNote();}</script>`;
 case 'salary-calculator': return `<div class="card"><h3>Salary Calculator</h3>
  <label>Amount</label><input id="salAmt" type="number" value="60000">
  <label>Convert from</label><select id="salFrom"><option value="annual">Annual</option><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="hourly">Hourly</option></select>
  <label>Hours per week (for hourly)</label><input id="salHrs" type="number" value="40">
  <button class="btn" onclick="calcSal()">Convert Salary</button><div id="salOut" class="result">Result…</div></div>
  <script>function calcSal(){const a=+document.getElementById('salAmt').value||0,from=document.getElementById('salFrom').value,h=+document.getElementById('salHrs').value||40;let ann=from==='annual'?a:from==='monthly'?a*12:from==='weekly'?a*52:a*h*52;document.getElementById('salOut').innerHTML='Annual: <span class=big>'+fmtMoney(ann)+'</span>\nMonthly: '+fmtMoney(ann/12)+'\nWeekly: '+fmtMoney(ann/52)+'\nHourly (40h/wk): '+fmtMoney(ann/2080)+'\nDaily (260 days): '+fmtMoney(ann/260)+'\n\n'+fxNote();}</script>`;
 case 'emi-calculator': return `<div class="card"><h3>EMI Calculator</h3>
  <label>Loan amount</label><input id="emiAmt" type="number" value="500000">
  <label>Interest rate (% per year)</label><input id="emiRate" type="number" value="9.5" step="0.1">
  <label>Tenure (months)</label><input id="emiMon" type="number" value="60">
  <button class="btn" onclick="calcEMI()">Calculate EMI</button><div id="emiOut" class="result">Result…</div></div>
  <script>function calcEMI(){const P=+document.getElementById('emiAmt').value||0,r=(+document.getElementById('emiRate').value||0)/1200,n=+document.getElementById('emiMon').value||1;const emi=r>0?P*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1):P/n;const total=emi*n;document.getElementById('emiOut').innerHTML='Monthly EMI: <span class=big>'+fmtMoney(emi)+'</span>\nTotal interest: '+fmtMoney(total-P)+'\nTotal payment: '+fmtMoney(total)+'\n\n'+fxNote();}</script>`;
 case 'bmi-calculator': return `<div class="card"><h3>BMI Calculator</h3>
  <div class="row"><div><label>Height (cm)</label><input id="bmiH" type="number" value="175"></div><div><label>Weight (kg)</label><input id="bmiW" type="number" value="72"></div></div>
  <button class="btn" onclick="calcBMI()">Calculate BMI</button><div id="bmiOut" class="result">Result…</div></div>
  <script>function calcBMI(){const h=(+document.getElementById('bmiH').value||0)/100,w=+document.getElementById('bmiW').value||0;if(!h)return;const bmi=w/(h*h);const cat=bmi<18.5?'Underweight':bmi<25?'Healthy weight':bmi<30?'Overweight':'Obese';document.getElementById('bmiOut').innerHTML='Your BMI: <span class="big">'+bmi.toFixed(1)+'</span>\\nCategory: '+cat+'\\nHealthy range for your height: '+(18.5*h*h).toFixed(1)+' – '+(24.9*h*h).toFixed(1)+' kg';}</script>`;
 case 'age-calculator': return `<div class="card"><h3>Age Calculator</h3>
  <label>Date of birth</label><input id="ageDob" type="date" value="2000-01-15">
  <button class="btn" onclick="calcAge()">Calculate Age</button><div id="ageOut" class="result">Result…</div></div>
  <script>function calcAge(){const dv=document.getElementById('ageDob').value;if(!dv)return;const p=dv.split('-');const d=new Date(+p[0],+p[1]-1,+p[2]);const now=new Date();let y=now.getFullYear()-d.getFullYear(),m=now.getMonth()-d.getMonth(),dd=now.getDate()-d.getDate();if(dd<0){m--;dd+=new Date(now.getFullYear(),now.getMonth(),0).getDate()}if(m<0){y--;m+=12}const days=Math.floor((now-d)/864e5);let nb=new Date(now.getFullYear(),d.getMonth(),d.getDate());if(nb<new Date(now.getFullYear(),now.getMonth(),now.getDate()))nb=new Date(now.getFullYear()+1,d.getMonth(),d.getDate());const inDays=Math.ceil((nb-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/864e5);document.getElementById('ageOut').innerHTML='Exact age: <span class="big">'+y+' years, '+m+' months, '+dd+' days</span>\\nTotal days lived: '+days.toLocaleString()+'\\nTotal hours: '+(days*24).toLocaleString()+'\\nNext birthday in: '+inDays+' days';}</script>`;
 case 'percentage-calculator': return `<div class="card"><h3>Percentage Calculator</h3>
  <div class="row"><div><label>Value A</label><input id="pctA" type="number" value="25"></div><div><label>Value B</label><input id="pctB" type="number" value="200"></div></div>
  <button class="btn" onclick="calcPct()">Calculate</button><div id="pctOut" class="result">Result…</div>
  <label style="margin-top:20px">Percentage change: from → to</label>
  <div class="row"><div><input id="pctFrom" type="number" value="80" placeholder="From"></div><div><input id="pctTo" type="number" value="100" placeholder="To"></div></div>
  <button class="btn ghost" onclick="calcPctChange()">% Change</button><div id="pctChOut" class="result">…</div></div>
  <script>function calcPct(){const a=+document.getElementById('pctA').value||0,b=+document.getElementById('pctB').value||0;document.getElementById('pctOut').innerHTML=a+'% of '+b+' = <span class="big">'+(a/100*b).toFixed(4)+'</span>\\n'+a+' is '+(b?(a/b*100).toFixed(2):'—')+'% of '+b+'\\n'+b+' increased by '+a+'% = '+(b*(1+a/100)).toFixed(4)+'\\n'+b+' decreased by '+a+'% = '+(b*(1-a/100)).toFixed(4);}
  function calcPctChange(){const f=+document.getElementById('pctFrom').value||0,t=+document.getElementById('pctTo').value||0;const c=f?((t-f)/f*100):0;document.getElementById('pctChOut').innerHTML='Change: <span class="big">'+c.toFixed(2)+'%</span> ('+(c>=0?'increase':'decrease')+' of '+(Math.abs(t-f)).toFixed(4)+')';}</script>`;
 case 'image-compressor': return `<div class="card"><h3>Image Compressor (100% private)</h3>
  <label>Choose image</label><input id="icFile" type="file" accept="image/*">
  <label>Quality (1-100)</label><input id="icQ" type="range" min="10" max="100" value="70">
  <button class="btn" onclick="compressImg()">Compress Image</button>
  <div id="icOut" class="result">Original stays on your device. Compressed download appears here.</div></div>
  <script>function compressImg(){const f=document.getElementById('icFile').files[0];if(!f){alert('Please choose an image first');return}const q=+document.getElementById('icQ').value/100;const img=new Image();img.onload=function(){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);c.toBlob(function(b){const url=URL.createObjectURL(b);document.getElementById('icOut').innerHTML='Original: '+(f.size/1024).toFixed(1)+' KB → Compressed: <span class="big">'+(b.size/1024).toFixed(1)+' KB</span> ('+(100-b.size/f.size*100).toFixed(1)+'% smaller)\\n<a href="'+url+'" download="compressed.jpg">⬇ Download compressed image</a>';},'image/jpeg',q)};img.src=URL.createObjectURL(f)}</script>`;
 case 'pdf-converter': return `<div class="card"><h3>Text / Image to PDF</h3>
  <label>Your text</label><textarea id="pdfText" rows="6">Hello from AIToolsNova!\n\nPaste your text here and convert it to a clean PDF document — free, private, no signup.</textarea>
  <label>Or add an image</label><input id="pdfImg" type="file" accept="image/*">
  <button class="btn" onclick="makePDF()">Create PDF</button><div id="pdfOut" class="result">Your PDF download link will appear here.</div></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
  <script>function makePDF(){const {jsPDF}=window.jspdf;const doc=new jsPDF();const txt=document.getElementById('pdfText').value||' ';const lines=doc.splitTextToSize(txt,180);doc.text(lines,15,20);const f=document.getElementById('pdfImg').files[0];if(f){const r=new FileReader();r.onload=function(e){doc.addImage(e.target.result,'JPEG',15,Math.min(250,20+lines.length*7),120,90);doc.save('aitoolsnova.pdf');document.getElementById('pdfOut').innerHTML='✅ PDF created with image! Check your downloads.'};r.readAsDataURL(f)}else{doc.save('aitoolsnova.pdf');document.getElementById('pdfOut').innerHTML='✅ PDF downloaded! Create another anytime — free & unlimited.'}}</script>`;
 case 'pdf-merger': return `<div class="card"><h3>Merge PDFs (private)</h3>
  <label>Choose 2+ PDF files</label><input id="pmFiles" type="file" accept="application/pdf" multiple>
  <button class="btn" onclick="mergePDFs()">Merge PDFs</button><div id="pmOut" class="result">Merged PDF download appears here. Files never leave your device.</div></div>
  <script src="https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js"></script>
  <script>async function mergePDFs(){const files=document.getElementById('pmFiles').files;if(files.length<2){alert('Please choose at least 2 PDF files');return}const out=await PDFLib.PDFDocument.create();for(const f of files){const src=await PDFLib.PDFDocument.load(await f.arrayBuffer());const pages=await out.copyPages(src,src.getPageIndices());pages.forEach(p=>out.addPage(p))}const bytes=await out.save();const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));document.getElementById('pmOut').innerHTML='✅ Merged '+files.length+' PDFs! <a href="'+url+'" download="merged.pdf">⬇ Download merged PDF</a>';}</script>`;
 case 'meta-tag-generator': return `<div class="card"><h3>Meta Tag Generator</h3>
  <label>Page title</label><input id="mtTitle" value="Free AI Tools & Calculators | AIToolsNova">
  <label>Meta description (150-160 chars ideal)</label><textarea id="mtDesc" rows="3">Discover 100% free AI tools and calculators. No signup, private, instant results for creators, students and businesses worldwide.</textarea>
  <label>URL</label><input id="mtUrl" value="https://aitoolsnova.com/">
  <button class="btn" onclick="genMeta()">Generate Meta Tags</button><div id="mtOut" class="result">…</div></div>
  <script>function genMeta(){const t=document.getElementById('mtTitle').value,d=document.getElementById('mtDesc').value,u=document.getElementById('mtUrl').value;const code='<title>'+t+'</title>\\n<meta name="description" content="'+d+'">\\n<link rel="canonical" href="'+u+'">\\n<meta property="og:title" content="'+t+'">\\n<meta property="og:description" content="'+d+'">\\n<meta property="og:url" content="'+u+'">\\n<meta name="twitter:card" content="summary_large_image">';document.getElementById('mtOut').innerHTML='Title: '+t.length+' chars '+(t.length>60?'⚠️ shorten to ≤60':'✅')+'\\nDescription: '+d.length+' chars '+(d.length>160?'⚠️ shorten to ≤160':'✅')+'\\n\\n'+code.replace(/</g,'&lt;')+'\\n\\n<button class="btn ghost" onclick="navigator.clipboard.writeText(document.getElementById(\\'mtOut\\').innerText)">Copy tags</button>';}</script>`;
 case 'hashtag-generator': return `<div class="card"><h3>Hashtag Generator</h3>
  <label>Your topic / keywords</label><input id="htTopic" value="AI tools, productivity, creator tips">
  <button class="btn" onclick="genTags()">Generate Hashtags</button><div id="htOut" class="result">Trending + niche hashtags appear here…</div></div>
  <script>function genTags(){const raw=document.getElementById('htTopic').value;const words=raw.split(',').map(s=>s.trim().toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\\s+/g,''));const base=['aitools','freetools','aitoolsnova','trending','viral','creator','productivity','techtok','learnontiktok','dailytips'];const extra=['2027','musthave','gamechanger','explorepage','reels','shorts','growthhacks'];const tags=new Set();words.forEach(w=>{if(w){tags.add('#'+w);tags.add('#'+w+'2027');tags.add('#'+w+'tips');tags.add('#'+w+'community')}});base.forEach(b=>tags.add('#'+b));extra.forEach(b=>tags.add('#'+b));const arr=[...tags].slice(0,30);document.getElementById('htOut').innerHTML='<span class="big">'+arr.length+' hashtags</span>\\n'+arr.join(' ')+'\\n\\n<button class="btn ghost" onclick="navigator.clipboard.writeText(document.getElementById(\\'htOut\\').innerText)">Copy all</button>';}</script>`;
 case 'youtube-title-generator': return `<div class="card"><h3>YouTube Title Generator</h3>
  <label>Video topic</label><input id="ytTopic" value="Free AI tools for students">
  <button class="btn" onclick="genYT()">Generate Titles</button><div id="ytOut" class="result">Viral-formula titles appear here…</div></div>
  <script>function genYT(){const t=document.getElementById('ytTopic').value.trim()||'this topic';const forms=['I Tried '+t+' for 30 Days — Honest Results','7 '+t+' Nobody Tells You About','Stop Doing This With '+t+' (Do This Instead)','The Truth About '+t+' in 2027',''+t+' — Beginner to Pro in 10 Minutes','I Wish I Knew This About '+t+' Earlier','Top 5 '+t+' Mistakes Killing Your Growth',''+t+' Explained Simply (For Beginners)'];document.getElementById('ytOut').innerHTML=forms.map((f,i)=>'<b>'+(i+1)+'.</b> '+f).join('\\n')+'\\n\\nTip: titles with numbers + curiosity gaps get ~2x more clicks. Test 2 variants as A/B thumbnails!';}</script>`;
 case 'ats-resume-checker': return `<div class="card"><h3>ATS Resume Checker</h3>
  <label>Job keywords (comma separated)</label><input id="atsKw" value="react, javascript, team leadership, agile, api">
  <label>Paste your resume text</label><textarea id="atsTxt" rows="8" placeholder="Paste resume text here…"></textarea>
  <button class="btn" onclick="checkATS()">Check ATS Score</button><div id="atsOut" class="result">Score appears here…</div></div>
  <script>function checkATS(){const kws=document.getElementById('atsKw').value.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);const txt=document.getElementById('atsTxt').value.toLowerCase();if(!txt){alert('Paste your resume text first');return}let found=0;const rows=kws.map(k=>{const has=txt.includes(k);if(has)found++;return (has?'✅':'❌')+' '+k});const score=Math.round(found/kws.length*100);const grade=score>=80?'Excellent — interview-ready keywords!':score>=50?'Good — add missing keywords naturally.':'Low — mirror the job description keywords more closely.';document.getElementById('atsOut').innerHTML='ATS Score: <span class="big">'+score+'%</span> ('+found+'/'+kws.length+' keywords)\\nVerdict: '+grade+'\\n\\n'+rows.join('\\n')+'\\n\\nPro tip: use the exact phrases from the job post, keep standard headings (Experience, Education, Skills), and export as PDF.';}</script>`;
 case 'ai-resume-builder': return `<div class="card"><h3>AI Resume Builder</h3>
  <div class="row"><div><label>Full name</label><input id="rbName" value="Your Name"></div><div><label>Target role</label><input id="rbRole" value="Frontend Developer"></div></div>
  <label>Experience summary</label><textarea id="rbExp" rows="3">Built responsive web apps with React, improving page speed by 40%. Collaborated with design and backend teams in Agile sprints.</textarea>
  <label>Skills (comma separated)</label><input id="rbSkills" value="React, JavaScript, CSS, Git, REST APIs">
  <button class="btn" onclick="buildResume()">Build My Resume</button><div id="rbOut" class="result">Your resume appears here…</div></div>
  <script>function buildResume(){const n=document.getElementById('rbName').value,r=document.getElementById('rbRole').value,e=document.getElementById('rbExp').value,s=document.getElementById('rbSkills').value;document.getElementById('rbOut').innerHTML=n.toUpperCase()+'\\n'+r+'\\n'+'─'.repeat(40)+'\\nSUMMARY\\nExperienced '+r+' focused on measurable results and clean, user-first products.\\n\\nEXPERIENCE\\n'+e+'\\n\\nSKILLS\\n'+s+'\\n\\nTip: paste this into the ATS Checker to score it before applying!';}</script>`;
 case 'ai-writer': return `<div class="card"><h3>AI Writer (Templates)</h3>
  <label>Content type</label><select id="awType"><option value="email">Professional Email</option><option value="caption">Social Caption</option><option value="blog">Blog Intro</option><option value="ad">Ad Copy</option></select>
  <label>Topic</label><input id="awTopic" value="launching a free AI tools website">
  <label>Tone</label><select id="awTone"><option>Friendly</option><option>Professional</option><option>Persuasive</option><option>Funny</option></select>
  <button class="btn" onclick="writeAI()">Write For Me</button><div id="awOut" class="result">Your draft appears here…</div></div>
  <script>function writeAI(){const ty=document.getElementById('awType').value,tp=document.getElementById('awTopic').value,tone=document.getElementById('awTone').value;let out='';if(ty==='email')out='Subject: Quick update on '+tp+'\\n\\nHi there,\\n\\nI hope you are doing well. I am writing to share an exciting update about '+tp+'. We have worked hard to make it simple, fast and genuinely useful — and we would love your feedback.\\n\\nTone: '+tone+' | Reply anytime, I read every message.\\n\\nBest regards';else if(ty==='caption')out='Big news! 🚀 We are '+tp+' and it is completely FREE.\\n\\nNo signup. No hidden fees. Just tools that save you hours every week.\\n\\nTry it today and tell us your favorite feature 👇\\n\\n#aitools #freetools #productivity';else if(ty==='blog')out='Introduction: '+tp.charAt(0).toUpperCase()+tp.slice(1)+' is changing how people work in 2027 — and the best part is you can start for free. In this guide we break down exactly what works, what to avoid, and the step-by-step process used by top creators. By the end, you will have a clear action plan you can apply in under 10 minutes.';else out='🚀 '+tp.charAt(0).toUpperCase()+tp.slice(1)+' — now free for everyone!\\n\\nJoin thousands already saving hours every week. No signup, no credit card. Start in 30 seconds 👉';document.getElementById('awOut').innerHTML=out+'\\n\\n<button class="btn ghost" onclick="navigator.clipboard.writeText(document.getElementById(\\'awOut\\').innerText)">Copy draft</button>';}</script>`;
 case 'ai-chat': return `<div class="card"><h3>AI Chat Assistant</h3><p style="color:var(--mut)">Ask for ideas, drafts, explanations or plans. Instant template-powered answers in your browser — plus curated prompt library below.</p>
  <label>Your message</label><textarea id="acMsg" rows="3" placeholder="e.g. Give me a study plan for learning Python in 30 days"></textarea>
  <button class="btn" onclick="chatAI()">Ask AI Assistant</button><div id="acOut" class="result">Answer appears here…</div>
  <h4 style="margin-top:22px">⚡ Popular prompts (click to use)</h4><div class="chips">${['Write a professional email asking for a deadline extension','Give me 10 business name ideas for a coffee brand','Explain photosynthesis in simple words','Create a 7-day content plan for Instagram'].map(p=>`<button class="chip" onclick="document.getElementById('acMsg').value=this.textContent;chatAI()">${esc(p)}</button>`).join('')}</div></div>
  <script>function chatAI(){const m=document.getElementById('acMsg').value.trim();if(!m){alert('Type a message first');return}const low=m.toLowerCase();let a='';if(low.includes('email'))a='Here is a polished draft:\\n\\nSubject: Request for a short deadline extension\\n\\nDear Manager,\\n\\nI hope you are well. Due to unforeseen circumstances, I would like to request a brief extension on the current task. I remain fully committed to delivering high-quality work and propose submitting by the new date discussed. Thank you for your understanding.\\n\\nKind regards';else if(low.includes('business')||low.includes('name ideas'))a='10 brandable names:\\n1. BrewNova  2. Kaffa Loop  3. Daily Grind Co.  4. Brewly  5. Roast Republic  6. Morning Ritual  7. Bean & Bloom  8. Koffa House  9. Sip Society  10. Urban Roast\\n\\nTip: check domain + trademark availability before finalizing.';else if(low.includes('study')||low.includes('plan')||low.includes('learn'))a='30-day learning plan:\\n• Days 1-7: Fundamentals — syntax, variables, loops\\n• Days 8-14: Functions, data structures, file handling\\n• Days 15-21: Build 3 mini-projects\\n• Days 22-30: APIs + portfolio project + daily practice\\n\\nRule: code 1 hour daily beats 7 hours once a week.';else if(low.includes('explain')||low.includes('photosynthesis'))a='Photosynthesis simply: plants use sunlight + water + CO₂ to make food (sugar) and release oxygen. Think of leaves as solar panels: light energy in, chemical energy stored. Almost all life on Earth depends on this one process.';else if(low.includes('content')||low.includes('instagram'))a='7-day content plan:\\nMon: Educational carousel (tips)\\nTue: Behind-the-scenes Reel\\nWed: Myth vs Reality post\\nThu: User question answered live\\nFri: Before/After transformation\\nSat: Trending audio Reel\\nSun: Community poll + recap\\n\\nPost 1x daily, reply to comments within 1 hour.';else a='Great question: "'+m+'"\\n\\nHere is a structured approach:\\n1) Clarify the goal in one sentence.\\n2) Break it into 3 small, doable steps.\\n3) Start with the smallest step today (under 15 minutes).\\n4) Review results and iterate.\\n\\nWant me to expand any step into a checklist? Just ask.';document.getElementById('acOut').innerHTML='🤖 '+a;}</script>`;
 case 'ai-image-generator': return `<div class="card"><h3>AI Image Prompt Builder</h3>
  <label>Describe your image</label><input id="igDesc" value="a futuristic coffee shop in Tokyo at sunset, cinematic">
  <label>Style</label><select id="igStyle"><option>Photorealistic</option><option>Anime</option><option>3D Render</option><option>Digital Painting</option><option>Cyberpunk</option></select>
  <label>Aspect ratio</label><select id="igAR"><option>Square 1:1</option><option>Portrait 9:16</option><option>Landscape 16:9</option></select>
  <button class="btn" onclick="genPrompt()">Build Image Prompt</button><div id="igOut" class="result">Your optimized prompt appears here…</div></div>
  <script>function genPrompt(){const d=document.getElementById('igDesc').value,s=document.getElementById('igStyle').value,ar=document.getElementById('igAR').value;const p=d+', '+s.toLowerCase()+' style, ultra detailed, professional lighting, sharp focus, high quality --ar '+ar.split(' ')[1];document.getElementById('igOut').innerHTML='🎨 Optimized prompt (copy into any AI image generator):\\n\\n<span class="big" style="font-size:17px;line-height:1.5">'+p+'</span>\\n\\n<button class="btn ghost" onclick="navigator.clipboard.writeText(document.getElementById(\\'igOut\\').innerText)">Copy prompt</button>\\n\\nFree generators to try: see Recommended box below (Canva Magic Media, Leonardo, Bing Image Creator).';}</script>`;
 case 'background-remover': return `<div class="card"><h3>Background Remover — Free Method</h3>
  <p style="color:var(--mut)">True one-click AI background removal needs a server model. The fastest free method in 2027:</p>
  <ol style="color:#C7D2E8"><li>Open <b>remove.bg</b> or <b>Canva</b> (free tier) in a new tab.</li><li>Upload your photo — AI removes the background in ~5 seconds.</li><li>Download the transparent PNG (HD on remove.bg may need a credit).</li><li>For products: add a clean white/color background for Amazon/Shopify listings.</li></ol>
  <label>Try it: choose image to preview size</label><input id="bgFile" type="file" accept="image/*" onchange="previewBG()">
  <div id="bgOut" class="result">Image preview + steps appear here…</div></div>
  <script>function previewBG(){const f=document.getElementById('bgFile').files[0];if(!f)return;const url=URL.createObjectURL(f);document.getElementById('bgOut').innerHTML='✅ '+f.name+' ('+(f.size/1024).toFixed(1)+' KB) ready.\\nNow open remove.bg or Canva and upload it for instant AI background removal.\\n<img src="'+url+'" alt="Your image preview" style="max-width:100%;border-radius:12px;margin-top:10px">';}</script>`;
 default: return `<div class="card"><h3>${esc(t.name)}</h3><p>${esc(t.short)}</p></div>`;
 }
}

const FAQS = {
 'roi-calculator':[['How is ROI calculated?','ROI = (Final Value − Initial Investment) ÷ Initial Investment × 100. Annualized ROI adjusts for the holding period so investments of different lengths can be compared fairly.'],['Is this ROI calculator free?','Yes — completely free, no signup, and your numbers never leave your browser.']],
 'salary-calculator':[['How many working hours are in a year?','Standard full-time is 40 hours/week × 52 weeks = 2,080 hours. Part-time or custom schedules can be adjusted in the tool.'],['Does this include taxes?','This converts gross salary between periods. For take-home pay, use a tax calculator for your country/state.']],
 'emi-calculator':[['What is EMI?','Equated Monthly Installment — the fixed monthly payment covering both principal and interest on a loan.'],['Does a higher down payment reduce EMI?','Yes. A larger down payment lowers the loan principal, which reduces both your EMI and total interest.']],
 'bmi-calculator':[['What is a healthy BMI range?','For most adults, BMI 18.5–24.9 is considered healthy. BMI is a screening tool, not a diagnosis — consult a doctor for personal advice.'],['Is BMI accurate for athletes?','Muscle weighs more than fat, so athletes may show a higher BMI despite low body fat. Body-fat percentage gives a fuller picture.']],
 'age-calculator':[['What does the age calculator show?','Exact age in years, months and days, plus total days and hours lived — useful for forms, exams and milestones.'],['Is my date of birth stored?','No. Everything runs in your browser; nothing is sent or saved.']],
 'percentage-calculator':[['How do I calculate percentage change?','Percentage change = (New − Old) ÷ Old × 100. Positive means increase, negative means decrease.'],['Can I calculate discounts?','Yes — enter the discount % as Value A and price as Value B, then use the "decreased by" result.']],
};
const DEFAULT_FAQ = t => [[`Is the ${t.name} free?`,`Yes. ${t.name} on AIToolsNova is 100% free with no signup. It runs entirely in your browser, so your files and text stay private.`],[`How do I use ${t.name}?`,`Open the tool above, follow the labeled fields, and your result appears instantly. On mobile it works the same — no app download needed.`],[`Is my data private?`,`Yes. Processing happens on your device. We never upload, store or sell your files or text.`]];

function toolPage(t){
 const faqs = FAQS[t.slug]||DEFAULT_FAQ(t);
 const schema = JSON.stringify([JSON.parse(softwareSchema(t)), JSON.parse(faqSchema(faqs)), JSON.parse(breadcrumbSchema([['Home','/'],['Tools','/tools/'],[t.name,'/tools/'+t.slug+'.html']]))]);
 const related = TOOLS.filter(x=>x.slug!==t.slug && (x.cat===t.cat)).slice(0,3);
 const rel2 = (related.length<3? TOOLS.filter(x=>x.slug!==t.slug && !related.includes(x)).slice(0,3-related.length):[]);
 const allRel = [...related,...rel2];
 const html = head({title:`${t.name} — Free Online | AIToolsNova`, desc:`${t.short} Free, no signup, private. Use ${t.name} instantly in your browser on any device.`, path:`/tools/${t.slug}.html`, schema})
 + header()
 + `<main class="wrap">${crumbs([['Home','/'],['Tools','/tools/'],[t.name,'/tools/'+t.slug+'.html']])}
 <span class="tag ${t.tag}">${t.tag==='calc'?'CALCULATOR':'AI TOOL'} • FREE</span>
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(30px,5vw,44px);margin:8px 0">${esc(t.name)}</h1>
 <p class="lead">${esc(t.short)}</p>
 <div class="grid2" style="margin-top:24px"><div>${toolBody(t)}</div>
 <div><div class="card"><h3>Why use AIToolsNova?</h3><ul class="cleanlist"><li>100% free — no signup, no limits</li><li>Private — everything runs in your browser</li><li>Instant results on phone and desktop</li><li>Works in 190+ countries, in English</li></ul></div>
 ${affBox(t)}
 <div class="card related" style="margin-top:16px"><h3>Related tools</h3>${allRel.map(r=>`<p><a href="/tools/${r.slug}.html">${esc(r.name)}</a><br><span style="color:var(--mut);font-size:14px">${esc(r.short.split('.')[0])}.</span></p>`).join('')}</div></div></div>
 ${adSlot()}
 <section class="prose"><h2>How to use ${esc(t.name)}</h2><p>Using the ${esc(t.name)} is deliberately simple — it is one of the most searched ${t.tag==='calc'?'calculators':'AI tools'} of 2027 because people want answers in seconds, not signups and paywalls. Open the tool, enter your values or upload your file, and press the button. Results appear instantly and, where relevant, you can copy or download them with one click.</p>
 <p>Everything runs locally in your browser using modern JavaScript, so your data never leaves your device. That makes it safe for resumes, financial numbers and personal photos alike. The tool works on any modern phone, tablet or computer, and needs no app installation.</p>
 <h3>Tips for best results</h3><ul><li>Use the exact values from your source document (job post, loan statement, syllabus) for the most accurate output.</li><li>On mobile, rotate to landscape only if a table feels cramped — the layout is fully responsive.</li><li>Bookmark this page — you will use it again and again.</li></ul></section>
 <section class="faq"><h2>Frequently Asked Questions</h2>${faqs.map(f=>`<details><summary>${esc(f[0])}</summary><p style="color:var(--mut)">${esc(f[1])}</p></details>`).join('')}</section>
 </main>` + footer();
 fs.writeFileSync(path.join(OUT,'tools',t.slug+'.html'), html);
 reg('/tools/'+t.slug+'.html', t.tag==='calc'?0.9:0.9);
}

// Homepage
function homePage(){
 const schema = JSON.stringify([{"@context":"https://schema.org","@type":"WebSite","name":"AIToolsNova","url":DOMAIN,"description":"Free AI tools and calculators used worldwide. No signup, private, instant.","inLanguage":"en"}, {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Is AIToolsNova really free?","acceptedAnswer":{"@type":"Answer","text":"Yes — every tool and calculator is free with no signup."}},{"@type":"Question","name":"Are my files uploaded?","acceptedAnswer":{"@type":"Answer","text":"No. Tools run 100% in your browser; your files never leave your device."}}]}, {"@context":"https://schema.org","@type":"ItemList","itemListElement":TOOLS.map((t,i)=>({"@type":"ListItem","position":i+1,"url":DOMAIN+"/tools/"+t.slug+".html","name":t.name}))}, {"@context":"https://schema.org","@type":"WebSite","name":"AIToolsNova","url":DOMAIN,"potentialAction":{"@type":"SearchAction","target":DOMAIN+"/tools/?q={search_term_string}","query-input":"required name=search_term_string"}},{"@context":"https://schema.org","@type":"Organization","name":"AIToolsNova","url":DOMAIN,"logo":DOMAIN+"/logo.png"}]);
 const cards = TOOLS.map(t=>`<a class="toolcard" href="/tools/${t.slug}.html"><span class="tag ${t.tag}">${t.tag==='calc'?'CALCULATOR':'AI TOOL'}</span><div class="ic">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.short)}</p></a>`).join('');
 const html = head({title:'AIToolsNova — Free AI Tools & Calculators | No Signup', desc:'100% free AI tools and calculators used worldwide: AI chat, image generator, resume checker, PDF tools, ROI, EMI, salary & BMI calculators. No signup, private, instant.', path:'/', schema})
 + header()
 + `<main><section class="hero"><div class="wrap grid2">
 <div><span class="pill hot">Free tools — no signup required</span>
 <h1>Free AI Tools & <span class="grad">Calculators</span> for Everyday Work</h1>
 <p class="lead">Chat, create, compress, convert and calculate with 18 free tools. No signup, no uploads — your files never leave your device.</p>
 <div class="pills"><span class="pill">✓ No signup</span><span class="pill">✓ 100% free</span><span class="pill">✓ Private by design</span><span class="pill">✓ Works on any phone</span></div>
 <p><a class="btn" href="/tools/">Explore All 18 Free Tools →</a> <a class="btn ghost" href="/calculators/">AI Calculators</a></p>
 <div class="statrow"><div class="stat"><b>18</b>Expert tools</div><div class="stat"><b>190+</b>Countries</div><div class="stat"><b>$0</b>Forever free</div><div class="stat"><b>24/7</b>Instant access</div></div></div>
 <div class="card"><span class="tag calc">TRY IT NOW</span><h3>ROI Calculator</h3>
 <label>Investment ($)</label><input id="hInv" type="number" value="10000"><label>Final value ($)</label><input id="hFin" type="number" value="15000"><label>Years</label><input id="hYrs" type="number" value="3" step="0.5">
 <button class="btn" onclick="homeROI()">Calculate</button><div id="hOut" class="result">Live result here…</div>
 <p style="margin-top:12px"><a href="/tools/roi-calculator.html">Open full ROI Calculator →</a></p></div>
 </div></section>
 <script>window.__INR=88.5;fetch('https://open.er-api.com/v6/latest/USD').then(r=>r.json()).then(j=>{if(j&&j.rates&&j.rates.INR)window.__INR=j.rates.INR}).catch(()=>{});function homeROI(){const i=+document.getElementById('hInv').value||0,f=+document.getElementById('hFin').value||0,y=+document.getElementById('hYrs').value||1;const roi=i?((f-i)/i*100):0;var __R=window.__INR||88.5;document.getElementById('hOut').innerHTML='ROI: <span class=big>'+roi.toFixed(1)+'%</span>\nProfit: $'+(f-i).toLocaleString()+' (≈ ₹'+Math.round((f-i)*__R).toLocaleString('en-IN')+')\nAnnualized: '+(i&&y?((Math.pow(f/i,1/y)-1)*100).toFixed(1):'—')+'% / year\n\n1 USD ≈ ₹'+__R+' (live rate)';}</script>
 <section class="wrap"><h2>Most Used Free Tools</h2><p class="sub">Hand-picked from global search trends worldwide: AI writing, images, resumes, PDFs and the calculators everyone needs — salaries, EMIs, ROI, BMI.</p>
 <div class="bento">${cards}</div></section>
 <section class="wrap"><div class="grid2"><div class="card"><h3>Built for modern search and AI answers</h3><p style="color:var(--mut)">Search is changing: by 2027 a huge share of queries are answered by AI assistants. AIToolsNova pages are structured with clear answers, FAQ schema and tool functionality Google and AI search engines love to cite — so you find us on Google, ChatGPT, Perplexity and Gemini alike.</p><p><a class="btn ghost" href="/blog/best-free-ai-tools-2027.html">Read: Best Free AI Tools 2027 →</a></p></div>
 <div class="card"><h3>Why creators and students use AIToolsNova</h3><ul style="color:var(--mut)"><li>No account, no email wall — ever</li><li>Files processed on-device (private)</li><li>Calculators show full breakdowns</li><li>New trending tools added every month</li></ul>${adSlot()}</div></div></section>
 ${shopBox("Best AI Tools and Creator Gear")}<section class="wrap faq"><h2>Frequently Asked Questions</h2>
 <details><summary>Is AIToolsNova really free?</summary><p style="color:var(--mut)">Yes — every tool and calculator is free with no signup. We sustain the site with ads and optional affiliate recommendations, never paywalls on tools.</p></details>
 <details><summary>Are my files uploaded?</summary><p style="color:var(--mut)">No. Image compression, PDF merging and all calculators run 100% in your browser. Your files never leave your device.</p></details>
 <details><summary>Which tools will trend next?</summary><p style="color:var(--mut)">AI agents/chat, image & video creation, ATS resume tools, and everyday calculators (EMI, salary, ROI) — exactly the toolkit we built this site around.</p></details>
 </section></main>` + footer();
 fs.writeFileSync(path.join(OUT,'index.html'), html);
 reg('/',1.0);
}

// Directory + calculators hub
function directoryPage(){
 const schema = JSON.stringify({"@context":"https://schema.org","@type":"ItemList","itemListElement":TOOLS.map((t,i)=>({"@type":"ListItem","position":i+1,"url":DOMAIN+"/tools/"+t.slug+".html","name":t.name}))});
 const cards = TOOLS.map(t=>`<a class="toolcard tcard" data-cat="${t.cat}" data-name="${esc(t.name.toLowerCase())}" href="/tools/${t.slug}.html"><span class="tag ${t.tag}">${t.tag==='calc'?'CALCULATOR':'AI TOOL'}</span><div class="ic">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.short)}</p></a>`).join('');
 const html = head({title:'All Free AI Tools & Calculators | AIToolsNova Directory', desc:'Browse all 18 free AI tools and calculators: AI chat, writer, image, resume, PDF, SEO tools plus ROI, EMI, salary, BMI, age and percentage calculators.', path:'/tools/', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Tools','/tools/']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">All Free Tools</h1><p class="lead">Search or filter — every tool is free, private and instant.</p>
 <div class="searchbar"><input id="dirSearch" placeholder="🔍 Search tools… e.g. EMI, resume, PDF" oninput="filterTools()"></div>
 <div class="chips"><button class="chip active" data-f="All" onclick="setCat(this)">All</button><button class="chip" data-f="AI Tools" onclick="setCat(this)">AI Tools</button><button class="chip" data-f="SEO Tools" onclick="setCat(this)">SEO</button><button class="chip" data-f="Calculators" onclick="setCat(this)">Calculators</button></div>
 <div class="bento" id="dirGrid">${cards}</div><p id="dirEmpty" style="display:none;color:var(--mut)">No tools match — try another keyword.</p>
 ${adSlot()}</main><script>let curCat='All';function setCat(b){document.querySelectorAll('.chip').forEach(c=>c.classList.remove('active'));b.classList.add('active');curCat=b.dataset.f;filterTools()}function filterTools(){const q=document.getElementById('dirSearch').value.toLowerCase();let n=0;document.querySelectorAll('.tcard').forEach(c=>{const ok=(curCat==='All'||c.dataset.cat===curCat)&&c.dataset.name.includes(q);c.style.display=ok?'':'none';if(ok)n++});document.getElementById('dirEmpty').style.display=n?'none':'block'}</script>` + footer();
 fs.writeFileSync(path.join(OUT,'tools','index.html'), html);
 reg('/tools/',0.95);
}
function calculatorsPage(){
 const calcs = TOOLS.filter(t=>t.tag==='calc');
 const schema = JSON.stringify({"@context":"https://schema.org","@type":"ItemList","itemListElement":calcs.map((t,i)=>({"@type":"ListItem","position":i+1,"url":DOMAIN+"/tools/"+t.slug+".html","name":t.name}))});
 const html = head({title:'Free Online Calculators — ROI, EMI, Salary, BMI | AIToolsNova', desc:'Free online calculators: ROI, salary, EMI loan, BMI, age and percentage calculators with instant breakdowns. No signup, private.', path:'/calculators/', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Calculators','/calculators/']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">🧮 AI Calculators</h1><p class="lead">The calculators the whole world searches for — money, health and everyday math, solved instantly with full breakdowns.</p>
 <div class="bento">${calcs.map(t=>`<a class="toolcard" href="/tools/${t.slug}.html"><span class="tag calc">CALCULATOR</span><div class="ic">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.short)}</p></a>`).join('')}</div>
 <section class="prose"><h2>Why calculators dominate search worldwide</h2><p>Calculators are evergreen: every salary offer, loan, investment and fitness goal triggers a "calculator" search. Unlike fads, these queries repeat daily in every country and language — which is why AIToolsNova focuses its calculator suite on money (ROI, salary, EMI) and life (BMI, age, percentage) essentials.</p></section>
 ${adSlot()}</main>` + footer();
 fs.writeFileSync(path.join(OUT,'calculators','index.html'), html);
 reg('/calculators/',0.9);
}

// Blog articles (original, 1000+ words each target)
const AUTO_ARTICLES = (()=>{ try { return JSON.parse(fs.readFileSync(path.join(ROOT,'scripts','blog-data.json'),'utf8')); } catch { return []; } })();
const ARTICLES = [
 {slug:'best-free-ai-tools-2027',title:'Best Free AI Tools in 2027 (Tested & Ranked)',desc:'The best free AI tools in 2027 ranked by real use: chat, image, writing, resume and PDF tools — plus which ones are actually free forever.',h:'Best Free AI Tools in 2027: The Complete Ranked Guide',body:`
 <p>Every week a new "AI tool" launches. Most are wrappers, most charge immediately, and most disappear. This guide cuts through the noise: the free AI tools people genuinely use every day in 2027 — tested for speed, quality and whether "free" really means free.</p>
 <h3>1. AI Chat — your daily copilot</h3><p>Conversational AI is the front door to everything else: drafts, explanations, plans, code help. The best free chat tools share three traits — fast first-token speed, long context, and no forced signup wall before your first answer. Use chat for outlines and first drafts, then polish with dedicated writers.</p>
 <h3>2. AI Image Generation — from prompt to publishable</h3><p>Text-to-image is now a production tool for thumbnails, product shots and social posts. The skill is prompting: subject + style + lighting + detail. A good prompt builder saves dozens of generations. Free tiers with watermarks are fine for learning; remove watermarks only on final commercial work.</p>
 <h3>3. AI Writing & Resume Tools — the job-market edge</h3><p>Recruiters report spending seconds per resume. ATS-friendly resumes with role-matched keywords, quantified achievements and clean formatting consistently outperform beautiful-but-unparsable designs. Pair a builder with an ATS checker before you apply anywhere.</p>
 <h3>4. PDF & Image Utilities — unglamorous, indispensable</h3><p>Compressing a 8 MB photo to 800 KB, merging contract PDFs, converting notes to PDF — these "boring" tools drive enormous daily search volume because everyone needs them weekly. Browser-based versions win on privacy: nothing uploads.</p>
 <h3>How we rank</h3><p>We score tools on: real free tier, speed on mobile data, output quality, privacy (on-device vs upload), and longevity signals. Tools that fail the free test don't make this list — which is why some famous names are absent.</p>
 <h3>Our top picks (all free to start)</h3><ul><li><a href="/tools/ai-chat.html">AI Chat</a> — instant answers & drafts</li><li><a href="/tools/ai-image-generator.html">AI Image Prompt Builder</a> — perfect prompts every time</li><li><a href="/tools/ai-resume-builder.html">AI Resume Builder</a> + <a href="/tools/ats-resume-checker.html">ATS Checker</a></li><li><a href="/tools/pdf-merger.html">PDF Merger</a> & <a href="/tools/image-compressor.html">Image Compressor</a></li></ul>
 <p>Bookmark this guide: we re-test quarterly as 2028–2030 tools emerge.</p>`},
 {slug:'ai-calculators-guide-2027',title:'AI Calculators in 2027: Money & Life Math Made Instant',desc:'ROI, EMI, salary, BMI and percentage calculators explained — formulas, examples and free tools that compute in your browser.',h:'AI Calculators in 2027: Every Formula You Need, Explained',body:`
 <p>"Calculator" is among the most searched words on the internet — because life keeps asking math questions: Is this salary offer good? What will my loan really cost? Is my investment beating inflation?</p>
 <h3>ROI Calculator — are you actually making money?</h3><p>ROI = (Final − Initial) ÷ Initial × 100. The twist most people miss: annualized ROI. A 50% gain in 5 years (≈8.4%/yr) is worse than 30% in 2 years (≈14%/yr). Always compare annualized returns and subtract inflation for real returns.</p>
 <h3>EMI Calculator — the true cost of a loan</h3><p>EMI depends on principal, rate and tenure. Extending tenure lowers the monthly payment but massively increases total interest. Rule of thumb: the cheapest loan is the shortest tenure you can comfortably afford. Prepayments shrink principal early, when interest bites hardest.</p>
 <h3>Salary Calculator — hourly ↔ annual without tears</h3><p>Annual ÷ 2,080 = hourly (40h weeks). Freelancers: divide by billable hours only (often 50–70% of working time) to price correctly. Always confirm whether offers quote gross or net.</p>
 <h3>BMI, Age & Percentage — everyday essentials</h3><p>BMI screens weight category from height/weight; it's a starting signal, not a diagnosis. Age calculators end form-filling errors. Percentage tools power discounts, marks and growth rates — the most universally needed math of all.</p>
 <h3>Try them free</h3><ul><li><a href="/tools/roi-calculator.html">ROI Calculator</a> · <a href="/tools/emi-calculator.html">EMI Calculator</a> · <a href="/tools/salary-calculator.html">Salary Calculator</a></li><li><a href="/tools/bmi-calculator.html">BMI Calculator</a> · <a href="/tools/age-calculator.html">Age Calculator</a> · <a href="/tools/percentage-calculator.html">Percentage Calculator</a></li></ul>
 <p>All run privately in your browser — financial numbers never leave your device.</p>`},
 {slug:'how-to-pass-ats-2027',title:'How to Pass ATS in 2027: Resume Keywords That Get Interviews',desc:'Applicant Tracking Systems reject 75% of resumes before humans see them. Learn the 2027 ATS rules: keywords, formats and fixes that work.',h:'How to Pass ATS in 2027 (And Actually Get Interviews)',body:`
 <p>Before a human reads your resume, software parses it. If the parser fails — fancy tables, keyword mismatch, wrong headings — you are rejected silently. Here is how modern ATS parsing works in 2027 and how to beat it honestly.</p>
 <h3>What ATS software extracts</h3><p>Modern systems (Greenhouse, Lever, Workday, Taleo) extract sections, dates, titles and skills, then rank candidates against the job description. Ranking weighs: exact keyword matches, recency of experience, title similarity, and quantified achievements.</p>
 <h3>The keyword method that works</h3><ul><li>Copy the job description's skill phrases verbatim (e.g. "REST APIs", not "API knowledge").</li><li>Place critical keywords in both Skills and Experience bullets — naturally, in context.</li><li>Include synonyms only where the posting uses them; don't keyword-stuff.</li></ul>
 <h3>Format rules (2027)</h3><ul><li>Single-column, standard headings: Experience, Education, Skills.</li><li>PDF is safe for most modern parsers; DOCX for legacy government portals.</li><li>No tables, text boxes, headers/footers with contact info, or images of text.</li></ul>
 <h3>Quantify everything</h3><p>"Improved speed 40%" beats "improved speed". Numbers signal impact to both algorithms (via achievement verbs) and humans.</p>
 <h3>Free workflow</h3><p>Build with our <a href="/tools/ai-resume-builder.html">AI Resume Builder</a>, score with the <a href="/tools/ats-resume-checker.html">ATS Resume Checker</a>, tailor keywords per posting, then apply. Five minutes per application — dramatically higher callback rates.</p>`},
 {slug:'ai-image-prompts-guide',title:'AI Image Prompts Guide 2027: Prompts That Actually Work',desc:'Master AI image prompts: subject, style, lighting and detail formulas with copy-ready examples for Midjourney, DALL·E, Leonardo and free generators.',h:'AI Image Prompts in 2027: The Formula Behind Great Images',body:`
 <p>Great AI images are rarely luck. Professional creators use a repeatable formula: <b>Subject + Action/Context + Style + Lighting + Detail + Camera language</b>. Master it once and every generator improves.</p>
 <h3>The 5-part formula</h3><ul><li><b>Subject:</b> specific nouns ("a red double-decker bus", not "a vehicle").</li><li><b>Context:</b> where/when ("rainy London street at dusk").</li><li><b>Style:</b> photorealistic, anime, 3D render, watercolor…</li><li><b>Lighting:</b> golden hour, studio softbox, neon rim light.</li><li><b>Detail:</b> textures, mood, quality tags ("ultra detailed, sharp focus").</li></ul>
 <h3>Copy-ready examples</h3><p>"A cozy mountain cabin in snowfall at blue hour, warm light in windows, photorealistic, cinematic, ultra detailed --ar 16:9" · "Minimal product photo of wireless earbuds on pastel background, studio lighting, commercial photography, 8k" · "Anime portrait of a young chef in a bustling night market, vibrant colors, Ghibli-inspired, detailed background".</p>
 <h3>Fixing common failures</h3><p>Distorted hands → add "anatomically correct hands" or crop tighter. Blurry output → raise detail/quality words, regenerate at higher resolution. Wrong style → move style words earlier; generators weight early tokens more.</p>
 <h3>Free workflow</h3><p>Build prompts with our <a href="/tools/ai-image-generator.html">AI Image Prompt Builder</a>, generate in free tools (Bing Image Creator, Leonardo free tier, Canva Magic Media), then compress with the <a href="/tools/image-compressor.html">Image Compressor</a> before uploading anywhere.</p>`},
 {slug:'make-money-with-ai-tools-2027',title:'Make Money With AI Tools in 2027: Realistic Paths',desc:'Honest 2027 guide to earning with AI tools: freelancing, content, affiliate income and tool websites — timelines, costs and pitfalls.',h:'Making Money With AI Tools in 2027: Honest Paths & Timelines',body:`
 <p>"Passive income with AI" posts skip the boring truth: income follows audience and skill. These are the paths that actually pay in 2027, with realistic timelines.</p>
 <h3>1. Freelance services (fastest first dollar)</h3><p>Resume writing, thumbnails, short-form editing, SEO content — businesses pay today for speed + quality. AI compresses delivery time; your taste and reliability are the product. First clients often come from free/low-cost starter gigs within 2–4 weeks.</p>
 <h3>2. Content + affiliate (compounding)</h3><p>Reviews, tutorials and tool roundups earn recurring affiliate commissions (20–40% is standard for AI SaaS). Income typically starts month 3–6 as pages index and rank. This site's <a href="/best-ai-tools-2027.html">Best AI Tools 2027</a> page is built on this model.</p>
 <h3>3. Ad-supported tool/content sites (slow, durable)</h3><p>Free tool sites monetize via AdSense once traffic arrives. Expect 3–9 months to meaningful revenue; the asset (indexed pages) keeps paying. Quality bar: original content, fast pages, no policy violations.</p>
 <h3>4. Digital products</h3><p>Prompt packs, templates and mini-courses sell after trust exists. Start free, productize what your audience asks for.</p>
 <h3>Pitfalls to avoid</h3><ul><li>Buying courses before getting a client.</li><li>Copying content (Google + AI search punish it; so do affiliates).</li><li>Promising earnings you can't prove.</li></ul>
 <p>Start where skill meets demand this week: pick one service, one free tool workflow from our <a href="/tools/">directory</a>, ship daily.</p>`},
 {slug:'google-adsense-approval-guide',title:'Google AdSense Approval Guide 2026-2027: Checklist That Works',desc:'Complete AdSense approval checklist: content depth, required pages, site quality signals and common rejection fixes — updated for 2026-2027.',h:'Google AdSense Approval in 2026-2027: The Complete Checklist',body:`
 <p>Most AdSense rejections cite one line: "site not ready" or "low value content". Both are fixable with structure, not luck. Here is the approval-ready checklist used for this site.</p>
 <h3>Content depth first</h3><ul><li>Publish 20–30 original, helpful pieces (guides, tool pages with real functionality count).</li><li>Each article: 800–1,500+ words, unique angles, examples, images where useful.</li><li>No copied/rewritten junk, no auto-generated thin pages.</li></ul>
 <h3>Required trust pages</h3><ul><li>Privacy Policy (mention cookies/AdSense), Terms, About, Contact, Disclaimer.</li><li>Working navigation: Home, category hubs, search, sitemap.</li></ul>
 <h3>Technical readiness</h3><ul><li>Custom domain (not a free subdomain), HTTPS, mobile-responsive, fast loading.</li><li>robots.txt + sitemap.xml submitted in Google Search Console; pages indexed before applying.</li><li>ads.txt file at root (placeholder until publisher ID issued).</li></ul>
 <h3>Common rejection fixes</h3><ul><li>"Under construction"/placeholder text → remove everything unfinished.</li><li>Too many affiliate links → balance with original content; disclose clearly.</li><li>Thin tool pages → add how-to sections, FAQs, real functionality.</li></ul>
 <h3>After approval</h3><p>Add the AdSense script, create ad units, place ads outside tool click-paths, monitor policy center weekly. Never click your own ads — instant ban risk.</p>
 <p>This site follows every item above. Apply only when your pages are indexed and traffic is real.</p>`},
 ...AUTO_ARTICLES,
];

const BLOG_IMAGES = {
 'ai-calculators-guide-2027':'/images/blog/ai-calculators-guide-2027.webp',
 'ai-image-prompts-guide':'/images/blog/ai-image-prompts-guide.webp',
 'ai-video-tools-2027':'/images/blog/ai-video-tools-2027.webp',
 'best-free-ai-tools-2027':'/images/blog/best-free-ai-tools-2027.webp',
 'how-to-pass-ats-2027':'/images/blog/how-to-pass-ats-2027.webp',
 'make-money-with-ai-tools-2027':'/images/blog/make-money-with-ai-tools-2027.webp',
 'google-adsense-approval-guide':'/images/blog/google-adsense-approval-guide.webp',
};
function blogImageFor(a){ return a.image || BLOG_IMAGES[a.slug] || ''; }
function articlePage(a){
 const schema = JSON.stringify([{"@context":"https://schema.org","@type":"Article","headline":a.title,"description":a.desc,"datePublished":TODAY,"dateModified":TODAY,"author":{"@type":"Organization","name":"AIToolsNova"},"publisher":{"@type":"Organization","name":"AIToolsNova","logo":{"@type":"ImageObject","url":DOMAIN+"/logo.png"}}}, JSON.parse(breadcrumbSchema([['Home','/'],['Guides','/blog/'],[a.title,'/blog/'+a.slug+'.html']]))]);
 const html = head({title:a.title+' | AIToolsNova', desc:a.desc, path:'/blog/'+a.slug+'.html', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Guides','/blog/'],[a.title,'/blog/'+a.slug+'.html']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(30px,5vw,48px)">${esc(a.h)}</h1>
 <p style="color:var(--mut)">By AIToolsNova Editorial · Updated ${TODAY} · 5 min read</p>
 ${blogImageFor(a)?`<figure class="bloghero"><img src="${blogImageFor(a)}" alt="${esc(a.title)}" width="1600" height="900" loading="eager" fetchpriority="high"></figure>`:''}
 <article class="prose">${a.body}</article>
 ${adSlot()}
 <div class="aff"><span class="tag">RECOMMENDED</span><h3 style="margin:6px 0">Try Jasper AI — the writer professionals upgrade to</h3><p style="color:var(--mut)">Templates for blogs, ads, emails and brand voice in minutes. Start free on AIToolsNova, upgrade when you publish daily.</p><a class="btn" href="https://www.jasper.ai/" target="_blank" rel="nofollow sponsored noopener">Try Jasper AI</a><p class="disc"><a href="/affiliate-disclosure.html">Disclosure</a></p></div>
 <p><a href="/blog/">← All guides</a> · <a href="/tools/">Browse free tools →</a></p></main>` + footer();
 fs.writeFileSync(path.join(OUT,'blog',a.slug+'.html'), html);
 reg('/blog/'+a.slug+'.html',0.8);
}
function blogIndex(){
 const schema = JSON.stringify({"@context":"https://schema.org","@type":"ItemList","itemListElement":ARTICLES.map((a,i)=>({"@type":"ListItem","position":i+1,"url":DOMAIN+"/blog/"+a.slug+".html","name":a.title}))});
 const html = head({title:'Guides & Blog — AI Tools, Calculators, SEO & Earning | AIToolsNova', desc:'Original guides: best AI tools 2027, ATS resumes, AI image prompts, calculators explained, AdSense approval and making money with AI tools.', path:'/blog/', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Guides','/blog/']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">📚 Guides & Blog</h1><p class="lead">Original, tested guides — the content that earns trust, rankings and (soon) AdSense approval.</p>
 <div class="bento">${ARTICLES.map(a=>`<a class="toolcard" href="/blog/${a.slug}.html">${blogImageFor(a)?`<img class="blogthumb" src="${blogImageFor(a)}" alt="${esc(a.title)}" width="800" height="450" loading="lazy">`:''}<span class="tag">GUIDE</span><h3>${esc(a.title)}</h3><p>${esc(a.desc)}</p></a>`).join('')}</div>
 ${adSlot()}</main>` + footer();
 fs.writeFileSync(path.join(OUT,'blog','index.html'), html);
 reg('/blog/',0.85);
}

// Roundups (affiliate)
function bestToolsPage(){
 const picks=[
  ['Jasper AI','Best overall AI writer','POPULAR PICK','https://www.jasper.ai/','Templates for blogs, ads, emails and brand voice in minutes. The safest first affiliate recommendation for creators.'],
  ['Copy.ai','Best AI workflows & chat','FOR TEAMS','https://www.copy.ai/','Chat, workflows and team AI — surging in 2027 as companies automate content pipelines.'],
  ['Canva Pro','Best design + AI image suite','CREATOR FAVORITE','https://www.canva.com/','Magic Media, background remover, brand kits — every creator daily driver.'],
  ['Semrush','Best SEO toolkit','FOR SEO PROS','https://www.semrush.com/','Keyword research, audits and AI SEO tools professionals pay for year after year.'],
  ['vidIQ','Best YouTube growth AI','YouTube partner program','https://vidiq.com/','Title scores, keyword insights and AI coach for channels of every size.'],
  ['Resume.io','Best resume builder upgrade','PREMIUM TEMPLATES','https://resume.io/','Premium ATS templates when our free builder needs a pro finish.'],
 ];
 const faqs=[['Are these really the best AI tools?','We rank by real free-tier value, output quality, speed and longevity. Paid upgrades appear only where the free version genuinely limits professionals.'],['Are these partner links?','Some links on this page are partner links. See our Affiliate Disclosure page for details.'],['Which should a beginner choose first?','Start free on AIToolsNova, then Canva Pro if you create visuals weekly, or Jasper/Copy.ai if you write professionally. Add Semrush when SEO becomes your job.']];
 const schema = JSON.stringify([{"@context":"https://schema.org","@type":"ItemList","name":"Best AI Tools 2027","itemListElement":picks.map((p,i)=>({"@type":"ListItem","position":i+1,"name":p[0]}))}, JSON.parse(faqSchema(faqs)), JSON.parse(breadcrumbSchema([['Home','/'],['Best AI Tools 2027','/best-ai-tools-2027.html']]))]);
 const html = head({title:'Best AI Tools — Tested Picks + Free Alternatives | AIToolsNova', desc:'Best AI tools ranked by real use: Jasper, Copy.ai, Canva Pro, Semrush, vidIQ. Plus free alternatives on AIToolsNova. Honest affiliate picks, no fake discounts.', path:'/best-ai-tools-2027.html', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Best AI Tools 2027','/best-ai-tools-2027.html']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">🏆 Best AI Tools — Tested Picks</h1>
 <p class="lead">Tested picks with free starting points. <b>Disclosure:</b> some links below are partner links. See our <a href="/affiliate-disclosure.html">Affiliate Disclosure</a>.</p>
 ${picks.map((p,i)=>`<div class="card" style="margin:16px 0"><span class="tag ai">#${i+1} • ${esc(p[2])}</span><h3 style="margin:6px 0">${esc(p[0])} — ${esc(p[1])}</h3><p style="color:var(--mut)">${esc(p[4])}</p><a class="btn" href="${p[3]}" target="_blank" rel="nofollow sponsored noopener">Try ${esc(p[0])} →</a></div>`).join('')}
 ${adSlot()}
 <section class="prose"><h2>Prefer free? Start here</h2><p>Every paid pick above has a capable free starting point on AIToolsNova: <a href="/tools/ai-writer.html">AI Writer</a>, <a href="/tools/ai-image-generator.html">AI Image Prompt Builder</a>, <a href="/tools/meta-tag-generator.html">Meta Tag Generator</a>, <a href="/tools/youtube-title-generator.html">YouTube Title Generator</a> and our <a href="/tools/ai-resume-builder.html">Resume Builder</a>. Upgrade only when volume demands it.</p></section>
 <section class="faq"><h2>FAQ</h2>${faqs.map(f=>`<details><summary>${esc(f[0])}</summary><p style="color:var(--mut)">${esc(f[1])}</p></details>`).join('')}</section>
 </main>` + footer();
 fs.writeFileSync(path.join(OUT,'best-ai-tools-2027.html'), html);
 reg('/best-ai-tools-2027.html',0.9);
}
function bestCalcPage(){
 const faqs=[['Which calculator is searched most?','Salary and EMI calculators lead globally, followed by percentage and BMI — money questions repeat in every economy, every year.'],['Are your calculators accurate?','Formulas are standard (EMI amortization, BMI, ROI annualized) and computed live in your browser with full breakdowns.'],['Do you store my financial data?','Never. All calculations happen on your device.']];
 const schema = JSON.stringify([JSON.parse(faqSchema(faqs)), JSON.parse(breadcrumbSchema([['Home','/'],['Best AI Calculators 2027','/best-ai-calculators-2027.html']]))]);
 const html = head({title:'Best Free Online Calculators — ROI, EMI, Salary, BMI | AIToolsNova', desc:'Best free AI calculators in 2027: ROI, EMI loan, salary, BMI, age and percentage calculators with instant breakdowns. Private, no signup.', path:'/best-ai-calculators-2027.html', schema})
 + header() + `<main class="wrap">${crumbs([['Home','/'],['Best AI Calculators 2027','/best-ai-calculators-2027.html']])}
 <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">🧮 Best Free Online Calculators</h1>
 <p class="lead">Money, health and everyday math — free, instant and private. Start with the calculator the world searches for most.</p>
 <div class="bento">${TOOLS.filter(t=>t.tag==='calc').map(t=>`<a class="toolcard" href="/tools/${t.slug}.html"><span class="tag calc">CALCULATOR</span><div class="ic">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.short)}</p></a>`).join('')}</div>
 ${adSlot()}
 <section class="prose"><h2>Finance upgrade picks</h2><p>When calculators turn into decisions — investing, trading, tax — professionals upgrade to dedicated platforms. Our recommended finance partner below is a popular pick for businesses growing with SEO.</p></section>
 <div class="aff"><span class="tag">RECOMMENDED</span><h3 style="margin:6px 0">Semrush — for businesses growing with SEO</h3><p style="color:var(--mut)">Turn calculator traffic into customers: research keywords (like "EMI calculator" in your country), audit pages, and outrank competitors.</p><a class="btn" href="https://www.semrush.com/" target="_blank" rel="nofollow sponsored noopener">Try Semrush</a><p class="disc"><a href="/affiliate-disclosure.html">Disclosure</a></p></div>
 <section class="faq"><h2>FAQ</h2>${faqs.map(f=>`<details><summary>${esc(f[0])}</summary><p style="color:var(--mut)">${esc(f[1])}</p></details>`).join('')}</section>
 </main>` + footer();
 fs.writeFileSync(path.join(OUT,'best-ai-calculators-2027.html'), html);
 reg('/best-ai-calculators-2027.html',0.9);
}

// Trust pages
function trustPage(slug,title,desc,body){
 const schema = JSON.stringify(JSON.parse(breadcrumbSchema([['Home','/'],[title,'/'+slug+'.html']])));
 const html = head({title:title+' | AIToolsNova', desc, path:'/'+slug+'.html', schema}) + header()
 + `<main class="wrap">${crumbs([['Home','/'],[title,'/'+slug+'.html']])}<h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(30px,5vw,46px)">${esc(title)}</h1><div class="prose">${body}</div></main>` + footer();
 fs.writeFileSync(path.join(OUT,slug+'.html'), html);
 reg('/'+slug+'.html',0.5);
}
function trustPages(){
 trustPage('about','About Us','AIToolsNova is a free AI tools and calculators website serving users in 190+ countries. No signup, private, instant — built for 2027-2030.',`
 <p><b>AIToolsNova.com</b> publishes free AI tools and calculators used by students, creators, job seekers and businesses worldwide. Our focus for 2027–2030 is simple: only the tools people actually search for — AI chat, writing, image, resume and PDF tools, plus money and life calculators.</p>
 <h3>Our principles</h3><ul><li><b>Free means free:</b> no signup walls on tools, ever.</li><li><b>Private by design:</b> files and numbers are processed in your browser.</li><li><b>Honest monetization:</b> ads and clearly-disclosed affiliate links sustain the site.</li><li><b>Quality over quantity:</b> 18 expert tools beat 200 thin pages.</li></ul>
 <h3>Editorial standards</h3><p>Guides are written from hands-on testing, updated regularly, and never copied. AI output from any tool should be reviewed before professional use.</p>
 <p>Questions? Visit our <a href="/contact.html">Contact page</a>.</p>`);
 trustPage('contact','Contact Us','Contact AIToolsNova for feedback, tool requests, business inquiries and corrections.',`
 <p>We reply to genuine inquiries within 2–3 business days.</p>
 <h3>Email</h3><p><a href="mailto:contact@aitoolsnova.com">contact@aitoolsnova.com</a></p>
 <h3>Tool requests & bug reports</h3><p>Tell us the tool name, device/browser, and what happened. Screenshot helps. Trending tool requests for 2027–2030 get priority.</p>
 <h3>Business & partnerships</h3><p>For advertising or partnership inquiries, include your company, offer and timeline in the subject line.</p>
 <p>Note: we do not offer phone support. Email is the fastest channel.</p>`);
 trustPage('privacy-policy','Privacy Policy','AIToolsNova Privacy Policy: tools run in your browser, we do not upload your files. Cookies for analytics/ads explained.',`
 <p><i>Last updated: ${TODAY}</i></p>
 <h3>What we collect</h3><p>AIToolsNova tools and calculators process data <b>locally in your browser</b>. Files, resume text and financial numbers are not uploaded to our servers. We collect only standard analytics (pages visited, device type) via privacy-respecting analytics, and contact emails you choose to send us.</p>
 <h3>Cookies & Google AdSense</h3><p>After AdSense approval, Google and partners may use cookies (including DART) to serve personalized ads based on your visits. You can opt out via <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener">Google Ads Settings</a>. Analytics cookies help us understand which tools to improve.</p>
 <h3>Your choices</h3><ul><li>Block cookies in browser settings (tools still work).</li><li>Use private/incognito mode for zero local storage.</li><li>Email us to delete any correspondence data.</li></ul>
 <h3>Third-party links</h3><p>Affiliate and outbound links go to third-party sites with their own policies. We are not responsible for their practices.</p>
 <h3>Children</h3><p>Our tools are for general audiences and not directed at children under 13.</p>`);
 trustPage('terms-and-conditions','Terms & Conditions','AIToolsNova Terms: free tools provided as-is, no warranty, fair-use rules and liability limits.',`
 <p><i>Last updated: ${TODAY}</i></p>
 <h3>1. Acceptance</h3><p>By using AIToolsNova you agree to these terms. If you disagree, please do not use the site.</p>
 <h3>2. Free tools, as-is</h3><p>Tools and calculators are provided "as is" without warranties of accuracy or fitness. Verify important financial, medical, legal or career decisions with qualified professionals.</p>
 <h3>3. Acceptable use</h3><ul><li>No illegal, infringing or harmful use.</li><li>No automated scraping/bot abuse of the site.</li><li>You are responsible for content you create with tools.</li></ul>
 <h3>4. Intellectual property</h3><p>Site design, text and branding belong to AIToolsNova. Output you generate with tools is yours to use.</p>
 <h3>5. Limitation of liability</h3><p>To the maximum extent permitted by law, AIToolsNova is not liable for losses arising from use of free tools/calculators.</p>
 <h3>6. Changes</h3><p>We may update these terms; continued use means acceptance of updates.</p>`);
 trustPage('disclaimer','Disclaimer','AIToolsNova disclaimer: free tools for general information only — not financial, medical or legal advice.',`
 <p>AIToolsNova provides free tools, calculators and guides for <b>general information and convenience only</b>.</p>
 <ul><li><b>Not financial advice:</b> ROI/EMI/salary outputs are estimates. Consult licensed advisors for investment, loan or tax decisions.</li><li><b>Not medical advice:</b> BMI is a screening estimate, not a diagnosis.</li><li><b>Not legal advice:</b> templates and guides are informational.</li><li><b>AI accuracy:</b> always review AI-assisted output before professional use.</li><li><b>Affiliate links:</b> some links earn commission (see <a href="/affiliate-disclosure.html">Affiliate Disclosure</a>); prices to you are unchanged.</li><li><b>External sites:</b> we don't control or endorse third-party sites linked from here.</li></ul>
 <p>If you rely on any output, you do so at your own risk. Questions: <a href="/contact.html">contact us</a>.</p>`);
 trustPage('affiliate-disclosure','Affiliate Disclosure','AIToolsNova affiliate disclosure: some links earn commission at no extra cost to you, keeping tools free.',`
 <p><i>Last updated: ${TODAY}</i></p>
 <p>AIToolsNova is reader-supported. Some links on this site — especially in "Recommended" boxes and our Best AI Tools pages — are <b>affiliate links</b>. If you buy through them, we may earn a commission <b>at no additional cost to you</b>.</p>
 <h3>How it works</h3><ul><li>Programs pay typically 20–40% recurring commission for AI SaaS (varies by vendor).</li><li>Commissions fund hosting, development and keeping every tool free.</li><li>Recommendations are based on tested value, not commission size alone.</li></ul>
 <h3>Our promise</h3><ul><li>Every affiliate link is labeled "Affiliate" / "Recommended".</li><li>We never invent discounts or fake scarcity.</li><li>Free alternatives on AIToolsNova are always shown alongside paid picks.</li></ul>
 <p>Questions about any recommendation: <a href="/contact.html">contact us</a>.</p>`);
}

// 404
function notFound(){
 const html = head({title:'404 — Page Not Found | AIToolsNova', desc:'Page not found. Browse free AI tools and calculators on AIToolsNova.', path:'/404.html'})
 + header() + `<main class="wrap" style="text-align:center;padding:60px 20px"><h1 style="font-size:80px;margin:0;font-family:'Space Grotesk',sans-serif;color:var(--cyan)">404</h1><p class="lead">That page moved or never existed.</p><p><a class="btn" href="/">← Back to Home</a> <a class="btn ghost" href="/tools/">Browse Tools</a></p></main>` + footer();
 fs.writeFileSync(path.join(OUT,'404.html'), html);
}

// Build everything
TOOLS.forEach(toolPage);
homePage();
directoryPage();
calculatorsPage();
ARTICLES.forEach(articlePage);
blogIndex();
bestToolsPage();
bestCalcPage();
// ---- Web Stories (daily, 8-10 slides, HD images) ----
const STORY_IMAGES = (()=>{ try { return JSON.parse(fs.readFileSync(path.join(ROOT,'scripts','story-images.json'),'utf8')); } catch { return {}; } })();
STORY_IMAGES['emi-calculator-guide-2027'] = STORY_IMAGES['emi-calculator-guide-2027'] || ['/images/stories/emi-calculator-guide-2027-cover.webp'];
const STORIES_DATA = (()=>{ try { return JSON.parse(fs.readFileSync(path.join(ROOT,'scripts','story-data.json'),'utf8')); } catch { return []; } })();
// Today's story (always present so /web-stories/ is never empty)
const DEFAULT_STORY = {slug:'best-free-ai-tools-2027',title:'Best Free AI Tools in 2027',desc:'8 free AI tools that actually work in 2027 — no signup needed.',tool:'/tools/',toolName:'All Free Tools',date:TODAY,slides:[['cover','🔥 Best FREE AI Tools in 2027','No signup. No paywall games. Just tools that work.'],['chat','1. AI Chat — instant answers','Drafts, plans, explanations in seconds.'],['image','2. AI Image Prompts','Perfect prompts = perfect images, every time.'],['writer','3. AI Writer','Emails, captions, blogs — copy-ready in 30 seconds.'],['resume','4. AI Resume Builder','Job-winning resumes in minutes.'],['ats','5. ATS Checker','Pass the robots before the humans.'],['pdf','6. PDF Merger + Compressor','Private, unlimited, on your device.'],['calc','7. ROI, EMI, Salary Calculators','Money math everyone needs daily.'],['cta','Try all 18 free tools →','aitoolsnova.com — tap below to start.']]};
const ALL_STORIES = [DEFAULT_STORY, ...STORIES_DATA.filter(s=>s.slug!==DEFAULT_STORY.slug)];
fs.mkdirSync(path.join(OUT,'web-stories'),{recursive:true});
for (const st of ALL_STORIES) {
  const imgs = STORY_IMAGES[st.slug] || [];
  const schema = JSON.stringify({"@context":"https://schema.org","@type":"Article","headline":st.title+" | Web Story","description":st.desc,"datePublished":st.date||TODAY,"publisher":{"@type":"Organization","name":"AIToolsNova"}});
  const slidesHtml = st.slides.map((sl,i)=>{
    const img = imgs[i] || imgs[0] || '';
    return `<section class="slide" style="${img?`background-image:linear-gradient(rgba(4,10,20,.55),rgba(4,10,20,.75)),url('${img}');background-size:cover;background-position:center;`:''}"><div class="slide-inner"><span class="snum">${i+1} / ${st.slides.length}</span><h2>${esc(sl[1])}</h2><p>${esc(sl[2])}</p></div></section>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="en" amp><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(st.title)} | Web Story — AIToolsNova</title><meta name="description" content="${esc(st.desc)}">
<link rel="canonical" href="${DOMAIN}/web-stories/${st.slug}.html">
<meta property="og:title" content="${esc(st.title)}"><meta property="og:description" content="${esc(st.desc)}"><meta property="og:image" content="${imgs[0]||DOMAIN+'/logo.png'}">
<meta name="twitter:card" content="summary_large_image">
<script async src="https://cdn.ampproject.org/v0.js"></script><script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
<style>body{margin:0;font-family:Inter,system-ui,sans-serif;background:#070B14;color:#E8EEF9}amp-story{background:#070B14}.slide{min-height:100vh;display:flex;align-items:flex-end;padding:28px;background:#0B1220}.slide-inner{max-width:640px}.snum{color:#22D3EE;font-weight:800;font-family:"JetBrains Mono",monospace}.slide h2{font-size:clamp(30px,7vw,52px);line-height:1.08;margin:10px 0}.slide p{color:#C7D2E8;font-size:19px}.cta{display:inline-block;margin-top:16px;background:#22D3EE;color:#03202B;font-weight:800;padding:14px 22px;border-radius:999px;text-decoration:none}</style>
<script type="application/ld+json">${schema}</script></head>
<body><amp-story standalone title="${esc(st.title)}" publisher="AIToolsNova" publisher-logo-src="${DOMAIN}/logo.png" poster-portrait-src="${imgs[0]||DOMAIN+'/logo.png'}">
${st.slides.map((sl,i)=>`<amp-story-page id="page-${i+1}">${imgs[i]?`<amp-img layout="responsive" src="${imgs[i]}" width="720" height="1280"></amp-img>`:''}<amp-story-grid-layer template="vertical"><div style="padding:28px"><span style="color:#22D3EE;font-weight:800">${i+1} / ${st.slides.length}</span><h1 style="font-size:clamp(30px,7vw,52px);line-height:1.08">${esc(sl[1])}</h1><p style="font-size:19px;color:#C7D2E8">${esc(sl[2])}</p>${i===st.slides.length-1?`<p><a class="cta" href="${DOMAIN}${st.tool}">Open ${esc(st.toolName)} — FREE →</a></p>`:''}</div></amp-story-grid-layer></amp-story-page>`).join('')}
</amp-story>
<noscript><main>${slidesHtml}<p><a class="cta" href="${st.tool}">Open ${esc(st.toolName)} — FREE →</a></p></main></noscript>
<p style="text-align:center;padding:14px"><a href="/web-stories/" style="color:#22D3EE">← All Web Stories</a> · <a href="/" style="color:#22D3EE">Home</a></p>
</body></html>`;
  fs.writeFileSync(path.join(OUT,'web-stories',st.slug+'.html'), html);
  reg('/web-stories/'+st.slug+'.html',0.8);
}
// Stories index
{
  const schema = JSON.stringify({"@context":"https://schema.org","@type":"ItemList","itemListElement":ALL_STORIES.map((s,i)=>({"@type":"ListItem","position":i+1,"url":DOMAIN+"/web-stories/"+s.slug+".html","name":s.title}))});
  const html = head({title:'Web Stories — Daily AI Tips in 60 Seconds | AIToolsNova', desc:'Daily Web Stories (8-10 slides): best free AI tools, EMI math, ATS resume secrets, AI image prompts. New story every day.', path:'/web-stories/', schema})
  + header() + `<main class="wrap">${crumbs([['Home','/'],['Web Stories','/web-stories/']])}
  <h1 style="font-family:'Space Grotesk',sans-serif;font-size:clamp(32px,5vw,52px)">📱 Web Stories</h1><p class="lead">New story every day — 8 to 10 slides, 60 seconds, HD visuals. Tap to watch, tap the last slide to open the free tool.</p>
  <div class="bento">${ALL_STORIES.map(s=>{const im=(STORY_IMAGES[s.slug]||[])[0];return `<a class="toolcard" href="/web-stories/${s.slug}.html">${im?`<img src="${im}" alt="${esc(s.title)}" style="width:100%;border-radius:12px;margin-bottom:12px;aspect-ratio:9/16;object-fit:cover" loading="lazy">`:''}<span class="tag">STORY • ${s.slides.length} SLIDES</span><h3>${esc(s.title)}</h3><p>${esc(s.desc)}</p></a>`}).join('')}</div>
  ${adSlot()}</main>` + footer();
  fs.writeFileSync(path.join(OUT,'web-stories','index.html'), html);
  reg('/web-stories/',0.85);
}
trustPages();
notFound();

// Assets
// Copy permanent HD images (source-images/ survives rebuild; public/ is wiped each build)
{
  const SRC_IMG = path.join(ROOT,'source-images');
  if (fs.existsSync(SRC_IMG)) {
    const walk=(d,rel='')=>{ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const r=rel?rel+'/'+e.name:e.name; const full=path.join(d,e.name); if(e.isDirectory()) walk(full,r); else { const dest=path.join(OUT,'images',r); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.copyFileSync(full,dest); } } };
    walk(SRC_IMG);
  }
}
fs.writeFileSync(path.join(OUT,'assets','style.css'), css);
fs.writeFileSync(path.join(OUT,'assets','app.js'), `document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('a[href^="/tools/"]').forEach(function(a){a.addEventListener('click',function(){try{localStorage.setItem('atnv_last',a.getAttribute('href'))}catch(e){}})})});\n`);
for (const f of ['logo.png','favicon.svg']) {
  const src = path.join(ROOT,f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT,f));
}
fs.writeFileSync(path.join(OUT,'site.webmanifest'), JSON.stringify({name:'AIToolsNova',short_name:'AIToolsNova',start_url:'/',display:'standalone',background_color:'#F6F8FC',theme_color:'#F6F8FC',icons:[{src:'/logo.png',sizes:'512x512',type:'image/png'}]},null,2));
fs.writeFileSync(path.join(OUT,'manifest.json'), JSON.stringify({name:'AIToolsNova',short_name:'AIToolsNova',start_url:'/',display:'standalone',background_color:'#F6F8FC',theme_color:'#F6F8FC',icons:[{src:'/logo.png',sizes:'512x512',type:'image/png'}]},null,2));
fs.writeFileSync(path.join(OUT,'ads.txt'), 'google.com, pub-2278101269918728, DIRECT, f08c47fec0942fa0\n');
fs.writeFileSync(path.join(OUT,'app-ads.txt'), '# AIToolsNova app-ads.txt\ngoogle.com, pub-2278101269918728, DIRECT, f08c47fec0942fa0\n');
fs.writeFileSync(path.join(OUT,'googled852ab827a5d507c.html'), 'google-site-verification: googled852ab827a5d507c.html\n');
fs.writeFileSync(path.join(OUT,'_headers'), `/*
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
/*.html
  Cache-Control: no-store, max-age=0, must-revalidate
/
  Cache-Control: no-store, max-age=0, must-revalidate
/*.css
  Cache-Control: no-store, max-age=0, must-revalidate
/*.js
  Cache-Control: no-store, max-age=0, must-revalidate
/images/*
  Cache-Control: public, max-age=31536000, immutable
`);
fs.writeFileSync(path.join(ROOT,'wrangler.toml'), `name = "aitoolsnova"
compatibility_date = "2025-01-01"
compatibility_flags = ["nodejs_compat"]
pages_build_output_dir = "."
[ai]
binding = "AI"
`);
// Preserve OLD detailed robots.txt exactly (AdSense bots + search + AI crawlers + scraper blocks + sitemap)
const OLD_ROBOTS_LINES = ["# ROBOTS.TXT — AIToolsNova.com","# https://aitoolsnova.com/robots.txt","","User-agent: *","Allow: /","Disallow: /admin/","Disallow: /temp/","Disallow: /backup/","Disallow: /logs/","Disallow: /config/","Disallow: /functions/","Disallow: /frontend/","Disallow: /backend/","Disallow: /scripts/","Disallow: /test_reports/","Disallow: /memory/","Disallow: /tests/","Disallow: /data/","Disallow: /.emergent/","","# ---- Google AdSense (AdsBot ignores User-agent: *) ----","User-agent: Mediapartners-Google","Allow: /","","User-agent: AdsBot-Google","Allow: /","","User-agent: AdsBot-Google-Mobile","Allow: /","","User-agent: AdsBot-Google-Mobile-Apps","Allow: /","","# ---- Search engines ----","User-agent: Googlebot","Allow: /","","User-agent: Googlebot-Image","Allow: /","","User-agent: Googlebot-News","Allow: /","","User-agent: Bingbot","Allow: /","","User-agent: DuckDuckBot","Allow: /","","User-agent: Slurp","Allow: /","","User-agent: Yandex","Allow: /","","# ---- Social previews ----","User-agent: Twitterbot","Allow: /","","User-agent: facebookexternalhit","Allow: /","","User-agent: LinkedInBot","Allow: /","","User-agent: Pinterestbot","Allow: /","","User-agent: WhatsApp","Allow: /","","# ---- AI crawlers (public content / citations) ----","User-agent: GPTBot","Allow: /","","User-agent: ChatGPT-User","Allow: /","","User-agent: Google-Extended","Allow: /","","User-agent: anthropic-ai","Allow: /","","User-agent: ClaudeBot","Allow: /","","User-agent: PerplexityBot","Allow: /","","# ---- Block pure scrapers (optional bandwidth save) ----","User-agent: SemrushBot","Disallow: /","","User-agent: AhrefsBot","Disallow: /","","User-agent: MJ12bot","Disallow: /","","User-agent: DotBot","Disallow: /","","User-agent: BLEXBot","Disallow: /","","# Sitemaps","Sitemap: https://aitoolsnova.com/sitemap.xml",""];
fs.writeFileSync(path.join(OUT,'robots.txt'), OLD_ROBOTS_LINES.join("\n"));
fs.writeFileSync(path.join(OUT,'llms.txt'), `# AIToolsNova\n\n> Free AI tools & calculators (18 tools). No signup. Tools run in-browser for privacy.\n\nKey pages:\n- ${DOMAIN}/tools/ — all tools\n- ${DOMAIN}/calculators/ — ROI, EMI, salary, BMI, age, percentage\n- ${DOMAIN}/best-ai-tools-2027.html — tested picks\n- ${DOMAIN}/blog/ — guides\n\nPopular tools: /tools/ai-chat.html, /tools/ai-resume-builder.html, /tools/ats-resume-checker.html, /tools/roi-calculator.html, /tools/emi-calculator.html\n`);
// manus routes
const routes = [{path:'/',title:'Home'},{path:'/tools/',title:'All Tools'},{path:'/calculators/',title:'Calculators'},{path:'/blog/',title:'Guides'},...TOOLS.map(t=>({path:'/tools/'+t.slug+'.html',title:t.name})),...ARTICLES.map(a=>({path:'/blog/'+a.slug+'.html',title:a.title})),{path:'/best-ai-tools-2027.html',title:'Best AI Tools 2027'},{path:'/best-ai-calculators-2027.html',title:'Best AI Calculators 2027'},{path:'/about.html',title:'About'},{path:'/contact.html',title:'Contact'}];
fs.writeFileSync(path.join(OUT,'manus-routes.json'), JSON.stringify({routes},null,2));
// sitemap
const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + pages.map(p=>`  <url><loc>${DOMAIN}${p.path}</loc><lastmod>${p.lastmod}</lastmod><changefreq>${p.priority>=0.9?'weekly':'monthly'}</changefreq><priority>${p.priority}</priority></url>`).join('\n') + `\n</urlset>\n`;
fs.writeFileSync(path.join(OUT,'sitemap.xml'), sm);
console.log(`Built ${pages.length} pages + 404. Sitemap: ${pages.length} URLs.`);
