(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  function open() {
    const win = window.AetherWM.open({
      appId: 'terminal',
      title: 'Terminal',
      iconName: 'terminal',
      width: 720,
      height: 460,
      minWidth: 420,
      minHeight: 280,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="terminal-shell">
        <div class="terminal-output"></div>
        <div class="terminal-input-row">
          <span class="term-prompt">user@aether-os:~$</span>
          <input class="terminal-input" type="text" autocomplete="off" spellcheck="false" />
        </div>
      </div>
    `;

    const outEl = body.querySelector('.terminal-output');
    const inputEl = body.querySelector('.terminal-input');
    const promptEl = body.querySelector('.term-prompt');
    const cmdHistory = [];
    let historyIdx = -1;
    let cwd = '/Desktop';

    function updatePrompt() {
      if (promptEl) promptEl.textContent = `user@aether-os:${cwd}$`;
    }
    updatePrompt();

    function print(text, cls = '') {
      const line = document.createElement('div');
      line.className = 'term-line' + (cls ? ' ' + cls : '');
      line.textContent = text;
      outEl.appendChild(line);
      outEl.scrollTop = outEl.scrollHeight;
    }

    print('AetherOS Shell v2.0 (connected to AetherVFS). Type "help" for commands.', 'accent');

    async function runCommand(raw) {
      const trimmed = raw.trim();
      print(`user@aether-os:${cwd}$ ${trimmed}`, 'muted');
      if (!trimmed) return;

      cmdHistory.unshift(trimmed);
      historyIdx = -1;

      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const args = parts.slice(1);
      const rest = trimmed.slice(cmd.length).trim();

      switch (cmd) {
        case 'help':
          print('Available commands:', 'accent');
          print('  neofetch               Show system & proxy info');
          print('  open <url>             Open URL in Aether Browser');
          print('  curl <url>             Fetch headers & body preview via proxy');
          print('  stats                  Show live proxy statistics');
          print('  logs                   Show recent proxied requests');
          print('  clear-logs             Clear proxy request logs');
          print('  clear-cookies          Clear proxy session cookie jar');
          print('  theme <name>           nordic-slate | warm-dusk | forest-pine | studio-daylight | carbon-minimal');
          print('  cloak <preset>         docs | canvas | wiki | reset');
          print('  games | slope          Launch Aether Arcade (Games & Neon Slope)');
          print('  explorer | vm | calc   Open File Explorer, Virtual Machine, or Calculator');
          print('  ls | cd | pwd | mkdir | touch | cat | edit | rm   (Shared AetherVFS)');
          print('  notes | date | whoami | echo <text> | clear');
          break;

        case 'clear':
          outEl.innerHTML = '';
          break;

        case 'whoami':
          print('aether-user (sandboxed proxy session)');
          break;

        case 'date':
          print(new Date().toString());
          break;

        case 'echo':
          print(rest);
          break;

        case 'pwd':
          print(cwd);
          break;

        case 'ls': {
          const VFS = window.AetherVFS;
          const target = args[0] ? VFS.resolvePath(cwd, args[0]) : cwd;
          const entries = VFS.list(target);
          if (!VFS.get(target)) {
            print(`ls: ${target}: No such directory`, 'err');
          } else if (!entries.length) {
            print('(empty)', 'muted');
          } else {
            print(entries.map((e) => (e.type === 'dir' ? e.name + '/' : e.name)).join('   '), 'ok');
          }
          break;
        }

        case 'cd': {
          const VFS = window.AetherVFS;
          const target = args[0] ? VFS.resolvePath(cwd, args[0]) : '/Desktop';
          const node = VFS.get(target);
          if (!node || node.type !== 'dir') {
            print(`cd: ${args[0] || target}: Not a directory`, 'err');
          } else {
            cwd = target;
            updatePrompt();
          }
          break;
        }

        case 'mkdir': {
          if (!args[0]) { print('Usage: mkdir <folder>', 'err'); break; }
          const VFS = window.AetherVFS;
          const full = VFS.resolvePath(cwd, args[0]);
          const res = VFS.mkdir(VFS.parentPath(full), VFS.baseName(full));
          if (!res.ok) print(res.error, 'err');
          else print(`Created ${res.path}`, 'ok');
          break;
        }

        case 'touch': {
          if (!args[0]) { print('Usage: touch <file>', 'err'); break; }
          const VFS = window.AetherVFS;
          const full = VFS.resolvePath(cwd, args[0]);
          const res = VFS.writeFile(VFS.parentPath(full), VFS.baseName(full), '');
          if (!res.ok) print(res.error, 'err');
          else print(`Created ${res.path}`, 'ok');
          break;
        }

        case 'cat': {
          if (!args[0]) { print('Usage: cat <file>', 'err'); break; }
          const VFS = window.AetherVFS;
          const node = VFS.get(VFS.resolvePath(cwd, args[0]));
          if (!node || node.type !== 'file') print('File not found.', 'err');
          else print(node.content || '');
          break;
        }

        case 'edit': {
          if (!args[0]) { print('Usage: edit <file>', 'err'); break; }
          const VFS = window.AetherVFS;
          const full = VFS.resolvePath(cwd, args[0]);
          if (!VFS.get(full)) VFS.writeFile(VFS.parentPath(full), VFS.baseName(full), '');
          window.AetherApps.Explorer.openFile(full, true);
          print(`Opened ${full} in Editor.`, 'ok');
          break;
        }

        case 'rm': {
          if (!args[0]) { print('Usage: rm <name>', 'err'); break; }
          const VFS = window.AetherVFS;
          const res = VFS.remove(VFS.resolvePath(cwd, args[0]));
          if (!res.ok) print(res.error, 'err');
          else print('Moved to Trash / removed.', 'ok');
          break;
        }

        case 'notes':
          window.AetherApps.Notes.open();
          print('Launched Notes.', 'ok');
          break;

        case 'games':
          window.AetherApps.Games.open();
          print('Launched Aether Arcade Library.', 'ok');
          break;

        case 'slope':
          window.AetherApps.Games.open('slope');
          print('Launched Aether Arcade (Neon Slope).', 'ok');
          break;

        case 'explorer':
          window.AetherApps.Explorer.open(cwd);
          print('Launched File Explorer.', 'ok');
          break;

        case 'vm':
          window.AetherApps.VM.open();
          print('Launched Virtual Machine Manager.', 'ok');
          break;

        case 'calc':
          window.AetherApps.Calculator.open();
          print('Launched Calculator.', 'ok');
          break;

        case 'open':
          if (!rest) {
            print('Usage: open <url>', 'err');
          } else {
            const target = /^https?:\/\//i.test(rest) ? rest : 'https://' + rest;
            window.AetherApps.Browser.openUrlInBrowser(target);
            print(`Opened ${target} in Aether Browser.`, 'ok');
          }
          break;

        case 'theme': {
          const valid = ['nordic-slate', 'warm-dusk', 'forest-pine', 'studio-daylight', 'carbon-minimal'];
          const t = (args[0] || '').toLowerCase();
          if (!valid.includes(t)) {
            print('Valid themes: ' + valid.join(', '), 'err');
          } else {
            window.AetherOS.updateSettings({ themeId: t });
            print(`Theme switched to "${t}".`, 'ok');
          }
          break;
        }

        case 'cloak': {
          const p = (args[0] || '').toLowerCase();
          if (!['docs', 'canvas', 'wiki', 'reset'].includes(p)) {
            print('Usage: cloak <docs|canvas|wiki|reset>', 'err');
          } else {
            window.AetherOS.updateSettings({ cloak: p === 'reset' ? 'none' : p });
            print(`Tab cloak set to "${p}".`, 'ok');
          }
          break;
        }

        case 'clear-logs':
          await fetch('/os-api/logs/clear', { method: 'POST' });
          print('Proxy logs cleared.', 'ok');
          break;

        case 'clear-cookies':
          await fetch('/os-api/cookies/clear', { method: 'POST' });
          print('Session proxy cookie jar cleared.', 'ok');
          break;

        case 'stats': {
          const res = await fetch('/os-api/system');
          const data = await res.json();
          print(`Uptime: ${data.uptime}s | Memory: ${data.memoryMB} MB | Node: ${data.nodeVersion}`, 'accent');
          print(`Requests: ${data.stats.totalRequests} | Active: ${data.stats.activeRequests} | Bytes: ${data.stats.totalBytes} | Errors: ${data.stats.errors}`, 'ok');
          break;
        }

        case 'logs': {
          const res = await fetch('/os-api/system');
          const data = await res.json();
          if (!data.logs.length) {
            print('(no proxied requests logged yet)', 'muted');
          } else {
            data.logs.slice(0, 12).forEach((l) => {
              print(`[${l.status}] ${l.method} ${l.url} (${l.durationMs}ms, ${l.bytes}B)`);
            });
          }
          break;
        }

        case 'neofetch': {
          const res = await fetch('/os-api/system');
          const data = await res.json();
          print('    /\\      user@aether-os', 'accent');
          print('   /  \\     ---------------', 'accent');
          print(`  / /\\ \\    OS: AetherOS Web Desktop`);
          print(` / ____ \\   Kernel: Node.js ${data.nodeVersion}`);
          print(`/_/    \\_\\  Platform: ${data.platform}`);
          print(`            Uptime: ${data.uptime}s | RAM: ${data.memoryMB} MB`);
          print(`            Proxy Requests: ${data.stats.totalRequests}`, 'ok');
          break;
        }

        case 'curl': {
          if (!rest) {
            print('Usage: curl <url>', 'err');
            break;
          }
          print(`Fetching ${rest} via AetherProxy...`, 'muted');
          const res = await fetch(`/os-api/curl?url=${encodeURIComponent(rest)}`);
          const data = await res.json();
          if (!data.ok) {
            print(`Error: ${data.error}`, 'err');
          } else {
            print(`HTTP ${data.status} ${data.statusText} (${data.durationMs}ms, ${data.bytes} bytes)`, 'ok');
            print(`Content-Type: ${data.headers['content-type'] || 'unknown'}`, 'accent');
            print('--- Body Preview ---', 'muted');
            print((data.bodyPreview || '').slice(0, 1200));
          }
          break;
        }

        default:
          print(`Command not found: ${cmd}. Type "help" for commands.`, 'err');
      }
    }

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = inputEl.value;
        inputEl.value = '';
        runCommand(val);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (historyIdx + 1 < cmdHistory.length) {
          historyIdx++;
          inputEl.value = cmdHistory[historyIdx];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIdx > 0) {
          historyIdx--;
          inputEl.value = cmdHistory[historyIdx];
        } else {
          historyIdx = -1;
          inputEl.value = '';
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        outEl.innerHTML = '';
      }
    });

    body.addEventListener('click', () => inputEl.focus());
    setTimeout(() => inputEl.focus(), 40);
    return win;
  }

  window.AetherApps.Terminal = { open };
})();
