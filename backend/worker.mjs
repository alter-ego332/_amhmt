import adminHTML from './admin.html';
import adminCSS from './admin.css';
import adminJS from './admin.js';

const MAX_BODY = 16 * 1024;
const encoder = new TextEncoder();
const security = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const fail = (status, message) => Object.assign(new Error(message), {status});
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: {...security, 'Content-Type': 'application/json; charset=utf-8', ...headers},
  });
}
function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  return origin && (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(origin) ? origin : null;
}
function cors(request, env) {
  const origin = allowedOrigin(request, env);
  return origin ? {'Access-Control-Allow-Origin': origin, 'Vary': 'Origin'} : {'Vary': 'Origin'};
}
function checkWriteOrigin(request, env) {
  if (request.headers.has('Origin') && !allowedOrigin(request, env)) throw fail(403, 'Nguồn gửi chưa được cấu hình.');
}
async function readInput(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw fail(415, 'Cần gửi nội dung JSON.');
  }
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) throw fail(413, 'Nội dung quá dài.');
  if (!request.body) throw fail(400, 'Thiếu nội dung lá thư.');
  const reader = request.body.getReader(), chunks = [];
  let length = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY) { await reader.cancel(); throw fail(413, 'Nội dung quá dài.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let input;
  try { input = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); }
  catch { throw fail(400, 'Nội dung JSON chưa đúng định dạng.'); }
  if (!input || Array.isArray(input) || typeof input.name !== 'string' ||
      typeof input.wish !== 'string' || typeof input.requestId !== 'string') {
    throw fail(400, 'Cần có tên, điều ước và mã lá thư.');
  }
  const name = input.name.trim(), wish = input.wish.trim(), requestId = input.requestId;
  if (!name || name.length > 80 || !wish || wish.length > 2000 || !/^[a-zA-Z0-9_-]{10,100}$/.test(requestId) ||
      /[\u0000-\u001f\u007f]/.test(name) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(wish)) {
    throw fail(400, 'Tên tối đa 80 ký tự; điều ước từ 1 đến 2000 ký tự.');
  }
  return {name, wish, requestId};
}
function requireSecrets(env) {
  if (typeof env.ADMIN_TOKEN !== 'string' || env.ADMIN_TOKEN.length < 32 ||
      typeof env.RATE_SALT !== 'string' || env.RATE_SALT.length < 32) {
    throw fail(503, 'Hộp thư đang được thiết lập. Hãy thử lại sau.');
  }
}
async function privateBucket(ip, salt, window) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(salt), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${window}:${ip}`));
  return Array.from(new Uint8Array(signature), n => n.toString(16).padStart(2, '0')).join('');
}
async function consume(db, bucket, window, limit) {
  const row = await db.prepare(`INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count`)
    .bind(bucket, window, limit).first();
  if (!row) throw fail(429, 'Hộp thư vừa nhận nhiều yêu cầu. Hãy giữ lá thư và thử lại sau nhé.');
}
async function limitWrites(request, env, db) {
  const now = Math.floor(Date.now() / 1000), window = Math.floor(now / 600) * 600;
  const day = Math.floor(now / 86400) * 86400;
  // CF-Connecting-IP is set by Cloudflare, unlike client-controlled forwarding headers.
  const bucket = await privateBucket(request.headers.get('CF-Connecting-IP') || 'local', env.RATE_SALT, window);
  await db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 86400).run();
  await consume(db, `ip:${window}:${bucket}`, window, 20);
  await consume(db, `day:${day}`, day, 1000);
}
function receipt(row, input, duplicate, headers) {
  if (row.name !== input.name || row.wish !== input.wish) throw fail(409, 'Mã lá thư đã được dùng cho nội dung khác.');
  return json({ok: true, id: row.id, createdAt: row.created_at, duplicate}, duplicate ? 200 : 201, headers);
}
async function saveWish(request, env) {
  checkWriteOrigin(request, env);
  requireSecrets(env);
  const input = await readInput(request), headers = cors(request, env);
  // Explicitly start at the primary; receipts follow a committed D1 write.
  const db = env.DB.withSession('first-primary');
  const find = () => db.prepare('SELECT id, name, wish, created_at FROM wishes WHERE request_id = ?').bind(input.requestId).first();
  const existing = await find();
  if (existing) return receipt(existing, input, true, headers);
  await limitWrites(request, env, db);
  const result = await db.prepare(`INSERT INTO wishes (id, request_id, name, wish, created_at)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING`)
    .bind(crypto.randomUUID(), input.requestId, input.name, input.wish, new Date().toISOString()).run();
  const saved = await find();
  if (!saved) throw fail(503, 'Lá thư chưa được xác nhận đã lưu.');
  return receipt(saved, input, !result.meta.changes, headers);
}
async function checkAdmin(request, env) {
  requireSecrets(env);
  const auth = request.headers.get('Authorization') || '';
  const supplied = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!supplied || supplied.length > 256) throw fail(401, 'Khóa truy cập chưa đúng.');
  const [a, b] = await Promise.all([supplied, env.ADMIN_TOKEN].map(s => crypto.subtle.digest('SHA-256', encoder.encode(s))));
  // Cloudflare's timing-safe comparison; neither the token nor wishes are logged.
  if (!crypto.subtle.timingSafeEqual(a, b)) throw fail(401, 'Khóa truy cập chưa đúng.');
}
async function listWishes(request, env, url) {
  if (request.headers.has('Origin') && request.headers.get('Origin') !== url.origin) throw fail(403, 'Chỉ mở hộp thư từ trang quản trị.');
  await checkAdmin(request, env);
  const raw = url.searchParams.get('before');
  if (raw !== null && (!/^[1-9]\d{0,14}$/.test(raw) || !Number.isSafeInteger(Number(raw)))) throw fail(400, 'Mốc thư chưa hợp lệ.');
  const before = raw === null ? Number.MAX_SAFE_INTEGER : Number(raw);
  const {results} = await env.DB.withSession('first-primary').prepare(`SELECT seq, id, name, wish, created_at AS createdAt
    FROM wishes WHERE seq < ? ORDER BY seq DESC LIMIT 51`).bind(before).all();
  const items = results.slice(0, 50);
  return json({ok: true, items, next: results.length > 50 ? items.at(-1).seq : null});
}
const adminAssets = new Map([
  ['/admin', [adminHTML, 'text/html; charset=utf-8']],
  ['/admin/', [adminHTML, 'text/html; charset=utf-8']],
  ['/admin.css', [adminCSS, 'text/css; charset=utf-8']],
  ['/admin.js', [adminJS, 'text/javascript; charset=utf-8']],
]);
export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    try {
      if (request.method === 'GET' && adminAssets.has(path)) {
        const [body, type] = adminAssets.get(path);
        return new Response(body, {headers: {...security, 'Content-Type': type}});
      }
      if (path === '/api/wishes' && request.method === 'OPTIONS') {
        if (!allowedOrigin(request, env) || request.headers.get('Access-Control-Request-Method') !== 'POST') throw fail(403, 'Nguồn gửi chưa được cấu hình.');
        return new Response(null, {status: 204, headers: {...security, ...cors(request, env),
          'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600'}});
      }
      if (path === '/api/wishes' && request.method === 'POST') return await saveWish(request, env);
      if (path === '/api/admin/wishes' && request.method === 'GET') return await listWishes(request, env, url);
      if (path === '/api/health' && request.method === 'GET') {
        requireSecrets(env);
        await env.DB.prepare('SELECT id FROM wishes LIMIT 0').all();
        return json({ok: true});
      }
      return json({ok: false, error: 'Không tìm thấy trang.'}, 404);
    } catch (error) {
      const status = error.status || 503;
      const headers = path === '/api/wishes' ? cors(request, env) : {};
      if (status === 429) headers['Retry-After'] = '600';
      if (status === 401) headers['WWW-Authenticate'] = 'Bearer';
      return json({ok: false, error: error.status ? error.message : 'Hộp thư tạm gián đoạn. Nội dung chưa được xác nhận đã lưu; hãy thử lại sau.'}, status, headers);
    }
  },
};
