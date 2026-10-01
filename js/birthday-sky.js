/* One continuous, time-based path: constellation vertex -> gathering light -> meteor.
   Stylised zodiac drawings, not an astronomical chart. Shared by the wheel and sky. */
globalThis.MK = globalThis.MK || {};
MK.BirthdaySky = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => { const p=clamp(x); return clamp(p*p*p*(10+p*(-15+6*p))); };
  const mix = (a,b,p) => a+(b-a)*p;
  const constellations = [
    ['Bạch Dương',[[-.9,.4],[-.4,-.2],[.2,-.45],[.65,-.2],[.85,.2]],[[0,1],[1,2],[2,3],[3,4]]],
    ['Kim Ngưu',[[-.9,-.65],[-.35,.1],[0,.5],[.35,.05],[.9,-.7],[.55,.65]],[[0,1],[1,2],[2,3],[3,4],[2,5]]],
    ['Song Tử',[[-.55,-.8],[.4,-.75],[-.4,-.1],[.5,.05],[-.8,.65],[0,.7],[.8,.7]],[[0,1],[0,2],[1,3],[2,3],[2,4],[2,5],[3,6]]],
    ['Cự Giải',[[0,-.75],[-.15,-.05],[-.75,.5],[.55,.6],[.8,.15]],[[0,1],[1,2],[1,3],[3,4]]],
    ['Sư Tử',[[.7,-.7],[.25,-.8],[0,-.35],[.3,0],[.65,.55],[-.75,.55],[-.5,.05]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]]],
    ['Xử Nữ',[[-.75,-.5],[-.2,-.15],[.25,-.6],[.1,.25],[.85,.2],[-.45,.7],[.5,.8]],[[0,1],[1,2],[1,3],[3,4],[3,5],[3,6]]],
    ['Thiên Bình',[[0,-.85],[-.65,-.1],[.65,-.1],[0,.25],[-.9,.65],[-.3,.65],[.3,.65],[.9,.65]],[[0,1],[0,2],[1,3],[2,3],[1,4],[1,5],[4,5],[2,6],[2,7],[6,7]]],
    ['Bọ Cạp',[[-.8,-.65],[-.35,-.3],[0,.05],[.1,.6],[.6,.75],[.9,.3],[.6,.1]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]]],
    ['Nhân Mã',[[-.7,.4],[-.6,-.15],[-.1,-.6],[.4,-.15],[.25,.5],[.8,.45],[.85,-.25]],[[0,1],[1,2],[2,3],[3,4],[4,0],[3,6],[6,5],[5,4]]],
    ['Ma Kết',[[-.9,-.45],[-.4,-.2],[.05,.7],[.6,.25],[.9,-.5]],[[0,1],[1,2],[2,3],[3,4],[4,0]]],
    ['Bảo Bình',[[-.8,-.55],[-.3,-.25],[.1,-.5],[.55,-.1],[.2,.35],[-.3,.65],[.8,.6]],[[0,1],[1,2],[2,3],[3,4],[4,5],[4,6]]],
    ['Song Ngư',[[-.9,-.2],[-.65,-.65],[-.3,-.3],[-.6,.05],[0,.6],[.65,.1],[.95,-.3],[.6,-.65],[.3,-.2]],[[0,1],[1,2],[2,3],[3,0],[3,4],[4,5],[5,6],[6,7],[7,8],[8,5]]],
  ];

  // Integral of smootherstep velocity: zero velocity AND acceleration at release.
  function distance(seconds, speed) {
    if(seconds<=0)return 0;
    const ramp=.72, u=Math.min(1,seconds/ramp);
    return speed*(ramp*(2.5*u**4-3*u**5+u**6)+Math.max(0,seconds-ramp));
  }
  function sample(p,t) {
    const enter=smooth(t/1.45);
    const sx=mix(p.x,p.ringX,enter), sy=mix(p.y,p.ringY,enter);
    const q=smooth((t-p.gather)/2.5), inverse=1-q;
    // Cubic path, with smoothstep reparameterisation: no snap at either end.
    let x=inverse**3*sx+3*inverse**2*q*p.c1x+3*inverse*q*q*p.c2x+q**3*p.tx;
    let y=inverse**3*sy+3*inverse**2*q*p.c1y+3*inverse*q*q*p.c2y+q**3*p.ty;
    const flight=Math.max(0,t-p.release), d=distance(flight,p.speed);
    x-=d*.86; y+=d*.51;
    return {x,y,flight,length:mix(0,p.length,smooth(flight/1.05)),
      alpha:(p.kind==='memory'?1:smooth((t-p.appear)/.8))*(1-smooth((flight-2.5)/1.8))};
  }

  let trail,glow;
  function sprites() {
    if(trail)return;
    trail=document.createElement('canvas');trail.width=256;trail.height=16;
    let ctx=trail.getContext('2d'),g=ctx.createLinearGradient(0,0,256,0);
    g.addColorStop(0,'#fff5dc');g.addColorStop(.17,'#e2cfffbb');g.addColorStop(1,'#c4b7f000');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(256,8);ctx.lineTo(0,11);ctx.fill();
    glow=document.createElement('canvas');glow.width=glow.height=48;ctx=glow.getContext('2d');
    g=ctx.createRadialGradient(24,24,0,24,24,24);g.addColorStop(0,'#fff6df');
    g.addColorStop(.09,'#ffeac5');g.addColorStop(.23,'#e0c3fc60');g.addColorStop(1,'#d7b5fb00');
    ctx.fillStyle=g;ctx.fillRect(0,0,48,48);
  }
  function star(ctx,x,y,r,alpha) {
    if(alpha<=.001)return;
    sprites();ctx.globalAlpha=alpha;ctx.drawImage(glow,x-r*5,y-r*5,r*10,r*10);ctx.globalAlpha=1;
  }
  function meteor(ctx,x,y,length,alpha,r=1.5) {
    if(alpha<=.001 || x< -length || y>ctx.canvas.clientHeight+length)return;
    sprites();ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(-Math.atan2(.51,.86));
    if(length>.1)ctx.drawImage(trail,0,-r*2,length,r*4);
    ctx.drawImage(glow,-r*5,-r*5,r*10,r*10);ctx.restore();
  }

  function createTransition({width,height,memories,edges,stars,reduced}) {
    const particles=[],links=[],groups=[];
    const duration=reduced?.35:7.6;
    function add(x,y,ringX,ringY,kind,group,index) {
      const i=particles.length, seed=Math.sin(i*127.1+4)*43758.5453, random=seed-Math.floor(seed);
      const tx=.66+(random-.5)*.2, ty=.22+Math.sin(i*2.4)*.075;
      const gather=1.7+(group<0?random*.55:group*.045);
      const p={x,y,ringX,ringY,kind,group,index,tx,ty,gather,
        c1x:ringX+.08,c1y:ringY-.13,c2x:tx+.16,c2y:ty+.16,
        release:gather+2.5,appear:kind==='ambient'?0:.08+group*.025,
        speed:.52+random*.48,length:90+random*150,r:kind==='ambient'?(.6+random):1.5+random*.6};
      particles.push(p);return i;
    }
    const aspect=width/height;
    constellations.forEach(([name,vertices,bonds],group)=>{
      const angle=group/12*TAU-Math.PI/2;
      const cx=.5+Math.cos(angle)*.365,cy=.46+Math.sin(angle)*.285;
      const scale=Math.min(.072,95/width), sY=scale*aspect;
      const ids=[];
      const source=group===6?memories:vertices.map(([x,y])=>({x:cx+x*scale,y:cy+y*sY}));
      source.forEach((p,j)=>{
        const v=group===6?[(p.localX-300)/230,(p.localY-190)/160]:vertices[j];
        ids.push(add(p.x,p.y,cx+v[0]*scale,cy+v[1]*sY,group===6?'memory':'zodiac',group,j));
      });
      (group===6?edges:bonds).forEach(([a,b])=>links.push([ids[a],ids[b],group]));
      groups.push({name,x:cx,y:cy+sY*1.45,ids});
    });
    // Every background star participates; identical coordinates at the hand-off.
    stars.forEach(s=>add(s.x,s.y,s.x,s.y,'ambient',-1,0));
    const positions=particles.map(()=>({x:0,y:0,alpha:0,flight:0,length:0}));
    let latest=0;
    return {
      duration,
      draw(ctx,seconds,w,h) {
        const t=reduced?seconds/.35*7.6:seconds;latest=t;
        if(t>9)return;
        if(reduced) {
          // Crossfade only: no accelerated flight for reduced-motion viewers.
          const alpha=1-smooth(seconds/.35);
          particles.forEach(p=>{if(p.kind==='memory')star(ctx,p.x*w,p.y*h,p.r,alpha);});
          return;
        }
        const dim=Math.min(w,h), fade=reduced?1-smooth(seconds/.35):1;
        particles.forEach((p,i)=>{
          const q=sample(p,t);
          // Flight uses a common screen-space direction, independent of aspect ratio.
          const d=distance(q.flight,p.speed);
          q.x=(q.x+d*.86)*w-d*dim*.86;q.y=(q.y-d*.51)*h+d*dim*.51;
          positions[i]=q;
        });
        const lineAlpha=(1-smooth((t-1.9)/1.8))*fade;
        if(lineAlpha>.001) {
          ctx.lineWidth=.85;
          links.forEach(([a,b,group])=>{
            const A=positions[a],B=positions[b];
            ctx.globalAlpha=lineAlpha*Math.min(A.alpha,B.alpha)*.65;
            ctx.strokeStyle=group===6?'#f6dbab':'#cfb9e9';ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();
          });
          ctx.textAlign='center';ctx.font=`${w<760?8:11}px Arial, sans-serif`;
          groups.forEach(g=>{
            ctx.globalAlpha=smooth((t-.5)/.9)*(1-smooth((t-1.9)/.6))*fade;
            ctx.fillStyle='#d2c2de';ctx.fillText(g.name,g.x*w,g.y*h);
          });
        }
        for(let i=0;i<particles.length;i++) {
          const p=particles[i],q=positions[i];
          const a=q.alpha*(p.kind==='ambient'?.5:.95)*fade;
          if(reduced || !q.flight)star(ctx,q.x,q.y,p.r,a);
          else meteor(ctx,q.x,q.y,q.length,a,p.r);
        }
        ctx.globalAlpha=1;
      },
      get info(){return {constellations:12,particles:particles.length,time:latest,duration,finished:latest>9};},
    };
  }
  return {constellations,smooth,distance,sample,createTransition,meteor};
})();
if(typeof module!=='undefined')module.exports=MK.BirthdaySky;
