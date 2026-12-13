// Compare a rectified sample of the picture itself with the four grayscale
// reference images from the .mind file. Ignore the common border and titles.
export function verifier(src,ref,proj){
  const canvas=document.createElement('canvas'),W=canvas.width=192,H=canvas.height=Math.round(W*src.height/src.width);
  const g=canvas.getContext('2d',{willReadFrequently:true});
  const grid=[];
  for(let y=0;y<24;y++)for(let x=0;x<28;x++)grid.push([.10+.80*(x+.5)/28,.30+.48*(y+.5)/24]);
  const normalize=a=>{
    const mean=a.reduce((v,z)=>v+z,0)/a.length;
    let norm=Math.sqrt(a.reduce((v,z)=>v+(z-mean)**2,0))||1;
    return a.map(z=>(z-mean)/norm)
  };
  const pics=ref.map(items=>{
    const {width:w,height:h,data:p}=items[1];
    return normalize(grid.map(([x,y])=>{
      const k=Math.floor(y*h)*w+Math.floor(x*w);
      return (p[k]+p[k-2]+p[k+2]+p[k-w*2]+p[k+w*2])/5;
    }))
  });
  return (m,[w,h])=>{
    g.drawImage(src,0,0,W,H);
    const raw=g.getImageData(0,0,W,H).data;
    let inside=0;
    const frame=normalize(grid.map(([u,v])=>{
      const x=u*w,y=(1-v)*h,den=-(m[2]*x+m[6]*y+m[14]);
      const px=Math.floor((1+proj[0]*(m[0]*x+m[4]*y+m[12])/den)*W*.5);
      const py=Math.floor((1-proj[5]*(m[1]*x+m[5]*y+m[13])/den)*H*.5);
      if(px<1||py<1||px>=W-1||py>=H-1)return 80;
      inside++;
      const k=4*(py*W+px);
      return (raw[k]+raw[k+1]+raw[k+2]+raw[k-3]+raw[k+5]+raw[k-W*4+1]+raw[k+W*4+1])/7
    }));
    if(inside<grid.length*.8)return -1;
    const scores=pics.map(a=>a.reduce((sum,z,i)=>sum+z*frame[i],0));
    const best=Math.max(...scores);
    const second=scores.slice().sort((a,b)=>b-a)[1];
    return best>.32&&best-second>.06?scores.indexOf(best):-1;
  }
}
