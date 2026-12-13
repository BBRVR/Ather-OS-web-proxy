'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { encodeProxyUrl, decodeProxyPath } = require('./rewriter');
const {
  handleProxyRequest,
  fetchCurlPreview,
  fetchFullPage,
  getOrCreateSessionId,
  clearCookies,
  getStats,
  getLogs,
  clearLogs,
  isShieldEnabled,
  setShieldEnabled,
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

function readJsonBody(req, limitBytes = 16 * 1024) {
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      if (total < limitBytes) {
        chunks.push(chunk);
        total += chunk.length;
      }
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function stripTagsToText(html) {
  return decodeHtmlEntities(
    String(html || '')
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractReaderContent(rawHtml, pageUrl) {
  const html = String(rawHtml || '');
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : pageUrl;

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(nav|header|footer|aside|form|iframe)[^>]*>[\s\S]*?<\/\1>/gi, '');

  const articleMatch = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const primary = (articleMatch && articleMatch[1]) || (mainMatch && mainMatch[1]) || (bodyMatch && bodyMatch[1]) || cleaned;

  const blockMatches = primary.match(/<(h[1-4]|p|li|blockquote|pre)[^>]*>[\s\S]*?<\/\1>/gi) || [];
  let sanitizedBlocks = blockMatches
    .map((block) => {
      const tagMatch = block.match(/^<([a-z0-9]+)/i);
      const tag = tagMatch ? tagMatch[1].toLowerCase() : 'p';
      const innerText = stripTagsToText(block);
      if (!innerText || innerText.length < 2) return '';
      return `<${tag}>${escapeHtmlAttr(innerText)}</${tag}>`;
    })
    .filter(Boolean);

  if (sanitizedBlocks.length === 0) {
    const fallbackText = stripTagsToText(primary);
    sanitizedBlocks = fallbackText
      .split(/\n{2,}/)
      .filter((p) => p.trim().length > 0)
      .slice(0, 120)
      .map((p) => `<p>${escapeHtmlAttr(p.trim())}</p>`);
  }

  const readerHtml = sanitizedBlocks.join('\n');
  const textContent = stripTagsToText(readerHtml);
  return { title, html: readerHtml, textContent };
}

function buildOfflineSnapshot(rawHtml, pageUrl, title) {
  let clean = String(rawHtml || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  const baseTag = `<base href="${escapeHtmlAttr(pageUrl)}">`;
  const banner =
    `<div style="position:sticky;top:0;z-index:99999;background:#111722;color:#eef2f7;padding:8px 14px;font:12px/1.4 system-ui,sans-serif;border-bottom:1px solid rgba(255,255,255,0.14);display:flex;justify-content:space-between;gap:12px;">` +
    `<span><strong>AetherOS Offline Snapshot</strong> — ${escapeHtmlAttr(title || pageUrl)}</span>` +
    `<span style="opacity:.75">${escapeHtmlAttr(pageUrl)}</span></div>`;

  if (/<head[^>]*>/i.test(clean)) {
    clean = clean.replace(/<head[^>]*>/i, (m) => `${m}\n${baseTag}`);
  } else {
    clean = `${baseTag}\n${clean}`;
  }
  if (/<body[^>]*>/i.test(clean)) {
    clean = clean.replace(/<body[^>]*>/i, (m) => `${m}\n${banner}`);
  } else {
    clean = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlAttr(title)}</title>${baseTag}</head><body>${banner}${clean}</body></html>`;
  }
  return clean;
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

    if (req.method === 'GET' && pathname === '/manifest.json') {
      serveFile(res, path.join(PUBLIC_DIR, 'manifest.json'));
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
        shieldEnabled: isShieldEnabled(),
        stats: getStats(),
        logs: getLogs(),
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/os-api/shield') {
      const currentStats = getStats();
      sendJson(res, 200, {
        ok: true,
        enabled: isShieldEnabled(),
        adsBlocked: currentStats.adsBlocked || 0,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/os-api/shield') {
      const body = await readJsonBody(req);
      const next = typeof body.enabled === 'boolean' ? body.enabled : !isShieldEnabled();
      const enabled = setShieldEnabled(next);
      const currentStats = getStats();
      sendJson(res, 200, {
        ok: true,
        enabled,
        adsBlocked: currentStats.adsBlocked || 0,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/os-api/reader') {
      const target = urlObj.searchParams.get('url') || '';
      const result = await fetchFullPage(target, serverPort, req.headers.host);
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      const extracted = extractReaderContent(result.html, result.url);
      sendJson(res, 200, {
        ok: true,
        url: result.url,
        status: result.status,
        title: extracted.title,
        html: extracted.html,
        textContent: extracted.textContent,
        bytes: result.bytes,
        durationMs: result.durationMs,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/os-api/snapshot') {
      const target = urlObj.searchParams.get('url') || '';
      const result = await fetchFullPage(target, serverPort, req.headers.host);
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      const extracted = extractReaderContent(result.html, result.url);
      const hostSlug = (() => {
        try {
          return new URL(result.url).hostname.replace(/[^a-z0-9.-]/gi, '-');
        } catch {
          return 'page';
        }
      })();
      const snapshotHtml = buildOfflineSnapshot(result.html, result.url, extracted.title);
      sendJson(res, 200, {
        ok: true,
        url: result.url,
        title: extracted.title,
        filename: `${hostSlug}-${Date.now().toString(36)}.html`,
        html: snapshotHtml,
        bytes: Buffer.byteLength(snapshotHtml),
        durationMs: result.durationMs,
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
