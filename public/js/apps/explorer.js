(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  function ico(name) {
    return window.AetherIcons ? window.AetherIcons.get(name) : '';
  }

  function formatSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function iconForEntry(entry) {
    if (entry.type === 'dir') {
      if (entry.name === 'Desktop') return 'folderBlue';
      if (entry.name === 'Games') return 'folderGreen';
      if (entry.name === 'Projects') return 'folderPurple';
      return 'folderYellow';
    }
    const lower = entry.name.toLowerCase();
    if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'htmlFile';
    if (lower.endsWith('.js') || lower.endsWith('.json') || lower.endsWith('.css')) return 'codeFile';
    return 'fileNote';
  }

  function openEditor(filePath) {
    const VFS = window.AetherVFS;
    const node = VFS.get(filePath);
    if (!node || node.type !== 'file') return null;

    const win = window.AetherWM.open({
      appId: 'editor',
      title: `${node.name} — Editor`,
      iconName: 'fileNote',
      width: 720,
      height: 500,
      minWidth: 420,
      minHeight: 300,
    });

    const body = win.bodyEl;
    const isHtml = /\.(html|htm)$/i.test(node.name);
    body.innerHTML = `
      <div class="editor-shell">
        <div class="editor-toolbar">
          <span class="editor-path"></span>
          <div style="display:flex;gap:6px;align-items:center;">
            ${isHtml ? '<button class="os-btn" id="ed-preview">Preview HTML</button>' : ''}
            <button class="os-btn primary" id="ed-save">Save (Ctrl+S)</button>
          </div>
        </div>
        <textarea class="editor-textarea" spellcheck="false"></textarea>
        <div class="editor-status" id="ed-status">Saved</div>
      </div>
    `;

    const pathEl = body.querySelector('.editor-path');
    const ta = body.querySelector('.editor-textarea');
    const statusEl = body.querySelector('#ed-status');
    pathEl.textContent = filePath;
    ta.value = node.content || '';

    function updateCounts(dirty) {
      const lines = ta.value.split('\n').length;
      statusEl.textContent = `${dirty ? 'Unsaved changes' : 'Saved'}  •  ${lines} lines  •  ${ta.value.length} chars`;
    }

    function save() {
      const dir = VFS.parentPath(filePath);
      const name = VFS.baseName(filePath);
      const res = VFS.writeFile(dir, name, ta.value);
      if (res.ok) {
        updateCounts(false);
        if (window.AetherOS) window.AetherOS.toast(`Saved ${name}`);
      }
    }

    ta.addEventListener('input', () => updateCounts(true));
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    });
    body.querySelector('#ed-save').addEventListener('click', save);

    const prevBtn = body.querySelector('#ed-preview');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        save();
        openHtmlPreview(filePath);
      });
    }

    updateCounts(false);
    setTimeout(() => ta.focus(), 30);
    return win;
  }

  function openHtmlPreview(filePath) {
    const VFS = window.AetherVFS;
    const node = VFS.get(filePath);
    if (!node || node.type !== 'file') return null;

    const win = window.AetherWM.open({
      appId: 'preview',
      title: `${node.name} — Preview`,
      iconName: 'htmlFile',
      width: 820,
      height: 540,
      minWidth: 420,
      minHeight: 300,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="editor-shell">
        <div class="editor-toolbar">
          <span class="editor-path"></span>
          <div style="display:flex;gap:6px;">
            <button class="os-btn" id="pv-edit">Edit Source</button>
            <button class="os-btn" id="pv-reload">Reload</button>
          </div>
        </div>
        <div style="flex:1;position:relative;min-height:0;">
          <iframe class="browser-frame" sandbox="allow-scripts allow-forms"></iframe>
        </div>
      </div>
    `;

    body.querySelector('.editor-path').textContent = filePath;
    const frame = body.querySelector('iframe');
    function render() {
      const latest = VFS.get(filePath);
      frame.srcdoc = latest ? latest.content : '<p>File not found.</p>';
    }
    body.querySelector('#pv-edit').addEventListener('click', () => openEditor(filePath));
    body.querySelector('#pv-reload').addEventListener('click', render);
    render();
    return win;
  }

  function openFile(filePath, forceEdit = false) {
    const VFS = window.AetherVFS;
    const node = VFS.get(filePath);
    if (!node) return null;
    if (node.type === 'dir') return open(filePath);
    if (!forceEdit && /\.(html|htm)$/i.test(node.name)) {
      return openHtmlPreview(filePath);
    }
    return openEditor(filePath);
  }

  function downloadToPc(filePath) {
    const node = window.AetherVFS.get(filePath);
    if (!node || node.type !== 'file') return;
    const blob = new Blob([node.content || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = node.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const SIDEBAR_FOLDERS = [
    { path: '/Desktop', label: 'Desktop', icon: 'folderBlue' },
    { path: '/Documents', label: 'Documents', icon: 'folderYellow' },
    { path: '/Projects', label: 'Projects', icon: 'folderPurple' },
    { path: '/Downloads', label: 'Downloads', icon: 'folderYellow' },
    { path: '/Games', label: 'Games', icon: 'folderGreen' },
    { path: '/Trash', label: 'Trash', icon: 'folderYellow' },
  ];

  const GAME_SHORTCUTS = [
    { id: 'web-polytrack', name: 'PolyTrack.url' },
    { id: 'web-slowroads', name: 'Slow Roads.url' },
    { id: 'web-krunker', name: 'Krunker.url' },
    { id: 'web-tetrio', name: 'TETR.IO.url' },
    { id: 'web-shellshock', name: 'Shell Shockers.url' },
    { id: 'slope', name: 'Neon Slope.game' },
  ];

  function open(initialPath = '/Desktop') {
    const VFS = window.AetherVFS;
    const win = window.AetherWM.open({
      appId: 'explorer',
      title: 'File Explorer',
      iconName: 'explorer',
      width: 880,
      height: 560,
      minWidth: 520,
      minHeight: 360,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="explorer-shell">
        <div class="explorer-toolbar">
          <button class="os-btn" id="exp-back" title="Back">&#x2190;</button>
          <button class="os-btn" id="exp-fwd" title="Forward">&#x2192;</button>
          <button class="os-btn" id="exp-up" title="Up">&#x2191;</button>
          <div class="explorer-crumb" id="exp-crumb"></div>
          <input class="explorer-search" id="exp-search" type="text" placeholder="Filter files..." />
        </div>
        <div class="explorer-actions-bar">
          <button class="os-btn" id="exp-new-folder">+ Folder</button>
          <button class="os-btn" id="exp-new-file">+ File</button>
          <button class="os-btn" id="exp-upload">Upload</button>
          <input type="file" id="exp-file-input" class="hidden" multiple />
          <button class="os-btn danger hidden" id="exp-empty-trash">Empty Trash</button>
          <div style="flex:1;"></div>
          <button class="os-btn" id="exp-view-toggle">View: Grid</button>
        </div>
        <div class="explorer-body">
          <div class="explorer-nav" id="exp-nav"></div>
          <div class="explorer-main" id="exp-main"></div>
        </div>
        <div class="explorer-status" id="exp-status">0 items</div>
        <div class="ui-popover ctx-menu hidden" id="exp-ctx"></div>
      </div>
    `;

    const navEl = body.querySelector('#exp-nav');
    const crumbEl = body.querySelector('#exp-crumb');
    const searchEl = body.querySelector('#exp-search');
    const mainEl = body.querySelector('#exp-main');
    const statusEl = body.querySelector('#exp-status');
    const ctxEl = body.querySelector('#exp-ctx');
    const emptyTrashBtn = body.querySelector('#exp-empty-trash');
    const viewToggleBtn = body.querySelector('#exp-view-toggle');
    const fileInput = body.querySelector('#exp-file-input');

    const history = [VFS.normalizePath(initialPath)];
    let histIdx = 0;
    let viewMode = 'grid'; // grid | list
    let selectedPath = null;

    function curPath() {
      return history[histIdx];
    }

    function navigate(nextPath, pushHist = true) {
      const norm = VFS.normalizePath(nextPath);
      const node = VFS.get(norm);
      if (!node || node.type !== 'dir') return;
      if (pushHist && norm !== curPath()) {
        history.splice(histIdx + 1);
        history.push(norm);
        histIdx = history.length - 1;
      }
      selectedPath = null;
      render();
    }

    function renderSidebar() {
      navEl.innerHTML = '';
      for (const f of SIDEBAR_FOLDERS) {
        const btn = document.createElement('button');
        btn.className = 'explorer-nav-btn' + (curPath() === f.path ? ' active' : '');
        btn.innerHTML = `${ico(f.icon)}<span></span>`;
        btn.querySelector('span').textContent = f.label;
        btn.addEventListener('click', () => navigate(f.path));
        navEl.appendChild(btn);
      }

      const usage = document.createElement('div');
      usage.style.cssText = 'margin-top:auto;padding:8px 10px;font-size:11px;color:var(--text-muted);';
      usage.textContent = `VFS Used: ${formatSize(VFS.getUsageBytes())}`;
      navEl.appendChild(usage);
    }

    function renderBreadcrumbs() {
      const path = curPath();
      const parts = path.split('/').filter(Boolean);
      crumbEl.innerHTML = '';

      const rootBtn = document.createElement('button');
      rootBtn.className = 'crumb-seg';
      rootBtn.textContent = 'aether:';
      rootBtn.addEventListener('click', () => navigate('/'));
      crumbEl.appendChild(rootBtn);

      let accum = '';
      for (const p of parts) {
        accum += '/' + p;
        const target = accum;
        const sep = document.createElement('span');
        sep.textContent = ' / ';
        sep.style.color = 'var(--text-muted)';
        crumbEl.appendChild(sep);

        const segBtn = document.createElement('button');
        segBtn.className = 'crumb-seg';
        segBtn.textContent = p;
        segBtn.addEventListener('click', () => navigate(target));
        crumbEl.appendChild(segBtn);
      }
    }

    function showContextMenu(x, y, entry) {
      ctxEl.innerHTML = '';
      const inTrash = curPath() === '/Trash';
      const actions = [];

      if (inTrash) {
        actions.push({ label: 'Restore', run: () => VFS.restoreFromTrash(entry.name) });
        actions.push({ label: 'Delete Permanently', run: () => VFS.remove(entry.path) });
      } else {
        actions.push({
          label: 'Open',
          run: () => (entry.type === 'dir' ? navigate(entry.path) : openFile(entry.path, false)),
        });
        if (entry.type === 'file') {
          actions.push({ label: 'Edit in Text Editor', run: () => openFile(entry.path, true) });
          actions.push({ label: 'Download to PC', run: () => downloadToPc(entry.path) });
        }
        actions.push({
          label: 'Rename',
          run: () => {
            const next = window.prompt('Rename item:', entry.name);
            if (next && next.trim()) VFS.rename(entry.path, next.trim());
          },
        });
        actions.push({ label: 'Move to Trash', run: () => VFS.remove(entry.path) });
      }

      for (const act of actions) {
        const div = document.createElement('div');
        div.className = 'ctx-item';
        div.textContent = act.label;
        div.addEventListener('click', () => {
          ctxEl.classList.add('hidden');
          act.run();
        });
        ctxEl.appendChild(div);
      }

      const rect = body.getBoundingClientRect();
      ctxEl.style.left = Math.min(x, rect.right - 180) + 'px';
      ctxEl.style.top = Math.min(y, rect.bottom - 160) + 'px';
      ctxEl.classList.remove('hidden');
    }

    function render() {
      const path = curPath();
      window.AetherWM.setTitle(win.id, `${path === '/' ? 'Root' : VFS.baseName(path)} — File Explorer`);
      emptyTrashBtn.classList.toggle('hidden', path !== '/Trash');

      renderSidebar();
      renderBreadcrumbs();

      const q = searchEl.value.trim().toLowerCase();
      let entries = VFS.list(path).filter((e) => !q || e.name.toLowerCase().includes(q));

      mainEl.className = 'explorer-main' + (viewMode === 'list' ? ' list-view' : '');
      mainEl.innerHTML = '';

      // Add playable game shortcuts inside /Games
      if (path === '/Games') {
        for (const g of GAME_SHORTCUTS) {
          if (q && !g.name.toLowerCase().includes(q)) continue;
          const el = document.createElement('div');
          el.className = 'explorer-item';
          el.innerHTML = `<div class="explorer-item-icon">${ico('fileGame')}</div><div class="explorer-item-name"></div>`;
          el.querySelector('.explorer-item-name').textContent = g.name;
          el.addEventListener('dblclick', () => window.AetherApps.Games.open(g.id));
          mainEl.appendChild(el);
        }
      }

      for (const entry of entries) {
        const el = document.createElement('div');
        el.className = 'explorer-item' + (selectedPath === entry.path ? ' selected' : '');
        const metaText = entry.type === 'dir' ? `${entry.size} items` : formatSize(entry.size);
        el.innerHTML = `
          <div class="explorer-item-icon">${ico(iconForEntry(entry))}</div>
          <div class="explorer-item-name"></div>
          ${viewMode === 'list' ? `<div class="explorer-item-meta">${metaText}</div>` : ''}
        `;
        el.querySelector('.explorer-item-name').textContent = entry.name;

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedPath = entry.path;
          mainEl.querySelectorAll('.explorer-item').forEach((x) => x.classList.remove('selected'));
          el.classList.add('selected');
        });

        el.addEventListener('dblclick', () => {
          if (entry.type === 'dir') navigate(entry.path);
          else openFile(entry.path, false);
        });

        el.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          showContextMenu(e.clientX, e.clientY, entry);
        });

        mainEl.appendChild(el);
      }

      const count = entries.length + (path === '/Games' ? GAME_SHORTCUTS.length : 0);
      statusEl.textContent = `${count} item${count === 1 ? '' : 's'}  •  ${path}  •  Double-click to open, right-click for actions`;
    }

    body.querySelector('#exp-back').addEventListener('click', () => {
      if (histIdx > 0) {
        histIdx--;
        render();
      }
    });
    body.querySelector('#exp-fwd').addEventListener('click', () => {
      if (histIdx < history.length - 1) {
        histIdx++;
        render();
      }
    });
    body.querySelector('#exp-up').addEventListener('click', () => {
      if (curPath() !== '/') navigate(VFS.parentPath(curPath()));
    });

    body.querySelector('#exp-new-folder').addEventListener('click', () => {
      const name = window.prompt('New folder name:', 'New Folder');
      if (name && name.trim()) {
        const res = VFS.mkdir(curPath(), name.trim());
        if (!res.ok && window.AetherOS) window.AetherOS.toast(res.error);
      }
    });

    body.querySelector('#exp-new-file').addEventListener('click', () => {
      const name = window.prompt('New file name (e.g. notes.txt, app.html):', 'untitled.txt');
      if (name && name.trim()) {
        const res = VFS.writeFile(curPath(), name.trim(), '');
        if (res.ok) openEditor(res.path);
        else if (window.AetherOS) window.AetherOS.toast(res.error);
      }
    });

    body.querySelector('#exp-upload').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const files = Array.from(fileInput.files || []);
      for (const f of files) {
        const reader = new FileReader();
        reader.onload = () => {
          VFS.writeFile(curPath(), f.name, String(reader.result || ''));
        };
        reader.readAsText(f);
      }
      fileInput.value = '';
    });

    emptyTrashBtn.addEventListener('click', () => {
      VFS.emptyTrash();
      if (window.AetherOS) window.AetherOS.toast('Trash emptied');
    });

    viewToggleBtn.addEventListener('click', () => {
      viewMode = viewMode === 'grid' ? 'list' : 'grid';
      viewToggleBtn.textContent = viewMode === 'grid' ? 'View: Grid' : 'View: List';
      render();
    });

    searchEl.addEventListener('input', render);
    body.addEventListener('mousedown', (e) => {
      if (!e.target.closest('#exp-ctx')) ctxEl.classList.add('hidden');
    });

    const unsub = VFS.onChange(render);
    win.onClose = unsub;
    render();
    return win;
  }

  window.AetherApps.Explorer = { open, openFile, openEditor, openHtmlPreview };
})();
