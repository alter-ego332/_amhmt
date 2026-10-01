'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {constellations,smooth,distance,sample,createTransition}=require('../js/birthday-sky');

test('Twelve distinct connected zodiac drawings; no invalid vertices',()=>{
  assert.equal(constellations.length,12);assert.equal(new Set(constellations.map(c=>c[0])).size,12);
  for(const [name,vertices,edges] of constellations) {
    const touched=new Set();
    for(const [a,b] of edges) {assert.ok(vertices[a] && vertices[b],name);touched.add(a);touched.add(b);}
    assert.equal(touched.size,vertices.length,name);
  }
});
const p={x:.2,y:.5,ringX:.3,ringY:.6,kind:'memory',gather:1.7,release:4.2,
  c1x:.4,c1y:.1,c2x:.8,c2y:.3,tx:.66,ty:.22,speed:.7,length:180,appear:0};
test('Positions are time-based, identical at 30, 60 and 120 Hz',()=>{
  for(let frame=0;frame<=270;frame++) {
    const t=frame/30,a=sample(p,t),b=sample(p,(frame*2)/60),c=sample(p,(frame*4)/120);
    assert.deepEqual(a,b);assert.deepEqual(a,c);
    for(const value of Object.values(a))assert.ok(Number.isFinite(value));
    assert.ok(a.alpha>=0 && a.alpha<=1);
  }
});
test('No position jump at entry, gathering, launch or scene hand-off',()=>{
  const e=1e-5;
  for(const t of [0,1.45,p.gather,p.release,7.6]) {
    const before=sample(p,Math.max(0,t-e)),after=sample(p,t+e);
    assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<.00002,`t=${t}`);
  }
  assert.ok(distance(e,1)/e<1e-8,'Release starts with zero velocity');
  assert.ok((1-smooth(1-e))/e<1e-8,'Spin settles without a speed discontinuity');
  assert.equal(sample(p,0).x,p.x);assert.equal(sample(p,0).y,p.y);
});
test('The transition retains ten memories and all background stars, including reduced motion',()=>{
  const options={width:1440,height:1000,memories:Array.from({length:10},()=>({x:.2,y:.3,localX:300,localY:190})),
    edges:[[0,1],[1,2]],stars:Array.from({length:270},()=>({x:.2,y:.4}))};
  const expected=270+10+constellations.reduce((sum,c,i)=>sum+(i===6?0:c[1].length),0);
  const full=createTransition(options),reduced=createTransition({...options,reduced:true});
  assert.equal(full.info.constellations,12);assert.equal(full.info.particles,expected);
  assert.equal(full.duration,7.6);assert.equal(reduced.duration,.35);
});
