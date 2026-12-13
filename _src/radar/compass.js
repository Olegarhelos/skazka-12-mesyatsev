import {rad,tau,pos,disk,line,label,star,halo,flower,colors,names,gold,cream,mint} from './art.js';
export const wrap=x=>((x+180)%360+360)%360-180;
export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
export const targets=Array.from({length:12},(_,i)=>({
 i,az:wrap(i*30),el:[0,10,-11,6,-4,13,-12,3,12,-10,0,-7][i]
}));
// Transform the rear camera axis (0,0,-1) using the intrinsic Z-X'-Y'' orientation.
// Alpha alone jumps at vertical tilt on many phones. Ignore a vertical line of sight.
export function direction({alpha,beta,gamma}){
 if(![alpha,beta,gamma].every(Number.isFinite))return null;
 const a=alpha*rad,b=beta*rad,g=gamma*rad;
 const pitch=Math.asin(clamp(-Math.cos(b)*Math.cos(g),-1,1))/rad;
 if(Math.abs(pitch)>77)return null;
 const x=-Math.cos(a)*Math.sin(g)-Math.sin(a)*Math.sin(b)*Math.cos(g);
 const y=-Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g);
 return {yaw:Math.atan2(x,y)/rad,pitch}
}
export function compass(){
 let offset=0,level=0,yaw=0,pitch=0,last=null,active=false,adjust=false;
 function receive(e){
  const p=direction(e);if(!p)return;
  if(!last){offset=yaw-p.yaw;level=pitch-p.pitch}
  last=p
 }
 function stop(){
  window.removeEventListener('deviceorientation',receive);active=false;last=null
 }
 let sequence=0;
 return {
  async start(){
   stop();const key=++sequence;
   try{
    const D=window.DeviceOrientationEvent;
    if(!D)return;
    if(typeof D.requestPermission==='function'&&await D.requestPermission()!=='granted')return;
    if(sequence===key){active=true;window.addEventListener('deviceorientation',receive)}
   }catch{}
  },
  stop(){sequence++;stop()},
  center(){
   yaw=pitch=0;adjust=false;offset=-(last?.yaw||0);level=-(last?.pitch||0)
  },
  drag(dy,dp){
   yaw=wrap(yaw+dy);pitch=clamp(pitch+dp,-22,22);adjust=true;
   if(last){offset=yaw-last.yaw;level=pitch-last.pitch}
  },
  view(dt){
   if(active&&last){
    const smooth=1-Math.exp(-dt/48);
    yaw=wrap(yaw+wrap(offset+last.yaw-yaw)*smooth);
    pitch+=(clamp(last.pitch+level,-28,28)-pitch)*smooth
   }
   return {yaw,pitch,gyro:!!last,adjust}
  }
 }
}
export function sightings(W,H,top,bottom,view,found){
 const fov=W>H?86:57,mid=(top+bottom)*.5,fx=.5*W/Math.tan(.5*fov*rad);
 const fy=Math.min(fx*(W>H?.67:1.6),(bottom-top)/1.05);
 return targets.filter(q=>!found.includes(q.i)).map(q=>{
  const h=wrap(q.az-view.yaw),v=q.el-view.pitch;
  const x=W/2+fx*Math.tan(h*rad),y=mid-fy*Math.tan(v*rad);
  return {...q,x,y,h,v,near:Math.hypot(h,v),on:Math.abs(h)<fov/2&&x>29&&x<W-29&&y>top+26&&y<bottom-24}
 }).sort((a,b)=>a.near-b.near)
}
export function drawRadar(c,items,W,H,top,t){
 const k=clamp(Math.min(W,H)/375,.82,1.23),r=55*k;
 const x=W-15-r,y=top+r+4;
 c.save();c.translate(x,y);c.scale(k,k);
 disk(c,0,0,55,'#051828e8','#d8b97d',1.3);
 c.beginPath();c.moveTo(0,0);c.arc(0,0,52,-Math.PI/2-.52,-Math.PI/2+.52);c.fillStyle='#76ffd339';c.fill();
 for(let rr of [19,34,49])disk(c,0,0,rr,null,'#bafce034');
 for(let j=0;j<12;j++)line(c,pos(j*tau/12,47,0,0),pos(j*tau/12,52,0,0),'#a8dabe85',1.3);
 line(c,[0,0],pos(t*.0015,51,0,0),'#a1ffdd70',1);
 for(let q of items){
  const [u,v]=pos(q.h*rad,34-q.el*.64,0,0),tint=q.on?gold:colors[q.i];
  if(q.on)halo(c,u,v,12,'#ffba38',.83);disk(c,u,v,q.on?4.5:3.4,tint,q.on?cream:'#0007')
 }
 c.beginPath();c.moveTo(0,-9);c.lineTo(-5,5);c.lineTo(0,2);c.lineTo(5,5);c.closePath();c.fillStyle=mint;c.fill();
 c.restore();return [x,y,r]
}
export function drawBud(c,q,t,size){
 const {x,y,i}=q,k=size/120;
 c.save();c.translate(x,y);c.scale(k,k);
 const col=colors[i];disk(c,0,0,68,'#08213870',col+'70',1.3);
 halo(c,0,0,92,'#0b3347',.7);
 flower(c,-5,-2,1.01,t+i*870,col,.4+.28*Math.cos(t*.002));
 for(let j=0;j<7;j++){
  const a=j*tau/7+t*.0006;
  star(c,...pos(a,55+Math.cos(j+t*.001)*6,0,0),3+j%4,col,a)
 }
 c.restore();
 const f=clamp(k*17,14,20),w=Math.max(79,names[i].length*f*.68+16),cy=y+.57*size+14;
 c.save();c.translate(x,cy);c.scale((w-28)/2,1);c.fillStyle='#03162bed';c.fillRect(-1,-14,2,28);c.restore();
 for(let d of [-1,1])disk(c,x+(w/2-14)*d,cy,14,'#03162bed');
 label(c,names[i],x,cy+1,f,cream)
}
export function drift(c,W,H,yaw,pitch){
 // A second, nearer row of trees gives the touch-only panorama an unbroken 360° loop.
 for(let j=0;j<27;j++){
  const h=wrap(j*360/27-yaw+4);
  if(Math.abs(h)>70)continue;
  const x=W*(.5+h/80),y=H*(.70+pitch*.004);
  const z=H*(.15+.17*(1+Math.cos(j*5))*.5);
  c.save();c.translate(x,y);c.fillStyle='#072337';c.fillRect(-z*.014,-z*.62,z*.028,z*.65);
  for(let i=0;i<8;i++){
   c.fillStyle=i%2?'#092939':'#082638';c.beginPath();c.moveTo(0,z*(i*.104-1));
   c.lineTo(z*(.068+i*.02),z*(i*.104-.74));c.lineTo(0,z*(i*.104-.8));
   c.lineTo(-z*(.068+i*.02),z*(i*.104-.74));c.fill()
  }c.restore()
 }
}
