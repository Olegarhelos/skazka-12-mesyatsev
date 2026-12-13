// Locate a dark square frame, rectify the artwork and compare its interior
// to grayscale samples rendered from the actual print. No camera data leaves the device.
const AR=require('js-aruco/src/aruco');
const CV=require('js-aruco/src/cv');
const art=require('./templates.json').map(text=>Uint8Array.from(atob(text),v=>v.charCodeAt(0)));
const size=40, samples=[],edge=[];
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const i=y*size+x,d=Math.min(x,y,39-x,39-y);
 if(d===1)edge.push(i);
 if(d>3)samples.push(i)
}
function unit(a){
 let sum=0,sq=0;
 for(const i of samples){sum+=a[i];sq+=a[i]*a[i]}
 const mean=sum/samples.length,sd=Math.sqrt(Math.max(0,sq/samples.length-mean*mean));
 if(sd<13)return null;
 const norm=Float32Array.from(samples,i=>(a[i]-mean)/sd);
 return {norm,mean,sd}
}
const patterns=art.map(a=>{
 const turns=[];
 for(let r=0;r<4;r++){
  turns.push(unit(a).norm);
  a=Uint8Array.from(a,(_,i)=>a[(39-i%40)*40+Math.floor(i/40)])
 }
 return turns
});
function detect(){
 const buffer=new Uint8Array(1600);let det=null,width=0,height=0;
 return (image,expected=0)=>{
  const w=image.width,h=image.height;
  if(w!==width||h!==height){det=new AR.Detector();width=w;height=h}
  CV.grayscale(image,det.grey);
  CV.adaptiveThreshold(det.grey,det.thres,3,7);
  const contours=CV.findContours(det.thres,det.binary);
  const quads=det.clockwiseCorners(det.findCandidates(contours,100,.037,22));
  const gray=det.grey.data;
  let pick=null,rank=0;
  for(const pts of quads){
   const edges=pts.map((p,i)=>Math.hypot(p.x-pts[(i+1)%4].x,p.y-pts[(i+1)%4].y));
   if(Math.max(...edges)>Math.min(...edges)*2.6)continue;
   const m=CV.getPerspectiveTransform(pts,40);
   let k=0;
   for(let y=.5;y<40;y++)for(let x=.5;x<40;x++){
    const f=m[6]*x+m[7]*y+m[8],ox=(m[0]*x+m[1]*y+m[2])/f,oy=(m[3]*x+m[4]*y+m[5])/f;
    const a=ox|0,b=oy|0,j=a+b*w,dx=ox-a,dy=oy-b;
    buffer[k++]=(1-dy)*((1-dx)*gray[j]+dx*gray[j+1])+dy*((1-dx)*gray[j+w]+dx*gray[j+w+1])
   }
   const sample=unit(buffer);if(!sample)continue;
   const border=edge.reduce((s,k)=>s+buffer[k],0)/edge.length;
   if(sample.mean-border<Math.max(18,sample.sd*.4))continue;
   let best=-1,second=-1,id=-1,turn=0;
   for(let j=0;j<3;j++){
    let score=-1,rotation=0;
    for(let r=0;r<4;r++){
     const ref=patterns[j][r];let sum=0;
     for(let n=0;n<ref.length;n++)sum+=sample.norm[n]*ref[n];
     sum/=ref.length;
     if(sum>score){score=sum;rotation=r}
    }
    if(score>best){second=best;best=score;id=j;turn=rotation}else second=Math.max(second,score)
   }
   if(best<.59||best-second<.105)continue;
   const span=Math.sqrt(Math.abs(pts.reduce((s,p,i)=>s+p.x*pts[(i+1)%4].y-p.y*pts[(i+1)%4].x,0))*.5);
   const weight=(id===expected?4:0)+best+Math.min(1,span/Math.min(w,h))*.6;
   if(weight>rank){
    rank=weight;
    const corners=pts.map((_,i)=>pts[(i+turn)%4]);
    const x=pts.reduce((s,p)=>s+p.x/4,0),y=pts.reduce((s,p)=>s+p.y/4,0);
    pick={id,corners,x,y,span,score:best,angle:Math.atan2(corners[1].y-corners[0].y,corners[1].x-corners[0].x)}
   }
  }
  return pick
 }
}
module.exports=detect;
