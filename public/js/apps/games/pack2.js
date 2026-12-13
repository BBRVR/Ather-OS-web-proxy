(function () {
  'use strict';

  function mountFlappy(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    let width = 800;
    let height = 500;
    function resize() {
      width = Math.max(300, stageEl.clientWidth);
      height = Math.max(240, stageEl.clientHeight);
      canvas.width = width;
      canvas.height = height;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let score = 0;
    let bird = { x: 160, y: 240, vy: 0, r: 14 };
    let pipes = [];
    let spawnTimer = 0;
    let particles = [];

    function resetGame(autoStart = false) {
      score = 0;
      bird = { x: Math.min(180, width * 0.25), y: height * 0.45, vy: 0, r: 14 };
      pipes = [];
      particles = [];
      spawnTimer = 0.6;
      updateHud(0);
      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function flap() {
      if (state !== 'playing') {
        resetGame(true);
        return;
      }
      bird.vy = -380;
      sfx.playJump();
      for (let i = 0; i < 6; i++) {
        particles.push({
          x: bird.x - 10,
          y: bird.y + 4,
          vx: -90 - Math.random() * 80,
          vy: (Math.random() - 0.5) * 90,
          life: 0.35,
        });
      }
    }

    function step(dt) {
      if (state !== 'playing') return;

      const speed = Math.min(340, 210 + score * 4);
      bird.vy += 1080 * dt;
      bird.y += bird.vy * dt;

      if (bird.y - bird.r < 0) {
        bird.y = bird.r;
        bird.vy = 0;
      }
      if (bird.y + bird.r > height - 18) {
        state = 'gameover';
        sfx.playHit();
        overlay.showGameOver(score, getBestScore('flappy'), 'Crashed into the floor!');
        return;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const gap = Math.max(122, 165 - score * 1.2);
        const topH = 55 + Math.random() * Math.max(60, height - gap - 130);
        pipes.push({ x: width + 40, w: 54, topH, gap, passed: false });
        spawnTimer = Math.max(1.05, 1.55 - score * 0.012);
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= speed * dt;
        if (!p.passed && p.x + p.w < bird.x) {
          p.passed = true;
          score += 1;
          sfx.playScore();
          updateHud(score);
        }
        if (p.x + p.w < -60) {
          pipes.splice(i, 1);
          continue;
        }
        if (bird.x + bird.r - 3 > p.x && bird.x - bird.r + 3 < p.x + p.w) {
          if (bird.y - bird.r + 3 < p.topH || bird.y + bird.r - 3 > p.topH + p.gap) {
            state = 'gameover';
            sfx.playHit();
            overlay.showGameOver(score, getBestScore('flappy'), 'Hit a neon laser gate!');
            return;
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
    }

    function draw() {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#040a18');
      bg.addColorStop(1, '#0d1b36');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Floor neon rail
      ctx.fillStyle = '#071226';
      ctx.fillRect(0, height - 18, width, 18);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, height - 18);
      ctx.lineTo(width, height - 18);
      ctx.stroke();

      // Gates
      for (const p of pipes) {
        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x, 0, p.w, p.topH);
        ctx.strokeRect(p.x, 0, p.w, p.topH);

        const botY = p.topH + p.gap;
        const botH = height - 18 - botY;
        ctx.fillRect(p.x, botY, p.w, botH);
        ctx.strokeRect(p.x, botY, p.w, botH);
      }

      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life * 2.5);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(pt.x, pt.y, 4, 4);
      }
      ctx.globalAlpha = 1;

      // Drone
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(Math.max(-0.45, Math.min(0.7, bird.vy * 0.0014)));
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, bird.r, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(5, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function loop(ts) {
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        flap();
      } else if (k === 'enter' && state !== 'playing') {
        resetGame(true);
      }
    }

    canvas.addEventListener('mousedown', flap);
    window.addEventListener('keydown', onKeyDown);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('mousedown', flap);
        window.removeEventListener('keydown', onKeyDown);
      },
    };
  }

  function mountSnake(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    let width = 800;
    let height = 500;
    function resize() {
      width = Math.max(300, stageEl.clientWidth);
      height = Math.max(240, stageEl.clientHeight);
      canvas.width = width;
      canvas.height = height;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    const COLS = 28;
    const ROWS = 18;
    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let moveAccum = 0;
    let snake = [];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let food = { x: 18, y: 9 };
    let bonus = null;
    let score = 0;

    function placeFood() {
      while (true) {
        const fx = Math.floor(Math.random() * COLS);
        const fy = Math.floor(Math.random() * ROWS);
        if (!snake.some((s) => s.x === fx && s.y === fy)) {
          return { x: fx, y: fy };
        }
      }
    }

    function resetGame(autoStart = false) {
      snake = [
        { x: 10, y: 9 },
        { x: 9, y: 9 },
        { x: 8, y: 9 },
        { x: 7, y: 9 },
      ];
      dir = { x: 1, y: 0 };
      nextDir = { x: 1, y: 0 };
      food = placeFood();
      bonus = null;
      score = 0;
      moveAccum = 0;
      updateHud(0);
      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function step(dt) {
      if (state !== 'playing') return;

      if (bonus) {
        bonus.ttl -= dt;
        if (bonus.ttl <= 0) bonus = null;
      }

      const interval = Math.max(0.058, 0.135 - score * 0.00055);
      moveAccum += dt;
      if (moveAccum < interval) return;
      moveAccum -= interval;

      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

      if (
        head.x < 0 ||
        head.x >= COLS ||
        head.y < 0 ||
        head.y >= ROWS ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        state = 'gameover';
        sfx.playHit();
        overlay.showGameOver(score, getBestScore('snake'), 'Collision!');
        return;
      }

      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10;
        sfx.playScore();
        updateHud(score);
        food = placeFood();
        if (!bonus && Math.random() < 0.25) {
          const b = placeFood();
          bonus = { x: b.x, y: b.y, ttl: 6 };
        }
      } else if (bonus && head.x === bonus.x && head.y === bonus.y) {
        score += 35;
        sfx.playPowerup();
        updateHud(score);
        bonus = null;
      } else {
        snake.pop();
      }
    }

    function draw() {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, width, height);

      const cell = Math.floor(Math.min((width - 40) / COLS, (height - 40) / ROWS));
      const boardW = cell * COLS;
      const boardH = cell * ROWS;
      const ox = Math.floor((width - boardW) / 2);
      const oy = Math.floor((height - boardH) / 2);

      ctx.fillStyle = '#0c1324';
      ctx.fillRect(ox, oy, boardW, boardH);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, boardW, boardH);

      // Subtle grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 1; x < COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(ox + x * cell, oy);
        ctx.lineTo(ox + x * cell, oy + boardH);
        ctx.stroke();
      }
      for (let y = 1; y < ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + y * cell);
        ctx.lineTo(ox + boardW, oy + y * cell);
        ctx.stroke();
      }

      // Food
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#f43f5e';
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(ox + food.x * cell + cell * 0.5, oy + food.y * cell + cell * 0.5, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (bonus) {
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#facc15';
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ox + bonus.x * cell + cell * 0.5, oy + bonus.y * cell + cell * 0.5, cell * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Snake
      for (let i = snake.length - 1; i >= 0; i--) {
        const s = snake[i];
        const isHead = i === 0;
        ctx.fillStyle = isHead ? '#4ade80' : `hsl(${155 + (i * 3) % 40}, 78%, 48%)`;
        const pad = isHead ? 1 : 2;
        ctx.fillRect(ox + s.x * cell + pad, oy + s.y * cell + pad, cell - pad * 2, cell - pad * 2);
      }
    }

    function loop(ts) {
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if ((k === 'arrowup' || k === 'w') && dir.y !== 1) nextDir = { x: 0, y: -1 };
      else if ((k === 'arrowdown' || k === 's') && dir.y !== -1) nextDir = { x: 0, y: 1 };
      else if ((k === 'arrowleft' || k === 'a') && dir.x !== 1) nextDir = { x: -1, y: 0 };
      else if ((k === 'arrowright' || k === 'd') && dir.x !== -1) nextDir = { x: 1, y: 0 };
      else if ((k === ' ' || k === 'enter') && state !== 'playing') resetGame(true);
    }

    window.addEventListener('keydown', onKeyDown);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('keydown', onKeyDown);
      },
    };
  }

  function mountTetris(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="tet-info">Lines: 0 &bull; Lvl 1</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const infoEl = hud.querySelector('#tet-info');

    let width = 800;
    let height = 500;
    function resize() {
      width = Math.max(300, stageEl.clientWidth);
      height = Math.max(240, stageEl.clientHeight);
      canvas.width = width;
      canvas.height = height;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    const COLS = 10;
    const ROWS = 20;
    const SHAPES = [
      { m: [[1, 1, 1, 1]], c: '#22d3ee' },
      { m: [[1, 1], [1, 1]], c: '#facc15' },
      { m: [[0, 1, 0], [1, 1, 1]], c: '#a855f7' },
      { m: [[0, 1, 1], [1, 1, 0]], c: '#4ade80' },
      { m: [[1, 1, 0], [0, 1, 1]], c: '#f43f5e' },
      { m: [[1, 0, 0], [1, 1, 1]], c: '#3b82f6' },
      { m: [[0, 0, 1], [1, 1, 1]], c: '#fb923c' },
    ];

    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let dropAccum = 0;
    let board = [];
    let piece = null;
    let nextPiece = null;
    let score = 0;
    let lines = 0;

    function randomPiece() {
      const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      return { m: s.m.map((r) => r.slice()), c: s.c, x: 3, y: 0 };
    }

    function collides(p, dx = 0, dy = 0, mat = p.m) {
      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
          if (!mat[r][c]) continue;
          const nx = p.x + c + dx;
          const ny = p.y + r + dy;
          if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
          if (ny >= 0 && board[ny][nx]) return true;
        }
      }
      return false;
    }

    function rotateMat(mat) {
      const rows = mat.length;
      const cols = mat[0].length;
      const out = Array.from({ length: cols }, () => Array(rows).fill(0));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          out[c][rows - 1 - r] = mat[r][c];
        }
      }
      return out;
    }

    function lockPiece() {
      for (let r = 0; r < piece.m.length; r++) {
        for (let c = 0; c < piece.m[r].length; c++) {
          if (!piece.m[r][c]) continue;
          const py = piece.y + r;
          if (py < 0) {
            state = 'gameover';
            sfx.playHit();
            overlay.showGameOver(score, getBestScore('tetris'), 'Stack topped out!');
            return;
          }
          board[py][piece.x + c] = piece.c;
        }
      }

      let cleared = 0;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every((cell) => cell !== null)) {
          board.splice(r, 1);
          board.unshift(Array(COLS).fill(null));
          cleared++;
          r++;
        }
      }

      if (cleared > 0) {
        const pts = [0, 100, 300, 500, 800][cleared] || 800;
        score += pts * (1 + Math.floor(lines / 10));
        lines += cleared;
        sfx.playPowerup();
        updateHud(score);
      } else {
        score += 10;
        sfx.playClick();
        updateHud(score);
      }

      const lvl = 1 + Math.floor(lines / 10);
      infoEl.textContent = `Lines: ${lines} • Lvl ${lvl}`;

      piece = nextPiece;
      piece.x = Math.floor((COLS - piece.m[0].length) / 2);
      piece.y = 0;
      nextPiece = randomPiece();
      if (collides(piece)) {
        state = 'gameover';
        sfx.playHit();
        overlay.showGameOver(score, getBestScore('tetris'), 'Stack topped out!');
      }
    }

    function resetGame(autoStart = false) {
      board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      score = 0;
      lines = 0;
      dropAccum = 0;
      piece = randomPiece();
      nextPiece = randomPiece();
      updateHud(0);
      infoEl.textContent = 'Lines: 0 • Lvl 1';
      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function step(dt) {
      if (state !== 'playing') return;
      const lvl = 1 + Math.floor(lines / 10);
      const interval = Math.max(0.11, 0.72 - (lvl - 1) * 0.065);
      dropAccum += dt;
      if (dropAccum >= interval) {
        dropAccum = 0;
        if (!collides(piece, 0, 1)) {
          piece.y += 1;
        } else {
          lockPiece();
        }
      }
    }

    function draw() {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, width, height);

      const cell = Math.floor(Math.min((height - 40) / ROWS, (width - 220) / COLS));
      const bw = cell * COLS;
      const bh = cell * ROWS;
      const ox = Math.floor((width - bw) / 2) - 40;
      const oy = Math.floor((height - bh) / 2);

      ctx.fillStyle = '#0c1326';
      ctx.fillRect(ox, oy, bw, bh);
      ctx.strokeStyle = 'rgba(99, 141, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c]) {
            ctx.fillStyle = board[r][c];
            ctx.fillRect(ox + c * cell + 1, oy + r * cell + 1, cell - 2, cell - 2);
          }
        }
      }

      if (piece && state === 'playing') {
        // Ghost landing preview
        let gy = piece.y;
        while (!collides(piece, 0, gy - piece.y + 1)) gy++;
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        for (let r = 0; r < piece.m.length; r++) {
          for (let c = 0; c < piece.m[r].length; c++) {
            if (piece.m[r][c]) {
              ctx.fillRect(ox + (piece.x + c) * cell + 1, oy + (gy + r) * cell + 1, cell - 2, cell - 2);
            }
          }
        }

        // Active piece
        ctx.fillStyle = piece.c;
        for (let r = 0; r < piece.m.length; r++) {
          for (let c = 0; c < piece.m[r].length; c++) {
            if (piece.m[r][c] && piece.y + r >= 0) {
              ctx.fillRect(ox + (piece.x + c) * cell + 1, oy + (piece.y + r) * cell + 1, cell - 2, cell - 2);
            }
          }
        }
      }

      // Next piece box
      const nx = ox + bw + 24;
      const ny = oy + 10;
      ctx.fillStyle = '#0c1326';
      ctx.fillRect(nx, ny, 120, 110);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.strokeRect(nx, ny, 120, 110);
      ctx.fillStyle = '#9aa7c7';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('NEXT', nx + 12, ny + 22);
      if (nextPiece) {
        const s = 20;
        ctx.fillStyle = nextPiece.c;
        for (let r = 0; r < nextPiece.m.length; r++) {
          for (let c = 0; c < nextPiece.m[r].length; c++) {
            if (nextPiece.m[r][c]) {
              ctx.fillRect(nx + 24 + c * s, ny + 40 + r * s, s - 2, s - 2);
            }
          }
        }
      }
    }

    function loop(ts) {
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (state !== 'playing') {
        if (k === ' ' || k === 'enter') resetGame(true);
        return;
      }
      if ((k === 'arrowleft' || k === 'a') && !collides(piece, -1, 0)) piece.x -= 1;
      else if ((k === 'arrowright' || k === 'd') && !collides(piece, 1, 0)) piece.x += 1;
      else if (k === 'arrowdown' || k === 's') {
        if (!collides(piece, 0, 1)) piece.y += 1;
      } else if (k === 'arrowup' || k === 'w') {
        const rot = rotateMat(piece.m);
        if (!collides(piece, 0, 0, rot)) piece.m = rot;
        else if (!collides(piece, -1, 0, rot)) { piece.x -= 1; piece.m = rot; }
        else if (!collides(piece, 1, 0, rot)) { piece.x += 1; piece.m = rot; }
      } else if (k === ' ') {
        while (!collides(piece, 0, 1)) piece.y += 1;
        lockPiece();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('keydown', onKeyDown);
      },
    };
  }

  function mountShooter(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="sht-info">Lives: 3 &bull; Wave 1</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const infoEl = hud.querySelector('#sht-info');

    let width = 800;
    let height = 500;
    function resize() {
      width = Math.max(300, stageEl.clientWidth);
      height = Math.max(240, stageEl.clientHeight);
      canvas.width = width;
      canvas.height = height;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    const keys = { left: false, right: false, fire: false };
    let player = { x: 400, w: 38, cooldown: 0 };
    let bullets = [];
    let enemyBullets = [];
    let enemies = [];
    let enemyDir = 1;
    let wave = 1;
    let lives = 3;
    let score = 0;

    function spawnWave() {
      enemies = [];
      const cols = Math.min(10, 7 + Math.floor(wave / 2));
      const rows = Math.min(5, 3 + Math.floor(wave / 2));
      const startX = (width - cols * 52) * 0.5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          enemies.push({
            x: startX + c * 52,
            y: 54 + r * 38,
            w: 32,
            h: 22,
            color: ['#f43f5e', '#fb923c', '#a855f7', '#38bdf8', '#4ade80'][r % 5],
            alive: true,
          });
        }
      }
      enemyDir = 1;
    }

    function resetGame(autoStart = false) {
      player = { x: width * 0.5, w: 38, cooldown: 0 };
      bullets = [];
      enemyBullets = [];
      wave = 1;
      lives = 3;
      score = 0;
      spawnWave();
      updateHud(0);
      infoEl.textContent = `Lives: ${lives} • Wave ${wave}`;
      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function step(dt) {
      if (state !== 'playing') return;

      const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      player.x = Math.max(28, Math.min(width - 28, player.x + move * 420 * dt));

      player.cooldown = Math.max(0, player.cooldown - dt);
      if (keys.fire && player.cooldown <= 0) {
        bullets.push({ x: player.x, y: height - 52, vy: -580 });
        player.cooldown = 0.2;
        sfx.playLaser();
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y += bullets[i].vy * dt;
        if (bullets[i].y < -10) bullets.splice(i, 1);
      }

      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const eb = enemyBullets[i];
        eb.y += eb.vy * dt;
        if (eb.y > height + 10) {
          enemyBullets.splice(i, 1);
          continue;
        }
        if (Math.abs(eb.x - player.x) < 18 && eb.y > height - 48 && eb.y < height - 22) {
          enemyBullets.splice(i, 1);
          lives -= 1;
          sfx.playHit();
          infoEl.textContent = `Lives: ${lives} • Wave ${wave}`;
          if (lives <= 0) {
            state = 'gameover';
            overlay.showGameOver(score, getBestScore('shooter'), 'Ship destroyed!');
            return;
          }
        }
      }

      // Move enemies
      let hitEdge = false;
      const eSpeed = (58 + wave * 14) * enemyDir;
      for (const en of enemies) {
        if (!en.alive) continue;
        en.x += eSpeed * dt;
        if (en.x < 24 || en.x + en.w > width - 24) hitEdge = true;
        if (Math.random() < (0.18 + wave * 0.04) * dt) {
          enemyBullets.push({ x: en.x + en.w * 0.5, y: en.y + en.h, vy: 260 + wave * 20 });
        }
      }

      if (hitEdge) {
        enemyDir *= -1;
        for (const en of enemies) {
          en.y += 18;
          if (en.alive && en.y + en.h >= height - 54) {
            state = 'gameover';
            sfx.playHit();
            overlay.showGameOver(score, getBestScore('shooter'), 'Drones breached your defense!');
            return;
          }
        }
      }

      // Bullet vs enemy
      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        for (const en of enemies) {
          if (!en.alive) continue;
          if (b.x > en.x && b.x < en.x + en.w && b.y > en.y && b.y < en.y + en.h) {
            en.alive = false;
            bullets.splice(bi, 1);
            score += 30;
            sfx.playScore();
            updateHud(score);
            break;
          }
        }
      }

      if (enemies.every((e) => !e.alive)) {
        wave += 1;
        score += 120;
        sfx.playPowerup();
        updateHud(score);
        infoEl.textContent = `Lives: ${lives} • Wave ${wave}`;
        spawnWave();
      }
    }

    function draw() {
      ctx.fillStyle = '#050814';
      ctx.fillRect(0, 0, width, height);

      for (const en of enemies) {
        if (!en.alive) continue;
        ctx.fillStyle = en.color;
        ctx.fillRect(en.x, en.y, en.w, en.h);
        ctx.fillStyle = '#050814';
        ctx.fillRect(en.x + 6, en.y + 6, 5, 5);
        ctx.fillRect(en.x + en.w - 11, en.y + 6, 5, 5);
      }

      ctx.fillStyle = '#22d3ee';
      for (const b of bullets) ctx.fillRect(b.x - 2, b.y - 10, 4, 12);

      ctx.fillStyle = '#f43f5e';
      for (const eb of enemyBullets) ctx.fillRect(eb.x - 2.5, eb.y, 5, 10);

      // Player ship
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(player.x, height - 48);
      ctx.lineTo(player.x + 19, height - 22);
      ctx.lineTo(player.x - 19, height - 22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function loop(ts) {
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        keys.fire = true;
        if (state !== 'playing') resetGame(true);
      }
      if (k === 'enter' && state !== 'playing') resetGame(true);
    }

    function onKeyUp(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
      if (k === ' ' || k === 'arrowup' || k === 'w') keys.fire = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      },
    };
  }

  window.AetherGamesPack2 = {
    flappy: mountFlappy,
    snake: mountSnake,
    tetris: mountTetris,
    shooter: mountShooter,
  };
})();
