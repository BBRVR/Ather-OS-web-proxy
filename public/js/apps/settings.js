(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const THEMES = [
    { id: 'nordic-slate', name: 'Nordic Slate', bg: 'linear-gradient(135deg,#0d1526,#192942,#38bdf8)' },
    { id: 'warm-dusk', name: 'Warm Dusk', bg: 'linear-gradient(135deg,#1d1519,#3b2526,#f59e0b)' },
    { id: 'forest-pine', name: 'Forest Pine', bg: 'linear-gradient(135deg,#0d1917,#18332c,#34d399)' },
    { id: 'studio-daylight', name: 'Studio Daylight', bg: 'linear-gradient(135deg,#dbeafe,#94a3b8,#2563eb)' },
    { id: 'carbon-minimal', name: 'Carbon Minimal', bg: 'linear-gradient(135deg,#111317,#1e2128,#9ca3af)' },
  ];

  const AVATAR_COLORS = ['#38bdf8', '#f59e0b', '#34d399', '#60a5fa', '#a78bfa', '#fb7185'];

  function open(initialTab = 'account') {
    const win = window.AetherWM.open({
      appId: 'settings',
      title: 'Settings',
      iconName: 'settings',
      width: 740,
      height: 520,
      minWidth: 480,
      minHeight: 380,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="settings-shell">
        <div class="settings-nav">
          <button class="settings-nav-btn" data-tab="account">Account</button>
          <button class="settings-nav-btn" data-tab="appearance">Appearance</button>
          <button class="settings-nav-btn" data-tab="proxy">Proxy &amp; Search</button>
          <button class="settings-nav-btn" data-tab="privacy">Privacy</button>
          <div style="margin-top:auto;padding:8px 10px;font-size:11px;color:var(--text-muted);">AetherOS v2.1</div>
        </div>
        <div class="settings-content"></div>
      </div>
    `;

    const content = body.querySelector('.settings-content');
    let currentTab = initialTab;

    function render() {
      const s = window.AetherOS.getSettings();
      const acc = window.AetherOS.getAccount();

      body.querySelectorAll('.settings-nav-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === currentTab);
      });

      if (currentTab === 'account') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Account</h3>
            <p class="settings-sub">Manage your local AetherOS profile and lock screen preferences.</p>

            <div class="settings-card">
              <div class="settings-field">
                <label>Avatar Color</label>
                <div class="onb-colors" id="set-avatar-colors"></div>
              </div>
              <div class="settings-field">
                <label>Display Name</label>
                <input class="settings-input" id="acc-username" type="text" maxlength="24" />
              </div>
              <div class="settings-field">
                <label>Passcode (leave blank for 1-click unlock)</label>
                <input class="settings-input" id="acc-passcode" type="password" maxlength="20" placeholder="Optional passcode" />
              </div>
              <div class="settings-field">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" id="acc-boot-login" /> Ask to sign in when returning
                </label>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button class="os-btn primary" id="acc-save">Save Changes</button>
                <button class="os-btn" id="acc-lock-now">Lock Screen</button>
                <button class="os-btn danger" id="acc-reset">Switch / Reset Account</button>
              </div>
            </div>

            <div class="settings-card">
              <div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">Portable Workspace Backup (.aether.json)</div>
              <div class="settings-sub" style="margin-bottom:12px;">Move your account, Virtual Filesystem, bookmarks, notes, and Arcade saves between Chromebooks and iPads.</div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button class="os-btn" id="acc-export-backup">Export .aether.json</button>
                <button class="os-btn" id="acc-import-backup">Import .aether.json</button>
                <input type="file" id="acc-import-file" accept=".json,.aether.json,application/json" style="display:none;" />
              </div>
            </div>
          </div>
        `;

        const colWrap = content.querySelector('#set-avatar-colors');
        let chosenColor = acc.avatarColor || '#38bdf8';
        for (const c of AVATAR_COLORS) {
          const dot = document.createElement('button');
          dot.className = 'onb-color-dot' + (chosenColor === c ? ' active' : '');
          dot.style.background = c;
          dot.addEventListener('click', () => {
            chosenColor = c;
            colWrap.querySelectorAll('.onb-color-dot').forEach((d) => d.classList.toggle('active', d === dot));
          });
          colWrap.appendChild(dot);
        }

        const userIn = content.querySelector('#acc-username');
        const passIn = content.querySelector('#acc-passcode');
        const bootChk = content.querySelector('#acc-boot-login');
        userIn.value = acc.username || 'User';
        passIn.value = acc.passcode || '';
        bootChk.checked = s.showLoginOnReturn !== false;

        content.querySelector('#acc-save').addEventListener('click', () => {
          window.AetherOS.saveAccount({
            username: userIn.value.trim() || 'User',
            avatarColor: chosenColor,
            passcode: passIn.value.trim(),
          });
          window.AetherOS.updateSettings({ showLoginOnReturn: bootChk.checked });
          window.AetherOS.toast('Account updated');
        });

        content.querySelector('#acc-lock-now').addEventListener('click', () => {
          window.AetherOS.lockScreen();
        });

        content.querySelector('#acc-reset').addEventListener('click', () => {
          window.AetherOS.resetAccount();
        });

        const BACKUP_KEYS = {
          account: 'aether_os_account',
          settings: 'aether_os_settings',
          bookmarks: 'aether_os_bookmarks',
          notes: 'aether_os_notes',
          customGames: 'aether_os_custom_games',
          gameScores: 'aether_os_game_scores',
          gameFavs: 'aether_os_game_favs',
          installedWebApps: 'aether_os_installed_webapps',
          customWebApps: 'aether_os_custom_webapps',
          vfs: 'aether_os_vfs_v1',
        };

        content.querySelector('#acc-export-backup').addEventListener('click', () => {
          const payload = { version: 1, exportedAt: new Date().toISOString(), data: {} };
          for (const [k, lsKey] of Object.entries(BACKUP_KEYS)) {
            const raw = localStorage.getItem(lsKey);
            if (raw !== null) {
              try { payload.data[k] = JSON.parse(raw); } catch { payload.data[k] = raw; }
            }
          }
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `aether-backup-${new Date().toISOString().slice(0, 10)}.aether.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          window.AetherOS.toast('Exported portable .aether.json backup');
        });

        const importFileIn = content.querySelector('#acc-import-file');
        content.querySelector('#acc-import-backup').addEventListener('click', () => importFileIn.click());
        importFileIn.addEventListener('change', () => {
          const file = importFileIn.files && importFileIn.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || '{}'));
              const src = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
              let restored = 0;
              for (const [k, lsKey] of Object.entries(BACKUP_KEYS)) {
                if (src[k] !== undefined) {
                  localStorage.setItem(lsKey, typeof src[k] === 'string' ? src[k] : JSON.stringify(src[k]));
                  restored += 1;
                }
              }
              if (restored === 0) {
                window.AetherOS.toast('No valid AetherOS data found in file');
                return;
              }
              window.AetherOS.toast('Backup restored! Reloading AetherOS...');
              setTimeout(() => window.location.reload(), 650);
            } catch {
              window.AetherOS.toast('Invalid .aether.json backup file');
            }
          };
          reader.readAsText(file);
        });
      } else if (currentTab === 'appearance') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Appearance &amp; Performance</h3>
            <p class="settings-sub">Themes automatically adapt surfaces, borders, and accents across the whole OS.</p>

            <div class="settings-card">
              <div style="font-weight:700;font-size:13px;margin-bottom:10px;">Adaptive Theme</div>
              <div class="swatch-row" id="wp-row"></div>
            </div>

            <div class="settings-card">
              <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Chromebook &amp; Tablet Performance</div>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
                <input type="checkbox" id="set-perf-lite" />
                Enable Lite Mode (disables backdrop blur, animations, and heavy shadows)
              </label>
            </div>
          </div>
        `;
        const wpRow = content.querySelector('#wp-row');
        for (const t of THEMES) {
          const el = document.createElement('div');
          el.className = 'wallpaper-swatch' + (s.themeId === t.id ? ' active' : '');
          el.style.background = t.bg;
          el.textContent = t.name;
          el.addEventListener('click', () => {
            window.AetherOS.updateSettings({ themeId: t.id });
            render();
          });
          wpRow.appendChild(el);
        }
        const liteChk = content.querySelector('#set-perf-lite');
        liteChk.checked = Boolean(s.perfLite);
        liteChk.addEventListener('change', () => {
          window.AetherOS.updateSettings({ perfLite: liteChk.checked });
        });
      } else if (currentTab === 'proxy') {
        content.innerHTML = `
          <div class="settings-section">
            <h3>Proxy &amp; Search</h3>
            <p class="settings-sub">Control your default search engine and inspect or clear proxy session data.</p>

            <div class="settings-card">
              <div class="settings-field">
                <label>Default Search Engine</label>
                <select class="settings-select" id="set-search">
                  <option value="duckduckgo">DuckDuckGo</option>
                  <option value="google">Google</option>
                  <option value="brave">Brave Search</option>
                  <option value="bing">Bing</option>
                </select>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button class="os-btn" id="btn-open-mon">Open Task Manager</button>
                <button class="os-btn" id="btn-clear-cookies">Clear Proxy Cookies</button>
                <button class="os-btn danger" id="btn-clear-history">Clear Browser History</button>
              </div>
            </div>
          </div>
        `;
        const sel = content.querySelector('#set-search');
        sel.value = s.searchEngine || 'duckduckgo';
        sel.addEventListener('change', () => {
          window.AetherOS.updateSettings({ searchEngine: sel.value });
        });
        content.querySelector('#btn-open-mon').addEventListener('click', () => window.AetherApps.Monitor.open());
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
            <h3>Privacy</h3>
            <p class="settings-sub">Customize the browser tab title/icon and optional quick-exit key.</p>

            <div class="settings-card">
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

              <div class="settings-field" style="margin-top:16px;">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" id="set-panic-enabled" /> Enable Quick-Exit Panic Key
                </label>
              </div>
              <div class="settings-field">
                <label>Panic Key (e.g. F9 or Escape)</label>
                <input class="settings-input" id="set-panic-key" type="text" />
              </div>
              <div class="settings-field">
                <label>Redirect Destination URL</label>
                <input class="settings-input" id="set-panic-url" type="text" />
              </div>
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
