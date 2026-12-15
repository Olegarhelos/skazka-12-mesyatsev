'use strict';
// Small software 3D renderer for the bundled assets in winter/models.
// The camera and the JPEG compositor can use the same pose even without WebGL.
(function(root){
 const types={5121:Uint8Array,5123:Uint16Array,5126:Float32Array};
 function model(bytes){
  const header=new DataView(bytes);
  if(header.getUint32(0,true)!==0x46546c67)throw Error('Expected GLB');
  const end=20+header.getUint32(12,true);
  const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,end-20)));
  // Bundled files use packed attributes, identity parents and linear tracks.
  function field(i){
   const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
   return new types[a.componentType](bytes,end+8+(v.byteOffset||0)+(a.byteOffset||0),n*a.count)
  }
  const faces=g.nodes.map(node=>{
   if(node.mesh==null)return null;
   const p=g.meshes[node.mesh].primitives[0],attr=p.attributes;
   const vertices=field(attr.POSITION);
   const skin=node.skin==null?null:g.skins[node.skin];
   return {vertices,indices:field(p.indices),tints:attr.COLOR_0==null?null:field(attr.COLOR_0),
    uv:attr.TEXCOORD_0==null?null:field(attr.TEXCOORD_0),
    rig:skin&&{joints:field(attr.JOINTS_0),weights:field(attr.WEIGHTS_0),names:skin.joints.map(id=>g.nodes[id].name)},
    normals:attr.NORMAL==null?null:field(attr.NORMAL),
    deltas:(p.targets||[]).map(m=>field(m.POSITION)),
    scale:node.scale||[1,1,1],translation:node.translation||[0,0,0],
    weights:g.meshes[node.mesh].weights||[],
    projected:new Float32Array(vertices.length),light:new Float32Array(vertices.length)}
  });
  const clip=g.animations?.[0],tracks=(clip?.channels||[]).map(channel=>{
   const sampler=clip.samplers[channel.sampler],times=field(sampler.input),values=field(sampler.output);
   const n=values.length/times.length,record=faces[channel.target.node],key=channel.target.path;
   record[key]=new Float32Array(n);
   return t=>{
    const p=(t/1000%times[times.length-1])/times[times.length-1]*(times.length-1);
    const i=Math.min(times.length-2,Math.floor(p)),alpha=p-i;
    for(let j=0;j<n;j++)record[key][j]=values[i*n+j]*(1-alpha)+values[(i+1)*n+j]*alpha
   }
  });
  function texture(){
   const image=g.images[0],view=g.bufferViews[image.bufferView];
   return new Blob([new Uint8Array(bytes,end+8+(view.byteOffset||0),view.byteLength)],{type:image.mimeType})
  }
  return {meshes:faces.filter(Boolean),texture,animate:t=>{for(const tr of tracks)tr(t)}}
 }
 function project(mesh,size,fire,angle,pose){
  const {vertices:xyz,normals,tints,deltas,scale,weights,projected:v,light:c}=mesh;
  const translation=pose?[0,0,0]:mesh.translation;
  const pitch=pose?.10:fire?.256:.21,ca=Math.cos(angle),sa=Math.sin(angle),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const k=pose?.k??size/(fire?1.218:1.013);
  const cx=pose?.x??size*.5,cy=pose?.y??size*(fire?.865:.90),cz=pose?.z??0;
  for(let i=0,j=0;i<xyz.length;i+=3,j+=4){
   let x=xyz[i]*scale[0]+translation[0],y=xyz[i+1]*scale[1]+translation[1],z=xyz[i+2]*scale[2]+translation[2];
   for(let m=0;m<deltas.length;m++){
    const w=weights[m],d=deltas[m];x+=d[i]*w;y+=d[i+1]*w;z+=d[i+2]*w
   }
   const u=x*ca+z*sa,d=z*ca-x*sa;
   v[i]=cx+k*u;v[i+1]=cy-k*(y*cp-d*sp);
   v[i+2]=cz+y*sp+d*cp;
   let key=1,rim=0;
   if(normals){
    const nx=normals[i]*ca+normals[i+2]*sa,ny=normals[i+1],nz=normals[i+2]*ca-normals[i]*sa;
    key=.46+.72*Math.max(0,-.46*nx+.69*ny+.56*nz)+.13*Math.max(0,ny);
    rim=.22*Math.max(0,.48*nx+.4*ny-.75*nz);
    if(fire)key*=.92
   }
   for(let m=0;m<3;m++){
    const l=key+rim*(m===0?.72:1);
    c[i+m]=Math.min(255,255*Math.pow(tints[j+m]/255*l,1/2.2))
   }
  }
 }
 function raster(mesh,pixels,zbuffer,size,rows=size){
  const v=mesh.projected,c=mesh.light,idx=mesh.indices;
  const texture=mesh.texture;
  for(let f=0;f<idx.length;f+=3){
   const a=idx[f]*3,b=idx[f+1]*3,d=idx[f+2]*3;
   const x=v[a],y=v[a+1],bx=v[b]-x,by=v[b+1]-y,dx=v[d]-x,dy=v[d+1]-y;
   const det=bx*dy-by*dx;
   if(Math.abs(det)<.0001)continue;
   const x0=Math.max(0,Math.ceil(Math.min(x,v[b],v[d]))),x1=Math.min(size-1,Math.floor(Math.max(x,v[b],v[d])));
   const y0=Math.max(0,Math.ceil(Math.min(y,v[b+1],v[d+1]))),y1=Math.min(rows-1,Math.floor(Math.max(y,v[b+1],v[d+1])));
   const uStep=dy/det,vStep=-by/det;
   for(let row=y0;row<=y1;row++){
    let u=((x0-x)*dy-(row-y)*dx)/det,s=((row-y)*bx-(x0-x)*by)/det,p=row*size+x0;
    for(let col=x0;col<=x1;col++,p++,u+=uStep,s+=vStep){
     const w=1-u-s;
     if(w<-.00001||s<-.00001||u<-.00001)continue;
     const z=w*v[a+2]+u*v[b+2]+s*v[d+2];
     if(z<=zbuffer[p])continue;
     zbuffer[p]=z;
     if(texture){
      const tx=(w*c[a]+u*c[b]+s*c[d])|0,ty=(w*c[a+1]+u*c[b+1]+s*c[d+1])|0;
      const off=(ty*texture.width+tx)*4,k=w*c[a+2]+u*c[b+2]+s*c[d+2];
      const src=texture.data;
      pixels[p*4]=src[off]*k;
      pixels[p*4+1]=src[off+1]*k;
      pixels[p*4+2]=src[off+2]*k;
      if(mesh.blink>0&&mesh.eye[a/3])mesh.lid(pixels,p*4,a,b,d,w,u,s,k)
     }else for(let ch=0;ch<3;ch++)pixels[p*4+ch]=w*c[a+ch]+u*c[b+ch]+s*c[d+ch];
     pixels[p*4+3]=255
    }
   }
  }
 }
 function brothers(meshes){
  if(meshes.length!==12)throw Error('Expected twelve months');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  let selected,angle;
  function render(t,yaw,quality,which=-1){
   const all=which===-1;
   const w=all?(quality?1800:1100):(quality?980:560),h=all?w*.4:w/.7;
   if(selected===which&&angle===yaw&&canvas.width===w)return canvas;
   canvas.width=w;canvas.height=h;
   const frame=ctx.createImageData(w,h),depth=new Float32Array(w*h).fill(-10);
   const k=all?w/15.85:h/4.16;
   for(const mesh of all?meshes:[meshes[which]]){
    const [x,,z]=all?mesh.translation:[0,0,0];
    // Raise the far side of the circle while keeping faces at eye level.
    project(mesh,w,false,yaw-x*.034,{k,x:w*.5+x*k,y:h*(all?.914:.95)+z*k*.33,z});
    raster(mesh,frame.data,depth,w,h)
   }
   ctx.putImageData(frame,0,0);selected=which;angle=yaw;
   return canvas
  }
  return {render}
 }
 function create(name,bytes){
  const fire=name==='fire',data=model(bytes);
  if(name==='months')return brothers(data.meshes);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  let depth,frame,angle,stamp=-1;
  function render(t,yaw,quality){
   const size=quality?1080:fire?360:654;
   if(canvas.width!==size||yaw!==angle||!frame){
    canvas.width=canvas.height=size;angle=yaw;
    frame=ctx.createImageData(size,size);depth=new Float32Array(size*size);
    for(const mesh of data.meshes)if(mesh.normals)project(mesh,size,fire,yaw);
    stamp=-1
   }
   if(stamp===t||!fire&&stamp>=0)return canvas;
   stamp=t;
   depth.fill(-10);frame.data.fill(0);data.animate(t);
   for(const mesh of data.meshes){
    if(!mesh.normals)project(mesh,size,fire,yaw);
    raster(mesh,frame.data,depth,size)
   }
   ctx.putImageData(frame,0,0);return canvas
  }
  return {render}
 }
 async function load(name){
  const reply=await fetch('../winter/models/'+name+'.glb');
  if(!reply.ok)throw Error('Missing '+name);
  return create(name,await reply.arrayBuffer())
 }
 root.WinterModels={load,create,model,raster}
})(typeof window==='undefined'?module.exports:window);
