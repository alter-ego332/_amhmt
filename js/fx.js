/* ============================================================
   fx.js - sparks, shockwave rings, wand trail, runic circles,
   beams and screen shake.  All pooled, all pure canvas.
   ============================================================ */
window.MK = window.MK || {};

MK.FX = (function () {
  'use strict';
  const U = MK.U;

  const sparks = [];
  const rings = [];
  const beams = [];
  const circles = [];
  let trail = [];
  let shake = 0, shakeDecay = 6;

  const HUES = [300, 315, 330, 275, 260, 45, 190];

  function spark(x, y, o) {
    o = o || {};
    sparks.push({
      x, y,
      vx: o.vx || 0, vy: o.vy || 0,
      life: o.life || 0.8, max: o.life || 0.8,
      size: o.size || 3,
      hue: o.hue === undefined ? HUES[(Math.random() * HUES.length) | 0] : o.hue,
      light: o.light || 78,
      grav: o.grav === undefined ? 90 : o.grav,
      drag: o.drag === undefined ? 1.4 : o.drag,
      shape: o.shape || 'star',
      spin: (Math.random() - 0.5) * 8,
      rot: Math.random() * U.TAU,
    });
  }

  function drawStar(g, x, y, s, color) {
    g.fillStyle = color;
    g.fillRect(x - s * 1.6, y - s * 0.5, s * 3.2, s);
    g.fillRect(x - s * 0.5, y - s * 1.6, s, s * 3.2);
    g.fillStyle = '#ffffff';
    g.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
  }

  function drawHeart(g, x, y, s, color) {
    g.fillStyle = color;
    g.fillRect(x - s, y - s, s, s);
    g.fillRect(x, y - s, s, s);
    g.fillRect(x - s * 1.5, y - s * 0.5, s * 3, s);
    g.fillRect(x - s, y + s * 0.5, s * 2, s);
    g.fillRect(x - s * 0.5, y + s * 1.5, s, s);
  }

  const api = {
    reset() { sparks.length = 0; rings.length = 0; beams.length = 0; circles.length = 0; trail = []; shake = 0; },

    burst(x, y, opts) {
      opts = opts || {};
      const n = opts.count || 24;
      const speed = opts.speed || 240;
      const spread = opts.spread === undefined ? U.TAU : opts.spread;
      const dir = opts.dir || 0;
      for (let i = 0; i < n; i++) {
        const a = dir + (Math.random() - 0.5) * spread;
        const v = speed * (0.35 + Math.random() * 0.9);
        spark(x, y, {
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: (opts.life || 0.9) * (0.6 + Math.random() * 0.8),
          size: (opts.size || 3) * (0.6 + Math.random() * 0.9),
          hue: opts.hue,
          grav: opts.grav,
          shape: opts.shape || (Math.random() < 0.18 ? 'heart' : Math.random() < 0.5 ? 'star' : 'dot'),
        });
      }
    },

    ring(x, y, opts) {
      opts = opts || {};
      rings.push({
        x, y, r: opts.r0 || 4, r1: opts.r1 || 260,
        life: opts.life || 0.7, max: opts.life || 0.7,
        w: opts.w || 6, hue: opts.hue === undefined ? 300 : opts.hue,
        squash: opts.squash === undefined ? 1 : opts.squash,
      });
    },

    beam(x0, y0, x1, y1, opts) {
      opts = opts || {};
      beams.push({
        x0, y0, x1, y1,
        life: opts.life || 0.45, max: opts.life || 0.45,
        hue: opts.hue === undefined ? 290 : opts.hue,
        w: opts.w || 5,
      });
    },

    circle(x, y, opts) {
      opts = opts || {};
      circles.push({
        x, y, r: opts.r || 120, rot: 0, spin: opts.spin || 0.6,
        life: opts.life || 2.5, max: opts.life || 2.5,
        hue: opts.hue === undefined ? 285 : opts.hue,
        fadeIn: opts.fadeIn || 0.35,
        hold: !!opts.hold,
      });
      return circles[circles.length - 1];
    },

    trailPush(x, y) {
      trail.push({ x, y, life: 0.42 });
      if (trail.length > 40) trail.shift();
    },
    trailClear() { trail = []; },

    shake(amount) { shake = Math.max(shake, amount); },
    get shakeAmount() { return shake; },

    update(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.vy += s.grav * dt;
        s.vx -= s.vx * s.drag * dt;
        s.vy -= s.vy * s.drag * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.rot += s.spin * dt;
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        if (r.life <= 0) { rings.splice(i, 1); continue; }
        const p = 1 - r.life / r.max;
        r.r = U.lerp(4, r.r1, U.ease.outQuart(p));
      }
      for (let i = beams.length - 1; i >= 0; i--) {
        beams[i].life -= dt;
        if (beams[i].life <= 0) beams.splice(i, 1);
      }
      for (let i = circles.length - 1; i >= 0; i--) {
        const c = circles[i];
        c.rot += c.spin * dt;
        if (!c.hold) {
          c.life -= dt;
          if (c.life <= 0) circles.splice(i, 1);
        }
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }
      shake -= shake * shakeDecay * dt;
      if (shake < 0.05) shake = 0;
    },

    drawUnder(g) {
      // runic circles sit behind everything else
      for (const c of circles) {
        const inA = U.clamp((c.max - c.life) / c.fadeIn, 0, 1);
        const outA = c.hold ? 1 : U.clamp(c.life / 0.5, 0, 1);
        const a = inA * outA;
        if (a <= 0.01) continue;
        g.save();
        g.translate(c.x, c.y);
        g.rotate(c.rot);
        g.scale(1, 0.42);
        g.globalAlpha = a * 0.9;
        g.strokeStyle = 'hsla(' + c.hue + ',100%,78%,0.9)';
        g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, c.r, 0, U.TAU); g.stroke();
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, c.r * 0.78, 0, U.TAU); g.stroke();
        g.beginPath(); g.arc(0, 0, c.r * 0.44, 0, U.TAU); g.stroke();
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * U.TAU;
          const x0 = Math.cos(ang) * c.r * 0.78, y0 = Math.sin(ang) * c.r * 0.78;
          const x1 = Math.cos(ang) * c.r, y1 = Math.sin(ang) * c.r;
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        }
        for (let i = 0; i < 6; i++) {
          const a1 = (i / 6) * U.TAU + c.rot * 0.3;
          const a2 = ((i + 2) / 6) * U.TAU + c.rot * 0.3;
          g.beginPath();
          g.moveTo(Math.cos(a1) * c.r * 0.78, Math.sin(a1) * c.r * 0.78);
          g.lineTo(Math.cos(a2) * c.r * 0.78, Math.sin(a2) * c.r * 0.78);
          g.stroke();
        }
        g.restore();
        // soft floor glow
        g.save();
        g.globalAlpha = a * 0.5;
        const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 1.3);
        gr.addColorStop(0, 'hsla(' + c.hue + ',100%,70%,0.35)');
        gr.addColorStop(1, 'hsla(' + c.hue + ',100%,70%,0)');
        g.fillStyle = gr;
        g.save(); g.translate(c.x, c.y); g.scale(1, 0.42);
        g.fillRect(-c.r * 1.3, -c.r * 1.3, c.r * 2.6, c.r * 2.6);
        g.restore();
        g.restore();
      }
    },

    drawOver(g) {
      // wand trail
      if (trail.length > 1) {
        g.save();
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let pass = 0; pass < 2; pass++) {
          g.beginPath();
          g.moveTo(trail[0].x, trail[0].y);
          for (let i = 1; i < trail.length; i++) g.lineTo(trail[i].x, trail[i].y);
          g.strokeStyle = pass === 0 ? 'rgba(255,190,255,0.35)' : 'rgba(255,255,255,0.85)';
          g.lineWidth = pass === 0 ? 14 : 4;
          g.globalAlpha = pass === 0 ? 0.5 : 0.85;
          g.stroke();
        }
        g.restore();
      }

      for (const b of beams) {
        const p = b.life / b.max;
        g.save();
        g.globalAlpha = p;
        g.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
          g.beginPath();
          g.moveTo(b.x0, b.y0);
          const segs = 7;
          for (let i = 1; i <= segs; i++) {
            const t = i / segs;
            const jitter = (1 - Math.abs(t - 0.5) * 2) * 26 * (1 - p);
            g.lineTo(
              U.lerp(b.x0, b.x1, t) + (Math.random() - 0.5) * jitter,
              U.lerp(b.y0, b.y1, t) + (Math.random() - 0.5) * jitter
            );
          }
          g.strokeStyle = pass === 0 ? 'hsla(' + b.hue + ',100%,72%,0.55)' : '#ffffff';
          g.lineWidth = pass === 0 ? b.w * 3 : b.w;
          g.stroke();
        }
        g.restore();
      }

      for (const r of rings) {
        const p = 1 - r.life / r.max;
        g.save();
        g.globalAlpha = (1 - p) * 0.9;
        g.translate(r.x, r.y);
        g.scale(1, r.squash);
        g.strokeStyle = 'hsla(' + r.hue + ',100%,80%,1)';
        g.lineWidth = r.w * (1 - p) + 1;
        g.beginPath(); g.arc(0, 0, r.r, 0, U.TAU); g.stroke();
        g.globalAlpha = (1 - p) * 0.35;
        g.strokeStyle = '#ffffff';
        g.lineWidth = Math.max(1, r.w * 0.4 * (1 - p));
        g.beginPath(); g.arc(0, 0, r.r * 0.92, 0, U.TAU); g.stroke();
        g.restore();
      }

      for (const s of sparks) {
        const p = s.life / s.max;
        const a = p > 0.7 ? 1 : p / 0.7;
        g.globalAlpha = a;
        const col = 'hsl(' + s.hue + ',100%,' + s.light + '%)';
        const sz = s.size * (0.4 + p * 0.8);
        if (s.shape === 'star') drawStar(g, s.x, s.y, sz, col);
        else if (s.shape === 'heart') drawHeart(g, s.x, s.y, sz * 0.7, col);
        else { g.fillStyle = col; g.fillRect(s.x - sz / 2, s.y - sz / 2, sz, sz); }
      }
      g.globalAlpha = 1;
    },
  };
  return api;
})();
