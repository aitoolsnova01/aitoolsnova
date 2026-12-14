#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(root, 'functions', 'api', 'image.js');
execFileSync(process.execPath, ['--check', src], { stdio: 'inherit' });
const temp = path.join(os.tmpdir(), 'aitoolsnova-image-test-' + process.pid + '.mjs');
fs.copyFileSync(src, temp);
const { onRequest } = await import(pathToFileURL(temp).href);
process.on('exit', () => { try { fs.unlinkSync(temp); } catch {} });

let passed = 0;
function check(name, condition, detail = '') {
  if (!condition) { console.error('FAIL:', name, detail); process.exit(1); }
  passed++;
  console.log('PASS:', name);
}
function req(ip, body, opts = {}) {
  const headers = {
    Origin: opts.origin ?? 'https://aitoolsnova.com',
    'CF-Connecting-IP': ip,
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  return new Request('https://aitoolsnova.com/api/image', {
    method: opts.method || 'POST',
    headers,
    body: opts.raw ?? JSON.stringify(body),
  });
}
async function run(ip, payload, env, opts = {}) {
  const response = await onRequest({ request: req(ip, payload, opts), env });
  const responseText = await response.clone().text();
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { response, body: responseText, bytes };
}

{
  const bytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  let called = false;
  const env = {
    AI: {
      run: async (model, input) => {
        called = true;
        check('uses supported Cloudflare FLUX.2 model', model === '@cf/black-forest-labs/flux-2-klein-4b', model);
        check('uses multipart request payload', Boolean(input?.multipart?.body && input?.multipart?.contentType?.startsWith('multipart/form-data;')));
        const form = await new Response(input.multipart.body, { headers: { 'Content-Type': input.multipart.contentType } }).formData();
        check('passes prompt through to model', form.get('prompt') === 'a red bicycle on a white background');
        check('passes allowed width and height', form.get('width') === '1024' && form.get('height') === '1024');
        check('passes numeric seed', form.get('seed') === '42');
        return { image: Buffer.from(bytes).toString('base64') };
      },
    },
  };
  const { response, body, bytes: outputBytes } = await run('198.51.100.10', {
    prompt: 'a red bicycle on a white background', size: '1024x1024', seed: 42,
  }, env);
  check('valid image request returns 200', response.status === 200, body);
  check('response is PNG', response.headers.get('Content-Type') === 'image/png');
  check('binary image bytes returned', outputBytes.length === bytes.length && outputBytes.every((value, index) => value === bytes[index]));
  check('Workers AI binding was called', called);
}

{
  const env = { AI: { run: async () => { throw new Error('should not run'); } } };
  const { response } = await run('198.51.100.11', { prompt: '', size: '1024x1024' }, env);
  check('empty prompt rejected', response.status === 400);
  const wrongSize = await run('198.51.100.12', { prompt: 'test', size: '1920x1080' }, env);
  check('unsupported size rejected', wrongSize.response.status === 400);
  const long = await run('198.51.100.13', { prompt: 'x'.repeat(1401), size: '1024x1024' }, env);
  check('overlong prompt rejected', long.response.status === 400);
  const noBinding = await run('198.51.100.14', { prompt: 'test', size: '1024x1024' }, {});
  check('missing Workers AI binding returns 503', noBinding.response.status === 503);
  const badOrigin = await run('198.51.100.15', { prompt: 'test', size: '1024x1024' }, env, { origin: 'https://evil.example' });
  check('untrusted origin rejected', badOrigin.response.status === 403);
  const wrongMethod = await onRequest({ request: new Request('https://aitoolsnova.com/api/image', { method: 'GET' }), env });
  check('GET method rejected', wrongMethod.status === 405);
  const wrongType = await run('198.51.100.16', {}, env, { headers: { 'Content-Type': 'text/plain' }, raw: 'hello' });
  check('non-JSON request rejected', wrongType.response.status === 415);
}

{
  const env = { AI: { run: async () => ({ image: Buffer.from('png').toString('base64') }) } };
  for (let i = 0; i < 5; i++) {
    const { response } = await run('198.51.100.20', { prompt: 'test', size: '1024x1024' }, env);
    check('rate-limit allowance ' + (i + 1), response.status === 200);
  }
  const blocked = await run('198.51.100.20', { prompt: 'test', size: '1024x1024' }, env);
  check('sixth request per minute is throttled', blocked.response.status === 429);
}

console.log('All ' + passed + ' image API assertions passed.');
