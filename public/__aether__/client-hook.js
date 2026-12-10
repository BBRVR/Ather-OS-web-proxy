(function () {
  'use strict';

  if (window.__aetherHookInstalled) return;
  window.__aetherHookInstalled = true;

  var SKIP_PREFIXES = [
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

  function parseProxyLocation(locPathname, locSearch, locHash) {
    var m = (locPathname || '').match(/^\/p\/(https?)\/([^/?#]+)(.*)$/);
    if (!m) return null;
    var rest = m[3] || '/';
    if (!rest.startsWith('/')) rest = '/' + rest;
    var origin = m[1] + '://' + m[2];
    return {
      origin: origin,
      url: origin + rest + (locSearch || '') + (locHash || ''),
    };
  }

  var currentScript = document.currentScript;
  var initialParsed = parseProxyLocation(
    window.location.pathname,
    window.location.search,
    window.location.hash
  );
  var baseRealUrl =
    (currentScript && currentScript.getAttribute('data-aether-url')) ||
    (initialParsed && initialParsed.url) ||
    window.location.href;

  function getCurrentRealUrl() {
    var parsed = parseProxyLocation(
      window.location.pathname,
      window.location.search,
      window.location.hash
    );
    return parsed ? parsed.url : baseRealUrl;
  }

  function decodeToRealUrl(val) {
    if (!val || typeof val !== 'string') return getCurrentRealUrl();
    try {
      var u = new URL(val, window.location.origin);
      var parsed = parseProxyLocation(u.pathname, u.search, u.hash);
      return parsed ? parsed.url : val;
    } catch {
      return val;
    }
  }

  function rewriteUrl(raw) {
    if (typeof raw !== 'string') return raw;
    var trimmed = raw.trim();
    if (!trimmed) return raw;

    var lower = trimmed.toLowerCase();
    for (var i = 0; i < SKIP_PREFIXES.length; i++) {
      if (lower.startsWith(SKIP_PREFIXES[i])) {
        return raw;
      }
    }

    // Already pointing at our proxy origin with /p/
    try {
      var testSameOrigin = new URL(trimmed, window.location.origin);
      if (
        testSameOrigin.origin === window.location.origin &&
        (testSameOrigin.pathname.startsWith('/p/') || testSameOrigin.pathname.startsWith('/__aether__/'))
      ) {
        return raw;
      }
    } catch {
      // Continue
    }

    try {
      var currentReal = getCurrentRealUrl();
      var resolved = new URL(trimmed, currentReal);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
        return raw;
      }
      var proto = resolved.protocol.slice(0, -1);
      return '/p/' + proto + '/' + resolved.host + resolved.pathname + resolved.search + resolved.hash;
    } catch {
      return raw;
    }
  }

  function getFaviconUrl() {
    var icon =
      document.querySelector('link[rel~="icon"]') ||
      document.querySelector('link[rel="shortcut icon"]');
    if (icon) {
      var href = icon.getAttribute('href');
      if (href) {
        try {
          return new URL(href, window.location.origin).href;
        } catch {
          return '';
        }
      }
    }
    return '';
  }

  function notifyParentNav() {
    if (!window.parent || window.parent === window) return;
    try {
      window.parent.postMessage(
        {
          type: 'aether:nav',
          url: getCurrentRealUrl(),
          title: document.title || getCurrentRealUrl(),
          favicon: getFaviconUrl(),
        },
        '*'
      );
    } catch {
      // Ignore cross-origin restrictions
    }
  }

  // 1. Patch window.fetch
  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        if (typeof input === 'string') {
          input = rewriteUrl(input);
        } else if (input instanceof URL) {
          input = rewriteUrl(input.href);
        } else if (input && typeof Request !== 'undefined' && input instanceof Request) {
          var rewrittenReqUrl = rewriteUrl(input.url);
          if (rewrittenReqUrl !== input.url) {
            input = new Request(rewrittenReqUrl, input);
          }
        }
      } catch {
        // Fallback to original input
      }
      return origFetch(input, init);
    };
  }

  // 2. Patch XMLHttpRequest.prototype.open
  if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype.open) {
    var origXhrOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      var args = Array.prototype.slice.call(arguments);
      if (typeof url === 'string') {
        args[1] = rewriteUrl(url);
      } else if (url instanceof URL) {
        args[1] = rewriteUrl(url.href);
      }
      return origXhrOpen.apply(this, args);
    };
  }

  // 3. Patch navigator.sendBeacon & EventSource
  if (navigator && typeof navigator.sendBeacon === 'function') {
    var origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) {
      return origBeacon(typeof url === 'string' ? rewriteUrl(url) : url, data);
    };
  }

  if (typeof window.EventSource === 'function') {
    var OrigEventSource = window.EventSource;
    window.EventSource = function (url, config) {
      return new OrigEventSource(typeof url === 'string' ? rewriteUrl(url) : url, config);
    };
    window.EventSource.prototype = OrigEventSource.prototype;
  }

  // 4. Patch window.open
  var origWindowOpen = window.open ? window.open.bind(window) : null;
  window.open = function (url, target, features) {
    if (typeof url === 'string' && url.trim()) {
      var proxied = rewriteUrl(url);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: 'aether:open-tab', url: decodeToRealUrl(proxied) },
          '*'
        );
        return null;
      }
      if (origWindowOpen) return origWindowOpen(proxied, target, features);
    }
    return origWindowOpen ? origWindowOpen(url, target, features) : null;
  };

  // 5. Patch history.pushState & replaceState
  function wrapHistory(methodName) {
    var orig = history[methodName];
    if (typeof orig !== 'function') return;
    history[methodName] = function (state, title, url) {
      if (typeof url === 'string' && url.length > 0) {
        url = rewriteUrl(url);
      } else if (url instanceof URL) {
        url = rewriteUrl(url.href);
      }
      var res = orig.call(this, state, title, url);
      notifyParentNav();
      return res;
    };
  }
  wrapHistory('pushState');
  wrapHistory('replaceState');

  // 6. Patch Element.prototype.setAttribute for URL attributes
  var URL_ATTRS = { src: true, href: true, action: true, formaction: true, poster: true };
  var origSetAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (typeof name === 'string' && URL_ATTRS[name.toLowerCase()] && typeof value === 'string') {
      value = rewriteUrl(value);
    }
    return origSetAttr.call(this, name, value);
  };

  // Helper to rewrite attributes on an element subtree
  function rewriteSubtree(root) {
    if (!root || root.nodeType !== 1) return;
    var attrs = ['src', 'href', 'action', 'formaction', 'poster'];
    for (var i = 0; i < attrs.length; i++) {
      var a = attrs[i];
      if (root.hasAttribute && root.hasAttribute(a)) {
        var cur = root.getAttribute(a);
        var rw = rewriteUrl(cur);
        if (rw !== cur) {
          origSetAttr.call(root, a, rw);
        }
      }
    }
    if (root.querySelectorAll) {
      var els = root.querySelectorAll('[src],[href],[action],[formaction],[poster]');
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        for (var k = 0; k < attrs.length; k++) {
          var ak = attrs[k];
          if (el.hasAttribute(ak)) {
            var c = el.getAttribute(ak);
            var r = rewriteUrl(c);
            if (r !== c) {
              origSetAttr.call(el, ak, r);
            }
          }
        }
      }
    }
  }

  // 7. Capture-phase click handler for <a> tags
  document.addEventListener(
    'click',
    function (e) {
      var target = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!target) return;
      var rawHref = target.getAttribute('href');
      if (!rawHref) return;
      var lower = rawHref.trim().toLowerCase();
      if (lower.startsWith('javascript:') || lower.startsWith('#') || lower.startsWith('mailto:') || lower.startsWith('tel:')) {
        return;
      }
      var rewritten = rewriteUrl(rawHref);
      if (rewritten !== rawHref) {
        origSetAttr.call(target, 'href', rewritten);
      }
      if (target.getAttribute('target') === '_blank' && window.parent && window.parent !== window) {
        e.preventDefault();
        window.parent.postMessage(
          { type: 'aether:open-tab', url: decodeToRealUrl(rewritten) },
          '*'
        );
      }
    },
    true
  );

  // 8. Capture-phase submit handler for <form> tags
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form || form.tagName !== 'FORM') return;
      var action = form.getAttribute('action') || '';
      var rewritten = rewriteUrl(action || getCurrentRealUrl());
      if (rewritten !== action) {
        origSetAttr.call(form, 'action', rewritten);
      }
    },
    true
  );

  // 9. MutationObserver for dynamically injected DOM
  if (typeof MutationObserver !== 'undefined') {
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var mut = mutations[i];
        if (mut.type === 'childList') {
          for (var j = 0; j < mut.addedNodes.length; j++) {
            var node = mut.addedNodes[j];
            if (node.nodeType === 1) {
              if (node.tagName === 'TITLE') {
                notifyParentNav();
              } else {
                rewriteSubtree(node);
              }
            }
          }
        } else if (mut.type === 'characterData' && mut.target && mut.target.parentNode && mut.target.parentNode.tagName === 'TITLE') {
          notifyParentNav();
        }
      }
    });
    if (document.documentElement) {
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
  }

  // Parent commands (back / forward / reload)
  window.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || data.type !== 'aether:cmd') return;
    if (data.action === 'back') history.back();
    else if (data.action === 'forward') history.forward();
    else if (data.action === 'reload') window.location.reload();
  });

  window.addEventListener('DOMContentLoaded', notifyParentNav);
  window.addEventListener('load', notifyParentNav);
  window.addEventListener('popstate', notifyParentNav);
  window.addEventListener('hashchange', notifyParentNav);
  notifyParentNav();
})();
