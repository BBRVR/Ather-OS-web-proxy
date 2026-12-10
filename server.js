'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { encodeProxyUrl, decodeProxyPath } = require('./rewriter');
const {
  handleProxyRequest,
  fetchCurlPreview,
  getOrCreateSessionId,
  clearCookies,
  getStats,
  getLogs,
  clearLogs,
} = require('./proxy');

const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function serveFile(res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Internal Server Error');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

function normalizeUrlInput(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'https://example.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'https://' + trimmed;
}

function createServer(options = {}) {
  const server = http.createServer(async (req, res) => {
    const reqUrl = req.url || '/';
    const urlObj = new URL(reqUrl, 'http://localhost');
    const pathname = urlObj.pathname;
    const addr = server.address();
    const serverPort = (addr && typeof addr === 'object' && addr.port) || options.port || 3000;

    // 1. OS Shell Entry & Healthcheck
    if (req.method === 'GET' && pathname === '/healthz') {
      sendJson(res, 200, { ok: true, service: 'aether-os-proxy' });
      return;
    }

    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
      return;
    }

    // 2. Client-side proxy runtime hook
    if (req.method === 'GET' && pathname === '/__aether__/client-hook.js') {
      serveFile(res, path.join(PUBLIC_DIR, '__aether__', 'client-hook.js'));
      return;
    }

    // 3. OS static assets
    if (req.method === 'GET' && pathname.startsWith('/os-assets/')) {
      const relPath = decodeURIComponent(pathname.slice('/os-assets/'.length));
      serveFile(res, path.join(PUBLIC_DIR, relPath));
      return;
    }

    // 4. Quick navigate redirect (/go?url=...)
    if (req.method === 'GET' && pathname === '/go') {
      const target = normalizeUrlInput(urlObj.searchParams.get('url'));
      const proxied = encodeProxyUrl(target, 'https://example.com');
      res.writeHead(302, { Location: proxied });
      res.end();
      return;
    }

    // 5. OS Telemetry & Control APIs
    if (req.method === 'GET' && pathname === '/os-api/system') {
      const mem = process.memoryUsage();
      sendJson(res, 200, {
        uptime: Math.floor(process.uptime()),
        memoryMB: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
        platform: `${os.type()} ${os.release()} (${os.arch()})`,
        nodeVersion: process.version,
        stats: getStats(),
        logs: getLogs(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/os-api/logs/clear') {
      clearLogs();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/os-api/cookies/clear') {
      const { sid } = getOrCreateSessionId(req);
      clearCookies(sid);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname === '/os-api/curl') {
      const target = urlObj.searchParams.get('url') || '';
      const result = await fetchCurlPreview(target, serverPort, req.headers.host);
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    // 6. Primary Proxy Route (/p/<proto>/<host>/...)
    if (pathname.startsWith('/p/')) {
      const decoded = decodeProxyPath(reqUrl);
      if (!decoded) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Malformed proxy URL path');
        return;
      }
      handleProxyRequest(req, res, decoded, serverPort);
      return;
    }

    // 7. Referer fallback for unrewritten SPA / root-relative requests
    if (req.headers.referer) {
      const refMatch = req.headers.referer.match(/\/p\/(https?)\/([^/?#]+)/);
      if (refMatch) {
        const protocol = refMatch[1];
        const host = refMatch[2];
        const origin = `${protocol}://${host}`;
        const decoded = {
          targetUrl: `${origin}${reqUrl}`,
          origin,
          protocol,
          host,
          path: reqUrl,
        };
        handleProxyRequest(req, res, decoded, serverPort);
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });

  return server;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  const server = createServer({ port: PORT });
  server.listen(PORT, HOST, () => {
    console.log(`AetherOS Web Proxy running at http://${HOST}:${PORT}`);
  });
}

module.exports = { createServer };
