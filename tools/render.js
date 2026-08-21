/* Screenshot any local html file in headless Edge.
   usage: node tools/render.js <file.html> [outName] [width] [height] [waitMs] */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9336;
const file = process.argv[2];
const out = process.argv[3] || 'render';
const W = +(process.argv[4] || 1200);
const H = +(process.argv[5] || 760);
const WAIT = +(process.argv[6] || 1400);
const URL_ = 'file:///' + path.resolve(file).split(path.sep).join('/');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-r-'));
const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=' + W + ',' + H, '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let wsUrl;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const p = list.find(t => t.type === 'page');
      if (p) wsUrl = p.webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    if (!wsUrl) await sleep(250);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));

  let id = 0;
  const pending = new Map();
  const errs = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { res } = pending.get(m.id); pending.delete(m.id); return res(m.result); }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errs.push((d.exception && d.exception.description) || d.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errs.push('console: ' + m.params.args.map(a => a.description || a.value).join(' '));
    }
  });
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, { res });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: URL_ });
  await sleep(WAIT);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.join(__dirname, '..', '.shots'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', '.shots', out + '.png'), Buffer.from(shot.data, 'base64'));
  console.log('wrote .shots/' + out + '.png');
  if (errs.length) { console.log('errors:'); errs.forEach(e => console.log('  ' + e)); }

  ws.close(); proc.kill();
  setTimeout(() => process.exit(errs.length ? 1 : 0), 200);
})().catch(e => {
  console.error('FAILED:', e.message);
  try { proc.kill(); } catch (_) { /* already gone */ }
  process.exit(2);
});
