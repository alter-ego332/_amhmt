/* ============================================================
   mosaic.js
   Turns the photograph into a grid of *letters taken from the
   name*, each carrying the true RGB colour of the pixels it
   replaces.  The letters run through the name in order, row after
   row, so leaning in reveals MinhThuMinhThuMinhThu... across the
   whole picture rather than a random-looking scatter.  Tone comes
   from colour alone, stretched by auto-levels, with a per-glyph
   correction for how much ink each letter actually lays down.

   Also bakes a pixelation ladder of the source photo - used for
   the "materialise out of thin air" reveal.
   ============================================================ */
window.MK = window.MK || {};

MK.Mosaic = (function () {
  'use strict';
  const U = MK.U;

  // Consolas is what the reference uses, and for good reason: it was drawn
  // for small screen sizes.  Courier New at 8px is spindly and washes out.
  /* One family per platform, all of them in the same weight class as
     Consolas: Menlo on macOS, DejaVu/Liberation on Linux, Roboto Mono on
     Android.  Courier New is the last resort only - it is far thinner and
     makes the mosaic look washed out. */
  const FONT_STACK = 'Consolas, Menlo, "DejaVu Sans Mono", "Liberation Mono", '
    + '"Roboto Mono", "Droid Sans Mono", "Courier New", monospace';

  /* Whatever font actually won, measure its real advance width instead of
     assuming 0.60 em.  The letter grid is built from this, so a visitor on
     a machine without Consolas still gets cells that fit the glyphs. */
  let ADV_CACHE = 0;
  function advanceRatio() {
    if (ADV_CACHE) return ADV_CACHE;
    const g = U.makeCanvas(8, 8).getContext('2d');
    g.font = 'bold 200px ' + FONT_STACK;
    const w = g.measureText('m').width / 200;
    ADV_CACHE = (w > 0.4 && w < 0.85) ? w : 0.60;
    return ADV_CACHE;
  }

  /* ---- kill the anti-aliased fringe ----
     Grey halos around a 10px glyph are what make a text mosaic look
     smeared.  Snapping alpha to fully-on or fully-off gives hard pixel
     edges - which is also what the rest of this pixel-art scene wants. */
  const ALPHA_CUT = 108;
  function hardenAlpha(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h);
    const p = img.data;
    for (let i = 3; i < p.length; i += 4) p[i] = p[i] >= ALPHA_CUT ? 255 : 0;
    ctx.putImageData(img, 0, 0);
  }

  /* ---- how much ink each glyph actually lays down ----
     The letters run in name order, so a thin "i" and a fat "M" land on
     equally bright cells.  Measuring the ink lets us compensate the
     colour per glyph, otherwise every M reads as a dark blot and every
     i as a hole, and the portrait fills up with noise. */
  function measureInk(chars, fontPx) {
    const size = Math.max(24, fontPx * 3);
    const c = U.makeCanvas(size, size);
    const g = c.getContext('2d', { willReadFrequently: true });
    const ink = [];
    for (const ch of chars) {
      g.clearRect(0, 0, size, size);
      g.fillStyle = '#fff';
      g.font = 'bold ' + Math.round(size * 0.6) + 'px ' + FONT_STACK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ch, size / 2, size / 2);
      const d = g.getImageData(0, 0, size, size).data;
      let sum = 0;
      for (let i = 3; i < d.length; i += 4) sum += d[i];
      ink.push(sum);
    }
    const mean = ink.reduce((a, b) => a + b, 0) / ink.length || 1;
    // softened so the correction evens the tone without blowing out colour
    return ink.map(v => U.clamp(Math.pow(mean / (v || 1), 0.5), 0.78, 1.55));
  }

  /* ---- progressive halving keeps the averages honest ---- */
  function downscale(img, w, h) {
    let sw = img.width, sh = img.height;
    let cur = img;
    while (sw > w * 2 && sh > h * 2) {
      const nw = Math.max(w, sw >> 1), nh = Math.max(h, sh >> 1);
      const c = U.makeCanvas(nw, nh);
      const g = U.ctxOf(c, true);
      g.drawImage(cur, 0, 0, nw, nh);
      cur = c; sw = nw; sh = nh;
    }
    const c = U.makeCanvas(w, h);
    const g = U.ctxOf(c, true);
    g.drawImage(cur, 0, 0, w, h);
    return c;
  }

  /* ---- the pixelation ladder used for the reveal ---- */
  function buildLadder(img, dw, dh, steps) {
    const frames = [];
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const lvl = Math.max(2, Math.round(Math.pow(2, U.lerp(1.2, Math.log2(Math.min(dw, dh)), Math.pow(t, 1.35)))));
      const smallW = Math.max(2, Math.round(dw / dh * lvl));
      const small = downscale(img, smallW, lvl);
      const c = U.makeCanvas(dw, dh);
      const g = U.ctxOf(c, false);
      g.drawImage(small, 0, 0, smallW, lvl, 0, 0, dw, dh);
      frames.push(c);
    }
    return frames;
  }

  /* ---- crop the photo down to the subject ----
     The raw frame is mostly car interior; a portrait crop puts far
     more letters on her face, which is what makes the mosaic read. */
  function cropped(img, crop) {
    if (!crop) return img;
    const sx = Math.round(crop.x * img.width);
    const sy = Math.round(crop.y * img.height);
    const sw = Math.round(crop.w * img.width);
    const sh = Math.round(crop.h * img.height);
    const c = U.makeCanvas(sw, sh);
    U.ctxOf(c, true).drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    return c;
  }

  /* ---- main build ---- */
  function build(opts) {
    const { width, height, name, targetCount } = opts;
    const img = cropped(opts.img, opts.crop);

    // The name, in order, duplicates and all - "MinhThư" is seven
    // glyphs, not six.  Cells are filled row by row straight through
    // this sequence, so anyone who leans in reads the name over and
    // over across the whole picture.
    const chars = Array.from(String(name).replace(/\s+/g, ''));
    if (!chars.length) chars.push('?');

    // A monospace glyph runs about 0.60 em wide.  Rows are set tighter
    // than a normal 0.95 em line - these letters carry no descenders, so
    // packing them to 0.72 em kills the dark banding between lines while
    // neighbouring letters still touch the way real text does.  That is
    // the whole point when the picture has to spell a name.
    // Two different jobs need two different line spacings:
    //  · 0.72 em - the in-scene picture, looked at as an IMAGE.  Rows pack
    //    tight, no dark banding, maximum tonal detail per pixel of screen.
    //  · ~1.12 em - the full-resolution view, looked at as TEXT.  Rows need
    //    real air or a 9px glyph overlaps its neighbour and the word stops
    //    being readable.  (The reference page uses 9px type on 10px rows.)
    const ADV = advanceRatio(), LINE = opts.line || 0.72;
    // an explicit fontPx lets a second shape reuse the exact letter size of
    // the first, so a morph never has to resize the glyphs mid-flight
    const fontPx = opts.fontPx
      || Math.max(8, Math.round(Math.sqrt((width * height) / (ADV * LINE * targetCount))));
    const cellW = Math.max(4, Math.round(fontPx * ADV));
    const cellH = Math.max(6, Math.round(fontPx * LINE));
    const cols = Math.max(2, Math.floor(width / cellW));
    const rows = Math.max(2, Math.floor(height / cellH));
    const n = cols * rows;

    const small = downscale(img, cols, rows);
    const data = small.getContext('2d', { willReadFrequently: true })
      .getImageData(0, 0, cols, rows).data;

    const inkFix = measureInk(chars, fontPx);

    const tx = new Float32Array(n);
    const ty = new Float32Array(n);
    const cr = new Uint8Array(n);
    const cg = new Uint8Array(n);
    const cb = new Uint8Array(n);
    const ci = new Uint8Array(n);
    const lum = new Float32Array(n);

    // offset so the grid is centred inside the requested box
    const ox = Math.floor((width - cols * cellW) / 2);
    const oy = Math.floor((height - rows * cellH) / 2);

    /* ---- pass 1: sample, push saturation, record luminance ---- */
    const pr = new Float32Array(n), pg = new Float32Array(n), pb = new Float32Array(n);
    const SAT = 1.30;
    for (let i = 0; i < n; i++) {
      const s = i * 4;
      let r = data[s], g = data[s + 1], b = data[s + 2];
      const L = 0.299 * r + 0.587 * g + 0.114 * b;
      pr[i] = U.clamp(L + (r - L) * SAT, 0, 255);
      pg[i] = U.clamp(L + (g - L) * SAT, 0, 255);
      pb[i] = U.clamp(L + (b - L) * SAT, 0, 255);
      lum[i] = 0.299 * pr[i] + 0.587 * pg[i] + 0.114 * pb[i];
    }

    /* ---- auto levels ----
       A glyph only inks about two fifths of its cell, so the mosaic can
       never be as bright as the photograph.  Rather than fight that with
       fixed curves, stretch whatever range the photo actually occupies
       across the full scale: the subject goes to near-white, the dead
       background goes to near-black, and the face gets every bit of
       contrast the medium can carry.  Works for any photo swapped in. */
    const hist = new Uint32Array(256);
    let counted = 0;
    for (let i = 0; i < n; i++) {
      // a masked source is mostly empty space; letting those cells into
      // the histogram would drag the black point down to nothing
      if (opts.mask && data[i * 4 + 3] < 110) continue;
      hist[Math.min(255, lum[i] | 0)]++;
      counted++;
    }
    if (!counted) counted = 1;
    function percentile(p) {
      let want = p * counted, acc = 0;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= want) return v; }
      return 255;
    }
    const lo = percentile(0.02);
    const hi = Math.max(lo + 12, percentile(0.985));
    const FLOOR = 0.06;      // deepest cells still show a faint letter
    // Lower-case letters ink far less of their cell than capitals do, and
    // airier rows leave more bare background between them - both make the
    // picture read darker, so the mid-tone lift scales with the gap.
    const MIDS = opts.mids || U.clamp(0.70 * Math.pow(0.72 / LINE, 0.55), 0.44, 0.86);

    /* ---- pass 2: place the letter, re-light the colour ----
       With `mask` on, cells the source leaves transparent are dropped
       entirely: that is how a sprite with a see-through background can
       become a shape built out of letters. */
    const keep = opts.mask ? [] : null;
    for (let y = 0, i = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++, i++) {
        // which letter of the name falls here - fixed by position,
        // never by brightness, so the text stays readable
        const k = i % chars.length;
        ci[i] = k;

        const t = U.clamp((lum[i] - lo) / (hi - lo), 0, 1);
        const target = 255 * (FLOOR + (1 - FLOOR) * Math.pow(t, MIDS));
        // scaling all three channels keeps the hue, and pays back what
        // this particular glyph's ink costs
        const f = (target / Math.max(6, lum[i])) * inkFix[k];

        const r = U.clamp(pr[i] * f, 0, 255);
        const g = U.clamp(pg[i] * f, 0, 255);
        const b = U.clamp(pb[i] * f, 0, 255);
        cr[i] = r | 0; cg[i] = g | 0; cb[i] = b | 0;
        lum[i] = U.rgbLum(r, g, b);

        tx[i] = ox + x * cellW + cellW / 2;
        ty[i] = oy + y * cellH + cellH / 2;

        if (keep && data[i * 4 + 3] >= 110) keep.push(i);
      }
    }

    if (keep) {
      const k = keep.length || 1;
      const t2 = new Float32Array(k), y2 = new Float32Array(k);
      const r2 = new Uint8Array(k), g2 = new Uint8Array(k), b2 = new Uint8Array(k);
      const i2 = new Uint8Array(k), l2 = new Float32Array(k);
      for (let j = 0; j < keep.length; j++) {
        const s = keep[j];
        t2[j] = tx[s]; y2[j] = ty[s];
        r2[j] = cr[s]; g2[j] = cg[s]; b2[j] = cb[s];
        i2[j] = ci[s]; l2[j] = lum[s];
      }
      return {
        count: keep.length, cols, rows, cell: cellH, cellW, cellH, chars,
        word: chars.join(''), repeats: Math.round(keep.length / chars.length),
        tx: t2, ty: y2, r: r2, g: g2, b: b2, ci: i2, lum: l2,
        width, height, fontPx, masked: true,
      };
    }

    return {
      count: n, cols, rows, cell: cellH, cellW, cellH, chars,
      word: chars.join(''),
      repeats: Math.round(n / chars.length),
      tx, ty, r: cr, g: cg, b: cb, ci, lum,
      width, height,
      fontPx,
      lodFrames: buildLadder(img, Math.round(width), Math.round(height), 14),
      sharp: (function () {
        const c = U.makeCanvas(Math.round(width), Math.round(height));
        U.ctxOf(c, true).drawImage(img, 0, 0, Math.round(width), Math.round(height));
        return c;
      })(),
    };
  }

  return { build, FONT_STACK, hardenAlpha, advanceRatio };
})();
