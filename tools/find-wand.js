const fs = require('fs'), path = require('path');
const { decode } = require('./png');
const { width: w, height: h, data } = decode(fs.readFileSync(path.join(__dirname, '../assets/kitty-src.png')));
const mask = new Uint8Array(w * h);
for (let i = 0, p = 0; i < w * h; i++, p += 4) {
  if (data[p + 3] < 128) continue;
  const r = data[p], g = data[p + 1], b = data[p + 2];
  if (r > 210 && g > 140 && g < 235 && b < 120) mask[i] = 1;
}
const seen = new Uint8Array(w * h), comps = [];
const stack = new Int32Array(w * h);
for (let s = 0; s < w * h; s++) {
  if (!mask[s] || seen[s]) continue;
  let sp = 0; stack[sp++] = s; seen[s] = 1;
  let n = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
  while (sp) {
    const c = stack[--sp], cx = c % w, cy = (c / w) | 0;
    n++; sx += cx; sy += cy;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (mask[ni] && !seen[ni]) { seen[ni] = 1; stack[sp++] = ni; }
    }
  }
  if (n > 400) comps.push({ n, cx: sx / n, cy: sy / n, x0, y0, x1, y1 });
}
comps.sort((a, b) => b.n - a.n);
for (const c of comps.slice(0, 8)) {
  console.log(`px=${c.n}\tcenter=(${c.cx.toFixed(0)},${c.cy.toFixed(0)})\tnorm=(${(c.cx/w).toFixed(4)},${(c.cy/h).toFixed(4)})\tbox=${c.x1-c.x0+1}x${c.y1-c.y0+1}`);
}
