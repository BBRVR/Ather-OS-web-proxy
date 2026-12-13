'use strict';

const http = require('http');
const https = require('https');
const zlib = require('zlib');
const crypto = require('crypto');
const { encodeProxyUrl, decodeProxyPath, rewriteHtml, rewriteCss } = require('./rewriter');

const MAX_REWRITE_BYTES = 15 * 1024 * 1024;
const MAX_LOGS = 200;
const REQUEST_TIMEOUT_MS = 20000;
const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Per-session cookie jars: sid -> Map<cookieKey, cookieRecord>
const cookieJars = new Map();

// Telemetry
const stats = {
  totalRequests: 0,
  activeRequests: 0,
  totalBytes: 0,
  errors: 0,
  adsBlocked: 0,
};
let shieldEnabled = true;

const AD_TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'adservice.google.com',
  'connect.facebook.net',
  'analytics.twitter.com',
  'ads-twitter.com',
  'amazon-adsystem.com',
  'adnxs.com',
  'criteo.com',
  'taboola.com',
  'outbrain.com',
  'scorecardresearch.com',
  'quantserve.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'casalemedia.com',
  'demdex.net',
  'omtrdc.net',
  'moatads.com',
  'adsrvr.org',
  'advertising.com',
  'zedo.com',
  'popads.net',
  'propellerads.com',
];

function isAdTrackerDomain(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  return AD_TRACKER_DOMAINS.some((domain) => host === domain || host.endsWith('.' + domain));
}

function isShieldEnabled() {
  return shieldEnabled;
}

function setShieldEnabled(enabled) {
  shieldEnabled = Boolean(enabled);
  return shieldEnabled;
}

const requestLogs = [];
let logCounter = 1;

function pushLog(entry) {
  requestLogs.unshift(entry);
  if (requestLogs.length > MAX_LOGS) {
    requestLogs.length = MAX_LOGS;
  }
}

function getStats() {
  return { ...stats, shieldEnabled };
}

function getLogs() {
  return requestLogs.slice();
}

function clearLogs() {
  requestLogs.length = 0;
}

function parseCookiesHeader(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function getOrCreateSessionId(req) {
  const cookies = parseCookiesHeader(req.headers.cookie);
  if (cookies.aether_sid && /^[a-f0-9]{16,64}$/i.test(cookies.aether_sid)) {
    return { sid: cookies.aether_sid, isNew: false };
  }
  return { sid: crypto.randomBytes(12).toString('hex'), isNew: true };
}

function getJar(sid) {
  let jar = cookieJars.get(sid);
  if (!jar) {
    jar = new Map();
    cookieJars.set(sid, jar);
  }
  return jar;
}

function clearCookies(sid) {
  if (sid && cookieJars.has(sid)) {
    cookieJars.delete(sid);
  }
}

function domainMatches(cookieDomain, requestHost, hostOnly) {
  const reqHost = requestHost.toLowerCase();
  const dom = cookieDomain.toLowerCase().replace(/^\./, '');
  if (hostOnly) {
    return reqHost === dom;
  }
  return reqHost === dom || reqHost.endsWith('.' + dom);
}

function pathMatches(cookiePath, requestPath) {
  if (!cookiePath || cookiePath === '/') return true;
  if (requestPath === cookiePath) return true;
  if (requestPath.startsWith(cookiePath)) {
    return cookiePath.endsWith('/') || requestPath[cookiePath.length] === '/';
  }
  return false;
}

function storeSetCookies(sid, setCookieHeaders, targetUrlObj) {
  if (!setCookieHeaders) return;
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  const jar = getJar(sid);
  const reqHost = targetUrlObj.hostname.toLowerCase();
  const reqPath = targetUrlObj.pathname || '/';
  const defaultPath = reqPath.slice(0, reqPath.lastIndexOf('/') + 1) || '/';

  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const segments = raw.split(';');
    const nameVal = segments[0];
    const eq = nameVal.indexOf('=');
    if (eq === -1) continue;

    const name = nameVal.slice(0, eq).trim();
    const value = nameVal.slice(eq + 1).trim();
    if (!name) continue;

    let domain = reqHost;
    let hostOnly = true;
    let cookiePath = defaultPath;
    let expiresAt = null;
    let secure = false;

    for (let i = 1; i < segments.length; i++) {
      const attr = segments[i].trim();
      if (!attr) continue;
      const attrEq = attr.indexOf('=');
      const attrName = (attrEq === -1 ? attr : attr.slice(0, attrEq)).trim().toLowerCase();
      const attrVal = attrEq === -1 ? '' : attr.slice(attrEq + 1).trim();

      if (attrName === 'domain' && attrVal) {
        const cleanDom = attrVal.replace(/^\./, '').toLowerCase();
        if (domainMatches(cleanDom, reqHost, false)) {
          domain = cleanDom;
          hostOnly = false;
        }
      } else if (attrName === 'path' && attrVal.startsWith('/')) {
        cookiePath = attrVal;
      } else if (attrName === 'max-age') {
        const secs = Number(attrVal);
        if (Number.isFinite(secs)) {
          expiresAt = Date.now() + secs * 1000;
        }
      } else if (attrName === 'expires' && attrVal && expiresAt === null) {
        const ts = Date.parse(attrVal);
        if (Number.isFinite(ts)) {
          expiresAt = ts;
        }
      } else if (attrName === 'secure') {
        secure = true;
      }
    }

    const key = `${domain}|${cookiePath}|${name}`;
    if (expiresAt !== null && expiresAt <= Date.now()) {
      jar.delete(key);
      continue;
    }

    jar.set(key, {
      name,
      value,
      domain,
      hostOnly,
      path: cookiePath,
      expiresAt,
      secure,
    });
  }
}

