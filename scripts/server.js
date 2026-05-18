#!/usr/bin/env node
// Tiny zero-dep HTTP server for the "what needs doing?" dashboard.
// Serves static files from web/, exposes /api/status and /api/digest.

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllStatus, deriveNeedsDoing } from '../lib/status.js';
import { buildDigest } from '../lib/digest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'web');
const PORT = Number(process.env.PORT) || 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname === '/api/status') return sendJson(res, await apiStatus());
    if (url.pathname === '/api/digest') return sendJson(res, await buildDigest());
    if (url.pathname === '/api/health') return sendJson(res, { ok: true });
    return serveStatic(url.pathname === '/' ? '/index.html' : url.pathname, res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(err.message || err) }));
  }
});

async function apiStatus() {
  const all = await loadAllStatus();
  const needs = deriveNeedsDoing(all);
  return { all, needs, generated_at: new Date().toISOString() };
}

async function serveStatic(pathname, res) {
  // No directory traversal beyond WEB.
  const safe = path.normalize(pathname).replace(/^(\.\.[\\/])+/, '');
  const file = path.join(WEB, safe);
  if (!file.startsWith(WEB)) {
    res.writeHead(403); return res.end('forbidden');
  }
  try {
    const data = await fs.readFile(file);
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  }
}

function sendJson(res, body) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body, null, 2));
}

server.listen(PORT, () => {
  console.log(`sme-operations dashboard → http://localhost:${PORT}`);
});
