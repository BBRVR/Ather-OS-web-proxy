(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function open() {
    const win = window.AetherWM.open({
      appId: 'monitor',
      title: 'Task Manager',
      iconName: 'monitor',
      width: 840,
      height: 550,
      minWidth: 520,
      minHeight: 360,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="monitor-shell">
        <div class="tm-tabs">
          <button class="os-btn primary" data-tm="network">Network &amp; Proxy</button>
          <button class="os-btn" data-tm="processes">Processes (<span id="tm-proc-cnt">0</span>)</button>
        </div>

        <div id="tm-network-view" style="display:flex;flex-direction:column;gap:10px;flex:1;min-height:0;">
          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-label">Requests (Active)</div>
              <div class="stat-value" id="mon-total">0</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Shield Ads Blocked</div>
              <div class="stat-value" id="mon-active">0</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Data Transferred</div>
              <div class="stat-value" id="mon-bytes">0 B</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Server Uptime / RAM</div>
              <div class="stat-value" id="mon-sys">0s</div>
            </div>
          </div>
          <canvas class="tm-sparkline" id="tm-spark" width="780" height="62"></canvas>
          <div class="monitor-controls">
            <input class="monitor-filter" type="text" placeholder="Filter by host, URL, method, or status..." />
            <button class="os-btn" id="mon-refresh">Refresh</button>
            <button class="os-btn danger" id="mon-clear">Clear Logs</button>
          </div>
          <div class="monitor-table-wrap">
            <table class="monitor-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Status</th>
                  <th>URL</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Latency</th>
                </tr>
              </thead>
              <tbody id="mon-tbody"></tbody>
            </table>
          </div>
        </div>

        <div id="tm-processes-view" class="hidden" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;">
          <div class="monitor-table-wrap">
            <table class="monitor-table">
              <thead>
                <tr>
                  <th>App / Window Title</th>
                  <th>App ID</th>
                  <th>State</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="tm-proc-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const netView = body.querySelector('#tm-network-view');
    const procView = body.querySelector('#tm-processes-view');
    const procCnt = body.querySelector('#tm-proc-cnt');
    const procTbody = body.querySelector('#tm-proc-tbody');
    const totalEl = body.querySelector('#mon-total');
    const activeEl = body.querySelector('#mon-active');
    const bytesEl = body.querySelector('#mon-bytes');
    const sysEl = body.querySelector('#mon-sys');
    const sparkCanvas = body.querySelector('#tm-spark');
    const filterEl = body.querySelector('.monitor-filter');
    const tbody = body.querySelector('#mon-tbody');

    let latestLogs = [];
    let prevTotal = null;
    const reqHistory = new Array(32).fill(0);

    function drawSparkline() {
      const ctx = sparkCanvas.getContext('2d');
      const w = sparkCanvas.width;
      const h = sparkCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const maxVal = Math.max(4, ...reqHistory);
      ctx.beginPath();
      reqHistory.forEach((val, i) => {
        const x = (i / (reqHistory.length - 1)) * w;
        const y = h - 8 - (val / maxVal) * (h - 18);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#4cc2ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(76, 194, 255, 0.14)';
      ctx.fill();
    }

    function renderProcesses() {
      const wins = window.AetherWM.getWindows(true);
      procCnt.textContent = String(wins.length);
      procTbody.innerHTML = '';
      for (const w of wins) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong></strong></td>
          <td></td>
          <td></td>
          <td><button class="os-btn danger" style="padding:3px 9px;font-size:11.5px;">End task</button></td>
        `;
        const tds = tr.querySelectorAll('td');
        tds[0].querySelector('strong').textContent = w.title;
        tds[1].textContent = w.appId;
        const st = w.minimized ? 'Minimized' : w.maximized ? 'Maximized' : 'Running';
        tds[2].textContent = `WS${w.workspace || 1} · ${st}`;
        tds[3].querySelector('button').addEventListener('click', () => {
          window.AetherWM.close(w.id);
          renderProcesses();
        });
        procTbody.appendChild(tr);
      }
    }

    function renderRows() {
      const q = filterEl.value.trim().toLowerCase();
      const filtered = q
        ? latestLogs.filter(
            (l) =>
              l.url.toLowerCase().includes(q) ||
              l.method.toLowerCase().includes(q) ||
              String(l.status).includes(q) ||
              (l.contentType || '').toLowerCase().includes(q)
          )
        : latestLogs;

      tbody.innerHTML = '';
      for (const l of filtered) {
        const tr = document.createElement('tr');
        const cls = l.status >= 400 ? 'status-4xx' : l.status >= 300 ? 'status-3xx' : 'status-2xx';
        tr.innerHTML = `
          <td><strong></strong></td>
          <td><span class="status-pill-code ${cls}"></span></td>
          <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;"></td>
          <td></td>
          <td></td>
          <td></td>
        `;
        const tds = tr.querySelectorAll('td');
        tds[0].querySelector('strong').textContent = l.method;
        tds[1].querySelector('span').textContent = String(l.status);
        tds[2].textContent = l.url;
        tds[2].title = l.url + ' (Click to open in Web Browser)';
        tds[3].textContent = l.contentType || '-';
        tds[4].textContent = formatBytes(l.bytes);
        tds[5].textContent = `${l.durationMs}ms`;
        tds[2].addEventListener('click', () => {
          window.AetherApps.Browser.openUrlInBrowser(l.url);
        });
        tbody.appendChild(tr);
      }
    }

    async function refresh() {
      renderProcesses();
      try {
        const res = await fetch('/os-api/system');
        const data = await res.json();
        const total = data.stats.totalRequests || 0;
        const delta = prevTotal === null ? 0 : Math.max(0, total - prevTotal);
        prevTotal = total;
        reqHistory.push(delta);
        if (reqHistory.length > 32) reqHistory.shift();
        drawSparkline();

        totalEl.textContent = `${total} (${data.stats.activeRequests})`;
        activeEl.textContent = `${data.stats.adsBlocked || 0} (${data.shieldEnabled === false ? 'OFF' : 'ON'})`;
        bytesEl.textContent = formatBytes(data.stats.totalBytes);
        sysEl.textContent = `${data.uptime}s / ${data.memoryMB}MB`;
        latestLogs = data.logs || [];
        renderRows();
      } catch {
        // ignore transient errors
      }
    }

    body.querySelectorAll('[data-tm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const isNet = btn.dataset.tm === 'network';
        body.querySelectorAll('[data-tm]').forEach((b) => b.classList.toggle('primary', b === btn));
        netView.classList.toggle('hidden', !isNet);
        procView.classList.toggle('hidden', isNet);
        if (!isNet) renderProcesses();
      });
    });

    filterEl.addEventListener('input', renderRows);
    body.querySelector('#mon-refresh').addEventListener('click', refresh);
    body.querySelector('#mon-clear').addEventListener('click', async () => {
      await fetch('/os-api/logs/clear', { method: 'POST' });
      refresh();
    });

    const timer = setInterval(refresh, 2000);
    win.onClose = () => clearInterval(timer);
    refresh();
    return win;
  }

  window.AetherApps.Monitor = { open };
})();