function getCookieHeaderForRequest(sid, targetUrlObj) {
  const jar = cookieJars.get(sid);
  if (!jar || jar.size === 0) return '';

  const now = Date.now();
  const reqHost = targetUrlObj.hostname.toLowerCase();
  const reqPath = targetUrlObj.pathname || '/';
  const isHttps = targetUrlObj.protocol === 'https:';
  const isTrustworthyLoopback = reqHost === 'localhost' || reqHost === '127.0.0.1' || reqHost === '::1';
  const pairs = [];

  for (const [key, rec] of jar.entries()) {
    if (rec.expiresAt !== null && rec.expiresAt <= now) {
      jar.delete(key);
      continue;
    }
    if (rec.secure && !isHttps && !isTrustworthyLoopback) continue;
    if (!domainMatches(rec.domain, reqHost, rec.hostOnly)) continue;
    if (!pathMatches(rec.path, reqPath)) continue;
    pairs.push(`${rec.name}=${rec.value}`);
  }

  return pairs.join('; ');
}

function isBlockedTarget(targetUrlObj, serverPort, requestHost) {
  const hostname = targetUrlObj.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const port = targetUrlObj.port
    ? Number(targetUrlObj.port)
    : targetUrlObj.protocol === 'https:'
      ? 443
      : 80;

  // Always block cloud metadata IP
  if (hostname === '169.254.169.254') {
    return 'Access to cloud metadata endpoint is blocked.';
  }

  // Always block self-referential loops to the proxy server's public/request host
  if (requestHost && targetUrlObj.host.toLowerCase() === String(requestHost).toLowerCase()) {
    return 'Self-referential proxy request to the AetherOS host is blocked.';
  }

  // Always block self-referential loops to the proxy server itself
  const isLoopbackName =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '0.0.0.0';
  if (isLoopbackName && serverPort && port === Number(serverPort)) {
    return 'Loopback request to the AetherOS proxy server itself is blocked.';
  }

  if (process.env.ALLOW_LOCAL_TEST === '1') {
    return null;
  }

  // Block private / loopback networks by default
  if (
    isLoopbackName ||
    hostname.endsWith('.local') ||
    /^127\./.test(hostname) ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^169\.254\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
    /^fc00:/i.test(hostname) ||
    /^fd[0-9a-f]{2}:/i.test(hostname) ||
    /^fe80:/i.test(hostname)
  ) {
    return 'Private or loopback network destinations are blocked by proxy policy.';
  }

  return null;
}

