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
const INSPECTION_API = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';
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
  if (!response.ok) {
    const body = await response.text();
    if (response.status === 403) {
      throw new Error(
        `Search Console refused sitemap submission for ${SITE} (403) as service account ${creds.client_email}. ` +
        `In Search Console open the verified ${SITE} property -> Settings -> Users and permissions -> Add user, ` +
        `paste ${creds.client_email}, choose Owner, then re-run. ` +
        `(If the only verified property is a Domain property sc-domain:aitoolsnova.com, add the service account there too ` +
        `or change SITE at the top of this script to 'sc-domain:aitoolsnova.com'.) Raw response: ${body}`
      );
    }
    throw new Error('Search Console sitemap submission failed (' + response.status + '): ' + body);
  }
  console.log('Google Search Console accepted sitemap registration: ' + SITEMAP + ' as ' + creds.client_email);

  // Read back the sitemap record so a successful PUT is not mistaken for a
  // parsed/healthy sitemap. Google may report fetch and indexing asynchronously.
  const readBack = await fetch(endpoint, { headers: { authorization: 'Bearer ' + tokenData.access_token } });
  const sitemapData = await readBack.json();
  if (!readBack.ok) throw new Error('Could not verify sitemap registration (' + readBack.status + '): ' + JSON.stringify(sitemapData));
  console.log('Sitemap read-back:', JSON.stringify({
    path: sitemapData.path,
    lastSubmitted: sitemapData.lastSubmitted,
    isPending: sitemapData.isPending,
    isSitemapsIndex: sitemapData.isSitemapsIndex,
    errors: sitemapData.errors,
    warnings: sitemapData.warnings,
    contents: sitemapData.contents,
  }));

  // Inspect a small, high-priority sample. URL Inspection reports the indexed
  // state; it is not a live test and cannot request indexing.
  const inspectionUrls = [
    'https://aitoolsnova.com/',
    'https://aitoolsnova.com/tools',
    'https://aitoolsnova.com/blogs',
    'https://aitoolsnova.com/about',
    'https://aitoolsnova.com/contact',
  ];
  for (const inspectionUrl of inspectionUrls) {
    const inspected = await fetch(INSPECTION_API, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + tokenData.access_token,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ inspectionUrl, siteUrl: SITE, languageCode: 'en-US' }),
    });
    const data = await inspected.json();
    if (!inspected.ok) throw new Error('URL Inspection failed for ' + inspectionUrl + ' (' + inspected.status + '): ' + JSON.stringify(data));
    const result = data.inspectionResult || {};
    const index = result.indexStatusResult || {};
    console.log('URL inspection:', JSON.stringify({
      url: inspectionUrl,
      verdict: index.verdict,
      coverageState: index.coverageState,
      robotsTxtState: index.robotsTxtState,
      indexingState: index.indexingState,
      pageFetchState: index.pageFetchState,
      googleCanonical: index.googleCanonical,
      userCanonical: index.userCanonical,
      lastCrawlTime: index.lastCrawlTime,
    }));
  }
  console.log('Note: sitemap registration requests discovery; URL Inspection reports current indexed state. Neither guarantees indexing.');
}

main().catch(error => { console.error('Google sitemap submission failed:', error.message); process.exit(1); });
