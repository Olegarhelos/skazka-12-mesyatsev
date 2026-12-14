// Run with Node. The original campfire is in the project's archived classroom quest.
// Optional first argument: its original fire.glb, for checkouts without git history.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const src=process.argv[2]?fs.readFileSync(process.argv[2]):execFileSync('git',['show','1ba9ec72691b74e2faa6051063629c3076d4f361:trail/assets/fire.glb'],{cwd:root});
const n=src.readUInt32LE(12),original=JSON.parse(src.subarray(20,20+n));
function read(i){
 const view=original.bufferViews[original.accessors[i].bufferView],p=28+n+view.byteOffset;
 const Type=[Float32Array,Float32Array,Uint8Array,Uint16Array][i];
 return new Type(Uint8Array.from(src.subarray(p,p+view.byteLength)).buffer)
}
const xyz=read(0),norm=read(1),rgba=read(2),tri=read(3);
const limit=1886;
if(xyz.length!==3829*3||rgba[limit*4]!==231)throw Error('Expected the original campfire model');
const g={asset:{version:'2.0',generator:'Twelve Months • campfire'},scene:0,scenes:[{nodes:[0]}],
 nodes:[{name:'Campfire',children:[1,2]},{name:'Logs and stones',mesh:0},{name:'Living flame',mesh:1}],
 meshes:[],buffers:[],bufferViews:[],accessors:[],extensionsUsed:['KHR_materials_unlit'],
 materials:[{name:'Hearth',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.89}},
 {name:'Firelight',doubleSided:true,extensions:{KHR_materials_unlit:{}},pbrMetallicRoughness:{metallicFactor:0}}]};
