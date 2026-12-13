(function () {
  'use strict';

  const SETTINGS_KEY = 'aether_os_settings';
  const ACCOUNT_KEY = 'aether_os_account';

  const THEMES = [
    { id: 'nordic-slate', name: 'Nordic Slate', swatch: 'linear-gradient(135deg,#0d1526,#38bdf8)' },
    { id: 'warm-dusk', name: 'Warm Dusk', swatch: 'linear-gradient(135deg,#281b1c,#f59e0b)' },
    { id: 'forest-pine', name: 'Forest Pine', swatch: 'linear-gradient(135deg,#0d1917,#34d399)' },
    { id: 'studio-daylight', name: 'Studio Daylight', swatch: 'linear-gradient(135deg,#dbeafe,#2563eb)' },
    { id: 'carbon-minimal', name: 'Carbon Minimal', swatch: 'linear-gradient(135deg,#111317,#9ca3af)' },
  ];

  const AVATAR_COLORS = ['#38bdf8', '#f59e0b', '#34d399', '#60a5fa', '#a78bfa', '#fb7185'];

  const DEFAULT_SETTINGS = {
    themeId: 'nordic-slate',
    showLoginOnReturn: true,
    nightLight: false,
    perfLite: false,
    brightness: 100,
    searchEngine: 'duckduckgo',
    cloak: 'none',
    customCloakTitle: '',
    panicEnabled: false,
    panicKey: 'F9',
    panicUrl: 'https://classroom.google.com',
  };
  let shieldEnabled = true;

  const CLOAK_PRESETS = {
    none: {
      title: 'AetherOS',
      icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'%3E%3Crect width='28' height='28' rx='7' fill='%23161a22'/%3E%3Cpath d='M14 5L21.5 14L14 23L6.5 14L14 5Z' fill='%2338bdf8'/%3E%3C/svg%3E",
    },
    docs: {
      title: 'Untitled document - Google Docs',
      icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%234285f4'/%3E%3Crect x='16' y='18' width='32' height='5' rx='2' fill='white'/%3E%3Crect x='16' y='29' width='32' height='5' rx='2' fill='white'/%3E%3Crect x='16' y='40' width='22' height='5' rx='2' fill='white'/%3E%3C/svg%3E",
    },
    canvas: {
      title: 'Dashboard - Canvas',
      icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='28' fill='%23e13f2b'/%3E%3Ccircle cx='32' cy='32' r='12' fill='white'/%3E%3C/svg%3E",
    },
    wiki: {
      title: 'Wikipedia, the free encyclopedia',
      icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23f8fafc'/%3E%3Ctext x='50%25' y='56%25' dominant-baseline='middle' text-anchor='middle' font-size='38' font-family='serif' fill='%23111827'%3EW%3C/text%3E%3C/svg%3E",
    },
  };

  const APPS = [
    { id: 'explorer', name: 'File Explorer', shortName: 'Files', icon: 'explorer', core: true, launch: () => window.AetherApps.Explorer.open() },
    { id: 'browser', name: 'Web Browser', shortName: 'Browser', icon: 'browser', core: true, launch: () => window.AetherApps.Browser.open() },
    { id: 'games', name: 'Web Games', shortName: 'Games', icon: 'arcade', core: true, launch: () => window.AetherApps.Games.open() },
    { id: 'vm', name: 'Virtual Machine', shortName: 'VM', icon: 'vm', core: true, launch: () => window.AetherApps.VM.open() },
    { id: 'store', name: 'App Store', shortName: 'Store', icon: 'store', core: true, launch: () => window.AetherApps.Store.open() },
    { id: 'terminal', name: 'Terminal', shortName: 'Terminal', icon: 'terminal', core: true, launch: () => window.AetherApps.Terminal.open() },
    { id: 'settings', name: 'Settings', shortName: 'Settings', icon: 'settings', core: true, launch: () => window.AetherApps.Settings.open() },
    { id: 'notes', name: 'Notes', shortName: 'Notes', icon: 'notes', core: false, launch: () => window.AetherApps.Notes.open() },
    { id: 'calculator', name: 'Calculator', shortName: 'Calc', icon: 'calculator', core: false, launch: () => window.AetherApps.Calculator.open() },
    { id: 'monitor', name: 'Task Manager', shortName: 'Monitor', icon: 'monitor', core: false, launch: () => window.AetherApps.Monitor.open() },
  ];

  let settings = loadSettings();
  let lastProxyStats = { totalRequests: 0, activeRequests: 0 };

  function ico(name) {
    return window.AetherIcons ? window.AetherIcons.get(name) : '';
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const merged = Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
      if (!THEMES.some((t) => t.id === merged.themeId)) {
        merged.themeId = 'nordic-slate';
      }
      return merged;
    } catch {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function hasStoredAccount() {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.username);
    } catch {
      return false;
    }
  }

  function getAccount() {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username) return parsed;
      }
    } catch {
      // ignore
    }
    return { username: 'User', avatarColor: '#38bdf8', passcode: '', createdAt: Date.now() };
  }

  function saveAccount(patch) {
    const next = Object.assign(getAccount(), patch);
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    syncAccountUI();
    return next;
  }

  function syncAccountUI() {
    const acc = getAccount();
    const name = acc.username || 'User';
    const initial = name.charAt(0).toUpperCase() || 'U';
    const color = acc.avatarColor || 'var(--accent)';

    ['login-avatar', 'pm-avatar', 'top-user-avatar'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = initial;
        el.style.background = color;
        el.style.color = '#0b101b';
      }
    });
    ['login-username', 'pm-username', 'top-user-name'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = name;
    });
    updateClock();
  }

  function applySettings() {
    const themeId = settings.themeId || 'nordic-slate';
    document.documentElement.setAttribute('data-theme', themeId);
    document.body.setAttribute('data-theme', themeId);
    document.body.classList.toggle('night-light-on', Boolean(settings.nightLight));
    document.body.classList.toggle('perf-lite', Boolean(settings.perfLite));

    const brightnessEl = document.getElementById('brightness-overlay');
    if (brightnessEl) {
      const dim = Math.max(0, Math.min(0.55, (100 - Number(settings.brightness ?? 100)) / 100));
      brightnessEl.style.opacity = String(dim);
    }

    const fav = document.getElementById('os-favicon');
    if (settings.cloak === 'custom') {
      document.title = settings.customCloakTitle || 'Document';
      if (fav) fav.href = CLOAK_PRESETS.docs.icon;
    } else {
      const preset = CLOAK_PRESETS[settings.cloak] || CLOAK_PRESETS.none;
      document.title = preset.title;
      if (fav) fav.href = preset.icon;
    }
  }

  function getSettings() {
    return Object.assign({}, settings);
  }

  function updateSettings(patch) {
    settings = Object.assign({}, settings, patch);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    applySettings();
    renderQuickControls();
  }

  function toast(msg) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'os-toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function launchApp(appId) {
    closeAllPopovers();
    const app = APPS.find((a) => a.id === appId);
    if (app) app.launch();
  }

  // =========================================================================
  // 2-STEP SPLIT FIRST-TIME ACCOUNT WIZARD
  // =========================================================================
  function openOnboarding() {
    closeAllPopovers();
    document.getElementById('login-screen').classList.add('hidden');
    const overlay = document.getElementById('onboarding-overlay');
    overlay.classList.remove('hidden');

    let step = 1;
    let draftColor = AVATAR_COLORS[0];
    let draftTheme = settings.themeId || 'nordic-slate';
    let draftEngine = settings.searchEngine || 'duckduckgo';

    const avatarPrev = document.getElementById('onb-avatar-preview');
    const namePrev = document.getElementById('onb-name-preview');
    const themePrev = document.getElementById('onb-theme-preview');
    const colorsEl = document.getElementById('onb-colors');
    const userIn = document.getElementById('onb-username');
    const passIn = document.getElementById('onb-passcode');
    const errEl = document.getElementById('onb-err');
    const themesEl = document.getElementById('onb-themes');
    const enginesEl = document.getElementById('onb-engines');
    const backBtn = document.getElementById('onb-back');
    const nextBtn = document.getElementById('onb-next');

    userIn.value = '';
    passIn.value = '';
    errEl.textContent = '';

    function refreshPreview() {
      const name = userIn.value.trim() || 'Your Profile';
      const ch = name.charAt(0).toUpperCase();
      avatarPrev.textContent = ch;
      avatarPrev.style.background = draftColor;
      avatarPrev.style.color = '#0b101b';
      namePrev.textContent = name;
      const tObj = THEMES.find((t) => t.id === draftTheme) || THEMES[0];
      themePrev.textContent = tObj.name;
    }

    colorsEl.innerHTML = '';
    for (const c of AVATAR_COLORS) {
      const dot = document.createElement('button');
      dot.className = 'onb-color-dot' + (c === draftColor ? ' active' : '');
      dot.style.background = c;
      dot.addEventListener('click', () => {
        draftColor = c;
        colorsEl.querySelectorAll('.onb-color-dot').forEach((d) => d.classList.toggle('active', d === dot));
        refreshPreview();
      });
      colorsEl.appendChild(dot);
    }

    themesEl.innerHTML = '';
    for (const t of THEMES) {
      const card = document.createElement('button');
      card.className = 'onb-theme-card' + (t.id === draftTheme ? ' active' : '');
      card.innerHTML = `<div class="onb-theme-swatch" style="background:${t.swatch};"></div><div style="font-size:12.5px;font-weight:700;"></div>`;
      card.querySelectorAll('div')[1].textContent = t.name;
      card.addEventListener('click', () => {
        draftTheme = t.id;
        themesEl.querySelectorAll('.onb-theme-card').forEach((x) => x.classList.toggle('active', x === card));
        updateSettings({ themeId: t.id });
        refreshPreview();
      });
      themesEl.appendChild(card);
    }

    enginesEl.querySelectorAll('.seg-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.engine === draftEngine);
      btn.onclick = () => {
        draftEngine = btn.dataset.engine;
        enginesEl.querySelectorAll('.seg-opt').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });

    function renderStep() {
      overlay.querySelectorAll('.onb-seg').forEach((seg) => {
        seg.classList.toggle('active', Number(seg.dataset.step) <= step);
      });
      overlay.querySelectorAll('.onb-step').forEach((st) => {
        st.classList.toggle('hidden', Number(st.dataset.step) !== step);
      });
      backBtn.classList.toggle('hidden', step === 1);
      nextBtn.textContent = step === 2 ? 'Start Desktop' : 'Next';
      if (step === 1) setTimeout(() => userIn.focus(), 30);
    }

    userIn.oninput = () => {
      errEl.textContent = '';
      refreshPreview();
    };

    backBtn.onclick = () => {
      if (step > 1) {
        step -= 1;
        renderStep();
      }
    };

    nextBtn.onclick = () => {
      if (step === 1) {
        if (!userIn.value.trim()) {
          errEl.textContent = 'Please enter a username to continue.';
          userIn.focus();
          return;
        }
        step = 2;
        renderStep();
      } else {
        const username = userIn.value.trim() || 'User';
        saveAccount({
          username,
          avatarColor: draftColor,
          passcode: passIn.value.trim(),
          createdAt: Date.now(),
        });
        updateSettings({ themeId: draftTheme, searchEngine: draftEngine });
        overlay.classList.add('hidden');
        toast(`Welcome, ${username}! Desktop ready.`);
      }
    };

    userIn.onkeydown = (e) => {
      if (e.key === 'Enter') nextBtn.click();
    };

    refreshPreview();
    renderStep();
  }

  function resetAccount() {
    try {
      localStorage.removeItem(ACCOUNT_KEY);
    } catch {
      // ignore
    }
    openOnboarding();
  }

  // =========================================================================
  // LOCK / SIGN-IN SCREEN
  // =========================================================================
  function lockScreen() {
    closeAllPopovers();
    if (!hasStoredAccount()) {
      openOnboarding();
      return;
    }
    syncAccountUI();
    const acc = getAccount();
    const screen = document.getElementById('login-screen');
    const pinWrap = document.getElementById('login-pin-wrap');
    const pinIn = document.getElementById('login-pin');
    const errEl = document.getElementById('login-err');

    errEl.textContent = '';
    pinIn.value = '';
    pinWrap.classList.toggle('hidden', !acc.passcode);
    screen.classList.remove('hidden');
    if (acc.passcode) setTimeout(() => pinIn.focus(), 40);
  }

  function attemptUnlock() {
    const acc = getAccount();
    const pinIn = document.getElementById('login-pin');
    const errEl = document.getElementById('login-err');
    if (acc.passcode && pinIn.value !== acc.passcode) {
      errEl.textContent = 'Incorrect passcode. Try again.';
      pinIn.select();
      return;
    }
    document.getElementById('login-screen').classList.add('hidden');
  }

  // =========================================================================
  // DESKTOP ICONS, POPOVERS & FLOATING DOCK
  // =========================================================================
  function closeAllPopovers(exceptId = null) {
    ['app-drawer', 'quick-controls', 'profile-menu', 'desktop-context-menu'].forEach((id) => {
      if (id !== exceptId) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      }
    });
  }

  function togglePopover(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const opening = el.classList.contains('hidden');
    closeAllPopovers(opening ? id : null);
    el.classList.toggle('hidden', !opening);

    if (opening && id === 'app-drawer') {
      const inp = document.getElementById('drawer-search');
      inp.value = '';
      renderDrawer('');
      setTimeout(() => inp.focus(), 30);
    } else if (opening && id === 'quick-controls') {
      renderQuickControls();
    }
  }

  function renderDesktopIcons() {
    const grid = document.getElementById('desktop-icons');
    if (!grid) return;
    grid.innerHTML = '';

    const pinned = ['explorer', 'browser', 'store', 'games', 'vm', 'terminal']
      .map((id) => APPS.find((a) => a.id === id))
      .filter(Boolean)
      .map((app) => ({
        name: app.name,
        icon: app.icon,
        open: () => app.launch(),
      }));

    const webAppItems =
      window.AetherApps.Store && window.AetherApps.Store.getInstalledApps
        ? window.AetherApps.Store.getInstalledApps().map((app) => ({
            name: app.name,
            badge: { icon: app.icon || '&#x1F310;', color: app.color || '#38bdf8' },
            open: () => window.AetherApps.Store.launchWebApp(app),
          }))
        : [];

    const vfsEntries = window.AetherVFS ? window.AetherVFS.list('/Desktop') : [];
    const vfsItems = vfsEntries.map((entry) => {
      let icon = 'fileNote';
      if (entry.type === 'dir') icon = 'folderBlue';
      else if (/\.html?$/i.test(entry.name)) icon = 'htmlFile';
      else if (/\.(js|json|css)$/i.test(entry.name)) icon = 'codeFile';
      return {
        name: entry.name,
        icon,
        open: () => window.AetherApps.Explorer.openFile(entry.path, false),
      };
    });

    for (const item of pinned.concat(webAppItems).concat(vfsItems)) {
      const el = document.createElement('div');
      el.className = 'desktop-icon';
      el.innerHTML = `
        <div class="desktop-icon-glyph">${
          item.badge
            ? `<div class="desktop-webapp-badge">${item.badge.icon}</div>`
            : ico(item.icon)
        }</div>
        <div class="desktop-icon-label"></div>
      `;
      if (item.badge) {
        el.querySelector('.desktop-webapp-badge').style.background = item.badge.color;
      }
      el.querySelector('.desktop-icon-label').textContent = item.name;
      let lastPointer = 'mouse';
      el.addEventListener('pointerdown', (e) => {
        lastPointer = e.pointerType || 'mouse';
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        grid.querySelectorAll('.desktop-icon').forEach((d) => d.classList.remove('selected'));
        el.classList.add('selected');
        if (lastPointer === 'touch') {
          item.open();
        }
      });
      el.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        item.open();
      });
      grid.appendChild(el);
    }
  }

  function renderDrawer(query) {
    const grid = document.getElementById('drawer-grid');
    const q = query.trim().toLowerCase();
    grid.innerHTML = '';

    for (const app of APPS) {
      if (q && !app.name.toLowerCase().includes(q) && !app.id.includes(q)) continue;
      const btn = document.createElement('button');
      btn.className = 'drawer-item';
      btn.innerHTML = `${ico(app.icon)}<span></span>`;
      btn.querySelector('span').textContent = app.name;
      btn.addEventListener('click', () => launchApp(app.id));
      grid.appendChild(btn);
    }

    if (window.AetherApps.Store && window.AetherApps.Store.getInstalledApps) {
      for (const wapp of window.AetherApps.Store.getInstalledApps()) {
        if (q && !wapp.name.toLowerCase().includes(q) && !(wapp.category || '').toLowerCase().includes(q)) continue;
        const btn = document.createElement('button');
        btn.className = 'drawer-item';
        btn.innerHTML = `<span class="store-app-badge" style="width:28px;height:28px;font-size:15px;border-radius:7px;">${wapp.icon || '&#x1F310;'}</span><span></span>`;
        btn.querySelector('.store-app-badge').style.background = wapp.color || '#38bdf8';
        btn.querySelectorAll('span')[1].textContent = wapp.name;
        btn.addEventListener('click', () => {
          closeAllPopovers();
          window.AetherApps.Store.launchWebApp(wapp);
        });
        grid.appendChild(btn);
      }
    }

    if (query.trim()) {
      const btn = document.createElement('button');
      btn.className = 'drawer-item';
      btn.innerHTML = `${ico('browser')}<span></span>`;
      btn.querySelector('span').textContent = `Browse "${query.trim().slice(0, 14)}"`;
      btn.addEventListener('click', () => {
        closeAllPopovers();
        window.AetherApps.Browser.openUrlInBrowser(query.trim());
      });
      grid.appendChild(btn);
    }
  }

  function renderQuickControls() {
    const grid = document.getElementById('qc-grid');
    if (!grid) return;

    const isLight = settings.themeId === 'studio-daylight';
    const sfxMuted = window.AetherGamesSFX ? window.AetherGamesSFX.isMuted() : false;
    const isFs = Boolean(document.fullscreenElement);

    const tiles = [
      {
        label: isLight ? 'Light' : 'Dark',
        icon: isLight ? 'sun' : 'moon',
        active: isLight,
        click: () => updateSettings({ themeId: isLight ? 'nordic-slate' : 'studio-daylight' }),
      },
      {
        label: 'Night Light',
        icon: 'nightLight',
        active: Boolean(settings.nightLight),
        click: () => updateSettings({ nightLight: !settings.nightLight }),
      },
      {
        label: sfxMuted ? 'Muted' : 'Sound',
        icon: sfxMuted ? 'volumeMuted' : 'volume',
        active: !sfxMuted,
        click: () => {
          if (window.AetherGamesSFX) window.AetherGamesSFX.setMuted(!sfxMuted);
          renderQuickControls();
        },
      },
      {
        label: shieldEnabled ? 'Shield On' : 'Shield Off',
        icon: 'shield',
        active: shieldEnabled,
        click: async () => {
          try {
            const res = await fetch('/os-api/shield', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ enabled: !shieldEnabled }),
            });
            const data = await res.json();
            if (typeof data.enabled === 'boolean') shieldEnabled = data.enabled;
            toast('Proxy Shield ' + (shieldEnabled ? 'enabled' : 'paused'));
          } catch {
            toast('Could not toggle Proxy Shield');
          }
          renderQuickControls();
        },
      },
      {
        label: 'Lite Mode',
        icon: 'monitor',
        active: Boolean(settings.perfLite),
        click: () => updateSettings({ perfLite: !settings.perfLite }),
      },
      {
        label: settings.cloak && settings.cloak !== 'none' ? 'Cloaked' : 'Tab Cloak',
        icon: 'settings',
        active: Boolean(settings.cloak && settings.cloak !== 'none'),
        click: () => updateSettings({ cloak: settings.cloak === 'docs' ? 'none' : 'docs' }),
      },
      {
        label: 'Fullscreen',
        icon: 'fullscreen',
        active: isFs,
        click: () => {
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          else document.documentElement.requestFullscreen().catch(() => {});
          setTimeout(renderQuickControls, 150);
        },
      },
      {
        label: 'Lock',
        icon: 'lock',
        active: false,
        click: lockScreen,
      },
    ];

    grid.innerHTML = '';
    for (const t of tiles) {
      const btn = document.createElement('button');
      btn.className = 'qc-tile' + (t.active ? ' active' : '');
      btn.innerHTML = `${ico(t.icon)}<span></span>`;
      btn.querySelector('span').textContent = t.label;
      btn.addEventListener('click', t.click);
      grid.appendChild(btn);
    }

    const brightIn = document.getElementById('qc-brightness');
    if (brightIn) brightIn.value = String(settings.brightness ?? 100);
    const st = document.getElementById('qc-proxy-status');
    if (st) {
      st.textContent = `Proxy ${shieldEnabled ? 'Shield ON' : 'Shield OFF'} · ${lastProxyStats.totalRequests} reqs · ${lastProxyStats.adsBlocked || 0} blocked`;
    }
  }

  function syncWorkspaceBar() {
    const switcher = document.getElementById('ws-switcher');
    if (!switcher || !window.AetherWM) return;
    const activeWs = window.AetherWM.getWorkspace();
    const allWins = window.AetherWM.getWindows(true);
    switcher.querySelectorAll('.ws-btn').forEach((btn) => {
      const ws = Number(btn.dataset.ws);
      btn.classList.toggle('active', ws === activeWs);
      btn.classList.toggle('has-win', allWins.some((w) => w.workspace === ws));
    });
  }

  function renderDockNav(openWindows = []) {
    const nav = document.getElementById('dock-nav');
    nav.innerHTML = '';
    const focused = window.AetherWM.getFocused();

    const activeLabel = document.getElementById('top-active-title');
    if (activeLabel) {
      activeLabel.textContent = focused ? focused.title : 'Desktop';
    }

    const list = APPS.filter((a) => a.core || openWindows.some((w) => w.appId === a.id));
    for (const app of list) {
      const wins = openWindows.filter((w) => w.appId === app.id);
      const isOpen = wins.length > 0;
      const isFocused = focused && focused.appId === app.id && !focused.minimized;

      const btn = document.createElement('button');
      btn.className = 'dock-icon-app' + (isOpen ? ' open' : '') + (isFocused ? ' focused' : '');
      btn.innerHTML = `${ico(app.icon)}<span class="dock-tip"></span>`;
      btn.querySelector('.dock-tip').textContent = app.name;
      btn.addEventListener('click', () => {
        closeAllPopovers();
        if (!isOpen) app.launch();
        else if (isFocused) window.AetherWM.minimize(focused.id);
        else {
          wins.sort((a, b) => b.zIndex - a.zIndex);
          window.AetherWM.focus(wins[0].id);
        }
      });
      nav.appendChild(btn);
    }

    const webAppWins = openWindows.filter((w) => String(w.appId || '').startsWith('webapp:'));
    const seenWebIds = new Set();
    for (const w of webAppWins) {
      if (seenWebIds.has(w.appId)) continue;
      seenWebIds.add(w.appId);
      const group = webAppWins.filter((x) => x.appId === w.appId);
      const isFocused = focused && focused.appId === w.appId && !focused.minimized;
      const meta = w.webappMeta || { name: w.title, icon: '&#x1F310;', color: '#38bdf8' };
      const btn = document.createElement('button');
      btn.className = 'dock-icon-app open' + (isFocused ? ' focused' : '');
      btn.innerHTML = `<span class="store-app-badge" style="width:24px;height:24px;font-size:13px;border-radius:6px;">${meta.icon}</span><span class="dock-tip"></span>`;
      btn.querySelector('.store-app-badge').style.background = meta.color || '#38bdf8';
      btn.querySelector('.dock-tip').textContent = meta.name || w.title;
      btn.addEventListener('click', () => {
        closeAllPopovers();
        if (isFocused) window.AetherWM.minimize(focused.id);
        else {
          group.sort((a, b) => b.zIndex - a.zIndex);
          window.AetherWM.focus(group[0].id);
        }
      });
      nav.appendChild(btn);
    }
  }

  function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const shortDay = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const fullDate = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('top-clock', `${shortDay} · ${timeStr}`);
    setTxt('ambient-time', timeStr);
    setTxt('ambient-date', fullDate);
    setTxt('login-time', timeStr);
    setTxt('login-date', fullDate);
  }

  function populateStaticIcons() {
    const map = {
      'boot-mark': 'brand',
      'top-brand-ico': 'brand',
      'ambient-search-ico': 'search',
      'drawer-search-ico': 'search',
      'top-qc-btn': 'settings',
      'qc-sun-ico': 'sun',
    };
    for (const [id, iconName] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = ico(iconName);
    }
  }

  function init() {
    populateStaticIcons();
    applySettings();
    syncAccountUI();
    renderDesktopIcons();
    renderDockNav([]);
    renderQuickControls();
    updateClock();
    setInterval(updateClock, 15000);

    if (window.AetherVFS) {
      window.AetherVFS.onChange(renderDesktopIcons);
    }
    if (window.AetherApps.Store && window.AetherApps.Store.onChange) {
      window.AetherApps.Store.onChange(() => {
        renderDesktopIcons();
        renderDockNav(window.AetherWM.getWindows());
      });
    }

    window.AetherWM.onChange((wins) => {
      renderDockNav(wins);
      syncWorkspaceBar();
    });
    syncWorkspaceBar();

    const wsSwitcher = document.getElementById('ws-switcher');
    if (wsSwitcher) {
      wsSwitcher.querySelectorAll('.ws-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.AetherWM.setWorkspace(Number(btn.dataset.ws));
        });
      });
    }

    // Marquee selection on empty desktop (mouse/trackpad)
    const desktopEl = document.getElementById('desktop');
    const marqueeEl = document.getElementById('marquee-box');
    desktopEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.desktop-icon') || e.target.closest('.desktop-ambient-clock')) return;
      document.querySelectorAll('#desktop-icons .desktop-icon').forEach((d) => d.classList.remove('selected'));
      const sx = e.clientX;
      const sy = e.clientY;
      marqueeEl.classList.remove('hidden');
      marqueeEl.style.cssText = `left:${sx}px;top:${sy}px;width:0;height:0;`;

      function onMove(ev) {
        const x = Math.min(sx, ev.clientX);
        const y = Math.min(sy, ev.clientY);
        const w = Math.abs(ev.clientX - sx);
        const h = Math.abs(ev.clientY - sy);
        marqueeEl.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;

        const rect = { left: x, right: x + w, top: y, bottom: y + h };
        document.querySelectorAll('#desktop-icons .desktop-icon').forEach((ic) => {
          const r = ic.getBoundingClientRect();
          const hit = !(r.right < rect.left || r.left > rect.right || r.bottom < rect.top || r.top > rect.bottom);
          ic.classList.toggle('selected', hit);
        });
      }

      function onUp() {
        marqueeEl.classList.add('hidden');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    // Top bar & ambient triggers
    document.getElementById('top-launcher-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      togglePopover('app-drawer');
    });
    document.getElementById('ambient-search-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      togglePopover('app-drawer');
    });
    document.getElementById('top-qc-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      togglePopover('quick-controls');
    });
    document.getElementById('top-user-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      togglePopover('profile-menu');
    });
    document.getElementById('top-proxy-btn').addEventListener('click', () => launchApp('monitor'));

    // Drawer search
    const drawerSearch = document.getElementById('drawer-search');
    drawerSearch.addEventListener('input', () => renderDrawer(drawerSearch.value));
    drawerSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = document.querySelector('#drawer-grid .drawer-item');
        if (first) first.click();
      } else if (e.key === 'Escape') {
        closeAllPopovers();
      }
    });

    // Quick controls
    document.getElementById('qc-brightness').addEventListener('input', (e) => {
      updateSettings({ brightness: Number(e.target.value) });
    });
    document.getElementById('qc-open-settings').addEventListener('click', () => launchApp('settings'));

    // Profile menu
    document.getElementById('pm-account-btn').addEventListener('click', () => {
      closeAllPopovers();
      window.AetherApps.Settings.open('account');
    });
    document.getElementById('pm-lock-btn').addEventListener('click', lockScreen);
    document.getElementById('pm-reset-btn').addEventListener('click', resetAccount);

    // Desktop right-click menu
    const ctxMenu = document.getElementById('desktop-context-menu');
    desktopEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      closeAllPopovers('desktop-context-menu');
      ctxMenu.style.left = Math.min(e.clientX, window.innerWidth - 210) + 'px';
      ctxMenu.style.top = Math.min(e.clientY, window.innerHeight - 280) + 'px';
      ctxMenu.classList.remove('hidden');
    });
    ctxMenu.querySelectorAll('.ctx-item').forEach((item) => {
      item.addEventListener('click', () => {
        const action = item.dataset.action;
        closeAllPopovers();
        if (!action) return;
        if (action === 'vfs:new-folder') {
          const name = window.prompt('New folder name:', 'New Folder');
          if (name && name.trim()) window.AetherVFS.mkdir('/Desktop', name.trim());
        } else if (action === 'vfs:new-file') {
          const name = window.prompt('New file name:', 'note.txt');
          if (name && name.trim()) {
            const res = window.AetherVFS.writeFile('/Desktop', name.trim(), '');
            if (res.ok) window.AetherApps.Explorer.openFile(res.path, true);
          }
        } else if (action.startsWith('app:')) launchApp(action.slice(4));
        else if (action === 'wm:cascade') window.AetherWM.cascadeAll();
        else if (action === 'os:lock') lockScreen();
      });
    });

    // Click outside popovers
    window.addEventListener('pointerdown', (e) => {
      if (
        !e.target.closest('.ui-popover') &&
        !e.target.closest('#top-bar') &&
        !e.target.closest('#floating-dock') &&
        !e.target.closest('#ambient-search-btn')
      ) {
        closeAllPopovers();
      }
    });

    // Login screen interactions
    document.getElementById('login-btn').addEventListener('click', attemptUnlock);
    document.getElementById('login-pin').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') attemptUnlock();
    });
    document.getElementById('login-switch-btn').addEventListener('click', openOnboarding);

    // Global shortcuts
    window.addEventListener('keydown', (e) => {
      const onbOpen = !document.getElementById('onboarding-overlay').classList.contains('hidden');
      const loginOpen = !document.getElementById('login-screen').classList.contains('hidden');
      if (onbOpen) return;
      if (loginOpen) {
        if (e.key === 'Enter' && document.activeElement !== document.getElementById('login-pin')) {
          attemptUnlock();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePopover('app-drawer');
        return;
      }

      if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        window.AetherWM.setWorkspace(Number(e.key));
        return;
      }

      if (settings.panicEnabled && settings.panicKey && e.key.toLowerCase() === settings.panicKey.toLowerCase()) {
        window.location.href = settings.panicUrl || 'https://classroom.google.com';
      }
    });

    // Proxy telemetry polling
    async function pollStatus() {
      try {
        const res = await fetch('/os-api/system');
        const data = await res.json();
        lastProxyStats = data.stats || lastProxyStats;
        if (typeof data.shieldEnabled === 'boolean') shieldEnabled = data.shieldEnabled;
        document.getElementById('top-proxy-text').textContent = `Proxy (${lastProxyStats.totalRequests})`;
      } catch {
        document.getElementById('top-proxy-text').textContent = 'Offline';
      }
    }
    pollStatus();
    setInterval(pollStatus, 5000);

    // Boot splash -> First-Time Wizard or Lock Screen or Desktop
    const splash = document.getElementById('boot-splash');
    const finishBoot = () => {
      if (!splash || splash.dataset.done) return;
      splash.dataset.done = '1';
      splash.classList.add('fade-out');
      setTimeout(() => splash.remove(), 320);

      if (!hasStoredAccount()) {
        openOnboarding();
      } else if (settings.showLoginOnReturn !== false || getAccount().passcode) {
        lockScreen();
      }
    };
    splash.addEventListener('click', finishBoot);
    setTimeout(finishBoot, 550);
  }

  window.AetherOS = {
    getSettings,
    updateSettings,
    getAccount,
    saveAccount,
    resetAccount,
    toast,
    launchApp,
    lockScreen,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
