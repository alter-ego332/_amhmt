/* ============================================================
   particles.js
   Every cell of the mosaic becomes one living letter.  The system
   walks through the whole performance:

     appear  - the photo turns into letters where it stands
     scatter - the wrong spell blows them apart
     drift   - they float around, lost
     vortex  - the wand sucks them into a spiral
     assemble- they stream back out along curved paths and land
     settled - the portrait, rewritten in her own name

   Glyphs are cached per (character, quantised colour) so drawing
   thousands of them is one drawImage each instead of a fillText.
   ============================================================ */
window.MK = window.MK || {};

MK.Particles = (function () {
  'use strict';
  const U = MK.U;

  function System(mosaic, origin) {
    this.m = mosaic;
    this.ox = origin.x;
    this.oy = origin.y;
    const n = this.n = mosaic.count;

    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.sx = new Float32Array(n);          // tween start
    this.sy = new Float32Array(n);
    this.cx = new Float32Array(n);          // bezier control
    this.cy = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.rot = new Float32Array(n);
    this.rot0 = new Float32Array(n);
    this.vrot = new Float32Array(n);
    this.scl = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.dur = new Float32Array(n);
    this.ang = new Float32Array(n);         // vortex polar
    this.rad = new Float32Array(n);
    this.seed = new Float32Array(n);

    const rnd = U.mulberry32(0xC0FFEE);
    for (let i = 0; i < n; i++) {
      this.x[i] = this.ox + mosaic.tx[i];
      this.y[i] = this.oy + mosaic.ty[i];
      this.scl[i] = 1;
      this.alpha[i] = 0;
      this.seed[i] = rnd();
    }

    // The picture a particle currently belongs to.  It can be swapped
    // for another shape (the chibi) without rebuilding the swarm: map[i]
    // says which cell of `mm` particle i now owns, or -1 if it is spare
    // and should bow out.
    this.mm = mosaic;
    this.mox = origin.x;
    this.moy = origin.y;
    this.map = new Int32Array(n);
    // colour and letter live on the particle, not looked up through the
    // map, so a retiring letter keeps its colour while it fades
    this.cR = new Uint8Array(n);
    this.cG = new Uint8Array(n);
    this.cB = new Uint8Array(n);
    this.cC = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.map[i] = i;
      this.cR[i] = mosaic.r[i]; this.cG[i] = mosaic.g[i];
      this.cB[i] = mosaic.b[i]; this.cC[i] = mosaic.ci[i];
    }

    this.mode = 'hidden';
    this.t = 0;
    this.vortexX = 0; this.vortexY = 0;
    this.vortexPull = 0;
    this.settleProgress = 0;
    this.glyphs = new Map();
    this.glyphSize = 0;
    this.pointer = { x: -1e9, y: -1e9, r: 0 };
    this.buildGlyphMetrics();
  }

  System.prototype.targetX = function (i) {
    const k = this.map[i];
    return k < 0 ? this.x[i] : this.mox + this.mm.tx[k];
  };
  System.prototype.targetY = function (i) {
    const k = this.map[i];
    return k < 0 ? this.y[i] : this.moy + this.mm.ty[k];
  };

  System.prototype.relayout = function (origin) {
    const dx = origin.x - this.ox, dy = origin.y - this.oy;
    if (!dx && !dy) return;
    for (let i = 0; i < this.n; i++) {
      this.x[i] += dx; this.y[i] += dy;
      this.sx[i] += dx; this.sy[i] += dy;
      this.cx[i] += dx; this.cy[i] += dy;
    }
    this.ox = origin.x; this.oy = origin.y;
    this.mox += dx; this.moy += dy;
  };

  /** Point the swarm at a different picture.  Surplus letters get
      map = -1 and retire; the caller is told how many so it can spend
      them on sparks instead of just fading them out. */
  System.prototype.switchTo = function (mosaic2, origin2) {
    this.mm = mosaic2;
    this.mox = origin2.x;
    this.moy = origin2.y;
    this.staticCanvas = null;

    // spread the surviving letters evenly through the swarm rather than
    // taking the first N, so no corner of the screen empties out at once
    const n = this.n, need = Math.min(n, mosaic2.count);
    const stride = n / need;
    this.map.fill(-1);
    for (let j = 0; j < need; j++) {
      const i = Math.min(n - 1, Math.floor(j * stride));
      this.map[i] = j;
      this.cR[i] = mosaic2.r[j]; this.cG[i] = mosaic2.g[j];
      this.cB[i] = mosaic2.b[j]; this.cC[i] = mosaic2.ci[j];
    }
    return n - need;
  };

  /* ---------- glyph cache ----------
     Cached at the device pixel ratio, not at CSS pixels: on a retina
     screen an 8px glyph baked at 1x and blown up to 2x is mush. */
  System.prototype.buildGlyphMetrics = function () {
    const f = this.m.fontPx;
    this.glyphSize = Math.ceil(f * 1.5) + 2;
    this.gHalf = this.glyphSize / 2;
    this.gDpr = this.gDpr || 1;
  };

  System.prototype.setDpr = function (dpr) {
    dpr = Math.max(1, Math.min(3, dpr || 1));
    if (this.gDpr === dpr) return;
    this.gDpr = dpr;
    this.glyphs.clear();
    this.masks = null;
    this.staticCanvas = null;
  };

  /* One hard-edged white stencil per letter of the name.  Reading pixels
     back off the GPU is the expensive part, so it happens seven times,
     not once per colour variant. */
  System.prototype.maskFor = function (ci) {
    if (!this.masks) this.masks = [];
    let mk = this.masks[ci];
    if (mk) return mk;
    const S = this.glyphSize, d = this.gDpr;
    mk = U.makeCanvas(S * d, S * d);
    const gg = mk.getContext('2d', { willReadFrequently: true });
    gg.scale(d, d);
    gg.font = 'bold ' + this.m.fontPx + 'px ' + MK.Mosaic.FONT_STACK;
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.fillStyle = '#fff';
    gg.fillText(this.mm.chars[ci], S / 2, S / 2);
    MK.Mosaic.hardenAlpha(gg, S * d, S * d);
    this.masks[ci] = mk;
    return mk;
  };

  System.prototype.glyph = function (ci, r, g, b) {
    const qr = r >> 3, qg = g >> 3, qb = b >> 3;
    const key = (ci << 15) | (qr << 10) | (qg << 5) | qb;
    let c = this.glyphs.get(key);
    if (c) return c;
    const S = this.glyphSize, d = this.gDpr;
    c = U.makeCanvas(S * d, S * d);
    const gg = U.ctxOf(c, false);
    gg.drawImage(this.maskFor(ci), 0, 0);
    gg.globalCompositeOperation = 'source-in';
    gg.fillStyle = 'rgb(' + (qr << 3) + ',' + (qg << 3) + ',' + (qb << 3) + ')';
    gg.fillRect(0, 0, S * d, S * d);
    this.glyphs.set(key, c);
    return c;
  };

  /* ---------- phase entries ---------- */
  System.prototype.appear = function () {
    this.mode = 'appear'; this.t = 0;
    const rnd = U.mulberry32(0x51DE);
    for (let i = 0; i < this.n; i++) {
      this.x[i] = this.targetX(i);
      this.y[i] = this.targetY(i);
      this.alpha[i] = 0;
      this.rot[i] = 0;
      this.scl[i] = 0.35 + rnd() * 0.3;
      // ripple outward from the middle of the portrait
      const dx = this.m.tx[i] - this.m.width / 2;
      const dy = this.m.ty[i] - this.m.height / 2;
      const d = Math.sqrt(dx * dx + dy * dy) / Math.max(1, Math.hypot(this.m.width, this.m.height) / 2);
      this.delay[i] = d * 0.55 + rnd() * 0.18;
      this.dur[i] = 0.32 + rnd() * 0.22;
    }
  };

  System.prototype.scatter = function (fromX, fromY) {
    this.mode = 'scatter'; this.t = 0;
    const rnd = U.mulberry32(0x5CA7);
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - fromX, dy = this.y[i] - fromY;
      const d = Math.max(24, Math.hypot(dx, dy));
      const nx = dx / d, ny = dy / d;
      const power = 240 + rnd() * 520;
      const spread = (rnd() - 0.5) * 1.5;
      const ca = Math.cos(spread), sa = Math.sin(spread);
      this.vx[i] = (nx * ca - ny * sa) * power * (0.4 + 90 / d);
      this.vy[i] = (nx * sa + ny * ca) * power * (0.4 + 90 / d) - 40 - rnd() * 120;
      this.vrot[i] = (rnd() - 0.5) * 9;
      this.scl[i] = 1;
      this.alpha[i] = 1;
      this.delay[i] = rnd() * 0.12;
    }
  };

  System.prototype.toVortex = function (cx, cy) {
    this.mode = 'vortex'; this.t = 0;
    this.vortexX = cx; this.vortexY = cy;
    const rnd = U.mulberry32(0x0F7E);
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - cx, dy = this.y[i] - cy;
      this.ang[i] = Math.atan2(dy, dx);
      this.rad[i] = Math.max(8, Math.hypot(dx, dy));
      this.vrot[i] = (rnd() - 0.5) * 3;
      this.delay[i] = rnd() * 0.25;
      this.dur[i] = 0.9 + rnd() * 0.5;      // how fast it is drawn in
    }
  };

  /** opts.swirlAround {x,y} - keep spiralling out of a vortex first.
      opts.stagger 'centre' (face resolves first) | 'up' (grows from the
      feet).  opts.lift - how high a non-swirl path arcs on its way. */
  System.prototype.assemble = function (opts) {
    opts = opts || {};
    this.mode = 'assemble'; this.t = 0;
    const rnd = U.mulberry32(opts.seed || 0xA55E);
    const sw = opts.swirlAround;
    const lift = opts.lift === undefined ? 130 : opts.lift;
    const mm = this.mm;
    for (let i = 0; i < this.n; i++) {
      this.sx[i] = this.x[i];
      this.sy[i] = this.y[i];
      this.rot0[i] = this.rot[i];
      const k = this.map[i];
      const tX = this.targetX(i), tY = this.targetY(i);

      if (sw) {
        // keep spinning out of the vortex before heading home, so
        // nothing travels in a straight boring line
        const a = Math.atan2(this.sy[i] - sw.y, this.sx[i] - sw.x);
        const r = Math.hypot(this.sx[i] - sw.x, this.sy[i] - sw.y);
        const ang = a + 0.85 + rnd() * 0.5;
        const rr = r * (1.15 + rnd() * 0.5) + 40;
        this.cx[i] = (sw.x + Math.cos(ang) * rr + tX) / 2 + (rnd() - 0.5) * 60;
        this.cy[i] = (sw.y + Math.sin(ang) * rr + tY) / 2 + (rnd() - 0.5) * 60;
      } else {
        // a gentle arc upward: they lift off the pile and float home
        this.cx[i] = (this.sx[i] + tX) / 2 + (rnd() - 0.5) * 90;
        this.cy[i] = (this.sy[i] + tY) / 2 - lift * (0.5 + rnd() * 0.8);
      }

      let d;
      if (k < 0) d = 1;
      else if (opts.stagger === 'up') d = 1 - mm.ty[k] / Math.max(1, mm.height);
      else {
        const dx = mm.tx[k] - mm.width * 0.5;
        const dy = mm.ty[k] - mm.height * 0.42;
        d = Math.hypot(dx, dy) / (Math.hypot(mm.width, mm.height) * 0.5);
      }
      this.delay[i] = U.clamp(d, 0, 1) * (opts.spread === undefined ? 0.85 : opts.spread) + rnd() * 0.22;
      this.dur[i] = (opts.dur || 1.05) + rnd() * 0.45;
    }
    this.assembleSpan = 0;
    for (let i = 0; i < this.n; i++) {
      this.assembleSpan = Math.max(this.assembleSpan, this.delay[i] + this.dur[i]);
    }
  };

  /** Let go of the picture: the letters slip loose and rain down. */
  System.prototype.fall = function (floorY) {
    this.mode = 'fall'; this.t = 0;
    this.floorY = floorY;
    const rnd = U.mulberry32(0xFA11);
    for (let i = 0; i < this.n; i++) {
      this.vx[i] = (rnd() - 0.5) * 46;
      this.vy[i] = rnd() * 24;
      this.vrot[i] = (rnd() - 0.5) * 3.4;
      this.delay[i] = rnd() * 0.85;          // they let go one after another
      this.dur[i] = floorY + rnd() * 46;     // reuse: personal resting height
      this.scl[i] = 1;
    }
  };

  System.prototype.snapSettled = function () {
    this.mode = 'settled';
    for (let i = 0; i < this.n; i++) {
      this.x[i] = this.targetX(i);
      this.y[i] = this.targetY(i);
      this.rot[i] = 0; this.scl[i] = 1;
      this.alpha[i] = this.map[i] < 0 ? 0 : 1;
    }
  };

  /* ---------- update ---------- */
  System.prototype.update = function (dt, bounds) {
    this.t += dt;
    const n = this.n;
    switch (this.mode) {
      case 'hidden': break;

      case 'appear': {
        let done = true;
        for (let i = 0; i < n; i++) {
          const p = U.clamp((this.t - this.delay[i]) / this.dur[i], 0, 1);
          if (p < 1) done = false;
          const e = U.ease.outBack(p, 1.9);
          this.alpha[i] = U.clamp(p * 1.6, 0, 1);
          this.scl[i] = U.lerp(0.35, 1, e);
        }
        if (done) this.mode = 'formed';
        break;
      }

      case 'formed': {
        // tiny idle life so it never looks like a dead bitmap
        for (let i = 0; i < n; i++) {
          const s = this.seed[i];
          this.scl[i] = 1 + Math.sin(this.t * 2.2 + s * 40) * 0.035;
        }
        break;
      }

      case 'scatter':
      case 'drift': {
        const damp = this.mode === 'scatter' ? 1.6 : 0.45;
        const L = bounds.x0, R = bounds.x1, Tp = bounds.y0, B = bounds.y1;
        for (let i = 0; i < n; i++) {
          if (this.t < this.delay[i]) continue;
          const s = this.seed[i];
          // lazy curl so the crowd keeps swirling instead of settling
          this.vx[i] += Math.sin(this.y[i] * 0.006 + this.t * 0.7 + s * 6) * 34 * dt;
          this.vy[i] += Math.cos(this.x[i] * 0.006 - this.t * 0.6 + s * 6) * 34 * dt;
          this.vx[i] -= this.vx[i] * damp * dt;
          this.vy[i] -= this.vy[i] * damp * dt;
          this.x[i] += this.vx[i] * dt;
          this.y[i] += this.vy[i] * dt;
          // soft walls
          if (this.x[i] < L) { this.x[i] = L; this.vx[i] = Math.abs(this.vx[i]) * 0.55; }
          if (this.x[i] > R) { this.x[i] = R; this.vx[i] = -Math.abs(this.vx[i]) * 0.55; }
          if (this.y[i] < Tp) { this.y[i] = Tp; this.vy[i] = Math.abs(this.vy[i]) * 0.55; }
          if (this.y[i] > B) { this.y[i] = B; this.vy[i] = -Math.abs(this.vy[i]) * 0.55; }
          this.rot[i] += this.vrot[i] * dt;
          this.vrot[i] -= this.vrot[i] * 0.6 * dt;
        }
        if (this.mode === 'scatter' && this.t > 0.9) { this.mode = 'drift'; this.t = 0; }
        break;
      }

      case 'fall': {
        const retireFade = Math.min(1, dt * 0.75);
        for (let i = 0; i < n; i++) {
          if (this.t < this.delay[i]) continue;
          const s = this.seed[i];
          this.vy[i] += 640 * dt;
          this.vx[i] += Math.sin(this.y[i] * 0.012 + s * 9) * 26 * dt;
          this.vx[i] -= this.vx[i] * 0.9 * dt;
          this.x[i] += this.vx[i] * dt;
          this.y[i] += this.vy[i] * dt;
          this.rot[i] += this.vrot[i] * dt;
          const rest = this.dur[i];
          if (this.y[i] > rest) {            // land softly, then settle
            this.y[i] = rest;
            this.vy[i] *= -0.22;
            this.vx[i] *= 0.72;
            this.vrot[i] *= 0.6;
          }
          if (this.x[i] < bounds.x0) { this.x[i] = bounds.x0; this.vx[i] = Math.abs(this.vx[i]) * 0.5; }
          if (this.x[i] > bounds.x1) { this.x[i] = bounds.x1; this.vx[i] = -Math.abs(this.vx[i]) * 0.5; }
          // the spare letters quietly bow out on the way down
          if (this.map[i] < 0) this.alpha[i] = Math.max(0, this.alpha[i] - retireFade);
        }
        break;
      }

      case 'vortex': {
        const cx = this.vortexX, cy = this.vortexY;
        for (let i = 0; i < n; i++) {
          const s = this.seed[i];
          const ringR = 26 + s * 92;                    // where it wants to orbit
          const k = U.clamp((this.t - this.delay[i]) / this.dur[i], 0, 1);
          const pull = U.ease.inOutCubic(k);
          this.rad[i] = U.lerp(this.rad[i], ringR, U.clamp(pull * 3.2 * dt * 6, 0, 0.4));
          // real vortices spin faster near the eye
          const w = (7.2 / (this.rad[i] * 0.018 + 0.65)) * (0.7 + s * 0.6);
          this.ang[i] += w * dt;
          const wob = Math.sin(this.t * 3 + s * 30) * 5;
          this.x[i] = cx + Math.cos(this.ang[i]) * (this.rad[i] + wob);
          this.y[i] = cy + Math.sin(this.ang[i]) * (this.rad[i] + wob) * 0.9;
          this.rot[i] = this.ang[i] + Math.PI / 2;
          this.scl[i] = U.lerp(1, 0.78, pull) + Math.sin(this.t * 6 + s * 20) * 0.05;
          this.alpha[i] = 1;
        }
        break;
      }

      case 'assemble': {
        let done = true;
        for (let i = 0; i < n; i++) {
          const p = U.clamp((this.t - this.delay[i]) / this.dur[i], 0, 1);
          if (p < 1) done = false;
          const e = U.ease.settle(p);
          const it = 1 - e, a = it * it, bq = 2 * it * e, c = e * e;
          this.x[i] = a * this.sx[i] + bq * this.cx[i] + c * this.targetX(i);
          this.y[i] = a * this.sy[i] + bq * this.cy[i] + c * this.targetY(i);
          this.rot[i] = this.rot0[i] * (1 - U.ease.outCubic(p));
          this.scl[i] = U.lerp(0.78, 1, U.ease.outBack(p, 1.4));
          if (this.map[i] >= 0) this.alpha[i] = 1;
        }
        this.settleProgress = U.clamp(this.t / (this.assembleSpan || 1), 0, 1);
        if (done) { this.mode = 'settled'; this.t = 0; }
        break;
      }

      case 'settled': {
        const px = this.pointer.x, py = this.pointer.y, pr = this.pointer.r;
        const pr2 = pr * pr;
        // hands off for a moment? then the picture is a still life and
        // one cached bitmap can stand in for thousands of draw calls
        if (pr > 0) this.idleFor = 0;
        else this.idleFor = (this.idleFor || 0) + dt;
        if (pr > 0) {
          for (let i = 0; i < n; i++) {
            const s = this.seed[i];
            this.scl[i] = 1 + Math.sin(this.t * 2.4 + s * 25) * 0.045;
          }
        } else {
          for (let i = 0; i < n; i++) {
            this.scl[i] += (1 - this.scl[i]) * Math.min(1, dt * 5);
          }
        }
        for (let i = 0; i < n; i++) {
          const s = this.seed[i];
          const tx = this.targetX(i), ty = this.targetY(i);
          let ax = tx, ay = ty;
          if (pr > 0) {
            const dx = tx - px, dy = ty - py;
            const d2 = dx * dx + dy * dy;
            if (d2 < pr2 && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const push = (1 - d / pr) * 26;
              ax += (dx / d) * push;
              ay += (dy / d) * push;
            }
          }
          const wob = pr > 0 ? Math.sin(this.t * 1.6 + s * 32) * 0.7 : 0;
          if (this.map[i] < 0) { this.alpha[i] = 0; continue; }
          this.x[i] += (ax + wob - this.x[i]) * Math.min(1, dt * 9);
          this.y[i] += (ay - this.y[i]) * Math.min(1, dt * 9);
          this.alpha[i] = 1;
          this.rot[i] *= (1 - Math.min(1, dt * 6));
        }
        break;
      }
    }
  };

  /* ---------- draw ---------- */

  /** true once the picture has been still long enough to serve from cache */
  System.prototype.canUseStatic = function () {
    return this.mode === 'settled' && this.pointer.r === 0 && (this.idleFor || 0) > 0.7;
  };

  System.prototype.staticLayer = function (dpr) {
    if (this.staticCanvas && this.staticDpr === dpr) return this.staticCanvas;
    this.staticDpr = dpr;
    this.staticCanvas = this.bake(dpr, true);
    return this.staticCanvas;
  };

  System.prototype.draw = function (ctx, opts) {
    opts = opts || {};
    const n = this.n, S = this.glyphSize, half = this.gHalf;
    const m = this.m;
    if (this.mode === 'hidden') return;    // parked: nothing to show
    const dpr = Math.max(1, Math.min(3, opts.dpr || 1));
    const fade = opts.fade === undefined ? 1 : opts.fade;
    this.setDpr(dpr);

    if (this.canUseStatic()) {
      const layer = this.staticLayer(dpr);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(layer, this.mox, this.moy, this.mm.width, this.mm.height);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    let curAlpha = -1;
    const moving = this.mode !== 'settled' && this.mode !== 'formed';

    for (let i = 0; i < n; i++) {
      const a = this.alpha[i] * fade;
      if (a < 0.02) continue;
      const gl = this.glyph(this.cC[i], this.cR[i], this.cG[i], this.cB[i]);
      if (Math.abs(a - curAlpha) > 0.02) { ctx.globalAlpha = a; curAlpha = a; }
      const sc = this.scl[i];
      const rot = this.rot[i];
      if (!moving && Math.abs(rot) < 0.004 && Math.abs(sc - 1) < 0.08) {
        ctx.drawImage(gl, Math.round(this.x[i] - half), Math.round(this.y[i] - half), S, S);
      } else if (Math.abs(rot) < 0.004) {
        const w = S * sc;
        ctx.drawImage(gl, this.x[i] - w / 2, this.y[i] - w / 2, w, w);
      } else {
        const c = Math.cos(rot) * sc, s = Math.sin(rot) * sc;
        ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, this.x[i] * dpr, this.y[i] * dpr);
        ctx.drawImage(gl, -half, -half, S, S);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    ctx.restore();
  };

  /* bake the finished portrait - used both for the cached still frame
     and for the download button (which wants an opaque backdrop) */
  System.prototype.bake = function (scale, transparent) {
    scale = scale || 2;
    const w = Math.round(this.mm.width * scale), h = Math.round(this.mm.height * scale);

    // letters go onto their own transparent sheet first, so the
    // anti-aliased fringe can be cut away before anything is composited
    const text = U.makeCanvas(w, h);
    const g = U.ctxOf(text, true);
    g.font = 'bold ' + (this.mm.fontPx * scale) + 'px ' + MK.Mosaic.FONT_STACK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < this.n; i++) {
      const k = this.map[i];
      if (k < 0) continue;
      g.fillStyle = 'rgb(' + this.cR[i] + ',' + this.cG[i] + ',' + this.cB[i] + ')';
      g.fillText(this.mm.chars[this.cC[i]], this.mm.tx[k] * scale, this.mm.ty[k] * scale);
    }
    MK.Mosaic.hardenAlpha(text.getContext('2d', { willReadFrequently: true }), w, h);
    if (transparent) return text;

    const out = U.makeCanvas(w, h);
    const og = U.ctxOf(out, true);
    og.fillStyle = '#0b0614';
    og.fillRect(0, 0, w, h);
    og.drawImage(text, 0, 0);
    return out;
  };

  /** Render any mosaic straight to a canvas, independent of a live
      swarm - the download button needs the portrait even after the
      letters have gone off to be someone else. */
  function bakeMosaic(m, scale, transparent) {
    scale = scale || 2;
    const w = Math.round(m.width * scale), h = Math.round(m.height * scale);
    const text = U.makeCanvas(w, h);
    const g = U.ctxOf(text, true);
    g.font = 'bold ' + (m.fontPx * scale) + 'px ' + MK.Mosaic.FONT_STACK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < m.count; i++) {
      g.fillStyle = 'rgb(' + m.r[i] + ',' + m.g[i] + ',' + m.b[i] + ')';
      g.fillText(m.chars[m.ci[i]], m.tx[i] * scale, m.ty[i] * scale);
    }
    MK.Mosaic.hardenAlpha(text.getContext('2d', { willReadFrequently: true }), w, h);
    if (transparent) return text;
    const out = U.makeCanvas(w, h);
    const og = U.ctxOf(out, true);
    og.fillStyle = '#0b0614';
    og.fillRect(0, 0, w, h);
    og.drawImage(text, 0, 0);
    return out;
  }

  return {
    create(mosaic, origin) { return new System(mosaic, origin); },
    bakeMosaic,
  };
})();
