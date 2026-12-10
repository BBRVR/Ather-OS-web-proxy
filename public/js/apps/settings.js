(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const WALLPAPERS = [
    { id: 'aurora', name: 'Aurora', bg: 'linear-gradient(135deg,#25438a,#7136b8)' },
    { id: 'midnight', name: 'Midnight', bg: 'linear-gradient(135deg,#0f172a,#1e3a8a)' },
    { id: 'sunset', name: 'Sunset', bg: 'linear-gradient(135deg,#9a3412,#9d174d)' },
    { id: 'cyber', name: 'Cyber', bg: 'linear-gradient(135deg,#065f46,#0e7490)' },
    { id: 'obsidian', name: 'Obsidian', bg: 'linear-gradient(135deg,#18181b,#334155)' },
  ];

  const ACCENTS = ['#638dff', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#06b6d4'];

  function open() {
    const win = window.AetherWM.open({
      appId: 'settings',
      title: 'System Settings',
      icon: '&#x2699;&#xFE0F;',
      width: 680,
      height: 480,
      minWidth: 460,
      minHeight: 340,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="settings-shell">
        <div class="settings-nav">
          <button class="settings-nav-btn active" data-tab="appearance">&#x1F3A8; Appearance</button>
          <button class="settings-nav-btn" data-tab="proxy">&#x1F310; Browser & Proxy</button>
          <button class="settings-nav-btn" data-tab="privacy">&#x1F6E1;&#xFE0F; Privacy & Cloak</button>
        </div>
        <div class="settings-content"></div>
      </div>
    `;

    const content = body.querySelector('.settings-content');
    let currentTab = 'appearance';

    function render() {
      const s = window.AetherOS.getSettings();
      body.querySelectorAll('.settings-nav-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === currentTab);
      });

      if (currentTab === 'appearance') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Wallpaper</h3>
            <div class="swatch-row" id="wp-row"></div>
            <h3>Accent Color</h3>
            <div class="swatch-row" id="accent-row"></div>
            <h3>Glass Theme</h3>
            <div style="display:flex;gap:10px;">
              <button class="os-btn ${s.theme === 'dark' ? 'primary' : ''}" data-theme="dark">Dark Glass</button>
              <button class="os-btn ${s.theme === 'light' ? 'primary' : ''}" data-theme="light">Light Glass</button>
            </div>
          </div>
        `;
        const wpRow = content.querySelector('#wp-row');
        for (const wp of WALLPAPERS) {
          const el = document.createElement('div');
          el.className = 'wallpaper-swatch' + (s.wallpaper === wp.id ? ' active' : '');
          el.style.background = wp.bg;
          el.textContent = wp.name;
          el.addEventListener('click', () => {
            window.AetherOS.updateSettings({ wallpaper: wp.id });
            render();
          });
          wpRow.appendChild(el);
        }

        const accRow = content.querySelector('#accent-row');
        for (const c of ACCENTS) {
          const dot = document.createElement('button');
          dot.className = 'color-dot' + (s.accent === c ? ' active' : '');
          dot.style.background = c;
          dot.addEventListener('click', () => {
            window.AetherOS.updateSettings({ accent: c });
            render();
          });
          accRow.appendChild(dot);
        }

        content.querySelectorAll('[data-theme]').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.AetherOS.updateSettings({ theme: btn.dataset.theme });
            render();
          });
        });
      } else if (currentTab === 'proxy') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Browser & Proxy</h3>
            <div class="settings-field">
              <label>Default Search Engine</label>
              <select class="settings-select" id="set-search">
                <option value="duckduckgo">DuckDuckGo</option>
                <option value="google">Google</option>
                <option value="bing">Bing</option>
                <option value="brave">Brave Search</option>
              </select>
            </div>
            <div style="display:flex;gap:10px;margin-top:16px;">
              <button class="os-btn" id="btn-clear-cookies">Clear Proxy Cookies</button>
              <button class="os-btn danger" id="btn-clear-history">Clear Browser History</button>
            </div>
          </div>
        `;
        const sel = content.querySelector('#set-search');
        sel.value = s.searchEngine || 'duckduckgo';
        sel.addEventListener('change', () => {
          window.AetherOS.updateSettings({ searchEngine: sel.value });
        });
        content.querySelector('#btn-clear-cookies').addEventListener('click', async () => {
          await fetch('/os-api/cookies/clear', { method: 'POST' });
          window.AetherOS.toast('Proxy cookies cleared');
        });
        content.querySelector('#btn-clear-history').addEventListener('click', () => {
          localStorage.removeItem('aether_os_history');
          window.AetherOS.toast('Browser history cleared');
        });
      } else if (currentTab === 'privacy') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Tab Cloak</h3>
            <div class="settings-field">
              <label>Tab Disguise Preset</label>
              <select class="settings-select" id="set-cloak">
                <option value="none">AetherOS (Default)</option>
                <option value="docs">Google Docs</option>
                <option value="canvas">Canvas Dashboard</option>
                <option value="wiki">Wikipedia</option>
                <option value="custom">Custom Title</option>
              </select>
            </div>
            <div class="settings-field" id="custom-title-wrap">
              <label>Custom Tab Title</label>
              <input class="settings-input" id="set-custom-title" type="text" placeholder="My Research Document" />
            </div>

            <h3 style="margin-top:22px;">Panic Key</h3>
            <div class="settings-field">
              <label>
                <input type="checkbox" id="set-panic-enabled" /> Enable Panic Key Redirect
              </label>
            </div>
            <div class="settings-field">
              <label>Key (e.g. F9, \` or Escape)</label>
              <input class="settings-input" id="set-panic-key" type="text" />
            </div>
            <div class="settings-field">
              <label>Redirect Destination URL</label>
              <input class="settings-input" id="set-panic-url" type="text" />
            </div>
          </div>
        `;

        const cloakSel = content.querySelector('#set-cloak');
        const customWrap = content.querySelector('#custom-title-wrap');
        const customInput = content.querySelector('#set-custom-title');
        const panicEnabled = content.querySelector('#set-panic-enabled');
        const panicKey = content.querySelector('#set-panic-key');
        const panicUrl = content.querySelector('#set-panic-url');

        cloakSel.value = s.cloak || 'none';
        customInput.value = s.customCloakTitle || '';
        customWrap.style.display = cloakSel.value === 'custom' ? 'block' : 'none';
        panicEnabled.checked = Boolean(s.panicEnabled);
        panicKey.value = s.panicKey || 'F9';
        panicUrl.value = s.panicUrl || 'https://classroom.google.com';

        cloakSel.addEventListener('change', () => {
          customWrap.style.display = cloakSel.value === 'custom' ? 'block' : 'none';
          window.AetherOS.updateSettings({ cloak: cloakSel.value });
        });
        customInput.addEventListener('input', () => {
          window.AetherOS.updateSettings({ customCloakTitle: customInput.value });
        });
        panicEnabled.addEventListener('change', () => {
          window.AetherOS.updateSettings({ panicEnabled: panicEnabled.checked });
        });
        panicKey.addEventListener('input', () => {
          window.AetherOS.updateSettings({ panicKey: panicKey.value });
        });
        panicUrl.addEventListener('input', () => {
          window.AetherOS.updateSettings({ panicUrl: panicUrl.value });
        });
      }
    }

    body.querySelectorAll('.settings-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentTab = btn.dataset.tab;
        render();
      });
    });

    render();
    return win;
  }

  window.AetherApps.Settings = { open };
})();
