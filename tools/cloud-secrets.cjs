/* Creates owner-only keys locally, then sends them on stdin to Cloudflare's official CLI. */
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {randomBytes} = require('node:crypto');
const {spawn, execFileSync} = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
async function key(file) {
  const target = path.join(ROOT, '.private', file);
  try { await fs.writeFile(target, randomBytes(32).toString('hex') + '\n', {flag: 'wx', mode: 0o600}); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  if (process.platform === 'win32') {
    const identity = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], {encoding: 'utf8', windowsHide: true});
    const sid = identity.match(/S-1-[0-9-]+/)?.[0];
    if (!sid) throw new Error('Could not identify the local owner for key permissions.');
    execFileSync('icacls.exe', [target, '/inheritance:r', '/grant:r', `*${sid}:(F)`, '*S-1-5-18:(F)'], {windowsHide: true, stdio: 'pipe'});
  } else await fs.chmod(target, 0o600);
  const value = (await fs.readFile(target, 'utf8')).trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error('Invalid local key file: ' + file);
  return value;
}
(async () => {
  await fs.mkdir(path.join(ROOT, '.private'), {recursive: true, mode: 0o700});
  const secrets = {ADMIN_TOKEN: await key('online-admin-token.txt'), RATE_SALT: await key('online-rate-salt.txt')};
  const child = spawn(process.execPath, [path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'secret', 'bulk', '--config', 'backend/wrangler.jsonc'], {
    cwd: ROOT, env: {...process.env, WRANGLER_SEND_METRICS: 'false'}, stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true,
  });
  child.stdin.end(JSON.stringify(secrets));
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => {
    if (code !== 0) { process.exitCode = code || 1; return; }
    console.log('Private admin key: ' + path.join(ROOT, '.private/online-admin-token.txt'));
    console.log('Keys remain outside Git and are not printed.');
  });
})().catch(error => { console.error(error.message); process.exitCode = 1; });
