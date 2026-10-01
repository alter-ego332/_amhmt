/* Real local Cloudflare runtime + isolated D1, never the online/private inbox. Node >=22. */
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:net';
import {randomUUID} from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js');
const tempRoot = path.join(ROOT, '.test-data');
await fs.mkdir(tempRoot, {recursive: true});
const temp = await fs.mkdtemp(path.join(tempRoot, 'cloud-'));
const config = path.join(temp, 'wrangler.json');
const persist = path.join(temp, 'state');
const origin = 'https://alter-ego332.github.io';
const token = 'test-only-admin-' + randomUUID();
const settings = JSON.parse(await fs.readFile(path.join(ROOT, 'backend/wrangler.jsonc'), 'utf8'));
settings.name = 'amhmt-wishes-local-test';
settings.main = path.join(ROOT, 'backend/worker.mjs');
settings.vars = {...settings.vars, ADMIN_TOKEN: token, RATE_SALT: 'test-only-salt-' + randomUUID()};
settings.d1_databases[0].database_id = '11111111-1111-1111-1111-111111111111';
settings.d1_databases[0].database_name = 'amhmt-local-test';
settings.d1_databases[0].migrations_dir = path.join(ROOT, 'backend/migrations');
await fs.writeFile(config, JSON.stringify(settings));
const env = {...process.env, WRANGLER_SEND_METRICS: 'false', CI: 'true'};
let worker, log = '';
function command(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args, '--config', config], {cwd: ROOT, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
    let output = '';
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve(output) : reject(new Error(output)));
  });
}
async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
const port = await freePort(), base = 'http://127.0.0.1:' + port;
async function start() {
  log = '';
  worker = spawn(process.execPath, [cli, 'dev', '--config', config, '--local', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--persist-to', persist, '--show-interactive-dev-session=false'], {cwd: ROOT, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
  worker.stdout.on('data', b => { log = (log + b).slice(-16000); });
  worker.stderr.on('data', b => { log = (log + b).slice(-16000); });
  for (let attempt = 0; attempt < 150; attempt++) {
    if (worker.exitCode !== null) throw new Error('Worker stopped: ' + log);
    try { if ((await fetch(base + '/api/health', {signal: AbortSignal.timeout(700)})).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Worker startup timed out: ' + log);
}
async function stop() {
  if (!worker || worker.exitCode !== null) return;
  if (process.platform === 'win32') {
    await new Promise(resolve => {
      const killer = spawn('taskkill.exe', ['/PID', String(worker.pid), '/T', '/F'], {windowsHide: true, stdio: 'ignore'});
      killer.once('exit', resolve); killer.once('error', resolve);
    });
  } else worker.kill('SIGTERM');
  await new Promise(resolve => setTimeout(resolve, 600));
  worker = null;
}
const input = (extra = {}) => ({requestId: randomUUID(), name: 'Minh Thư · kiểm thử', wish: 'Mong mọi người bình an.\nMột điều ước có dấu ✧', ...extra});
const post = (body, headers = {}) => fetch(base + '/api/wishes', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin, ...headers}, body: JSON.stringify(body)});
const admin = (query = '') => fetch(base + '/api/admin/wishes' + query, {headers: {Authorization: 'Bearer ' + token}});
try {
  await command(['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persist]);
  await start();
  assert.deepEqual(await (await fetch(base + '/api/health')).json(), {ok: true});
  let res = await fetch(base + '/api/wishes', {method: 'OPTIONS', headers: {Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'}});
  assert.equal(res.status, 204); assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
  res = await post(input(), {Origin: 'https://unrelated.example'});
  assert.equal(res.status, 403); assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await post(input(), {Origin: origin + '.unrelated.example'})).status, 403);
  assert.equal((await fetch(base + '/api/wishes', {method: 'OPTIONS', headers: {Origin: origin, 'Access-Control-Request-Method': 'GET'}})).status, 403);
  console.log('PASS exact-origin CORS + preflight');

  for (const bad of [null, [], {}, input({wish: '  '}), input({name: 'x'.repeat(81)}), input({wish: 'x'.repeat(2001)}), input({requestId: 'short'}), input({name: 'A\u0000B'})]) {
    assert.equal((await post(bad)).status, 400);
  }
  assert.equal((await post(input(), {'Content-Type': 'text/plain'})).status, 415);
  assert.equal((await post(input({wish: 'x'.repeat(17000)}))).status, 413);
  assert.equal((await fetch(base + '/api/wishes', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{bad'})).status, 400);
  console.log('PASS input validation, JSON and body limits');

  const first = input(); res = await post(first);
  assert.equal(res.status, 201); assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
  const receipt = await res.json(); assert.ok(receipt.ok && receipt.id && receipt.createdAt);
  const repeat = await post(first); assert.equal(repeat.status, 200); assert.equal((await repeat.json()).id, receipt.id);
  assert.equal((await post({...first, wish: 'A different wish'})).status, 409);
  const parallel = input();
  const receipts = await Promise.all(Array.from({length: 8}, async () => (await post(parallel)).json()));
  assert.ok(receipts.every(r => r.ok)); assert.equal(new Set(receipts.map(r => r.id)).size, 1);
  console.log('PASS committed receipts + concurrent retry deduplication');

  assert.equal((await fetch(base + '/api/wishes')).status, 404);
  assert.equal((await fetch(base + '/api/admin/wishes')).status, 401);
  assert.equal((await fetch(base + '/api/admin/wishes', {headers: {Authorization: 'Bearer wrong'}})).status, 401);
  assert.equal((await fetch(base + '/api/admin/wishes', {headers: {Authorization: 'Bearer ' + token, Origin: origin}})).status, 403);
  let inbox = await (await admin()).json(); assert.equal(inbox.items.length, 2);
  assert.equal(inbox.items.find(row => row.id === receipt.id).wish, first.wish);
  assert.equal((await admin('?before=bad')).status, 400);
  res = await admin(); assert.equal(res.headers.get('Cache-Control'), 'no-store'); assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  res = await fetch(base + '/admin'); assert.equal(res.status, 200); assert.match(res.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.ok(!(await res.text()).includes(token));
  assert.match(await (await fetch(base + '/admin.js')).text(), /body.textContent = row.wish/);
  console.log('PASS private inbox authentication, no public data, no cache, no HTML interpolation');

  await stop(); await start();
  assert.equal((await (await post(first)).json()).id, receipt.id);
  assert.equal((await (await admin()).json()).items.length, 2);
  console.log('PASS D1 durability and same receipt after restart');

  let limited = false;
  for (let i = 0; i < 25; i++) {
    res = await post(input());
    if (res.status === 429) { limited = true; assert.equal(res.headers.get('Retry-After'), '600'); break; }
    assert.equal(res.status, 201);
  }
  assert.ok(limited); assert.equal((await post(first)).status, 200);
  console.log('PASS bounded writes; saved retries work even at the rate limit');

  await stop();
  const seed = path.join(temp, 'seed.sql');
  await fs.writeFile(seed, `WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<55)
    INSERT INTO wishes(id,request_id,name,wish,created_at) SELECT 'test-seed-'||x,'test-seed-'||x,'Local fixture','Pagination fixture','2026-10-01T00:00:00.000Z' FROM n;`);
  await command(['d1', 'execute', 'DB', '--local', '--persist-to', persist, '--file', seed]);
  await start();
  const page1 = await (await admin()).json(), page2 = await (await admin('?before=' + page1.next)).json();
  assert.equal(page1.items.length, 50); assert.ok(page1.next); assert.ok(page2.items.length > 0);
  assert.equal(page2.next, null); assert.ok(!page2.items.some(r => page1.items.some(p => p.id === r.id)));
  console.log('PASS private inbox pagination without duplicates');

  const source = await fs.readFile(path.join(ROOT, 'js/wish-api.js'), 'utf8');
  for (const [hostname, expected] of [['alter-ego332.github.io', 'https://unit.example/api/wishes'], ['127.0.0.1', 'api/wishes'], ['localhost', 'api/wishes']]) {
    const MK = {SiteConfig: {wishApiOrigin: 'https://unit.example'}};
    vm.runInNewContext(source, {window: {MK}, MK, URL, location: {hostname}});
    assert.equal(MK.WishAPI.endpoint, expected);
  }
  const MK = {SiteConfig: {wishApiOrigin: 'http://unit.example'}};
  assert.throws(() => vm.runInNewContext(source, {window: {MK}, MK, URL, location: {hostname: 'alter-ego332.github.io'}}), /HTTPS/);
  console.log('PASS GitHub Pages remote endpoint, localhost isolation, HTTPS-only config');
  console.log('ALL CLOUD TESTS PASSED (isolated local D1; no production wishes touched).');
} finally {
  await stop();
  // Checked absolute target must be a child of this repository's test root.
  const relative = path.relative(tempRoot, temp);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unexpected test cleanup path');
  await fs.rm(temp, {recursive: true, force: true, maxRetries: 5, retryDelay: 500});
}
