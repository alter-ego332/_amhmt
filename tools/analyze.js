const fs = require('fs');
const { decode } = require('./png');

const img = decode(fs.readFileSync(process.argv[2]));
const { width: w, height: h, data } = img;
console.log('size', w, 'x', h);

const at = (x, y) => {
  const i = (y * w + x) * 4;
  return (data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3];
};

// run-length histogram (interior runs only) -> reveals native pixel block size
const hist = new Map();
function scanRuns(getPx, outer, inner) {
  for (let a = 0; a < outer; a++) {
    let start = 0, prev = getPx(0, a);
    for (let b = 1; b <= inner; b++) {
      const cur = b < inner ? getPx(b, a) : Symbol('end');
      if (cur !== prev) {
        if (start > 0 && b < inner) hist.set(b - start, (hist.get(b - start) || 0) + 1);
        start = b; prev = cur;
      }
    }
  }
}
scanRuns((x, y) => at(x, y), h, w);
scanRuns((y, x) => at(x, y), w, h);

const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log('top run lengths (len:count):', top.map(([l, c]) => l + ':' + c).join('  '));

// candidate block size: smallest run length that appears a lot
const total = [...hist.values()].reduce((a, b) => a + b, 0);
for (const f of [2, 3, 6, 11, 19, 22, 33, 38, 57, 66, 114, 209]) {
  if (w % f) continue;
  let aligned = 0, checked = 0;
  for (let y = 0; y < h; y += f) for (let x = 0; x < w; x += f) {
    const ref = at(x, y);
    let same = true;
    for (let dy = 0; dy < f && same; dy++) for (let dx = 0; dx < f; dx++) if (at(x + dx, y + dy) !== ref) { same = false; break; }
    checked++; if (same) aligned++;
  }
  console.log('factor', f, '-> grid', w / f, 'uniform-blocks', (100 * aligned / checked).toFixed(2) + '%');
}

// alpha stats
let opaque = 0, semi = 0, clear = 0;
let minX = w, minY = h, maxX = -1, maxY = -1;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const a = data[(y * w + x) * 4 + 3];
  if (a === 0) clear++; else { if (a === 255) opaque++; else semi++;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
}
console.log('alpha: opaque', opaque, 'semi', semi, 'clear', clear);
console.log('content bbox', minX, minY, maxX, maxY, '->', (maxX - minX + 1) + 'x' + (maxY - minY + 1));
