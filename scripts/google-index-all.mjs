#!/usr/bin/env node
/**
 * Submit the canonical sitemap to Google Search Console.
 *
 * IMPORTANT: Google's Indexing API is NOT supported for ordinary blog posts,
 * tools or web pages. It is restricted to JobPosting pages and livestream
 * BroadcastEvent pages. This script uses the Search Console Sitemaps API
 * instead: it registers/refreshes the sitemap for crawling, without claiming
 * that Google has indexed every URL.
 *
 * Required setup:
 *   - Create a Google Cloud service account and enable the Search Console API.
 *   - Add its email as an OWNER of the verified https://aitoolsnova.com/ property.
 *   - Save its full JSON key as the GitHub Actions secret
 *     GOOGLE_SERVICE_ACCOUNT_JSON.
 */
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';

const SITE = 'https://aitoolsnova.com/';
const SITEMAP = 'https://aitoolsnova.com/sitemap.xml';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_BASE = 'https://www.googleapis.com/webmasters/v3/sites';
const SCOPE = 'https://www.googleapis.com/auth/webmasters';

function loadCreds() {
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (file) return JSON.parse(readFileSync(file, 'utf8'));
  throw new Error('Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS');
}
const b64url = value => Buffer.from(value).toString('base64url');

function signJwt(creds) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: creds.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(head + '.' + claim);
  return head + '.' + claim + '.' + b64url(signer.sign(creds.private_key));
}

async function main() {
  const creds = loadCreds();
  if (!creds.client_email || !creds.private_key) throw new Error('Service account JSON is missing client_email/private_key');

  const tokenResponse = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signJwt(creds) }),
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.access_token) throw new Error('Google OAuth failed: ' + JSON.stringify(tokenData));

  const endpoint = API_BASE + '/' + encodeURIComponent(SITE) + '/sitemaps/' + encodeURIComponent(SITEMAP);
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: { authorization: 'Bearer ' + tokenData.access_token },
  });
  if (!response.ok) throw new Error('Search Console sitemap submission failed (' + response.status + '): ' + await response.text());
  console.log('Google Search Console accepted sitemap registration: ' + SITEMAP);
  console.log('This is a crawl/discovery request, not confirmation that individual URLs are indexed.');
}

main().catch(error => { console.error('Google sitemap submission failed:', error.message); process.exit(1); });
