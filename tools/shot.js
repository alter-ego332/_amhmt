/* Drive the page in headless Edge over CDP: capture screenshots at
   each beat of the show and surface any console error / exception. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const OUT = path.join(__dirname, '..', '.shots');
const URL_ = process.env.MK_URL || ('file:///' + path.join(__dirname, '..', 'index.html').split(path.sep).join('/'));

fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-edge-'));

const args = [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=1440,900', '--hide-scrollbars', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required',
  'about:blank',
];

const proc = spawn(EDGE, args, { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const list = await r.json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('devtools never came up');
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  const problems = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(JSON.stringify(msg.error)));
      else res(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      problems.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text)
        + ' @' + (d.url || '') + ':' + d.lineNumber);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      problems.push(msg.params.type.toUpperCase() + ': '
        + msg.params.args.map(a => a.description || a.value).join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      problems.push('LOG: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    }
  });
  const send = (method, params) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  return { send, problems };
}

(async () => {
  const wsUrl = await getWs();
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const { send, problems } = cdp(ws);

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', {
      expression: expr, awaitPromise: true, returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result.value;
  };

  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64'));
    console.log('  shot ->', name + '.png');
  };

  await send('Page.navigate', { url: URL_ });
  await sleep(2500);

  console.log('[1] waiting for console prompt to accept input...');
  await evaluate(`new Promise(res => {
    const t0 = Date.now();
    (function w(){
      const i = document.querySelector('.tinput');
      if (i && !i.disabled) return res('ready ' + (Date.now()-t0) + 'ms');
      if (Date.now()-t0 > 25000) return res('TIMEOUT');
      setTimeout(w, 120);
    })();
  })`).then(v => console.log('   ', v));
  await shot('01-console');

  console.log('[2] submitting a wrong name...');
  await evaluate(`(() => {
    const i = document.querySelector('.tinput');
    i.value = 'lan anh';
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return true;
  })()`);
  await sleep(2600);
  await shot('02-wrong');

  console.log('[3] asset build status...');
  console.log('   ', await evaluate(`JSON.stringify({
    frames: MK.Kitty.frameCount(),
    clips: MK.Kitty.clipNames(),
  })`));

  console.log('[4] submitting the right name...');
  await evaluate(`(() => {
    const i = document.querySelector('.tinput');
    i.value = 'Minh Th\\u01B0';
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return true;
  })()`);
  await sleep(3200);
  await shot('03-accepted');

  // follow the show by watching its own state machine instead of guessing
  const seen = new Set();
  const t0 = Date.now();
  let idx = 4;
  while (Date.now() - t0 < 220000) {
    const st = await evaluate('JSON.stringify(window.__mkdebug ? __mkdebug() : {})');
    const d = JSON.parse(st);
    const key = d.after ? 'after' : (d.credits ? 'credits' : (d.ended ? 'ended' : (d.sky > 0.5 ? 'sky' : (d.finale ? 'finale' : d.phase))));
    if (key && !seen.has(key)) {
      seen.add(key);
      await sleep(key === 'credits' ? 6000 : key === 'assemble' ? 700 : 350);
      await shot(String(idx++).padStart(2, '0') + '-' + key);
    }
    if (d.after) break;
    await sleep(200);
  }
  console.log('   phases seen:', [...seen].join(' -> '));
  await sleep(2500);
  await shot(String(idx++).padStart(2, '0') + '-final-hold');

  await evaluate("document.getElementById('btn-compare').click()");
  await sleep(700);
  await shot('12-original-crop');
  await evaluate("document.getElementById('btn-compare').click()");
  await sleep(400);

  console.log('[5] final internal state...');
  console.log('   ', await evaluate(`(() => {
    const s = window.__mkdebug ? window.__mkdebug() : null;
    return JSON.stringify(s);
  })()`));

  console.log('\n=== problems reported by the page ===');
  if (!problems.length) console.log('  (none)');
  else problems.forEach(p => console.log('  ' + p));

  ws.close();
  proc.kill();
  setTimeout(() => process.exit(problems.length ? 1 : 0), 300);
})().catch(e => {
  console.error('HARNESS FAILED:', e.message);
  try { proc.kill(); } catch (_) {}
  process.exit(2);
});
