const fs = require('fs');
const path = require('path');
const { decode, encode } = require('./png');

const src = decode(fs.readFileSync(path.join(__dirname, '../assets/kitty-src.png')));

function downsample(img, N) {
  const { width: w, height: h, data } = img;
  const out = Buffer.alloc(N * N * 4);
  const sx = w / N, sy = h / N;
  for (let y = 0; y < N; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.min(h, Math.ceil((y + 1) * sy));
    for (let x = 0; x < N; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.min(w, Math.ceil((x + 1) * sx));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * w + xx) * 4, al = data[i + 3] / 255;
        r += data[i] * al; g += data[i + 1] * al; b += data[i + 2] * al; a += al; n++;
      }
      const d = (y * N + x) * 4;
      if (a > 0.0001) { out[d] = Math.round(r / a); out[d + 1] = Math.round(g / a); out[d + 2] = Math.round(b / a); }
      out[d + 3] = Math.round(255 * (a / n));
    }
  }
  return { width: N, height: N, data: out };
}

// crisp-up: hard alpha edge + mild saturation/contrast lift so the downsample reads as true pixel art
function crisp(img, alphaCut = 118, sat = 1.14, contrast = 1.06) {
  const d = Buffer.from(img.data);
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = d[i + 3] >= alphaCut ? 255 : 0;
    if (!d[i + 3]) { d[i] = d[i + 1] = d[i + 2] = 0; continue; }
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * sat; g = lum + (g - lum) * sat; b = lum + (b - lum) * sat;
    r = 128 + (r - 128) * contrast; g = 128 + (g - 128) * contrast; b = 128 + (b - 128) * contrast;
    d[i] = Math.max(0, Math.min(255, Math.round(r)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
  return { width: img.width, height: img.height, data: d };
}

for (const N of [96, 128, 168]) {
  const out = crisp(downsample(src, N));
  const p = path.join(__dirname, `../assets/kitty-${N}.png`);
  fs.writeFileSync(p, encode(out));
  console.log(N, '->', fs.statSync(p).size, 'bytes');
}

// locate the wand star (bright saturated yellow) in the left half
const { width: w, height: h, data } = src;
let sxSum = 0, sySum = 0, cnt = 0;
for (let y = 0; y < h; y++) for (let x = 0; x < w * 0.45; x++) {
  const i = (y * w + x) * 4;
  if (data[i + 3] < 128) continue;
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 215 && g > 150 && g < 225 && b < 110) { sxSum += x; sySum += y; cnt++; }
}
console.log('wand-star pixels', cnt, 'centroid', (sxSum / cnt).toFixed(1), (sySum / cnt).toFixed(1),
  '-> normalized', (sxSum / cnt / w).toFixed(4), (sySum / cnt / h).toFixed(4));
