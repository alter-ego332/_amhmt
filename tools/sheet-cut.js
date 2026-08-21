/* Cut the poses we need out of the supplied chibi sheet, trim each to its
   own ink, normalise them to a common body height, and pack them into one
   tight strip with a JSON manifest. */
const fs = require('fs');
const path = require('path');
const { decode, encode } = require('./png');

const src = decode(fs.readFileSync(path.join(__dirname, '../assets/chibi-sheet.png')));
const { width: SW, height: SH, data } = src;

// component boxes measured by tools/sheet-scan.js
const PICK = [
  // the IDLE label dips into the top-left of this box
  { name: 'idle0', x: 392, y: 347, w: 95, h: 210, exclude: [[380, 340, 62, 18], [380, 550, 62, 14]] },
  { name: 'idle1', x: 512, y: 347, w: 96, h: 209 },
  { name: 'idle2', x: 633, y: 348, w: 95, h: 208 },
  { name: 'idle3', x: 754, y: 347, w: 97, h: 209 },
  { name: 'idle4', x: 877, y: 348, w: 99, h: 209 },
  // The WALK and RUN rows are drawn to different chibi proportions than
  // IDLE - bigger heads, shorter bodies - so mixing them makes her change
  // shape mid-step.  She keeps the idle cycle and simply glides instead.
  { name: 'bouquet', x: 1019, y: 437, w: 150, h: 237 },
];

const A = 90;
function blank(rects) {
  if (!rects) return;
  for (const [rx, ry, rw, rh] of rects) {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x < 0 || y < 0 || x >= SW || y >= SH) continue;
        data[(y * SW + x) * 4 + 3] = 0;
      }
    }
  }
}
for (const p of PICK) blank(p.exclude);

function trim(box) {
  let x0 = box.x + box.w, y0 = box.y + box.h, x1 = box.x, y1 = box.y;
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      if (x < 0 || y < 0 || x >= SW || y >= SH) continue;
      if (data[(y * SW + x) * 4 + 3] > A) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const cut = [];
for (const p of PICK) {
  const t = trim(p);
  if (!t) { console.log('EMPTY', p.name); continue; }
  cut.push(Object.assign({ name: p.name }, t));
  console.log(p.name.padEnd(9), t.x + ',' + t.y, t.w + 'x' + t.h);
}

// normalise: every pose is scaled so its body height matches the idle row
const idleH = cut.filter(c => c.name.startsWith('idle'))
  .reduce((a, c) => Math.max(a, c.h), 1);
console.log('reference body height:', idleH);

const PAD = 2;
let ox = PAD, maxH = 0;
const frames = [];
for (const c of cut) {
  const s = c.name.startsWith('idle') ? 1 : idleH / c.h;
  const w = Math.round(c.w * s), h = Math.round(c.h * s);
  frames.push({ name: c.name, sx: c.x, sy: c.y, sw: c.w, sh: c.h, x: ox, y: PAD, w, h, s });
  ox += w + PAD;
  if (h > maxH) maxH = h;
}
const OW = ox, OH = maxH + PAD * 2;
console.log('packed sheet', OW + 'x' + OH);

// nearest-neighbour resample keeps the pixel-doll edges crisp
const out = Buffer.alloc(OW * OH * 4);
for (const f of frames) {
  for (let y = 0; y < f.h; y++) {
    const syf = f.sy + Math.min(f.sh - 1, Math.floor((y + 0.5) * f.sh / f.h));
    for (let x = 0; x < f.w; x++) {
      const sxf = f.sx + Math.min(f.sw - 1, Math.floor((x + 0.5) * f.sw / f.w));
      const s = (syf * SW + sxf) * 4;
      if (data[s + 3] <= A) continue;
      const d = ((f.y + y) * OW + (f.x + x)) * 4;
      out[d] = data[s]; out[d + 1] = data[s + 1];
      out[d + 2] = data[s + 2]; out[d + 3] = 255;
    }
  }
}

fs.writeFileSync(path.join(__dirname, '../assets/chibi-frames.png'),
  encode({ width: OW, height: OH, data: out }));

const manifest = { width: OW, height: OH, frames: {} };
for (const f of frames) manifest.frames[f.name] = { x: f.x, y: f.y, w: f.w, h: f.h };
fs.writeFileSync(path.join(__dirname, '../assets/chibi-frames.json'),
  JSON.stringify(manifest, null, 2));
console.log('wrote assets/chibi-frames.png +.json',
  fs.statSync(path.join(__dirname, '../assets/chibi-frames.png')).size, 'bytes');