function buildUpstreamHeaders(req, targetUrlObj, sid) {
  const headers = {};
  const skipHeaders = new Set([
    'host',
    'connection',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade',
    'cookie',
    'content-length',
    'accept-encoding',
    'origin',
    'referer',
    'sec-fetch-dest',
    'sec-fetch-mode',
    'sec-fetch-site',
    'sec-fetch-user',
    'upgrade-insecure-requests',
  ]);

  for (const [k, v] of Object.entries(req.headers)) {
    const lk = k.toLowerCase();
    if (skipHeaders.has(lk) || v === undefined) continue;
    headers[lk] = v;
  }

  headers['host'] = targetUrlObj.host;
  headers['accept-encoding'] = 'gzip, deflate, br';
  if (!headers['user-agent']) {
    headers['user-agent'] = DEFAULT_UA;
  }

  if (req.headers['content-length'] !== undefined) {
    headers['content-length'] = req.headers['content-length'];
  }

  // Rewrite Referer back to real target URL if it came from a proxied page
  if (req.headers.referer) {
    try {
      const refUrl = new URL(req.headers.referer);
      const decodedRef = decodeProxyPath(refUrl.pathname + refUrl.search + refUrl.hash);
      if (decodedRef) {
        headers['referer'] = decodedRef.targetUrl;
      }
    } catch {
      // Omit invalid referer
    }
  }

  // Rewrite Origin if present and matching our proxy
  if (req.headers.origin) {
    if (headers['referer']) {
      try {
        headers['origin'] = new URL(headers['referer']).origin;
      } catch {
        headers['origin'] = targetUrlObj.origin;
      }
    } else {
      headers['origin'] = targetUrlObj.origin;
    }
  }

  const jarCookie = getCookieHeaderForRequest(sid, targetUrlObj);
  if (jarCookie) {
    headers['cookie'] = jarCookie;
  }

  return headers;
}

