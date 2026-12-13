(function () {
  'use strict';

  const layer = document.getElementById('window-layer');
  const snapPreview = document.getElementById('snap-preview');
  const windows = new Map();
  let zCounter = 100;
  let idCounter = 1;
  let activeWorkspace = 1;
  const listeners = [];
  let desktopPeeking = false;

  function ico(name) {
    return window.AetherIcons ? window.AetherIcons.get(name) : '';
  }

  function clampWorkspace(ws) {
    const n = Number(ws);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(4, Math.round(n)));
  }

  function emitChange() {
    const list = getWindows(false);
    for (const fn of listeners) {
      try {
        fn(list, activeWorkspace);
      } catch {
        // ignore listener errors
      }
    }
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function focus(id) {
    const win = windows.get(id);
    if (!win) return;
    if (win.workspace !== activeWorkspace) {
      setWorkspace(win.workspace);
    }
    desktopPeeking = false;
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

  function minimizeAll() {
    const openWins = getWindows(false);
    if (!openWins.length) return;
    const anyVisible = openWins.some((w) => !w.minimized);
    if (anyVisible) {
      desktopPeeking = true;
      for (const w of openWins) {
        w.wasMinimizedBeforePeek = w.minimized;
        if (!w.minimized) {
          w.minimized = true;
          w.el.classList.add('minimized');
          w.el.classList.remove('focused');
        }
      }
    } else if (desktopPeeking) {
      desktopPeeking = false;
      for (const w of openWins) {
        if (!w.wasMinimizedBeforePeek) {
          w.minimized = false;
          w.el.classList.remove('minimized');
        }
      }
      const top = openWins.filter((w) => !w.minimized).sort((a, b) => b.zIndex - a.zIndex)[0];
      if (top) focus(top.id);
    }
    emitChange();
  }

  function close(id) {
    const win = windows.get(id);
    if (!win) return;
    if (typeof win.onClose === 'function') {
      try {
        win.onClose();
      } catch {
        // ignore
      }
    }
    win.el.remove();
    windows.delete(id);
    const remaining = getWindows(false).filter((w) => !w.minimized);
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

  function updateMaxIcon(win) {
    const btn = win.el.querySelector('.win-cap-btn.max');
    if (btn) {
      btn.innerHTML = win.maximized ? ico('winRestore') : ico('winMax');
      btn.title = win.maximized ? 'Restore Down' : 'Maximize';
    }
  }

  function toggleMaximize(id) {
    const win = windows.get(id);
    if (!win) return;
    if (!win.maximized) {
      if (!win.snapped) {
        win.restoreRect = { x: win.x, y: win.y, width: win.width, height: win.height };
      }
      win.maximized = true;
      win.snapped = null;
      win.x = 0;
      win.y = 0;
      win.width = layer.clientWidth;
      win.height = layer.clientHeight;
      win.el.classList.add('maximized');
      win.el.classList.remove('snapped');
    } else {
      win.maximized = false;
      win.snapped = null;
      win.el.classList.remove('maximized', 'snapped');
      if (win.restoreRect) {
        Object.assign(win, win.restoreRect);
      }
    }
    updateMaxIcon(win);
    applyRect(win);
    focus(id);
  }

  function snapWindow(win, side) {
    if (!win.maximized && !win.snapped) {
      win.restoreRect = { x: win.x, y: win.y, width: win.width, height: win.height };
    }
    if (side === 'top') {
      win.maximized = false;
      toggleMaximize(win.id);
      return;
    }
    win.maximized = false;
    win.snapped = side;
    win.el.classList.remove('maximized');
    win.el.classList.add('snapped');
    const halfW = Math.floor(layer.clientWidth / 2);
    win.x = side === 'left' ? 0 : halfW;
    win.y = 0;
    win.width = side === 'left' ? halfW : layer.clientWidth - halfW;
    win.height = layer.clientHeight;
    updateMaxIcon(win);
    applyRect(win);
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
    for (const win of getWindows(false)) {
      win.maximized = false;
      win.snapped = null;
      win.minimized = false;
      win.el.classList.remove('maximized', 'snapped', 'minimized');
      win.x = 54 + idx * 32;
      win.y = 22 + idx * 28;
      win.width = Math.min(900, Math.max(480, layer.clientWidth - 130));
      win.height = Math.min(580, Math.max(360, layer.clientHeight - 80));
      updateMaxIcon(win);
      applyRect(win);
      focus(win.id);
      idx = (idx + 1) % 8;
    }
  }

  function open(opts) {
    const id = 'win-' + idCounter++;
    const appId = opts.appId || 'app';
    const minWidth = opts.minWidth || 320;
    const minHeight = opts.minHeight || 240;

    const maxW = Math.max(minWidth, layer.clientWidth - 28);
    const maxH = Math.max(minHeight, layer.clientHeight - 28);
    const width = Math.min(opts.width || 880, maxW);
    const height = Math.min(opts.height || 560, maxH);

    const offset = (windows.size % 7) * 26;
    const x = Math.max(
      10,
      Math.min(opts.x ?? Math.round((layer.clientWidth - width) / 2) + offset - 30, layer.clientWidth - width - 10)
    );
    const y = Math.max(10, Math.min(opts.y ?? 20 + offset, layer.clientHeight - height - 10));

    const el = document.createElement('div');
    el.className = 'os-window';
    el.dataset.winId = id;

    const iconSvg = opts.iconName ? ico(opts.iconName) : opts.icon || ico(appId);

    el.innerHTML = `
      <div class="win-titlebar">
        <div class="win-title">
          <span class="win-title-icon">${iconSvg}</span>
          <span class="win-title-text"></span>
        </div>
        <div class="win-controls">
          <button class="win-cap-btn min" title="Minimize">${ico('winMin')}</button>
          <button class="win-cap-btn max" title="Maximize">${ico('winMax')}</button>
          <button class="win-cap-btn close" title="Close">${ico('winClose')}</button>
        </div>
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
      iconName: opts.iconName || appId,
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
      snapped: null,
      workspace: clampWorkspace(opts.workspace || activeWorkspace),
      zIndex: zCounter,
      onClose: null,
    };

    if (winObj.workspace !== activeWorkspace) {
      el.classList.add('ws-hidden');
    }

    applyRect(winObj);
    layer.appendChild(el);
    windows.set(id, winObj);

    el.addEventListener('pointerdown', () => focus(id));

    el.querySelector('.win-cap-btn.close').addEventListener('click', (e) => {
      e.stopPropagation();
      close(id);
    });
    el.querySelector('.win-cap-btn.min').addEventListener('click', (e) => {
      e.stopPropagation();
      minimize(id);
    });
    el.querySelector('.win-cap-btn.max').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMaximize(id);
    });

    const titlebar = el.querySelector('.win-titlebar');
    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('.win-controls')) return;
      toggleMaximize(id);
    });

    // Dragging + Edge Snapping (mouse, trackpad, touch, stylus)
    titlebar.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.win-controls')) return;
      e.preventDefault();
      const pointerId = e.pointerId;
      try {
        titlebar.setPointerCapture(pointerId);
      } catch {
        // ignore capture issues
      }
      document.body.classList.add('wm-dragging');
      const startX = e.clientX;
      const startY = e.clientY;
      let origX = winObj.x;
      let origY = winObj.y;
      let restoredOnDrag = false;
      let pendingSnap = null;

      function showSnap(side) {
        if (!snapPreview) return;
        pendingSnap = side;
        if (!side) {
          snapPreview.classList.add('hidden');
          return;
        }
        snapPreview.classList.remove('hidden');
        if (side === 'left') {
          snapPreview.style.cssText = `left:6px;top:6px;width:${Math.floor(layer.clientWidth / 2) - 10}px;height:${layer.clientHeight - 12}px;`;
        } else if (side === 'right') {
          const half = Math.floor(layer.clientWidth / 2);
          snapPreview.style.cssText = `left:${half + 4}px;top:6px;width:${layer.clientWidth - half - 10}px;height:${layer.clientHeight - 12}px;`;
        } else if (side === 'top') {
          snapPreview.style.cssText = `left:6px;top:6px;width:${layer.clientWidth - 12}px;height:${layer.clientHeight - 12}px;`;
        }
      }

      function onMove(ev) {
        if (ev.pointerId !== pointerId) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if ((winObj.maximized || winObj.snapped) && !restoredOnDrag && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
          restoredOnDrag = true;
          const prevW = winObj.restoreRect ? winObj.restoreRect.width : Math.min(840, layer.clientWidth - 40);
          const prevH = winObj.restoreRect ? winObj.restoreRect.height : Math.min(540, layer.clientHeight - 40);
          winObj.maximized = false;
          winObj.snapped = null;
          winObj.el.classList.remove('maximized', 'snapped');
          winObj.width = prevW;
          winObj.height = prevH;
          origX = Math.max(0, Math.min(ev.clientX - Math.round(prevW / 2), layer.clientWidth - prevW));
          origY = Math.max(0, ev.clientY - 16);
          updateMaxIcon(winObj);
        }

        winObj.x = Math.max(-winObj.width + 80, Math.min(origX + dx, layer.clientWidth - 80));
        winObj.y = Math.max(0, Math.min(origY + dy, layer.clientHeight - 36));
        applyRect(winObj);

        if (ev.clientX <= 14) showSnap('left');
        else if (ev.clientX >= window.innerWidth - 14) showSnap('right');
        else if (ev.clientY <= 10) showSnap('top');
        else showSnap(null);
      }

      function onUp(ev) {
        if (ev.pointerId !== pointerId) return;
        try {
          if (titlebar.hasPointerCapture(pointerId)) titlebar.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
        document.body.classList.remove('wm-dragging');
        if (pendingSnap) {
          snapWindow(winObj, pendingSnap);
        }
        showSnap(null);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    // 8-direction resizing
    el.querySelectorAll('.win-resize').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if ((e.pointerType === 'mouse' && e.button !== 0) || winObj.maximized) return;
        e.preventDefault();
        e.stopPropagation();
        const pointerId = e.pointerId;
        try {
          handle.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
        document.body.classList.add('wm-dragging');
        winObj.snapped = null;
        winObj.el.classList.remove('snapped');
        const dir = handle.dataset.dir;
        const startX = e.clientX;
        const startY = e.clientY;
        const startRect = { x: winObj.x, y: winObj.y, w: winObj.width, h: winObj.height };

        function onMove(ev) {
          if (ev.pointerId !== pointerId) return;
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

        function onUp(ev) {
          if (ev.pointerId !== pointerId) return;
          try {
            if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
          } catch {
            // ignore
          }
          document.body.classList.remove('wm-dragging');
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        }

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    });

    if ((window.innerWidth <= 900 && !opts.fixedSize) || opts.maximized) {
      toggleMaximize(id);
    } else {
      focus(id);
    }
    return winObj;
  }

  function getWorkspace() {
    return activeWorkspace;
  }

  function setWorkspace(ws) {
    const next = clampWorkspace(ws);
    if (next === activeWorkspace) return;
    activeWorkspace = next;
    let topWin = null;
    for (const w of windows.values()) {
      const visible = w.workspace === activeWorkspace;
      w.el.classList.toggle('ws-hidden', !visible);
      if (!visible) {
        w.el.classList.remove('focused');
      } else if (!w.minimized && (!topWin || w.zIndex > topWin.zIndex)) {
        topWin = w;
      }
    }
    if (topWin) {
      focus(topWin.id);
    } else {
      emitChange();
    }
  }

  function moveToWorkspace(id, ws) {
    const win = windows.get(id);
    if (!win) return;
    win.workspace = clampWorkspace(ws);
    const visible = win.workspace === activeWorkspace;
    win.el.classList.toggle('ws-hidden', !visible);
    if (!visible) {
      win.el.classList.remove('focused');
      const remaining = getWindows(false).filter((w) => !w.minimized);
      if (remaining.length > 0) {
        remaining.sort((a, b) => b.zIndex - a.zIndex);
        focus(remaining[0].id);
        return;
      }
    }
    emitChange();
  }

  function getWindows(includeAll = false) {
    const all = Array.from(windows.values());
    if (includeAll) return all;
    return all.filter((w) => w.workspace === activeWorkspace);
  }

  function getFocused() {
    let best = null;
    for (const w of windows.values()) {
      if (w.workspace === activeWorkspace && !w.minimized && (!best || w.zIndex > best.zIndex)) {
        best = w;
      }
    }
    return best;
  }

  window.addEventListener('resize', () => {
    for (const w of windows.values()) {
      if (w.maximized) {
        w.width = layer.clientWidth;
        w.height = layer.clientHeight;
        applyRect(w);
      } else if (w.snapped === 'left' || w.snapped === 'right') {
        snapWindow(w, w.snapped);
      }
    }
  });

  window.AetherWM = {
    open,
    close,
    focus,
    minimize,
    minimizeAll,
    toggleMaximize,
    cascadeAll,
    setTitle,
    getWindows,
    getFocused,
    getWorkspace,
    setWorkspace,
    moveToWorkspace,
    onChange,
  };
})();
