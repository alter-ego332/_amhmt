const fs = require('fs'), path = require('path');
const { decode } = require('./png');
const img = decode(fs.readFileSync(path.join(__dirname, '../assets/chibi-sheet.png')));
const { width: W, height: H, data } = img;
console.log('sheet', W + 'x' + H);

const ab = new Array(9).fill(0);
for (let i = 3; i < data.length; i += 4) ab[Math.min(8, data[i] >> 5)]++;
console.log('alpha buckets(0..255 by 32):', ab.join(','));

const A = 90;
const rowSum = new Int32Array(H), colSum = new Int32Array(W);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (data[(y * W + x) * 4 + 3] > A) { rowSum[y]++; colSum[x]++; }
}
function bands(arr, minRun, label) {
  const out = []; let s = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > 0 && s < 0) s = i;
    else if (arr[i] === 0 && s >= 0) { if (i - s >= minRun) out.push([s, i - 1]); s = -1; }
  }
  if (s >= 0) out.push([s, arr.length - 1]);
  console.log(label + ':', out.map(b => b[0] + '-' + b[1] + '(' + (b[1] - b[0] + 1) + ')').join(' '));
  return out;
}
bands(rowSum, 6, 'row bands');
bands(colSum, 6, 'col bands');

// connected components of opaque pixels -> individual poses
const seen = new Uint8Array(W * H);
const stack = new Int32Array(W * H);
const comps = [];
for (let s0 = 0; s0 < W * H; s0++) {
  if (seen[s0] || data[s0 * 4 + 3] <= A) continue;
  let sp = 0; stack[sp++] = s0; seen[s0] = 1;
  let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
  while (sp) {
    const c = stack[--sp], cx = c % W, cy = (c / W) | 0;
    n++;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
    if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (!seen[ni] && data[ni * 4 + 3] > A) { seen[ni] = 1; stack[sp++] = ni; }
    }
  }
  if (n > 900) comps.push({ n, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 });
}
comps.sort((a, b) => (a.y0 - b.y0) || (a.x0 - b.x0));
console.log('components:', comps.length);
comps.forEach((c, i) => console.log(
  String(i).padStart(2) + '  x=' + String(c.x0).padStart(4) + ' y=' + String(c.y0).padStart(4)
  + '  ' + String(c.w).padStart(4) + 'x' + String(c.h).padStart(4) + '  px=' + c.n));
