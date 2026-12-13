(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  function toProxyUrl(realUrl) {
    try {
      const u = new URL(realUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return realUrl;
      return `/p/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}${u.hash}`;
    } catch {
      return realUrl;
    }
  }

  const VM_PROFILES = [
    {
      id: 'aether-linux',
      name: 'Aether Linux',
      kind: 'builtin',
      spec: 'x86_64 • 512 MB • Instant Container',
      desc: 'Isolated Linux-style virtual machine with its own guest filesystem, network tools, JS runtime, and live snapshots.',
    },
    {
      id: 'kolibrios',
      name: 'KolibriOS',
      kind: 'wasm',
      url: 'https://copy.sh/v86/?profile=kolibrios',
      useProxy: false,
      spec: 'x86 WASM • Graphical Assembly OS',
      desc: 'Tiny ultra-fast graphical OS written in assembly, running live in v86 WebAssembly.',
    },
    {
      id: 'dsl',
      name: 'Damn Small Linux',
      kind: 'wasm',
      url: 'https://copy.sh/v86/?profile=dsl',
      useProxy: false,
      spec: 'x86 WASM • Graphical Linux Desktop',
      desc: 'Classic lightweight Linux desktop environment booted inside v86.',
    },
    {
      id: 'linux4',
      name: 'Buildroot Linux 4',
      kind: 'wasm',
      url: 'https://copy.sh/v86/?profile=linux4',
      useProxy: false,
      spec: 'x86 WASM • Fast Boot Linux',
      desc: 'Minimal BusyBox/Linux 4.x shell booting directly in the browser.',
    },
    {
      id: 'freedos',
      name: 'FreeDOS',
      kind: 'wasm',
      url: 'https://copy.sh/v86/?profile=freedos',
      useProxy: false,
      spec: 'x86 WASM • Classic DOS',
      desc: 'Open-source DOS-compatible OS for running retro text tools and games.',
    },
    {
      id: 'webvm-alpine',
      name: 'Alpine Graphical',
      kind: 'wasm',
      url: 'https://webvm.io/alpine.html',
      useProxy: false,
      spec: 'WASM • Xorg + i3 Desktop',
      desc: 'Full Alpine Linux graphical X11/i3 session via WebVM.',
    },
    {
      id: 'webvm-debian',
      name: 'Debian Linux (WebVM)',
      kind: 'wasm',
      url: 'https://webvm.io/',
      useProxy: false,
      spec: 'WASM • Full Debian Shell',
      desc: 'Full Debian userspace virtual machine with Python, GCC, and bash.',
    },
    {
      id: 'v86-custom',
      name: 'v86 Custom OS / ISO',
      kind: 'wasm',
      url: 'https://copy.sh/v86/',
      useProxy: false,
      spec: 'x86 WASM • Boot Custom Disk / ISO',
      desc: 'Open the full v86 launcher to attach your own ISO, floppy, or disk image.',
    },
  ];

  function createGuestFS() {
    return {
      root: {
        type: 'dir',
        children: {
          'readme.txt': {
            type: 'file',
            content: 'Welcome to Aether Linux Guest VM!\nThis filesystem is completely isolated from the host AetherOS VFS.\nType "help" to see all guest commands.\n',
          },
          'hello.js': {
            type: 'file',
            content: '1 + 2 * 21',
          },
        },
      },
      etc: {
        type: 'dir',
        children: {
          hostname: { type: 'file', content: 'aether-vm\n' },
          'os-release': { type: 'file', content: 'NAME="Aether Linux"\nVERSION="6.6.14-aether-vm"\nID=aether\n' },
        },
      },
      var: {
        type: 'dir',
        children: {
          log: { type: 'dir', children: { 'boot.log': { type: 'file', content: 'systemd[1]: Started Aether Guest Container.\n' } } },
        },
      },
      tmp: { type: 'dir', children: {} },
      bin: { type: 'dir', children: {} },
    };
  }

  function open(initialVmId = 'aether-linux') {
    const win = window.AetherWM.open({
      appId: 'vm',
      title: 'Virtual Machine',
      iconName: 'vm',
      width: 980,
      height: 620,
      minWidth: 620,
      minHeight: 440,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="vm-shell">
        <aside class="vm-sidebar">
          <div class="vm-sidebar-title">Virtual Machines</div>
          <div class="vm-list" id="vm-list"></div>
        </aside>
        <section class="vm-main">
          <div class="vm-toolbar">
            <div style="display:flex;align-items:center;gap:8px;">
              <strong id="vm-cur-name">Aether Linux</strong>
              <span class="vm-status-badge off" id="vm-status-badge">Powered Off</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button class="os-btn primary" id="vm-power-on">Power On</button>
              <button class="os-btn" id="vm-reset" disabled>Reset</button>
              <button class="os-btn danger" id="vm-power-off" disabled>Power Off</button>
              <button class="os-btn" id="vm-snap">Snapshot</button>
              <button class="os-btn" id="vm-restore" disabled>Restore</button>
              <button class="os-btn hidden" id="vm-mode-btn">Mode: Direct</button>
              <button class="os-btn" id="vm-fs-btn" title="Fullscreen">&#x26F6;</button>
            </div>
          </div>
          <div class="vm-screen" id="vm-screen"></div>
        </section>
      </div>
    `;

    const listEl = body.querySelector('#vm-list');
    const curNameEl = body.querySelector('#vm-cur-name');
    const badgeEl = body.querySelector('#vm-status-badge');
    const screenEl = body.querySelector('#vm-screen');
    const btnOn = body.querySelector('#vm-power-on');
    const btnReset = body.querySelector('#vm-reset');
    const btnOff = body.querySelector('#vm-power-off');
    const btnSnap = body.querySelector('#vm-snap');
    const btnRestore = body.querySelector('#vm-restore');
    const btnMode = body.querySelector('#vm-mode-btn');
    const btnFs = body.querySelector('#vm-fs-btn');

    const states = {};
    for (const p of VM_PROFILES) {
      states[p.id] = { power: 'off', useProxy: Boolean(p.useProxy) };
    }

    let selectedId = VM_PROFILES.some((p) => p.id === initialVmId) ? initialVmId : 'aether-linux';
    let guestFS = createGuestFS();
    let guestCwd = '/root';
    let guestPackages = new Set();
    let guestSnapshot = null;
    let bootTimer = null;
    let metricTimer = null;
    let matrixRaf = 0;

    function stopTimers() {
      clearTimeout(bootTimer);
      clearInterval(metricTimer);
      cancelAnimationFrame(matrixRaf);
    }

    function selectedProfile() {
      return VM_PROFILES.find((p) => p.id === selectedId) || VM_PROFILES[0];
    }

    function renderSidebar() {
      listEl.innerHTML = '';
      for (const p of VM_PROFILES) {
        const st = states[p.id];
        const btn = document.createElement('button');
        btn.className = 'vm-list-item' + (p.id === selectedId ? ' active' : '');
        btn.innerHTML = `
          <span class="vm-dot ${st.power}"></span>
          <div style="min-width:0;">
            <div class="vm-item-name"></div>
            <div class="vm-item-spec"></div>
          </div>
        `;
        btn.querySelector('.vm-item-name').textContent = p.name;
        btn.querySelector('.vm-item-spec').textContent = p.spec;
        btn.addEventListener('click', () => {
          stopTimers();
          selectedId = p.id;
          render();
        });
        listEl.appendChild(btn);
      }
    }

    function updateToolbar() {
      const p = selectedProfile();
      const st = states[p.id];
      curNameEl.textContent = p.name;
      window.AetherWM.setTitle(win.id, `${p.name} — Virtual Machine`);

      badgeEl.className = `vm-status-badge ${st.power}`;
      badgeEl.textContent = st.power === 'on' ? 'Running' : st.power === 'booting' ? 'Booting...' : 'Powered Off';

      btnOn.disabled = st.power !== 'off';
      btnReset.disabled = st.power === 'off';
      btnOff.disabled = st.power === 'off';

      const isBuiltin = p.kind === 'builtin';
      btnSnap.classList.toggle('hidden', !isBuiltin);
      btnRestore.classList.toggle('hidden', !isBuiltin);
      btnRestore.disabled = !guestSnapshot;
      btnMode.classList.toggle('hidden', isBuiltin);
      if (!isBuiltin) {
        btnMode.textContent = st.useProxy ? 'Mode: Proxy' : 'Mode: Direct';
      }
    }

    // Guest path helpers
    function normGuestPath(p) {
      const parts = String(p || '/').split('/').filter(Boolean);
      const stack = [];
      for (const seg of parts) {
        if (seg === '.') continue;
        if (seg === '..') stack.pop();
        else stack.push(seg);
      }
      return '/' + stack.join('/');
    }

    function resolveGuest(target) {
      if (!target) return guestCwd;
      if (target.startsWith('/')) return normGuestPath(target);
      return normGuestPath((guestCwd === '/' ? '' : guestCwd) + '/' + target);
    }

    function getGuestNode(path) {
      const norm = normGuestPath(path);
      if (norm === '/') return { type: 'dir', children: guestFS };
      const parts = norm.split('/').filter(Boolean);
      let cur = { type: 'dir', children: guestFS };
      for (const part of parts) {
        if (!cur || cur.type !== 'dir' || !cur.children[part]) return null;
        cur = cur.children[part];
      }
      return cur;
    }

    function renderPoweredOff(p) {
      screenEl.innerHTML = `
        <div class="vm-off-card">
          <div style="font-size:20px;font-weight:800;margin-bottom:6px;">${p.name}</div>
          <div style="font-size:12px;color:var(--accent);margin-bottom:10px;">${p.spec}</div>
          <p style="font-size:13px;color:var(--text-muted);line-height:1.5;margin:0 0 18px;">${p.desc}</p>
          <button class="os-btn primary" id="vm-center-boot">Power On VM</button>
        </div>
      `;
      screenEl.querySelector('#vm-center-boot').addEventListener('click', powerOnCurrent);
    }

    function mountBuiltinVM(autoBootLines = true) {
      screenEl.innerHTML = `
        <div class="vm-console-wrap">
          <div class="vm-metrics">
            <span>Host: aether-vm (x86_64)</span>
            <span id="vm-cpu">CPU: 3%</span>
            <span id="vm-ram">RAM: 64 / 512 MB</span>
            <span id="vm-pkgs">Pkgs: base</span>
          </div>
          <div class="vm-output" id="vm-out"></div>
          <div class="vm-input-row hidden" id="vm-in-row">
            <span class="vm-prompt" id="vm-prompt">root@aether-vm:/root#</span>
            <input class="vm-input" id="vm-in" type="text" autocomplete="off" spellcheck="false" />
          </div>
          <canvas class="vm-matrix-canvas hidden" id="vm-matrix"></canvas>
        </div>
      `;

      const outEl = screenEl.querySelector('#vm-out');
      const inRow = screenEl.querySelector('#vm-in-row');
      const promptEl = screenEl.querySelector('#vm-prompt');
      const inp = screenEl.querySelector('#vm-in');
      const cpuEl = screenEl.querySelector('#vm-cpu');
      const ramEl = screenEl.querySelector('#vm-ram');
      const pkgsEl = screenEl.querySelector('#vm-pkgs');
      const matrixCanvas = screenEl.querySelector('#vm-matrix');
      const cmdHistory = [];
      let histPos = -1;

      function updateMeta() {
        promptEl.textContent = `root@aether-vm:${guestCwd}#`;
        pkgsEl.textContent = 'Pkgs: ' + (guestPackages.size ? Array.from(guestPackages).join(',') : 'base');
      }

      function println(text, cls = '') {
        const div = document.createElement('div');
        div.className = 'term-line' + (cls ? ' ' + cls : '');
        div.textContent = text;
        outEl.appendChild(div);
        outEl.scrollTop = outEl.scrollHeight;
      }

      metricTimer = setInterval(() => {
        if (states['aether-linux'].power !== 'on') return;
        const cpu = (2 + Math.random() * 8).toFixed(1);
        const ram = 62 + Math.floor(Math.random() * 14);
        cpuEl.textContent = `CPU: ${cpu}%`;
        ramEl.textContent = `RAM: ${ram} / 512 MB`;
      }, 1500);

      function startMatrix() {
        matrixCanvas.width = screenEl.clientWidth;
        matrixCanvas.height = screenEl.clientHeight;
        matrixCanvas.classList.remove('hidden');
        const mctx = matrixCanvas.getContext('2d');
        const cols = Math.floor(matrixCanvas.width / 14);
        const drops = Array(cols).fill(1);

        function drawM() {
          mctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
          mctx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);
          mctx.fillStyle = '#22c55e';
          mctx.font = '13px monospace';
          for (let i = 0; i < drops.length; i++) {
            const ch = String.fromCharCode(0x30a0 + Math.random() * 96);
            mctx.fillText(ch, i * 14, drops[i] * 14);
            if (drops[i] * 14 > matrixCanvas.height && Math.random() > 0.975) drops[i] = 0;
            drops[i]++;
          }
          matrixRaf = requestAnimationFrame(drawM);
        }
        drawM();

        const stopMatrix = (e) => {
          if (e.key === 'q' || e.key === 'Escape' || e.type === 'mousedown') {
            cancelAnimationFrame(matrixRaf);
            matrixCanvas.classList.add('hidden');
            window.removeEventListener('keydown', stopMatrix);
            matrixCanvas.removeEventListener('mousedown', stopMatrix);
            inp.focus();
          }
        };
        window.addEventListener('keydown', stopMatrix);
        matrixCanvas.addEventListener('mousedown', stopMatrix);
      }

      async function execGuest(raw) {
        const line = raw.trim();
        println(`root@aether-vm:${guestCwd}# ${line}`, 'muted');
        if (!line) return;
        cmdHistory.unshift(line);
        histPos = -1;

        // Handle simple > file output redirection
        const redirIdx = line.indexOf('>');
        if (redirIdx !== -1 && !line.startsWith('js ')) {
          const left = line.slice(0, redirIdx).trim();
          const right = line.slice(redirIdx + 1).trim();
          if (left.startsWith('echo ') && right) {
            const text = left.slice(5).replace(/^["']|["']$/g, '') + '\n';
            const full = resolveGuest(right);
            const parts = full.split('/').filter(Boolean);
            const fname = parts.pop();
            const pnode = getGuestNode('/' + parts.join('/'));
            if (pnode && pnode.type === 'dir' && fname) {
              pnode.children[fname] = { type: 'file', content: text };
            } else {
              println(`cannot write to ${right}`, 'err');
            }
            return;
          }
        }

        const parts = line.split(/\s+/);
        const cmd = parts[0];
        const args = parts.slice(1);
        const rest = line.slice(cmd.length).trim();

        switch (cmd) {
          case 'help':
            println('Aether Linux Guest Commands:', 'accent');
            println('  ls | cd <dir> | pwd | mkdir <dir> | touch <file> | cat <file> | rm <name>');
            println('  echo <text> [> file] | uname -a | ps | top | ifconfig');
            println('  ping <host> | curl <url> | js <expr>');
            println('  pkg install <cowsay|matrix|sysinfo> | cowsay <msg> | matrix');
            println('  clear | reboot | poweroff');
            break;

          case 'clear':
            outEl.innerHTML = '';
            break;

          case 'pwd':
            println(guestCwd);
            break;

          case 'uname':
            println('Linux aether-vm 6.6.14-aether-vm #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux');
            break;

          case 'ls': {
            const target = resolveGuest(args[0] || '.');
            const node = getGuestNode(target);
            if (!node || node.type !== 'dir') {
              println(`ls: cannot access '${args[0] || target}': No such directory`, 'err');
              break;
            }
            const names = Object.keys(node.children).sort();
            if (!names.length) println('(empty)', 'muted');
            else {
              println(
                names.map((n) => (node.children[n].type === 'dir' ? n + '/' : n)).join('   '),
                'ok'
              );
            }
            break;
          }

          case 'cd': {
            const target = resolveGuest(args[0] || '/root');
            const node = getGuestNode(target);
            if (!node || node.type !== 'dir') {
              println(`cd: ${args[0]}: No such directory`, 'err');
            } else {
              guestCwd = target;
              updateMeta();
            }
            break;
          }

          case 'mkdir': {
            if (!args[0]) { println('usage: mkdir <dir>', 'err'); break; }
            const full = resolveGuest(args[0]);
            const segs = full.split('/').filter(Boolean);
            const name = segs.pop();
            const parent = getGuestNode('/' + segs.join('/'));
            if (!parent || parent.type !== 'dir') println('mkdir: parent not found', 'err');
            else if (parent.children[name]) println('mkdir: already exists', 'err');
            else parent.children[name] = { type: 'dir', children: {} };
            break;
          }

          case 'touch': {
            if (!args[0]) { println('usage: touch <file>', 'err'); break; }
            const full = resolveGuest(args[0]);
            const segs = full.split('/').filter(Boolean);
            const name = segs.pop();
            const parent = getGuestNode('/' + segs.join('/'));
            if (parent && parent.type === 'dir' && !parent.children[name]) {
              parent.children[name] = { type: 'file', content: '' };
            }
            break;
          }

          case 'cat': {
            if (!args[0]) { println('usage: cat <file>', 'err'); break; }
            const node = getGuestNode(resolveGuest(args[0]));
            if (!node || node.type !== 'file') println(`cat: ${args[0]}: No such file`, 'err');
            else println(node.content || '');
            break;
          }

          case 'rm': {
            if (!args[0]) { println('usage: rm <name>', 'err'); break; }
            const full = resolveGuest(args[0]);
            const segs = full.split('/').filter(Boolean);
            const name = segs.pop();
            const parent = getGuestNode('/' + segs.join('/'));
            if (!parent || !parent.children[name]) println(`rm: cannot remove '${args[0]}'`, 'err');
            else delete parent.children[name];
            break;
          }

          case 'echo':
            println(rest.replace(/^["']|["']$/g, ''));
            break;

          case 'ps':
            println('  PID TTY      TIME CMD');
            println('    1 ?        00:00:01 init');
            println('   14 ttyS0    00:00:00 sh');
            println('   27 ttyS0    00:00:00 aether-netd');
            break;

          case 'top':
            println('Tasks: 3 total, 1 running, 2 sleeping', 'accent');
            println('%Cpu(s): 4.2 us, 1.1 sy, 94.7 id');
            println('MiB Mem: 512.0 total, 444.0 free, 68.0 used');
            break;

          case 'ifconfig':
            println('eth0: flags=4163<UP,BROADCAST,RUNNING>  mtu 1500');
            println('      inet 10.0.2.15  netmask 255.255.255.0  gateway 10.0.2.2', 'ok');
            break;

          case 'ping': {
            const host = args[0] || 'example.com';
            println(`PING ${host} (10.0.2.2) 56(84) bytes of data.`);
            const res = await fetch(`/os-api/curl?url=${encodeURIComponent(host)}`);
            const data = await res.json();
            if (data.ok) {
              println(`64 bytes from ${host}: icmp_seq=1 ttl=57 time=${data.durationMs} ms`, 'ok');
            } else {
              println(`ping: ${host}: ${data.error}`, 'err');
            }
            break;
          }

          case 'curl': {
            if (!args[0]) { println('usage: curl <url>', 'err'); break; }
            const res = await fetch(`/os-api/curl?url=${encodeURIComponent(args[0])}`);
            const data = await res.json();
            if (!data.ok) println(`curl: ${data.error}`, 'err');
            else {
              println(`HTTP ${data.status} ${data.statusText} (${data.durationMs}ms)`, 'ok');
              println((data.bodyPreview || '').slice(0, 700));
            }
            break;
          }

          case 'js':
            if (!rest) { println('usage: js <expression>', 'err'); break; }
            try {
              const fn = new Function(`"use strict"; return (${rest});`);
              println(String(fn()), 'ok');
            } catch (err) {
              println('JS Error: ' + err.message, 'err');
            }
            break;

          case 'pkg':
            if (args[0] === 'install' && args[1]) {
              const pkg = args[1].toLowerCase();
              if (['cowsay', 'matrix', 'sysinfo'].includes(pkg)) {
                println(`Fetching ${pkg} from aether-repo...`, 'muted');
                guestPackages.add(pkg);
                updateMeta();
                println(`Installed ${pkg} successfully.`, 'ok');
              } else {
                println(`Package "${pkg}" not found. Available: cowsay, matrix, sysinfo`, 'err');
              }
            } else {
              println('usage: pkg install <cowsay|matrix|sysinfo>', 'err');
            }
            break;

          case 'cowsay': {
            if (!guestPackages.has('cowsay')) {
              println('cowsay not installed. Run: pkg install cowsay', 'err');
              break;
            }
            const msg = args.join(' ') || 'Moo from Aether Linux!';
            const bar = '-'.repeat(msg.length + 2);
            println(` ${bar}`);
            println(`< ${msg} >`);
            println(` ${bar}`);
            println('        \\   ^__^');
            println('         \\  (oo)\\_______');
            println('            (__)\\       )\\/\\');
            break;
          }

          case 'matrix':
            if (!guestPackages.has('matrix')) {
              println('matrix not installed. Run: pkg install matrix', 'err');
              break;
            }
            println('Starting Matrix... Press q, Esc, or click to exit.', 'ok');
            startMatrix();
            break;

          case 'sysinfo':
            println('Aether Linux Guest VM • x86_64 • 512 MB RAM • Isolated Storage', 'accent');
            break;

          case 'reboot':
            resetCurrent();
            break;

          case 'poweroff':
            powerOffCurrent();
            break;

          default:
            println(`sh: ${cmd}: command not found`, 'err');
        }
      }

      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const val = inp.value;
          inp.value = '';
          execGuest(val);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (histPos + 1 < cmdHistory.length) { histPos++; inp.value = cmdHistory[histPos]; }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (histPos > 0) { histPos--; inp.value = cmdHistory[histPos]; }
          else { histPos = -1; inp.value = ''; }
        }
      });

      screenEl.addEventListener('click', () => inp.focus());

      if (autoBootLines && states['aether-linux'].power === 'booting') {
        const lines = [
          '[    0.000000] Linux version 6.6.14-aether-vm (gcc 13.2.0)',
          '[    0.142010] Memory: 512MB virtual DRAM initialized',
          '[    0.310440] Mounting isolated guest rootfs...',
          '[    0.489200] eth0: virtual NAT link up (10.0.2.15)',
          'Welcome to Aether Linux! Type "help" for commands.',
        ];
        let idx = 0;
        function nextBoot() {
          if (idx < lines.length) {
            println(lines[idx], idx === lines.length - 1 ? 'accent' : 'muted');
            idx++;
            bootTimer = setTimeout(nextBoot, 140);
          } else {
            states['aether-linux'].power = 'on';
            inRow.classList.remove('hidden');
            updateMeta();
            updateToolbar();
            renderSidebar();
            inp.focus();
          }
        }
        nextBoot();
      } else {
        states['aether-linux'].power = 'on';
        println('Aether Linux VM running. Type "help" for commands.', 'accent');
        inRow.classList.remove('hidden');
        updateMeta();
        inp.focus();
      }
    }

    function mountWasmVM(p) {
      const st = states[p.id];
      const iframe = document.createElement('iframe');
      iframe.className = 'browser-frame';
      iframe.setAttribute('allow', 'autoplay; fullscreen; pointer-lock; clipboard-read; clipboard-write');
      iframe.setAttribute('allowfullscreen', '');
      iframe.src = st.useProxy ? toProxyUrl(p.url) : p.url;
      screenEl.innerHTML = '';
      screenEl.appendChild(iframe);
      st.power = 'on';
      updateToolbar();
      renderSidebar();
    }

    function powerOnCurrent() {
      stopTimers();
      const p = selectedProfile();
      const st = states[p.id];
      if (p.kind === 'builtin') {
        st.power = 'booting';
        updateToolbar();
        renderSidebar();
        mountBuiltinVM(true);
      } else {
        mountWasmVM(p);
      }
    }

    function powerOffCurrent() {
      stopTimers();
      const p = selectedProfile();
      states[p.id].power = 'off';
      render();
    }

    function resetCurrent() {
      powerOffCurrent();
      powerOnCurrent();
    }

    function render() {
      stopTimers();
      const p = selectedProfile();
      const st = states[p.id];
      renderSidebar();
      updateToolbar();

      if (st.power === 'off') {
        renderPoweredOff(p);
      } else if (p.kind === 'builtin') {
        mountBuiltinVM(false);
      } else {
        mountWasmVM(p);
      }
    }

    btnOn.addEventListener('click', powerOnCurrent);
    btnReset.addEventListener('click', resetCurrent);
    btnOff.addEventListener('click', powerOffCurrent);

    btnSnap.addEventListener('click', () => {
      guestSnapshot = {
        fs: JSON.stringify(guestFS),
        cwd: guestCwd,
        pkgs: Array.from(guestPackages),
      };
      updateToolbar();
      if (window.AetherOS) window.AetherOS.toast('VM Snapshot saved');
    });

    btnRestore.addEventListener('click', () => {
      if (!guestSnapshot) return;
      guestFS = JSON.parse(guestSnapshot.fs);
      guestCwd = guestSnapshot.cwd;
      guestPackages = new Set(guestSnapshot.pkgs);
      if (states['aether-linux'].power === 'on') {
        mountBuiltinVM(false);
      }
      if (window.AetherOS) window.AetherOS.toast('VM Snapshot restored');
    });

    btnMode.addEventListener('click', () => {
      const p = selectedProfile();
      if (p.kind === 'builtin') return;
      states[p.id].useProxy = !states[p.id].useProxy;
      updateToolbar();
      if (states[p.id].power === 'on') mountWasmVM(p);
    });

    btnFs.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (screenEl.requestFullscreen) screenEl.requestFullscreen().catch(() => {});
    });

    win.onClose = () => {
      stopTimers();
    };

    render();
    return win;
  }

  window.AetherApps.VM = { open };
})();
