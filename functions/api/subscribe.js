// Cloudflare Pages Function - Newsletter subscribe endpoint.
// Stores subscribers in Cloudflare KV. Never report success unless persisted.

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
function response(data, status) {
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
export async function onRequestPost(context) {
    try {
        if (context.request.method !== 'POST') return response({ ok: false, detail: 'Method not allowed' }, 405);
        const origin = context.request.headers.get('Origin');
        if (origin && !['https://aitoolsnova.com', 'https://www.aitoolsnova.com'].includes(origin)) return response({ ok: false, detail: 'Origin not allowed' }, 403);
        const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';
        if (!allowed(ip)) return response({ ok: false, detail: 'Too many signup attempts. Please try again later.' }, 429);
        const raw = await context.request.text();
        if (new TextEncoder().encode(raw).byteLength > 4096) return response({ ok: false, detail: 'Request too large.' }, 413);
        const body = JSON.parse(raw);
        const email = String(body.email || '').trim().toLowerCase();
        const source = String(body.source || 'unknown').slice(0, 80);

        // Honeypot: a real subscriber never fills a field that is hidden with
        // CSS or moved off-screen. Bots auto-fill every input they see.
        if (String(body.company || body.website || body.url || '').trim()) {
            return new Response(JSON.stringify({ ok: true, stored: true, message: 'Subscribed successfully' }), {
                status: 200,
                headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
            });
        }

        // Basic email validation
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return new Response(JSON.stringify({ ok: false, detail: 'Invalid email address' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (!context.env.SUBSCRIBERS) {
            console.error('SUBSCRIBERS KV namespace is not bound; refusing to discard signup.');
            return new Response(JSON.stringify({
                ok: false,
                detail: 'Newsletter signup is temporarily unavailable. Please try again later.'
            }), {
                status: 503,
                headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
            });
        }

        const key = `sub:${Date.now()}:${crypto.randomUUID()}`;
        await context.env.SUBSCRIBERS.put(key, JSON.stringify({
            email, source, created_at: new Date().toISOString()
        }));

        return new Response(JSON.stringify({ ok: true, stored: true, message: 'Subscribed successfully' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
        });
    } catch (err) {
        return new Response(JSON.stringify({ ok: false, detail: 'Server error' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
