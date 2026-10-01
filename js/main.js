/* ============================================================
   main.js - the director.
   Owns the canvas, the layout, and the running order of the show.
   ============================================================ */
window.MK = window.MK || {};

(function () {
  'use strict';
  const U = MK.U;

  // Portrait crop, in fractions of the source photo. Everything outside
  // is car interior; cropping puts the letters where they matter.
  const CROP = { x: 0.155, y: 0.125, w: 0.635, h: 0.655 };
  const AR = (CROP.w * 1170) / (CROP.h * 1560);
  const ABORT = { aborted: true };

  const state = {
    canvas: null, ctx: null,
    w: 0, h: 0, dpr: 1,
    layout: null,
    kitty: null,
    portraitImg: null,
    mosaic: null,
    parts: null,
    name: 'Minh Thư',
    runId: 0,
    started: false,
    lastT: 0,
    flash: 0,
    dim: 0,
    portrait: { mode: 'hidden', t: 0, alpha: 0, lod: 0 },
    frameGlow: 0,
    frameOn: 0,
    frameWanted: false,
    showOriginal: false,
    finale: false,
    reduced: false,
    fpsAcc: 0, fpsN: 0, degraded: false, fps: 0,
    quality: 1,
    chibi: null, chibiMosaic: null,
    cam: { x: 0, y: 0, zoom: 1 },
    skyFade: 0, skyClock: 0, ambientT: 0,
    partsFade: 1,
  };

  /* ================= layout ================= */
  function computeLayout() {
    const w = state.w, h = state.h;
    const wide = w >= 880 && w / h > 1.02;
    const L = { w, h, wide };

    if (wide) {
      const ph = Math.round(U.clamp(h * 0.84, 320, 940));
      const pw = Math.round(ph * AR);
      L.portrait = { x: Math.round(w * 0.355 - pw / 2), y: Math.round(h * 0.475 - ph / 2), w: pw, h: ph };
      L.kittyScale = U.clamp(Math.round((h * 0.40) / 128), 2, 4);
      L.kitty = { x: w * 0.780, y: h * 0.92 };
      L.chibiScale = U.clamp(Math.round((h * 0.46) / 210), 1, 4);
      L.chibiHome = { x: w * 0.34, y: h * 0.92 };
      L.side = 'right';
    } else {
      const ph = Math.round(U.clamp(h * 0.46, 200, 470));
      const pw = Math.round(ph * AR);
      L.portrait = { x: Math.round(w * 0.5 - pw / 2), y: Math.round(h * 0.315 - ph / 2), w: pw, h: ph };
      L.kittyScale = U.clamp(Math.round((h * 0.19) / 128), 1, 3);
      // she stands to the right of the title card, clear of the
      // speech bubble that owns the bottom of a narrow screen
      L.kitty = { x: w * 0.80, y: h * 0.72 };
      L.chibiScale = U.clamp(Math.round((h * 0.30) / 210), 1, 3);
      L.chibiHome = { x: w * 0.40, y: h * 0.72 };
      L.side = 'right';
    }
    L.bounds = { x0: 26, y0: 26, x1: w - 26, y1: h - 26 };
    return L;
  }

  function resize() {
    const c = state.canvas;
    state.dpr = Math.min(2, window.devicePixelRatio || 1);
    state.w = window.innerWidth;
    state.h = window.innerHeight;
    c.width = Math.round(state.w * state.dpr);
    c.height = Math.round(state.h * state.dpr);
    c.style.width = state.w + 'px';
    c.style.height = state.h + 'px';
    state.ctx = c.getContext('2d');
    state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    MK.Room.resize(state.w, state.h);
    MK.Sky.resize(state.w, state.h);
    state.layout = computeLayout();
    if (state.cam.zoom === 1) { state.cam.x = state.w / 2; state.cam.y = state.h / 2; }
    if (state.kitty) {
      state.kitty.scale = state.layout.kittyScale;
      if (state.started) { state.kitty.x = state.layout.kitty.x; state.kitty.y = state.layout.kitty.y; }
    }
    if (state.parts) {
      const need = Math.abs(state.mosaic.width - state.layout.portrait.w) > 8;
      if (need) rebuildMosaic();
      else state.parts.relayout({ x: state.layout.portrait.x, y: state.layout.portrait.y });
    }
    positionFinale();
  }

  /* ================= mosaic ================= */
  function targetCount() {
    const L = state.layout;
    const area = L.portrait.w * L.portrait.h;
    // Bigger canvas earns bigger letters; a phone-sized frame would rather
    // spend its pixels on more of them, so the face still has detail.
    const perCell = U.clamp(area / 12000, 26, 34);
    let n = Math.round(area / perCell);
    const cores = navigator.hardwareConcurrency || 4;
    if (cores <= 4) n *= 0.72;
    if (state.reduced) n *= 0.7;
    n *= state.quality;
    return Math.round(U.clamp(n, 1600, 24000));
  }

  function rebuildMosaic() {
    const L = state.layout;
    const wasMode = state.parts ? state.parts.mode : null;
    state.mosaic = MK.Mosaic.build({
      img: state.portraitImg,
      width: Math.round(L.portrait.w),
      height: Math.round(L.portrait.h),
      // the picture spells the plain lowercase name: no diacritics to
      // turn to mush at 8px, no capitals to break the flow of the text
      name: U.deaccent(state.name).replace(/\s+/g, '').toLowerCase(),
      crop: CROP,
      targetCount: targetCount(),
    });
    state.hiRes = null; state.hiCanvas = null;
    state.parts = MK.Particles.create(state.mosaic, { x: L.portrait.x, y: L.portrait.y });
    if (wasMode === 'settled' || wasMode === 'assemble') state.parts.snapSettled();
    else if (wasMode === 'drift' || wasMode === 'scatter' || wasMode === 'vortex') {
      state.parts.mode = 'drift';
      for (let i = 0; i < state.parts.n; i++) {
        state.parts.x[i] = L.bounds.x0 + Math.random() * (L.bounds.x1 - L.bounds.x0);
        state.parts.y[i] = L.bounds.y0 + Math.random() * (L.bounds.y1 - L.bounds.y0);
        state.parts.alpha[i] = 1;
        state.parts.rot[i] = Math.random() * U.TAU;
      }
    } else if (wasMode === 'formed' || wasMode === 'appear') state.parts.snapSettled();
  }

  /* ================= drawing ================= */
  function drawPortraitFrame(g, r, alpha, glow) {
    if (alpha <= 0.01) return;
    g.save();
    g.globalAlpha = alpha;
    const pad = Math.max(8, r.w * 0.035);
    const x = r.x - pad, y = r.y - pad, w = r.w + pad * 2, h = r.h + pad * 2;

    if (glow > 0.01) {
      g.shadowColor = 'rgba(255,160,255,' + (0.8 * glow).toFixed(3) + ')';
      g.shadowBlur = 40 * glow;
    }
    g.fillStyle = '#0b0614';
    g.fillRect(x, y, w, h);
    g.shadowBlur = 0;

    const bars = [
      { i: 0, c: '#ffd98a', t: Math.max(2, pad * 0.22) },
      { i: 1, c: '#c99a3f', t: Math.max(2, pad * 0.22) },
      { i: 2, c: '#ffeec2', t: Math.max(1, pad * 0.14) },
    ];
    let ox = 0;
    for (const b of bars) {
      g.strokeStyle = b.c;
      g.lineWidth = b.t;
      g.strokeRect(x + ox + b.t / 2, y + ox + b.t / 2, w - ox * 2 - b.t, h - ox * 2 - b.t);
      ox += b.t;
    }
    // corner gems
    const gem = Math.max(5, pad * 0.7);
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach((p, i) => {
      g.fillStyle = '#ffd98a';
      g.fillRect(p[0] - gem / 2, p[1] - gem / 2, gem, gem);
      g.fillStyle = ['#ff8fd8', '#b967ff', '#8fe6ff', '#ffd76e'][i];
      g.fillRect(p[0] - gem / 4, p[1] - gem / 4, gem / 2, gem / 2);
    });
    g.restore();
  }

  function drawPortrait(g) {
    const p = state.portrait;
    const r = state.layout.portrait;
    if (p.mode === 'hidden' || p.alpha <= 0.01) return;
    g.save();
    g.globalAlpha = p.alpha;
    g.imageSmoothingEnabled = false;
    const m = state.mosaic;
    if (p.mode === 'materialize') {
      const idx = U.clamp(Math.floor(p.lod), 0, m.lodFrames.length - 1);
      const sc = U.lerp(1.12, 1, U.ease.outCubic(U.clamp(p.t / 1.1, 0, 1)));
      const cw = r.w * sc, ch = r.h * sc;
      g.drawImage(m.lodFrames[idx], r.x + (r.w - cw) / 2, r.y + (r.h - ch) / 2, cw, ch);
    } else {
      g.imageSmoothingEnabled = true;
      g.drawImage(m.sharp, r.x, r.y, r.w, r.h);
    }
    g.restore();
  }

  function drawSheen(g, r, t) {
    if (!state.finale) return;
    const p = (t * 0.14) % 2.6;
    if (p > 1) return;
    const x = U.lerp(r.x - r.w * 0.5, r.x + r.w * 1.5, p);
    const grad = g.createLinearGradient(x - r.w * 0.32, r.y, x + r.w * 0.32, r.y + r.h);
    grad.addColorStop(0, 'rgba(255,220,255,0)');
    grad.addColorStop(0.5, 'rgba(255,225,255,0.085)');
    grad.addColorStop(1, 'rgba(255,220,255,0)');
    g.save();
    g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    g.fillStyle = grad;
    g.fillRect(r.x, r.y, r.w, r.h);
    g.restore();
  }

  function draw(t, dt) {
    const g = state.ctx;
    const L = state.layout;
    g.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const sh = MK.FX.shakeAmount;
    if (sh > 0.05) {
      g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }

    // camera: the whole room lives inside this transform so the finale
    // can push in on the window before the sky takes over
    const cam = state.cam;
    g.save();
    if (cam.zoom !== 1 || cam.x !== state.w / 2 || cam.y !== state.h / 2) {
      g.translate(state.w / 2, state.h / 2);
      g.scale(cam.zoom, cam.zoom);
      g.translate(-cam.x, -cam.y);
    }

    MK.Room.draw(g, t, { dim: state.dim, flash: state.flash * 0.55 });
    MK.FX.drawUnder(g);

    // soft pool of darkness behind whatever the letters currently spell,
    // so coloured glyphs never have to fight the purple wall
    if (state.portrait.alpha > 0.01 || (state.parts && state.parts.mode !== 'hidden')) {
      const p = state.parts;
      const r = (p && p.mm !== state.mosaic)
        ? { x: p.mox, y: p.moy, w: p.mm.width, h: p.mm.height }
        : L.portrait;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const rad = Math.max(r.w, r.h) * 0.95;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, 'rgba(6,2,14,0.62)');
      gr.addColorStop(0.7, 'rgba(6,2,14,0.34)');
      gr.addColorStop(1, 'rgba(8,3,18,0)');
      g.fillStyle = gr;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    drawPortraitFrame(g, L.portrait, state.frameOn, state.frameGlow);
    if (!state.showOriginal) drawPortrait(g);
    else {
      g.save(); g.imageSmoothingEnabled = true;
      g.drawImage(state.mosaic.sharp, L.portrait.x, L.portrait.y, L.portrait.w, L.portrait.h);
      g.restore();
    }

    if (state.chibi) state.chibi.draw(g);
    if (state.kitty) state.kitty.draw(g);

    if (state.parts && !state.showOriginal && state.partsFade > 0.005) {
      state.parts.draw(g, { dpr: state.dpr, fade: state.partsFade });
      drawSheen(g, L.portrait, t);
    }

    MK.FX.drawOver(g);
    g.restore();

    MK.Sky.draw(g, t, state.skyFade);

    if (state.flash > 0.01) {
      g.fillStyle = 'rgba(255,240,255,' + U.clamp(state.flash, 0, 0.85) + ')';
      g.fillRect(-40, -40, state.w + 80, state.h + 80);
    }
    g.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  /* ================= loop ================= */
  function loop(now) {
    requestAnimationFrame(loop);
    if (!state.lastT) state.lastT = now;
    let dt = (now - state.lastT) / 1000;
    state.lastT = now;
    if (dt > 0.1) dt = 0.1;
    const t = now / 1000;

    // The birthday chapter owns its own sky; do not render two shows at once.
    if (MK.Birthday && MK.Birthday.active) return;

    if (state.started) {
      state.fpsAcc += dt; state.fpsN++;
      if (state.fpsN > 90) {
        const avg = state.fpsAcc / state.fpsN;
        if (avg > 0.032 && !window.__mknodegrade && !state.degraded && state.parts && state.parts.mode === 'drift') {
          state.degraded = true;
          state.quality = 0.55;
          rebuildMosaic();
        }
        state.fps = Math.round(1 / avg);
        state.fpsAcc = 0; state.fpsN = 0;
      }
    }

    if (state.kitty) state.kitty.update(dt);
    if (state.chibi) state.chibi.update(dt);
    MK.FX.update(dt);
    if (state.skyFade > 0.02) {
      state.skyClock += dt;
      MK.Sky.update(dt, state.skyClock);
      state.ambientT -= dt;
      if (state.ambientT <= 0) { MK.Sky.ambient(); state.ambientT = 0.75 + Math.random() * 1.1; }
    }
    if (state.parts) {
      if (state.parts.pointer.r > 0 && now - (state.lastMove || 0) > 900) {
        state.parts.pointer.r = 0;
      }
      state.parts.update(dt, state.layout.bounds);
    }

    state.flash = Math.max(0, state.flash - dt * 2.4);
    if (state.portrait.mode === 'materialize') {
      state.portrait.t += dt;
      state.portrait.lod = (state.portrait.t / 1.15) * (state.mosaic.lodFrames.length - 1);
      state.portrait.alpha = U.clamp(state.portrait.t / 0.4, 0, 1);
      if (state.portrait.t >= 1.15) { state.portrait.mode = 'shown'; state.portrait.alpha = 1; }
    } else if (state.portrait.mode === 'fading') {
      state.portrait.alpha = Math.max(0, state.portrait.alpha - dt * 1.9);
      if (state.portrait.alpha <= 0) state.portrait.mode = 'hidden';
    }
    state.frameGlow = Math.max(0, state.frameGlow - dt * 0.9);
    if (state.frameWanted) state.frameOn = Math.min(1, state.frameOn + dt * 2.2);
    else state.frameOn = Math.max(0, state.frameOn - dt * 2.2);

    draw(t, dt);
  }

  /* ================= story helpers ================= */
  function wait(ms) {
    return new Promise(res => setTimeout(res, ms));
  }
  function guard(id) { if (id !== state.runId) throw ABORT; }

  async function step(id, ms) { await wait(ms); guard(id); }

  async function speak(id, text, opts) {
    opts = Object.assign({ name: '✧ MIU PHÁP SƯ ✧' }, opts || {});
    state.kitty.setClip('talk');
    const p = MK.Dialogue.line(text, opts);
    await p;
    guard(id);
    state.kitty.setClip('idle');
  }

  function tween(id, ms, fn) {
    return new Promise((res, rej) => {
      const t0 = performance.now();
      (function s() {
        if (id !== state.runId) return rej(ABORT);
        const p = U.clamp((performance.now() - t0) / ms, 0, 1);
        fn(p);
        if (p >= 1) res(); else requestAnimationFrame(s);
      })();
    });
  }

  /* ================= the show ================= */
  async function runShow() {
    const id = ++state.runId;
    const L = state.layout;
    const K = state.kitty;

    MK.FX.reset();
    resetEncore();
    state.finale = false;
    document.body.classList.remove('finale');
    document.body.classList.remove('ended');
    document.getElementById('finale').classList.remove('show');
    state.portrait = { mode: 'hidden', t: 0, alpha: 0, lod: 0 };
    state.frameWanted = false;
    state.frameOn = 0;
    state.showOriginal = false;
    state.dim = 0.55;

    // --- entrance -------------------------------------------------
    K.scale = L.kittyScale;
    K.y = L.kitty.y;
    K.x = state.w + 240;
    K.alpha = 0;
    K.auraPulse = 1;
    K.setClip('float');
    MK.Dialogue.hide();
    MK.Dialogue.place('left');   // the cat performs stage right

    await tween(id, 2600, p => {
      const e = U.ease.inOutCubic(p);
      K.x = U.lerp(state.w + 240, L.kitty.x, e);
      K.alpha = U.clamp(p * 2.2, 0, 1);
      state.dim = U.lerp(0.55, 0, U.ease.outCubic(p));
      if (p < 0.96 && Math.random() < 0.55) {
        const w = K.wandWorld();
        MK.FX.burst(w.x, w.y, { count: 2, speed: 40, life: 0.9, size: 2.4, grav: -20 });
      }
    });
    guard(id);
    K.setClip('idle');
    K.auraPulse = 0.35;
    MK.Audio.sparkle(4);
    MK.FX.burst(K.x, K.y - 70 * K.scale, { count: 26, speed: 200, life: 1.1, size: 3, grav: 40 });
    await step(id, 320);

    // --- greeting -------------------------------------------------
    await speak(id,
      'Chào mừng công chúa Minh Thư đã đặt chân đến lâu đài phép thuật của thần! '
      + 'Hôm nay thần xin phép biễu diễn ảo thuật cho người coi, '
      + 'mong công chúa cho hạ thần xin vài phút quý báu của công chúa.',
      { hold: 1100 });

    await speak(id, 'Sau đây thần xin bắt đầu trình diễn!', { hold: 700, shout: true });

    // --- summon the photograph ------------------------------------
    K.setClip('raise');
    MK.Audio.whoosh();
    const circ = MK.FX.circle(
      L.portrait.x + L.portrait.w / 2,
      L.portrait.y + L.portrait.h * 1.02,
      { r: L.portrait.w * 0.72, life: 99, hold: true, spin: 0.5 }
    );
    await step(id, 620);
    MK.Audio.chime();
    state.portrait = { mode: 'materialize', t: 0, alpha: 0, lod: 0 };
    state.frameWanted = true;
    state.frameGlow = 1;
    MK.FX.ring(L.portrait.x + L.portrait.w / 2, L.portrait.y + L.portrait.h / 2,
      { r1: L.portrait.w * 1.4, life: 0.9, hue: 300, w: 8 });
    MK.FX.burst(L.portrait.x + L.portrait.w / 2, L.portrait.y + L.portrait.h / 2,
      { count: 40, speed: 320, life: 1.2, size: 3.4, grav: -10 });
    K.setClip('idle');
    await step(id, 1150);

    // --- first spell: it all falls apart --------------------------
    K.setClip('raise');
    await step(id, 560);
    guard(id);
    K.setClip('cast');
    await step(id, 210);                       // land on the snap frame

    const wand = K.wandWorld();
    const pc = { x: L.portrait.x + L.portrait.w / 2, y: L.portrait.y + L.portrait.h / 2 };
    MK.Audio.boom();
    state.flash = 0.85;
    MK.FX.shake(16);
    MK.FX.beam(wand.x, wand.y, pc.x, pc.y, { life: 0.5, hue: 285, w: 6 });
    MK.FX.ring(pc.x, pc.y, { r1: L.portrait.w * 1.6, life: 0.8, hue: 320, w: 10 });

    state.portrait.mode = 'fading';
    state.parts.appear();
    await step(id, 780);
    guard(id);

    MK.Audio.whoosh();
    MK.FX.shake(10);
    MK.FX.burst(pc.x, pc.y, { count: 60, speed: 460, life: 1.2, size: 3.6, grav: 30 });
    state.parts.scatter(pc.x, pc.y);
    state.frameGlow = 0.6;
    await step(id, 1250);

    // --- oops -----------------------------------------------------
    K.setClip('oops');
    await MK.Dialogue.line(
      'Ây da da, thần dùng sai phép thuật rồi, mong công chúa thứ lỗi!',
      { name: '✧ MIU PHÁP SƯ ✧', hold: 1100 }
    );
    guard(id);
    await step(id, 200);

    // --- second spell: the vortex ---------------------------------
    MK.Dialogue.hide();          // clear the stage for the real magic
    K.setClip('raise');
    MK.Audio.suck();
    await step(id, 520);
    guard(id);
    K.setClip('cast');
    await step(id, 200);
    guard(id);

    const w2 = K.wandWorld();
    state.flash = 0.6;
    MK.FX.shake(12);
    MK.FX.ring(w2.x, w2.y, { r1: 320, life: 0.7, hue: 275, w: 8 });
    state.parts.toVortex(w2.x, w2.y);
    K.setClip('idle');

    // let the storm spin around the wand for a while
    await tween(id, 2200, p => {
      const w = K.wandWorld();
      state.parts.vortexX += (w.x - state.parts.vortexX) * 0.16;
      state.parts.vortexY += (w.y - state.parts.vortexY) * 0.16;
      MK.FX.trailPush(w.x, w.y);
      if (Math.random() < 0.4) {
        MK.FX.burst(w.x, w.y, { count: 1, speed: 120, life: 0.7, size: 2.6, grav: -30 });
      }
      if (p > 0.5) state.parts.pointer.r = 0;
    });
    guard(id);
    MK.FX.trailClear();

    // --- assemble -------------------------------------------------
    MK.Audio.chime();
    MK.Audio.sparkle(8);
    state.flash = 0.5;
    MK.FX.shake(9);
    MK.FX.ring(state.parts.vortexX, state.parts.vortexY, { r1: 420, life: 0.9, hue: 300, w: 9 });
    state.parts.assemble({ swirlAround: { x: state.parts.vortexX, y: state.parts.vortexY } });
    state.frameGlow = 1;

    const span = (state.parts.assembleSpan || 1.6) * 1000;
    await tween(id, span, p => {
      if (Math.random() < 0.25) {
        const r = L.portrait;
        MK.FX.burst(r.x + Math.random() * r.w, r.y + Math.random() * r.h,
          { count: 1, speed: 60, life: 0.8, size: 2.2, grav: -30 });
      }
    });
    guard(id);
    state.parts.snapSettled();
    MK.Audio.fanfare();
    state.flash = 0.45;
    MK.FX.ring(L.portrait.x + L.portrait.w / 2, L.portrait.y + L.portrait.h / 2,
      { r1: L.portrait.w * 1.8, life: 1.0, hue: 320, w: 10 });
    MK.FX.burst(L.portrait.x + L.portrait.w / 2, L.portrait.y + L.portrait.h / 2,
      { count: 70, speed: 420, life: 1.6, size: 3.6, grav: 20 });

    // --- curtain call ---------------------------------------------
    K.setClip('cheer');
    showFinale();
    await step(id, 900);
    await speak(id,
      'Bẩm công chúa… bức chân dung này được vẽ nên từ chính tên của người ạ — '
      + 'từng con chữ một, đủ cả bảng màu của trần gian!',
      { hold: 1500 });
    K.setClip('bow', () => K.setClip('idle'));
    await step(id, 900);
    await encore(id);
  }

  /* ================= act two: the encore ================= */
  function chibiBox() {
    const s = state.chibiScale;
    const w = MK.Chibi.W * s, h = MK.Chibi.H * s;
    return {
      x: Math.round(state.chibiHome.x - w / 2),
      y: Math.round(state.chibiHome.y - h),
      w, h,
    };
  }

  function buildChibiMosaic() {
    const box = chibiBox();
    const sprite = U.makeCanvas(box.w, box.h);
    U.ctxOf(sprite, false).drawImage(MK.Chibi.sprite, 0, 0, box.w, box.h);
    state.chibiMosaic = MK.Mosaic.build({
      img: sprite,
      width: box.w, height: box.h,
      name: U.deaccent(state.name).replace(/\s+/g, '').toLowerCase(),
      mask: true,
      // same letter size as the portrait, so the morph never resizes text
      fontPx: state.mosaic.fontPx,
      targetCount: 1,
    });
    return box;
  }

  async function encore(id) {
    const L = state.layout;
    const K = state.kitty;
    state.chibiScale = L.chibiScale;
    state.chibiHome = { x: L.chibiHome.x, y: L.chibiHome.y };

    await speak(id, 'Công chúa nghĩ đây là hết ư? Thì xem tiếp nè!',
      { hold: 850, shout: true });
    MK.Dialogue.hide();
    document.getElementById('finale').classList.remove('show');

    /* --- the wand goes flying --- */
    K.setClip('cast');
    await step(id, 190);
    guard(id);
    const w3 = K.wandWorld();
    MK.Audio.whoosh();
    MK.Audio.sparkle(6);
    state.flash = 0.75;
    MK.FX.shake(14);
    MK.FX.ring(w3.x, w3.y, { r1: 360, life: 0.8, hue: 285, w: 9 });

    const box = buildChibiMosaic();
    const spare = state.parts.switchTo(state.chibiMosaic, { x: box.x, y: box.y });
    state.frameWanted = false;
    state.finale = false;
    document.body.classList.remove('finale');

    /* --- every letter lets go and rains down --- */
    MK.FX.beam(w3.x, w3.y, L.portrait.x + L.portrait.w / 2, L.portrait.y + L.portrait.h * 0.4,
      { life: 0.5, hue: 300, w: 6 });
    state.parts.fall(state.chibiHome.y - 26);
    K.setClip('idle');
    await tween(id, 2500, p => {
      if (Math.random() < 0.5) {
        const r = L.portrait;
        MK.FX.burst(r.x + Math.random() * r.w, r.y + r.h * (0.2 + Math.random() * 0.8),
          { count: 1, speed: 40, life: 0.9, size: 2.4, grav: -12 });
      }
    });
    guard(id);

    /* --- and rises again as someone else --- */
    MK.Audio.chime();
    MK.FX.ring(state.chibiHome.x, state.chibiHome.y, { r1: box.w * 1.5, life: 0.9, hue: 320, w: 8, squash: 0.35 });
    state.parts.assemble({ stagger: 'up', lift: 110, dur: 1.0, spread: 0.95, seed: 0x0CB1 });
    await tween(id, (state.parts.assembleSpan || 1.8) * 1000, () => {
      if (Math.random() < 0.3) {
        MK.FX.burst(box.x + Math.random() * box.w, box.y + Math.random() * box.h,
          { count: 1, speed: 50, life: 0.8, size: 2.2, grav: -26 });
      }
    });
    guard(id);
    state.parts.snapSettled();
    await step(id, 500);

    /* --- the letters harden into a real little person --- */
    MK.Audio.sparkle(7);
    state.flash = 0.5;
    MK.FX.burst(state.chibiHome.x, state.chibiHome.y - box.h * 0.5,
      { count: 50, speed: 240, life: 1.3, size: 3, grav: -20 });
    state.chibi.x = state.chibiHome.x;
    state.chibi.y = state.chibiHome.y;
    state.chibi.scale = state.chibiScale;
    state.chibi.setClip('arrive', () => state.chibi.setClip('idle'));
    await tween(id, 850, p => {
      state.chibi.alpha = U.ease.outCubic(p);
      state.partsFade = 1 - U.ease.inOutCubic(p);
    });
    guard(id);
    state.parts.mode = 'hidden';
    state.partsFade = 1;
    await step(id, 450);

    /* --- the bouquet --- */
    state.chibi.setClip('conjure', () => state.chibi.setClip('hold'));
    MK.Audio.sparkle(5);
    await step(id, 700);
    guard(id);
    const hand = state.chibi.handWorld();
    MK.FX.burst(hand.x, hand.y, { count: 30, speed: 150, life: 1.2, size: 2.6, grav: -30 });
    MK.Audio.chime();
    await step(id, 900);

    MK.Dialogue.place('right');  // she stands stage left
    await speak(id,
      // the bouquet itself is tulip + rose + lily; that is drawn, not said
      'Đây mới là kết thúc. Mong công chúa thích màn trình diễn này — '
      + 'tặng người đóa hoa này ạ ♥',
      { name: '✧ CÔ GÁI TRONG TRANH ✧', hold: 1900 });
    MK.Dialogue.hide();

    /* --- both of them walk to the window --- */
    const winX = state.w * 0.80;
    const kFrom = K.x, cFrom = state.chibi.x;
    const kTo = winX + L.kittyScale * 30;
    const cTo = winX - state.chibiScale * 42;
    K.setClip('walk');
    state.chibi.setClip('walk');
    await tween(id, 3000, p => {
      const e = U.ease.inOutCubic(p);
      K.x = U.lerp(kFrom, kTo, e);
      state.chibi.x = U.lerp(cFrom, cTo, e);
    });
    guard(id);
    K.setClip('idle');
    state.chibi.setClip('hold');
    await step(id, 500);

    /* --- push in on the window, then the sky owns the screen --- */
    const winY = state.h * 0.38;
    MK.Sky.reset();
    state.skyClock = 0;
    await tween(id, 3200, p => {
      const e = U.ease.inOutCubic(p);
      state.cam.zoom = U.lerp(1, 2.4, e);
      state.cam.x = U.lerp(state.w / 2, winX, e);
      state.cam.y = U.lerp(state.h / 2, winY, e);
      state.skyFade = U.clamp((p - 0.52) / 0.38, 0, 1);
    });
    guard(id);
    state.skyFade = 1;

    /* --- the fireworks open a new chapter rather than ending the story --- */
    MK.Audio.fanfare();
    MK.Sky.writeText('HAPPY BIRTHDAY', state.skyClock + 1.1);
    await step(id, 1000);
    MK.Sky.ambient();
    state.encoreDone = true;
    document.body.classList.add('ended');

    await step(id, 6200);
    MK.Birthday.start({ onReplay: restart });
  }

  /* ================= credits ================= */
  function fillCreditFaces() {
    const thu = document.getElementById('cr-face-thu');
    const miu = document.getElementById('cr-face-miu');
    if (thu && !thu.src && MK.Chibi.sprite) thu.src = MK.Chibi.sprite.toDataURL('image/png');
    if (miu && !miu.src) miu.src = MK.ASSETS.kitty;
  }

  /** Scroll the credit roll from below the screen to above it.  A click
      anywhere speeds it up rather than cutting it off. */
  function rollCredits(id) {
    fillCreditFaces();
    const box = document.getElementById('credits');
    const roll = box.querySelector('.cr-roll');
    box.classList.add('show');
    roll.style.transform = 'translate(-50%, ' + state.h + 'px)';

    return new Promise((resolve, reject) => {
      // let layout settle so the height is real
      requestAnimationFrame(() => {
        const total = roll.offsetHeight + state.h;
        const speed = U.clamp(state.h * 0.16, 90, 190);   // px per second
        let travelled = 0;
        let boost = 1;
        const hurry = () => { boost = 3.2; };
        box.style.pointerEvents = 'auto';
        box.addEventListener('pointerdown', hurry);

        let last = performance.now();
        (function step_() {
          if (id !== state.runId) {
            box.removeEventListener('pointerdown', hurry);
            box.style.pointerEvents = 'none';
            return reject(ABORT);
          }
          const now = performance.now();
          travelled += ((now - last) / 1000) * speed * boost;
          last = now;
          roll.style.transform = 'translate(-50%, ' + Math.round(state.h - travelled) + 'px)';
          if (travelled < total) return requestAnimationFrame(step_);
          box.removeEventListener('pointerdown', hurry);
          box.style.pointerEvents = 'none';
          box.classList.remove('show');
          resolve();
        })();
      });
    });
  }

  /* ================= finale UI ================= */
  function positionFinale() {
    const f = document.getElementById('finale');
    if (!f || !state.layout) return;
    const r = state.layout.portrait;
    if (state.layout.wide) {
      // parked between the picture and the cat, high enough to clear
      // her hat and narrow enough to stay off the control column
      const left = r.x + r.w + 34;
      const width = U.clamp(state.w - left - 210, 220, 430);
      f.style.right = '';
      f.style.left = left + 'px';
      f.style.top = Math.max(20, state.h * 0.10) + 'px';
      f.style.transform = 'none';
      f.style.width = width + 'px';
      f.style.textAlign = 'left';
    } else {
      f.style.left = '14px';
      f.style.top = (r.y + r.h + 22) + 'px';
      f.style.transform = 'none';
      f.style.width = Math.min(Math.round(state.w * 0.62), state.w - 28) + 'px';
      f.style.textAlign = 'left';
    }
  }

  function showFinale() {
    state.finale = true;
    const f = document.getElementById('finale');
    f.querySelector('.fin-name').textContent = state.name.toLocaleUpperCase('vi');
    f.querySelector('.fin-meta').textContent =
      state.mosaic.count.toLocaleString('vi-VN') + ' con chữ · chữ “' + state.mosaic.word
      + '” lặp lại ' + state.mosaic.repeats.toLocaleString('vi-VN') + ' lần · bảng màu RGB 24-bit';
    positionFinale();
    f.classList.add('show');
    document.body.classList.add('finale');
  }

  /* ================= full-resolution viewer =================
     The scene can only spare ~600x830 px for the picture, which is why
     it holds "only" ~17k letters.  Here the same portrait is rebuilt at
     360 columns - the same class of resolution as a dedicated text-image
     page - so the detail is actually there to be looked at, and to save. */
  /* How many columns are worth asking for.  Past the width of the cropped
     source photo every extra column is inventing detail that was never in
     the picture, so that is the ceiling; below it, memory is the limit. */
  function hiCols() {
    const sourceW = Math.round(CROP.w * 1170);          // 743 px of real photo
    const small = window.innerWidth < 700
      || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    return Math.min(sourceW, small ? 420 : 720);
  }

  function hiResMosaic() {
    if (state.hiRes) return state.hiRes;
    const fontPx = 9;
    const cellW = Math.max(4, Math.round(fontPx * MK.Mosaic.advanceRatio()));
    const width = hiCols() * cellW;
    const height = Math.round(width / AR);
    state.hiRes = MK.Mosaic.build({
      img: state.portraitImg,
      width, height,
      name: U.deaccent(state.name).replace(/\s+/g, '').toLowerCase(),
      crop: CROP,
      fontPx,
      line: 1.12,          // readable as text, like the reference page
      targetCount: 1,
    });
    return state.hiRes;
  }

  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

  /** Draw the full-resolution sheet in slices so the tab stays alive and
      the progress read-out actually moves.  A third of a million glyphs
      is several seconds of fillText; freezing for that is not acceptable. */
  async function hiResCanvasAsync(onProgress) {
    if (state.hiCanvas) return state.hiCanvas;
    const m = hiResMosaic();
    const w = m.width, h = m.height;
    const c = U.makeCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = 'bold ' + m.fontPx + 'px ' + MK.Mosaic.FONT_STACK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    const chunk = Math.max(4000, Math.ceil(m.count / 55));
    for (let i = 0; i < m.count;) {
      const end = Math.min(m.count, i + chunk);
      for (; i < end; i++) {
        g.fillStyle = 'rgb(' + m.r[i] + ',' + m.g[i] + ',' + m.b[i] + ')';
        g.fillText(m.chars[m.ci[i]], m.tx[i], m.ty[i]);
      }
      onProgress(0.86 * (i / m.count));
      await nextFrame();
    }

    // hard pixel edges, band by band so the freeze stays under a frame
    const band = 512;
    for (let y = 0; y < h; y += band) {
      const bh = Math.min(band, h - y);
      const img = g.getImageData(0, y, w, bh);
      const p = img.data;
      for (let k = 3; k < p.length; k += 4) p[k] = p[k] >= 108 ? 255 : 0;
      g.putImageData(img, 0, y);
      onProgress(0.86 + 0.13 * ((y + bh) / h));
      await nextFrame();
    }

    // paint the mat behind what is already there - no second canvas needed
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = '#0b0614';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';

    state.hiCanvas = c;
    onProgress(1);
    return c;
  }

  async function openViewer() {
    const v = document.getElementById('viewer');
    const meta = v.querySelector('.vw-meta');
    v.classList.add('show');
    if (state.hiBusy) return;
    state.hiBusy = true;
    const m = hiResMosaic();
    const label = m.cols + ' × ' + m.rows + ' = ' + m.count.toLocaleString('vi-VN')
      + ' con chữ · ' + m.width + '×' + m.height + ' px';
    meta.textContent = 'đang vẽ 0% · ' + label;

    await nextFrame();
    const c = await hiResCanvasAsync(p => {
      meta.textContent = 'đang vẽ ' + Math.round(p * 100) + '% · ' + label;
    });

    meta.textContent = 'đang lọc…';
    await nextFrame();
    view.mips = buildMips(c);
    meta.textContent = label;
    viewerFit();
    state.hiBusy = false;
  }

  /* ---- a real image viewer, not a CSS-scaled canvas ----
     Letting the browser squeeze a 3600px sheet into a 700px box gives
     brutal moire: its filter only samples 2x2, while each letter cell is
     5x10 source pixels.  So we build a proper mip chain by repeated
     halving (a real box filter) and blit the right level for the current
     zoom into a viewport-sized canvas. */
  const view = { scale: 1, ox: 0, oy: 0, mips: null };

  function buildMips(c0) {
    const mips = [c0];
    let cur = c0;
    while (cur.width > 700 && mips.length < 6) {
      const nw = Math.max(1, cur.width >> 1), nh = Math.max(1, cur.height >> 1);
      const c = U.makeCanvas(nw, nh);
      const g = U.ctxOf(c, true);
      g.imageSmoothingQuality = 'high';
      g.drawImage(cur, 0, 0, nw, nh);
      mips.push(c);
      cur = c;
    }
    return mips;
  }

  function viewerBox() {
    const b = document.querySelector('.vw-scroll');
    return { w: b.clientWidth, h: b.clientHeight };
  }

  function viewerFitScale() {
    const src = view.mips[0], b = viewerBox();
    return Math.min(b.w / src.width, b.h / src.height);
  }

  function viewerClamp() {
    const src = view.mips[0], b = viewerBox();
    const visW = b.w / view.scale, visH = b.h / view.scale;
    view.ox = visW >= src.width ? (src.width - visW) / 2 : U.clamp(view.ox, 0, src.width - visW);
    view.oy = visH >= src.height ? (src.height - visH) / 2 : U.clamp(view.oy, 0, src.height - visH);
  }

  function viewerRender() {
    if (!view.mips) return;
    const dst = document.getElementById('vw-canvas');
    const b = viewerBox();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (dst.width !== Math.round(b.w * dpr) || dst.height !== Math.round(b.h * dpr)) {
      dst.width = Math.round(b.w * dpr);
      dst.height = Math.round(b.h * dpr);
    }
    dst.style.width = b.w + 'px';
    dst.style.height = b.h + 'px';

    viewerClamp();
    // the mip whose resolution is nearest above what we are showing
    const need = view.scale * dpr;
    let L = 0;
    while (L + 1 < view.mips.length && Math.pow(0.5, L + 1) >= need) L++;
    const f = Math.pow(0.5, L);
    const mip = view.mips[L];

    const g = dst.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#0b0614';
    g.fillRect(0, 0, dst.width, dst.height);
    const visW = b.w / view.scale, visH = b.h / view.scale;
    g.drawImage(mip,
      view.ox * f, view.oy * f, visW * f, visH * f,
      0, 0, Math.min(dst.width, visW * view.scale * dpr), Math.min(dst.height, visH * view.scale * dpr));

    const one = Math.abs(view.scale - 1) < 0.02;
    const fit = Math.abs(view.scale - viewerFitScale()) < 0.005;
    document.getElementById('vw-fit').classList.toggle('on', fit);
    document.getElementById('vw-one').classList.toggle('on', one);
    const z = document.querySelector('.vw-hint');
    z.textContent = 'kéo để di chuyển · lăn chuột để phóng to · đang xem '
      + Math.round(view.scale * 100) + '%';
  }

  function viewerFit() {
    if (!view.mips) return;
    view.scale = viewerFitScale();
    view.ox = 0; view.oy = 0;
    viewerRender();
  }

  function viewerOneToOne() {
    if (!view.mips) return;
    const src = view.mips[0], b = viewerBox();
    view.scale = 1;
    view.ox = (src.width - b.w) / 2;      // land on her face, not a corner
    view.oy = src.height * 0.20;
    viewerRender();
  }

  function viewerZoom(factor, cx, cy) {
    if (!view.mips) return;
    const b = viewerBox();
    const px = view.ox + (cx / view.scale);   // source point under the cursor
    const py = view.oy + (cy / view.scale);
    const fitS = viewerFitScale();
    view.scale = U.clamp(view.scale * factor, Math.min(fitS, 0.05), 4);
    view.ox = px - cx / view.scale;
    view.oy = py - cy / view.scale;
    viewerRender();
  }

  function bindViewer() {
    const v = document.getElementById('viewer');
    const box = v.querySelector('.vw-scroll');

    document.getElementById('btn-zoom').addEventListener('click', () => {
      MK.Audio.unlock(); MK.Audio.chime(); openViewer();
    });
    document.getElementById('vw-close').addEventListener('click', () => v.classList.remove('show'));
    document.getElementById('vw-fit').addEventListener('click', viewerFit);
    document.getElementById('vw-one').addEventListener('click', viewerOneToOne);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && v.classList.contains('show')) v.classList.remove('show');
    });

    let drag = null;
    box.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy };
      box.setPointerCapture(e.pointerId);
      box.classList.add('dragging');
    });
    box.addEventListener('pointermove', e => {
      if (!drag) return;
      view.ox = drag.ox - (e.clientX - drag.x) / view.scale;
      view.oy = drag.oy - (e.clientY - drag.y) / view.scale;
      viewerRender();
    });
    const endDrag = () => { drag = null; box.classList.remove('dragging'); };
    box.addEventListener('pointerup', endDrag);
    box.addEventListener('pointercancel', endDrag);

    box.addEventListener('wheel', e => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      viewerZoom(e.deltaY < 0 ? 1.22 : 1 / 1.22, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    box.addEventListener('dblclick', e => {
      const r = box.getBoundingClientRect();
      if (Math.abs(view.scale - 1) < 0.02) viewerFit();
      else viewerZoom(1 / view.scale, e.clientX - r.left, e.clientY - r.top);
    });

    window.addEventListener('resize', () => {
      if (v.classList.contains('show')) viewerRender();
    });
  }

  /* ================= controls ================= */
  function bindUI() {
    const q = id => document.getElementById(id);

    q('btn-sound').addEventListener('click', e => {
      const on = MK.Audio.toggle();
      e.currentTarget.classList.toggle('off', !on);
      e.currentTarget.textContent = on ? '🔊' : '🔇';
    });

    q('btn-replay').addEventListener('click', () => {
      MK.Audio.unlock();
      restart();
    });

    q('btn-skip').addEventListener('click', () => {
      MK.Audio.unlock();
      skipToEnd();
    });

    q('btn-birthday').addEventListener('click', () => {
      if (!state.started) return;
      MK.Audio.unlock();
      state.runId++;
      MK.Dialogue.hide();
      document.getElementById('finale').classList.remove('show');
      document.getElementById('viewer').classList.remove('show');
      MK.Birthday.start({ onReplay: restart });
    });

    q('btn-compare').addEventListener('click', e => {
      state.showOriginal = !state.showOriginal;
      e.currentTarget.classList.toggle('on', state.showOriginal);
      e.currentTarget.textContent = state.showOriginal ? '👁 ảnh gốc' : '👁 so sánh';
    });

    q('btn-save').addEventListener('click', e => {
      if (!state.parts) return;
      const btn = e.currentTarget;
      const was = btn.textContent;
      btn.textContent = '💾 đang vẽ…';
      hiResCanvasAsync(p => { btn.textContent = '💾 ' + Math.round(p * 100) + '%'; })
        .then(c => {
          const a = document.createElement('a');
          a.download = 'minh-thu-' + hiResMosaic().count + '-chu.png';
          a.href = c.toDataURL('image/png');
          a.click();
          btn.textContent = was;
          MK.Audio.chime();
        });
    });

    const canvas = state.canvas;
    canvas.addEventListener('pointermove', e => {
      if (!state.parts) return;
      if (state.parts.mode !== 'settled') return;
      state.parts.pointer.x = e.clientX;
      state.parts.pointer.y = e.clientY;
      state.parts.pointer.r = 130;
      state.lastMove = performance.now();
    });
    canvas.addEventListener('pointerleave', () => {
      if (state.parts) state.parts.pointer.r = 0;
    });
    canvas.addEventListener('pointerdown', e => {
      MK.Audio.unlock();
      if (state.finale) {
        MK.FX.burst(e.clientX, e.clientY, { count: 18, speed: 220, life: 1.0, size: 3 });
        MK.Audio.sparkle(3);
      }
    });

    window.addEventListener('resize', () => {
      clearTimeout(bindUI._t);
      bindUI._t = setTimeout(resize, 160);
    });
  }

  function resetEncore() {
    if (MK.Birthday) MK.Birthday.reset();
    state.cam.x = state.w / 2; state.cam.y = state.h / 2; state.cam.zoom = 1;
    state.skyFade = 0; state.skyClock = 0; state.ambientT = 0;
    state.partsFade = 1;
    state.encoreDone = false;
    if (state.chibi) { state.chibi.alpha = 0; state.chibi.setClip('idle'); }
    const cr = document.getElementById('credits');
    if (cr) cr.classList.remove('show');
    const ac = document.getElementById('aftercredit');
    if (ac) { ac.classList.remove('show'); ac.classList.remove('in'); }
    MK.Sky.reset();
  }

  function restart() {
    state.runId++;
    MK.FX.reset();
    MK.Dialogue.hide();
    document.getElementById('finale').classList.remove('show');
    document.body.classList.remove('finale');
    document.body.classList.remove('ended');
    resetEncore();
    state.parts.mode = 'hidden';
    for (let i = 0; i < state.parts.n; i++) state.parts.alpha[i] = 0;
    state.portrait = { mode: 'hidden', t: 0, alpha: 0, lod: 0 };
    state.frameWanted = false;
    setTimeout(() => runShow().catch(err => { if (err !== ABORT) throw err; }), 60);
  }

  /** Jump past the first act, land on the finished portrait, then let
      the encore play out from there. */
  function skipToEnd() {
    const id = ++state.runId;
    MK.FX.reset();
    MK.Dialogue.hide();
    resetEncore();
    state.portrait = { mode: 'hidden', t: 0, alpha: 0, lod: 0 };
    if (state.parts.mm !== state.mosaic) {
      state.parts.switchTo(state.mosaic, { x: state.layout.portrait.x, y: state.layout.portrait.y });
    }
    state.parts.snapSettled();
    state.frameWanted = true;
    state.frameOn = 1;
    state.kitty.x = state.layout.kitty.x;
    state.kitty.y = state.layout.kitty.y;
    state.kitty.alpha = 1;
    state.kitty.setClip('idle');
    state.frameGlow = 1;
    state.dim = 0;
    showFinale();
    MK.Audio.fanfare();
    setTimeout(() => {
      if (id !== state.runId) return;
      encore(id).catch(err => { if (err !== ABORT) console.error(err); });
    }, 1400);
  }

  /* ================= boot ================= */
  async function boot() {
    state.reduced = window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    state.canvas = document.getElementById('stage');
    state.ctx = state.canvas.getContext('2d');
    resize();
    requestAnimationFrame(loop);

    // load assets while the console is still booting
    const ready = (async () => {
      const info = await MK.Kitty.build(MK.ASSETS.kitty);
      const chibiInfo = await MK.Chibi.build();
      state.chibi = new MK.Chibi.Actor();
      state.chibi.alpha = 0;
      state.portraitImg = await U.loadImage(MK.ASSETS.portrait);
      state.kitty = new MK.Kitty.Actor();
      state.kitty.scale = state.layout.kittyScale;
      state.kitty.x = state.w + 300;
      state.kitty.y = state.layout.kitty.y;
      state.kitty.alpha = 0;
      rebuildMosaic();
      try {
        console.log('%c✧ ' + (info.frames + chibiInfo.frames) + ' frame animation ('
          + (info.clips + chibiInfo.clips) + ' chuỗi) · ' + state.mosaic.count + ' hạt chữ sẵn sàng',
          'font:12px monospace;color:#8fe6ff');
      } catch (e) { /* ignore */ }
      return info;
    })();

    bindUI();
    bindViewer();

    // An explicit preview link, also useful when sharing only the new chapter.
    if (new URLSearchParams(location.search).get('chapter') === 'birthday') {
      await ready;
      state.started = true;
      document.body.classList.add('playing');
      document.getElementById('terminal').style.display = 'none';
      MK.Birthday.start({ onReplay: restart });
      return;
    }

    MK.Terminal.start(async (name) => {
      state.name = name;
      await ready;
      if (Math.abs(state.mosaic.width - state.layout.portrait.w) > 8) rebuildMosaic();
      state.started = true;
      document.body.classList.add('playing');
      runShow().catch(err => { if (err !== ABORT) console.error(err); });
    });

    await ready;
  }

  // small introspection hook, handy from the devtools console
  window.__mkbake = () => state.parts.bake(2).toDataURL('image/png');
  window.__mkbox = () => state.layout ? {
    x: Math.round(state.layout.portrait.x), y: Math.round(state.layout.portrait.y),
    w: Math.round(state.layout.portrait.w), h: Math.round(state.layout.portrait.h),
  } : null;
  window.__mkdebug = () => ({
    phase: state.parts ? state.parts.mode : null,
    particles: state.parts ? state.parts.n : 0,
    glyphCache: state.parts ? state.parts.glyphs.size : 0,
    frames: MK.Kitty.frameCount(),
    clip: state.kitty ? state.kitty.clipName : null,
    cell: state.mosaic ? state.mosaic.cellW + 'x' + state.mosaic.cellH : null,
    font: state.mosaic ? state.mosaic.fontPx : null,
    grid: state.mosaic ? state.mosaic.cols + 'x' + state.mosaic.rows : null,
    chars: state.mosaic ? state.mosaic.chars.join('') : null,
    fps: state.fps,
    finale: state.finale,
    ended: !!state.encoreDone,
    credits: !!document.getElementById('credits').classList.contains('show'),
    after: !!document.getElementById('aftercredit').classList.contains('in'),
    chibi: state.chibi ? +state.chibi.alpha.toFixed(2) : null,
    sky: +state.skyFade.toFixed(2),
    birthday: MK.Birthday ? MK.Birthday.phase : 'off',
    degraded: state.degraded,
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
