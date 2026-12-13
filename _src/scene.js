import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export function makeScene(parent,onLose){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.outputEncoding=T.sRGBEncoding;
 parent.append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',onLose);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,9000);
 cam.position.z=4000;
 const main=new T.DirectionalLight(0xfff0d8,1.16),rim=new T.DirectionalLight(0xa6efff,1.01);
 main.position.set(-3,6,5);rim.position.set(3,3,-4);
 scene.add(main,rim,new T.HemisphereLight(0xfafcff,0xffdacf,1.02));
 const group=new T.Group();scene.add(group);
 const loader=new GLTFLoader(),models={};
 const tex=document.createElement('canvas');tex.width=tex.height=128;
 const ctx=tex.getContext('2d'),shade=ctx.createRadialGradient(64,64,0,64,64,64);
 shade.addColorStop(0,'#031628bf');shade.addColorStop(.5,'#02192f77');shade.addColorStop(1,'#01152900');ctx.fillStyle=shade;ctx.fillRect(0,0,128,128);
 const shadow=new T.Mesh(new T.PlaneGeometry(1,.16),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}));
 group.add(shadow);
 async function load(name){
  const obj=(await loader.loadAsync('winter/models/'+name+'.glb')).scene;
  const body=new T.Group(),box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3());
  const d=Math.max(size.x,size.y,size.z);obj.position.sub(box.getCenter(new T.Vector3()));body.add(obj);
  obj.traverse(o=>{
    if(o.isBone&&o.name.includes('Head_1'))body.head={o,q:o.quaternion.clone()};
    if(o.isMesh){o.frustumCulled=false;o.material.roughness=.81;o.material.metalness=0}
  });
  body.visible=false;body.scale.setScalar(1/d);body.unit=1/d;body.height=size.y/d;group.add(body);
  models[name]=body
 }
 load('goat').catch(onLose);load('fir').catch(()=>{});load('flowers').catch(()=>{});
 let w=0,h=0,visible=false;
 return {
  resize(W,H,r){w=W;h=H;Object.assign(cam,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});cam.updateProjectionMatrix();renderer.setPixelRatio(r);renderer.setSize(w,h,false)},
  draw(s,t){
   if(!s){if(visible){renderer.clear();visible=false}return false}
   visible=true;
   const goat=models.goat,fir=models.fir,flowers=models.flowers;
   group.position.set(s.x-w/2,h/2-s.y,0);group.scale.setScalar(s.size);group.rotation.z=s.roll||0;
   const bounce=s.bounce||0,breath=.009*Math.sin(t*.0035);
   shadow.position.set(0,-.47,-.65);shadow.scale.x=1-bounce*.8;
   if(goat){
    const a=s.reveal??1;
    goat.scale.set(goat.unit,goat.unit*(1+breath),goat.unit);
    goat.position.set(.36*(1-a),bounce,-.38*(1-a));
    goat.rotation.set(.065,(s.yaw??.49)+.11*Math.sin(t*.00092),-.06*bounce,'YXZ');
    if(goat.head){
      const {o,q}=goat.head;
      o.quaternion.copy(q);o.rotateX(.055*Math.sin(t*.002)+bounce*.72);o.rotateY(.1*Math.sin(t*.0016))
    }
    goat.visible=true
   }
   if(fir){
    fir.visible=s.fir>0;
    if(fir.visible){fir.position.set(.46,-.52+s.fir*.5,.23);fir.scale.setScalar(fir.unit*s.fir);fir.rotation.y=.24}
   }
   if(flowers){
    flowers.visible=!!s.prize;
    if(s.prize){flowers.position.set(-.40,-.31,.4);flowers.rotation.x=.18;flowers.scale.setScalar(flowers.unit*.46)}
   }
   renderer.render(scene,cam);return !!goat
  }
 }
}
