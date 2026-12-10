'use strict';

const SKIP_PREFIXES = [
  'data:',
  'blob:',
  'javascript:',
  'mailto:',
  'tel:',
  'about:',
  'sms:',
  'geo:',
  'cid:',
  '#',
  '/p/',
  '/__aether__/',
];

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function encodeProxyUrl(rawUrl, baseUrl) {
  if (typeof rawUrl !== 'string') return rawUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;

  const lower = trimmed.toLowerCase();
  for (const prefix of SKIP_PREFIXES) {
    if (lower.startsWith(prefix)) {
      return rawUrl;
    }
  }

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return rawUrl;
    }
    const proto = resolved.protocol.slice(0, -1);
    return `/p/${proto}/${resolved.host}${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return rawUrl;
  }
}

function decodeProxyPath(reqUrl) {
  if (typeof reqUrl !== 'string') return null;
  const match = reqUrl.match(/^\/p\/(https?)\/([^/?#]+)(.*)$/);
  if (!match) return null;

  const protocol = match[1];
  const host = match[2];
  let rest = match[3] || '/';
  if (!rest || rest.startsWith('?') || rest.startsWith('#')) {
    rest = '/' + rest;
  }

  const origin = `${protocol}://${host}`;
  return {
    targetUrl: `${origin}${rest}`,
    origin,
    protocol,
    host,
    path: rest,
  };
}

function rewriteCss(css, baseUrl) {
  if (typeof css !== 'string' || !css) return css;

  // Rewrite url(...)
  let out = css.replace(/url\(\s*(['"]?)([^)'"\s]+|[^)'"]+)\1\s*\)/gi, (full, quote, inner) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    const rewritten = encodeProxyUrl(trimmed, baseUrl);
    const q = quote || '';
    return `url(${q}${rewritten}${q})`;
  });

  // Rewrite @import "..." or @import '...'
  out = out.replace(/@import\s+(['"])([^'"]+)\1/gi, (full, quote, inner) => {
    const rewritten = encodeProxyUrl(inner.trim(), baseUrl);
    return `@import ${quote}${rewritten}${quote}`;
  });

  return out;
}

function rewriteSrcset(srcset, baseUrl) {
  if (typeof srcset !== 'string' || !srcset.trim()) return srcset;

  // Split candidates on commas followed by whitespace and a non-comma URL token
  const parts = srcset.split(/,\s+(?=[^\s,])/);
  return parts
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return part;
      const spaceIdx = trimmed.search(/\s/);
      if (spaceIdx === -1) {
        return encodeProxyUrl(trimmed, baseUrl);
      }
      const urlPart = trimmed.slice(0, spaceIdx);
      const descriptor = trimmed.slice(spaceIdx);
      return encodeProxyUrl(urlPart, baseUrl) + descriptor;
    })
    .join(', ');
}

function rewriteHtml(html, targetUrl) {
  if (typeof html !== 'string' || !html) return html;

  let effectiveBase = targetUrl;

  // Detect and strip <base href="...">
  let out = html.replace(/<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi, (full, dq, sq, uq) => {
    const href = (dq ?? sq ?? uq ?? '').trim();
    if (href) {
      try {
        effectiveBase = new URL(href, targetUrl).href;
      } catch {
        // Ignore invalid base
      }
    }
    return '';
  });

  // Strip CSP and X-Frame-Options meta tags
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*(?:content-security-policy|x-frame-options)\s*["']?[^>]*>/gi, '');

  // Strip integrity and nonce attributes from <script> and <link>
  out = out.replace(/<(script|link)\b([^>]*)>/gi, (full, tag, attrs) => {
    const cleaned = attrs
      .replace(/\s+\b(?:integrity|nonce)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    return `<${tag}${cleaned}>`;
  });

  // Rewrite URL attributes: href, src, action, poster, data, formaction, cite
  out = out.replace(
    /(\b(?:href|src|action|poster|data|formaction|cite)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
    (full, prefix, dq, sq, uq) => {
      if (dq !== undefined) {
        return `${prefix}"${encodeProxyUrl(dq, effectiveBase)}"`;
      }
      if (sq !== undefined) {
        return `${prefix}'${encodeProxyUrl(sq, effectiveBase)}'`;
      }
      return `${prefix}"${encodeProxyUrl(uq, effectiveBase)}"`;
    }
  );

  // Rewrite srcset attributes
  out = out.replace(
    /(\bsrcset\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi,
    (full, prefix, dq, sq) => {
      if (dq !== undefined) {
        return `${prefix}"${rewriteSrcset(dq, effectiveBase)}"`;
      }
      return `${prefix}'${rewriteSrcset(sq, effectiveBase)}'`;
    }
  );

  // Rewrite inline style="..." attributes
  out = out.replace(
    /(\bstyle\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi,
    (full, prefix, dq, sq) => {
      if (dq !== undefined) {
        return `${prefix}"${rewriteCss(dq, effectiveBase)}"`;
      }
      return `${prefix}'${rewriteCss(sq, effectiveBase)}'`;
    }
  );

  // Rewrite <style>...</style> blocks
  out = out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (full, open, body, close) => {
    return `${open}${rewriteCss(body, effectiveBase)}${close}`;
  });

  // Inject client-side runtime hook
  let origin = '';
  try {
    origin = new URL(targetUrl).origin;
  } catch {
    origin = '';
  }

  const hookTag = `<script src="/__aether__/client-hook.js" data-aether-url="${escapeAttr(targetUrl)}" data-aether-origin="${escapeAttr(origin)}"></script>`;

  if (/<head\b[^>]*>/i.test(out)) {
    out = out.replace(/<head\b[^>]*>/i, (headTag) => `${headTag}\n${hookTag}`);
  } else if (/<html\b[^>]*>/i.test(out)) {
    out = out.replace(/<html\b[^>]*>/i, (htmlTag) => `${htmlTag}\n<head>${hookTag}</head>`);
  } else {
    out = `${hookTag}\n${out}`;
  }

  return out;
}

module.exports = {
  encodeProxyUrl,
  decodeProxyPath,
  rewriteCss,
  rewriteSrcset,
  rewriteHtml,
};
