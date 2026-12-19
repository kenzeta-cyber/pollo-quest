// Synthesized cute sound effects for Pollo Quest (no external audio files needed)
window.SFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'sine', gainVal = 0.12, delay = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    chirp() {
      tone(920, 1480, 0.09, 'sine', 0.12, 0);
      tone(1150, 1620, 0.08, 'sine', 0.1, 0.1);
    },
    swing() {
      tone(380, 140, 0.11, 'triangle', 0.14);
    },
    shoot() {
      tone(660, 420, 0.09, 'triangle', 0.1);
    },
    magic() {
      tone(520, 980, 0.14, 'sine', 0.11);
      tone(780, 1280, 0.12, 'triangle', 0.08, 0.05);
    },
    dash() {
      tone(280, 620, 0.12, 'sine', 0.1);
    },
    hit() {
      tone(220, 95, 0.09, 'square', 0.09);
    },
    hurt() {
      tone(320, 120, 0.16, 'sawtooth', 0.11);
    },
    coin() {
      tone(980, 1320, 0.08, 'sine', 0.1);
      tone(1320, 1760, 0.12, 'sine', 0.09, 0.07);
    },
    heal() {
      tone(440, 660, 0.14, 'sine', 0.1);
      tone(660, 880, 0.18, 'sine', 0.1, 0.09);
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        tone(f, f * 1.03, 0.16, 'triangle', 0.13, i * 0.08);
      });
    },
    bossRoar() {
      tone(160, 65, 0.38, 'sawtooth', 0.16);
      tone(110, 50, 0.42, 'square', 0.1, 0.06);
    },
    victory() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        tone(f, f, 0.22, 'triangle', 0.14, i * 0.1);
      });
    }
  };
})();
