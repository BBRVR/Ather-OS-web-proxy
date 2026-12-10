(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const NOTES_KEY = 'aether_os_notes';

  function loadNotes() {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'note-1',
        title: 'Welcome to AetherOS',
        body: 'Shortcuts:\n- Ctrl+K: Open Spotlight Quick Launcher\n- Right-click Desktop: Wallpaper & Window actions\n- Terminal: try "neofetch", "curl example.com", or "open wikipedia.org"\n',
        updatedAt: Date.now(),
      },
    ];
  }

  function saveNotes(list) {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  function open() {
    const win = window.AetherWM.open({
      appId: 'notes',
      title: 'Notes',
      icon: '&#x1F4DD;',
      width: 680,
      height: 460,
      minWidth: 420,
      minHeight: 300,
    });

    let notes = loadNotes();
    let activeId = notes[0].id;

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="notes-shell">
        <div class="notes-sidebar">
          <div style="display:flex;gap:6px;">
            <button class="os-btn primary" id="note-new" style="flex:1;">+ New</button>
            <button class="os-btn danger" id="note-del" title="Delete Note">&#x1F5D1;</button>
          </div>
          <div class="notes-list"></div>
        </div>
        <div class="notes-editor">
          <input class="note-title-input" type="text" placeholder="Note title..." />
          <textarea class="note-body-input" placeholder="Write your note..."></textarea>
        </div>
      </div>
    `;

    const listEl = body.querySelector('.notes-list');
    const titleEl = body.querySelector('.note-title-input');
    const bodyInput = body.querySelector('.note-body-input');

    function render() {
      listEl.innerHTML = '';
      for (const n of notes) {
        const item = document.createElement('div');
        item.className = 'note-item' + (n.id === activeId ? ' active' : '');
        item.textContent = n.title || 'Untitled Note';
        item.addEventListener('click', () => {
          activeId = n.id;
          render();
        });
        listEl.appendChild(item);
      }
      const cur = notes.find((n) => n.id === activeId) || notes[0];
      if (cur) {
        activeId = cur.id;
        titleEl.value = cur.title;
        bodyInput.value = cur.body;
      }
    }

    titleEl.addEventListener('input', () => {
      const cur = notes.find((n) => n.id === activeId);
      if (!cur) return;
      cur.title = titleEl.value;
      cur.updatedAt = Date.now();
      saveNotes(notes);
      const activeItem = listEl.querySelector('.note-item.active');
      if (activeItem) activeItem.textContent = cur.title || 'Untitled Note';
    });

    bodyInput.addEventListener('input', () => {
      const cur = notes.find((n) => n.id === activeId);
      if (!cur) return;
      cur.body = bodyInput.value;
      cur.updatedAt = Date.now();
      saveNotes(notes);
    });

    body.querySelector('#note-new').addEventListener('click', () => {
      const n = {
        id: 'note-' + Date.now(),
        title: 'Untitled Note',
        body: '',
        updatedAt: Date.now(),
      };
      notes.unshift(n);
      activeId = n.id;
      saveNotes(notes);
      render();
      titleEl.focus();
    });

    body.querySelector('#note-del').addEventListener('click', () => {
      if (notes.length <= 1) {
        notes[0].title = 'Untitled Note';
        notes[0].body = '';
      } else {
        notes = notes.filter((n) => n.id !== activeId);
        activeId = notes[0].id;
      }
      saveNotes(notes);
      render();
    });

    render();
    return win;
  }

  window.AetherApps.Notes = { open };
})();
