(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  function open() {
    const win = window.AetherWM.open({
      appId: 'calculator',
      title: 'Calculator',
      iconName: 'calculator',
      width: 340,
      height: 490,
      minWidth: 290,
      minHeight: 410,
    });

    const body = win.bodyEl;
    body.innerHTML = `
      <div class="calc-shell">
        <div class="calc-display">
          <div class="calc-expr" id="calc-expr"></div>
          <div class="calc-val" id="calc-val">0</div>
        </div>
        <div class="calc-grid">
          <button class="calc-btn" data-act="pct">%</button>
          <button class="calc-btn" data-act="ce">CE</button>
          <button class="calc-btn" data-act="c">C</button>
          <button class="calc-btn" data-act="back">&#x232B;</button>

          <button class="calc-btn" data-act="inv">1/x</button>
          <button class="calc-btn" data-act="sq">x&sup2;</button>
          <button class="calc-btn" data-act="sqrt">&radic;x</button>
          <button class="calc-btn" data-op="/">&divide;</button>

          <button class="calc-btn num" data-num="7">7</button>
          <button class="calc-btn num" data-num="8">8</button>
          <button class="calc-btn num" data-num="9">9</button>
          <button class="calc-btn" data-op="*">&times;</button>

          <button class="calc-btn num" data-num="4">4</button>
          <button class="calc-btn num" data-num="5">5</button>
          <button class="calc-btn num" data-num="6">6</button>
          <button class="calc-btn" data-op="-">&minus;</button>

          <button class="calc-btn num" data-num="1">1</button>
          <button class="calc-btn num" data-num="2">2</button>
          <button class="calc-btn num" data-num="3">3</button>
          <button class="calc-btn" data-op="+">+</button>

          <button class="calc-btn num" data-act="sign">&plusmn;</button>
          <button class="calc-btn num" data-num="0">0</button>
          <button class="calc-btn num" data-act="dot">.</button>
          <button class="calc-btn eq" data-act="eq">=</button>
        </div>
      </div>
    `;

    const exprEl = body.querySelector('#calc-expr');
    const valEl = body.querySelector('#calc-val');

    let cur = '0';
    let acc = null;
    let op = null;
    let resetNext = false;

    function formatNum(n) {
      if (!Number.isFinite(n)) return 'Error';
      return String(Math.round(n * 1e12) / 1e12);
    }

    function update() {
      valEl.textContent = cur;
      exprEl.textContent = acc !== null && op ? `${acc} ${op}` : '';
    }

    function compute(a, b, operator) {
      if (operator === '+') return a + b;
      if (operator === '-') return a - b;
      if (operator === '*') return a * b;
      if (operator === '/') return b === 0 ? NaN : a / b;
      return b;
    }

    function inputDigit(d) {
      if (resetNext || cur === '0' || cur === 'Error') {
        cur = d;
        resetNext = false;
      } else if (cur.length < 16) {
        cur += d;
      }
      update();
    }

    function setOp(nextOp) {
      const val = Number(cur);
      if (acc === null) {
        acc = val;
      } else if (!resetNext && op) {
        acc = compute(acc, val, op);
        cur = formatNum(acc);
      }
      op = nextOp;
      resetNext = true;
      update();
    }

    function equals() {
      if (acc === null || !op) return;
      const val = Number(cur);
      const res = compute(acc, val, op);
      exprEl.textContent = `${acc} ${op} ${val} =`;
      cur = formatNum(res);
      acc = null;
      op = null;
      resetNext = true;
      valEl.textContent = cur;
    }

    function handleAction(act) {
      const val = Number(cur);
      if (act === 'c') {
        cur = '0'; acc = null; op = null; resetNext = false;
      } else if (act === 'ce') {
        cur = '0'; resetNext = false;
      } else if (act === 'back') {
        cur = cur.length > 1 && !resetNext ? cur.slice(0, -1) : '0';
      } else if (act === 'dot') {
        if (resetNext) { cur = '0.'; resetNext = false; }
        else if (!cur.includes('.')) cur += '.';
      } else if (act === 'sign') {
        if (cur !== '0') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur;
      } else if (act === 'pct') {
        cur = formatNum(val / 100);
      } else if (act === 'inv') {
        cur = formatNum(val === 0 ? NaN : 1 / val);
        resetNext = true;
      } else if (act === 'sq') {
        cur = formatNum(val * val);
        resetNext = true;
      } else if (act === 'sqrt') {
        cur = formatNum(val < 0 ? NaN : Math.sqrt(val));
        resetNext = true;
      } else if (act === 'eq') {
        equals();
        return;
      }
      update();
    }

    body.querySelectorAll('.calc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.num) inputDigit(btn.dataset.num);
        else if (btn.dataset.op) setOp(btn.dataset.op);
        else if (btn.dataset.act) handleAction(btn.dataset.act);
      });
    });

    function onKeyDown(e) {
      const focused = window.AetherWM.getFocused();
      if (!focused || focused.id !== win.id) return;
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); inputDigit(e.key); }
      else if (['+', '-', '*', '/'].includes(e.key)) { e.preventDefault(); setOp(e.key); }
      else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); equals(); }
      else if (e.key === 'Backspace') { e.preventDefault(); handleAction('back'); }
      else if (e.key === '.') { e.preventDefault(); handleAction('dot'); }
      else if (e.key === 'Escape') { e.preventDefault(); handleAction('c'); }
    }

    window.addEventListener('keydown', onKeyDown);
    win.onClose = () => window.removeEventListener('keydown', onKeyDown);
    update();
    return win;
  }

  window.AetherApps.Calculator = { open };
})();
