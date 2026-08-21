/* ============================================================
   chibi.js
   The girl from the painting, animated from the character sheet
   that was supplied for her: five idle frames and the pose where
   she holds the bouquet.

   The sheet's WALK and RUN rows are drawn to noticeably different
   chibi proportions (bigger head, shorter body), so mixing them in
   would make her change shape mid-step.  She keeps the idle cycle
   throughout and simply glides when she has to cross the room.

   Everything is blitted at an integer scale with smoothing off, so
   she stays as crisp as the rest of the scene.
   ============================================================ */
window.MK = window.MK || {};

MK.Chibi = (function () {
  'use strict';
  const U = MK.U;

  let sheet = null;               // the packed frame strip
  let map = null;                 // name -> {x,y,w,h}
  let flat = null;                // idle0 on its own canvas, for the letter mosaic
  const clips = {};

  /* the pose sizes, resolved once the sheet is in */
  let BODY_W = 95, BODY_H = 210;

  /* ---------- little pixel helpers for the magic on top ---------- */
  function px(g, x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  function twinkle(g, x, y, s, color) {
    s = Math.max(1, s);
    px(g, x - s * 1.5, y - s * 0.5, s * 3, s, color);
    px(g, x - s * 0.5, y - s * 1.5, s, s * 3, color);
    px(g, x - s * 0.5, y - s * 0.5, s, s, '#ffffff');
  }
  function glow(g, x, y, r, a0, a1) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, a0); gr.addColorStop(1, a1);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ---------- the two flowers the sheet does not have ----------
     The supplied bouquet pose is all pink roses.  A tulip and a lily get
     tucked into the top of the cluster so the bunch matches what she says
     she is giving.  Drawn soft-edged at the sheet's own resolution, then
     upscaled with everything else, so they sit in the same world. */
  function petal(g, cx, cy, ang, len, wid, fill, stroke) {
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    g.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 0.7; g.stroke(); }
    g.restore();
  }

  function drawLily(g, cx, cy, r) {
    const shade = 'rgba(150,120,110,0.55)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * U.TAU + 0.26;
      const low = Math.sin(a) > 0.2;                 // petals pointing down sit in shadow
      const grad = g.createLinearGradient(cx, cy - r, cx, cy + r);
      grad.addColorStop(0, low ? '#efe4d8' : '#fffdf8');
      grad.addColorStop(1, low ? '#d8c8bb' : '#f2e9df');
      petal(g, cx, cy, a, r, r * 0.36, grad, shade);
    }
    g.beginPath();
    g.arc(cx, cy, r * 0.24, 0, U.TAU);
    g.fillStyle = '#ffd76e'; g.fill();
    g.strokeStyle = 'rgba(150,110,60,0.6)'; g.lineWidth = 0.6; g.stroke();
    g.strokeStyle = '#c98b1f'; g.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      const a = -1.9 + i * 0.55;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5);
      g.stroke();
    }
  }

  function drawTulip(g, cx, cy, w, h) {
    const shade = 'rgba(150,70,105,0.6)';
    // the two outer petals, then the front one over the seam
    const side = (dx, fill) => {
      g.beginPath();
      g.moveTo(cx + dx * w * 0.5, cy + h * 0.5);
      g.quadraticCurveTo(cx + dx * w * 0.72, cy - h * 0.28, cx + dx * w * 0.16, cy - h * 0.5);
      g.quadraticCurveTo(cx + dx * w * 0.02, cy - h * 0.05, cx + dx * w * 0.5, cy + h * 0.5);
      g.closePath();
      g.fillStyle = fill; g.fill();
      g.strokeStyle = shade; g.lineWidth = 0.7; g.stroke();
    };
    side(-1, '#e8558f');
    side(1, '#e35a90');
    const grad = g.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.5);
    grad.addColorStop(0, '#ff9ec4');
    grad.addColorStop(1, '#e8558f');
    g.beginPath();
    g.moveTo(cx, cy + h * 0.52);
    g.quadraticCurveTo(cx + w * 0.42, cy - h * 0.1, cx, cy - h * 0.52);
    g.quadraticCurveTo(cx - w * 0.42, cy - h * 0.1, cx, cy + h * 0.52);
    g.closePath();
    g.fillStyle = grad; g.fill();
    g.strokeStyle = shade; g.lineWidth = 0.7; g.stroke();
    // a leaf, so it reads as cut with the rest
    g.beginPath();
    g.moveTo(cx - w * 0.1, cy + h * 0.5);
    g.quadraticCurveTo(cx - w * 0.9, cy + h * 0.62, cx - w * 0.5, cy + h * 0.95);
    g.quadraticCurveTo(cx - w * 0.2, cy + h * 0.72, cx - w * 0.1, cy + h * 0.5);
    g.closePath();
    g.fillStyle = '#54a04a'; g.fill();
    g.strokeStyle = 'rgba(40,90,40,0.6)'; g.lineWidth = 0.6; g.stroke();
  }

  /** Copy the strip and plant the extra flowers in the rose cluster. */
  function patchBouquet(img, frames) {
    const c = U.makeCanvas(img.width, img.height);
    const g = U.ctxOf(c, true);
    g.drawImage(img, 0, 0);
    const f = frames.bouquet;
    if (!f) return c;
    g.save();
    g.translate(f.x, f.y);
    g.beginPath(); g.rect(0, 0, f.w, f.h); g.clip();
    // rose mass measured at x 33..107, y 95..133 of this frame
    drawLily(g, 46, 101, 11);
    drawTulip(g, 95, 103, 17, 20);
    g.restore();
    return c;
  }

  /* ---------- clips ----------
     Each entry lists frame names plus a per-frame vertical offset in
     native pixels; the art already carries the pose, the offset just
     gives her a little breath. */
  function defineClips() {
    clips.idle = { frames: ['idle0', 'idle1', 'idle2', 'idle3', 'idle4'], fps: 6, loop: true, bob: [0, -1, -1, 0, -1] };
    clips.walk = { frames: ['idle0', 'idle1', 'idle2', 'idle3', 'idle4'], fps: 9, loop: true, bob: [0, -2, -3, -2, -1] };
    clips.arrive = { frames: ['idle0'], fps: 12, loop: false, bob: [0], grow: true };
    clips.conjure = { frames: ['idle0', 'idle0', 'bouquet', 'bouquet'], fps: 5, loop: false, bob: [0, -2, -2, 0], spark: true };
    clips.hold = { frames: ['bouquet'], fps: 4, loop: true, bob: [0], breathe: true };
  }

  /* ---------- actor ---------- */
  function Actor() {
    this.x = 0; this.y = 0; this.scale = 2;
    this.clipName = 'idle'; this.frame = 0; this.time = 0; this.clock = 0;
    this.alpha = 0; this.onEnd = null;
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
    this.clock += dt;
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
  Actor.prototype.draw = function (ctx) {
    if (this.alpha <= 0.01 || !sheet) return;
    const c = clips[this.clipName];
    const i = Math.min(this.frame, c.frames.length - 1);
    const f = map[c.frames[i]];
    const s = this.scale;
    const bob = (c.bob ? c.bob[i] || 0 : 0)
      + (c.breathe ? Math.sin(this.clock * 2.1) * 1.4 : 0);

    // she pops into being at the end of the letter storm
    let gs = 1;
    if (c.grow) {
      const p = U.clamp((this.clock % 999) / 0.55, 0, 1);
      gs = U.lerp(0.86, 1, U.ease.outBack(p, 1.6));
    }

    const w = f.w * s * gs, h = f.h * s * gs;
    const dx = Math.round(this.x - w / 2);
    const dy = Math.round(this.y - h + bob * s);

    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.imageSmoothingEnabled = false;

    if (c.spark || c.grow) {
      glow(ctx, this.x, this.y - h * 0.55, h * 0.5,
        'rgba(255,190,240,0.22)', 'rgba(255,190,240,0)');
    }

    ctx.drawImage(sheet, f.x, f.y, f.w, f.h, dx, dy, w, h);

    if (c.spark) {
      const rnd = U.mulberry32(0x9a1 + i);
      const hand = this.handWorld();
      for (let k = 0; k < 14; k++) {
        const a = rnd() * U.TAU, rr = (10 + rnd() * 46) * this.scale * 0.5;
        twinkle(ctx, hand.x + Math.cos(a) * rr, hand.y + Math.sin(a) * rr * 0.8,
          1 + rnd() * 2, 'hsl(' + (320 + rnd() * 50) + ',100%,84%)');
      }
    }
    ctx.restore();
  };
  /** roughly where the bouquet sits, for spawning sparks */
  Actor.prototype.handWorld = function () {
    return { x: this.x, y: this.y - BODY_H * this.scale * 0.42 };
  };
  Actor.prototype.headWorld = function () {
    return { x: this.x, y: this.y - BODY_H * this.scale * 0.86 };
  };

  return {
    get W() { return BODY_W; },
    get H() { return BODY_H; },

    async build() {
      const raw = await U.loadImage(MK.ASSETS.chibi);
      map = MK.CHIBI_FRAMES.frames;
      sheet = patchBouquet(raw, map);
      BODY_W = map.idle0.w;
      BODY_H = map.idle0.h;
      defineClips();

      // a standalone copy of the resting pose: this is the shape the
      // letters have to add up to before she solidifies
      flat = U.makeCanvas(BODY_W, BODY_H);
      U.ctxOf(flat, false).drawImage(sheet, map.idle0.x, map.idle0.y, BODY_W, BODY_H, 0, 0, BODY_W, BODY_H);

      let n = 0;
      for (const k in clips) n += clips[k].frames.length;
      return { clips: Object.keys(clips).length, frames: n, poses: Object.keys(map).length };
    },

    frameCount() { let n = 0; for (const k in clips) n += clips[k].frames.length; return n; },
    get sprite() { return flat; },
    Actor,
  };
})();