const parts=[];let bytes=0;
function acc(values,type='VEC3',storage=Float32Array,bounds=false){
 const ar=new storage(values),data=Buffer.from(ar.buffer),size={VEC3:3,VEC4:4,SCALAR:1}[type];
 const a={bufferView:g.bufferViews.length,componentType:storage===Uint16Array?5123:storage===Uint8Array?5121:5126,count:values.length/size,type};
 if(storage===Uint8Array)a.normalized=true;
 if(bounds){
  a.min=[];a.max=[];
  for(let i=0;i<size;i++){let lo=Infinity,hi=-Infinity;for(let j=i;j<ar.length;j+=size){lo=Math.min(lo,ar[j]);hi=Math.max(hi,ar[j])}a.min.push(lo);a.max.push(hi)}
 }
 g.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:data.length});
 const padded=Buffer.alloc(Math.ceil(data.length/4)*4);data.copy(padded);
 parts.push(padded);bytes+=padded.length;g.accessors.push(a);return g.accessors.length-1
}
const points=v=>acc(v,'VEC3',Float32Array,true);
const indices=v=>acc(v,'SCALAR',Uint16Array);
const colors=v=>acc(v,'VEC4',Uint8Array);
const stone=rgba.slice(0,limit*4);
for(let i=0;i<limit;i++){
 const x=xyz[3*i],z=xyz[3*i+2],y=xyz[3*i+1];
 const l=Math.max(0,.48-Math.hypot(x,z)+y*.48)**2;
 for(let j=0;j<3;j++)stone[i*4+j]=Math.min(255,stone[i*4+j]+l*[379,61,8][j]);
}
g.meshes.push({name:'Hearth',primitives:[{attributes:{POSITION:points(xyz.slice(0,3*limit)),NORMAL:acc(norm.slice(0,limit*3)),COLOR_0:colors(stone)},indices:indices(tri.filter(i=>i<limit)),material:0}]});
const twopi=2*Math.PI,loop=1.8,position=[],tints=[],faces=[],morph=Array.from({length:8},()=>[]);
const {cos,sin,pow}=Math;
const rgb=c=>[16,8,0].map(b=>Math.round(pow(((c>>b)&255)/255,2.2)*255));
// Each plume bends and rises at different speeds. The phase lags with height,
// carrying the disturbance up the plume. Coefficients make a seamless loop.
function plume(j,radius,height,width,base,palette){
 const az=j*2.39996,N=7,offset=position.length/3;
 for(let k=0;k<8;k++){
  const t=k/7;
  const taper=[.63,.98,1,.82,.64,.435,.21,.012][k];
  const drift=.04*sin(5*t+az)*t,spread=radius*(1+.47*t-.5*t*t);
  const midX=cos(az)*spread+drift,midZ=sin(az)*spread+.038*cos(6*t+az)*t;
  const col=rgb(palette[k]);
  for(let i=0;i<N;i++){
   const a=i*twopi/N+.26*k+.17*j,r=taper*width*(1+.13*sin(i*4.3+j));
   const x=r*cos(a),z=r*sin(a);
   position.push(midX+x,base+height*t,midZ+z);
   const fac=.91+.09*cos(a-1.8);
   tints.push(...col.map((v,c)=>Math.round(c?v*fac:v)),255);
   for(let m=0;m<4;m++){
    const lag=az*(1.2+m*.87)-t*(3.1+m*.6),strength=[.63,1,.84,.42][m];
    for(let b=0;b<2;b++){
     const angle=lag+b*Math.PI/2,s=strength*t;
     morph[m*2+b].push(
      s*.028*cos(angle)+.105*x*sin(angle),
      s*height*.097*sin(angle+1.8),
      s*.024*sin(angle)-.095*z*cos(angle))
    }
   }
   if(k>0){const a0=offset+(k-1)*N+i,a1=offset+(k-1)*N+(i+1)%N;faces.push(a0,a0+N,a1,a1,a0+N,a1+N)}
  }
 }
}
const red=[0xffe483,0xfff598,0xffca42,0xff8c17,0xff6611,0xff4911,0xff3313,0xff8a21];
const amber=[0xffdd68,0xfff9b2,0xffed6a,0xffcc28,0xffa112,0xff8416,0xff5a16,0xffa822];
const core=[0xffe879,0xfffbd2,0xffffce,0xfffa9c,0xffe354,0xffc631,0xff9c1c,0xffe651];
plume(0,0,.655,.126,.236,amber);
for(let i=1;i<=8;i++)plume(i,.112,.388+.176*(.5+.5*sin(4.4*i)),.078,.217,i%3?red:amber);
for(let i=9;i<=17;i++)plume(i,.172,.225+.116*(.5+.5*cos(i*3.5)),.058,.194,i%2?core:amber);
g.meshes.push({name:'Flames',weights:[0,1,0,1,0,1,0,1],primitives:[{attributes:{POSITION:points(position),COLOR_0:colors(tints)},indices:indices(faces),material:1,targets:morph.map(m=>({POSITION:points(m)}))}]});
const times=Array.from({length:61},(_,i)=>loop*i/60),timeIndex=acc(times,'SCALAR',Float32Array,true);
const anim={name:'Fire',samplers:[],channels:[]};
function channel(node,field,type,values){
 anim.channels.push({sampler:anim.samplers.length,target:{node,path:field}});
 anim.samplers.push({input:timeIndex,output:acc(values,type),interpolation:'LINEAR'})
}
channel(2,'weights','SCALAR',times.flatMap(t=>[1,2,3,4].flatMap(k=>[sin(twopi*k*t/loop),cos(twopi*k*t/loop)])));
// Tiny rising coals fade by shrinking at either end of their paths.
const coal=[0,1,0,-.56,0,0,0,0,.56,.56,0,0,0,0,-.56,0,-1,0];
g.meshes.push({name:'Ember',primitives:[{material:1,attributes:{POSITION:points(coal),COLOR_0:colors(Array(6).fill([255,171,39,255]).flat())},indices:indices([0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4])}]});
for(let i=0;i<11;i++){
 const id=g.nodes.length,phi=i*2.4,pts=[],sizes=[];
 for(const t of times){
  const u=(t/loop*(1+i%2)+i*.618)%1,r=.014*Math.min(1,u*11,(1-u)*7);
  pts.push(.162*cos(phi)+.049*sin(phi+6*u),.365+u*(.51+.07*cos(phi)),.16*sin(phi)+.056*u);
  sizes.push(r,r*1.51,r)
 }
 g.nodes[0].children.push(id);g.nodes.push({mesh:2,name:'Ember '+i,translation:pts.slice(0,3),scale:sizes.slice(0,3)});
 channel(id,'translation','VEC3',pts);channel(id,'scale','VEC3',sizes)
}
g.animations=[anim];g.buffers=[{byteLength:bytes}];
const json=Buffer.from(JSON.stringify(g)),aligned=Buffer.alloc(Math.ceil(json.length/4)*4,32);json.copy(aligned);
const header=Buffer.alloc(20),binary=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+aligned.length+bytes,8);
header.writeUInt32LE(aligned.length,12);header.write('JSON',16);binary.writeUInt32LE(bytes);binary.write('BIN',4);
fs.writeFileSync(path.join(root,'winter/models/fire.glb'),Buffer.concat([header,aligned,binary,...parts]));
console.log('Animated campfire',g.meshes.length,'meshes,',anim.channels.length,'tracks,',loop,'seconds')
