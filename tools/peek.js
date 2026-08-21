/* Fast loop for tuning the mosaic: boot, answer the console, jump
   straight to the finished picture, screenshot it at full density. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9334;
const OUT = path.join(__dirname, '..', '.shots');
const URL_ = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const W = +(process.argv[2] || 1440), H = +(process.argv[3] || 900);
const TAG = process.argv[4] || 'peek';

fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-peek-'));
const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=' + W + ',' + H, '--hide-scrollbars', '--mute-audio',
  'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let wsUrl;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const p = list.find(t => t.type === 'page');
      if (p) wsUrl = p.webSocketDebuggerUrl;
    } catch (e) { /* wait */ }
    if (!wsUrl) await sleep(250);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));

  let id = 0; const pending = new Map(); const problems = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id); pending.delete(m.id);
      return m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      problems.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      problems.push('ERROR: ' + m.params.args.map(a => a.description || a.value).join(' '));
    }
  });
  const send = (method, params) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  const evaluate = async e => {
    const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async n => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(r.data, 'base64'));
    console.log('  shot ->', n + '.png');
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: URL_ });
  await sleep(1200);
  await evaluate('window.__mknodegrade = true');

  await evaluate(`new Promise(res => { const t0=Date.now(); (function w(){
    const i=document.querySelector('.tinput');
    if (i && !i.disabled) return res(1);
    if (Date.now()-t0>25000) return res(0);
    setTimeout(w,100); })(); })`);

  await evaluate(`(()=>{const i=document.querySelector('.tinput');
    i.value='Minh Th\\u01B0';
    i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));})()`);
  // wait for the show to actually begin, otherwise the skip lands
  // before the director starts and gets overwritten
  await evaluate(`new Promise(res => { const t0=Date.now(); (function w(){
    if (document.body.classList.contains('playing')) return res(1);
    if (Date.now()-t0>25000) return res(0);
    setTimeout(w,100); })(); })`);
  await sleep(900);
  await evaluate("document.getElementById('btn-skip').click()");
  if (process.env.MK_ZOOM) {
    await evaluate("document.getElementById('btn-zoom').click()");
    await sleep(4500);
    await shot(TAG + '-fit');
    await evaluate("document.getElementById('vw-one').click()");
    await sleep(900);
    await shot(TAG + '-1to1');
    console.log('  viewer:', await evaluate("document.querySelector('.vw-meta').textContent"));
  }
  const marks = (process.env.MK_MARKS || '4000').split(',').map(Number);
  let acc = 0;
  for (let i = 0; i < marks.length; i++) {
    await sleep(marks[i] - acc); acc = marks[i];
    await shot(TAG + '-' + i);
  }
  // the save button must produce a real PNG: proves the canvas is not tainted
  console.log('  export:', await evaluate("(()=>{try{const c=__mkbake();return 'ok len='+c.length;}catch(e){return 'TAINTED: '+e.message}})()"));
  console.log('  state:', await evaluate('JSON.stringify(__mkdebug())'));

  // crop the picture itself out for a close look
  const box = await evaluate(`JSON.stringify((()=>{const s=__mkbox();return s;})())`);
  console.log('  box:', box);

  if (problems.length) { console.log('problems:'); problems.forEach(p => console.log('  ' + p)); }
  ws.close(); proc.kill();
  setTimeout(() => process.exit(0), 250);
})().catch(e => { console.error('FAILED:', e.message); try { proc.kill(); } catch (_) {} process.exit(2); });
