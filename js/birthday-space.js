/* Perspective-projected constellation + a layered CSS 3D astrolabe.
   No downloaded engine; projected vertices are also the accessible hit targets. */
window.MK = window.MK || {};
MK.BirthdaySpace = (() => {
  'use strict';
  const TAU=Math.PI*2;
  function create({root,points,depths,edges,reduced}) {
    const map=root.querySelector('#bd-map'), canvas=root.querySelector('#bd-map-space');
    const rig=root.querySelector('#bd-wheel-rig'), wheel=root.querySelector('#bd-wheel-zoom');
    const buttons=Array.from(root.querySelectorAll('[data-memory]'));
    const events=new AbortController();
    const context=canvas.getContext('2d');
    let mapWidth=0,mapHeight=0,rectDirty=true,wheelRect=null;
    // Observe layout changes, rather than re-measuring after each transform write.
    const observer=new ResizeObserver(()=>{mapWidth=map.clientWidth;mapHeight=map.clientHeight;rectDirty=true;});
    observer.observe(map);observer.observe(wheel);
    root.addEventListener('scroll',()=>{rectDirty=true;},{passive:true,signal:events.signal});
    window.addEventListener('resize',()=>{rectDirty=true;},{passive:true,signal:events.signal});
    let pointer={x:0,y:0}, rx=-.12,ry=.12, wheelX=68,wheelY=-32, lastPhase='', phaseAt=0,lastTransform='';
    const project=(x,y,z,ax,ay)=>{
      const x1=x*Math.cos(ay)+z*Math.sin(ay), z1=-x*Math.sin(ay)+z*Math.cos(ay);
      const y1=y*Math.cos(ax)-z1*Math.sin(ax), z2=y*Math.sin(ax)+z1*Math.cos(ax);
      const scale=740/(740-z2);
      return {x:300+x1*scale,y:200+y1*scale,z:z2,s:scale};
    };
    map.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse' || reduced) return;
      const rect=map.getBoundingClientRect();
      pointer={x:(event.clientX-rect.left)/rect.width-.5,y:(event.clientY-rect.top)/rect.height-.5};
    },{signal:events.signal});
    map.addEventListener('pointerleave',()=>{pointer={x:0,y:0};},{signal:events.signal});
    map.classList.add('bd-space-ready');

    function drawMap(time,dt) {
      const w=mapWidth,h=mapHeight;if(!w || !h)return;
      const dpr=Math.min(devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) {
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      const ctx=context;ctx.setTransform(canvas.width/600,0,0,canvas.height/400,0,0);ctx.clearRect(0,0,600,400);
      const k=1-Math.exp(-dt*4);
      rx+=((- .12+(reduced?0:Math.sin(time*.28)*.035+pointer.y*.4))-rx)*k;
      ry+=((.12+(reduced?0:Math.sin(time*.2)*.11+pointer.x*.56))-ry)*k;
      const p=points.map(([x,y],i)=>project((x-300)*.94,(y-190)*.94,depths[i],rx,ry));
      // A tilted orbit makes the depth legible even before the first star is selected.
      ctx.strokeStyle='rgba(199,170,231,.2)';ctx.lineWidth=.85;ctx.setLineDash([2,7]);ctx.beginPath();
      for(let i=0;i<=100;i++) {
        const a=i/100*TAU, q=project(Math.cos(a)*248,Math.sin(a)*140,Math.sin(a)*80-35,rx,ry);
        i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);
      }
      ctx.stroke();ctx.setLineDash([]);
      edges.forEach(([a,b],i)=>{
        const lit=buttons[a].classList.contains('visited') && buttons[b].classList.contains('visited');
        const A=p[a],B=p[b];
        const grad=ctx.createLinearGradient(A.x,A.y,B.x,B.y);
        grad.addColorStop(0,lit?'#f6dba4':'#a793c185');grad.addColorStop(.5,lit?'#fff0d8':'#d0bae0aa');grad.addColorStop(1,lit?'#d4a661':'#78658d70');
        ctx.strokeStyle=grad;ctx.lineWidth=lit?2:1.15;
        ctx.shadowColor='#f3c985';ctx.shadowBlur=lit?10:0;
        ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();ctx.shadowBlur=0;
      });
      p.map((q,i)=>({...q,i})).sort((a,b)=>a.z-b.z).forEach(q=>{
        const button=buttons[q.i],lit=button.classList.contains('visited'),selected=button.classList.contains('selected');
        const r=(selected?8:6)*q.s;
        const halo=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,r*5);
        halo.addColorStop(0,lit?'rgba(255,222,160,.68)':'rgba(196,177,250,.4)');halo.addColorStop(1,'rgba(196,177,250,0)');
        ctx.fillStyle=halo;ctx.beginPath();ctx.arc(q.x,q.y,r*5,0,TAU);ctx.fill();
        const orb=ctx.createRadialGradient(q.x-r*.35,q.y-r*.4,.5,q.x,q.y,r);
        orb.addColorStop(0,'#fffef4');orb.addColorStop(.3,lit?'#ffe6b4':'#e1d5ff');orb.addColorStop(1,lit?'#8f6637':'#574573');
        ctx.fillStyle=orb;ctx.beginPath();ctx.arc(q.x,q.y,r,0,TAU);ctx.fill();
        button.style.transform=`translate3d(${q.x*w/600}px,${q.y*h/400}px,0) translate(-50%,-50%) scale(${Math.max(.9,Math.min(1.12,q.s))})`;
        const z=String(Math.round(q.z)+200);if(button.style.zIndex!==z)button.style.zIndex=z;
      });
    }

    function drawWheel(ctx,time,dt,phase) {
      if(time<2.7)rectDirty=true; // The root is still moving up from the fireworks.
      if(rectDirty || !wheelRect){wheelRect=wheel.getBoundingClientRect();rectDirty=false;}
      const charging=phase==='charging',spinning=phase==='spinning';
      const found=wheel.classList.contains('found');
      // Hold the plane while its face spins; changing every 3D plane every frame
      // needlessly repaints the entire astrolabe on software / low-power renderers.
      const targetX=reduced?17:found?4:charging?57:25;
      const targetY=reduced?-12:found?0:charging?-28:-17;
      const k=1-Math.exp(-dt*(charging?2.2:1.8));
      wheelX+=(targetX-wheelX)*k;wheelY+=(targetY-wheelY)*k;
      const transform=`rotateX(${wheelX.toFixed(2)}deg) rotateY(${wheelY.toFixed(2)}deg)`;
      if(transform!==lastTransform){rig.style.transform=transform;lastTransform=transform;}
      const rect=wheelRect;
      const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2,radius=rect.width*.47;
      const power=(charging || spinning ? 1 : .35)*(phase==='zooming'?Math.max(0,1-(time-phaseAt)/1.4):1);
      const count=reduced?14:charging || spinning ? 90:28;
      for(let i=0;i<count;i++) {
        const a=i/count*TAU+time*(spinning?1.2:.24),depth=Math.sin(a+time*.3);
        const r=radius*(1.02+(i%3)*.10), x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.55;
        ctx.globalAlpha=(.25+(depth+1)*.28)*power;
        ctx.fillStyle=i%3===0?'#d4bcff':'#ffe0a8';
        ctx.beginPath();ctx.arc(x,y,Math.max(.5,1.4+depth*.8),0,TAU);ctx.fill();
        if(spinning || charging) {
          ctx.strokeStyle=i%3===0?'#d4bcff80':'#ffe0a850';ctx.lineWidth=1;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.sin(a)*10,y+Math.cos(a)*5);ctx.stroke();
        }
      }
      ctx.globalAlpha=1;
      if(charging && !reduced) {
        const p=Math.min(1,(time-phaseAt)/1.7);
        ctx.strokeStyle=`rgba(241,205,157,${(1-p)*.7})`;ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(cx,cy,radius*(.1+p*1.35),radius*(.05+p*.7),-.1,0,TAU);ctx.stroke();
      }
    }
    return {
      prepareMap(time) {
        mapWidth=map.clientWidth;mapHeight=map.clientHeight;
        buttons.forEach(button=>{button.style.left='0';button.style.top='0';});
        drawMap(time,0);
      },
      draw(ctx,time,dt,phase) {
        if(phase!==lastPhase){lastPhase=phase;phaseAt=time;}
        if(['invitation','charging','spinning','near-miss','correcting','zooming'].includes(phase)) drawWheel(ctx,time,dt,phase);
        if(phase==='memories')drawMap(time,dt);
      },
      destroy(){events.abort();observer.disconnect();map.classList.remove('bd-space-ready');},
    };
  }
  return {create};
})();
