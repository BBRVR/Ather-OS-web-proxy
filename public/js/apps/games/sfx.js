(function () {
  'use strict';

  const MUTE_KEY = 'aether_os_games_muted';
  let audioCtx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensureCtx() {
    if (muted) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.08) {
    const ctx = ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors
    }
  }

  window.AetherGamesSFX = {
    isMuted() {
      return muted;
    },
    setMuted(val) {
      muted = Boolean(val);
      try {
        localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // ignore
      }
    },
    playJump() {
      tone(280, 620, 0.13, 'triangle', 0.09);
    },
    playScore() {
      tone(520, 880, 0.12, 'sine', 0.07);
    },
    playHit() {
      tone(190, 55, 0.24, 'sawtooth', 0.1);
    },
    playLaser() {
      tone(760, 240, 0.09, 'square', 0.05);
    },
    playPowerup() {
      tone(420, 1080, 0.2, 'triangle', 0.08);
    },
    playClick() {
      tone(440, 520, 0.05, 'sine', 0.05);
    },
  };
})();
