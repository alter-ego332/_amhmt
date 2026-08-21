/* Load the reference text-image page and measure what it actually is:
   how many characters per line, how many lines, what font size, and
   whether each character carries its own colour. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9338;
const URL_ = process.argv[2] || 'https://share.text-image.com/49f44203da2317f2';

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-m-'));
const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=1600,1000', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let wsUrl;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const p = list.find(t => t.type === 'page');
      if (p) wsUrl = p.webSocketDebuggerUrl;
    } catch (e) { /* wait */ }
    if (!wsUrl) await sleep(250);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { res } = pending.get(m.id); pending.delete(m.id); res(m.result); }
  });
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, { res });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  const evaluate = async e => {
    const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: URL_ });
  await sleep(6000);

  const report = await evaluate(`(() => {
    const out = {};
    // find the element that holds the art: the deepest one with the most text
    let best = null, bestLen = 0;
    document.querySelectorAll('body *').forEach(el => {
      const t = el.textContent || '';
      if (t.length > bestLen && el.children.length > 20) { best = el; bestLen = t.length; }
    });
    if (!best) return { error: 'no art element found' };
    const cs = getComputedStyle(best);
    out.tag = best.tagName;
    out.fontFamily = cs.fontFamily;
    out.fontSize = cs.fontSize;
    out.lineHeight = cs.lineHeight;
    out.letterSpacing = cs.letterSpacing;
    out.totalChars = bestLen;
    out.childCount = best.children.length;
    out.rectW = Math.round(best.getBoundingClientRect().width);
    out.rectH = Math.round(best.getBoundingClientRect().height);

    // how the art is split up: one span per character? per line?
    const kids = Array.from(best.children).slice(0, 8).map(k => ({
      tag: k.tagName,
      len: (k.textContent || '').length,
      color: getComputedStyle(k).color,
    }));
    out.firstKids = kids;

    // line structure
    const text = best.innerText || best.textContent;
    const lines = text.split('\\n').filter(l => l.length > 4);
    out.lineCount = lines.length;
    out.lineLengths = lines.slice(0, 5).map(l => l.length);
    out.sample = lines.length ? lines[Math.floor(lines.length / 2)].slice(0, 90) : '';

    // count distinct colours actually in play
    const seen = new Set();
    const all = best.querySelectorAll('*');
    for (let i = 0; i < Math.min(all.length, 4000); i++) seen.add(getComputedStyle(all[i]).color);
    out.distinctColoursSampled = seen.size;
    out.elementCount = all.length;
    return out;
  })()`);

  console.log(JSON.stringify(report, null, 2));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.join(__dirname, '..', '.shots'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', '.shots', 'reference.png'), Buffer.from(shot.data, 'base64'));
  console.log('screenshot -> .shots/reference.png');

  ws.close(); proc.kill();
  setTimeout(() => process.exit(0), 200);
})().catch(e => {
  console.error('FAILED:', e.message);
  try { proc.kill(); } catch (_) { /* gone */ }
  process.exit(2);
});
