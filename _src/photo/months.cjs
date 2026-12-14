// Original painted wooden figures. Coordinates are Y-up with the face towards +Z.
// Run with Node from any working directory. No external textures or dependencies.
const fs=require('node:fs'),path=require('node:path');
const {PI,sin,cos,hypot}=Math,T=2*PI;
const gold=0xfab849,light=0xffe39b,ink=0x311f2b,ivory=0xfff0cd,white=0xfffcf5;
const people=[
 // Month, season, coat, trim, hair, complexion, height, beard, gesture
 ['Январь',0,0x254993,0x8be7fc,0xf8f6ed,0xffbf8d,1.09,1.02,0],
 ['Февраль',0,0x157d98,0xccfaff,0xb8d6e5,0xf2b481,.97,.72,1],
 ['Март',1,0x147757,0x76dec1,0x743923,0xfcb988,1,0,2],
 ['Апрель',1,0x61a331,0xffea79,0xbb4c22,0xffc797,1.015,0,0],
 ['Май',1,0x21886f,0xff9bac,0x61302b,0xf1a779,.97,0,1],
 ['Июнь',2,0xb44d21,0xffde60,0xc57430,0xf2a571,1,.26,1],
 ['Июль',2,0xd33b21,0xffb429,0x572b20,0xd58b5d,1.055,.48,0],
 ['Август',2,0xad6222,0xffd567,0x833623,0xf0af73,1.01,.38,2],
 ['Сентябрь',3,0x8c262b,0xe19632,0x5e3331,0xe9a774,1,.46,0],
 ['Октябрь',3,0x9d431d,0xffb442,0x9b5325,0xf0b782,1.045,.62,2],
 ['Ноябрь',3,0x5c3867,0xca8d64,0xaca1a1,0xe5a27a,1,.78,1],
 ['Декабрь',0,0x533689,0xb2baf9,0xe3eaf9,0xf8b885,1.035,.87,2]
];
// Back tier first. The space between the two halves frames the campfire.
const place=[[-6.23,0,-5.24],[-4.49,0,-5.67],[-2.75,0,-5.94],
 [2.75,0,-5.94],[4.49,0,-5.67],[6.23,0,-5.24],
 [-6.45,0,.61],[-4.72,0,.28],[-2.99,0,0],[2.99,0,0],[4.72,0,.28],[6.45,0,.61]];
