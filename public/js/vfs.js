(function () {
  'use strict';

  const VFS_KEY = 'aether_os_vfs_v1';
  const listeners = [];

  function nowTs() {
    return Date.now();
  }

  function makeDir(name, children = {}) {
    const ts = nowTs();
    return { type: 'dir', name, children, createdAt: ts, updatedAt: ts };
  }

  function makeFile(name, content = '') {
    const ts = nowTs();
    const str = String(content);
    return { type: 'file', name, content: str, size: str.length, createdAt: ts, updatedAt: ts };
  }

  function createDefaultTree() {
    return makeDir('', {
      Desktop: makeDir('Desktop', {
        'Welcome.txt': makeFile(
          'Welcome.txt',
          'Welcome to aether. OS!\n\n- Double-click any file on the Desktop or in File Explorer to edit or preview it.\n- Right-click the Desktop to create new folders or files.\n- Open Virtual Machine to run Aether Linux (instant container) or real x86/WebAssembly OSes like KolibriOS, FreeDOS, and Damn Small Linux.\n'
        ),
      }),
      Documents: makeDir('Documents', {
        'Getting Started.md': makeFile(
          'Getting Started.md',
          '# Getting Started with aether. OS\n\n## Shortcuts\n- `/` on the Desktop: Focus web search\n- `Ctrl+K`: Open App Drawer\n- Drag windows to screen edges to snap left, right, or maximize\n\n## Terminal & VFS\nYour Terminal and File Explorer share this virtual filesystem (`/Desktop`, `/Documents`, `/Projects`, `/Downloads`, `/Trash`).\n'
        ),
      }),
      Projects: makeDir('Projects', {
        'hello.js': makeFile(
          'hello.js',
          '// Sample JavaScript file inside /Projects\nfunction greet(name) {\n  return `Hello from aether. VFS, ${name}!`;\n}\n\nconsole.log(greet("Creator"));\n'
        ),
        'demo.html': makeFile(
          'demo.html',
          '<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="UTF-8" />\n  <title>Aether Demo Page</title>\n  <style>\n    body { font-family: system-ui, sans-serif; background: #0f101a; color: #f4f4f8; display: grid; place-items: center; min-height: 100vh; margin: 0; }\n    .card { padding: 28px 34px; border-radius: 16px; background: rgba(255,255,255,0.06); border: 1px solid rgba(167,139,250,0.35); text-align: center; }\n    h1 { margin: 0 0 8px; color: #a78bfa; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h1>Live HTML Preview</h1>\n    <p>Edit /Projects/demo.html in File Explorer and save to update this preview!</p>\n  </div>\n</body>\n</html>\n'
        ),
      }),
      Downloads: makeDir('Downloads'),
      Games: makeDir('Games'),
      Trash: makeDir('Trash'),
    });
  }

  let root = loadTree();

  function loadTree() {
    try {
      const raw = localStorage.getItem(VFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.type === 'dir' && parsed.children) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    const fresh = createDefaultTree();
    saveTree(fresh, false);
    return fresh;
  }

  function saveTree(tree = root, notify = true) {
    try {
      localStorage.setItem(VFS_KEY, JSON.stringify(tree));
    } catch {
      // ignore quota errors
    }
    if (notify) {
      for (const fn of listeners) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }
  }

  function normalizePath(p) {
    const parts = String(p || '/').split('/').filter(Boolean);
    const stack = [];
    for (const seg of parts) {
      if (seg === '.') continue;
      if (seg === '..') stack.pop();
      else stack.push(seg);
    }
    return '/' + stack.join('/');
  }

  function resolvePath(cwd, target) {
    const t = String(target || '').trim();
    if (!t) return normalizePath(cwd || '/');
    if (t.startsWith('/')) return normalizePath(t);
    const base = normalizePath(cwd || '/');
    return normalizePath((base === '/' ? '' : base) + '/' + t);
  }

  function parentPath(fullPath) {
    const norm = normalizePath(fullPath);
    if (norm === '/') return '/';
    const idx = norm.lastIndexOf('/');
    return idx <= 0 ? '/' : norm.slice(0, idx);
  }

  function baseName(fullPath) {
    const norm = normalizePath(fullPath);
    if (norm === '/') return '';
    return norm.slice(norm.lastIndexOf('/') + 1);
  }

  function get(fullPath) {
    const norm = normalizePath(fullPath);
    if (norm === '/') return root;
    const parts = norm.split('/').filter(Boolean);
    let cur = root;
    for (const part of parts) {
      if (!cur || cur.type !== 'dir' || !cur.children[part]) return null;
      cur = cur.children[part];
    }
    return cur;
  }

  function list(dirPath) {
    const node = get(dirPath);
    if (!node || node.type !== 'dir') return [];
    const entries = Object.values(node.children).map((item) => ({
      name: item.name,
      type: item.type,
      size: item.type === 'file' ? (item.size ?? String(item.content || '').length) : Object.keys(item.children || {}).length,
      updatedAt: item.updatedAt || item.createdAt || 0,
      createdAt: item.createdAt || 0,
      path: (normalizePath(dirPath) === '/' ? '' : normalizePath(dirPath)) + '/' + item.name,
    }));
    entries.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return entries;
  }

  function sanitizeName(name) {
    return String(name || '').replace(/[\\/]/g, '').trim();
  }

  function mkdir(dirPath, name) {
    const clean = sanitizeName(name);
    if (!clean) return { ok: false, error: 'Invalid folder name' };
    const parent = get(dirPath);
    if (!parent || parent.type !== 'dir') return { ok: false, error: 'Parent folder not found' };
    if (parent.children[clean]) return { ok: false, error: 'An item with that name already exists' };
    parent.children[clean] = makeDir(clean);
    parent.updatedAt = nowTs();
    saveTree();
    return { ok: true, path: resolvePath(dirPath, clean) };
  }

  function writeFile(dirPath, name, content = '') {
    const clean = sanitizeName(name);
    if (!clean) return { ok: false, error: 'Invalid file name' };
    const parent = get(dirPath);
    if (!parent || parent.type !== 'dir') return { ok: false, error: 'Folder not found' };
    const existing = parent.children[clean];
    if (existing && existing.type === 'dir') {
      return { ok: false, error: 'A folder with that name already exists' };
    }
    const str = String(content);
    if (existing) {
      existing.content = str;
      existing.size = str.length;
      existing.updatedAt = nowTs();
    } else {
      parent.children[clean] = makeFile(clean, str);
    }
    parent.updatedAt = nowTs();
    saveTree();
    return { ok: true, path: resolvePath(dirPath, clean) };
  }

  function rename(fullPath, newName) {
    const norm = normalizePath(fullPath);
    const clean = sanitizeName(newName);
    if (norm === '/' || !clean) return { ok: false, error: 'Invalid name' };
    const pPath = parentPath(norm);
    const oldName = baseName(norm);
    const parent = get(pPath);
    if (!parent || !parent.children[oldName]) return { ok: false, error: 'Item not found' };
    if (parent.children[clean] && clean !== oldName) {
      return { ok: false, error: 'Target name already exists' };
    }
    const item = parent.children[oldName];
    delete parent.children[oldName];
    item.name = clean;
    item.updatedAt = nowTs();
    parent.children[clean] = item;
    saveTree();
    return { ok: true, path: resolvePath(pPath, clean) };
  }

  function remove(fullPath) {
    const norm = normalizePath(fullPath);
    if (norm === '/') return { ok: false, error: 'Cannot delete root' };
    const pPath = parentPath(norm);
    const name = baseName(norm);
    const parent = get(pPath);
    if (!parent || !parent.children[name]) return { ok: false, error: 'Item not found' };

    const item = parent.children[name];
    delete parent.children[name];

    // If not already in /Trash (and not deleting /Trash itself), move to /Trash
    const trash = get('/Trash');
    if (pPath !== '/Trash' && norm !== '/Trash' && trash && trash.type === 'dir') {
      let trashName = name;
      let suffix = 1;
      while (trash.children[trashName]) {
        trashName = `${name} (${suffix++})`;
      }
      item.originalParent = pPath;
      item.originalName = name;
      item.name = trashName;
      item.updatedAt = nowTs();
      trash.children[trashName] = item;
    }

    saveTree();
    return { ok: true };
  }

  function restoreFromTrash(name) {
    const trash = get('/Trash');
    if (!trash || !trash.children[name]) return { ok: false, error: 'Item not in Trash' };
    const item = trash.children[name];
    const targetDirPath = item.originalParent && get(item.originalParent) ? item.originalParent : '/Desktop';
    const targetDir = get(targetDirPath);
    let restoreName = item.originalName || name;
    let suffix = 1;
    while (targetDir.children[restoreName]) {
      restoreName = `${item.originalName || name} (${suffix++})`;
    }
    delete trash.children[name];
    delete item.originalParent;
    delete item.originalName;
    item.name = restoreName;
    item.updatedAt = nowTs();
    targetDir.children[restoreName] = item;
    saveTree();
    return { ok: true, path: resolvePath(targetDirPath, restoreName) };
  }

  function emptyTrash() {
    const trash = get('/Trash');
    if (!trash || trash.type !== 'dir') return { ok: false };
    trash.children = {};
    trash.updatedAt = nowTs();
    saveTree();
    return { ok: true };
  }

  function getUsageBytes(node = root) {
    if (!node) return 0;
    if (node.type === 'file') return node.size ?? String(node.content || '').length;
    let sum = 0;
    for (const child of Object.values(node.children || {})) {
      sum += getUsageBytes(child);
    }
    return sum;
  }

  function onChange(fn) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  window.AetherVFS = {
    normalizePath,
    resolvePath,
    parentPath,
    baseName,
    get,
    list,
    mkdir,
    writeFile,
    rename,
    remove,
    restoreFromTrash,
    emptyTrash,
    getUsageBytes,
    onChange,
  };
})();
