#!/usr/bin/env node
// AIToolsNova Daily Web Stories System
// - Roz 1 Web Story (8-10 slides, AMP-story compatible HTML)
// - HD vertical images (9:16) — generated via Manus image tool, URLs stored in story-data.json
// - Dedupe: history file prevents repeat topics (same guard as daily-blog)
// - Auto links to related free tool on last slide (traffic + affiliate ready)
// Usage: node scripts/daily-story.mjs [--dry-run]
// NOTE: Is script se story HTML banta hai. HD images har roz Manus generate_image se banani hongi
// (script prompt list print karta hai). Placeholder URLs kabhi publish mat karo — real URLs daalo.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HIST = path.join(ROOT,'scripts','story-history.json');
const DATA = path.join(ROOT,'scripts','story-data.json');
const dry = process.argv.includes('--dry-run') || process.argv.includes('--dry');
const DOMAIN = 'https://aitoolsnova.com';

const STORIES = [
 {slug:'best-free-ai-tools-2027', title:'Best Free AI Tools in 2027', desc:'8 free AI tools that actually work in 2027 — no signup needed.', tool:'/tools/', toolName:'All Free Tools', slides:[
  ['cover','🔥 Best FREE AI Tools in 2027','No signup. No paywall games. Just tools that work.'],
  ['chat','1. AI Chat — instant answers','Drafts, plans, explanations in seconds.'],
  ['image','2. AI Image Prompts','Perfect prompts = perfect images, every time.'],
  ['writer','3. AI Writer','Emails, captions, blogs — copy-ready in 30 seconds.'],
  ['resume','4. AI Resume Builder','Job-winning resumes in minutes.'],
  ['ats','5. ATS Checker','Pass the robots before the humans.'],
  ['pdf','6. PDF Merger + Compressor','Private, unlimited, on your device.'],
  ['calc','7. ROI, EMI, Salary Calculators','Money math everyone needs daily.'],
  ['cta','Try all 18 free tools →','aitoolsnova.com — link in bio / tap below.']]},
 {slug:'emi-calculator-guide-2027', title:'EMI Calculator: Loan Math Explained', desc:'How EMI really works — principal, interest, tenure with a real example.', tool:'/tools/emi-calculator.html', toolName:'EMI Calculator', slides:[
  ['cover','💰 EMI Calculator Guide 2027','Your loan will cost MORE than you think.'],
  ['what','What is EMI?','Fixed monthly payment: principal + interest.'],
  ['formula','The formula','EMI = P × r × (1+r)^n ÷ ((1+r)^n − 1)'],
  ['example','Real example','₹5 lakh, 9.5%, 60 months = ₹10,501/month'],
  ['tenure','Tenure trap','Longer tenure = smaller EMI, HUGE interest.'],
  ['prepay','Prepay power','Early prepayment kills interest fastest.'],
  ['compare','Compare before signing','Total payment matters, not just EMI.'],
  ['cta','Calculate your EMI free →','Private, instant, no signup.']]},
 {slug:'ats-resume-2027', title:'Pass ATS in 2027: Resume Secrets', desc:'75% resumes rejected by robots. Fix these 8 things to get interviews.', tool:'/tools/ats-resume-checker.html', toolName:'ATS Resume Checker', slides:[
  ['cover','🎯 75% Resumes Rejected!','By robots — before humans even see them.'],
  ['keywords','Keywords = survival','Mirror the job post phrases exactly.'],
  ['format','Format rules','Single column. Standard headings only.'],
  ['numbers','Quantify everything','"Improved 40%" beats "improved".'],
  ['skills','Skills section','Exact tools from the posting, verbatim.'],
  ['pdf','PDF vs DOCX','Modern ATS: PDF. Legacy govt: DOCX.'],
  ['check','Check before applying','Score your resume in 10 seconds.'],
  ['cta','Free ATS Checker →','No signup. Instant score.'],
  ['bonus','Bonus tip','Tailor per job. 5 min = 3x callbacks.']]},
 {slug:'ai-image-prompts-2027', title:'AI Image Prompts That Work', desc:'The 5-part prompt formula behind stunning AI images — with examples.', tool:'/tools/ai-image-generator.html', toolName:'AI Image Prompt Builder', slides:[
  ['cover','🎨 AI Images Look Fake?','Your prompts are the problem. Fix this:'],
  ['formula','The 5-part formula','Subject + Context + Style + Lighting + Detail'],
  ['example1','Example prompt','"Cozy cabin in snowfall, blue hour, photorealistic"'],
  ['fix','Fix blurry output','Add: ultra detailed, sharp focus, 8k'],
  ['hands','Fix bad hands','Add: anatomically correct hands'],
  ['style','Style first','Put style words early — models weight them more.'],
  ['free','Free generators','Bing, Leonardo free tier, Canva Magic Media'],
  ['cta','Build perfect prompts free →','Copy-paste ready prompts in seconds.']]},
 {slug:'salary-calculator-2027', title:'Salary Calculator: Hourly ↔ Annual', desc:'Convert any salary instantly + freelance pricing math that actually works.', tool:'/tools/salary-calculator.html', toolName:'Salary Calculator', slides:[
  ['cover','💸 Is Your Salary Offer Good?','Convert it 4 ways in 5 seconds.'],
  ['annual','Annual → Monthly','Divide by 12. Simple.'],
  ['hourly','Annual → Hourly','÷ 2,080 hours (40h × 52 weeks)'],
  ['freelance','Freelancers: billable hours','Only 50-70% of time is billable!'],
  ['negotiate','Negotiation tip','Negotiate total compensation, not just base.'],
  ['cta','Convert your salary free →','Instant, private, no signup.']]},
];

function load(p,f){ try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return f} }
const history = load(HIST,{published:[]});
const data = load(DATA,[]);
const done = new Set([...history.published.map(x=>x.slug), ...data.map(x=>x.slug),
 'best-free-ai-tools-2027']);
const pool = STORIES.filter(s=>!done.has(s.slug));
if(!pool.length){ console.log('Story pool exhausted — add new stories to STORIES. No duplicates.'); process.exit(0); }
const s = pool[0];
const today = new Date().toISOString().slice(0,10);

// Image prompts for this story (run via generate_image, 9:16 HD, then store URLs)
const prompts = s.slides.slice(0,4).map((sl,i)=>`Slide ${i+1} (${sl[0]}): vibrant vertical 9:16 photorealistic image about "${s.title}", slide theme "${sl[1]}", bright engaging colors, space for text at top, high detail`);

if(dry){ console.log('DRY RUN story:',s.slug,'slides:',s.slides.length); prompts.forEach(p=>console.log(' IMG:',p)); process.exit(0); }

const entry = { slug:s.slug, title:s.title, desc:s.desc, date:today, tool:s.tool, toolName:s.toolName, slides:s.slides,
  images: load(path.join(ROOT,'scripts','story-images.json'),{})[s.slug] || [] };
if (data.some(x=>x.slug===entry.slug)) { console.log('Story already queued, skipping:', entry.slug); process.exit(0); }
data.push(entry);
fs.writeFileSync(DATA, JSON.stringify(data,null,2));
history.published.push({slug:s.slug,title:s.title,date:today});
fs.writeFileSync(HIST, JSON.stringify(history,null,2));
console.log(`Story queued: ${s.slug} (${s.slides.length} slides). HD image prompts:`);
prompts.forEach(p=>console.log(' -',p));
console.log('Generate images with generate_image (9:16), save URLs into scripts/story-images.json under key "'+s.slug+'", then run: node scripts/generate.mjs');
