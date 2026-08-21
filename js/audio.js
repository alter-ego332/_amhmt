/* ============================================================
   audio.js - tiny WebAudio chiptune synth (no assets, no deps)
   Everything is generated: typing blips, wand chimes, whooshes.
   ============================================================ */
window.MK = window.MK || {};

MK.Audio = (function () {
  'use strict';
  let ac = null, master = null, enabled = true, ready = false;

  function init() {
    if (ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { enabled = false; return; }
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.22;
      master.connect(ac.destination);
      ready = true;
    } catch (e) { enabled = false; }
  }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }

  function tone(opt) {
    if (!enabled) { return; }
    init(); if (!ready) return; resume();
    const t0 = ac.currentTime + (opt.delay || 0);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = opt.type || 'square';
    o.frequency.setValueAtTime(opt.f0, t0);
    if (opt.f1 && opt.f1 !== opt.f0) {
      if (opt.glide === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, opt.f1), t0 + opt.dur);
      else o.frequency.linearRampToValueAtTime(opt.f1, t0 + opt.dur);
    }
    const peak = (opt.gain === undefined ? 0.3 : opt.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + (opt.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opt.dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + opt.dur + 0.02);
  }

  function noise(opt) {
    if (!enabled) return;
    init(); if (!ready) return; resume();
    const dur = opt.dur || 0.4;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, opt.decay || 2);
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter();
    bp.type = opt.filter || 'bandpass';
    bp.frequency.setValueAtTime(opt.f0 || 900, ac.currentTime);
    if (opt.f1) bp.frequency.exponentialRampToValueAtTime(opt.f1, ac.currentTime + dur);
    bp.Q.value = opt.q || 1.2;
    const g = ac.createGain(); g.gain.value = opt.gain === undefined ? 0.25 : opt.gain;
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(); src.stop(ac.currentTime + dur + 0.02);
  }

  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7, 1318.5]; // C major pentatonic-ish

  const api = {
    unlock() { init(); resume(); },
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; if (enabled) { init(); resume(); } },
    toggle() { api.setEnabled(!enabled); return enabled; },

    type() { tone({ type: 'square', f0: 620 + Math.random() * 160, f1: 480, dur: 0.045, gain: 0.10 }); },
    key() { tone({ type: 'triangle', f0: 880, f1: 1240, dur: 0.07, gain: 0.16 }); },
    deny() {
      tone({ type: 'sawtooth', f0: 260, f1: 130, dur: 0.20, gain: 0.20 });
      tone({ type: 'square', f0: 180, f1: 90, dur: 0.26, gain: 0.14, delay: 0.06 });
    },
    accept() {
      [0, 2, 4, 5].forEach((n, i) => tone({ type: 'triangle', f0: SCALE[n], dur: 0.30, gain: 0.20, delay: i * 0.085 }));
    },
    step() { tone({ type: 'triangle', f0: 200 + Math.random() * 40, f1: 120, dur: 0.06, gain: 0.09 }); },
    blipTalk() { tone({ type: 'square', f0: 700 + Math.random() * 240, f1: 560, dur: 0.035, gain: 0.055 }); },
    sparkle(n) {
      n = n || 5;
      for (let i = 0; i < n; i++) {
        tone({ type: 'sine', f0: SCALE[(Math.random() * SCALE.length) | 0] * 2, dur: 0.22, gain: 0.10, delay: i * 0.045 });
      }
    },
    chime() {
      [4, 5, 7].forEach((n, i) => tone({ type: 'sine', f0: SCALE[n % SCALE.length] * 2, dur: 0.6, gain: 0.13, delay: i * 0.06 }));
    },
    whoosh() { noise({ dur: 0.55, f0: 300, f1: 2600, q: 0.9, gain: 0.20, decay: 1.3 }); },
    suck() { noise({ dur: 0.9, f0: 2400, f1: 220, q: 1.0, gain: 0.18, decay: 0.8 });
      tone({ type: 'sawtooth', f0: 90, f1: 420, dur: 0.9, gain: 0.10, glide: 'exp' }); },
    boom() {
      noise({ dur: 0.7, f0: 220, f1: 60, q: 0.7, gain: 0.30, decay: 2.4, filter: 'lowpass' });
      tone({ type: 'sine', f0: 120, f1: 40, dur: 0.55, gain: 0.28, glide: 'exp' });
    },
    fanfare() {
      const seq = [0, 2, 4, 7, 5, 7];
      seq.forEach((n, i) => {
        tone({ type: 'triangle', f0: SCALE[n % SCALE.length], dur: 0.34, gain: 0.19, delay: i * 0.13 });
        tone({ type: 'sine', f0: SCALE[n % SCALE.length] * 2, dur: 0.34, gain: 0.09, delay: i * 0.13 });
      });
    },
  };
  return api;
})();
