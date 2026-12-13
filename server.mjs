import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { callProvider } from './public/js/providers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, 'public');
let PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY = 80 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function lanAddresses() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const addr of list || []) {
      if (addr.family === 'IPv4' && !addr.internal) ips.push(addr.address);
    }
  }
  return ips;
}

function json(res, code, data) {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('请求体过大（超过 80MB）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleGenerate(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    return json(res, 400, { error: `请求无法解析：${err.message}` });
  }

  const { provider, baseUrl, apiKey, model, prompt, images = [], ratio = '3:4' } = body || {};
  try {
    const out = await callProvider({ provider, baseUrl, apiKey, model, prompt, images, ratio });
    return json(res, 200, { images: out, model: model || '', provider });
  } catch (err) {
    const status = err.message?.startsWith('不认识') ? 400 : 502;
    return json(res, status, { error: String(err?.message || err) });
  }
}

async function serveStatic(pathname, req, res) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';

  const filePath = path.normalize(path.join(PUBLIC, rel));
  if (!filePath.startsWith(PUBLIC)) {
    return json(res, 403, { error: 'forbidden' });
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    const data = await readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || HOST}`);
    if (url.pathname === '/api/health') return json(res, 200, { ok: true });
    if (url.pathname === '/api/network') {
      return json(res, 200, {
        port: PORT,
        urls: lanAddresses().map((ip) => `http://${ip}:${PORT}/#/`),
        loopback: `http://127.0.0.1:${PORT}/#/`
      });
    }
    if (url.pathname === '/api/generate') {
      if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' });
      return await handleGenerate(req, res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return json(res, 405, { error: 'method not allowed' });
    }
    return await serveStatic(url.pathname, req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) json(res, 500, { error: String(err?.message || err) });
    else res.end();
  }
});

function listen(attempt) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt < 12) {
      PORT += 1;
      listen(attempt + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(PORT, HOST, () => {
    console.log(`久子的穿搭风 running at http://${HOST}:${PORT}`);
    for (const ip of lanAddresses()) console.log(`  手机同一 Wi-Fi 打开：http://${ip}:${PORT}/#/`);
    console.log(`static dir: ${PUBLIC}`);
  });
}

listen(0);
