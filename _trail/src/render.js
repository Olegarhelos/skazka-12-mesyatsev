import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const pi=Math.PI;
export function makeRenderer(parent,read,lose) {
  const scene=new T.Scene(), lens=new T.PerspectiveCamera(), demo=new T.OrthographicCamera(-1,1,1,-1,.1,6000);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.outputEncoding=T.sRGBEncoding;
  parent.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',lose);
  const skyLight=new T.HemisphereLight(0xf0fbff,0xdaced3,.69);
  const key=new T.DirectionalLight(0xffeac7,.95),rim=new T.DirectionalLight(0xbcf0ff,.72);
  key.position.set(-3,6,5);rim.position.set(2,3,-4);
  const root=new T.Group(), pivot=new T.Group();
  scene.add(key,skyLight,rim,root);root.add(pivot);root.matrixAutoUpdate=false;
  const shadow=new T.Mesh(new T.PlaneGeometry(1,.18),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
  const sc=document.createElement('canvas');sc.width=sc.height=64;
  const c=sc.getContext('2d'),shade=c.createRadialGradient(32,32,.2,32,32,32);
  shade.addColorStop(0,'#001328c4');shade.addColorStop(1,'#07284500');c.fillStyle=shade;c.fillRect(0,0,64,64);
  shadow.material.map=new T.CanvasTexture(sc);shadow.position.set(0,-.46,-.36);root.add(shadow);
  const loader=new GLTFLoader(),bank={};
  function get(i) {
    if(!bank[i])bank[i]=(async()=>{
      const buf=await read(['fir','flowers','fire','goat'][i]+'.glb');
      const model=(await loader.parseAsync(buf,'')).scene;
      const box=new T.Box3().setFromObject(model),mid=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
      const norm=new T.Group();
      model.position.sub(mid);norm.add(model);
      const d=Math.max(size.x,size.y,size.z);
      norm.scale.setScalar(1/d);
      let head=null;
      model.traverse(o=>{
        if(o.isBone&&o.name.includes('Head_1'))head=o;
        if(!o.isMesh)return;
        o.frustumCulled=false;
        if(o.material){o.material.metalness=0;o.material.roughness=.8;}
      });
      const q=head&&head.quaternion.clone();
      return {norm,head,q,base:size.y/d};
    })();
    return bank[i];
  }
  let active=null,idx=-1,W=1,H=1;
  const m=new T.Matrix4(),adjust=new T.Matrix4(),vec=new T.Vector3();
  return {
    half(){return active?active.base*.485:.48},
    async select(i,valid){
      const item=await get(i);if(!valid())return;
      active=item;idx=i;pivot.clear();pivot.add(item.norm);shadow.position.y=-.488*item.base;
    },
    resize(w,h,dpr) {
      W=w;H=h;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      Object.assign(demo,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});demo.position.z=2300;demo.updateProjectionMatrix();
    },
    track(proj,world,dims,vw,vh){
      const ratio=Math.max(W/vw,H/vh);
      lens.projectionMatrix.fromArray(proj);
      lens.projectionMatrix.elements[0]*=vw*ratio/W;
      lens.projectionMatrix.elements[5]*=vh*ratio/H;
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
      const [a,b]=dims;
      m.fromArray(world).multiply(adjust.makeScale(a,a,a).setPosition(a/2,b/2,0));
      function project(x,y){vec.set(x,y,0).applyMatrix4(m).project(lens);return [(1+vec.x)*W/2,(1-vec.y)*H/2]}
      const [x,y]=project(0,0), [x1,y1]=project(-.5,0),[x2,y2]=project(.5,0),[x3,y3]=project(0,-.5),[x4,y4]=project(0,.5);
      const span=Math.sqrt(Math.abs((x2-x1)*(y4-y3)-(x4-x3)*(y2-y1)));
      if(!Number.isFinite(span)||span<5||span>Math.max(W,H)*3)return null;
      return {x,y,span};
    },
    draw(live,show,x,y,s,t,spin,won,delta,power,reduced){
      if(!show||!active){renderer.clear();return}
      const {head,q}=active;
      const pulse=delta<1000&&delta>0?Math.sin(pi*delta/1000):0;
      const bounce=reduced?0:pulse*(idx===3?.22:.065);
      if(live) root.matrix.copy(m);
      else root.matrix.makeScale(s,s,s).setPosition(x-W/2,H/2-y,0);
      root.matrixWorldNeedsUpdate=true;
      pivot.position.set(0,bounce,0);
      const angle=reduced?0:Math.sin(t*.00075)*.13;
      pivot.rotation.set([.05,.22,.29,.08][idx],spin+angle+[0,.07,0,.44][idx],0,'YXZ');
      pivot.scale.setScalar(1+(reduced?0:pulse*.065));
      if(idx===2)pivot.scale.y*=.76+power*.08+(reduced?0:Math.sin(t*.011)*.025);
      if(head){head.quaternion.copy(q);head.rotateX(reduced?0:.03*Math.sin(t*.002)+pulse*.12)}
      shadow.visible=!live;shadow.scale.set(idx===0?.8:1,1,1);
      key.intensity=(idx===3?1.32:.85)+(won?.16:0);
      skyLight.intensity=idx===3?.95:.6;
      renderer.render(scene,live?lens:demo)
    }
  };
}
