(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const INSTALLED_KEY = 'aether_os_installed_webapps';
  const CUSTOM_APPS_KEY = 'aether_os_custom_webapps';
  const listeners = [];

  const STORE_CATEGORIES = [
    'Discover',
    'Installed',
    'Media & Streaming',
    'AI & Learning',
    'Creativity & Design',
    'Dev & Coding',
    'Productivity & Study',
    'Social & Chat',
    'System Apps',
    '+ Add Custom App',
  ];

  const BUILTIN_UTILITIES = [
    { name: 'File Explorer', desc: 'Browse, edit & preview virtual files', icon: 'explorer', run: () => window.AetherApps.Explorer.open() },
    { name: 'Virtual Machine', desc: 'Aether Linux & WebAssembly x86 OSes', icon: 'vm', run: () => window.AetherApps.VM.open() },
    { name: 'Aether Arcade', desc: '90+ HTML5, WebGL & offline games', icon: 'arcade', run: () => window.AetherApps.Games.open() },
    { name: 'Calculator', desc: 'Standard math & keyboard input', icon: 'calculator', run: () => window.AetherApps.Calculator.open() },
    { name: 'Task Manager', desc: 'Live proxy traffic, Shield stats & tasks', icon: 'monitor', run: () => window.AetherApps.Monitor.open() },
    { name: 'Terminal', desc: 'Command shell with VFS, curl & stats', icon: 'terminal', run: () => window.AetherApps.Terminal.open() },
    { name: 'Notes', desc: 'Persistent local scratchpad', icon: 'notes', run: () => window.AetherApps.Notes.open() },
    { name: 'Settings', desc: 'Account, themes, Lite Mode & backups', icon: 'settings', run: () => window.AetherApps.Settings.open() },
  ];

  const CATALOG_WEB_APPS = [
    // Media & Streaming
    { id: 'app-youtube', name: 'YouTube', category: 'Media & Streaming', url: 'https://www.youtube.com', icon: '&#x25B6;&#xFE0F;', color: '#dc2626', useProxy: true, desc: 'Watch videos, music, and live streams via proxy.' },
    { id: 'app-spotify', name: 'Spotify Web', category: 'Media & Streaming', url: 'https://open.spotify.com', icon: '&#x1F3B5;', color: '#16a34a', useProxy: true, desc: 'Stream playlists, albums, and podcasts in the web player.' },
    { id: 'app-soundcloud', name: 'SoundCloud', category: 'Media & Streaming', url: 'https://soundcloud.com', icon: '&#x1F3A7;', color: '#ea580c', useProxy: true, desc: 'Discover tracks, mixes, and independent creators.' },
    { id: 'app-twitch', name: 'Twitch', category: 'Media & Streaming', url: 'https://www.twitch.tv', icon: '&#x1F4FA;', color: '#7c3aed', useProxy: true, desc: 'Live gaming, coding, and creative community streams.' },
    { id: 'app-bandlab', name: 'BandLab', category: 'Media & Streaming', url: 'https://www.bandlab.com', icon: '&#x1F3B9;', color: '#e11d48', useProxy: true, desc: 'Cloud DAW beat maker and multi-track audio studio.' },
    { id: 'app-radiogarden', name: 'Radio Garden', category: 'Media & Streaming', url: 'https://radio.garden', icon: '&#x1F4FB;', color: '#059669', useProxy: false, desc: 'Explore live radio stations by spinning an interactive 3D globe.' },

    // AI & Learning
    { id: 'app-wikipedia', name: 'Wikipedia', category: 'AI & Learning', url: 'https://en.wikipedia.org', icon: '&#x1F4DA;', color: '#334155', useProxy: true, desc: 'Free online encyclopedia with distraction-free Reader Mode support.' },
    { id: 'app-desmos', name: 'Desmos Graphing', category: 'AI & Learning', url: 'https://www.desmos.com/calculator', icon: '&#x1F4C8;', color: '#15803d', useProxy: false, desc: 'Fast, interactive graphing calculator for algebra and calculus.' },
    { id: 'app-geogebra', name: 'GeoGebra', category: 'AI & Learning', url: 'https://www.geogebra.org/calculator', icon: '&#x1F4D0;', color: '#2563eb', useProxy: false, desc: '3D geometry, algebra, spreadsheets, and graphing suite.' },
    { id: 'app-wolframalpha', name: 'WolframAlpha', category: 'AI & Learning', url: 'https://www.wolframalpha.com', icon: '&#x1F9EE;', color: '#ea580c', useProxy: true, desc: 'Computational knowledge engine for math, science, and data.' },
    { id: 'app-khanacademy', name: 'Khan Academy', category: 'AI & Learning', url: 'https://www.khanacademy.org', icon: '&#x1F393;', color: '#0d9488', useProxy: true, desc: 'Free interactive courses across math, CS, physics, and history.' },
    { id: 'app-quizlet', name: 'Quizlet', category: 'AI & Learning', url: 'https://quizlet.com', icon: '&#x1F5C2;&#xFE0F;', color: '#4f46e5', useProxy: true, desc: 'Flashcards, practice tests, and study sets.' },
    { id: 'app-duolingo', name: 'Duolingo', category: 'AI & Learning', url: 'https://www.duolingo.com', icon: '&#x1F989;', color: '#22c55e', useProxy: true, desc: 'Bite-sized daily language learning lessons in your browser.' },
    { id: 'app-perplexity', name: 'Perplexity', category: 'AI & Learning', url: 'https://www.perplexity.ai', icon: '&#x2728;', color: '#0891b2', useProxy: true, desc: 'AI-powered web research and citation search engine.' },

    // Creativity & Design
    { id: 'app-photopea', name: 'Photopea', category: 'Creativity & Design', url: 'https://www.photopea.com', icon: '&#x1F3A8;', color: '#0f766e', useProxy: false, desc: 'Full Photoshop-grade layer, PSD, and vector image editor.' },
    { id: 'app-excalidraw', name: 'Excalidraw', category: 'Creativity & Design', url: 'https://excalidraw.com', icon: '&#x270F;&#xFE0F;', color: '#6366f1', useProxy: false, desc: 'Hand-drawn style virtual whiteboard and diagramming canvas.' },
    { id: 'app-kleki', name: 'Kleki Paint', category: 'Creativity & Design', url: 'https://kleki.com', icon: '&#x1F58C;&#xFE0F;', color: '#0284c7', useProxy: false, desc: 'Smooth digital painting and stylus/touch illustration tool.' },
    { id: 'app-pixlr', name: 'Pixlr Editor', category: 'Creativity & Design', url: 'https://pixlr.com/express/', icon: '&#x1F5BC;&#xFE0F;', color: '#06b6d4', useProxy: true, desc: 'Quick browser photo retouching, filters, and collage maker.' },
    { id: 'app-canva', name: 'Canva', category: 'Creativity & Design', url: 'https://www.canva.com', icon: '&#x2726;', color: '#7c3aed', useProxy: true, desc: 'Presentations, posters, social graphics, and slide templates.' },
    { id: 'app-figma', name: 'Figma', category: 'Creativity & Design', url: 'https://www.figma.com', icon: '&#x1F4D0;', color: '#ec4899', useProxy: true, desc: 'Collaborative UI design, prototyping, and FigJam boards.' },
    { id: 'app-squoosh', name: 'Squoosh', category: 'Creativity & Design', url: 'https://squoosh.app', icon: '&#x1F5DC;&#xFE0F;', color: '#db2777', useProxy: false, desc: 'Compare and compress WebP, AVIF, PNG, and JPEG images locally.' },
    { id: 'app-tinkercad', name: 'Tinkercad', category: 'Creativity & Design', url: 'https://www.tinkercad.com', icon: '&#x1F9CA;', color: '#0369a1', useProxy: true, desc: 'Browser-based 3D CAD modeling, circuits, and codeblocks.' },

    // Dev & Coding
    { id: 'app-github', name: 'GitHub', category: 'Dev & Coding', url: 'https://github.com', icon: '&#x1F419;', color: '#1e293b', useProxy: true, desc: 'Repositories, pull requests, issues, and open-source code.' },
    { id: 'app-codepen', name: 'CodePen', category: 'Dev & Coding', url: 'https://codepen.io/pen/', icon: '&#x1F4BB;', color: '#0f172a', useProxy: true, desc: 'Live HTML, CSS, and JavaScript frontend sandbox editor.' },
    { id: 'app-stackblitz', name: 'StackBlitz', category: 'Dev & Coding', url: 'https://stackblitz.com', icon: '&#x26A1;', color: '#2563eb', useProxy: true, desc: 'Instant WebContainers Node.js & React browser IDE.' },
    { id: 'app-replit', name: 'Replit', category: 'Dev & Coding', url: 'https://replit.com', icon: '&#x1F680;', color: '#ea580c', useProxy: true, desc: 'Cloud coding workspace supporting Python, JS, C++, and web apps.' },
    { id: 'app-mdn', name: 'MDN Web Docs', category: 'Dev & Coding', url: 'https://developer.mozilla.org', icon: '&#x1F9E0;', color: '#1d4ed8', useProxy: true, desc: 'Comprehensive documentation for HTML, CSS, JS, and Web APIs.' },
    { id: 'app-hackernews', name: 'Hacker News', category: 'Dev & Coding', url: 'https://news.ycombinator.com', icon: '&#x1F4F0;', color: '#c2410c', useProxy: true, desc: 'Technology, startups, and developer community discussions.' },
    { id: 'app-cyberchef', name: 'CyberChef', category: 'Dev & Coding', url: 'https://gchq.github.io/CyberChef/', icon: '&#x1F510;', color: '#0284c7', useProxy: false, desc: 'Encryption, encoding, hashing, compression, and data analysis tool.' },
    { id: 'app-jsfiddle', name: 'JSFiddle', category: 'Dev & Coding', url: 'https://jsfiddle.net', icon: '&#x1F9EA;', color: '#0ea5e9', useProxy: true, desc: 'Quick scratchpad for prototyping JavaScript snippets.' },

    // Productivity & Study
    { id: 'app-duckduckgo', name: 'DuckDuckGo', category: 'Productivity & Study', url: 'https://duckduckgo.com', icon: '&#x1F986;', color: '#d97706', useProxy: true, desc: 'Privacy-focused web search engine without tracking.' },
    { id: 'app-archive', name: 'Archive.org', category: 'Productivity & Study', url: 'https://archive.org', icon: '&#x1F3DB;&#xFE0F;', color: '#475569', useProxy: true, desc: 'Wayback Machine, digital books, software, and historical media.' },
    { id: 'app-notion', name: 'Notion', category: 'Productivity & Study', url: 'https://www.notion.so', icon: '&#x1F4DD;', color: '#334155', useProxy: true, desc: 'Connected docs, class wikis, tasks, and databases.' },
    { id: 'app-gdocs', name: 'Google Docs', category: 'Productivity & Study', url: 'https://docs.google.com', icon: '&#x1F4C4;', color: '#2563eb', useProxy: true, desc: 'Collaborative cloud word processing and essays.' },
    { id: 'app-trello', name: 'Trello', category: 'Productivity & Study', url: 'https://trello.com', icon: '&#x1F4CB;', color: '#0284c7', useProxy: true, desc: 'Visual kanban boards, project lists, and checklists.' },
    { id: 'app-wiktionary', name: 'Wiktionary', category: 'Productivity & Study', url: 'https://en.wiktionary.org', icon: '&#x1F4D6;', color: '#0f766e', useProxy: true, desc: 'Multilingual dictionary, etymologies, and pronunciations.' },

    // Social & Chat
    { id: 'app-discord', name: 'Discord Web', category: 'Social & Chat', url: 'https://discord.com/app', icon: '&#x1F4AC;', color: '#4f46e5', useProxy: true, desc: 'Servers, voice channels, and direct messages in your browser.' },
    { id: 'app-reddit', name: 'Reddit', category: 'Social & Chat', url: 'https://www.reddit.com', icon: '&#x1F916;', color: '#ea580c', useProxy: true, desc: 'Topic communities, threads, and news feeds.' },
    { id: 'app-bluesky', name: 'Bluesky', category: 'Social & Chat', url: 'https://bsky.app', icon: '&#x1F98B;', color: '#0284c7', useProxy: true, desc: 'Open social network feeds and real-time conversations.' },
  ];

  const FEATURED_IDS = ['app-photopea', 'app-desmos', 'app-youtube', 'app-excalidraw'];
  const ACCENT_PALETTE = ['#38bdf8', '#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#16a34a', '#0d9488'];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore storage errors
    }
  }

  function emitChange() {
    for (const fn of listeners) {
      try {
        fn();
      } catch {
        // ignore listener errors
      }
    }
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function toProxyUrl(realUrl) {
    try {
      const u = new URL(realUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return realUrl;
      return `/p/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}${u.hash}`;
    } catch {
      return realUrl;
    }
  }

  function getCustomApps() {
    const list = readJson(CUSTOM_APPS_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveCustomApps(list) {
    writeJson(CUSTOM_APPS_KEY, list);
  }

  function getAllWebApps() {
    return CATALOG_WEB_APPS.concat(getCustomApps());
  }

  function getInstalledIds() {
    const ids = readJson(INSTALLED_KEY, []);
    return Array.isArray(ids) ? ids : [];
  }

  function isInstalled(appId) {
    return getInstalledIds().includes(appId);
  }

  function getInstalledApps() {
    const ids = getInstalledIds();
    const byId = new Map(getAllWebApps().map((a) => [a.id, a]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }

  function installApp(appId) {
    const ids = getInstalledIds();
    if (!ids.includes(appId)) {
      ids.push(appId);
      writeJson(INSTALLED_KEY, ids);
      emitChange();
    }
  }

  function uninstallApp(appId) {
    const ids = getInstalledIds().filter((id) => id !== appId);
    writeJson(INSTALLED_KEY, ids);
    const customs = getCustomApps();
    if (customs.some((a) => a.id === appId)) {
      saveCustomApps(customs.filter((a) => a.id !== appId));
    }
    emitChange();
  }

  function launchWebApp(app) {
    if (!app || !app.url) return null;
    const winId = 'webapp:' + (app.id || app.name);
    const existing = window.AetherWM.getWindows(true).find((w) => w.appId === winId);
    if (existing) {
      window.AetherWM.focus(existing.id);
      return existing;
    }

    const win = window.AetherWM.open({
      appId: winId,
      title: app.name || 'Web App',
      iconName: 'browser',
      width: 1020,
      height: 650,
      minWidth: 420,
      minHeight: 320,
    });
    win.webappMeta = {
      id: app.id,
      name: app.name,
      icon: app.icon || '&#x1F310;',
      color: app.color || '#38bdf8',
    };
    window.AetherWM.focus(win.id);

    let useProxy = app.useProxy !== false;
    const body = win.bodyEl;
    body.innerHTML = `
      <div class="browser-shell">
        <div class="webapp-win-bar">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span class="store-app-badge" style="width:24px;height:24px;font-size:13px;border-radius:6px;"></span>
            <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></strong>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button class="ui-btn small" data-wa="mode" title="Toggle Direct vs AetherOS Proxy"></button>
            <button class="ui-btn small" data-wa="reload" title="Reload App">&#x21BB; Reload</button>
            <button class="ui-btn small" data-wa="browser" title="Open in Aether Browser">&#x1F310; Browser</button>
            <button class="ui-btn small" data-wa="fs" title="Fullscreen">&#x26F6;</button>
          </div>
        </div>
        <div class="browser-viewport">
          <iframe class="browser-frame" allow="autoplay; fullscreen; clipboard-read; clipboard-write; gamepad" allowfullscreen sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-same-origin allow-scripts allow-downloads"></iframe>
        </div>
      </div>
    `;

    const badgeEl = body.querySelector('.store-app-badge');
    badgeEl.style.background = app.color || '#38bdf8';
    badgeEl.innerHTML = app.icon || '&#x1F310;';
    body.querySelector('strong').textContent = app.name || app.url;

    const modeBtn = body.querySelector('[data-wa="mode"]');
    const frame = body.querySelector('iframe');
    const viewport = body.querySelector('.browser-viewport');

    function loadApp() {
      modeBtn.textContent = useProxy ? 'Mode: Proxy' : 'Mode: Direct';
      frame.src = useProxy ? toProxyUrl(app.url) : app.url;
    }

    modeBtn.addEventListener('click', () => {
      useProxy = !useProxy;
      loadApp();
    });
    body.querySelector('[data-wa="reload"]').addEventListener('click', loadApp);
    body.querySelector('[data-wa="browser"]').addEventListener('click', () => {
      window.AetherApps.Browser.openUrlInBrowser(app.url);
    });
    body.querySelector('[data-wa="fs"]').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (viewport.requestFullscreen) viewport.requestFullscreen().catch(() => {});
    });

    loadApp();
    return win;
  }

  function open(initialView = 'Discover') {
    const win = window.AetherWM.open({
      appId: 'store',
      title: 'Web App Store',
      iconName: 'store',
      width: 960,
      height: 640,
      minWidth: 560,
      minHeight: 420,
    });

    const ico = (name) => (window.AetherIcons ? window.AetherIcons.get(name) : '');
    let activeCategory = STORE_CATEGORIES.includes(initialView) ? initialView : 'Discover';
    let searchQuery = '';

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="store-app-shell">
        <aside class="store-sidebar" id="store-sidebar"></aside>
        <main class="store-main">
          <div class="store-topbar">
            <div>
              <h2 id="store-view-title" style="margin:0;font-size:18px;font-weight:800;">Discover</h2>
              <div id="store-view-sub" style="font-size:12px;color:var(--text-muted);">Install curated web apps directly to your Desktop &amp; App Drawer</div>
            </div>
            <input class="store-search" id="store-search" type="text" placeholder="Search web apps, tools, or URLs..." />
          </div>
          <div id="store-content" class="store-content"></div>
        </main>
      </div>
    `;

    const sidebarEl = body.querySelector('#store-sidebar');
    const titleEl = body.querySelector('#store-view-title');
    const subEl = body.querySelector('#store-view-sub');
    const searchEl = body.querySelector('#store-search');
    const contentEl = body.querySelector('#store-content');

    function renderSidebar() {
      const installedCount = getInstalledApps().length;
      sidebarEl.innerHTML = '';
      for (const cat of STORE_CATEGORIES) {
        const btn = document.createElement('button');
        btn.className = 'store-nav-btn' + (cat === activeCategory ? ' active' : '');
        if (cat === 'Installed') {
          btn.innerHTML = `<span>Installed</span><span class="store-nav-badge">${installedCount}</span>`;
        } else {
          btn.textContent = cat;
        }
        btn.addEventListener('click', () => {
          activeCategory = cat;
          render();
        });
        sidebarEl.appendChild(btn);
      }
    }

    function createWebAppCard(app) {
      const installed = isInstalled(app.id);
      const card = document.createElement('div');
      card.className = 'store-app-card';
      card.innerHTML = `
        <div class="store-card-head">
          <div class="store-app-badge">${app.icon || '&#x1F310;'}</div>
          <div style="min-width:0;flex:1;">
            <div class="store-app-name"></div>
            <div class="store-card-cat"></div>
          </div>
        </div>
        <div class="store-app-desc"></div>
        <div style="display:flex;gap:6px;margin-top:auto;">
          <button class="os-btn ${installed ? 'primary' : ''}" data-act="open" style="flex:1;">Open</button>
          <button class="os-btn ${installed ? 'danger' : 'primary'}" data-act="toggle" style="flex:1;">${installed ? 'Uninstall' : 'Install'}</button>
        </div>
      `;
      card.querySelector('.store-app-badge').style.background = app.color || '#38bdf8';
      card.querySelector('.store-app-name').textContent = app.name;
      card.querySelector('.store-card-cat').textContent = app.category || 'Custom';
      card.querySelector('.store-app-desc').textContent = app.desc || app.url;

      card.querySelector('[data-act="open"]').addEventListener('click', () => launchWebApp(app));
      card.querySelector('[data-act="toggle"]').addEventListener('click', () => {
        if (isInstalled(app.id)) {
          uninstallApp(app.id);
          if (window.AetherOS) window.AetherOS.toast(`Uninstalled ${app.name}`);
        } else {
          installApp(app.id);
          if (window.AetherOS) window.AetherOS.toast(`Installed ${app.name} to Desktop & Drawer`);
        }
        render();
      });
      return card;
    }

    function renderCustomForm() {
      let chosenColor = ACCENT_PALETTE[0];
      contentEl.innerHTML = `
        <div class="settings-card" style="max-width:560px;">
          <h3 style="margin:0 0 4px;font-size:16px;">Add Custom Web App</h3>
          <p class="settings-sub">Pin any website as a standalone windowed app on your AetherOS Desktop and App Drawer.</p>
          <div class="store-custom-form">
            <div class="settings-field">
              <label>App Name</label>
              <input class="settings-input" id="cust-name" type="text" placeholder="e.g. Lobsters or Notion" />
            </div>
            <div class="settings-field">
              <label>Website URL</label>
              <input class="settings-input" id="cust-url" type="text" placeholder="https://lobste.rs" />
            </div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;">
              <div class="settings-field" style="flex:1;min-width:160px;">
                <label>Category</label>
                <select class="settings-select" id="cust-cat">
                  <option value="Productivity & Study">Productivity &amp; Study</option>
                  <option value="Media & Streaming">Media &amp; Streaming</option>
                  <option value="AI & Learning">AI &amp; Learning</option>
                  <option value="Creativity & Design">Creativity &amp; Design</option>
                  <option value="Dev & Coding">Dev &amp; Coding</option>
                  <option value="Social & Chat">Social &amp; Chat</option>
                </select>
              </div>
              <div class="settings-field" style="width:110px;">
                <label>Icon (Emoji)</label>
                <input class="settings-input" id="cust-icon" type="text" value="⭐" maxlength="4" />
              </div>
            </div>
            <div class="settings-field">
              <label>Badge Color</label>
              <div class="onb-colors" id="cust-colors"></div>
            </div>
            <div class="settings-field">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" id="cust-proxy" checked /> Route through AetherOS Proxy by default
              </label>
            </div>
            <button class="os-btn primary" id="cust-save-btn">Install Web App</button>
          </div>
        </div>
      `;

      const colorWrap = contentEl.querySelector('#cust-colors');
      for (const c of ACCENT_PALETTE) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'onb-color-dot' + (c === chosenColor ? ' active' : '');
        dot.style.background = c;
        dot.addEventListener('click', () => {
          chosenColor = c;
          colorWrap.querySelectorAll('.onb-color-dot').forEach((d) => d.classList.toggle('active', d === dot));
        });
        colorWrap.appendChild(dot);
      }

      contentEl.querySelector('#cust-save-btn').addEventListener('click', () => {
        const name = contentEl.querySelector('#cust-name').value.trim();
        let url = contentEl.querySelector('#cust-url').value.trim();
        const cat = contentEl.querySelector('#cust-cat').value;
        const icon = contentEl.querySelector('#cust-icon').value.trim() || '&#x2B50;';
        const useProxy = contentEl.querySelector('#cust-proxy').checked;
        if (!name || !url) {
          if (window.AetherOS) window.AetherOS.toast('Enter both an app name and URL');
          return;
        }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

        const id = 'custom-' + Date.now().toString(36);
        const customs = getCustomApps();
        customs.push({
          id,
          name,
          url,
          category: cat,
          icon,
          color: chosenColor,
          useProxy,
          desc: url,
          isCustom: true,
        });
        saveCustomApps(customs);
        installApp(id);
        if (window.AetherOS) window.AetherOS.toast(`Installed ${name} to Desktop`);
        activeCategory = 'Installed';
        render();
      });
    }

    function renderSystemApps() {
      const grid = document.createElement('div');
      grid.className = 'store-cards-grid';
      for (const u of BUILTIN_UTILITIES) {
        const card = document.createElement('div');
        card.className = 'store-app-card';
        card.innerHTML = `
          <div class="store-card-head">
            <div class="store-card-icon">${ico(u.icon)}</div>
            <div>
              <div style="font-weight:700;font-size:13.5px;"></div>
              <div class="store-card-cat">Built-in OS App</div>
            </div>
          </div>
          <div class="store-app-desc"></div>
          <button class="os-btn primary" style="margin-top:auto;">Open</button>
        `;
        card.querySelector('.store-card-head div div').textContent = u.name;
        card.querySelector('.store-app-desc').textContent = u.desc;
        card.querySelector('button').addEventListener('click', u.run);
        grid.appendChild(card);
      }
      contentEl.appendChild(grid);
    }

    function render() {
      renderSidebar();
      titleEl.textContent = activeCategory;
      contentEl.innerHTML = '';

      if (activeCategory === '+ Add Custom App') {
        subEl.textContent = 'Create a custom standalone windowed web app';
        renderCustomForm();
        return;
      }

      if (activeCategory === 'System Apps') {
        subEl.textContent = 'Pre-installed native AetherOS utilities';
        renderSystemApps();
        return;
      }

      const allApps = getAllWebApps();
      const q = searchQuery.trim().toLowerCase();

      if (activeCategory === 'Discover' && !q) {
        const hero = document.createElement('div');
        hero.className = 'store-hero';
        hero.innerHTML = `
          <div>
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--accent);margin-bottom:4px;">Featured Web Apps</div>
            <h3 style="margin:0 0 4px;font-size:17px;">Turn any site into a Desktop App</h3>
            <p style="margin:0;font-size:12.5px;color:var(--text-muted);">Install creative studios, calculators, and streaming apps straight to your AetherOS desktop.</p>
          </div>
          <div class="store-hero-pills"></div>
        `;
        const pills = hero.querySelector('.store-hero-pills');
        for (const fid of FEATURED_IDS) {
          const fa = allApps.find((a) => a.id === fid);
          if (!fa) continue;
          const pill = document.createElement('button');
          pill.className = 'ui-btn small';
          pill.innerHTML = `<span>${fa.icon}</span> <span></span>`;
          pill.querySelectorAll('span')[1].textContent = isInstalled(fa.id) ? `Open ${fa.name}` : `+ ${fa.name}`;
          pill.addEventListener('click', () => {
            if (!isInstalled(fa.id)) {
              installApp(fa.id);
              if (window.AetherOS) window.AetherOS.toast(`Installed ${fa.name}`);
              render();
            } else {
              launchWebApp(fa);
            }
          });
          pills.appendChild(pill);
        }
        contentEl.appendChild(hero);
      }

      let filtered = activeCategory === 'Installed' ? getInstalledApps() : allApps;
      if (activeCategory !== 'Discover' && activeCategory !== 'Installed') {
        filtered = filtered.filter((a) => a.category === activeCategory);
      }
      if (q) {
        filtered = filtered.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            (a.category || '').toLowerCase().includes(q) ||
            (a.desc || '').toLowerCase().includes(q) ||
            a.url.toLowerCase().includes(q)
        );
      }

      subEl.textContent =
        activeCategory === 'Installed'
          ? `${filtered.length} web app${filtered.length === 1 ? '' : 's'} pinned to Desktop & App Drawer`
          : `${filtered.length} web app${filtered.length === 1 ? '' : 's'} available`;

      if (filtered.length === 0) {
        contentEl.innerHTML += `<div style="padding:32px;text-align:center;color:var(--text-muted);font-size:13px;">${
          activeCategory === 'Installed'
            ? 'No web apps installed yet. Open Discover to install apps to your Desktop!'
            : 'No web apps match your search.'
        }</div>`;
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'store-cards-grid';
      for (const app of filtered) {
        grid.appendChild(createWebAppCard(app));
      }
      contentEl.appendChild(grid);
    }

    searchEl.addEventListener('input', () => {
      searchQuery = searchEl.value;
      if (activeCategory === 'System Apps' || activeCategory === '+ Add Custom App') {
        activeCategory = 'Discover';
      }
      render();
    });

    const unsubStore = () => {};
    render();
    win.onClose = unsubStore;
    return win;
  }

  window.AetherApps.Store = {
    open,
    launchWebApp,
    getInstalledApps,
    isInstalled,
    installApp,
    uninstallApp,
    onChange,
  };
})();
