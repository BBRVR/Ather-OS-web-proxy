(function () {
  'use strict';

  const SETTINGS_KEY = 'aether_os_settings';
  const DEFAULT_SETTINGS = {
    wallpaper: 'aurora',
    theme: 'dark',
    accent: '#638dff',
    searchEngine: 'duckduckgo',
    cloak: 'none',
    customCloakTitle: '',
    panicEnabled: false,
    panicKey: 'F9',
    panicUrl: 'https://classroom.google.com',
  };

  const CLOAK_PRESETS = {
    none: {
      title: 'AetherOS — Web Proxy Desktop',
      icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%235b8cff'/%3E%3Cstop offset='100%25' stop-color='%23a259ff'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M32 14L48 48H39L32 32L25 48H16L32 14Z' fill='white'/%3E%3C/svg%3E",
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
    { id: 'browser', name: 'Aether Browser', icon: '&#x1F310;', launch: () => window.AetherApps.Browser.open() },
    { id: 'terminal', name: 'Terminal', icon: '&#x1F4BB;', launch: () => window.AetherApps.Terminal.open() },
    { id: 'monitor', name: 'Network Monitor', icon: '&#x1F4CA;', launch: () => window.AetherApps.Monitor.open() },
    { id: 'store', name: 'Web App Hub', icon: '&#x1F6CD;&#xFE0F;', launch: () => window.AetherApps.Store.open() },
    { id: 'notes', name: 'Notes', icon: '&#x1F4DD;', launch: () => window.AetherApps.Notes.open() },
    { id: 'settings', name: 'Settings', icon: '&#x2699;&#xFE0F;', launch: () => window.AetherApps.Settings.open() },
  ];

  let settings = loadSettings();

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
    } catch {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function applySettings() {
    const body = document.body;
    body.classList.remove('theme-dark', 'theme-light');
    body.classList.add(settings.theme === 'light' ? 'theme-light' : 'theme-dark');

    body.classList.remove(
      'wallpaper-aurora',
      'wallpaper-midnight',
      'wallpaper-sunset',
      'wallpaper-cyber',
      'wallpaper-obsidian'
    );
    body.classList.add('wallpaper-' + (settings.wallpaper || 'aurora'));
    document.documentElement.style.setProperty('--accent', settings.accent || '#638dff');

    // Tab cloak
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
  }

  function toast(msg) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'os-toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function launchApp(appId) {
    const app = APPS.find((a) => a.id === appId);
    if (app) app.launch();
  }

  function handleDockClick(appId) {
    const existing = window.AetherWM.getWindows().filter((w) => w.appId === appId);
    if (existing.length === 0) {
      launchApp(appId);
      return;
    }
    const focused = window.AetherWM.getFocused();
    if (focused && focused.appId === appId && !focused.minimized) {
      window.AetherWM.minimize(focused.id);
    } else {
      existing.sort((a, b) => b.zIndex - a.zIndex);
      window.AetherWM.focus(existing[0].id);
    }
  }

  function renderDesktopIcons() {
    const grid = document.getElementById('desktop-icons');
    grid.innerHTML = '';
    for (const app of APPS) {
      const iconEl = document.createElement('div');
      iconEl.className = 'desktop-icon';
      iconEl.innerHTML = `
        <div class="desktop-icon-glyph">${app.icon}</div>
        <div class="desktop-icon-label"></div>
      `;
      iconEl.querySelector('.desktop-icon-label').textContent = app.name;
      iconEl.addEventListener('click', (e) => {
        e.stopPropagation();
        grid.querySelectorAll('.desktop-icon').forEach((d) => d.classList.remove('selected'));
        iconEl.classList.add('selected');
      });
      iconEl.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        launchApp(app.id);
      });
      grid.appendChild(iconEl);
    }

    document.getElementById('desktop').addEventListener('click', () => {
      grid.querySelectorAll('.desktop-icon').forEach((d) => d.classList.remove('selected'));
    });
  }

  function renderDock(openWindows = []) {
    const dock = document.getElementById('dock');
    dock.innerHTML = '';
    const activeIds = new Set(openWindows.map((w) => w.appId));

    APPS.forEach((app, idx) => {
      if (idx === 5) {
        const sep = document.createElement('div');
        sep.className = 'dock-sep';
        dock.appendChild(sep);
      }
      const btn = document.createElement('button');
      btn.className = 'dock-item' + (activeIds.has(app.id) ? ' active' : '');
      btn.innerHTML = `
        <span>${app.icon}</span>
        <span class="dock-tooltip"></span>
      `;
      btn.querySelector('.dock-tooltip').textContent = app.name;
      btn.addEventListener('click', () => handleDockClick(app.id));
      dock.appendChild(btn);
    });
  }

  function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    const topClock = document.getElementById('topbar-clock');
    const lockTime = document.getElementById('lock-time');
    const lockDate = document.getElementById('lock-date');
    if (topClock) topClock.textContent = timeStr;
    if (lockTime) lockTime.textContent = timeStr;
    if (lockDate) lockDate.textContent = dateStr;
  }

  // Menus & Actions
  function closeMenus() {
    document.getElementById('os-menu').classList.add('hidden');
    document.getElementById('desktop-context-menu').classList.add('hidden');
  }

  async function runMenuAction(action) {
    closeMenus();
    if (!action) return;
    if (action.startsWith('app:')) {
      launchApp(action.slice(4));
    } else if (action === 'wm:cascade') {
      window.AetherWM.cascadeAll();
    } else if (action === 'proxy:clear-cookies') {
      await fetch('/os-api/cookies/clear', { method: 'POST' });
      toast('Proxy cookies cleared');
    } else if (action === 'os:lock') {
      document.getElementById('lock-screen').classList.remove('hidden');
    } else if (action === 'os:cycle-wallpaper') {
      const order = ['aurora', 'midnight', 'sunset', 'cyber', 'obsidian'];
      const next = order[(order.indexOf(settings.wallpaper) + 1) % order.length];
      updateSettings({ wallpaper: next });
      toast(`Wallpaper: ${next}`);
    }
  }

  // Spotlight
  const spotlight = document.getElementById('spotlight');
  const spotlightInput = document.getElementById('spotlight-input');
  const spotlightResults = document.getElementById('spotlight-results');

  function openSpotlight() {
    spotlight.classList.remove('hidden');
    spotlightInput.value = '';
    renderSpotlight('');
    spotlightInput.focus();
  }

  function closeSpotlight() {
    spotlight.classList.add('hidden');
  }

  function renderSpotlight(query) {
    const q = query.trim().toLowerCase();
    spotlightResults.innerHTML = '';

    const items = [];
    for (const app of APPS) {
      if (!q || app.name.toLowerCase().includes(q) || app.id.includes(q)) {
        items.push({
          icon: app.icon,
          title: app.name,
          sub: 'Application',
          run: () => launchApp(app.id),
        });
      }
    }

    if (query.trim()) {
      const looksLikeUrl = /^https?:\/\//i.test(query.trim()) || /^[^\s]+\.[^\s]{2,}/.test(query.trim());
      items.push({
        icon: '&#x1F310;',
        title: looksLikeUrl ? `Browse ${query.trim()}` : `Search web for "${query.trim()}"`,
        sub: 'Open in Aether Browser',
        run: () => window.AetherApps.Browser.openUrlInBrowser(query.trim()),
      });
    }

    items.forEach((item, idx) => {
      const el = document.createElement('div');
      el.className = 'spotlight-item' + (idx === 0 ? ' active' : '');
      el.innerHTML = `
        <div class="spotlight-item-left">
          <span style="font-size:20px;">${item.icon}</span>
          <div>
            <div style="font-weight:600;font-size:13.5px;"></div>
            <div class="spotlight-item-sub"></div>
          </div>
        </div>
        <span style="font-size:11px;color:var(--text-muted);">Enter</span>
      `;
      el.querySelectorAll('div')[2].textContent = item.title;
      el.querySelector('.spotlight-item-sub').textContent = item.sub;
      el.addEventListener('click', () => {
        closeSpotlight();
        item.run();
      });
      spotlightResults.appendChild(el);
    });
  }

  function init() {
    applySettings();
    renderDesktopIcons();
    renderDock([]);
    updateClock();
    setInterval(updateClock, 15000);

    // Sync active app label and dock indicators
    window.AetherWM.onChange((wins) => {
      renderDock(wins);
      const focused = window.AetherWM.getFocused();
      document.getElementById('active-app-label').textContent = focused ? focused.title : 'Desktop';
    });

    // OS Menu button
    const osMenuBtn = document.getElementById('os-menu-btn');
    const osMenu = document.getElementById('os-menu');
    osMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('desktop-context-menu').classList.add('hidden');
      osMenu.style.left = '12px';
      osMenu.style.top = '42px';
      osMenu.classList.toggle('hidden');
    });

    // Desktop right-click context menu
    const desktopCtx = document.getElementById('desktop-context-menu');
    document.getElementById('desktop').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      osMenu.classList.add('hidden');
      desktopCtx.style.left = Math.min(e.clientX, window.innerWidth - 220) + 'px';
      desktopCtx.style.top = Math.min(e.clientY, window.innerHeight - 240) + 'px';
      desktopCtx.classList.remove('hidden');
    });

    document.querySelectorAll('.context-menu .menu-item').forEach((item) => {
      item.addEventListener('click', () => runMenuAction(item.dataset.action));
    });

    window.addEventListener('click', closeMenus);

    // Lock screen
    const lockScreen = document.getElementById('lock-screen');
    document.getElementById('lock-btn').addEventListener('click', () => {
      lockScreen.classList.remove('hidden');
    });
    document.getElementById('unlock-btn').addEventListener('click', () => {
      lockScreen.classList.add('hidden');
    });

    // Spotlight events
    document.getElementById('spotlight-trigger').addEventListener('click', openSpotlight);
    spotlight.querySelector('.spotlight-backdrop').addEventListener('click', closeSpotlight);
    spotlightInput.addEventListener('input', () => renderSpotlight(spotlightInput.value));
    spotlightInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSpotlight();
      } else if (e.key === 'Enter') {
        const first = spotlightResults.querySelector('.spotlight-item');
        if (first) first.click();
      }
    });

    // Global keyboard shortcuts (Spotlight + Panic Key + Lock Enter)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (spotlight.classList.contains('hidden')) openSpotlight();
        else closeSpotlight();
        return;
      }

      if (!lockScreen.classList.contains('hidden') && e.key === 'Enter') {
        lockScreen.classList.add('hidden');
        return;
      }

      if (settings.panicEnabled && settings.panicKey && e.key.toLowerCase() === settings.panicKey.toLowerCase()) {
        window.location.href = settings.panicUrl || 'https://classroom.google.com';
      }
    });

    // Live proxy status indicator
    async function pollStatus() {
      try {
        const res = await fetch('/os-api/system');
        const data = await res.json();
        document.getElementById('proxy-status-text').textContent = `Proxy Online (${data.stats.totalRequests})`;
      } catch {
        document.getElementById('proxy-status-text').textContent = 'Proxy Offline';
      }
    }
    pollStatus();
    setInterval(pollStatus, 5000);

    // Boot splash dismissal
    const splash = document.getElementById('boot-splash');
    const dismissSplash = () => {
      splash.classList.add('fade-out');
      setTimeout(() => splash.remove(), 460);
    };
    splash.addEventListener('click', dismissSplash);
    setTimeout(dismissSplash, 850);

    // Launch welcome browser window
    window.AetherApps.Browser.open();
  }

  window.AetherOS = {
    getSettings,
    updateSettings,
    toast,
    launchApp,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
