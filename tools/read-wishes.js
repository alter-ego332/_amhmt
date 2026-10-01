/* Local inbox reader. --watch prints only new letters; no public HTTP inbox. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {DEFAULT_DATA} = require('./serve');
function readWishes(file) {
  try {
    // Only complete newline-terminated records; ignore an in-flight append tail.
    const text=fs.readFileSync(file,'utf8');
    return text.slice(0,text.lastIndexOf('\n')+1).split('\n').filter(Boolean).map(line=>JSON.parse(line));
  } catch(error) {if(error.code==='ENOENT')return [];throw error;}
}
function main() {
  const file=path.join(path.resolve(process.env.WISH_DATA_DIR || DEFAULT_DATA),'wishes.jsonl');
  const watch=process.argv.includes('--watch'),json=process.argv.includes('--json'),seen=new Set();
  function refresh(initial=false) {
    try {
      const wishes=readWishes(file);
      if(json && !watch)console.log(JSON.stringify(wishes,null,2));
      else {
        if(initial && !wishes.length && !json)console.log('Chưa có điều ước nào.');
        wishes.forEach((wish,i)=>{
          if(seen.has(wish.id))return;
          if(json)console.log(JSON.stringify(wish));
          else {
            console.log(`\n✧ Điều ước ${i+1} · ${new Date(wish.createdAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}`);
            const clean=text=>String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'');
            console.log(`${clean(wish.name)}\n${clean(wish.wish)}\nMã thư: ${wish.id}`);
          }
          seen.add(wish.id);
        });
      }
    } catch(error) {console.error('Đọc hộp thư thất bại:',error.message);if(!watch)process.exitCode=1;}
  }
  refresh(true);
  if(watch) {
    if(!json)console.log('Đang chờ thư mới… Giữ terminal này mở. Nhấn Ctrl+C để dừng.');
    fs.watchFile(file,{interval:500},()=>refresh());
    const stop=()=>{fs.unwatchFile(file);process.exitCode=0;};
    process.once('SIGINT',stop);process.once('SIGTERM',stop);
  }
}
if(require.main===module)main();
module.exports={readWishes};
