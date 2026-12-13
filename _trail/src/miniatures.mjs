import * as T from 'three';
import {writeFileSync} from 'node:fs';
const {Vector3:V}=T,pi=Math.PI, tau=2*pi;
const pt=(x,y,z)=>new V(x,y,z),polar=(a,r,y)=>pt(r*Math.sin(a),y,r*Math.cos(a));
let pos=[],norm=[],colors=[],inds=[],seed=12890;
const rnd=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296);
function add(geo,col,center=pt(0,0,0),scale=pt(1,1,1),rot=null){
  const k=pos.length/3;
  geo.scale(scale.x,scale.y,scale.z);if(rot)geo.applyQuaternion(rot);geo.translate(center.x,center.y,center.z);
  const p=geo.getAttribute('position'),n=geo.getAttribute('normal');
  let color=new T.Color(col);if(typeof col==='number')color.convertSRGBToLinear();
  const bytes=color.toArray().map(x=>Math.round(x*255));
  for(let j=0;j<p.count;j++){
    pos.push(p.getX(j),p.getY(j),p.getZ(j));norm.push(n.getX(j),n.getY(j),n.getZ(j));colors.push(...bytes,255)
  }
  if(geo.index)for(let i of geo.index.array)inds.push(i+k);
  else for(let i=0;i<p.count;i++)inds.push(i+k);
}
const axis=pt(0,1,0),rotY=a=>new T.Quaternion().setFromAxisAngle(axis,a),dir=(a,b)=>new T.Quaternion().setFromUnitVectors(axis,b.clone().sub(a).normalize());
const branch=(a,b,r1,r2,col,n=5)=>add(new T.CylinderGeometry(r2,r1,a.distanceTo(b),n,1,false),col,a.clone().lerp(b,.5),pt(1,1,1),dir(a,b));
const orb=(p,r,col,detail=0)=>add(new T.IcosahedronGeometry(r,detail),col,p);
const egg=(p,r,col,rot)=>add(new T.SphereGeometry(1,9,6),col,p,r,rot);
const box=(p,s,c,a)=>add(new T.BoxGeometry(1,1,1),c,p,s,rotY(a));
function tube(arr,r,col,n=5){add(new T.TubeGeometry(new T.CatmullRomCurve3(arr),arr.length*2,r,n,false),col)}
function finish(name){
  const buffers=[],acc=[],views=[];let L=0;
  function packed(data,kind,type){
    const array=Buffer.from(data.buffer),index=views.length;
    views.push({buffer:0,byteOffset:L,byteLength:array.length,target:kind==='SCALAR'?34963:34962});
    const buf=Buffer.alloc(Math.ceil(array.length/4)*4);array.copy(buf);buffers.push(buf);L+=buf.length;
    let a={bufferView:index,componentType:type,count:data.length/(kind==='SCALAR'?1:kind==='VEC4'?4:3),type:kind};
    if(!index){
      let b=new T.Box3().setFromBufferAttribute(new T.BufferAttribute(data,3));a.min=b.min.toArray();a.max=b.max.toArray()
    }
    if(type===5121)a.normalized=true;
    acc.push(a);return index
  }
  const attributes={POSITION:packed(new Float32Array(pos),'VEC3',5126),NORMAL:packed(new Float32Array(norm),'VEC3',5126),COLOR_0:packed(new Uint8Array(colors),'VEC4',5121)};
  const indices=pos.length/3<65535?packed(new Uint16Array(inds),'SCALAR',5123):packed(new Uint32Array(inds),'SCALAR',5125);
  const a={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name}],meshes:[{primitives:[{attributes,indices,material:0}]}],materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.78}}],accessors:acc,bufferViews:views,buffers:[{byteLength:L}]};
  const data=Buffer.from(JSON.stringify(a)),js=Buffer.alloc(Math.ceil(data.length/4)*4,32);data.copy(js);
  const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+L,8);h.writeUInt32LE(js.length,12);h.write('JSON',16);
  const bin=Buffer.alloc(8);bin.writeUInt32LE(L);bin.write('BIN',4);
  writeFileSync('../trail/assets/'+name+'.glb',Buffer.concat([h,js,bin,...buffers]));
  console.log(name,inds.length/3,'tris',L);pos=[];norm=[];colors=[];inds=[]
}
const gold=0xffbd4e,ruby=0xcc2832,cream=0xffe5b7;
branch(pt(0,0,0),pt(0,.94,0),.042,.013,0x603023);
const needles=[0x104838,0x12523c,0x136749,0x196e50,0x117c55,0x25634d];
for(let j=0;j<11;j++){
  const y=.147+j*.068,R=.32-.0237*j;
  branch(pt(0,y,0),pt(0,Math.min(y+.24,.942),0),R*.92,.009,needles[j%3],14);
  for(let k=0;k<16-j*.6;k++){
    const angle=k*tau/Math.floor(16-j*.6)+j*.43;
    const a=polar(angle,R*.21,y+.125);
    for(let u=-1;u<=1;u++){
      const p=polar(angle+u*.1,R*(.88+rnd()*.21),y+u*.024+rnd()*.045);
      const mid=a.clone().lerp(p,.45);
      const b=mid.clone().add(pt(0,.005,0)),axis1=polar(angle+pi*.5,R*.135,0);
      let left=b.clone().add(axis1),right=b.clone().sub(axis1),peak=b.clone().add(pt(0,.041,0));
      let vs=[a,left,peak,a,peak,right,left,p,peak,peak,p,right];
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs.flatMap(v=>v.toArray()),3));geo.computeVertexNormals();
      add(geo,needles[Math.floor(rnd()*needles.length)])
    }
  }
}
const rad=y=>Math.max(.032,.367-(y-.105)*.362);
const path=[];
for(let k=0;k<=180;k++){
  const a=k*tau/44,y=.188+k*.00372-.035*Math.cos(4*a);
  const p=polar(a,rad(y)-.01,y);path.push(p);
  if(k%3===0)orb(p,.009,0xffdf84)
}
tube(path,.0058,0xffc55f,4);
for(let i=0;i<51;i++){
  const a=i*2.3999,y=.188+i*.01275,R=rad(y),size=.017+rnd()*.012;
  const p=polar(a,R-.008,y);
  egg(p,pt(size,size*1.06,size),[ruby,gold,0xff3232,0x5cbbe6,0xffcb6b][i%5]);
  orb(p.clone().add(pt(-size*.29,size*.43,size*.77)),size*.19,cream);
}
const star=[];
for(let i=0;i<10;i++){
  const a=i*pi/5,r=i%2?.037:.085;star.push(pt(Math.sin(a)*r,.977+r*Math.cos(a),0))
}
for(let j of [-1,1])for(let i=0;i<10;i++){
  const geo=new T.BufferGeometry();let vs=[star[i],star[(i+1)%10],pt(0,.977,j*.032)];
  geo.setAttribute('position',new T.Float32BufferAttribute(vs.flatMap(v=>v.toArray()),3));geo.computeVertexNormals();add(geo,i%2?0xffcf54:0xffec8a)
}
egg(pt(0,.018,0),pt(.337,.026,.337),0xe2f6ff);
for(let i=0;i<10;i++){
  const a=i*tau/10+.12,p=polar(a,.225,0),sz=.08+rnd()*.063,H=sz*.73,Y=.033+H/2;
  p.y=Y;const rib=i%3===1?0xfdd57a:0xbc1e35;
  box(p,pt(sz,H,sz),i%3===1?0xbd1431:0xffe7bf,a);
  for(let s of [pt(sz*.2,H+.005,sz+.004),pt(sz+.004,H+.005,sz*.2)])box(p,s,rib,a);
  for(let j of [-1,1])egg(p.clone().add(polar(a+pi/2,sz*j*.117,H/2+.009)),pt(.015,.011,.01),rib,rotY(a))
}
finish('fir');
branch(pt(0,0,0),pt(0,.285,0),.255,.36,0xa76027,24);
for(let j=0;j<8;j++)add(new T.TorusGeometry(.26+j*.014,.018,5,36),[0xbf7139,0xda9653][j%2],pt(0,.018+j*.037,0),pt(1,1,1),new T.Quaternion().setFromAxisAngle(pt(1,0,0),pi/2));
for(let j=0;j<22;j++)branch(polar(j*tau/22,.262,0),polar(j*tau/22,.36,.275),.012,.016,0x925938);
const arch=[];for(let j=0;j<=28;j++){let a=j*pi/28;arch.push(pt(Math.cos(a)*.345,.272+.58*Math.sin(a),-.03))}
tube(arch,.023,0xc98545,7);
egg(pt(0,.285,0),pt(.35,.06,.35),0xc7e4f3);
for(let j=0;j<9;j++){
  const a=2.4*j,b=polar(a,.185,.296),tip=polar(a,.23,.47+.19*rnd()),mid=tip.clone().add(pt(0,.058,0));
  mid.x*=.64;mid.z*=.64;
  tube([b,mid,tip],.0065,0x30814b,4);
  const green=0x1a7753;
  for(let v of [-1,1]){
    const leaf=polar(a+v*.24,.305,.415+.1*rnd());
    egg(b.clone().lerp(leaf,.5),pt(.023,b.distanceTo(leaf)/2,.011),green,dir(b,leaf));
  }
  for(let k=0;k<3;k++){const point=tip.clone().add(polar(k*tau/3,.04,-.102));
    egg(tip.clone().lerp(point,.5),pt(.029,.062,.022),k===1?0xafd9ea:0xe9f9ff,dir(tip,point))}
  orb(tip,.017,0x58a34b)
}
finish('flowers')
for(let i=0;i<13;i++){
 const a=i*2.399;
 egg(polar(a,.369,.078),pt(.078+rnd()*.04,.058+rnd()*.05,.087),[0x54637c,0x405572,0x8294a2,0x424255][i%4],rotY(a))
}
for(let i=0;i<8;i++){
 const a=i*tau/8,b=polar(a,.323,.125),t=polar(a+.48,.065,.39);
 branch(b,t,.052,.046,0x622f1c,9);
 branch(b,b.clone().lerp(t,-.027),.041,.04,0xc2864a,10)
}
for(let i=0;i<13;i++){
 const a=i*2.4,base=polar(a,.12,.19),tip=polar(a+.59,.045+rnd()*.132,.51+rnd()*.31),m=polar(a,.135,.405);
 if(i===0)tip.y=.92;
 const color=[0xf44a12,0xfc7523,0xffbf35,0xffd457][i%4];
 branch(base,m,.058,.093,color,7);branch(m,tip,.093,.001,color,7)
}
for(let k=0;k<9;k++){
 const a=k*tau/9;branch(polar(a,.198,.214),polar(a+.28,.224,.37+rnd()*.12),.053,0,0xffcd41)
}
for(let j=0;j<9;j++)orb(polar(j*2.399,.19,.56+rnd()*.375),.006+rnd()*.009,0xffdb6d);
finish('fire');
