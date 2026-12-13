(function () {
  'use strict';

  function mountSlope(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="slope-speed">Speed: 1.0x</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const speedHud = hud.querySelector('#slope-speed');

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

    const SEG_LEN = 26;
    const VISIBLE_SEGS = 44;
    const keys = { left: false, right: false, jump: false };

    let state = 'ready';
    let rafId = 0;
    let lastTime = 0;
    let camZ = 0;
    let ballX = 0;
    let ballY = 0;
    let ballVx = 0;
    let ballVy = 0;
    let speed = 155;
    let boostTimer = 0;
    let camRoll = 0;
    let ballAngle = 0;
    let grounded = true;
    let score = 0;
    let segments = [];
    let trail = [];
    let nextSegIdx = 0;

    function generateSegment(idx) {
      const isSafeStart = idx < 14;
      const wave = isSafeStart ? 0 : Math.sin(idx * 0.14) * 58 + Math.cos(idx * 0.06) * 32;
      const halfW = Math.max(82, 138 - Math.min(44, idx * 0.06));
      const isGap = !isSafeStart && idx % 29 >= 26;
      const prevWasGap = !isSafeStart && (idx - 1) % 29 >= 26;
      const isRamp = !isSafeStart && !isGap && (idx + 1) % 29 === 26;
      const isBoost = !isSafeStart && !isGap && !isRamp && idx % 19 === 0;

      const obstacles = [];
      if (!isSafeStart && !isGap && !prevWasGap && !isRamp && idx % 3 === 0) {
        const count = idx > 75 && idx % 6 === 0 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const margin = halfW - 26;
          const offsetX = (Math.random() * 2 - 1) * margin;
          const moving = idx > 30 && Math.random() < 0.35;
          obstacles.push({
            offsetX,
            w: 24 + Math.random() * 14,
            h: 24 + Math.random() * 16,
            moving,
            phase: Math.random() * Math.PI * 2,
            moveAmp: margin * 0.6,
          });
        }
      }

      return { idx, z: idx * SEG_LEN, centerX: wave, halfW, isGap, isRamp, isBoost, obstacles };
    }

    function resetGame(autoStart = false) {
      segments = [];
      trail = [];
      nextSegIdx = 0;
      for (let i = 0; i < VISIBLE_SEGS + 12; i++) {
        segments.push(generateSegment(nextSegIdx++));
      }
      camZ = 0;
      ballX = 0;
      ballY = 0;
      ballVx = 0;
      ballVy = 0;
      speed = 155;
      boostTimer = 0;
      camRoll = 0;
      ballAngle = 0;
      grounded = true;
      score = 0;
      updateHud(0);
      speedHud.textContent = 'Speed: 1.0x';

      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function project(wx, wy, wz) {
      const dz = wz - camZ;
      if (dz <= 4) return null;
      const focal = Math.min(width, height) * 0.72;
      const scale = focal / dz;
      const camY = 58 + ballY * 0.55;
      const relX = wx - ballX * 0.82;
      const relY = wy - camY - dz * 0.17;
      const cosR = Math.cos(camRoll);
      const sinR = Math.sin(camRoll);
      const rx = relX * cosR - relY * sinR;
      const ry = relX * sinR + relY * cosR;
      return {
        sx: width * 0.5 + rx * scale,
        sy: height * 0.36 - ry * scale,
        scale,
        dz,
      };
    }

    function getSegmentAtZ(zVal) {
      const idx = Math.floor(zVal / SEG_LEN);
      const firstIdx = segments[0] ? segments[0].idx : 0;
      const arrIdx = idx - firstIdx;
      if (arrIdx < 0 || arrIdx >= segments.length) return null;
      return segments[arrIdx];
    }

    function triggerGameOver(reason) {
      state = 'gameover';
      sfx.playHit();
      updateHud(score);
      overlay.showGameOver(Math.floor(score), getBestScore('slope'), reason);
    }

    function step(dt) {
      if (state !== 'playing') return;

      const baseSpeed = Math.min(420, 155 + score * 0.24);
      if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
      speed = baseSpeed * (boostTimer > 0 ? 1.45 : 1);
      speedHud.textContent = `Speed: ${(speed / 155).toFixed(1)}x`;

      const prevZ = camZ;
      camZ += speed * dt;
      ballAngle += (speed * dt) / 10;
      score += (camZ - prevZ) * 0.28;
      updateHud(score);

      while (segments.length > 0 && segments[0].z < camZ - SEG_LEN * 2) {
        segments.shift();
        segments.push(generateSegment(nextSegIdx++));
      }

      const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const steerAccel = grounded ? 680 : 390;
      ballVx += steerInput * steerAccel * dt;
      ballVx *= Math.pow(grounded ? 0.008 : 0.08, dt);
      ballX += ballVx * dt;

      const targetRoll = Math.max(-0.18, Math.min(0.18, -ballVx * 0.00055));
      camRoll += (targetRoll - camRoll) * Math.min(1, dt * 9);

      const ballZ = camZ + 52;
      const seg = getSegmentAtZ(ballZ);
      const nextSeg = getSegmentAtZ(ballZ + SEG_LEN);

      let trackCenter = seg ? seg.centerX : 0;
      if (seg && nextSeg) {
        const t = (ballZ - seg.z) / SEG_LEN;
        trackCenter = seg.centerX + (nextSeg.centerX - seg.centerX) * t;
      }

      const onTrackSurface = seg && !seg.isGap && Math.abs(ballX - trackCenter) <= seg.halfW + 6;

      if (grounded && keys.jump) {
        ballVy = 235;
        grounded = false;
        sfx.playJump();
      }
      if (grounded && seg && seg.isRamp && onTrackSurface) {
        ballVy = 285;
        grounded = false;
        sfx.playJump();
      }
      if (grounded && seg && seg.isBoost && onTrackSurface) {
        if (boostTimer <= 0.1) sfx.playPowerup();
        boostTimer = 1.6;
      }

      if (!grounded || !onTrackSurface) {
        ballVy -= 680 * dt;
        ballY += ballVy * dt;
        if (onTrackSurface && ballY <= 0 && ballVy <= 0) {
          ballY = 0;
          ballVy = 0;
          grounded = true;
        } else if (ballY < -190) {
          triggerGameOver('You fell into the neon void!');
          return;
        }
      } else {
        ballY = 0;
        ballVy = 0;
      }

      if (seg && !seg.isGap) {
        const nowSec = performance.now() * 0.001;
        for (const obs of seg.obstacles) {
          const ox = seg.centerX + obs.offsetX + (obs.moving ? Math.sin(nowSec * 2.8 + obs.phase) * obs.moveAmp : 0);
          const ballRadius = 11;
          if (Math.abs(ballX - ox) < obs.w * 0.5 + ballRadius * 0.7 && ballY < obs.h - 2) {
            triggerGameOver('Crashed into a red neon block!');
            return;
          }
        }
      }

      trail.push({ x: ballX, y: ballY + 4, z: ballZ });
      if (trail.length > 16) trail.shift();
    }

    function draw() {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#040611');
      bgGrad.addColorStop(0.55, '#0b1026');
      bgGrad.addColorStop(1, '#071422');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const horizon = ctx.createRadialGradient(width * 0.5, height * 0.34, 10, width * 0.5, height * 0.34, width * 0.55);
      horizon.addColorStop(0, boostTimer > 0 ? 'rgba(34, 211, 238, 0.25)' : 'rgba(52, 211, 153, 0.16)');
      horizon.addColorStop(1, 'transparent');
      ctx.fillStyle = horizon;
      ctx.fillRect(0, 0, width, height);

      const nowSec = performance.now() * 0.001;

      for (let i = segments.length - 2; i >= 0; i--) {
        const s1 = segments[i];
        const s2 = segments[i + 1];
        if (s1.z < camZ + 8) continue;

        if (!s1.isGap) {
          const p1L = project(s1.centerX - s1.halfW, 0, s1.z);
          const p1R = project(s1.centerX + s1.halfW, 0, s1.z);
          const p2L = project(s2.centerX - s2.halfW, 0, s2.z);
          const p2R = project(s2.centerX + s2.halfW, 0, s2.z);

          if (p1L && p1R && p2L && p2R) {
            ctx.beginPath();
            ctx.moveTo(p1L.sx, p1L.sy);
            ctx.lineTo(p1R.sx, p1R.sy);
            ctx.lineTo(p2R.sx, p2R.sy);
            ctx.lineTo(p2L.sx, p2L.sy);
            ctx.closePath();

            const depthAlpha = Math.max(0.12, 1 - p1L.dz / (VISIBLE_SEGS * SEG_LEN));
            if (s1.isBoost) ctx.fillStyle = `rgba(6, 182, 212, ${0.42 * depthAlpha})`;
            else if (s1.isRamp) ctx.fillStyle = `rgba(99, 102, 241, ${0.45 * depthAlpha})`;
            else ctx.fillStyle = s1.idx % 2 === 0 ? `rgba(12, 34, 34, ${0.88 * depthAlpha})` : `rgba(16, 46, 44, ${0.88 * depthAlpha})`;
            ctx.fill();

            ctx.strokeStyle = s1.isBoost ? `rgba(34, 211, 238, ${0.95 * depthAlpha})` : `rgba(52, 211, 153, ${0.72 * depthAlpha})`;
            ctx.lineWidth = Math.max(1, p1L.scale * 2.2);
            ctx.stroke();

            const c1 = project(s1.centerX, 0, s1.z);
            const c2 = project(s2.centerX, 0, s2.z);
            if (c1 && c2 && s1.idx % 2 === 0) {
              ctx.beginPath();
              ctx.moveTo(c1.sx, c1.sy);
              ctx.lineTo(c2.sx, c2.sy);
              ctx.strokeStyle = `rgba(110, 231, 183, ${0.32 * depthAlpha})`;
              ctx.lineWidth = Math.max(1, c1.scale * 1.4);
              ctx.stroke();
            }
          }
        }

        for (const obs of s1.obstacles) {
          const ox = s1.centerX + obs.offsetX + (obs.moving ? Math.sin(nowSec * 2.8 + obs.phase) * obs.moveAmp : 0);
          const hw = obs.w * 0.5;
          const oz = s1.z + SEG_LEN * 0.5;
          const bL = project(ox - hw, 0, oz);
          const bR = project(ox + hw, 0, oz);
          const tL = project(ox - hw, obs.h, oz);
          const tR = project(ox + hw, obs.h, oz);
          const tL2 = project(ox - hw, obs.h, oz + 12);
          const tR2 = project(ox + hw, obs.h, oz + 12);

          if (bL && bR && tL && tR) {
            if (tL2 && tR2) {
              ctx.beginPath();
              ctx.moveTo(tL.sx, tL.sy);
              ctx.lineTo(tR.sx, tR.sy);
              ctx.lineTo(tR2.sx, tR2.sy);
              ctx.lineTo(tL2.sx, tL2.sy);
              ctx.closePath();
              ctx.fillStyle = '#fb7185';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.moveTo(bL.sx, bL.sy);
            ctx.lineTo(bR.sx, bR.sy);
            ctx.lineTo(tR.sx, tR.sy);
            ctx.lineTo(tL.sx, tL.sy);
            ctx.closePath();
            ctx.fillStyle = obs.moving ? '#f97316' : '#ef4444';
            ctx.fill();
            ctx.strokeStyle = '#fecdd3';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < trail.length; i++) {
        const pt = project(trail[i].x, trail[i].y, trail[i].z);
        if (!pt) continue;
        const a = ((i + 1) / trail.length) * 0.45;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(2, 9 * pt.scale * ((i + 1) / trail.length)), 0, Math.PI * 2);
        ctx.fillStyle = boostTimer > 0 ? `rgba(34, 211, 238, ${a})` : `rgba(74, 222, 128, ${a})`;
        ctx.fill();
      }

      const ballZ = camZ + 52;
      const bp = project(ballX, ballY + 11, ballZ);
      if (bp) {
        const radius = Math.max(8, 12.5 * bp.scale);
        const sp = project(ballX, 0, ballZ);
        if (sp && ballY >= -5) {
          ctx.beginPath();
          ctx.ellipse(sp.sx, sp.sy, radius * 0.95, radius * 0.35, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.fill();
        }

        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = boostTimer > 0 ? '#22d3ee' : '#4ade80';
        const sphereGrad = ctx.createRadialGradient(
          bp.sx - radius * 0.3, bp.sy - radius * 0.3, radius * 0.15,
          bp.sx, bp.sy, radius
        );
        sphereGrad.addColorStop(0, '#ecfdf5');
        sphereGrad.addColorStop(0.55, boostTimer > 0 ? '#22d3ee' : '#22c55e');
        sphereGrad.addColorStop(1, '#065f46');
        ctx.beginPath();
        ctx.arc(bp.sx, bp.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = sphereGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(bp.sx, bp.sy, radius * 0.72, ballAngle, ballAngle + Math.PI * 0.8);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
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
      if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(k)) e.preventDefault();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        keys.jump = true;
        if (state !== 'playing') resetGame(true);
      }
      if (k === 'enter' && state !== 'playing') resetGame(true);
    }

    function onKeyUp(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
      if (k === ' ' || k === 'arrowup' || k === 'w') keys.jump = false;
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

  function mountRunner(ctxObj) {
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
    let speed = 320;
    let score = 0;
    const groundY = () => height - 86;

    let player = { x: 110, y: 0, vy: 0, size: 32, rot: 0, jumpsLeft: 2 };
    let obstacles = [];
    let spawnTimer = 0;
    let particles = [];

    function resetGame(autoStart = false) {
      speed = 320;
      score = 0;
      obstacles = [];
      particles = [];
      spawnTimer = 0.8;
      player = { x: 110, y: groundY() - 32, vy: 0, size: 32, rot: 0, jumpsLeft: 2 };
      updateHud(0);
      if (autoStart) {
        state = 'playing';
        overlay.hide();
      } else {
        state = 'ready';
        overlay.showReady();
      }
    }

    function jump() {
      if (state !== 'playing') {
        resetGame(true);
        return;
      }
      if (player.jumpsLeft > 0) {
        player.vy = -590;
        player.jumpsLeft -= 1;
        sfx.playJump();
        for (let i = 0; i < 8; i++) {
          particles.push({
            x: player.x + player.size * 0.5,
            y: player.y + player.size,
            vx: (Math.random() - 0.7) * 140,
            vy: Math.random() * 120,
            life: 0.45,
            color: '#38bdf8',
          });
        }
      }
    }

    function step(dt) {
      if (state !== 'playing') return;

      const gY = groundY();
      speed = Math.min(720, 320 + score * 0.45);
      score += dt * (speed * 0.05);
      updateHud(score);

      player.vy += 1750 * dt;
      player.y += player.vy * dt;
      if (player.y + player.size >= gY) {
        player.y = gY - player.size;
        player.vy = 0;
        player.jumpsLeft = 2;
        player.rot = Math.round(player.rot / (Math.PI / 2)) * (Math.PI / 2);
      } else {
        player.rot += 6.5 * dt;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const isPlat = Math.random() < 0.3;
        if (isPlat) {
          obstacles.push({ type: 'plat', x: width + 40, y: gY - 82 - Math.random() * 45, w: 110 + Math.random() * 50, h: 16 });
          spawnTimer = 0.85 + Math.random() * 0.55;
        } else {
          const count = Math.random() < 0.35 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            obstacles.push({ type: 'spike', x: width + 40 + i * 32, y: gY, w: 30, h: 34 });
          }
          spawnTimer = Math.max(0.58, 1.3 - speed * 0.0008) + Math.random() * 0.45;
        }
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= speed * dt;
        if (ob.x + ob.w < -40) {
          obstacles.splice(i, 1);
          continue;
        }
        if (ob.type === 'plat') {
          if (
            player.vy >= 0 &&
            player.x + player.size > ob.x + 4 &&
            player.x < ob.x + ob.w - 4 &&
            player.y + player.size >= ob.y &&
            player.y + player.size <= ob.y + 18
          ) {
            player.y = ob.y - player.size;
            player.vy = 0;
            player.jumpsLeft = 2;
          }
        } else {
          const px1 = player.x + 5;
          const px2 = player.x + player.size - 5;
          const py2 = player.y + player.size - 3;
          if (px2 > ob.x + 6 && px1 < ob.x + ob.w - 6 && py2 > ob.y - ob.h + 7) {
            state = 'gameover';
            sfx.playHit();
            updateHud(score);
            overlay.showGameOver(Math.floor(score), getBestScore('runner'), 'Hit a laser spike!');
            return;
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
    }

    function draw() {
      const gY = groundY();
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#09071a');
      bg.addColorStop(1, '#1a1038');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#0c1328';
      ctx.fillRect(0, gY, width, height - gY);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, gY);
      ctx.lineTo(width, gY);
      ctx.stroke();

      const gridOffset = (performance.now() * 0.25) % 48;
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.25)';
      ctx.lineWidth = 1;
      for (let x = -gridOffset; x < width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, gY);
        ctx.lineTo(x - 50, height);
        ctx.stroke();
      }

      for (const ob of obstacles) {
        if (ob.type === 'plat') {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        } else {
          ctx.beginPath();
          ctx.moveTo(ob.x, ob.y);
          ctx.lineTo(ob.x + ob.w * 0.5, ob.y - ob.h);
          ctx.lineTo(ob.x + ob.w, ob.y);
          ctx.closePath();
          ctx.fillStyle = '#f43f5e';
          ctx.fill();
          ctx.strokeStyle = '#fda4af';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 5, 5);
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(player.x + player.size * 0.5, player.y + player.size * 0.5);
      ctx.rotate(player.rot);
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-player.size * 0.5, -player.size * 0.5, player.size, player.size);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.strokeRect(-player.size * 0.5, -player.size * 0.5, player.size, player.size);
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
        jump();
      } else if (k === 'enter' && state !== 'playing') {
        resetGame(true);
      }
    }

    canvas.addEventListener('mousedown', jump);
    window.addEventListener('keydown', onKeyDown);
    overlay.onStart(() => resetGame(true));

    resetGame(false);
    rafId = requestAnimationFrame(loop);

    return {
      restart: () => resetGame(true),
      cleanup: () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('mousedown', jump);
        window.removeEventListener('keydown', onKeyDown);
      },
    };
  }

  function mountBreaker(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const hud = document.createElement('div');
    hud.className = 'game-hud';
    hud.innerHTML = `<span id="brk-lives">Lives: 3 &bull; Stage 1</span>`;
    const overlay = createOverlay(meta);
    stageEl.appendChild(canvas);
    stageEl.appendChild(hud);
    stageEl.appendChild(overlay.el);

    const ctx = canvas.getContext('2d');
    const livesHud = hud.querySelector('#brk-lives');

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
    let lives = 3;
    let stage = 1;
    const keys = { left: false, right: false };

    let paddle = { x: 350, w: 112, h: 14, wideTimer: 0 };
    let balls = [];
    let bricks = [];
    let powerups = [];

    const ROW_COLORS = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#a855f7'];

    function buildStage() {
      bricks = [];
      const cols = Math.max(6, Math.floor((width - 80) / 78));
      const rows = Math.min(6, 4 + stage - 1);
      const bw = (width - 80 - (cols - 1) * 8) / cols;
      const bh = 22;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bricks.push({ x: 40 + c * (bw + 8), y: 52 + r * (bh + 8), w: bw, h: bh, color: ROW_COLORS[r % ROW_COLORS.length], alive: true });
        }
      }
    }

    function spawnBall() {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      const spd = 330 + stage * 25;
      balls = [{ x: width * 0.5, y: height - 56, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, r: 8 }];
    }

    function resetGame(autoStart = false) {
      score = 0;
      lives = 3;
      stage = 1;
      powerups = [];
      paddle = { x: width * 0.5 - 56, w: 112, h: 14, wideTimer: 0 };
      buildStage();
      spawnBall();
      updateHud(0);
      livesHud.textContent = `Lives: ${lives} • Stage ${stage}`;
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

      if (paddle.wideTimer > 0) {
        paddle.wideTimer -= dt;
        if (paddle.wideTimer <= 0) paddle.w = 112;
      }

      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      paddle.x += dir * 560 * dt;
      paddle.x = Math.max(8, Math.min(width - paddle.w - 8, paddle.x));

      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
        if (b.x + b.r > width) { b.x = width - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }

        const py = height - 34;
        if (b.vy > 0 && b.y + b.r >= py && b.y - b.r <= py + paddle.h && b.x >= paddle.x - 4 && b.x <= paddle.x + paddle.w + 4) {
          const hit = (b.x - (paddle.x + paddle.w * 0.5)) / (paddle.w * 0.5);
          const spd = Math.hypot(b.vx, b.vy);
          const ang = hit * 1.1 - Math.PI / 2;
          b.vx = Math.cos(ang) * spd;
          b.vy = -Math.abs(Math.sin(ang) * spd);
          b.y = py - b.r;
          sfx.playClick();
        }

        for (const br of bricks) {
          if (!br.alive) continue;
          if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
            br.alive = false;
            b.vy = -b.vy;
            score += 25;
            updateHud(score);
            sfx.playScore();
            if (Math.random() < 0.16) {
              powerups.push({ x: br.x + br.w * 0.5, y: br.y + br.h * 0.5, type: Math.random() < 0.5 ? 'wide' : 'multi' });
            }
            break;
          }
        }

        if (b.y - b.r > height) balls.splice(bi, 1);
      }

      const py = height - 34;
      for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];
        p.y += 150 * dt;
        if (p.y + 10 >= py && p.y - 10 <= py + paddle.h && p.x >= paddle.x && p.x <= paddle.x + paddle.w) {
          sfx.playPowerup();
          if (p.type === 'wide') {
            paddle.w = 172;
            paddle.wideTimer = 10;
          } else if (balls.length > 0 && balls.length < 4) {
            const src = balls[0];
            balls.push({ x: src.x, y: src.y, vx: -src.vx, vy: src.vy, r: 8 });
          }
          powerups.splice(i, 1);
        } else if (p.y > height + 20) {
          powerups.splice(i, 1);
        }
      }

      if (balls.length === 0) {
        lives -= 1;
        sfx.playHit();
        livesHud.textContent = `Lives: ${lives} • Stage ${stage}`;
        if (lives <= 0) {
          state = 'gameover';
          overlay.showGameOver(score, getBestScore('breaker'), 'Out of lives!');
          return;
        }
        spawnBall();
      }

      if (bricks.every((b) => !b.alive)) {
        stage += 1;
        score += 150;
        sfx.playPowerup();
        updateHud(score);
        livesHud.textContent = `Lives: ${lives} • Stage ${stage}`;
        buildStage();
        spawnBall();
      }
    }

    function draw() {
      ctx.fillStyle = '#070b18';
      ctx.fillRect(0, 0, width, height);

      for (const br of bricks) {
        if (!br.alive) continue;
        ctx.fillStyle = br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.strokeRect(br.x, br.y, br.w, br.h);
      }

      for (const p of powerups) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = p.type === 'wide' ? '#38bdf8' : '#4ade80';
        ctx.fill();
        ctx.fillStyle = '#04121b';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.type === 'wide' ? 'W' : '+', p.x, p.y);
      }

      const py = height - 34;
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#638dff';
      ctx.fillStyle = '#638dff';
      ctx.fillRect(paddle.x, py, paddle.w, paddle.h);
      ctx.restore();

      for (const b of balls) {
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#f8fafc';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.restore();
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

    function onMouseMove(e) {
      if (state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      paddle.x = Math.max(8, Math.min(width - paddle.w - 8, mx - paddle.w * 0.5));
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if ((k === ' ' || k === 'enter') && state !== 'playing') resetGame(true);
    }

    function onKeyUp(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
    }

    canvas.addEventListener('mousemove', onMouseMove);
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
        canvas.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      },
    };
  }

  function mount2048(ctxObj) {
    const { stageEl, meta, isWindowFocused, updateHud, getBestScore, createOverlay, sfx } = ctxObj;
    const wrap = document.createElement('div');
    wrap.className = 'g2048-wrap';
    const boardEl = document.createElement('div');
    boardEl.className = 'g2048-board';
    const hintEl = document.createElement('div');
    hintEl.className = 'g2048-hint';
    hintEl.textContent = 'Use Arrow Keys or WASD to merge tiles';
    wrap.appendChild(boardEl);
    wrap.appendChild(hintEl);
    stageEl.appendChild(wrap);

    const overlay = createOverlay(meta);
    stageEl.appendChild(overlay.el);
    overlay.hide();

    let grid = [];
    let score = 0;

    function addRandomTile() {
      const empty = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (grid[r][c] === 0) empty.push([r, c]);
        }
      }
      if (empty.length === 0) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function renderBoard() {
      boardEl.innerHTML = '';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const val = grid[r][c];
          const tile = document.createElement('div');
          tile.className = 'g2048-tile' + (val ? ` v-${val <= 2048 ? val : 'super'}` : '');
          tile.textContent = val ? String(val) : '';
          boardEl.appendChild(tile);
        }
      }
    }

    function canMove() {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (grid[r][c] === 0) return true;
          if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
          if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        }
      }
      return false;
    }

    function slideLine(line) {
      const filtered = line.filter((n) => n !== 0);
      const merged = [];
      let pts = 0;
      for (let i = 0; i < filtered.length; i++) {
        if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
          const v = filtered[i] * 2;
          merged.push(v);
          pts += v;
          i++;
        } else {
          merged.push(filtered[i]);
        }
      }
      while (merged.length < 4) merged.push(0);
      return { row: merged, pts };
    }

    function move(dir) {
      let moved = false;
      let gained = 0;

      for (let i = 0; i < 4; i++) {
        const line = [];
        for (let j = 0; j < 4; j++) {
          if (dir === 'left') line.push(grid[i][j]);
          else if (dir === 'right') line.push(grid[i][3 - j]);
          else if (dir === 'up') line.push(grid[j][i]);
          else if (dir === 'down') line.push(grid[3 - j][i]);
        }
        const { row, pts } = slideLine(line);
        gained += pts;
        for (let j = 0; j < 4; j++) {
          const val = row[j];
          if (dir === 'left') { if (grid[i][j] !== val) moved = true; grid[i][j] = val; }
          else if (dir === 'right') { if (grid[i][3 - j] !== val) moved = true; grid[i][3 - j] = val; }
          else if (dir === 'up') { if (grid[j][i] !== val) moved = true; grid[j][i] = val; }
          else if (dir === 'down') { if (grid[3 - j][i] !== val) moved = true; grid[3 - j][i] = val; }
        }
      }

      if (moved) {
        score += gained;
        if (gained > 0) sfx.playScore();
        else sfx.playClick();
        addRandomTile();
        updateHud(score);
        renderBoard();
        if (!canMove()) {
          sfx.playHit();
          overlay.showGameOver(score, getBestScore('2048'), 'No more moves!');
        }
      }
    }

    function resetGame() {
      grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
      score = 0;
      addRandomTile();
      addRandomTile();
      updateHud(0);
      overlay.hide();
      renderBoard();
    }

    function onKeyDown(e) {
      if (!isWindowFocused()) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); move('left'); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); move('right'); }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); move('up'); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); move('down'); }
    }

    window.addEventListener('keydown', onKeyDown);
    overlay.onStart(resetGame);
    resetGame();

    return {
      restart: resetGame,
      cleanup: () => window.removeEventListener('keydown', onKeyDown),
    };
  }

  window.AetherGamesPack1 = {
    slope: mountSlope,
    runner: mountRunner,
    breaker: mountBreaker,
    '2048': mount2048,
  };
})();
