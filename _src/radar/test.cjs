const assert=require('node:assert/strict');
const es=require('esbuild'),path=require('node:path');
function load(name){
 const text=es.buildSync({entryPoints:[path.join(__dirname,name)],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;
 const m={};Function('module',text)(m);return m.exports
}
const {direction,wrap,sightings,compass}=load('compass.js');
const {challenge}=load('tasks.js');
const {tau,pos}=load('art.js');
const noop=()=>{},ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
global.document={createElement:()=>({getContext:()=>ctx})};global.Path2D=class{};
const zero=direction({alpha:160,beta:90,gamma:0});
for(let tilt of [60,85,90,105])for(let head=0;head<360;head+=5){
 const p=direction({alpha:160-head,beta:tilt,gamma:0});
 assert.ok(Math.abs(wrap(p.yaw-zero.yaw-head))<.01);
 assert.ok(Math.abs(p.pitch-tilt+90)<.01)
}
for(let [w,h] of [[320,568],[390,844],[412,915],[768,1024],[844,390]]){
 for(let i=0;i<12;i++){
  const all=sightings(w,h,60,h-(w>h?12:150),{yaw:wrap(i*30),pitch:0},[]);
  assert.ok(all[0].on&&all[0].i===i)
 }
}
console.log('heading, pitch, projections passed');
for(let i=0;i<12;i++){
 let ok=0,t=0;const q=challenge(i,noop,noop,noop,()=>ok++);
 const time=dt=>{t+=dt;q.draw(ctx,t,dt)};
 const tap=(x,y)=>{q.input([x,y],'down');q.input([x,y],'up')};
 const drag=(...pts)=>{q.input(pts[0],'down');pts.slice(1).forEach(v=>q.input(v,'move'));q.input(pts.at(-1),'up')};
 time(1);assert.equal(ok,0);
 switch(i){
  case 0:for(let y=120;y<=330;y+=54)drag([90,y],[344,y]);break;
  case 1:drag(...Array.from({length:101},(_,j)=>pos(j*tau/50,135)));break;
  case 2:q.replay();for(let j=0;j<200;j++)time(16);tap(126,204);tap(314,204);tap(220,210);break;
  case 3:drag([93,175],[313,211]);break;
  case 4:drag([216,350],[140,266],[251,228],[166,136],[272,98]);break;
  case 5:drag([232,84],[117,201],[288,296]);break;
  case 6:for(let j=0;j<3;j++)tap(...pos(j*tau/3,106+28*Math.sin(j),220,219));break;
  case 7:for(let x of [167,320,117]){tap(x,300);for(let j=0;j<117;j++)time(16)}break;
  case 8:for(let p of [[132,148],[225,225],[147,311]])drag(p,[385,p[1]]);break;
  case 9:drag(pos(0,112),pos(.7,112),pos(1.8,112));break;
  case 10:for(let j=0;j<2;j++){time(j?1142:570);tap(220,220)}break;
  case 11:for(let p of [[112,326],[220,365],[328,326]])drag(p,[220,202]);break
 }
 time(16);assert.equal(ok,1,'task '+i);console.log('passed '+(i+1))
}
