(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const BOOKMARKS_KEY = 'aether_os_bookmarks';
  const HISTORY_KEY = 'aether_os_history';

  const DEFAULT_BOOKMARKS = [
    { title: 'Wikipedia', url: 'https://en.wikipedia.org', icon: '&#x1F4DA;' },
    { title: 'DuckDuckGo', url: 'https://duckduckgo.com', icon: '&#x1F986;' },
    { title: 'Hacker News', url: 'https://news.ycombinator.com', icon: '&#x1F4F0;' },
    { title: 'MDN Docs', url: 'https://developer.mozilla.org', icon: '&#x1F9E0;' },
    { title: 'Example.com', url: 'https://example.com', icon: '&#x1F310;' },
  ];

  const SEARCH_ENGINES = {
    duckduckgo: 'https://duckduckgo.com/?q=',
    google: 'https://www.google.com/search?q=',
    bing: 'https://www.bing.com/search?q=',
    brave: 'https://search.brave.com/search?q=',
  };

  function getBookmarks() {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return DEFAULT_BOOKMARKS.slice();
  }

  function saveBookmarks(list) {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  function pushHistory(url, title) {
    if (!url || url === 'aether://home') return;
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const hist = raw ? JSON.parse(raw) : [];
      const filtered = hist.filter((h) => h.url !== url);
      filtered.unshift({ url, title: title || url, ts: Date.now() });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, 25)));
    } catch {
      // ignore
    }
  }

  function getHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function getSearchEngineUrl() {
    try {
      const s = JSON.parse(localStorage.getItem('aether_os_settings') || '{}');
      return SEARCH_ENGINES[s.searchEngine] || SEARCH_ENGINES.duckduckgo;
    } catch {
      return SEARCH_ENGINES.duckduckgo;
    }
  }

  function toProxyUrl(realUrl) {
    try {
      const u = new URL(realUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return `/p/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}${u.hash}`;
    } catch {
      return '';
    }
  }

  function resolveInput(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed || trimmed === 'aether://home') return 'aether://home';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[^\s]+\.[^\s]{2,}(\/.*)?$/i.test(trimmed) && !trimmed.includes(' ')) {
      return 'https://' + trimmed;
    }
    return getSearchEngineUrl() + encodeURIComponent(trimmed);
  }

  let activeBrowserController = null;
  const controllers = new Set();

  window.addEventListener('message', (e) => {
    const data = e.data;
    if (!data || !data.type || !data.type.startsWith('aether:')) return;
    for (const ctrl of controllers) {
      if (ctrl.handleFrameMessage(e.source, data)) {
        break;
      }
    }
  });

  function open(opts = {}) {
    const win = window.AetherWM.open({
      appId: 'browser',
      title: 'Aether Browser',
      iconName: 'browser',
      width: 960,
      height: 620,
      minWidth: 460,
      minHeight: 340,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="browser-shell">
        <div class="browser-tabs">
          <button class="browser-new-tab-btn" title="New Tab">+</button>
        </div>
        <div class="browser-toolbar">
          <button class="nav-icon-btn" data-cmd="back" title="Back">&#x2190;</button>
          <button class="nav-icon-btn" data-cmd="forward" title="Forward">&#x2192;</button>
          <button class="nav-icon-btn" data-cmd="reload" title="Reload">&#x21BB;</button>
          <button class="nav-icon-btn" data-cmd="home" title="Home">&#x1F3E0;</button>
          <div class="omnibox-wrap">
            <span class="omnibox-badge" title="Traffic routed through AetherOS Proxy">PROXY</span>
            <input class="omnibox-input" type="text" placeholder="Enter URL or search query..." spellcheck="false" />
          </div>
          <button class="nav-icon-btn" data-cmd="bookmark" title="Toggle Bookmark">&#x2606;</button>
          <button class="nav-icon-btn" data-cmd="reader" title="Reader Mode">&#x1F4D6;</button>
          <button class="nav-icon-btn" data-cmd="save-offline" title="Save Page Offline to Downloads">&#x1F4BE;</button>
          <button class="nav-icon-btn" data-cmd="split" title="Split View">&#x25EB;</button>
          <button class="nav-icon-btn" data-cmd="clear-cookies" title="Clear Proxy Cookies">&#x1F36A;</button>
        </div>
        <div class="bookmarks-bar"></div>
        <div class="browser-progress"></div>
        <div class="browser-panes">
          <div class="browser-pane-primary">
            <div class="browser-viewport"></div>
            <div class="browser-reader-panel hidden"></div>
          </div>
          <div class="browser-pane-secondary hidden">
            <div class="browser-split-bar">
              <span class="omnibox-badge">SPLIT</span>
              <input class="browser-split-input" type="text" placeholder="Second pane URL or search..." spellcheck="false" />
              <button class="ui-btn small" data-split="go">Go</button>
              <button class="ui-btn small" data-split="swap" title="Swap panes">Swap</button>
              <button class="ui-btn small" data-split="close" title="Close Split">&times;</button>
            </div>
            <iframe class="browser-split-frame" sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-downloads"></iframe>
          </div>
        </div>
      </div>
    `;

    const tabsBar = body.querySelector('.browser-tabs');
    const newTabBtn = body.querySelector('.browser-new-tab-btn');
    const omnibox = body.querySelector('.omnibox-input');
    const bookmarkBtn = body.querySelector('[data-cmd="bookmark"]');
    const readerBtn = body.querySelector('[data-cmd="reader"]');
    const splitBtn = body.querySelector('[data-cmd="split"]');
    const bookmarksBar = body.querySelector('.bookmarks-bar');
    const progressEl = body.querySelector('.browser-progress');
    const panesEl = body.querySelector('.browser-panes');
    const viewport = body.querySelector('.browser-viewport');
    const readerPanel = body.querySelector('.browser-reader-panel');
    const splitPane = body.querySelector('.browser-pane-secondary');
    const splitInput = body.querySelector('.browser-split-input');
    const splitFrame = body.querySelector('.browser-split-frame');

    const tabs = [];
    let activeTabId = null;
    let tabCounter = 1;

    function renderBookmarks() {
      const list = getBookmarks();
      bookmarksBar.innerHTML = '';
      for (const bm of list) {
        const chip = document.createElement('button');
        chip.className = 'bookmark-chip';
        chip.innerHTML = `<span>${bm.icon || '&#x1F517;'}</span><span></span>`;
        chip.querySelectorAll('span')[1].textContent = bm.title;
        chip.title = bm.url + ' (Right-click to remove)';
        chip.addEventListener('click', () => navigateActive(bm.url));
        chip.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          const next = getBookmarks().filter((x) => x.url !== bm.url);
          saveBookmarks(next);
          renderBookmarks();
          updateBookmarkStar();
        });
        bookmarksBar.appendChild(chip);
      }
    }

    function updateBookmarkStar() {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab) return;
      const exists = getBookmarks().some((b) => b.url === tab.url);
      bookmarkBtn.innerHTML = exists ? '&#x2605;' : '&#x2606;';
      bookmarkBtn.style.color = exists ? '#facc15' : '';
    }

    function renderHome(tab) {
      tab.homeEl.innerHTML = '';
      const hero = document.createElement('div');
      hero.className = 'home-hero';
      hero.innerHTML = `
        <h2>Aether Browser</h2>
        <p>Browse the web inside an isolated proxy sandbox. Frame-blocking headers are neutralized automatically.</p>
        <form class="home-search-form">
          <input class="home-search-input" type="text" placeholder="Search the web or enter https://..." autofocus />
          <button class="os-btn primary" type="submit">Go</button>
        </form>
      `;
      const form = hero.querySelector('form');
      const input = hero.querySelector('input');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (input.value.trim()) {
          navigateTab(tab.id, input.value.trim());
        }
      });

      const tiles = document.createElement('div');
      tiles.className = 'home-tiles';
      const quickSites = getBookmarks();
      for (const site of quickSites) {
        const tile = document.createElement('div');
        tile.className = 'home-tile';
        tile.innerHTML = `
          <div class="home-tile-icon">${site.icon || '&#x1F310;'}</div>
          <div class="home-tile-name"></div>
          <div class="home-tile-url"></div>
        `;
        tile.querySelector('.home-tile-name').textContent = site.title;
        tile.querySelector('.home-tile-url').textContent = site.url.replace(/^https?:\/\//, '');
        tile.addEventListener('click', () => navigateTab(tab.id, site.url));
        tiles.appendChild(tile);
      }

      tab.homeEl.appendChild(hero);
      tab.homeEl.appendChild(tiles);

      const history = getHistory().slice(0, 6);
      if (history.length > 0) {
        const histWrap = document.createElement('div');
        histWrap.style.cssText = 'width:100%;max-width:720px;margin-top:24px;';
        histWrap.innerHTML = `<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;font-weight:600;">Recent History</div>`;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
        for (const h of history) {
          const btn = document.createElement('button');
          btn.className = 'bookmark-chip';
          btn.textContent = h.title.slice(0, 36);
          btn.title = h.url;
          btn.addEventListener('click', () => navigateTab(tab.id, h.url));
          row.appendChild(btn);
        }
        histWrap.appendChild(row);
        tab.homeEl.appendChild(histWrap);
      }
    }

    function renderTabsBar() {
      tabsBar.querySelectorAll('.browser-tab').forEach((el) => el.remove());
      for (const tab of tabs) {
        const el = document.createElement('div');
        el.className = 'browser-tab' + (tab.id === activeTabId ? ' active' : '');
        el.innerHTML = `
          <span class="browser-tab-icon">${tab.favicon ? `<img src="${tab.favicon}" width="14" height="14" style="border-radius:3px;" onerror="this.style.display='none'">` : '&#x1F310;'}</span>
          <span class="browser-tab-title"></span>
          <button class="browser-tab-close" title="Close Tab">&times;</button>
        `;
        el.querySelector('.browser-tab-title').textContent = tab.title || 'New Tab';
        el.addEventListener('click', (e) => {
          if (e.target.closest('.browser-tab-close')) {
            closeTab(tab.id);
          } else {
            activateTab(tab.id);
          }
        });
        tabsBar.insertBefore(el, newTabBtn);
      }
    }

    let splitUrl = '';

    function closeReader() {
      readerPanel.classList.add('hidden');
      readerPanel.innerHTML = '';
      readerBtn.style.color = '';
    }

    function navigateSplit(raw) {
      const resolved = resolveInput(raw || 'https://duckduckgo.com');
      const target = resolved === 'aether://home' ? 'https://duckduckgo.com' : resolved;
      const proxied = toProxyUrl(target);
      if (!proxied) return;
      splitUrl = target;
      splitInput.value = target;
      splitFrame.src = proxied;
    }

    function toggleSplit(forceState) {
      const show = typeof forceState === 'boolean' ? forceState : splitPane.classList.contains('hidden');
      panesEl.classList.toggle('split', show);
      splitPane.classList.toggle('hidden', !show);
      splitBtn.style.color = show ? 'var(--accent)' : '';
      if (show && !splitUrl) {
        navigateSplit('https://duckduckgo.com');
      }
    }

    function activateTab(tabId) {
      activeTabId = tabId;
      closeReader();
      for (const t of tabs) {
        const isActive = t.id === tabId;
        t.iframe.classList.toggle('hidden', !isActive || t.isHome);
        t.homeEl.classList.toggle('hidden', !isActive || !t.isHome);
      }
      const active = tabs.find((t) => t.id === tabId);
      if (active) {
        omnibox.value = active.isHome ? 'aether://home' : active.url;
        window.AetherWM.setTitle(win.id, `${active.title || 'New Tab'} — Aether Browser`);
        if (active.isHome) renderHome(active);
      }
      renderTabsBar();
      updateBookmarkStar();
    }

    function navigateTab(tabId, rawInput) {
      const tab = tabs.find((t) => t.id === tabId);
      if (!tab) return;

      const resolved = resolveInput(rawInput);
      if (resolved === 'aether://home') {
        tab.isHome = true;
        tab.url = 'aether://home';
        tab.title = 'New Tab';
        tab.favicon = '';
        tab.iframe.src = 'about:blank';
        progressEl.classList.remove('loading');
        activateTab(tabId);
        return;
      }

      const proxied = toProxyUrl(resolved);
      if (!proxied) return;

      tab.isHome = false;
      tab.url = resolved;
      try {
        tab.title = new URL(resolved).hostname;
      } catch {
        tab.title = resolved;
      }
      progressEl.classList.add('loading');
      tab.iframe.src = proxied;
      activateTab(tabId);
    }

    function navigateActive(rawInput) {
      if (!activeTabId) return;
      navigateTab(activeTabId, rawInput);
    }

    function createTab(initialUrl = 'aether://home') {
      const id = 'tab-' + tabCounter++;
      const iframe = document.createElement('iframe');
      iframe.className = 'browser-frame hidden';
      iframe.setAttribute(
        'sandbox',
        'allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-downloads'
      );

      const homeEl = document.createElement('div');
      homeEl.className = 'browser-home hidden';

      viewport.appendChild(iframe);
      viewport.appendChild(homeEl);

      const tab = {
        id,
        title: 'New Tab',
        url: 'aether://home',
        favicon: '',
        isHome: true,
        iframe,
        homeEl,
      };

      iframe.addEventListener('load', () => {
        progressEl.classList.remove('loading');
        try {
          const docTitle = iframe.contentDocument && iframe.contentDocument.title;
          if (docTitle && !tab.isHome) {
            tab.title = docTitle;
            renderTabsBar();
            if (tab.id === activeTabId) {
              window.AetherWM.setTitle(win.id, `${tab.title} — Aether Browser`);
            }
          }
        } catch {
          // ignore
        }
      });

      tabs.push(tab);
      navigateTab(id, initialUrl);
      return tab;
    }

    function closeTab(tabId) {
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return;
      const [removed] = tabs.splice(idx, 1);
      removed.iframe.remove();
      removed.homeEl.remove();
      if (tabs.length === 0) {
        createTab('aether://home');
        return;
      }
      if (activeTabId === tabId) {
        const next = tabs[Math.max(0, idx - 1)];
        activateTab(next.id);
      } else {
        renderTabsBar();
      }
    }

    // Toolbar controls
    newTabBtn.addEventListener('click', () => createTab('aether://home'));

    omnibox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        navigateActive(omnibox.value);
        omnibox.blur();
      }
    });
    omnibox.addEventListener('focus', () => omnibox.select());

    body.querySelector('[data-cmd="back"]').addEventListener('click', () => {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (tab && !tab.isHome && tab.iframe.contentWindow) {
        tab.iframe.contentWindow.postMessage({ type: 'aether:cmd', action: 'back' }, '*');
      }
    });
    body.querySelector('[data-cmd="forward"]').addEventListener('click', () => {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (tab && !tab.isHome && tab.iframe.contentWindow) {
        tab.iframe.contentWindow.postMessage({ type: 'aether:cmd', action: 'forward' }, '*');
      }
    });
    body.querySelector('[data-cmd="reload"]').addEventListener('click', () => {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab) return;
      if (tab.isHome) {
        renderHome(tab);
      } else if (tab.iframe.contentWindow) {
        progressEl.classList.add('loading');
        tab.iframe.contentWindow.postMessage({ type: 'aether:cmd', action: 'reload' }, '*');
      }
    });
    body.querySelector('[data-cmd="home"]').addEventListener('click', () => navigateActive('aether://home'));

    bookmarkBtn.addEventListener('click', () => {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isHome) return;
      const list = getBookmarks();
      const idx = list.findIndex((b) => b.url === tab.url);
      if (idx !== -1) {
        list.splice(idx, 1);
      } else {
        list.push({ title: (tab.title || tab.url).slice(0, 24), url: tab.url, icon: '&#x1F516;' });
      }
      saveBookmarks(list);
      renderBookmarks();
      updateBookmarkStar();
    });

    body.querySelector('[data-cmd="clear-cookies"]').addEventListener('click', async () => {
      await fetch('/os-api/cookies/clear', { method: 'POST' });
      if (window.AetherOS && window.AetherOS.toast) {
        window.AetherOS.toast('Proxy session cookies cleared');
      }
    });

    splitBtn.addEventListener('click', () => toggleSplit());
    body.querySelector('[data-split="go"]').addEventListener('click', () => navigateSplit(splitInput.value));
    body.querySelector('[data-split="close"]').addEventListener('click', () => toggleSplit(false));
    body.querySelector('[data-split="swap"]').addEventListener('click', () => {
      const tab = tabs.find((t) => t.id === activeTabId);
      const primaryUrl = tab && !tab.isHome ? tab.url : 'https://en.wikipedia.org';
      const secondaryUrl = splitUrl || 'https://duckduckgo.com';
      navigateActive(secondaryUrl);
      navigateSplit(primaryUrl);
    });
    splitInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        navigateSplit(splitInput.value);
        splitInput.blur();
      }
    });

    async function saveOfflineCurrent() {
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isHome) {
        if (window.AetherOS) window.AetherOS.toast('Open a webpage first to save it offline');
        return;
      }
      try {
        if (window.AetherOS) window.AetherOS.toast('Capturing offline snapshot...');
        const res = await fetch('/os-api/snapshot?url=' + encodeURIComponent(tab.url));
        const data = await res.json();
        if (!data.ok) {
          if (window.AetherOS) window.AetherOS.toast('Snapshot failed: ' + (data.error || 'Error'));
          return;
        }
        if (window.AetherVFS) {
          if (!window.AetherVFS.get('/Downloads')) {
            window.AetherVFS.mkdir('/', 'Downloads');
          }
          const writeRes = window.AetherVFS.writeFile('/Downloads', data.filename, data.html);
          if (writeRes && writeRes.ok) {
            if (window.AetherOS) window.AetherOS.toast('Saved to ' + writeRes.path + ' (open in Files)');
          } else if (window.AetherOS) {
            window.AetherOS.toast('Could not write snapshot to /Downloads');
          }
        }
      } catch {
        if (window.AetherOS) window.AetherOS.toast('Could not save page offline');
      }
    }

    body.querySelector('[data-cmd="save-offline"]').addEventListener('click', saveOfflineCurrent);

    readerBtn.addEventListener('click', async () => {
      if (!readerPanel.classList.contains('hidden')) {
        closeReader();
        return;
      }
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isHome) {
        if (window.AetherOS) window.AetherOS.toast('Open an article or webpage first');
        return;
      }
      readerBtn.style.color = 'var(--accent)';
      readerPanel.classList.remove('hidden');
      readerPanel.innerHTML = '<div class="reader-article"><p>Extracting clean Reader view...</p></div>';
      try {
        const res = await fetch('/os-api/reader?url=' + encodeURIComponent(tab.url));
        const data = await res.json();
        if (!data.ok) {
          readerPanel.innerHTML = `<div class="reader-article"><div class="reader-header"><strong>Reader Mode unavailable</strong><button class="ui-btn small" data-reader="close">Close</button></div><p>${data.error || 'Unable to parse page.'}</p></div>`;
          readerPanel.querySelector('[data-reader="close"]').addEventListener('click', closeReader);
          return;
        }
        readerPanel.innerHTML = `
          <article class="reader-article">
            <div class="reader-header">
              <div class="reader-meta"></div>
              <div style="display:flex;gap:8px;">
                <button class="ui-btn small" data-reader="save">Save Offline</button>
                <button class="ui-btn small primary" data-reader="close">Exit Reader</button>
              </div>
            </div>
            <h1></h1>
            <div class="reader-body">${data.html || '<p>No readable article text found.</p>'}</div>
          </article>
        `;
        readerPanel.querySelector('.reader-meta').textContent = data.url;
        readerPanel.querySelector('h1').textContent = data.title || data.url;
        readerPanel.querySelector('[data-reader="close"]').addEventListener('click', closeReader);
        readerPanel.querySelector('[data-reader="save"]').addEventListener('click', saveOfflineCurrent);
      } catch {
        readerPanel.innerHTML = '<div class="reader-article"><p>Failed to load Reader view.</p></div>';
      }
    });

    const controller = {
      win,
      openUrl(url) {
        createTab(url);
        window.AetherWM.focus(win.id);
      },
      handleFrameMessage(sourceWin, data) {
        const tab = tabs.find((t) => t.iframe.contentWindow === sourceWin);
        if (!tab) return false;

        if (data.type === 'aether:nav') {
          progressEl.classList.remove('loading');
          tab.isHome = false;
          tab.url = data.url || tab.url;
          tab.title = data.title || tab.title;
          if (data.favicon) tab.favicon = data.favicon;
          pushHistory(tab.url, tab.title);
          if (tab.id === activeTabId) {
            omnibox.value = tab.url;
            window.AetherWM.setTitle(win.id, `${tab.title} — Aether Browser`);
            updateBookmarkStar();
          }
          renderTabsBar();
          return true;
        }
        if (data.type === 'aether:open-tab' && data.url) {
          createTab(data.url);
          return true;
        }
        return false;
      },
    };

    win.el.addEventListener('pointerdown', () => {
      activeBrowserController = controller;
    });

    controllers.add(controller);
    activeBrowserController = controller;

    win.onClose = () => {
      controllers.delete(controller);
      if (activeBrowserController === controller) {
        activeBrowserController = controllers.values().next().value || null;
      }
    };

    renderBookmarks();
    createTab(opts.url || 'aether://home');
    return win;
  }

  function openUrlInBrowser(url) {
    if (activeBrowserController && document.body.contains(activeBrowserController.win.el)) {
      activeBrowserController.openUrl(url);
      return activeBrowserController.win;
    }
    return open({ url });
  }

  window.AetherApps.Browser = {
    open,
    openUrlInBrowser,
  };
})();
