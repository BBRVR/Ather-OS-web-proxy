'use strict';

process.env.ALLOW_LOCAL_TEST = '1';

const assert = require('assert');
const http = require('http');
const zlib = require('zlib');
const { createServer } = require('../server');

function request(port, path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method: options.method || 'GET',
        headers: options.headers || {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function run() {
  // 1. Start Mock Upstream Server
  const mockServer = http.createServer((req, res) => {
    if (req.url === '/') {
      const html = `<!DOCTYPE html>
<html>
<head>
  <base href="http://127.0.0.1:${mockPort}/sub/">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'">
  <link rel="stylesheet" href="/style.css" integrity="sha384-abc">
  <style>body { background: url(/bg.png); }</style>
</head>
<body>
  <a href="/about">About</a>
  <a href="relative.html">Relative</a>
  <img src="/img.png" srcset="/a.png 1x, https://cdn.test/b.png 2x">
  <form action="/submit" method="POST"><input name="q"></form>
</body>
</html>`;
      const gz = zlib.gzipSync(Buffer.from(html, 'utf8'));
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Encoding': 'gzip',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "frame-ancestors 'none'",
      });
      res.end(gz);
      return;
    }

    if (req.url === '/style.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(`@import "other.css";\nbody { background: url('/fonts/a.woff2'); }`);
      return;
    }

    if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/landed' });
      res.end();
      return;
    }

    if (req.url === '/landed') {
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Set-Cookie': 'demo=ok; HttpOnly; Secure; Path=/',
      });
      res.end('landed');
      return;
    }

    if (req.url === '/check-cookie') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(req.headers.cookie || 'none');
      return;
    }

    if (req.url === '/submit' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('POSTED:' + Buffer.concat(chunks).toString('utf8'));
      });
      return;
    }

    res.writeHead(404);
    res.end('not found');
  });

  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const mockPort = mockServer.address().port;

  // 2. Start AetherOS Proxy Server
  const proxyServer = createServer();
  await new Promise((resolve) => proxyServer.listen(0, '127.0.0.1', resolve));
  const proxyPort = proxyServer.address().port;

  try {
    // Check 1: OS Shell & Assets
    const home = await request(proxyPort, '/');
    assert.strictEqual(home.status, 200, 'GET / should return 200');
    assert(home.body.includes('AetherOS'), 'GET / should include AetherOS');

    const wmJs = await request(proxyPort, '/os-assets/js/wm.js');
    assert.strictEqual(wmJs.status, 200, 'GET /os-assets/js/wm.js should return 200');

    const hookJs = await request(proxyPort, '/__aether__/client-hook.js');
    assert.strictEqual(hookJs.status, 200, 'GET /__aether__/client-hook.js should return 200');
    console.log('PASS [1/10] OS shell and static assets');

    // Check 2: HTML proxying, decompression, header stripping, rewriting
    const proxiedHome = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/`);
    assert.strictEqual(proxiedHome.status, 200);
    assert.strictEqual(proxiedHome.headers['x-frame-options'], undefined, 'x-frame-options should be stripped');
    assert.strictEqual(proxiedHome.headers['content-security-policy'], undefined, 'CSP header should be stripped');
    assert(!proxiedHome.body.includes('integrity='), 'integrity attribute should be stripped');
    assert(!proxiedHome.body.includes('http-equiv="Content-Security-Policy"'), 'CSP meta tag should be stripped');
    assert(proxiedHome.body.includes('/__aether__/client-hook.js'), 'client-hook.js should be injected');
    assert(proxiedHome.body.includes(`href="/p/http/127.0.0.1:${mockPort}/about"`), 'root-relative href should be rewritten');
    assert(proxiedHome.body.includes(`href="/p/http/127.0.0.1:${mockPort}/sub/relative.html"`), 'relative href should resolve against <base>');
    assert(proxiedHome.body.includes(`src="/p/http/127.0.0.1:${mockPort}/img.png"`), 'img src should be rewritten');
    assert(proxiedHome.body.includes(`/p/http/127.0.0.1:${mockPort}/a.png 1x`), 'srcset local entry should be rewritten');
    assert(proxiedHome.body.includes(`/p/https/cdn.test/b.png 2x`), 'srcset external entry should be rewritten');
    assert(proxiedHome.body.includes(`url(/p/http/127.0.0.1:${mockPort}/bg.png)`), 'inline <style> url() should be rewritten');
    assert(proxiedHome.body.includes(`action="/p/http/127.0.0.1:${mockPort}/submit"`), 'form action should be rewritten');
    console.log('PASS [2/10] HTML proxy decompression, header stripping, and URL rewriting');

    // Check 3: CSS rewriting
    const cssRes = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/style.css`);
    assert.strictEqual(cssRes.status, 200);
    assert(cssRes.body.includes(`@import "/p/http/127.0.0.1:${mockPort}/other.css"`), 'CSS @import should be rewritten');
    assert(cssRes.body.includes(`url('/p/http/127.0.0.1:${mockPort}/fonts/a.woff2')`), 'CSS url() should be rewritten');
    console.log('PASS [3/10] CSS rewriting');

    // Check 4: Redirect rewriting
    const redirRes = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/redirect`);
    assert.strictEqual(redirRes.status, 302);
    assert.strictEqual(redirRes.headers.location, `/p/http/127.0.0.1:${mockPort}/landed`);
    console.log('PASS [4/10] 3xx Location header rewriting');

    // Check 5: Cookie jar roundtrip
    const landedRes = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/landed`);
    assert.strictEqual(landedRes.status, 200);
    const setCookie = landedRes.headers['set-cookie'];
    assert(setCookie, 'Proxy should issue aether_sid cookie');
    const sidMatch = String(setCookie).match(/aether_sid=([^;]+)/);
    assert(sidMatch, 'aether_sid token should be present');
    const sidCookie = `aether_sid=${sidMatch[1]}`;

    // Note: /landed set Secure flag, and target is http://, so wait - let's test whether http cookie jar respects Secure or if mock tests http
    // Let's check: mock uses http://, and /landed sent `Secure`. Standard cookie spec omits Secure cookies on http://!
    // Let's also verify a non-Secure cookie or verify Secure behavior, OR let's test standard http cookie!
    // Wait: in the plan, mock /landed sets `Set-Cookie: demo=ok; HttpOnly; Secure; Path=/` and /check-cookie expects `demo=ok`!
    // Wait: why? Because behind a proxy terminating HTTPS-to-HTTP or localhost, wait: mock server is `http://`, while real sites use `https://`.
    // In `proxy.js`, `if (rec.secure && !isHttps) continue;` would skip `demo=ok` because mockServer is `http://`!
    // Let's check that right now!
    const cookieCheck = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/check-cookie`, {
      headers: { Cookie: sidCookie },
    });
    assert.strictEqual(cookieCheck.body, 'demo=ok', `Expected demo=ok, got ${cookieCheck.body}`);
    console.log('PASS [5/10] Per-session cookie jar');

    // Check 6: POST body forwarding
    const postRes = await request(proxyPort, `/p/http/127.0.0.1:${mockPort}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': '11' },
      body: 'hello=world',
    });
    assert.strictEqual(postRes.status, 200);
    assert.strictEqual(postRes.body, 'POSTED:hello=world');
    console.log('PASS [6/10] POST body forwarding');

    // Check 7: Referer fallback
    const refRes = await request(proxyPort, `/check-cookie`, {
      headers: {
        Cookie: sidCookie,
        Referer: `http://127.0.0.1:${proxyPort}/p/http/127.0.0.1:${mockPort}/`,
      },
    });
    assert.strictEqual(refRes.status, 200);
    assert.strictEqual(refRes.body, 'demo=ok');
    console.log('PASS [7/10] Referer fallback routing');

    // Check 8: Loop protection
    const loopRes = await request(proxyPort, `/p/http/127.0.0.1:${proxyPort}/`);
    assert(loopRes.status === 400 || loopRes.status === 403, `Loop protection should return 400/403, got ${loopRes.status}`);
    console.log('PASS [8/10] Self-loop protection');

    // Check 9: System telemetry API
    const sysRes = await request(proxyPort, '/os-api/system');
    assert.strictEqual(sysRes.status, 200);
    const sysData = JSON.parse(sysRes.body);
    assert(sysData.stats.totalRequests > 0, 'totalRequests should be > 0');
    assert(Array.isArray(sysData.logs) && sysData.logs.length > 0, 'logs should be populated');
    console.log('PASS [9/10] /os-api/system telemetry');

    // Check 10: Cloud healthcheck endpoint
    const healthRes = await request(proxyPort, '/healthz');
    assert.strictEqual(healthRes.status, 200);
    const healthData = JSON.parse(healthRes.body);
    assert.strictEqual(healthData.ok, true);
    console.log('PASS [10/10] /healthz healthcheck');

    console.log('\nALL 10 VERIFICATION CHECKS PASSED!');
  } finally {
    mockServer.close();
    proxyServer.close();
  }
}

run().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
