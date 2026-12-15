const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {WinterModels}=require('../../photo/models.js');
const fake={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(f){this.pixels=f.data}};
global.document={createElement(){return {getContext(){return fake}}}};
function checkSheep(){
 const sheep=require('../../photo/sheep.js');
 const raw=fs.readFileSync(path.join(__dirname,'../../winter/models/goat.glb'));
 const data=WinterModels.model(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const m=data.meshes[0],weights=sheep.prepare(m);
 assert.equal(data.texture().type,'image/jpeg');
 const texture={data:new Uint8ClampedArray(4*16*16).fill(152),width:16,height:16};
 m.texture=texture;
 const w=289,h=320;
 const base=sheep.movement(0,10000);
 sheep.project(m,weights,base,w,h);
 const start=m.projected.slice();
 let head=0,tail=0,feet=0;
 for(let i=0;i<180;i++){
  const pose=sheep.movement(i*141,i*51%2350);
  sheep.project(m,weights,pose,w,h);
  for(let j=0;j<start.length;j+=3){
   const x=m.projected[j],y=m.projected[j+1];
   assert.ok(x>0&&x<w&&y>0&&y<h,'Sheep clipped');
   const delta=Math.max(Math.abs(start[j]-x),Math.abs(start[j+1]-y));
   if(m.vertices[j+1]<.085)feet=Math.max(feet,delta);
   if(weights.head[j/3]>.9)head=Math.max(head,delta);
   if(weights.tail[j/3]>.9)tail=Math.max(tail,delta)
  }
 }
 assert.ok(head>12&&tail>7&&feet<.01);
 const animal=sheep.create(m,texture);
 animal.render(900,false);
 const idle=fake.pixels.slice();
 animal.greet(900);animal.render(1250,false);
 assert.notDeepEqual(idle,fake.pixels);
 animal.render(1250,true);
 assert.equal(m.blink,0);
 console.log('Sheep movement, framing and eyes in capture ok')
}
async function check(){
 checkSheep();
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const T=await import('three');
 for(const name of ['fire','flowers','months']){
  const raw=fs.readFileSync(path.join(__dirname,'../../winter/models',name+'.glb'));
  const bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);
  const gltf=await new GLTFLoader().parseAsync(bytes,'');
  const bounds=new T.Box3().setFromObject(gltf.scene);
  assert.ok(!bounds.isEmpty());
  if(name==='fire'){
   const clip=gltf.animations[0];assert.ok(clip.validate());
   const mixer=new T.AnimationMixer(gltf.scene);mixer.clipAction(clip).play();
   const flame=gltf.scene.getObjectByName('Living_flame');
   mixer.setTime(.4);const a=flame.morphTargetInfluences.slice();
   mixer.setTime(1.2);assert.notDeepEqual(flame.morphTargetInfluences,a);
   console.log(clip.name,clip.duration,clip.tracks.length)
  }
  const model=WinterModels.create(name,bytes);
  const render=(t,yaw,hq=false,which=-1)=>{
   const canvas=model.render(t,yaw,hq,which),pixels=fake.pixels;
   let count=0,border=0;
   for(let i=3;i<pixels.length;i+=4){
    if(!pixels[i])continue;
    const p=i>>2;count++;
    if(p<canvas.width||p>=canvas.width*(canvas.height-1)||p%canvas.width===0||p%canvas.width===canvas.width-1)border++
   }
   assert.ok(count>canvas.width*canvas.height*.105);
   assert.equal(border,0,'model clipping '+name+' at '+yaw+' / '+t);
   return crypto.createHash('sha256').update(pixels).digest('hex')
  };
  if(name==='months'){
   const names='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
   assert.deepEqual(gltf.scene.children.map(o=>o.name),names);
   const group=render(0,0),portraits=new Set();
   if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],name+'.rgba'),fake.pixels);
   render(0,0,true);
   for(let i=0;i<12;i++){
    const face=render(0,0,false,i);portraits.add(face);
    if(process.argv[2]&&[0,3,6,9].includes(i))fs.writeFileSync(path.join(process.argv[2],name+i+'.rgba'),fake.pixels);
    for(let j=1;j<12;j++)assert.notEqual(face,render(0,j*Math.PI/6,false,i));
    render(0,0,true,i)
   }
   assert.equal(portraits.size,12);
   assert.equal(render(5,0),group);
   console.log(name,'ok');continue
  }
  const base=render(0,.14);
  if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],name+'.rgba'),fake.pixels);
  assert.notEqual(base,render(0,1.1));
  if(name==='fire')assert.notEqual(base,render(260,.14));
  for(let i=0;i<36;i++)render(i*50,i*Math.PI/6);
  render(630,-.27,true);
  console.log(name,'ok')
 }
}
check().catch(err=>{console.error(err);process.exitCode=1});
