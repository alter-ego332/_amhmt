/* ============================================================
   util.js - maths, easing, colour and text helpers
   ============================================================ */
window.MK = window.MK || {};

MK.U = (function () {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const inv = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  const smooth = (a, b, v) => { const t = clamp(inv(a, b, v), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  /* ---- easing ------------------------------------------------ */
  const ease = {
    linear: t => t,
    inQuad: t => t * t,
    outQuad: t => t * (2 - t),
    inOutQuad: t => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
    inCubic: t => t * t * t,
    outCubic: t => (--t) * t * t + 1,
    inOutCubic: t => (t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1),
    outQuart: t => 1 - Math.pow(1 - t, 4),
    inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
    outQuint: t => 1 - Math.pow(1 - t, 5),
    inExpo: t => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
    outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    inOutExpo: t => t === 0 ? 0 : t === 1 ? 1 : t < 0.5
      ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
    outBack: (t, s) => { s = s === undefined ? 1.28 : s; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
    outElastic: t => {
      if (t === 0 || t === 1) return t;
      const p = 0.42;
      return Math.pow(2, -9 * t) * Math.sin((t - p / 4) * TAU / p) + 1;
    },
    // gentle settle: fast approach then a whisper of overshoot
    settle: t => {
      if (t >= 1) return 1;
      const e = 1 - Math.pow(1 - t, 3.2);
      return e + Math.sin(t * Math.PI) * Math.pow(1 - t, 2.4) * 0.075;
    },
  };

  /* ---- deterministic pseudo-random --------------------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- colour ------------------------------------------------ */
  function hsl(h, s, l, a) {
    return 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')';
  }
  function rgbLum(r, g, b) { return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function mixRgb(a, b, t) {
    return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  }
  function shiftHue(r, g, b, deg) {
    // cheap YIQ hue rotation - good enough for sparkle tints
    const u = Math.cos(deg * Math.PI / 180), w = Math.sin(deg * Math.PI / 180);
    const nr = (0.299 + 0.701 * u + 0.168 * w) * r + (0.587 - 0.587 * u + 0.330 * w) * g + (0.114 - 0.114 * u - 0.497 * w) * b;
    const ng = (0.299 - 0.299 * u - 0.328 * w) * r + (0.587 + 0.413 * u + 0.035 * w) * g + (0.114 - 0.114 * u + 0.292 * w) * b;
    const nb = (0.299 - 0.3 * u + 1.25 * w) * r + (0.587 - 0.588 * u - 1.05 * w) * g + (0.114 + 0.886 * u - 0.203 * w) * b;
    return [clamp(nr | 0, 0, 255), clamp(ng | 0, 0, 255), clamp(nb | 0, 0, 255)];
  }

  /* ---- vietnamese text --------------------------------------- */
  const MARKS = /[\u0300-\u036f]/g;
  function deaccent(s) {
    return s.normalize('NFD').replace(MARKS, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D');
  }
  function normalizeName(s) {
    return deaccent(String(s || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function titleCaseVi(s) {
    return String(s || '').trim().split(/\s+/)
      .map(w => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1).toLocaleLowerCase('vi'))
      .join(' ');
  }

  /* ---- misc -------------------------------------------------- */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function ctxOf(canvas, smooth) {
    const g = canvas.getContext('2d', { willReadFrequently: false });
    g.imageSmoothingEnabled = !!smooth;
    return g;
  }
  function loadImage(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('cannot load image'));
      im.src = src;
    });
  }
  // quadratic bezier point
  function qbez(p0, p1, p2, t) {
    const it = 1 - t, a = it * it, b = 2 * it * t, c = t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
  }

  return {
    clamp, lerp, inv, smooth, TAU, ease, mulberry32, hsl, rgbLum, mixRgb, shiftHue,
    deaccent, normalizeName, titleCaseVi, makeCanvas, ctxOf, loadImage, qbez,
  };
})();
