const fs = require('fs'), path = require('path');
const { decode } = require('./png');
const img = decode(fs.readFileSync(path.join(__dirname, '../assets/chibi-frames.png')));
const map = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/chibi-frames.json'), 'utf8'));
const f = map.frames.bouquet;
const { width: W, data } = img;
console.log('bouquet frame', JSON.stringify(f));

// the roses are the only strongly pink thing in the pose
let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
for (let y = f.y; y < f.y + f.h; y++) {
  for (let x = f.x; x < f.x + f.w; x++) {
    const i = (y * W + x) * 4;
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 190 && g < r - 45 && b < r - 20 && b > g - 30) {
      n++;
      const lx = x - f.x, ly = y - f.y;
      if (lx < x0) x0 = lx; if (lx > x1) x1 = lx;
      if (ly < y0) y0 = ly; if (ly > y1) y1 = ly;
    }
  }
}
console.log('pink pixels', n, '-> local box', x0 + ',' + y0, (x1 - x0 + 1) + 'x' + (y1 - y0 + 1));

// row profile of pink, to see where the rose mass sits
for (let ly = y0; ly <= y1; ly += 6) {
  let c = 0;
  for (let lx = 0; lx < f.w; lx++) {
    const i = ((f.y + ly) * W + (f.x + lx)) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (data[i + 3] > 128 && r > 190 && g < r - 45 && b < r - 20 && b > g - 30) c++;
  }
  console.log('  y=' + String(ly).padStart(3) + ' pink=' + c);
}
