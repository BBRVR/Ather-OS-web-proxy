(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const CUSTOM_APPS_KEY = 'aether_os_custom_webapps';

  const BUILTIN_WEB_APPS = [
    { name: 'Wikipedia', category: 'Knowledge', url: 'https://en.wikipedia.org', icon: '&#x1F4DA;' },
    { name: 'DuckDuckGo', category: 'Search', url: 'https://duckduckgo.com', icon: '&#x1F986;' },
    { name: 'Hacker News', category: 'Tech & Dev', url: 'https://news.ycombinator.com', icon: '&#x1F4F0;' },
    { name: 'MDN Web Docs', category: 'Tech & Dev', url: 'https://developer.mozilla.org', icon: '&#x1F9E0;' },
    { name: 'GitHub', category: 'Tech & Dev', url: 'https://github.com', icon: '&#x1F419;' },
    { name: 'Archive.org', category: 'Knowledge', url: 'https://archive.org', icon: '&#x1F3DB;&#xFE0F;' },
    { name: 'Wiktionary', category: 'Knowledge', url: 'https://en.wiktionary.org', icon: '&#x1F4D6;' },
    { name: 'Example.com', category: 'Utilities', url: 'https://example.com', icon: '&#x1F310;' },
  ];

  function getCustomApps() {
    try {
      const raw = localStorage.getItem(CUSTOM_APPS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCustomApps(list) {
    try {
      localStorage.setItem(CUSTOM_APPS_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  function open() {
    const win = window.AetherWM.open({
      appId: 'store',
      title: 'Web App Hub',
      icon: '&#x1F6CD;&#xFE0F;',
      width: 740,
      height: 510,
      minWidth: 460,
      minHeight: 340,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="store-shell">
        <div class="store-add-form">
          <input class="settings-input" id="store-name" type="text" placeholder="App Name (e.g. Lobsters)" style="max-width:170px;" />
          <input class="settings-input" id="store-url" type="text" placeholder="https://lobste.rs" style="flex:1;min-width:190px;" />
          <button class="os-btn primary" id="store-add-btn">+ Add Web App</button>
        </div>
        <div class="store-grid"></div>
      </div>
    `;

    const grid = body.querySelector('.store-grid');
    const nameIn = body.querySelector('#store-name');
    const urlIn = body.querySelector('#store-url');

    function render() {
      const allApps = BUILTIN_WEB_APPS.concat(getCustomApps());
      grid.innerHTML = '';
      allApps.forEach((app, idx) => {
        const card = document.createElement('div');
        card.className = 'store-card';
        const isCustom = idx >= BUILTIN_WEB_APPS.length;
        card.innerHTML = `
          <div class="store-card-head">
            <div class="store-card-icon">${app.icon || '&#x1F310;'}</div>
            <div>
              <div style="font-weight:700;font-size:13.5px;"></div>
              <div class="store-card-cat"></div>
            </div>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
          <div style="display:flex;gap:6px;margin-top:auto;">
            <button class="os-btn primary" style="flex:1;">Launch</button>
            ${isCustom ? '<button class="os-btn danger">Remove</button>' : ''}
          </div>
        `;
        card.querySelectorAll('div')[3].textContent = app.name;
        card.querySelector('.store-card-cat').textContent = app.category || 'Custom';
        card.querySelectorAll('div')[5].textContent = app.url;

        const btns = card.querySelectorAll('button');
        btns[0].addEventListener('click', () => {
          window.AetherApps.Browser.openUrlInBrowser(app.url);
        });
        if (isCustom && btns[1]) {
          btns[1].addEventListener('click', () => {
            const customIdx = idx - BUILTIN_WEB_APPS.length;
            const list = getCustomApps();
            list.splice(customIdx, 1);
            saveCustomApps(list);
            render();
          });
        }
        grid.appendChild(card);
      });
    }

    body.querySelector('#store-add-btn').addEventListener('click', () => {
      const name = nameIn.value.trim();
      let url = urlIn.value.trim();
      if (!name || !url) return;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      const list = getCustomApps();
      list.push({ name, url, category: 'Custom', icon: '&#x2B50;' });
      saveCustomApps(list);
      nameIn.value = '';
      urlIn.value = '';
      render();
    });

    render();
    return win;
  }

  window.AetherApps.Store = { open };
})();
