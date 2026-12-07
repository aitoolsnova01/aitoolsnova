// Newsletter endpoint intentionally disabled until a verified mailing provider,
// double opt-in, unsubscribe flow and retention policy are configured.
// The site currently offers an RSS feed and does not collect newsletter emails.
function response(data, status) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}
export async function onRequest(context) {
    if (context.request.method !== 'POST') {
        return response({ ok: false, detail: 'Method not allowed' }, 405);
    }
    return response({
        ok: false,
        detail: 'Email subscriptions are temporarily unavailable. Follow the RSS feed at /feed.xml instead.',
    }, 503);
}
