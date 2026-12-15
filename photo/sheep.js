'use strict';
// Animation for the Tripo sheep. Positions are in the bind pose of goat.glb.
// The feet never inherit the motion of the neck, ears, tail or ribcage.
(function(root){
 const {model,raster}=root.WinterModels;
 const {sin,cos,PI,max,min,abs}=Math;
 function ramp(x,a,b){
  const t=min(1,max(0,(x-a)/(b-a)));
  return t*t*(3-2*t)
 }
 function pulse(t,start,peak,end){
  return ramp(t,start,peak)*ramp(t,end,peak)
 }
 function movement(time,since){
  const t=time*.001,u=since*.001,phase=2*PI*t;
  const look=pulse(u,0,.39,1.9);
  const nod=pulse(u,.07,.29,.6)-.58*pulse(u,.38,.66,1.13)+.35*pulse(u,.76,.96,1.4);
  const listen=pulse(t%8.9,3.2,4.4,6.6);
  const twitch=pulse(t%6.1,1.06,1.22,1.53)+pulse(u,.11,.32,.55);
  return {
   turn:.08*sin(phase/6.2)+.17*listen+.36*look,
   nod:.042*sin(phase/3.5)+.042*listen+.20*nod,
   ear:.28*twitch-.105*pulse(u,.38,.51,.8),
   tail:.12*sin(phase/4.4)+.47*sin(phase*2.5)*pulse(t%5.7,1.42,2,2.9)+.73*sin(u*15)*pulse(u,0,.36,1.64),
   chest:.5-.5*cos(phase/3.5),
   blink:max(pulse(t%7.2,1.85,1.96,2.09),pulse(t%7.2,5.84,5.92,6.05),pulse(u,.26,.35,.46))
  }
 }
 function prepare(mesh){
  const {rig,vertices:p}=mesh,n=p.length/3;
  const head=new Float32Array(n),tail=new Float32Array(n),ear=new Float32Array(n),chest=new Float32Array(n);
  mesh.eye=new Uint8Array(n);
  const neck=rig.names.map(name=>name.includes('Head_')||/^bone_(12|13|18|19|20|21)$/.test(name));
  for(let i=0;i<n;i++){
   const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
   for(let j=i*4;j<i*4+4;j++)if(neck[rig.joints[j]])head[i]+=rig.weights[j];
   head[i]=max(head[i],ramp(y,.64,.75)*ramp(x,.02,-.08));
   tail[i]=ramp(x,.302,.392)*ramp(y,.48,.586);
   ear[i]=ramp(y,.66,.703)*ramp(y,.78,.75)*max(ramp(z,.157,.216),ramp(-z,.004,.05)*ramp(-x,.355,.404));
   chest[i]=ramp(y,.19,.46)*ramp(.37-x,0,.25)*(1-head[i])*(1-tail[i]);
   mesh.eye[i]=x<-.29&&y>.59&&y<.74?1:0
  }
  return {head,tail,ear,chest}
 }
 // The eyes are painted into the skin. Shade a moving upper eyelid on
 // the original surface so it stays attached when the head turns.
 function lid(pixels,k,a,b,d,w,u,s,light){
  const p=this.vertices;
  const x=p[a]*w+p[b]*u+p[d]*s,y=p[a+1]*w+p[b+1]*u+p[d+1]*s,z=p[a+2]*w+p[b+2]*u+p[d+2]*s;
  const near=z>.13;
  if(z>.085&&z<.124||z<0)return;
  const dx=near?(x+.355)*.88+(z-.161)*.47:-(x+.422)*.49+(z-.034)*.87;
  const dy=y-.660-(near?.32:-.44)*dx;
  const r=(dx/.029)**2+(dy/.017)**2;
  if(r>=1.25)return;
  const edge=.022-.032*this.blink+.006*(dx/.029)**2;
  const mask=ramp(r,1.24,.72)*ramp(dy,edge-.002,edge+.001);
  const lash=.25+.75*ramp(dy-edge,0,.004);
  for(let i=0;i<3;i++){
   const skin=(i===0?190:i===1?127:64)*light*lash;
   pixels[k+i]+=(skin-pixels[k+i])*mask
  }
 }
 function project(mesh,rig,pose,w,h,yaw=.6){
  const {vertices:p,normals:n,uv,projected:v,light:c,texture}=mesh;
  const {head,tail,ear,chest}=rig;
  const ca=cos(yaw),sa=sin(yaw),cp=cos(.11),sp=sin(.11);
  const cy=cos(pose.turn),sy=sin(pose.turn),cn=cos(pose.nod),sn=sin(pose.nod);
  const ct=cos(pose.tail),st=sin(pose.tail);
  mesh.blink=pose.blink;
  for(let j=0,i=0;i<p.length;j++,i+=3){
   let x=p[i],y=p[i+1],z=p[i+2],nx=n[i],ny=n[i+1],nz=n[i+2];
   if(head[j]>.001){
    const r=head[j],side=z>.1?1:-1;
    y+=ear[j]*pose.ear*(side>0?-.104:-.075);
    z+=ear[j]*pose.ear*side*.027;
    const a=x+.28,b=y-.619,d=z-.042;
    const turned=a*cy+d*sy;
    x+=r*(turned*cn-b*sn-a);
    y+=r*(turned*sn+b*cn-b);
    z+=r*(d*cy-a*sy-d);
    const nn=nx*cy+nz*sy;
    nz+=r*(nz*cy-nx*sy-nz);
    nx+=r*(nn*cn-ny*sn-nx);
    ny+=r*(nn*sn+ny*cn-ny)
   }
   if(tail[j]>0){
    const l=x-.306;
    x+=tail[j]*(l*ct+z*st-l);
    z+=tail[j]*(z*ct-l*st-z);
    y+=tail[j]*.019*pose.tail
   }
   y+=pose.chest*(chest[j]*.011+head[j]*.004);
   z+=pose.chest*chest[j]*z*.05;
   const u=x*ca+z*sa,d=z*ca-x*sa;
   v[i]=w*.5+h*.951*(u-.00246);
   v[i+1]=h*(.962-.951*(y*cp-d*sp));
   v[i+2]=y*sp+d*cp;
   const xx=nx*ca+nz*sa,zz=nz*ca-nx*sa;
   const key=max(0,-.43*xx+.73*ny+.54*zz);
   const rim=max(0,.6*xx+.45*ny-.67*zz);
   c[i]=uv[j*2]*(texture.width-1)+.5;
   c[i+1]=uv[j*2+1]*(texture.height-1)+.5;
   c[i+2]=.627+.415*key+.17*rim+.1*ny
  }
 }
 function create(mesh,texture){
  const rig=prepare(mesh),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  mesh.texture=texture;mesh.lid=lid;
  let frame,depth,stamp=-1,lastAction=-1,action=-10000;
  function render(time,capture){
   const h=capture?1088:272,w=Math.round(h*926/1024);
   if(!frame||h!==canvas.height){
    canvas.height=h;canvas.width=w;
    frame=ctx.createImageData(w,h);depth=new Float32Array(w*h);stamp=-1
   }
   // Reuse a resting pose between fire frames. Keep the greeting responsive.
   if(stamp>=0&&lastAction===action&&time-stamp<(capture?1:time-action<1900?40:75))return canvas;
   const pose=movement(time,time-action);
   if(capture)pose.blink=0;
   project(mesh,rig,pose,w,h);
   depth.fill(-10);frame.data.fill(0);
   raster(mesh,frame.data,depth,w,h);
   ctx.putImageData(frame,0,0);stamp=time;lastAction=action;
   return canvas
  }
  return {render,greet:time=>{action=time}}
 }
 async function load(){
  const res=await fetch('../winter/models/goat.glb');
  if(!res.ok)throw Error('Sheep unavailable');
  const data=model(await res.arrayBuffer());
  const url=URL.createObjectURL(data.texture());
  try{
   const img=new Image();img.src=url;await img.decode();
   const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
   return create(data.meshes[0],ctx.getImageData(0,0,c.width,c.height))
  }finally{URL.revokeObjectURL(url)}
 }
 root.WinterSheep={load,create,prepare,project,movement,lid}
})(typeof window==='undefined'?{WinterModels:require('./models.js').WinterModels,set WinterSheep(api){module.exports=api}}:window);
