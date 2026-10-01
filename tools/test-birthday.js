/* Real browser regression, using the installed Edge and Node >=22. */
'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createServer} = require('./serve');
const ROOT=path.resolve(__dirname,'..'), TEST_ROOT=path.join(ROOT,'.test-data');
const EDGE=process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

(async()=>{
  await fs.mkdir(TEST_ROOT,{recursive:true});await fs.mkdir(path.join(ROOT,'.shots'),{recursive:true});
  const temp=await fs.mkdtemp(path.join(TEST_ROOT,'browser-'));
  let browser,ws,server;
  try {
    server=await createServer({dataDir:path.join(temp,'inbox')});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base=`http://127.0.0.1:${server.address().port}`;
    const profile=path.join(temp,'profile');
    browser=spawn(EDGE,['--headless=new',...(process.argv.includes('--software')?['--disable-gpu']:[]),'--no-first-run','--no-default-browser-check',
      '--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,1000',
      '--autoplay-policy=no-user-gesture-required','--mute-audio','about:blank'],{stdio:'ignore',windowsHide:true});
    let port;
    for(let i=0;i<80;i++) {
      try {port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port)break;}catch(e){}
      await sleep(150);
    }
    assert.ok(port,'Edge started');
    const pages=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
    await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
    let nextId=0;const pending=new Map(),errors=[];
    ws.addEventListener('message',event=>{
      const msg=JSON.parse(event.data);
      if(msg.id && pending.has(msg.id)) {
        const {resolve,reject,timer}=pending.get(msg.id);pending.delete(msg.id);clearTimeout(timer);
        msg.error?reject(new Error(JSON.stringify(msg.error))):resolve(msg.result);
      }
      if(msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
      if(msg.method==='Runtime.consoleAPICalled' && msg.params.type==='error') errors.push(msg.params.args.map(a=>a.value||a.description).join(' '));
      if(msg.method==='Log.entryAdded' && msg.params.entry.level==='error') errors.push(msg.params.entry.text);
    });
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++nextId,timer=setTimeout(()=>{pending.delete(id);reject(new Error('CDP timeout: '+method));},20000);
      pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
    });
    const evaluate=async(expression)=>{
      const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if(result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
      return result.result.value;
    };
    async function waitFor(expression,timeout=18000) {
      const end=Date.now()+timeout;
      while(Date.now()<end) {if(await evaluate(expression))return;await sleep(100);}
      throw new Error('Timed out: '+expression);
    }
    const click=async selector=>{
      const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
    };
    const shot=async name=>{
      const result=await send('Page.captureScreenshot',{format:'png'});
      await fs.writeFile(path.join(ROOT,'.shots',name+'.png'),Buffer.from(result.data,'base64'));
    };
    await send('Page.enable');await send('Runtime.enable');await send('Log.enable');await send('Network.enable');
    if(process.argv.includes('--frames')) {
      const report={createdAt:new Date().toISOString(),browser:await send('Browser.getVersion'),
        environment:`Headless Edge, ${process.argv.includes('--software')?'--disable-gpu':'default graphics acceleration'}. No screenshots during measurement; not a physical-device FPS guarantee.`,runs:[]};
      for(const [width,height] of [[1440,1000],[390,844]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<760});
        await send('Page.navigate',{url:base+'/?chapter=birthday&profile=frames'});
        await waitFor(`window.MK?.Birthday?.phase==='invitation'`);await sleep(2000);
        await click('#bd-spin');await waitFor(`MK.Birthday.phase==='memories'`,30000);
        await evaluate(`document.querySelectorAll('[data-memory]').forEach(e=>e.click())`);await sleep(1800);
        await click('#bd-gather');await waitFor(`MK.Birthday.phase==='meteors'`,15000);await sleep(5000);
        assert.equal(await evaluate(`MK.Birthday.sceneInfo.transition.constellations`),12);
        assert.equal(await evaluate(`MK.Birthday.sceneInfo.transition.finished`),true);
        const frames=await evaluate(`MK.Birthday.frameStats`),phases={};
        const percentile=(list,p)=>{const sorted=list.slice().sort((a,b)=>a-b);return +sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))].toFixed(2);};
        for(const phase of [...new Set(frames.map(f=>f.phase))]) {
          const list=frames.filter(f=>f.phase===phase),intervals=list.map(f=>f.interval),costs=list.map(f=>f.cost);
          phases[phase]={frames:list.length,fps:+(1000/(intervals.reduce((a,b)=>a+b,0)/list.length)).toFixed(1),
            intervalP50:percentile(intervals,.5),intervalP95:percentile(intervals,.95),intervalP99:percentile(intervals,.99),
            workP95:percentile(costs,.95),gapsOver34ms:list.filter(f=>f.interval>34).length,maxGap:percentile(intervals,1)};
        }
        report.runs.push({width,height,phases,frames});
        console.log('FRAME PROFILE',width,JSON.stringify(phases));
      }
      await fs.writeFile(path.join(ROOT,'.shots','birthday-frame-report.json'),JSON.stringify(report,null,2));
      assert.deepEqual(errors,[]);
      console.log('PASS frame analysis: .shots/birthday-frame-report.json');
      await send('Browser.close').catch(()=>{});return;
    }
    if(process.argv.includes('--layout')) {
      for(const [width,height] of [[1440,1000],[390,844],[320,740]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<760});
        await send('Page.navigate',{url:base+'/?chapter=birthday'});
        await waitFor(`window.MK?.Birthday?.phase==='invitation'`);await sleep(2800);
        console.log('LAYOUT',width,await evaluate(`({viewport:innerWidth,scroll:document.getElementById('birthday').scrollWidth,overflow:Array.from(document.querySelectorAll('#birthday *')).map(e=>({id:e.id,cls:e.getAttribute('class'),r:e.getBoundingClientRect().right})).filter(e=>e.r>innerWidth+2).slice(0,15)})`));
        await shot('birthday-layout-'+width);
      }
      assert.deepEqual(errors,[]);
      await send('Browser.close').catch(()=>{});return;
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:base+'/?chapter=birthday'});
    await waitFor(`window.MK?.Birthday?.phase==='invitation'`);await sleep(2800);
    assert.equal(await evaluate(`document.querySelectorAll('.bd-sign').length`),12);
    assert.equal(await evaluate(`document.querySelectorAll('.bd-mini-constellation').length`),12);
    assert.equal(await evaluate(`document.getElementById('birthday').textContent.toLowerCase().includes('của anh')`),false);
    assert.equal(await evaluate(`document.querySelector('.bd-dedication').textContent.includes('THIÊN BÌNH')`),false);
    assert.equal(await evaluate(`document.getElementById('bd-selected-name').textContent`),'Dành riêng cho em');
    assert.equal(await evaluate(`getComputedStyle(document.getElementById('bd-wheel-rig')).transform.startsWith('matrix3d')`),true);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.bd-sign.libra .bd-glyph')).fill===getComputedStyle(document.querySelector('.bd-sign .bd-glyph')).fill`),true);
    await shot('birthday-desktop');
    await click('#bd-spin');
    await waitFor(`MK.Birthday.phase==='charging'`);
    await sleep(800);await shot('birthday-charging');
    await waitFor(`MK.Birthday.phase==='near-miss'`);
    assert.equal(await evaluate(`document.getElementById('bd-selected-name').textContent`),'Bọ Cạp');
    assert.equal(await evaluate(`document.getElementById('bd-cat-says').textContent.includes('Thiên Bình')`),false);
    console.log('PASS wheel deliberately stops on the neighbouring sign');
    await waitFor(`document.getElementById('bd-wheel-zoom').classList.contains('found')`);
    assert.equal(await evaluate(`document.getElementById('bd-selected-name').textContent`),'Thiên Bình');
    await waitFor(`MK.Birthday.phase==='memories'`);
    await click('[data-memory="0"]');
    await waitFor(`!document.getElementById('bd-photo-img').hidden && document.getElementById('bd-photo-img').complete`);
    assert.equal(await evaluate(`document.getElementById('bd-gather').disabled`),true);
    await sleep(1100);await shot('birthday-memory');
    await click('[data-memory="0"]');
    assert.equal(await evaluate(`document.querySelector('#bd-progress b').textContent`),'01');
    for(let i=1;i<10;i++) {
      await click(`[data-memory="${i}"]`);
      await waitFor(`!document.getElementById('bd-photo-img').hidden && document.getElementById('bd-photo-img').complete`);
    }
    assert.equal(await evaluate(`document.querySelector('#bd-progress b').textContent`),'10');
    assert.equal(await evaluate(`document.querySelectorAll('.bd-constellation-line.lit').length`),13);
    assert.equal(await evaluate(`document.getElementById('bd-map-space').width>0 && document.querySelectorAll('[data-memory]').length===10`),true);
    console.log('PASS 3D wheel, surprise reveal and all ten projected memory stars');
    await click('#bd-gather');
    await waitFor(`MK.Birthday.phase==='gathering'`);
    assert.equal(await evaluate(`MK.Birthday.sceneInfo.transition.constellations`),12);
    assert.equal(await evaluate(`document.getElementById('bd-memories').inert`),true);
    await sleep(1500);await shot('birthday-transition-01-zodiac');
    assert.equal(await evaluate(`document.querySelector('.bd-footer').getBoundingClientRect().bottom<=innerHeight+1`),true,'Miu stays visible during the sky transition');
    await sleep(1500);await shot('birthday-transition-02-gather');
    await sleep(2100);await shot('birthday-transition-03-release');
    await waitFor(`MK.Birthday.phase==='meteors'`);await sleep(1300);await shot('birthday-meteors');
    assert.ok(await evaluate(`MK.Birthday.sceneInfo.meteors`)>60,'A dense meteor shower stays on screen');
    await waitFor(`!document.getElementById('bd-open-wish').hidden`);
    await click('#bd-open-wish');
    await waitFor(`MK.Birthday.phase==='wish'`);await sleep(1200);await shot('birthday-wish');
    await evaluate(`document.getElementById('bd-wish-text').value='   ';document.getElementById('bd-wish-text').dispatchEvent(new Event('input'));`);
    await click('#bd-send-wish');
    assert.equal(await evaluate(`document.getElementById('bd-wish-text').validity.valid`),false);
    await evaluate(`document.getElementById('bd-wish-text').value='Điều ước kiểm thử — luôn bình an ✧';document.getElementById('bd-wish-text').dispatchEvent(new Event('input'));`);
    // An actual offline network failure must not display a successful ending.
    await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await click('#bd-send-wish');
    await waitFor(`document.getElementById('bd-wish-status').textContent.includes('chưa được xác nhận')`);
    assert.equal(await evaluate(`MK.Birthday.phase`),'wish');
    assert.ok(await evaluate(`document.getElementById('bd-wish-text').value.includes('kiểm thử')`));
    await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await click('#bd-send-wish');
    await waitFor(`MK.Birthday.phase==='casting'`);
    assert.equal(await evaluate(`document.getElementById('bd-flight-words').textContent`),'Điều ước kiểm thử — luôn bình an ✧');
    await sleep(800);await shot('birthday-casting');
    await waitFor(`MK.Birthday.phase==='letter-flight'`);
    await sleep(1100);await shot('birthday-letter-flight');
    await waitFor(`MK.Birthday.phase==='ending'`);await sleep(1300);await shot('birthday-ending');
    await click('#bd-open-letter');await sleep(1300);await shot('birthday-personal-letter');
    assert.equal(await evaluate(`document.getElementById('bd-personal-letter').hidden`),false);
    assert.equal(await evaluate(`document.getElementById('bd-letter-title').textContent`),'Gửi Minh Thư,');
    assert.ok(await evaluate(`document.getElementById('bd-personal-words').textContent.includes('anh đã biết em gần hai tháng rồi')`));
    assert.ok(await evaluate(`document.getElementById('bd-personal-words').textContent.includes('Cảm ơn em vì quãng thời gian vừa qua')`));
    console.log('PASS Miu casts the saved letter into the stars and opens the personal birthday letter');
    const rows=(await fs.readFile(path.join(temp,'inbox','wishes.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
    assert.equal(rows.length,1);assert.equal(rows[0].wish,'Điều ước kiểm thử — luôn bình an ✧');
    console.log('PASS form validation, offline preservation, retry and server persistence');
    await click('#bd-revisit');
    assert.equal(await evaluate(`MK.Birthday.phase`),'memories');
    assert.equal(await evaluate(`document.querySelector('#bd-progress b').textContent`),'10');
    console.log('PASS memories remain available after the ending');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Page.navigate',{url:base+'/?chapter=birthday'});
    await waitFor(`window.MK?.Birthday?.phase==='invitation'`);await sleep(500);
    assert.equal(await evaluate(`document.getElementById('birthday').scrollWidth<=innerWidth`),true);
    assert.equal(await evaluate(`document.querySelector('.bd-footer').getBoundingClientRect().bottom<=innerHeight+1`),true,'Miu stays entirely within the mobile viewport');
    await shot('birthday-mobile');
    await click('#bd-spin');await waitFor(`MK.Birthday.phase==='memories'`);
    assert.equal(await evaluate(`document.getElementById('birthday').scrollWidth<=innerWidth`),true);
    await click('[data-memory="0"]');await sleep(500);await shot('birthday-mobile-memory');
    assert.equal(await evaluate(`(()=>{const card=document.getElementById('bd-memory-card').getBoundingClientRect();return card.top>=0 && card.bottom<=document.querySelector('.bd-footer').getBoundingClientRect().top && document.getElementById('birthday').scrollTop>0;})()`),true,'The entire tapped memory is visible above Miu');
    await click('#bd-back-stars');
    assert.equal(await evaluate(`document.activeElement.dataset.memory`),'1');
    for(let i=1;i<10;i++) await click(`[data-memory="${i}"]`);
    await click('#bd-gather');await waitFor(`!document.getElementById('bd-open-wish').hidden`);
    await click('#bd-open-wish');await sleep(400);await shot('birthday-mobile-wish');
    assert.equal(await evaluate(`document.getElementById('birthday').scrollWidth<=innerWidth`),true);
    await click('#bd-sound');assert.equal(await evaluate(`MK.Audio.enabled`),false);
    await click('#bd-sound');assert.equal(await evaluate(`MK.Audio.enabled`),true);
    await evaluate(`document.getElementById('bd-wish-text').value='Điều ước kiểm thử trên điện thoại ✧';document.getElementById('bd-wish-text').dispatchEvent(new Event('input'));`);
    await click('#bd-send-wish');
    await waitFor(`MK.Birthday.phase==='ending'`);
    await click('#bd-open-letter');await sleep(300);await shot('birthday-mobile-letter');
    assert.equal(await evaluate(`document.getElementById('birthday').scrollWidth<=innerWidth`),true);
    const mobileRows=(await fs.readFile(path.join(temp,'inbox','wishes.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
    assert.equal(mobileRows.length,2);assert.equal(mobileRows[1].wish,'Điều ước kiểm thử trên điện thoại ✧');
    await click('#bd-replay');
    await waitFor(`MK.Birthday.phase==='off' && document.body.classList.contains('playing')`);
    assert.equal(await evaluate(`document.getElementById('birthday').hidden`),true);
    console.log('PASS mobile form submission and replay of the original show');
    console.log('PASS mobile layout, reduced motion and sound toggle');
    // Reset during animation must cancel its old continuation, not reopen a stale scene.
    await evaluate(`MK.Birthday.start();document.getElementById('bd-spin').click();MK.Birthday.reset();`);
    await sleep(1000);
    assert.equal(await evaluate(`MK.Birthday.phase`),'off');
    assert.equal(await evaluate(`document.getElementById('birthday').hidden`),true);
    console.log('PASS interrupted animations are cancelled cleanly');
    if(process.argv.includes('--story')) {
      await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
      await send('Emulation.setEmulatedMedia',{features:[]});
      await send('Page.navigate',{url:base+'/'});
      await waitFor(`!!document.querySelector('.tinput:not(:disabled)')`,30000);
      await evaluate(`document.querySelector('.tinput').value='Minh Thư';document.querySelector('.tinput').dispatchEvent(new Event('input'));document.querySelector('.tinput').focus();`);
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
      await waitFor(`document.body.classList.contains('playing')`,12000);
      await click('#btn-skip');
      const deadline=Date.now()+90000;
      let sawSky=false;
      while(Date.now()<deadline && !await evaluate(`MK.Birthday.phase==='invitation'`)) {
        sawSky=sawSky || await evaluate(`window.__mkdebug().sky>0.9`);
        await evaluate(`document.querySelector('#dialogue.show')?.click()`);
        await sleep(400);
      }
      assert.ok(sawSky,'The fireworks sky ran first');
      assert.equal(await evaluate(`MK.Birthday.phase`),'invitation');
      await sleep(2800);await shot('birthday-from-fireworks');
      console.log('PASS original entrance → encore → fireworks → birthday chapter');
    }
    const unexpected=errors.filter(e=>!e.includes('ERR_INTERNET_DISCONNECTED'));
    assert.deepEqual(unexpected,[],'No unexpected browser errors');
    console.log('PASS no unexpected browser errors; screenshots in .shots/birthday-*.png');
    await send('Browser.close').catch(()=>{});
  } finally {
    if(ws)ws.close();
    if(browser)browser.kill();
    if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    // Only remove the unique directory created by this test, inside the workspace.
    const relative=path.relative(TEST_ROOT,path.resolve(temp));
    assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative));
    await fs.rm(temp,{recursive:true,force:true,maxRetries:10,retryDelay:300});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
