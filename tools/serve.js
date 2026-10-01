/* Same-origin site + birthday wish inbox. Node.js >= 18; no packages required. */
'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_DATA = path.join(ROOT, '.private');
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg',
  '.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const MAX_BODY = 16 * 1024;

function json(res, code, body) {
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
function problem(status, message) { return Object.assign(new Error(message), {status}); }
function bodyOf(req) {
  return new Promise((resolve,reject) => {
    let size=0, tooLarge=false;
    const chunks=[];
    req.on('data',chunk => {
      size+=chunk.length;
      if(size>MAX_BODY) {
        if(!tooLarge) { tooLarge=true;chunks.length=0;reject(problem(413,'Nội dung quá dài.')); }
      } else if(!tooLarge) chunks.push(chunk);
    });
    req.on('end',() => {
      if(tooLarge) return;
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch(e) { reject(problem(400,'Dữ liệu JSON chưa đúng định dạng.')); }
    });
    req.on('error',reject);
    req.on('aborted',()=>reject(problem(400,'Yêu cầu bị gián đoạn.')));
  });
}
function validate(data) {
  if(!data || Array.isArray(data) || typeof data!=='object' ||
    typeof data.name!=='string' || typeof data.wish!=='string' || typeof data.requestId!=='string') {
    throw problem(400,'Cần có tên, điều ước và mã lá thư.');
  }
  const name=data.name.trim(), wish=data.wish.trim(), requestId=data.requestId;
  if(!name || name.length>80 || !wish || wish.length>2000 || !/^[a-zA-Z0-9_-]{10,100}$/.test(requestId) ||
    /[\u0000-\u001f\u007f]/.test(name) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(wish)) {
    throw problem(400,'Tên tối đa 80 ký tự; điều ước từ 1 đến 2000 ký tự.');
  }
  return {name,wish,requestId};
}

async function createServer(options={}) {
  const root=path.resolve(options.root || ROOT);
  const dataDir=path.resolve(options.dataDir || process.env.WISH_DATA_DIR || DEFAULT_DATA);
  const inbox=path.join(dataDir,'wishes.jsonl');
  const records=new Map(), rate=new Map();
  let queue=Promise.resolve();
  try {
    const stored=await fs.readFile(inbox,'utf8');
    for(const line of stored.split('\n').filter(Boolean)) {
      const row=JSON.parse(line);
      if(!row.id || !row.createdAt) throw new Error('Invalid saved wish record');
      validate(row);
      records.set(row.requestId,row);
    }
  } catch(error) { if(error.code!=='ENOENT') throw new Error('Wish inbox needs attention before startup: '+error.message); }

  async function save(input, client) {
    // Serialize duplicate checks and durable appends. Retries never add a second wish.
    const action=queue.then(async()=>{
      const existing=records.get(input.requestId);
      if(existing) {
        if(existing.name!==input.name || existing.wish!==input.wish) throw problem(409,'Mã lá thư đã được dùng cho nội dung khác.');
        return {record:existing,duplicate:true};
      }
      const now=Date.now();
      for(const [key,value] of rate) if(value.until<=now) rate.delete(key);
      const limit=rate.get(client) || {count:0,until:now+10*60*1000};
      if(limit.count>=20 || (rate.size>=5000 && !rate.has(client))) throw problem(429,'Hãy chờ một chút trước khi gửi thêm.');
      limit.count++;rate.set(client,limit);
      const record={id:randomUUID(),createdAt:new Date().toISOString(),...input};
      await fs.mkdir(dataDir,{recursive:true,mode:0o700});
      const file=await fs.open(inbox,'a',0o600);
      try { await file.writeFile(JSON.stringify(record)+'\n','utf8');await file.sync(); }
      finally { await file.close(); }
      records.set(input.requestId,record);
      return {record,duplicate:false};
    });
    queue=action.catch(()=>{});
    return action;
  }

  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    try {
      let pathname;
      try { pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
      catch(e) { throw problem(400,'Đường dẫn chưa đúng.'); }
      if(pathname==='/api/health' && req.method==='GET') return json(res,200,{ok:true});
      if(pathname==='/api/memories' && req.method==='GET') {
        const files=await Promise.all(Array.from({length:10},async(_,i)=>{
          try { return (await fs.stat(path.join(root,`${i+1}.jpg`))).isFile()?i+1:null; }
          catch(e) { if(e.code!=='ENOENT') throw e;return null; }
        }));
        return json(res,200,{available:files.filter(Boolean),total:10});
      }
      if(pathname==='/api/wishes') {
        // No public inbox/read endpoint: the owner reads the file on the server.
        if(req.method!=='POST') {res.setHeader('Allow','POST');return json(res,405,{ok:false,error:'Chỉ nhận thư bằng POST.'});}
        if((req.headers['content-type']||'').split(';')[0].trim()!=='application/json') throw problem(415,'Cần gửi application/json.');
        const origin=req.headers.origin;
        if(origin) {
          let originURL;try {originURL=new URL(origin);} catch(e) {throw problem(403,'Nguồn gửi chưa đúng.');}
          if(!['http:','https:'].includes(originURL.protocol) || originURL.host!==req.headers.host) throw problem(403,'Nguồn gửi chưa đúng.');
        }
        if(req.headers['sec-fetch-site']==='cross-site') throw problem(403,'Nguồn gửi chưa đúng.');
        if(+(req.headers['content-length']||0)>MAX_BODY) {req.resume();throw problem(413,'Nội dung quá dài.');}
        const input=validate(await bodyOf(req));
        const {record,duplicate}=await save(input,req.socket.remoteAddress || 'local');
        return json(res,duplicate?200:201,{ok:true,id:record.id,createdAt:record.createdAt});
      }
      if(!['GET','HEAD'].includes(req.method)) {res.setHeader('Allow','GET, HEAD');throw problem(405,'Phương thức chưa được hỗ trợ.');}
      if(pathname==='/') pathname='/index.html';
      // Explicit public files only. Wishes, tooling, logs and configuration stay private.
      const publicFile=pathname==='/index.html' || /^\/(?:[1-9]|10)\.jpg$/.test(pathname) ||
        /^\/(?:css|js|assets)\/[a-zA-Z0-9_./-]+\.(?:js|css|json|png|jpg|svg)$/.test(pathname);
      if(!publicFile || pathname.split('/').some(p=>p.startsWith('.') || p.includes('\\'))) throw problem(404,'Không tìm thấy trang.');
      const file=path.resolve(root,'.'+pathname);
      const real=await fs.realpath(file);
      const relative=path.relative(root,real);
      if(relative.startsWith('..') || path.isAbsolute(relative)) throw problem(404,'Không tìm thấy trang.');
      const dataRelative=path.relative(dataDir,real);
      if(!dataRelative.startsWith('..') && !path.isAbsolute(dataRelative)) throw problem(404,'Không tìm thấy trang.');
      const buffer=await fs.readFile(real);
      res.writeHead(200,{'Content-Type':TYPES[path.extname(real).toLowerCase()]||'application/octet-stream',
        'Content-Length':buffer.length,'Cache-Control':'no-cache'});
      res.end(req.method==='HEAD'?undefined:buffer);
    } catch(error) {
      if(res.headersSent) return res.end();
      const status=error.status || (['ENOENT','EISDIR','ENOTDIR'].includes(error.code)?404:500);
      if(status===500) console.error('Request failed:',error.code || error.message);
      json(res,status,{ok:false,error:status===500?'Chưa lưu được lá thư. Hãy thử lại.':error.message});
    }
  });
  server.requestTimeout=15000;
  server.headersTimeout=10000;
  server.keepAliveTimeout=5000;
  return server;
}

if(require.main===module) {
  const port=Number(process.argv[2] || process.env.PORT || 8123), host=process.env.HOST || '127.0.0.1';
  createServer().then(server=>{
    server.on('error',error=>{console.error(error.message);process.exitCode=1;});
    server.listen(port,host,()=>{
      console.log(`Lâu đài phép thuật: http://${host}:${port}/`);
      console.log(`Chương sinh nhật: http://${host}:${port}/?chapter=birthday`);
      console.log('Đọc điều ước trên server: node tools/read-wishes.js');
      console.log('Theo dõi thư mới trực tiếp: node tools/read-wishes.js --watch');
    });
    // Let in-flight fsync/receipts finish before a normal service restart.
    const shutdown=()=>{server.close(error=>{if(error){console.error(error.message);process.exitCode=1;}});};
    process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
  }).catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={createServer,DEFAULT_DATA};