const order=[11,0,1,8,9,10,2,3,4,5,6,7];
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const unit=a=>mul(a,1/(hypot(...a)||1)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const mix=(a,b,k)=>a.map((v,i)=>v*(1-k)+b[i]*k);
let P,N,C,I,H;
function vertex(x,n,color,ao=1){
 P.push(x[0],x[1]*H,x[2]);N.push(...unit([n[0],n[1]/H,n[2]]));
 for(const b of [16,8,0])C.push(Math.max(1,Math.round((((color>>b)&255)/255)**2.2*255*ao)));
 C.push(255)
}
function strip(start,count){
 for(let i=0;i<count;i++){
  const a=start+i,b=start+(i+1)%count;
  I.push(a,b,a+count,b,b+count,a+count)
 }
}
function oval(v,r,color,rot=0,n=8,m=5,ao=1){
 const c=cos(rot),s=sin(rot);
 const turn=(x,y,z)=>[x*c-y*s,x*s+y*c,z];
 const start=P.length/3;
 vertex(add(v,turn(0,-r[1],0)),turn(0,-1,0),color,ao*.76);
 for(let k=1;k<m;k++){
  const t=PI*k/m,sy=-cos(t);
  for(let i=0;i<n;i++){
   const a=i*T/n,u=sin(a)*sin(t),z=cos(a)*sin(t);
   vertex(add(v,turn(r[0]*u,r[1]*sy,r[2]*z)),turn(u/r[0],sy/r[1],z/r[2]),color,ao*(.93+.07*sy))
  }
  if(k>1)strip(P.length/3-2*n,n)
 }
 const end=P.length/3;vertex(add(v,turn(0,r[1],0)),turn(0,1,0),color,ao);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;I.push(start,start+1+j,start+1+i,end,end-n+i,end-n+j)
 }
}
function dot(x,y,z,r,color){oval([x,y,z],[r,r,r],color,0,6,4)}
function stick(a,b,r,R,color,n=7){
 const axis=unit(sub(b,a)),right=unit(cross(axis,Math.abs(axis[2])<.96?[0,0,1]:[0,1,0])),out=cross(right,axis);
 const offset=P.length/3;
 for(let j=0;j<2;j++)for(let i=0;i<n;i++){
  const t=i*T/n,normal=add(mul(right,sin(t)),mul(out,cos(t)));
  vertex(add(j?b:a,mul(normal,j?R:r)),unit(add(normal,mul(axis,(r-R)/hypot(...sub(b,a))))),color,j?1:.87)
 }
 strip(offset,n)
}
function band(x,y,z,r,depth,thick,color,n=17){
 const start=P.length/3,m=6;
 for(let j=0;j<m;j++){
  const t=j*T/m;
  for(let i=0;i<n;i++){
   const a=i*T/n;
   vertex([x+(r+thick*cos(t))*sin(a),y+thick*sin(t),z+(depth+thick*cos(t))*cos(a)],
    [cos(t)*sin(a),sin(t),cos(t)*cos(a)],color)
  }
 }
 for(let j=0;j<m-1;j++)strip(start+j*n,n);
 const end=start+(m-1)*n;
 for(let i=0;i<n;i++){const k=(i+1)%n;I.push(end+i,end+k,start+i,end+k,start+k,start+i)}
}
function icon(x,y,z,r,season,index){
 if(season===0){
  for(let k=0;k<6;k++){
   const a=k*T/6,d=(v,f)=>[x+r*(v*sin(a)+f*cos(a)),y+r*(v*cos(a)-f*sin(a)),z];
   stick(d(0,0),d(1,0),r*.119,r*.078,white,5);
   for(const s of [-1,1])stick(d(.51,0),d(.83,s*.27),r*.085,r*.05,0xd7ffff,4)
  }
  dot(x,y,z+.017,r*.24,gold)
 }else if(season===1){
  for(let i=0;i<5;i++){
   const a=T*i/5;
   oval([x+r*.58*sin(a),y+r*.58*cos(a),z],[r*.37,r*.54,r*.29],[white,0xffec9c,0xffa1b1][index-2],-a,6,4)
  }dot(x,y,z+.034,r*.39,0xff9d26)
 }else if(season===2){
  for(let j=0;j<10;j++){
   const a=T*j/10;
   stick([x+r*.43*cos(a),y+r*.43*sin(a),z],[x+r*cos(a),y+r*sin(a),z],r*.186,r*.021,gold,5)
  }
  dot(x,y,z,r*.59,0xffc82d)
 }else{
  for(let j=-2;j<=2;j++){
   const a=j*.65;
   oval([x+sin(a)*r*.48,y+cos(a)*r*.5,z],[r*.26,r*.64,r*.12],[0xffad33,0xf25520,0xcc7030][index-8],-a,6,4)
  }
 }
}
function person(i){
 let [name,season,coat,accent,hair,skin,h,beard,gesture]=people[i];
 P=[];N=[];C=[];I=[];H=h;
 const frost=season===0,spring=season===1,summer=season===2,autumn=season===3;
 const side=place[order.indexOf(i)][0]<0?-1:1;
 const trim=frost?0xe1f5ff:accent,boots=0x542c23;
 // Boots, bell-shaped kaftan, overcape, woven edging and belt.
 for(const s of [-1,1])oval([s*.31,.156,.12],[.252,.165,.344],boots,0,10);
 stick([0,.23,0],[0,1.25,0],.724,.48,coat,18);
 stick([0,1.1,0],[0,1.72,0],.468,.59,coat,18);
 oval([0,.27,0],[.735,.116,.735],trim,0,16,5);
 band(0,.392,0,.687,.687,.031,gold);
 band(0,1.1,0,.5,.5,.072,boots);
 band(0,1.16,0,.511,.511,.019,gold);
 for(const s of [-1,1])stick([s*.055,.285,.725],[s*.052,1.66,.55],.025,.029,gold);
 oval([0,1.108,.558],[.148,.129,.047],gold,0,9);
 dot(0,1.11,.601,.066,accent);
 for(let k=-3;k<=3;k++){
  const a=k*.423;
  oval([sin(a)*.689,.534,cos(a)*.689],[.05,.083,.05],accent,0,5,4)
 }
 // Hands, cuffs and sleeves. Each brother has his own stance.
 for(const s of [-1,1]){
  const shoulder=[s*.435,1.663,.013];
  const elbow=[s*.655,1.311,.064];
  let hand;
  if(s===side)hand=gesture===0?[s*.76,1.49,.458]:gesture===1?[s*.764,1.026,.413]:[s*.8,1.84,.343];
  else hand=gesture===1?[s*.287,1.49,.604]:gesture===2?[s*.58,1.04,.379]:[s*.369,1.3,.501];
  const cuff=mix(elbow,hand,.735);
  oval(shoulder,[.224,.196,.204],coat);
  stick(shoulder,elbow,.225,.189,coat,10);
  dot(...elbow,.194,coat);
  stick(elbow,cuff,.189,.188,coat,9);
  stick(mix(elbow,hand,.625),mix(elbow,hand,.86),.208,.191,trim,10);
  oval(hand,[.159,.168,.155],frost?accent:skin);
  dot(...add(hand,[-s*.107,.049,.1]),.071,frost?accent:skin);
  if(s===side&&gesture===0){
   const x=hand[0],z=hand[2]+.088;
   stick([x,.061,z],[x,2.772,z],.047,.046,0xaa6026,8);
   for(const y of [.117,1.25,1.721,2.689])dot(x,y,z,.065,gold);
   dot(x,2.868,z,.164,coat);
   icon(x,2.88,z+.163,.227,season,i)
  }
  if(s===side&&gesture===2)icon(hand[0],hand[1]+.231,hand[2]+.13,.169,season,i)
 }
 oval([0,1.776,0],[.692,.216,.633],trim,0,16);
 band(0,1.686,0,.625,.578,.04,gold);
 // Carved face, cap of hair, side locks and a warm smile.
 const eye=2.53;
 oval([0,2.557,-.1],[.664,.699,.602],hair,0,16,10);
 oval([0,2.492,.104],[.597,.622,.55],skin,0,18,12);
 for(const s of [-1,1]){
  oval([s*.578,2.434,.118],[.099,.148,.104],skin);
  oval([s*.517,2.671,.292],[.115,.247,.121],hair,-s*.16);
  oval([s*.35,2.391,.539],[.106,.05,.025],0xf58c66,s*.08);
  oval([s*.221,eye,.618],[.052,.084,.033],ink,0,8);
  dot(s*.211-.01,eye+.027,.649,.019,white);
  oval([s*.221,eye+.146,.599],[.112,.03,.037],hair,-s*.13);
 }
 oval([0,2.418,.652],[.084,.081,.085],0xf5a166,0,8);
 for(let k=-3;k<3;k++){
  const v=j=>[.044*j,2.278+.0055*j*j,.629-.003*j*j];
  stick(v(k),v(k+1),.017,.017,0x882d26,5)
 }
 if(beard){
  oval([0,2.142,.401],[.531,.334,.248],hair,0,11);
  for(let k=-2;k<=2;k++){
   const l=beard*(1-.114*k*k),x=.176*k;
   oval([x,2.175-l*.316,.555-.033*k*k],[.153,.196+.28*l,.168],hair,-k*.147,9,6,.92)
  }
  for(const s of [-1,1])oval([s*.15,2.318,.665],[.188,.067,.074],hair,-s*.227,9);
  oval([0,2.244,.701],[.064,.026,.022],ink)
 }
 if(frost){
  const capHeight=i===0?.455:i===1?.32:.373;
  oval([0,2.93,-.015],[.615,capHeight,.615],coat,0,16,9);
  band(0,2.878,0,.584,.584,.126,white,18);
  band(0,3.024,0,.583,.583,.032,gold,18);
  dot(0,2.952,.669,.162,coat);
  icon(0,2.966,.821,.148,season,i);
  if(i!==0)dot(0,2.951+capHeight,0,.105,accent);
  else for(let j=-1;j<=1;j++)oval([.21*j,3.295,.197],[.076,j?.17:.236,.082],gold,-j*.28)
 }else{
  const leaf=spring?0x319152:summer?0x73862a:0xc3591c;
  // Layered curls and a wreath of spring buds, ripe grain or falling leaves.
  for(let j=-3;j<=3;j++){
   const a=j*.4;
   oval([.514*sin(a),2.918+.037*cos(j*2+i),.468*cos(a)],[.175,.174,.179],hair,-a)
  }
  band(0,3.02,0,.501,.502,.055,leaf);
  for(let j=0;j<13;j++){
   const a=j*T/13;
   oval([.516*sin(a),3.067,.519*cos(a)],[.082,.175,.069],j%2?leaf:accent,j%2?.826:-.82,6,4)
  }
  for(const j of [-1,0,1]){
   const a=j*.642;
   const x=.53*sin(a),y=3.039-(j===0?.025:0),z=.576*cos(a);
   if(!j)icon(x,y,z+.048,.175,season,i);
   else if(spring)icon(x,y,z+.033,.117,season,i);
   else if(autumn){dot(x,y,z,.094,0xc82f24);dot(x+.066,y+.063,z+.04,.071,gold)}
   else for(let k=0;k<3;k++)oval([x+j*k*.032,y+k*.072,z],[.049,.101,.036],light,-j*.68,6,4)
  }
  if(i===2||i===7)for(let j=0;j<2;j++)oval([-.404-j*.106,3.168+j*.09,.152],[.069,.21,.09],accent,.44)
 }
 return {name,pos:P,normals:N,colors:C,indices:I}
}
const obj={asset:{version:'2.0',generator:'Twelve Months | painted figurines'},scene:0,scenes:[{name:'Двенадцать месяцев',nodes:[]}],nodes:[],meshes:[],materials:[{name:'Painted wood',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.84}}],buffers:[],bufferViews:[],accessors:[]};
let offset=0;const parts=[];
function store(data,kind,type,range){
 const ar=type===5126?Float32Array.from(data):type===5123?Uint16Array.from(data):Uint8Array.from(data);
 const b=Buffer.from(ar.buffer),v={buffer:0,byteOffset:offset,byteLength:b.byteLength,target:kind==='SCALAR'?34963:34962};
 const a={bufferView:obj.bufferViews.length,componentType:type,count:ar.length/(kind==='VEC3'?3:kind==='VEC4'?4:1),type:kind};
 if(type===5121)a.normalized=true;
 if(range){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  ar.forEach((v,j)=>{lo[j%3]=Math.min(v,lo[j%3]);hi[j%3]=Math.max(v,hi[j%3])});
  a.min=lo;a.max=hi
 }
 const padded=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(padded);offset+=padded.length;parts.push(padded);
 obj.bufferViews.push(v);obj.accessors.push(a);return obj.accessors.length-1
}
for(let i=0;i<12;i++){
 const fig=person(i);
 if(fig.pos.length/3>=65536)throw Error('Too many vertices');
 obj.scenes[0].nodes.push(i);obj.nodes.push({name:fig.name,mesh:i,translation:place[order.indexOf(i)]});
 obj.meshes.push({name:fig.name,primitives:[{material:0,indices:store(fig.indices,'SCALAR',5123),attributes:{
  POSITION:store(fig.pos,'VEC3',5126,true),NORMAL:store(fig.normals,'VEC3',5126),COLOR_0:store(fig.colors,'VEC4',5121)}}]})
}
obj.buffers.push({byteLength:offset});
const raw=Buffer.from(JSON.stringify(obj)),json=Buffer.alloc(Math.ceil(raw.length/4)*4,32);raw.copy(json);
const head=Buffer.alloc(20);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+offset,8);head.writeUInt32LE(json.length,12);head.write('JSON',16);
const binary=Buffer.alloc(8);binary.writeUInt32LE(offset);binary.write('BIN',4);
const file=path.resolve(__dirname,'../../winter/models/months.glb');
fs.writeFileSync(file,Buffer.concat([head,json,binary,...parts]));
console.log('Figures:',obj.nodes.length,'Bytes:',fs.statSync(file).size)
