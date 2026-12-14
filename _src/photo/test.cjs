const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {WinterModels}=require('../../photo/models.js');
const fake={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(f){this.pixels=f.data}};
global.document={createElement(){return {getContext(){return fake}}}};
async function check(){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const T=await import('three');
 for(const name of ['fire','flowers']){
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
  const render=(t,yaw,hq=false)=>{
   const canvas=model.render(t,yaw,hq),pixels=fake.pixels;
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
