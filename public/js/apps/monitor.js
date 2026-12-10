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
      title: 'Network Monitor',
      icon: '&#x1F4CA;',
      width: 820,
      height: 520,
      minWidth: 520,
      minHeight: 340,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="monitor-shell">
        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-label">Total Requests</div>
            <div class="stat-value" id="mon-total">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Active Connections</div>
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
    `;

    const totalEl = body.querySelector('#mon-total');
    const activeEl = body.querySelector('#mon-active');
    const bytesEl = body.querySelector('#mon-bytes');
    const sysEl = body.querySelector('#mon-sys');
    const filterEl = body.querySelector('.monitor-filter');
    const tbody = body.querySelector('#mon-tbody');
    let latestLogs = [];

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
          <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></td>
          <td></td>
          <td></td>
          <td></td>
        `;
        const tds = tr.querySelectorAll('td');
        tds[0].querySelector('strong').textContent = l.method;
        tds[1].querySelector('span').textContent = String(l.status);
        tds[2].textContent = l.url;
        tds[2].title = l.url + ' (Click to open in Aether Browser)';
        tds[3].textContent = l.contentType || '-';
        tds[4].textContent = formatBytes(l.bytes);
        tds[5].textContent = `${l.durationMs}ms`;
        tr.addEventListener('click', () => {
          window.AetherApps.Browser.openUrlInBrowser(l.url);
        });
        tbody.appendChild(tr);
      }
    }

    async function refresh() {
      try {
        const res = await fetch('/os-api/system');
        const data = await res.json();
        totalEl.textContent = String(data.stats.totalRequests);
        activeEl.textContent = String(data.stats.activeRequests);
        bytesEl.textContent = formatBytes(data.stats.totalBytes);
        sysEl.textContent = `${data.uptime}s / ${data.memoryMB}MB`;
        latestLogs = data.logs || [];
        renderRows();
      } catch {
        // ignore transient errors
      }
    }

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