function decompressBody(buffer, encoding) {
  if (!encoding) return buffer;
  const enc = encoding.toLowerCase().trim();
  try {
    if (enc === 'gzip' || enc === 'x-gzip') {
      return zlib.gunzipSync(buffer);
    }
    if (enc === 'deflate') {
      try {
        return zlib.inflateSync(buffer);
      } catch {
        return zlib.inflateRawSync(buffer);
      }
    }
    if (enc === 'br') {
      return zlib.brotliDecompressSync(buffer);
    }
  } catch {
    return buffer;
  }
  return buffer;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderErrorPage(status, title, message, targetUrl) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>AetherOS Proxy Error (${status})</title>
  <script src="/__aether__/client-hook.js" data-aether-url="${escapeHtml(targetUrl)}" data-aether-origin=""></script>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at top left, #1b2440, #0c101d 70%);
      color: #e6ecff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 24px;
    }
    .card {
      max-width: 560px;
      width: 100%;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 18px;
      padding: 28px;
      backdrop-filter: blur(18px);
      box-shadow: 0 24px 60px rgba(0,0,0,0.45);
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 95, 109, 0.18);
      color: #ff8b96;
      border: 1px solid rgba(255, 95, 109, 0.35);
      margin-bottom: 14px;
    }
    h1 { margin: 0 0 10px; font-size: 22px; }
    p { margin: 0 0 14px; color: #b7c4e6; line-height: 1.55; }
    code {
      display: block;
      background: rgba(0,0,0,0.35);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 10px;
      padding: 10px 12px;
      color: #8fd3ff;
      font-size: 12px;
      word-break: break-all;
      margin-bottom: 18px;
    }
    button {
      border: none;
      border-radius: 10px;
      padding: 10px 18px;
      font-weight: 600;
      cursor: pointer;
      color: #fff;
      background: linear-gradient(135deg, #4f7cff, #7c5cff);
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">HTTP ${status} &bull; AetherProxy</div>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <code>${escapeHtml(targetUrl)}</code>
    <button onclick="location.reload()">Retry Connection</button>
  </div>
</body>
</html>`;
}

const STRIPPED_RESPONSE_HEADERS = new Set([
  'x-frame-options',
  'content-security-policy',
  'content-security-policy-report-only',
  'cross-origin-embedder-policy',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy',
  'strict-transport-security',
  'set-cookie',
  'transfer-encoding',
  'connection',
  'keep-alive',
  'public-key-pins',
]);

function handleProxyRequest(req, res, decoded, serverPort) {
  const startedAt = Date.now();
  let targetUrlObj;
  try {
    targetUrlObj = new URL(decoded.targetUrl);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Invalid target URL');
    return;
  }

  const blockReason = isBlockedTarget(targetUrlObj, serverPort, req.headers.host);
  if (blockReason) {
    stats.totalRequests += 1;
    stats.errors += 1;
    pushLog({
      id: logCounter++,
      timestamp: new Date().toISOString(),
      method: req.method,
      url: decoded.targetUrl,
      host: targetUrlObj.host,
      status: 403,
      contentType: 'text/html',
      bytes: 0,
      durationMs: Date.now() - startedAt,
      error: blockReason,
    });
    const html = renderErrorPage(403, 'Blocked Destination', blockReason, decoded.targetUrl);
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (shieldEnabled && isAdTrackerDomain(targetUrlObj.hostname)) {
    stats.totalRequests += 1;
    stats.adsBlocked += 1;
    pushLog({
      id: logCounter++,
      timestamp: new Date().toISOString(),
      method: req.method,
      url: decoded.targetUrl,
      host: targetUrlObj.host,
      status: 204,
      contentType: 'text/plain',
      bytes: 0,
      durationMs: Date.now() - startedAt,
      error: 'Blocked by Proxy Shield',
    });
    res.writeHead(204, {
      'X-Aether-Shield': 'blocked',
      'Cache-Control': 'no-store',
    });
    res.end();
    return;
  }

  const { sid, isNew } = getOrCreateSessionId(req);
  const upstreamHeaders = buildUpstreamHeaders(req, targetUrlObj, sid);
  const client = targetUrlObj.protocol === 'https:' ? https : http;

  stats.totalRequests += 1;
  stats.activeRequests += 1;
  let finished = false;
  const finishActive = () => {
    if (!finished) {
      finished = true;
      stats.activeRequests = Math.max(0, stats.activeRequests - 1);
    }
  };

  const requestOpts = {
    protocol: targetUrlObj.protocol,
    hostname: targetUrlObj.hostname,
    port: targetUrlObj.port || (targetUrlObj.protocol === 'https:' ? 443 : 80),
    path: targetUrlObj.pathname + targetUrlObj.search,
    method: req.method,
    headers: upstreamHeaders,
    timeout: REQUEST_TIMEOUT_MS,
    rejectUnauthorized: true,
  };

  const upstreamReq = client.request(requestOpts, (upstreamRes) => {
    const status = upstreamRes.statusCode || 200;
    const rawContentType = String(upstreamRes.headers['content-type'] || '');
    const mimeType = rawContentType.split(';')[0].trim().toLowerCase();

    // Save upstream cookies into session jar
    if (upstreamRes.headers['set-cookie']) {
      storeSetCookies(sid, upstreamRes.headers['set-cookie'], targetUrlObj);
    }

    const outHeaders = {};
    for (const [k, v] of Object.entries(upstreamRes.headers)) {
      const lk = k.toLowerCase();
      if (STRIPPED_RESPONSE_HEADERS.has(lk) || v === undefined) continue;
      outHeaders[lk] = v;
    }

    if (isNew) {
      const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
      const secureFlag = forwardedProto === 'https' ? '; Secure' : '';
      outHeaders['set-cookie'] = `aether_sid=${sid}; Path=/; HttpOnly; SameSite=Lax${secureFlag}`;
    }

    // Handle redirects directly so iframe URL/history tracks properly
    if (status >= 300 && status < 400 && upstreamRes.headers.location) {
      outHeaders['location'] = encodeProxyUrl(upstreamRes.headers.location, decoded.targetUrl);
      upstreamRes.resume();
      finishActive();
      pushLog({
        id: logCounter++,
        timestamp: new Date().toISOString(),
        method: req.method,
        url: decoded.targetUrl,
        host: targetUrlObj.host,
        status,
        contentType: mimeType || 'redirect',
        bytes: 0,
        durationMs: Date.now() - startedAt,
        error: null,
      });
      res.writeHead(status, outHeaders);
      res.end();
      return;
    }

    const isHtml = mimeType === 'text/html' || mimeType === 'application/xhtml+xml';
    const isCss = mimeType === 'text/css';
    const shouldRewrite = (isHtml || isCss) && req.method !== 'HEAD';

    if (shouldRewrite) {
      const chunks = [];
      let totalLen = 0;
      let overflow = false;

      upstreamRes.on('data', (chunk) => {
        totalLen += chunk.length;
        if (totalLen > MAX_REWRITE_BYTES) {
          overflow = true;
          upstreamRes.destroy();
          finishActive();
          stats.errors += 1;
          const html = renderErrorPage(
            502,
            'Response Too Large',
            'The upstream HTML/CSS document exceeded the 15 MB rewrite limit.',
            decoded.targetUrl
          );
          if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
          }
          return;
        }
        chunks.push(chunk);
      });

      upstreamRes.on('end', () => {
        if (overflow) return;
        finishActive();

        const rawBuf = Buffer.concat(chunks);
        const decompressed = decompressBody(rawBuf, upstreamRes.headers['content-encoding']);
        const text = decompressed.toString('utf8');
        const rewritten = isHtml
          ? rewriteHtml(text, decoded.targetUrl)
          : rewriteCss(text, decoded.targetUrl);
        const finalBuf = Buffer.from(rewritten, 'utf8');

        delete outHeaders['content-encoding'];
        outHeaders['content-length'] = String(finalBuf.length);
        if (!outHeaders['content-type']) {
          outHeaders['content-type'] = isHtml ? 'text/html; charset=utf-8' : 'text/css; charset=utf-8';
        }

        stats.totalBytes += finalBuf.length;
        pushLog({
          id: logCounter++,
          timestamp: new Date().toISOString(),
          method: req.method,
          url: decoded.targetUrl,
          host: targetUrlObj.host,
          status,
          contentType: mimeType,
          bytes: finalBuf.length,
          durationMs: Date.now() - startedAt,
          error: null,
        });

        res.writeHead(status, outHeaders);
        res.end(finalBuf);
      });

      upstreamRes.on('error', (err) => {
        finishActive();
        stats.errors += 1;
        pushLog({
          id: logCounter++,
          timestamp: new Date().toISOString(),
          method: req.method,
          url: decoded.targetUrl,
          host: targetUrlObj.host,
          status: 502,
          contentType: mimeType || 'error',
          bytes: 0,
          durationMs: Date.now() - startedAt,
          error: err.message,
        });
        if (!res.headersSent) {
          const html = renderErrorPage(502, 'Upstream Stream Error', err.message, decoded.targetUrl);
          res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(html);
        } else {
          res.end();
        }
      });
      return;
    }

    // Stream binary / JS / JSON / media / fonts directly
    let streamedBytes = 0;
    upstreamRes.on('data', (chunk) => {
      streamedBytes += chunk.length;
    });
    upstreamRes.on('end', () => {
      finishActive();
      stats.totalBytes += streamedBytes;
      pushLog({
        id: logCounter++,
        timestamp: new Date().toISOString(),
        method: req.method,
        url: decoded.targetUrl,
        host: targetUrlObj.host,
        status,
        contentType: mimeType || 'application/octet-stream',
        bytes: streamedBytes,
        durationMs: Date.now() - startedAt,
        error: null,
      });
    });
    upstreamRes.on('error', (err) => {
      finishActive();
      stats.errors += 1;
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Upstream error: ' + err.message);
    });

    res.writeHead(status, outHeaders);
    upstreamRes.pipe(res);
  });

  upstreamReq.on('timeout', () => {
    upstreamReq.destroy(new Error(`Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`));
  });

  upstreamReq.on('error', (err) => {
    finishActive();
    stats.errors += 1;
    const isTimeout = /timed out/i.test(err.message);
    const code = isTimeout ? 504 : 502;
    pushLog({
      id: logCounter++,
      timestamp: new Date().toISOString(),
      method: req.method,
      url: decoded.targetUrl,
      host: targetUrlObj.host,
      status: code,
      contentType: 'text/html',
      bytes: 0,
      durationMs: Date.now() - startedAt,
      error: err.message,
    });
    if (!res.headersSent) {
      const html = renderErrorPage(
        code,
        isTimeout ? 'Gateway Timeout' : 'Bad Gateway',
        err.message,
        decoded.targetUrl
      );
      res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    }
  });

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    req.pipe(upstreamReq);
  } else {
    upstreamReq.end();
  }
}

function fetchBufferedUrl(rawUrl, serverPort, requestHost, options = {}) {
  const maxBytes = options.maxBytes || 256 * 1024;
  const accept = options.accept || '*/*';
  const maxRedirects = typeof options.maxRedirects === 'number' ? options.maxRedirects : 3;

  return new Promise((resolve) => {
    const startedAt = Date.now();
    let normalized = String(rawUrl || '').trim();
    if (!normalized) {
      resolve({ ok: false, error: 'URL is required', durationMs: 0 });
      return;
    }
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = 'https://' + normalized;
    }

    const requestHop = (currentUrl, hopsLeft) => {
      let targetUrlObj;
      try {
        targetUrlObj = new URL(currentUrl);
      } catch {
        resolve({ ok: false, error: 'Invalid URL', durationMs: Date.now() - startedAt });
        return;
      }

      const blocked = isBlockedTarget(targetUrlObj, serverPort, requestHost);
      if (blocked) {
        resolve({ ok: false, error: blocked, durationMs: Date.now() - startedAt });
        return;
      }

      const client = targetUrlObj.protocol === 'https:' ? https : http;
      const req = client.request(
        {
          protocol: targetUrlObj.protocol,
          hostname: targetUrlObj.hostname,
          port: targetUrlObj.port || (targetUrlObj.protocol === 'https:' ? 443 : 80),
          path: targetUrlObj.pathname + targetUrlObj.search,
          method: 'GET',
          headers: {
            host: targetUrlObj.host,
            'user-agent': DEFAULT_UA,
            'accept-encoding': 'gzip, deflate, br',
            accept,
          },
          timeout: 12000,
        },
        (upstreamRes) => {
          const status = upstreamRes.statusCode || 0;
          const location = upstreamRes.headers.location;
          if ([301, 302, 303, 307, 308].includes(status) && location && hopsLeft > 0) {
            upstreamRes.resume();
            try {
              const nextUrl = new URL(location, currentUrl).toString();
              requestHop(nextUrl, hopsLeft - 1);
            } catch {
              resolve({ ok: false, error: 'Invalid redirect URL', durationMs: Date.now() - startedAt });
            }
            return;
          }

          const chunks = [];
          let len = 0;
          let captured = 0;
          upstreamRes.on('data', (c) => {
            if (captured < maxBytes) {
              const slice = captured + c.length > maxBytes ? c.subarray(0, maxBytes - captured) : c;
              chunks.push(slice);
              captured += slice.length;
            }
            len += c.length;
          });
          upstreamRes.on('end', () => {
            const buf = decompressBody(Buffer.concat(chunks), upstreamRes.headers['content-encoding']);
            resolve({
              ok: true,
              url: currentUrl,
              status,
              statusText: upstreamRes.statusMessage || '',
              headers: upstreamRes.headers,
              bytes: len,
              text: buf.toString('utf8'),
              durationMs: Date.now() - startedAt,
            });
          });
        }
      );
      req.on('timeout', () => req.destroy(new Error('Request timed out')));
      req.on('error', (err) => {
        resolve({ ok: false, error: err.message, durationMs: Date.now() - startedAt });
      });
      req.end();
    };

    requestHop(normalized, maxRedirects);
  });
}

async function fetchCurlPreview(rawUrl, serverPort, requestHost) {
  const res = await fetchBufferedUrl(rawUrl, serverPort, requestHost, {
    maxBytes: 256 * 1024,
    accept: '*/*',
    maxRedirects: 2,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    url: res.url,
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
    bytes: res.bytes,
    bodyPreview: res.text.slice(0, 4000),
    durationMs: res.durationMs,
  };
}

async function fetchFullPage(rawUrl, serverPort, requestHost) {
  const res = await fetchBufferedUrl(rawUrl, serverPort, requestHost, {
    maxBytes: 2 * 1024 * 1024,
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    maxRedirects: 3,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    url: res.url,
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
    bytes: res.bytes,
    html: res.text,
    durationMs: res.durationMs,
  };
}

module.exports = {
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
};
