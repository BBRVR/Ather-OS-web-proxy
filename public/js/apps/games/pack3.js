(function () {
  'use strict';

  function mountRacer(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="rac-speed">120 MPH</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const spdEl = hud.querySelector('#rac-speed');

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

    const LANES = 4;
    const ROAD_W = 340;
    const keys = { left: false, right: false, nitro: false };
    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let roadOffset = 0;
    let playerX = 0;
    let speed = 340;
    let score = 0;
    let cars = [];
    let spawnTimer = 0;

    function roadLeft() {
      return (width - ROAD_W) * 0.5;
    }

    function resetGame(autoStart = false) {
      playerX = 0;
      speed = 340;
      score = 0;
      cars = [];
      spawnTimer = 0.7;
      updateHud(0);
      spdEl.textContent = '120 MPH';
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

      const base = Math.min(720, 340 + score * 0.25);
      speed = keys.nitro ? base * 1.45 : base;
      spdEl.textContent = `${Math.round(speed * 0.35)} MPH${keys.nitro ? ' [NITRO]' : ''}`;

      roadOffset = (roadOffset + speed * dt) % 60;
      score += dt * (speed * 0.06);
      updateHud(score);

      const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      playerX += move * 320 * dt;
      playerX = Math.max(-ROAD_W * 0.42, Math.min(ROAD_W * 0.42, playerX));

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const lane = Math.floor(Math.random() * LANES);
        const laneW = ROAD_W / LANES;
        const cx = -ROAD_W * 0.5 + laneW * (lane + 0.5);
        cars.push({
          x: cx,
          y: -80,
          w: 42,
          h: 68,
          relSpeed: 110 + Math.random() * 90,
          color: ['#f43f5e', '#fb923c', '#a855f7', '#facc15'][Math.floor(Math.random() * 4)],
          nearMissed: false,
        });
        spawnTimer = Math.max(0.32, 0.9 - score * 0.0005);
      }

      const py = height - 96;
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        c.y += (speed - c.relSpeed) * dt;
        if (c.y > height + 90) {
          cars.splice(i, 1);
          continue;
        }
        if (Math.abs(playerX - c.x) < 36 && Math.abs(py - c.y) < 58) {
          state = 'gameover';
          sfx.playHit();
          overlay.showGameOver(Math.floor(score), getBestScore('racer'), 'Wrecked in traffic!');
          return;
        }
        if (!c.nearMissed && Math.abs(py - c.y) < 62 && Math.abs(playerX - c.x) < 64) {
          c.nearMissed = true;
          score += 20;
          sfx.playPowerup();
        }
      }
    }

    function draw() {
      ctx.fillStyle = '#050812';
      ctx.fillRect(0, 0, width, height);

      const rl = roadLeft();
      ctx.fillStyle = '#111827';
      ctx.fillRect(rl, 0, ROAD_W, height);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rl, 0);
      ctx.lineTo(rl, height);
      ctx.moveTo(rl + ROAD_W, 0);
      ctx.lineTo(rl + ROAD_W, height);
      ctx.stroke();

      // Lane dashes
      const laneW = ROAD_W / LANES;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      for (let l = 1; l < LANES; l++) {
        const lx = rl + l * laneW;
        for (let y = roadOffset - 60; y < height; y += 60) {
          ctx.beginPath();
          ctx.moveTo(lx, y);
          ctx.lineTo(lx, y + 32);
          ctx.stroke();
        }
      }

      // Traffic cars
      const centerX = width * 0.5;
      for (const c of cars) {
        ctx.fillStyle = c.color;
        ctx.fillRect(centerX + c.x - c.w * 0.5, c.y - c.h * 0.5, c.w, c.h);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(centerX + c.x - c.w * 0.36, c.y - c.h * 0.25, c.w * 0.72, 16);
      }

      // Player car
      const px = centerX + playerX;
      const py = height - 96;
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = keys.nitro ? '#facc15' : '#22d3ee';
      ctx.fillStyle = keys.nitro ? '#facc15' : '#22d3ee';
      ctx.fillRect(px - 21, py - 34, 42, 68);
      ctx.fillStyle = '#082f49';
      ctx.fillRect(px - 15, py - 18, 30, 18);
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
      if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(k)) e.preventDefault();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if (k === 'arrowup' || k === 'w' || k === ' ') {
        keys.nitro = true;
        if (state !== 'playing') resetGame(true);
      }
      if (k === 'enter' && state !== 'playing') resetGame(true);
    }

    function onKeyUp(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
      if (k === 'arrowup' || k === 'w' || k === ' ') keys.nitro = false;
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

  function mountPong(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.style.pointerEvents = 'auto';
    hud.innerHTML = `<span id="pong-score">0 : 0</span> &nbsp; <button class="os-btn" id="pong-mode" style="padding:2px 8px;font-size:11px;">Mode: 1P vs AI</button>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const scoreHud = hud.querySelector('#pong-score');
    const modeBtn = hud.querySelector('#pong-mode');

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

    let twoPlayer = false;
    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let p1 = { y: 200, score: 0 };
    let p2 = { y: 200, score: 0 };
    let rallyScore = 0;
    let ball = { x: 400, y: 250, vx: 340, vy: 180 };
    const keys = { w: false, s: false, up: false, down: false };

    function serve(dir = 1) {
      const ang = (Math.random() - 0.5) * 0.9;
      const spd = 380;
      ball = { x: width * 0.5, y: height * 0.5, vx: Math.cos(ang) * spd * dir, vy: Math.sin(ang) * spd };
    }

    function resetGame(autoStart = false) {
      p1 = { y: height * 0.5 - 45, score: 0 };
      p2 = { y: height * 0.5 - 45, score: 0 };
      rallyScore = 0;
      serve(1);
      scoreHud.textContent = '0 : 0';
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

      const padH = 90;
      if (twoPlayer) {
        if (keys.w) p1.y -= 440 * dt;
        if (keys.s) p1.y += 440 * dt;
        if (keys.up) p2.y -= 440 * dt;
        if (keys.down) p2.y += 440 * dt;
      } else {
        if (keys.w || keys.up) p1.y -= 460 * dt;
        if (keys.s || keys.down) p1.y += 460 * dt;
        const target = ball.y - padH * 0.5;
        const diff = target - p2.y;
        p2.y += Math.sign(diff) * Math.min(Math.abs(diff), 330 * dt);
      }

      p1.y = Math.max(8, Math.min(height - padH - 8, p1.y));
      p2.y = Math.max(8, Math.min(height - padH - 8, p2.y));

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.y - 8 < 0) { ball.y = 8; ball.vy = Math.abs(ball.vy); }
      if (ball.y + 8 > height) { ball.y = height - 8; ball.vy = -Math.abs(ball.vy); }

      // Left paddle
      if (ball.vx < 0 && ball.x - 8 <= 34 && ball.x >= 18 && ball.y >= p1.y && ball.y <= p1.y + padH) {
        const hit = (ball.y - (p1.y + padH * 0.5)) / (padH * 0.5);
        const spd = Math.min(760, Math.hypot(ball.vx, ball.vy) * 1.05);
        const ang = hit * 0.95;
        ball.vx = Math.cos(ang) * spd;
        ball.vy = Math.sin(ang) * spd;
        ball.x = 35 + 8;
        rallyScore += 10;
        updateHud(rallyScore);
        sfx.playClick();
      }

      // Right paddle
      if (ball.vx > 0 && ball.x + 8 >= width - 34 && ball.x <= width - 18 && ball.y >= p2.y && ball.y <= p2.y + padH) {
        const hit = (ball.y - (p2.y + padH * 0.5)) / (padH * 0.5);
        const spd = Math.min(760, Math.hypot(ball.vx, ball.vy) * 1.05);
        const ang = hit * 0.95;
        ball.vx = -Math.cos(ang) * spd;
        ball.vy = Math.sin(ang) * spd;
        ball.x = width - 35 - 8;
        sfx.playClick();
      }

      if (ball.x < 0) {
        p2.score += 1;
        sfx.playHit();
        scoreHud.textContent = `${p1.score} : ${p2.score}`;
        if (p2.score >= 7) {
          state = 'gameover';
          overlay.showGameOver(rallyScore, getBestScore('pong'), `${twoPlayer ? 'Player 2' : 'AI'} won ${p2.score}-${p1.score}!`);
          return;
        }
        serve(1);
      } else if (ball.x > width) {
        p1.score += 1;
        rallyScore += 50;
        updateHud(rallyScore);
        sfx.playScore();
        scoreHud.textContent = `${p1.score} : ${p2.score}`;
        if (p1.score >= 7) {
          state = 'gameover';
          overlay.showGameOver(rallyScore, getBestScore('pong'), `Player 1 won ${p1.score}-${p2.score}!`);
          return;
        }
        serve(-1);
      }
    }

    function draw() {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.moveTo(width * 0.5, 0);
      ctx.lineTo(width * 0.5, height);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(20, p1.y, 14, 90);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(width - 34, p2.y, 14, 90);

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    function loop(ts) {
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    modeBtn.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      modeBtn.textContent = twoPlayer ? 'Mode: 2P Local' : 'Mode: 1P vs AI';
      resetGame(true);
    });

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === 'w') keys.w = true;
      if (k === 's') keys.s = true;
      if (k === 'arrowup') keys.up = true;
      if (k === 'arrowdown') keys.down = true;
      if ((k === ' ' || k === 'enter') && state !== 'playing') resetGame(true);
    }

    function onKeyUp(e) {
      const k = e.key.toLowerCase();
      if (k === 'w') keys.w = false;
      if (k === 's') keys.s = false;
      if (k === 'arrowup') keys.up = false;
      if (k === 'arrowdown') keys.down = false;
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

  function mountMinesweeper(ctxObj) {
    const { stageEl, meta, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const ROWS = 12;
    const COLS = 12;
    const MINES = 22;

    const wrap = document.createElement('div');
    wrap.className = 'g2048-wrap';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="ms-hud">Mines Left: ${MINES} &bull; 0s</span>`;
    const gridEl = document.createElement('div');
    gridEl.className = 'mine-grid';
    const hint = document.createElement('div');
    hint.className = 'g2048-hint';
    hint.textContent = 'Left-click to reveal • Right-click to flag mines';

    wrap.appendChild(gridEl);
    wrap.appendChild(hint);
    stageEl.appendChild(wrap);
    stageEl.appendChild(hud);

    const overlay = createOverlay(meta);
    stageEl.appendChild(overlay.el);
    overlay.hide();

    const hudSpan = hud.querySelector('#ms-hud');
    let board = [];
    let firstClick = true;
    let gameOver = false;
    let flags = 0;
    let revealed = 0;
    let seconds = 0;
    let timer = null;

    function placeMines(safeR, safeC) {
      let placed = 0;
      while (placed < MINES) {
        const r = Math.floor(Math.random() * ROWS);
        const c = Math.floor(Math.random() * COLS);
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        if (board[r][c].mine) continue;
        board[r][c].mine = true;
        placed++;
      }
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc].mine) count++;
            }
          }
          board[r][c].adj = count;
        }
      }
    }

    function revealCell(r, c) {
      const cell = board[r][c];
      if (cell.rev || cell.flag) return;
      cell.rev = true;
      revealed++;
      if (cell.mine) return;
      if (cell.adj === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
              revealCell(nr, nc);
            }
          }
        }
      }
    }

    function updateHudText() {
      hudSpan.textContent = `Mines Left: ${Math.max(0, MINES - flags)} • ${seconds}s`;
    }

    function render() {
      gridEl.innerHTML = '';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = board[r][c];
          const btn = document.createElement('button');
          btn.className = 'mine-cell';
          if (cell.rev) {
            btn.classList.add('revealed');
            if (cell.mine) {
              btn.classList.add('mine');
              btn.textContent = '💣';
            } else if (cell.adj > 0) {
              btn.classList.add(`n-${cell.adj}`);
              btn.textContent = String(cell.adj);
            }
          } else if (cell.flag) {
            btn.classList.add('flagged');
            btn.textContent = '🚩';
          }

          btn.addEventListener('click', () => {
            if (gameOver || cell.flag || cell.rev) return;
            if (firstClick) {
              firstClick = false;
              placeMines(r, c);
              timer = setInterval(() => {
                seconds++;
                updateHudText();
              }, 1000);
            }
            revealCell(r, c);
            if (cell.mine) {
              gameOver = true;
              clearInterval(timer);
              for (let rr = 0; rr < ROWS; rr++) {
                for (let cc = 0; cc < COLS; cc++) {
                  if (board[rr][cc].mine) board[rr][cc].rev = true;
                }
              }
              sfx.playHit();
              render();
              overlay.showGameOver(revealed * 10, getBestScore('minesweeper'), 'Stepped on a mine!');
              return;
            }
            sfx.playClick();
            const currentScore = revealed * 10;
            updateHud(currentScore);
            if (revealed === ROWS * COLS - MINES) {
              gameOver = true;
              clearInterval(timer);
              const winScore = currentScore + Math.max(0, 500 - seconds * 3);
              updateHud(winScore);
              sfx.playPowerup();
              render();
              overlay.showGameOver(winScore, getBestScore('minesweeper'), `Cleared all mines in ${seconds}s!`);
              return;
            }
            render();
          });

          btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (gameOver || cell.rev) return;
            cell.flag = !cell.flag;
            flags += cell.flag ? 1 : -1;
            sfx.playClick();
            updateHudText();
            render();
          });

          gridEl.appendChild(btn);
        }
      }
    }

    function resetGame() {
      clearInterval(timer);
      board = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ mine: false, rev: false, flag: false, adj: 0 }))
      );
      firstClick = true;
      gameOver = false;
      flags = 0;
      revealed = 0;
      seconds = 0;
      updateHud(0);
      updateHudText();
      overlay.hide();
      render();
    }

    overlay.onStart(resetGame);
    resetGame();

    return {
      restart: resetGame,
      cleanup: () => clearInterval(timer),
    };
  }

  function mountAim(ctxObj) {
    const { stageEl, meta, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="aim-hud">Time: 30.0s &bull; Combo: 1x &bull; Acc: 100%</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const hudSpan = hud.querySelector('#aim-hud');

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
    let timeLeft = 30;
    let score = 0;
    let combo = 1;
    let shots = 0;
    let hits = 0;
    let targets = [];

    function spawnTarget() {
      const r = 24 + Math.random() * 14;
      targets.push({
        x: 60 + Math.random() * Math.max(80, width - 120),
        y: 70 + Math.random() * Math.max(80, height - 130),
        r,
        maxR: r,
        life: 2.0,
        maxLife: 2.0,
      });
    }

    function resetGame(autoStart = false) {
      timeLeft = 30;
      score = 0;
      combo = 1;
      shots = 0;
      hits = 0;
      targets = [];
      for (let i = 0; i < 3; i++) spawnTarget();
      updateHud(0);
      hudSpan.textContent = 'Time: 30.0s • Combo: 1x • Acc: 100%';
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
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        state = 'gameover';
        const acc = shots ? Math.round((hits / shots) * 100) : 100;
        sfx.playPowerup();
        overlay.showGameOver(score, getBestScore('aim'), `Time's up! Accuracy: ${acc}%`);
        return;
      }

      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        t.life -= dt;
        t.r = t.maxR * Math.max(0.25, t.life / t.maxLife);
        if (t.life <= 0) {
          targets.splice(i, 1);
          combo = 1;
          spawnTarget();
        }
      }
      const acc = shots ? Math.round((hits / shots) * 100) : 100;
      hudSpan.textContent = `Time: ${timeLeft.toFixed(1)}s • Combo: ${combo}x • Acc: ${acc}%`;
    }

    function draw() {
      ctx.fillStyle = '#060a16';
      ctx.fillRect(0, 0, width, height);

      for (const t of targets) {
        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#f43f5e';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#f43f5e';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = '#fda4af';
        ctx.fill();
        ctx.restore();
      }
    }

    function onMouseDown(e) {
      if (state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      shots++;
      let hitAny = false;
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        if (Math.hypot(mx - t.x, my - t.y) <= t.r + 4) {
          targets.splice(i, 1);
          hits++;
          score += 15 * combo;
          combo = Math.min(8, combo + 1);
          sfx.playScore();
          updateHud(score);
          spawnTarget();
          hitAny = true;
          break;
        }
      }
      if (!hitAny) {
        combo = 1;
        sfx.playClick();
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

    canvas.addEventListener('mousedown', onMouseDown);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('mousedown', onMouseDown);
      },
    };
  }

  window.AetherGamesPack3 = {
    racer: mountRacer,
    pong: mountPong,
    minesweeper: mountMinesweeper,
    aim: mountAim,
  };
})();
