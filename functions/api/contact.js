/**
 * Contact form endpoint.
 *
 * The page previously built a mailto: link and set window.location. That fails
 * for anyone without a configured desktop mail client, which is most mobile
 * users and everyone on webmail - the browser either does nothing or offers to
 * pick an app the visitor does not have. Messages were being silently lost.
 *
 * Submissions are stored in the CONTACT KV namespace. If the binding is
 * missing, return an honest error with the support email instead of claiming a
 * message was received and silently discarding it.
 */

const MAX = { name: 120, email: 200, subject: 200, message: 5000 };
const attempts = new Map();
function allowed(ip, limit = 5, windowMs = 10 * 60_000) {
  const now = Date.now();
  const row = attempts.get(ip) || { count: 0, start: now };
  if (now - row.start >= windowMs) { row.count = 0; row.start = now; }
  row.count += 1;
  attempts.set(ip, row);
  if (attempts.size > 3000) for (const [key, value] of attempts) if (now - value.start >= windowMs) attempts.delete(key);
  return row.count <= limit;
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && (host === 'aitoolsnova.com' || host === 'www.aitoolsnova.com' || host === 'aitoolsnova.pages.dev' || host.endsWith('.aitoolsnova.pages.dev'));
  } catch { return false; }
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function onRequestPost(context) {
  try {
    const origin = context.request.headers.get('Origin');
    if (!origin || !isAllowedOrigin(origin)) return json({ ok: false, detail: 'Origin not allowed.' }, 403);
    const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';
    if (context.env.CONTACT_LIMITER && typeof context.env.CONTACT_LIMITER.limit === 'function') {
      try { const limited = await context.env.CONTACT_LIMITER.limit({ key: ip }); if (limited?.success !== true) return json({ ok: false, detail: 'Too many messages. Please try again later.' }, 429); }
      catch (e) { console.error('CONTACT_LIMITER unavailable; using local fallback.'); if (!allowed(ip)) return json({ ok: false, detail: 'Too many messages. Please try again later.' }, 429); }
    } else if (!allowed(ip)) return json({ ok: false, detail: 'Too many messages. Please try again later.' }, 429);
    const contentType = context.request.headers.get('Content-Type') || '';
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return json({ ok: false, detail: 'Content-Type must be application/json.' }, 415);
    const declaredLength = Number(context.request.headers.get('Content-Length') || 0);
    if (declaredLength > 12_000) return json({ ok: false, detail: 'Request too large.' }, 413);
    const raw = await context.request.text();
    if (new TextEncoder().encode(raw).byteLength > 12_000) return json({ ok: false, detail: 'Request too large.' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ ok: false, detail: 'Invalid JSON body.' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, detail: 'Request body must be a JSON object.' }, 400);

    const name = String(body.name || '').trim().slice(0, MAX.name);
    const email = String(body.email || '').trim().toLowerCase().slice(0, MAX.email);
    const subject = String(body.subject || '').trim().slice(0, MAX.subject);
    const message = String(body.message || '').trim().slice(0, MAX.message);

    if (!name || !email || !subject || !message) {
      return json({ ok: false, detail: 'Please fill in every field.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, detail: 'Please enter a valid email address.' }, 400);
    }
    // Very short messages are almost always bot noise.
    if (message.length < 10) {
      return json({ ok: false, detail: 'Please add a little more detail to your message.' }, 400);
    }
    // Honeypot: a real person never fills a field they cannot see.
    if (String(body.website || '').trim()) {
      return json({ ok: true, message: 'Thanks — your message has been received.' }, 200);
    }

    const record = {
      name,
      email,
      subject,
      message,
      created_at: new Date().toISOString(),
    };

    if (!context.env.CONTACT) {
      console.error('CONTACT KV namespace is not bound; refusing to discard contact submission.');
      return json({
        ok: false,
        detail: 'The contact form is temporarily unavailable. Please email aitoolsnova01@gmail.com directly.',
      }, 503);
    }

    const key = `msg:${Date.now()}:${crypto.randomUUID()}`;
    await context.env.CONTACT.put(key, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 90 });

    return json({ ok: true, message: 'Thanks — your message has been received. We will review it and respond if a reply is needed.' }, 200);
  } catch (err) {
    console.error('contact endpoint error:', err && err.message);
    return json({ ok: false, detail: 'Server error. Please email aitoolsnova01@gmail.com directly.' }, 500);
  }
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, detail: 'Method not allowed' }, 405);
}
