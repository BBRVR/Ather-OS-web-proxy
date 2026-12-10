(function () {
  'use strict';

  const layer = document.getElementById('window-layer');
  const windows = new Map();
  let zCounter = 100;
  let idCounter = 1;
  let listeners = [];

  function emitChange() {
    const list = Array.from(windows.values());
    for (const fn of listeners) {
      try {
        fn(list);
      } catch {
        // Ignore listener errors
      }
    }
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function focus(id) {
    const win = windows.get(id);
    if (!win) return;
    if (win.minimized) {
      win.minimized = false;
      win.el.classList.remove('minimized');
    }
    zCounter += 1;
    win.zIndex = zCounter;
    win.el.style.zIndex = String(zCounter);

    for (const other of windows.values()) {
      other.el.classList.toggle('focused', other.id === id);
    }
    emitChange();
  }

  function minimize(id) {
    const win = windows.get(id);
    if (!win) return;
    win.minimized = true;
    win.el.classList.add('minimized');
    win.el.classList.remove('focused');
    emitChange();
  }

  function close(id) {
    const win = windows.get(id);
    if (!win) return;
    if (typeof win.onClose === 'function') {
      try {
        win.onClose();
      } catch {
        // Ignore cleanup errors
      }
    }
    win.el.remove();
    windows.delete(id);
    const remaining = Array.from(windows.values()).filter((w) => !w.minimized);
    if (remaining.length > 0) {
      remaining.sort((a, b) => b.zIndex - a.zIndex);
      focus(remaining[0].id);
    } else {
      emitChange();
    }
  }

  function applyRect(win) {
    win.el.style.left = win.x + 'px';
    win.el.style.top = win.y + 'px';
    win.el.style.width = win.width + 'px';
    win.el.style.height = win.height + 'px';
  }

  function toggleMaximize(id) {
    const win = windows.get(id);
    if (!win) return;
    if (!win.maximized) {
      win.restoreRect = { x: win.x, y: win.y, width: win.width, height: win.height };
      win.maximized = true;
      win.x = 0;
      win.y = 0;
      win.width = layer.clientWidth;
      win.height = layer.clientHeight;
      win.el.classList.add('maximized');
    } else {
      win.maximized = false;
      win.el.classList.remove('maximized');
      if (win.restoreRect) {
        Object.assign(win, win.restoreRect);
      }
    }
    applyRect(win);
    focus(id);
  }

  function setTitle(id, newTitle) {
    const win = windows.get(id);
    if (!win) return;
    win.title = newTitle;
    const span = win.el.querySelector('.win-title-text');
    if (span) span.textContent = newTitle;
    emitChange();
  }

  function cascadeAll() {
    let idx = 0;
    for (const win of windows.values()) {
      if (win.maximized) {
        win.maximized = false;
        win.el.classList.remove('maximized');
      }
      if (win.minimized) {
        win.minimized = false;
        win.el.classList.remove('minimized');
      }
      win.x = 60 + idx * 32;
      win.y = 26 + idx * 30;
      win.width = Math.min(880, Math.max(480, layer.clientWidth - 140));
      win.height = Math.min(580, Math.max(360, layer.clientHeight - 120));
      applyRect(win);
      focus(win.id);
      idx = (idx + 1) % 8;
    }
  }

  function open(opts) {
    const id = 'win-' + idCounter++;
    const appId = opts.appId || 'app';
    const minWidth = opts.minWidth || 360;
    const minHeight = opts.minHeight || 260;

    const maxW = Math.max(minWidth, layer.clientWidth - 32);
    const maxH = Math.max(minHeight, layer.clientHeight - 88);
    const width = Math.min(opts.width || 860, maxW);
    const height = Math.min(opts.height || 560, maxH);

    const offset = (windows.size % 7) * 28;
    const x = Math.max(12, Math.min(opts.x ?? Math.round((layer.clientWidth - width) / 2) + offset - 40, layer.clientWidth - width - 12));
    const y = Math.max(10, Math.min(opts.y ?? 26 + offset, layer.clientHeight - height - 68));

    const el = document.createElement('div');
    el.className = 'os-window';
    el.dataset.winId = id;

    el.innerHTML = `
      <div class="win-titlebar">
        <div class="win-controls">
          <button class="win-btn close" title="Close">&#x2715;</button>
          <button class="win-btn min" title="Minimize">&minus;</button>
          <button class="win-btn max" title="Maximize">+</button>
        </div>
        <div class="win-title">
          <span class="win-title-icon">${opts.icon || '&#x1FA9F;'}</span>
          <span class="win-title-text"></span>
        </div>
        <div class="win-title-spacer"></div>
      </div>
      <div class="win-body"></div>
      <div class="win-resize n" data-dir="n"></div>
      <div class="win-resize s" data-dir="s"></div>
      <div class="win-resize e" data-dir="e"></div>
      <div class="win-resize w" data-dir="w"></div>
      <div class="win-resize ne" data-dir="ne"></div>
      <div class="win-resize nw" data-dir="nw"></div>
      <div class="win-resize se" data-dir="se"></div>
      <div class="win-resize sw" data-dir="sw"></div>
    `;

    el.querySelector('.win-title-text').textContent = opts.title || 'Window';

    const winObj = {
      id,
      appId,
      title: opts.title || 'Window',
      icon: opts.icon || '&#x1FA9F;',
      el,
      bodyEl: el.querySelector('.win-body'),
      x,
      y,
      width,
      height,
      minWidth,
      minHeight,
      minimized: false,
      maximized: false,
      zIndex: zCounter,
      onClose: null,
    };

    applyRect(winObj);
    layer.appendChild(el);
    windows.set(id, winObj);

    // Focus on mousedown anywhere in window
    el.addEventListener('mousedown', () => focus(id));

    // Titlebar controls
    el.querySelector('.win-btn.close').addEventListener('click', (e) => {
      e.stopPropagation();
      close(id);
    });
    el.querySelector('.win-btn.min').addEventListener('click', (e) => {
      e.stopPropagation();
      minimize(id);
    });
    el.querySelector('.win-btn.max').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMaximize(id);
    });

    const titlebar = el.querySelector('.win-titlebar');
    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('.win-controls')) return;
      toggleMaximize(id);
    });

    // Dragging
    titlebar.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('.win-controls') || winObj.maximized) return;
      e.preventDefault();
      document.body.classList.add('wm-dragging');
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = winObj.x;
      const origY = winObj.y;

      function onMove(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        winObj.x = Math.max(-winObj.width + 80, Math.min(origX + dx, layer.clientWidth - 80));
        winObj.y = Math.max(0, Math.min(origY + dy, layer.clientHeight - 40));
        winObj.el.style.left = winObj.x + 'px';
        winObj.el.style.top = winObj.y + 'px';
      }

      function onUp() {
        document.body.classList.remove('wm-dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });

    // 8-direction resizing
    el.querySelectorAll('.win-resize').forEach((handle) => {
      handle.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || winObj.maximized) return;
        e.preventDefault();
        e.stopPropagation();
        document.body.classList.add('wm-dragging');
        const dir = handle.dataset.dir;
        const startX = e.clientX;
        const startY = e.clientY;
        const startRect = { x: winObj.x, y: winObj.y, w: winObj.width, h: winObj.height };

        function onMove(ev) {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          let { x: nx, y: ny, w: nw, h: nh } = startRect;

          if (dir.includes('e')) nw = Math.max(winObj.minWidth, startRect.w + dx);
          if (dir.includes('s')) nh = Math.max(winObj.minHeight, startRect.h + dy);
          if (dir.includes('w')) {
            const proposed = startRect.w - dx;
            if (proposed >= winObj.minWidth) {
              nw = proposed;
              nx = startRect.x + dx;
            }
          }
          if (dir.includes('n')) {
            const proposed = startRect.h - dy;
            if (proposed >= winObj.minHeight && startRect.y + dy >= 0) {
              nh = proposed;
              ny = startRect.y + dy;
            }
          }

          winObj.x = nx;
          winObj.y = ny;
          winObj.width = nw;
          winObj.height = nh;
          applyRect(winObj);
        }

        function onUp() {
          document.body.classList.remove('wm-dragging');
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        }

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    });

    focus(id);
    return winObj;
  }

  function getWindows() {
    return Array.from(windows.values());
  }

  function getFocused() {
    let best = null;
    for (const w of windows.values()) {
      if (!w.minimized && (!best || w.zIndex > best.zIndex)) {
        best = w;
      }
    }
    return best;
  }

  window.AetherWM = {
    open,
    close,
    focus,
    minimize,
    toggleMaximize,
    cascadeAll,
    setTitle,
    getWindows,
    getFocused,
    onChange,
  };
})();
