/* ============================================================
   room.js - the pixel-art magic room
   Everything here is drawn procedurally at a low internal
   resolution, then blitted up with nearest-neighbour scaling so
   the result is honest chunky pixel art (no smoothing anywhere).
   Static furniture is baked once; only flames / bubbles / stars
   / dust are redrawn per frame.
   ============================================================ */
window.MK = window.MK || {};

MK.Room = (function () {
  'use strict';
  const U = MK.U;

  const PAL = {
    mortar: '#150b26',
    brickA: '#2c1745',
    brickB: '#341c51',
    brickC: '#3d2160',
    brickHi: '#4a2a72',
    wallTop: '#1d1030',
    floorA: '#38214f',
    floorB: '#2c1940',
    floorEdge: '#20122f',
    floorHi: '#4a2c68',
    skirt: '#573183',
    wood: '#5a3520',
    woodHi: '#7b4a2c',
    woodDk: '#3a2114',
    gold: '#ffd98a',
    goldDk: '#c99a3f',
    sky0: '#0d0620',
    sky1: '#2a1352',
    moon: '#fff3cf',
    moonDk: '#e0c88f',
    wax: '#f3e3c4',
    waxDk: '#c9b48f',
    flame0: '#fff6c8',
    flame1: '#ffd76e',
    flame2: '#ff9a3c',
    potion: '#ff7ad9',
    potion2: '#b967ff',
    cauldron: '#241b2e',
    cauldronHi: '#3a2c4a',
    rug: '#b3245e',
    rugHi: '#d94f7f',
    rugDk: '#7d1741',
    banner: '#8e3fc4',
    bannerHi: '#b967ff',
  };

  const BOOK_COLORS = ['#ff8fd8', '#b967ff', '#7ae0ff', '#ffd76e', '#ff6f91', '#8affc1', '#f5f0ff', '#ff9a3c'];

  let W = 0, H = 0, S = 1;          // internal size + integer upscale
  let base = null, bctx = null;     // baked static layer
  let live = null, lctx = null;     // per-frame composite
  let rnd = null;
  let stars = [], candles = [], orbs = [], dust = [], bubbles = [];
  let floorY = 0;
  let dirty = true;

  /* ---------- tiny pixel helpers ---------- */
  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); }
  function rectOutline(g, x, y, w, h, c) {
    px(g, x, y, w, 1, c); px(g, x, y + h - 1, w, 1, c);
    px(g, x, y, 1, h, c); px(g, x + w - 1, y, 1, h, c);
  }

  /* ---------- static bake ---------- */
  function bakeWall(g) {
    px(g, 0, 0, W, H, PAL.brickA);
    const bw = 16, bh = 8;
    for (let y = 0, row = 0; y < floorY + bh; y += bh, row++) {
      const off = (row % 2) * (bw / 2);
      for (let x = -bw; x < W + bw; x += bw) {
        const r = rnd();
        const c = r < 0.16 ? PAL.brickC : r < 0.42 ? PAL.brickB : PAL.brickA;
        px(g, x + off, y, bw - 1, bh - 1, c);
        if (r > 0.955) px(g, x + off + 1, y + 1, bw - 3, 1, PAL.brickHi);
      }
    }
    // darken toward the ceiling
    const grad = g.createLinearGradient(0, 0, 0, floorY);
    grad.addColorStop(0, 'rgba(10,4,22,0.85)');
    grad.addColorStop(0.35, 'rgba(10,4,22,0.15)');
    grad.addColorStop(1, 'rgba(10,4,22,0)');
    g.fillStyle = grad; g.fillRect(0, 0, W, floorY);
  }

  function bakeFloor(g) {
    px(g, 0, floorY, W, H - floorY, PAL.floorB);
    px(g, 0, floorY, W, 2, PAL.skirt);
    px(g, 0, floorY + 2, W, 1, PAL.floorEdge);

    // perspective-ish tile rows: rows get taller toward the viewer
    let y = floorY + 3, rowH = 3, row = 0;
    while (y < H) {
      const tw = 10 + row * 5;
      const off = (row % 2) * (tw / 2) - (row * 3);
      for (let x = -tw; x < W + tw; x += tw) {
        const r = rnd();
        px(g, x + off, y, tw - 1, rowH - 1, r < 0.5 ? PAL.floorA : PAL.floorB);
        if (r > 0.9) px(g, x + off + 1, y, tw - 3, 1, PAL.floorHi);
      }
      y += rowH; rowH = Math.max(2, Math.round(rowH * 1.32)); row++;
    }
  }

  function bakeRug(g) {
    const cx = W * 0.5, top = floorY + Math.round((H - floorY) * 0.30);
    const bot = H - 2;
    for (let y = top; y < bot; y++) {
      const t = (y - top) / (bot - top);
      const hw = Math.round(U.lerp(W * 0.16, W * 0.42, t * t * 0.7 + t * 0.3));
      px(g, cx - hw, y, hw * 2, 1, PAL.rug);
      px(g, cx - hw, y, 2, 1, PAL.rugDk);
      px(g, cx + hw - 2, y, 2, 1, PAL.rugDk);
      if ((y - top) % 7 === 0) px(g, cx - hw + 4, y, hw * 2 - 8, 1, PAL.rugHi);
      // gold piping traced down both edges
      px(g, cx - hw + 2, y, 1, 1, PAL.goldDk);
      px(g, cx + hw - 3, y, 1, 1, PAL.goldDk);
    }
    const hw0 = Math.round(W * 0.16);
    px(g, cx - hw0 + 2, top, hw0 * 2 - 4, 1, PAL.goldDk);
  }

  function arch(g, x, y, w, h) {
    // stone arch window with night sky inside
    const r = Math.round(w / 2);
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, PAL.sky0); sky.addColorStop(1, PAL.sky1);
    g.fillStyle = sky;
    g.beginPath();
    g.moveTo(x, y + r); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + r);
    g.arc(x + r, y + r, r, 0, Math.PI, true);
    g.closePath(); g.fill();
    return { x, y, w, h, r };
  }

  function bakeWindowFrame(g, a) {
    const { x, y, w, h, r } = a;
    g.strokeStyle = PAL.goldDk; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 1, y + h); g.lineTo(x - 1, y + r);
    g.arc(x + r, y + r, r + 1, Math.PI, 0);
    g.lineTo(x + w + 1, y + h);
    g.stroke();
    // mullions
    px(g, x + r - 1, y + Math.round(r * 0.4), 2, h - Math.round(r * 0.4), PAL.goldDk);
    for (let i = 1; i <= 2; i++) px(g, x, y + r + Math.round((h - r) * i / 3), w, 2, PAL.goldDk);
    // sill
    px(g, x - 4, y + h, w + 8, 3, PAL.brickHi);
    px(g, x - 4, y + h + 3, w + 8, 1, PAL.mortar);
  }

  function bakeBookshelf(g, x, y, w, h) {
    px(g, x, y, w, h, PAL.woodDk);
    rectOutline(g, x, y, w, h, PAL.wood);
    const shelves = 4, sh = Math.floor(h / shelves);
    for (let s = 0; s < shelves; s++) {
      const sy = y + s * sh;
      px(g, x + 1, sy + sh - 2, w - 2, 2, PAL.wood);
      let bx = x + 3;
      while (bx < x + w - 4) {
        const bwd = 2 + ((rnd() * 3) | 0);
        const bht = sh - 4 - ((rnd() * 3) | 0);
        const c = BOOK_COLORS[(rnd() * BOOK_COLORS.length) | 0];
        px(g, bx, sy + sh - 2 - bht, bwd, bht, c);
        px(g, bx, sy + sh - 2 - bht, bwd, 1, '#ffffff22');
        if (rnd() > 0.75) px(g, bx, sy + sh - 2 - Math.round(bht * 0.6), bwd, 1, PAL.gold);
        bx += bwd + 1;
      }
    }
    px(g, x - 1, y + h, w + 2, 2, PAL.woodHi);
  }

  function bakeTapestry(g, x, y, w, h) {
    px(g, x, y, w, h, PAL.banner);
    px(g, x, y, w, 2, PAL.gold);
    for (let i = 0; i < 3; i++) px(g, x + 2, y + 5 + i * 4, w - 4, 1, PAL.bannerHi);
    // rune circle
    const cx = x + w / 2, cy = y + h * 0.5, r = Math.min(w, h) * 0.28;
    g.strokeStyle = PAL.gold; g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, r, 0, U.TAU); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.62, 0, U.TAU); g.stroke();
    for (let i = 0; i < 6; i++) {
      const a1 = (i / 6) * U.TAU, a2 = ((i + 2) / 6) * U.TAU;
      g.beginPath();
      g.moveTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      g.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
      g.stroke();
    }
    // pennant bottom
    for (let i = 0; i < w; i += 6) {
      g.fillStyle = PAL.banner;
      g.beginPath();
      g.moveTo(x + i, y + h); g.lineTo(x + i + 6, y + h); g.lineTo(x + i + 3, y + h + 5);
      g.closePath(); g.fill();
    }
  }

  function bakeSconce(g, x, y) {
    px(g, x - 3, y + 6, 7, 2, PAL.goldDk);
    px(g, x - 2, y + 4, 5, 2, PAL.goldDk);
    px(g, x - 2, y - 4, 5, 8, PAL.wax);
    px(g, x - 2, y - 4, 1, 8, PAL.waxDk);
    px(g, x + 1, y - 4, 1, 8, PAL.waxDk);
  }

  function bakeCauldron(g, x, y) {
    const w = 26, h = 16;
    px(g, x - 2, y + h, w + 4, 2, '#120a1e');
    px(g, x + 1, y + 2, w - 2, h - 2, PAL.cauldron);
    px(g, x, y + 4, 1, h - 6, PAL.cauldron);
    px(g, x + w - 1, y + 4, 1, h - 6, PAL.cauldron);
    px(g, x - 1, y, w + 2, 3, PAL.cauldronHi);
    px(g, x + 3, y + 5, 3, 6, '#4a3a5e');
    // legs
    px(g, x + 3, y + h, 3, 3, PAL.cauldron);
    px(g, x + w - 6, y + h, 3, 3, PAL.cauldron);
    return { x: x + 1, y: y + 2, w: w - 2 };
  }

  let cauldronRect = null, sconceList = [], windowRects = [];

  function bake() {
    rnd = U.mulberry32(0x5eed1a);
    base = U.makeCanvas(W, H);
    bctx = U.ctxOf(base, false);
    const g = bctx;
    floorY = Math.round(H * 0.66);

    bakeWall(g);
    bakeFloor(g);
    bakeRug(g);

    windowRects = [];
    const wW = Math.round(W * 0.13), wH = Math.round(H * 0.34), wY = Math.round(H * 0.14);
    [0.30, 0.80].forEach(fx => {
      const a = arch(g, Math.round(W * fx - wW / 2), wY, wW, wH);
      bakeWindowFrame(g, a);
      windowRects.push(a);
    });

    bakeBookshelf(g, Math.round(W * 0.03), Math.round(H * 0.20), Math.round(W * 0.15), Math.round(H * 0.46));
    bakeTapestry(g, Math.round(W * 0.48), Math.round(H * 0.13), Math.round(W * 0.13), Math.round(H * 0.30));

    sconceList = [0.20, 0.42, 0.62, 0.92].map(fx => ({ x: Math.round(W * fx), y: Math.round(H * 0.26) }));
    sconceList.forEach(s => bakeSconce(g, s.x, s.y));

    // kept clear of the bottom-left corner - the speech bubble lives there
    cauldronRect = bakeCauldron(g, Math.round(W * 0.895), Math.round(H * 0.730));

    // stars visible through the arches
    stars = [];
    windowRects.forEach(a => {
      for (let i = 0; i < 26; i++) {
        stars.push({
          x: a.x + 2 + rnd() * (a.w - 4),
          y: a.y + a.r * 0.35 + rnd() * (a.h - a.r * 0.35 - 2),
          p: rnd() * U.TAU, s: 0.6 + rnd() * 1.6,
        });
      }
      // moon in the first window only
      if (a === windowRects[0]) {
        const mx = a.x + a.w * 0.62, my = a.y + a.h * 0.30, mr = Math.max(3, a.w * 0.16);
        bctx.fillStyle = PAL.moon;
        bctx.beginPath(); bctx.arc(mx, my, mr, 0, U.TAU); bctx.fill();
        bctx.fillStyle = PAL.sky1;
        bctx.beginPath(); bctx.arc(mx - mr * 0.45, my - mr * 0.25, mr * 0.92, 0, U.TAU); bctx.fill();
      }
    });

    candles = sconceList.map((s, i) => ({ x: s.x, y: s.y - 5, phase: i * 1.37 }));

    orbs = [];
    for (let i = 0; i < 9; i++) {
      orbs.push({
        x: rnd() * W, y: H * 0.10 + rnd() * H * 0.50,
        r: 1 + rnd() * 2, phase: rnd() * U.TAU, amp: 3 + rnd() * 6,
        hue: 260 + rnd() * 80, sp: 0.4 + rnd() * 0.7,
      });
    }
    dust = [];
    for (let i = 0; i < 70; i++) {
      dust.push({ x: rnd() * W, y: rnd() * H, sp: 2 + rnd() * 7, phase: rnd() * U.TAU, a: 0.15 + rnd() * 0.5 });
    }
    bubbles = [];
    for (let i = 0; i < 10; i++) {
      bubbles.push({ t: rnd(), x: rnd(), sp: 0.3 + rnd() * 0.5, r: 1 + rnd() * 1.6 });
    }
    dirty = false;
  }

  /* ---------- animated overlay ---------- */
  function drawFlame(g, x, y, t, phase) {
    const f = Math.sin(t * 9 + phase);
    const f2 = Math.sin(t * 13.7 + phase * 2.1);
    const h = 5 + Math.round(f * 1.4 + f2 * 0.8);
    const sway = Math.round(f2 * 0.9);
    px(g, x - 1 + sway, y - h, 3, h, PAL.flame2);
    px(g, x + sway, y - h + 1, 1, h - 1, PAL.flame1);
    px(g, x + sway, y - h + 2, 1, 2, PAL.flame0);
    // glow
    const r = 16 + f * 3;
    const gr = g.createRadialGradient(x, y - 3, 0, x, y - 3, r);
    gr.addColorStop(0, 'rgba(255,196,110,0.30)');
    gr.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - 3 - r, r * 2, r * 2);
  }

  function drawCauldron(g, t) {
    const c = cauldronRect;
    const glowPulse = 0.62 + Math.sin(t * 2.3) * 0.12;
    px(g, c.x, c.y, c.w, 3, PAL.potion);
    px(g, c.x + 2, c.y, c.w - 4, 1, '#ffc2ef');
    for (const b of bubbles) {
      b.t += b.sp * 0.012;
      if (b.t > 1) { b.t -= 1; b.x = Math.random(); }
      const bx = c.x + 2 + b.x * (c.w - 4);
      const by = c.y - b.t * 12;
      g.globalAlpha = (1 - b.t) * 0.9;
      px(g, bx, by, b.r + 1, b.r + 1, b.t > 0.5 ? PAL.potion2 : PAL.potion);
      g.globalAlpha = 1;
    }
    const r = 26;
    const gr = g.createRadialGradient(c.x + c.w / 2, c.y, 0, c.x + c.w / 2, c.y, r);
    gr.addColorStop(0, 'rgba(255,122,217,' + (0.30 * glowPulse).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(185,103,255,0)');
    g.fillStyle = gr;
    g.fillRect(c.x + c.w / 2 - r, c.y - r, r * 2, r * 2);
  }

  function drawStars(g, t) {
    for (const s of stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + s.p));
      g.globalAlpha = tw;
      px(g, s.x, s.y, Math.max(1, s.s | 0), Math.max(1, s.s | 0), '#fff6d8');
      g.globalAlpha = 1;
    }
  }

  function drawOrbs(g, t) {
    for (const o of orbs) {
      const y = o.y + Math.sin(t * o.sp + o.phase) * o.amp;
      const x = o.x + Math.cos(t * o.sp * 0.6 + o.phase) * o.amp * 0.5;
      const rr = o.r * 5;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'hsla(' + o.hue + ',100%,82%,0.55)');
      gr.addColorStop(1, 'hsla(' + o.hue + ',100%,70%,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      px(g, x, y, Math.max(1, o.r | 0), Math.max(1, o.r | 0), 'hsl(' + o.hue + ',100%,90%)');
    }
  }

  function drawDust(g, t) {
    for (const d of dust) {
      const y = (d.y - t * d.sp) % H;
      const yy = y < 0 ? y + H : y;
      const x = d.x + Math.sin(t * 0.7 + d.phase) * 4;
      g.globalAlpha = d.a * (0.5 + 0.5 * Math.sin(t * 3 + d.phase));
      px(g, x, yy, 1, 1, '#ffd9f6');
      g.globalAlpha = 1;
    }
  }

  function drawVignette(g) {
    const gr = g.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.28, W / 2, H * 0.5, Math.max(W, H) * 0.72);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(6,2,14,0.72)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }

  /* ---------- public ---------- */
  return {
    resize(cssW, cssH) {
      S = U.clamp(Math.round(cssH / 190), 2, 10);
      W = Math.ceil(cssW / S);
      H = Math.ceil(cssH / S);
      live = U.makeCanvas(W, H);
      lctx = U.ctxOf(live, false);
      dirty = true;
      bake();
    },

    // floorY in css pixels - the director uses it to plant the kitty
    get groundY() { return floorY * S + (H - floorY) * S * 0.62; },
    get scale() { return S; },

    draw(ctx, t, opts) {
      opts = opts || {};
      if (dirty) bake();
      const g = lctx;
      g.clearRect(0, 0, W, H);
      g.drawImage(base, 0, 0);
      drawStars(g, t);
      candles.forEach(c => drawFlame(g, c.x, c.y, t, c.phase));
      drawCauldron(g, t);
      drawOrbs(g, t);
      drawDust(g, t);
      drawVignette(g);

      if (opts.flash > 0.001) {
        g.fillStyle = 'rgba(255,235,255,' + U.clamp(opts.flash, 0, 1) + ')';
        g.fillRect(0, 0, W, H);
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(live, 0, 0, W, H, 0, 0, W * S, H * S);
      if (opts.dim > 0.001) {
        ctx.fillStyle = 'rgba(4,1,12,' + U.clamp(opts.dim, 0, 1) + ')';
        ctx.fillRect(0, 0, W * S, H * S);
      }
    },
  };
})();
