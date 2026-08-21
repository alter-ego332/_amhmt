const fs = require('fs');
const { decode } = require('./png');
const img = decode(fs.readFileSync(process.argv[2]));
const { width: w, height: h, data } = img;

// alpha histogram buckets
const ab = new Array(17).fill(0);
for (let i = 3; i < data.length; i += 4) ab[Math.min(16, data[i] >> 4)]++;
console.log('alpha buckets(0..255 by 16):', ab.join(','));

// gradient energy per column / row
const gx = new Float64Array(w), gy = new Float64Array(h);
for (let y = 1; y < h; y++) for (let x = 1; x < w; x++) {
  const i = (y * w + x) * 4, l = i - 4, u = i - w * 4;
  const dh = Math.abs(data[i] - data[l]) + Math.abs(data[i+1] - data[l+1]) + Math.abs(data[i+2] - data[l+2]) + Math.abs(data[i+3] - data[l+3]);
  const dv = Math.abs(data[i] - data[u]) + Math.abs(data[i+1] - data[u+1]) + Math.abs(data[i+2] - data[u+2]) + Math.abs(data[i+3] - data[u+3]);
  gx[x] += dh; gy[y] += dv;
}
function bestPeriod(arr, n, label) {
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const res = [];
  for (let p = 3; p <= 60; p++) {
    if (Math.abs(n / p - Math.round(n / p)) > 0.02) { /* allow non-integer too */ }
    let best = -1;
    for (let off = 0; off < p; off++) {
      let on = 0, onN = 0, off_ = 0, offN = 0;
      for (let x = 0; x < n; x++) {
        if ((x - off) % p === 0) { on += arr[x]; onN++; } else { off_ += arr[x]; offN++; }
      }
      const score = (on / onN) / ((off_ / offN) || 1);
      if (score > best) best = score;
    }
    res.push([p, best]);
  }
  res.sort((a, b) => b[1] - a[1]);
  console.log(label, 'top periods:', res.slice(0, 8).map(([p, s]) => p + ':' + s.toFixed(2)).join('  '));
}
bestPeriod(gx, w, 'cols');
bestPeriod(gy, h, 'rows');
