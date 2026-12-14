/**
 * Cloudflare Pages Function: private image-generation proxy.
 * Uses the configured Workers AI binding; no third-party API key is exposed
 * in the browser and prompts are not stored by this endpoint.
 */
const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const MAX_BODY = 4096;
const MAX_PROMPT = 1400;
const ALLOWED_SIZES = new Set(['1024x1024', '1280x720', '720x1280', '1024x768', '768x1024']);
const hits = new Map();

function originAllowed(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && (
      host === 'aitoolsnova.com' ||
      host === 'www.aitoolsnova.com' ||
      host === 'aitoolsnova.pages.dev' ||
      host.endsWith('.aitoolsnova.pages.dev')
    );
  } catch { return false; }
}

function headers(request) {
  const origin = request.headers.get('Origin') || '';
  const out = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  };
  if (originAllowed(origin) && origin) {
    out['Access-Control-Allow-Origin'] = origin;
    out['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    out['Access-Control-Allow-Headers'] = 'Content-Type';
    out['Access-Control-Max-Age'] = '86400';
    out['Vary'] = 'Origin';
  }
  return out;
}

function json(request, data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers(request), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function localLimit(ip, limit = 5, windowMs = 60_000) {
  const now = Date.now();
  const row = hits.get(ip) || { count: 0, reset: now + windowMs };
  if (now >= row.reset) { row.count = 0; row.reset = now + windowMs; }
  row.count += 1;
  hits.set(ip, row);
  if (hits.size > 4000) {
    for (const [key, value] of hits) if (now >= value.reset) hits.delete(key);
  }
  return row.count <= limit;
}

async function enforceLimit(ip, env) {
  const limiter = env.IMAGE_LIMITER || env.API_LIMITER;
  if (limiter && typeof limiter.limit === 'function') {
    try {
      const result = await limiter.limit({ key: ip });
      return result?.success === true;
    } catch (error) {
      console.error('Shared image limiter unavailable; using local fallback.');
    }
  }
  return localLimit(ip);
}

function decodeImage(value) {
  let encoded = String(value || '').replace(/^data:image\/[^;]+;base64,/i, '').trim();
  if (!encoded || encoded.length > 16 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error('Invalid image payload');
  }
  const binary = atob(encoded);
  return Uint8Array.from(binary, ch => ch.charCodeAt(0));
}

async function handlePost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  if (!originAllowed(origin)) return json(request, { error: 'Origin not allowed.' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!(await enforceLimit(ip, env))) {
    return json(request, { error: 'Image generation limit reached. Please wait before trying again.' }, 429);
  }

  const contentType = request.headers.get('Content-Type') || '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return json(request, { error: 'Content-Type must be application/json.' }, 415);
  }
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) return json(request, { error: 'Request too large.' }, 413);

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY) {
    return json(request, { error: 'Request too large.' }, 413);
  }

  let body;
  try { body = JSON.parse(raw); } catch { return json(request, { error: 'Invalid JSON body.' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json(request, { error: 'Request body must be a JSON object.' }, 400);
  }

  const prompt = String(body.prompt || '').trim();
  if (!prompt) return json(request, { error: 'Enter an image prompt first.' }, 400);
  if (prompt.length > MAX_PROMPT) {
    return json(request, { error: 'Prompt is too long. Use 1,400 characters or fewer.' }, 400);
  }

  const size = String(body.size || '1024x1024');
  if (!ALLOWED_SIZES.has(size)) return json(request, { error: 'Unsupported image size.' }, 400);
  const [width, height] = size.split('x').map(Number);
  const suppliedSeed = Number(body.seed);
  const seed = Number.isSafeInteger(suppliedSeed) && suppliedSeed >= 0 && suppliedSeed <= 2147483647
    ? suppliedSeed
    : Math.floor(Math.random() * 2147483647);

  if (!env.AI || typeof env.AI.run !== 'function') {
    return json(request, { error: 'Image generation is temporarily unavailable. Please try again later.' }, 503);
  }

  try {
    const form = new FormData();
    form.set('prompt', prompt);
    form.set('width', String(width));
    form.set('height', String(height));
    form.set('seed', String(seed));
    const formResponse = new Response(form);
    const result = await env.AI.run(MODEL, {
      multipart: {
        body: formResponse.body,
        contentType: formResponse.headers.get('content-type'),
      },
    });

    const image = result && typeof result === 'object' ? result.image : result;
    const bytes = decodeImage(image);
    if (!bytes.byteLength) return json(request, { error: 'The image provider returned an empty result.' }, 502);

    return new Response(bytes, {
      status: 200,
      headers: {
        ...headers(request),
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'X-AI-Model': 'flux-2-klein-4b',
      },
    });
  } catch (error) {
    console.error('Workers AI image generation failed:', error && error.message ? error.message : 'unknown');
    return json(request, { error: 'Image generation failed. Please retry with a shorter or simpler prompt.' }, 502);
  }
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    if (!originAllowed(request.headers.get('Origin') || '')) {
      return json(request, { error: 'Origin not allowed.' }, 403);
    }
    return new Response(null, { status: 204, headers: headers(request) });
  }
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  try {
    return await handlePost(context);
  } catch (error) {
    console.error('Image API request failed:', error && error.message ? error.message : 'unknown');
    return json(request, { error: 'Image generation request failed. Please retry.' }, 500);
  }
}
