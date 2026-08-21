/* ============================================================
   kitty.js - FrameForge
   Takes the single source sprite and bakes ~100 animation frames
   out of it (idle / float / walk / talk / raise / cast / oops /
   bow / cheer).  Every frame is rendered at the sprite's native
   128px grid with smoothing OFF, then blitted at an integer
   scale, so rotations and squashes stay chunky pixel art instead
   of turning into soap.
   ============================================================ */
window.MK = window.MK || {};

MK.Kitty = (function () {
  'use strict';
  const U = MK.U;

  const SS = 128;               // source sprite size
  const FS = 192;               // frame canvas size (room for rotation + fx)
  const PIVOT_X = 96;           // pivot inside the frame canvas
  const PIVOT_Y = 164;          // ~ the kitty's feet
  const SPR_PX = 32;            // sprite left edge inside frame  (96 - 64)
  const SPR_PY = 36;            // sprite top edge inside frame   (164 - 128)
  const WAND_U = MK.KITTY_WAND.x * SS;
  const WAND_V = MK.KITTY_WAND.y * SS;

  let srcImg = null;
  const clips = {};

  /* ---------- helpers ---------- */
  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, w), Math.max(1, h)); }

  function mapPoint(tr, u, v) {
    const c = Math.cos(tr.rot), s = Math.sin(tr.rot);
    const dx = (u - (SS / 2)) * tr.sx;
    const dy = (v - SS) * tr.sy;            // sprite-space pivot = bottom centre
    return {
      x: PIVOT_X + tr.dx + c * dx - s * dy,
      y: PIVOT_Y + tr.dy + s * dx + c * dy,
    };
  }

  function drawBody(g, tr) {
    g.save();
    g.translate(PIVOT_X + tr.dx, PIVOT_Y + tr.dy);
    g.rotate(tr.rot);
    g.scale(tr.sx, tr.sy);
    g.translate(-SS / 2, -SS);
    if (tr.alpha !== undefined) g.globalAlpha = tr.alpha;
    g.drawImage(srcImg, 0, 0, SS, SS);
    g.globalAlpha = 1;
    g.restore();
  }

  // chunky pixel sparkle: a plus-shaped twinkle
  function twinkle(g, x, y, size, color) {
    const s = Math.max(1, Math.round(size));
    px(g, x - s * 1.5, y - s * 0.5, s * 3, s, color);
    px(g, x - s * 0.5, y - s * 1.5, s, s * 3, color);
    px(g, x - s * 0.5, y - s * 0.5, s, s, '#ffffff');
  }

  function glow(g, x, y, r, rgba0, rgba1) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba0);
    gr.addColorStop(1, rgba1);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function sparkleRing(g, x, y, t, seed, count, radius, intensity) {
    const rnd = U.mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const a = rnd() * U.TAU + t * (0.6 + rnd() * 1.4);
      const rr = radius * (0.35 + rnd() * 0.85);
      const px_ = x + Math.cos(a) * rr;
      const py_ = y + Math.sin(a) * rr * 0.85;
      const s = (1 + rnd() * 1.6) * intensity;
      const hue = 285 + rnd() * 70;
      if (s < 0.4) continue;
      twinkle(g, px_, py_, s, 'hsl(' + hue + ',100%,' + (72 + rnd() * 20).toFixed(0) + '%)');
    }
  }

  /* ---------- frame factory ---------- */
  function makeFrame(tr, decorate) {
    const c = U.makeCanvas(FS, FS);
    const g = U.ctxOf(c, false);
    const wand = mapPoint(tr, WAND_U, WAND_V);
    if (decorate && decorate.under) decorate.under(g, wand, tr);
    drawBody(g, tr);
    if (decorate && decorate.over) decorate.over(g, wand, tr);
    return { canvas: c, wand: wand };
  }

  const T = (o) => Object.assign({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 }, o);

  /* ---------- clip builders ---------- */
  function buildIdle() {
    const N = 12, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const bob = Math.sin(a) * 2.0;
      const breathe = 1 + Math.sin(a) * 0.014;
      const tr = T({ dy: -bob, sx: 1 / breathe, sy: breathe, rot: Math.sin(a * 0.5) * 0.012 });
      frames.push(makeFrame(tr, {
        over(g, w) {
          const pulse = 0.55 + 0.45 * Math.sin(a * 2);
          glow(g, w.x, w.y, 16 + pulse * 5, 'rgba(255,225,140,' + (0.30 * pulse).toFixed(3) + ')', 'rgba(255,180,80,0)');
          if (i % 3 === 0) twinkle(g, w.x + Math.cos(a * 3) * 8, w.y + Math.sin(a * 3) * 6, 1.4, '#fff2b0');
        },
      }));
    }
    return { frames, fps: 10, loop: true };
  }

  function buildFloat() {
    const N = 12, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const tr = T({ dy: -6 - Math.sin(a) * 5, rot: Math.sin(a) * 0.055, sx: 1 + Math.sin(a) * 0.01, sy: 1 - Math.sin(a) * 0.01 });
      frames.push(makeFrame(tr, {
        under(g, w, tt) {
          glow(g, PIVOT_X + tt.dx, PIVOT_Y - 30, 46, 'rgba(185,103,255,0.20)', 'rgba(185,103,255,0)');
        },
        over(g, w) {
          glow(g, w.x, w.y, 20, 'rgba(255,225,140,0.34)', 'rgba(255,180,80,0)');
          sparkleRing(g, PIVOT_X, PIVOT_Y - 60, p * 3, 0x1234 + i, 7, 62, 0.9);
        },
      }));
    }
    return { frames, fps: 12, loop: true };
  }

  function buildWalk() {
    const N = 10, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const step = Math.abs(Math.sin(a));
      const bob = -step * 3.2;
      const lean = Math.sin(a) * 0.045;
      const sq = 1 + (1 - step) * 0.035;
      const tr = T({ dy: bob, rot: lean, sx: sq, sy: 2 - sq });
      frames.push(makeFrame(tr, {
        over(g, w) { glow(g, w.x, w.y, 15, 'rgba(255,225,140,0.24)', 'rgba(255,180,80,0)'); },
        under(g, w, tt) {
          const sh = 22 - step * 5;
          g.globalAlpha = 0.28;
          px(g, PIVOT_X - sh / 2, PIVOT_Y - 2, sh, 3, '#150a24');
          g.globalAlpha = 1;
        },
      }));
    }
    return { frames, fps: 12, loop: true };
  }

  function buildTalk() {
    const N = 8, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const bob = Math.sin(a * 2) * 1.5 + Math.sin(a) * 1.2;
      const tr = T({ dy: -bob, rot: Math.sin(a) * 0.02, sy: 1 + Math.sin(a * 2) * 0.012 });
      frames.push(makeFrame(tr, {
        over(g, w) {
          glow(g, w.x, w.y, 15, 'rgba(255,225,140,0.24)', 'rgba(255,180,80,0)');
          if (i % 2 === 0) twinkle(g, PIVOT_X + 34, PIVOT_Y - 96 + Math.sin(a) * 3, 1.2, '#ffd6f2');
        },
      }));
    }
    return { frames, fps: 10, loop: true };
  }

  function buildRaise() {
    const N = 12, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / (N - 1);
      const e = U.ease.outCubic(p);
      const tr = T({
        dy: -e * 9,
        rot: -e * 0.10,
        sx: 1 - e * 0.03,
        sy: 1 + e * 0.05,
      });
      frames.push(makeFrame(tr, {
        under(g, w, tt) {
          glow(g, PIVOT_X + tt.dx, PIVOT_Y - 34, 40 + e * 26, 'rgba(185,103,255,' + (0.10 + e * 0.26).toFixed(3) + ')', 'rgba(185,103,255,0)');
        },
        over(g, w) {
          glow(g, w.x, w.y, 14 + e * 26, 'rgba(255,240,190,' + (0.30 + e * 0.55).toFixed(3) + ')', 'rgba(255,170,90,0)');
          sparkleRing(g, w.x, w.y, p * 2.4, 0x9a1 + i, Math.round(4 + e * 12), 10 + e * 26, 0.6 + e);
          if (e > 0.5) {
            const rr = (e - 0.5) * 2 * 22;
            g.strokeStyle = 'rgba(255,225,255,' + (0.55 * (1 - (e - 0.5) * 2)).toFixed(3) + ')';
            g.lineWidth = 2;
            g.beginPath(); g.arc(w.x, w.y, rr, 0, U.TAU); g.stroke();
          }
        },
      }));
    }
    return { frames, fps: 16, loop: false };
  }

  function buildCast() {
    const N = 14, frames = [];
    // 0..4 wind-up (back), 5 snap, 6..13 follow-through
    for (let i = 0; i < N; i++) {
      const p = i / (N - 1);
      let rot, dy, sx, sy, flash = 0;
      if (i <= 4) {
        const q = i / 4;
        rot = -0.10 - q * 0.09;
        dy = -9 - q * 4;
        sx = 0.97 - q * 0.02; sy = 1.05 + q * 0.03;
      } else if (i === 5) {
        rot = 0.02; dy = -4; sx = 1.06; sy = 0.94; flash = 1;
      } else {
        const q = (i - 5) / (N - 6);
        const e = U.ease.outElastic(q);
        rot = U.lerp(0.11, 0.0, e);
        dy = U.lerp(-1, 0, e);
        sx = U.lerp(1.05, 1, e); sy = U.lerp(0.95, 1, e);
        flash = Math.max(0, 1 - q * 2.6);
      }
      const tr = T({ rot, dy, sx, sy });
      frames.push(makeFrame(tr, {
        under(g, w, tt) {
          glow(g, PIVOT_X + tt.dx, PIVOT_Y - 34, 52, 'rgba(185,103,255,0.24)', 'rgba(185,103,255,0)');
        },
        over(g, w) {
          if (i <= 4) {
            const q = i / 4;
            glow(g, w.x, w.y, 24 + q * 18, 'rgba(255,240,190,' + (0.55 + q * 0.4).toFixed(3) + ')', 'rgba(255,170,90,0)');
            sparkleRing(g, w.x, w.y, q * 3, 0xbb0 + i, 14, 26, 1.3);
          } else {
            const q = (i - 5) / (N - 6);
            // trailing arc left by the wand
            g.strokeStyle = 'rgba(255,214,255,' + (0.72 * (1 - q)).toFixed(3) + ')';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(PIVOT_X - 6, PIVOT_Y - 74, 54, -2.5 + q * 0.6, -0.7 + q * 0.6);
            g.stroke();
            glow(g, w.x, w.y, 34 * (1 - q * 0.6), 'rgba(255,255,235,' + (0.9 * (1 - q)).toFixed(3) + ')', 'rgba(255,160,240,0)');
            sparkleRing(g, w.x, w.y, q * 4, 0xcc0 + i, Math.round(18 * (1 - q * 0.5)), 20 + q * 40, 1.5 - q);
          }
          if (flash > 0.02) {
            g.globalAlpha = flash * 0.55;
            g.fillStyle = '#fff4ff';
            g.fillRect(0, 0, FS, FS);
            g.globalAlpha = 1;
          }
        },
      }));
    }
    return { frames, fps: 20, loop: false };
  }

  function buildOops() {
    const N = 10, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const shake = Math.sin(a * 3) * 3.4 * (1 - p * 0.35);
      const tr = T({ dx: shake, rot: shake * 0.012, dy: -Math.abs(Math.sin(a * 2)) * 2, sy: 1 - Math.abs(Math.sin(a * 2)) * 0.02 });
      frames.push(makeFrame(tr, {
        over(g, w, tt) {
          // sweat drop bouncing beside the hat
          const dxp = PIVOT_X + 40 + tt.dx, dyp = PIVOT_Y - 104 + Math.sin(a * 2) * 4;
          px(g, dxp, dyp, 3, 5, '#8fd8ff');
          px(g, dxp + 1, dyp - 2, 1, 2, '#8fd8ff');
          px(g, dxp, dyp + 1, 1, 2, '#e8f8ff');
          // fizzling wand
          if (i % 2 === 0) {
            px(g, w.x - 1, w.y - 1, 2, 2, '#8a7f9a');
            twinkle(g, w.x + 4, w.y - 5, 1, '#c8bcd8');
          }
          // confusion marks
          g.fillStyle = '#ffd76e';
          g.font = 'bold 13px monospace';
          g.fillText('?', PIVOT_X - 46 + tt.dx, PIVOT_Y - 108 - Math.sin(a) * 3);
          g.font = 'bold 9px monospace';
          g.fillText('?', PIVOT_X - 56 + tt.dx, PIVOT_Y - 96 + Math.cos(a) * 3);
        },
      }));
    }
    return { frames, fps: 12, loop: true };
  }

  function buildBow() {
    const N = 10, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / (N - 1);
      const e = p < 0.55 ? U.ease.outCubic(p / 0.55) : 1 - U.ease.inOutCubic((p - 0.55) / 0.45);
      const tr = T({ rot: e * 0.20, dy: e * 5, sy: 1 - e * 0.08, sx: 1 + e * 0.05 });
      frames.push(makeFrame(tr, {
        over(g, w) { glow(g, w.x, w.y, 16, 'rgba(255,225,140,0.28)', 'rgba(255,180,80,0)'); },
      }));
    }
    return { frames, fps: 14, loop: false };
  }

  function buildCheer() {
    const N = 12, frames = [];
    for (let i = 0; i < N; i++) {
      const p = i / N, a = p * U.TAU;
      const hop = Math.max(0, Math.sin(a)) * 12;
      const tr = T({ dy: -hop, rot: Math.sin(a * 2) * 0.07, sx: 1 + (hop / 12) * 0.03, sy: 1 - (hop / 12) * 0.02 });
      frames.push(makeFrame(tr, {
        under(g, w, tt) {
          glow(g, PIVOT_X + tt.dx, PIVOT_Y - 30, 46, 'rgba(255,143,216,0.22)', 'rgba(255,143,216,0)');
        },
        over(g, w) {
          glow(g, w.x, w.y, 22, 'rgba(255,240,190,0.55)', 'rgba(255,170,90,0)');
          sparkleRing(g, PIVOT_X, PIVOT_Y - 70, p * 2, 0xfee + i, 12, 70, 1.1);
          for (let k = 0; k < 3; k++) {
            const ang = a + k * 2.09;
            twinkle(g, PIVOT_X + Math.cos(ang) * 52, PIVOT_Y - 78 + Math.sin(ang) * 34, 1.8, k === 0 ? '#ffd76e' : k === 1 ? '#ff8fd8' : '#8fe6ff');
          }
        },
      }));
    }
    return { frames, fps: 14, loop: true };
  }

  /* ---------- actor ---------- */
  function Actor() {
    this.x = 0; this.y = 0; this.scale = 3;
    this.clipName = 'idle';
    this.frame = 0; this.time = 0;
    this.onEnd = null;
    this.alpha = 1;
    this.auraPulse = 0;
  }
  Actor.prototype.setClip = function (name, onEnd) {
    if (!clips[name]) name = 'idle';
    if (this.clipName === name && clips[name].loop) return;
    this.clipName = name; this.frame = 0; this.time = 0;
    this.onEnd = onEnd || null;
  };
  Actor.prototype.update = function (dt) {
    const c = clips[this.clipName];
    if (!c) return;
    this.time += dt;
    const step = 1 / c.fps;
    while (this.time >= step) {
      this.time -= step;
      this.frame++;
      if (this.frame >= c.frames.length) {
        if (c.loop) this.frame = 0;
        else {
          this.frame = c.frames.length - 1;
          if (this.onEnd) { const cb = this.onEnd; this.onEnd = null; cb(); }
        }
      }
    }
  };
  Actor.prototype.current = function () {
    const c = clips[this.clipName];
    return c.frames[Math.min(this.frame, c.frames.length - 1)];
  };
  Actor.prototype.wandWorld = function () {
    const f = this.current();
    return {
      x: this.x + (f.wand.x - PIVOT_X) * this.scale,
      y: this.y + (f.wand.y - PIVOT_Y) * this.scale,
    };
  };
  Actor.prototype.headWorld = function () {
    return { x: this.x, y: this.y - 118 * this.scale };
  };
  Actor.prototype.draw = function (ctx) {
    const f = this.current();
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.imageSmoothingEnabled = false;
    if (this.auraPulse > 0.01) {
      const r = 90 * this.scale * (0.6 + this.auraPulse * 0.5);
      const gr = ctx.createRadialGradient(this.x, this.y - 70 * this.scale, 0, this.x, this.y - 70 * this.scale, r);
      gr.addColorStop(0, 'rgba(185,103,255,' + (0.22 * this.auraPulse).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(185,103,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(this.x - r, this.y - 70 * this.scale - r, r * 2, r * 2);
    }
    ctx.drawImage(
      f.canvas,
      Math.round(this.x - PIVOT_X * this.scale),
      Math.round(this.y - PIVOT_Y * this.scale),
      FS * this.scale, FS * this.scale
    );
    ctx.restore();
  };

  /* ---------- public ---------- */
  return {
    FS, PIVOT_X, PIVOT_Y,
    async build(src) {
      srcImg = await U.loadImage(src);
      clips.idle = buildIdle();
      clips.float = buildFloat();
      clips.walk = buildWalk();
      clips.talk = buildTalk();
      clips.raise = buildRaise();
      clips.cast = buildCast();
      clips.oops = buildOops();
      clips.bow = buildBow();
      clips.cheer = buildCheer();
      let n = 0;
      for (const k in clips) n += clips[k].frames.length;
      return { clips: Object.keys(clips).length, frames: n };
    },
    clipNames() { return Object.keys(clips); },
    frameCount() { let n = 0; for (const k in clips) n += clips[k].frames.length; return n; },
    Actor,
  };
})();
