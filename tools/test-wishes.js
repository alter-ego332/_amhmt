'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {createServer} = require('./serve');
const {readWishes} = require('./read-wishes');
const {spawn} = require('node:child_process');
const root=path.resolve(__dirname,'..'), testRoot=path.join(root,'.test-data');

test('Birthday wish inbox',async t=>{
  await fs.mkdir(testRoot,{recursive:true});
  const dataDir=await fs.mkdtemp(path.join(testRoot,'api-'));
  let server,url;
  async function boot() {
    server=await createServer({dataDir});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    url=`http://127.0.0.1:${server.address().port}`;
  }
  async function close() {await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
  const post=(body,headers={})=>fetch(url+'/api/wishes',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const sample={requestId:randomUUID(),name:'Kiểm thử',wish:'Mong một năm bình an.\nVà thật nhiều niềm vui ✧'};
  let saved;
  try {
    await boot();
    await t.test('serves the new chapter and its local assets',async()=>{
      for(const asset of ['/','/js/birthday.js','/js/birthday-space.js','/js/birthday-sky.js','/css/birthday.css','/1.jpg','/8.jpg','/10.jpg']) {
        const response=await fetch(url+asset);assert.equal(response.status,200,asset);await response.arrayBuffer();
      }
    });
    await t.test('reports exactly ten photos with the renamed eighth photo',async()=>{
      const body=await(await fetch(url+'/api/memories')).json();
      assert.equal(body.total,10);
      const expected=[];
      for(let i=1;i<=10;i++) {await fs.access(path.join(root,`${i}.jpg`));expected.push(i);}
      assert.deepEqual(body.available,expected);
      assert.equal(await fs.access(path.join(root,'11.jpg')).then(()=>true,()=>false),false);
    });
    await t.test('validates whitespace, length, shape and content type',async()=>{
      for(const body of [{...sample,wish:'   '},{...sample,name:' '},{...sample,wish:'a'.repeat(2001)},[],{}]) {
        const response=await post(body);assert.equal(response.status,400);await response.text();
      }
      const response=await post(sample,{'Content-Type':'text/plain'});assert.equal(response.status,415);await response.text();
    });
    await t.test('writes Unicode to disk before confirming success',async()=>{
      const response=await post(sample);assert.equal(response.status,201);saved=await response.json();assert.equal(saved.ok,true);
      const lines=(await fs.readFile(path.join(dataDir,'wishes.jsonl'),'utf8')).trim().split('\n');
      assert.equal(lines.length,1);const record=JSON.parse(lines[0]);assert.equal(record.wish,sample.wish);assert.equal(record.id,saved.id);
    });
    await t.test('concurrent retries keep exactly one copy',async()=>{
      const results=await Promise.all(Array.from({length:5},()=>post(sample).then(r=>r.json())));
      results.forEach(result=>assert.equal(result.id,saved.id));
      assert.equal((await fs.readFile(path.join(dataDir,'wishes.jsonl'),'utf8')).trim().split('\n').length,1);
      const response=await post({...sample,wish:'Different letter'});assert.equal(response.status,409);await response.text();
    });
    await t.test('wish inbox has no public read endpoint',async()=>{
      const response=await fetch(url+'/api/wishes');assert.equal(response.status,405);await response.text();
      const privateResponse=await fetch(url+'/.private/wishes.jsonl');assert.equal(privateResponse.status,404);await privateResponse.text();
    });
    await t.test('a storage failure never produces a success receipt',async()=>{
      const blockedDir=path.join(dataDir,'blocked-inbox');
      const blockedServer=await createServer({dataDir:blockedDir});
      // A file in place of the destination folder makes a real disk write fail.
      await fs.writeFile(blockedDir,'storage failure fixture','utf8');
      await new Promise(resolve=>blockedServer.listen(0,'127.0.0.1',resolve));
      try {
        const response=await fetch(`http://127.0.0.1:${blockedServer.address().port}/api/wishes`,{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...sample,requestId:randomUUID()})
        });
        assert.equal(response.status,500);
        const receipt=await response.json();assert.equal(receipt.ok,false);assert.equal(receipt.id,undefined);
      } finally {
        await new Promise(resolve=>{blockedServer.close(resolve);blockedServer.closeAllConnections();});
      }
    });
    await close();await boot();
    await t.test('survives a server restart with the same receipt',async()=>{
      const response=await post(sample);assert.equal(response.status,200);assert.equal((await response.json()).id,saved.id);
    });
    await t.test('owner can follow incoming wishes live without a public inbox',async()=>{
      const child=spawn(process.execPath,['tools/read-wishes.js','--watch','--json'],{
        cwd:root,env:{...process.env,WISH_DATA_DIR:dataDir},windowsHide:true,stdio:['ignore','pipe','pipe']});
      let output='',errors='';child.stdout.on('data',b=>{output+=b;});child.stderr.on('data',b=>{errors+=b;});
      async function until(fn) {const end=Date.now()+5000;while(!fn()){assert.ok(Date.now()<end,'live inbox output');await new Promise(r=>setTimeout(r,50));}}
      try {
        await until(()=>output.includes(sample.requestId));
        const next={requestId:randomUUID(),name:'Kiểm thử trực tiếp',wish:'Một lời chúc mới ✧'};
        await post(next).then(r=>r.text());await until(()=>output.includes(next.requestId));
        await post(next).then(r=>r.text());await new Promise(r=>setTimeout(r,700));
        assert.equal(output.split('\n').filter(line=>line.includes(next.requestId)).length,1);
        assert.equal(readWishes(path.join(dataDir,'wishes.jsonl')).length,2);assert.equal(errors,'');
      } finally {child.kill();await new Promise(resolve=>child.exitCode!==null?resolve():child.once('exit',resolve));}
    });
  } finally {
    if(server) await close();
    const relative=path.relative(testRoot,path.resolve(dataDir));
    assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative));
    await fs.rm(dataDir,{recursive:true,force:true});
  }
});
