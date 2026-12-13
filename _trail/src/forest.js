// The scenery is drawn once per viewport size. The snow and interaction effects use a separate canvas.
export function scenery(canvas,w,h,middle,floor,dpr) {
  canvas.width=w*dpr;canvas.height=h*dpr;
  const g=canvas.getContext('2d');g.scale(dpr,dpr);
  let seed=175;
  const r=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const sky=g.createLinearGradient(0,0,0,floor);
  ['#04152d','#0a2b4c','#1a586d','#84c1c3'].forEach((c,i)=>sky.addColorStop(i/3,c));
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  function halo(x,y,r,c){let gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,c);gr.addColorStop(1,'transparent');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
  g.globalCompositeOperation='screen';
  for(let j=0;j<2;j++)for(let x=0;x<w;x+=2) {
    const y=middle*(.85+.13*Math.sin(x/w*6+j*1.1)+.16*Math.sin(x/w*3+j*.67));
    const grad=g.createLinearGradient(x,y-180,x,y+22);
    grad.addColorStop(0,'#51f5cb00');grad.addColorStop(.8,j?'#67b9ff65':'#52ebc982');grad.addColorStop(1,'#54d5d200');
    g.fillStyle=grad;g.globalAlpha=.37+r()*.34;g.fillRect(x,y-180,2,205);
  }
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  for(let k=0;k<w*h/4300;k++){
    const x=r()*w,y=r()*floor,l=.3+r();g.fillStyle='rgba(255,255,236,'+(r()*.8+.18)+')';
    g.beginPath();g.arc(x,y,l,0,6.29);g.fill();
    if(r()>.91){g.fillRect(x-3,y-.4,6,.8);g.fillRect(x-.4,y-4,.8,8);halo(x,y,11,'#ffeab83b')}
  }
  const mx=w*.8,my=middle*.66,sz=Math.min(29,w*.055,h*.036);
  g.globalCompositeOperation='screen';halo(mx,my,sz*3.45,'#fff4b988');g.globalCompositeOperation='source-over';
  g.fillStyle='#fff2c3';g.beginPath();g.arc(mx,my,sz,-.12,4.23);g.arc(mx+sz*.44,my-sz*.49,sz*.96,3.56,.42,true);g.closePath();g.fill();
  function pine(x,b,z,col,snow){
    g.fillStyle=col;g.fillRect(x-z*.012,b-z*.75,z*.024,z*.76);
    for(let j=0;j<11;j++){
      let top=b-z+z*j*.075,a=z*(.04+j*.016)*(.85+r()*.26);
      g.fillStyle=col;g.beginPath();g.moveTo(x,top);
      for(let d of [-1,1]){g.lineTo(x+d*a,top+z*.19);
        g.lineTo(x+d*a*.35,top+z*.154);g.lineTo(x,top+z*.194);g.lineTo(x,top)}
      g.fill();
      if(snow){g.fillStyle='#a1d8e32e';g.beginPath();g.moveTo(x,top);g.lineTo(x-a,top+z*.19);g.lineTo(x-a*.23,top+z*.108);g.fill()}
    }
  }
  for(let k=0;k<3;k++){
    const col=['#32677d','#18415a','#092d48'][k],step=7+k*9;
    for(let x=-20;x<w+35;x+=step){
      let d=Math.abs(x/w-.5)*2,z=(.35+d*d)*(.25+r()*.26)*floor*(.68+k*.29);
      pine(x,floor-(2-k)*.065*floor+Math.sin(x/w*9)*10,z,col,k===2);
    }
  }
  for(let side=0;side<2;side++)pine(side?w-3:3,floor+22,floor*(.63+side*.13),'#08233b',true);
  const ground=g.createLinearGradient(0,floor-24,0,h);ground.addColorStop(0,'#ccebea');ground.addColorStop(.28,'#6692ac');ground.addColorStop(1,'#0d2647');
  g.fillStyle=ground;g.beginPath();g.moveTo(-1,floor-22);g.quadraticCurveTo(w*.52,floor+20,w+1,floor-28);g.lineTo(w,h);g.lineTo(0,h);g.fill();
  g.fillStyle='#d9f4f836';g.beginPath();g.moveTo(0,floor+55);g.quadraticCurveTo(w*.4,floor-6,w,floor+15);g.lineTo(w,h);g.lineTo(0,h);g.fill();
}
export function effects(ctx,w,h,tx,ty,s,t,live,success,burst,id,shown,reduce){
  ctx.clearRect(0,0,w,h);
  if(!live&&!reduce){
    for(let i=1;i<72;i++){
      let x=((i*89.1)%w)+9*Math.sin(i+t*.0008),y=(i*67.8+t*(.014+(i%6)*.008))%h;
      ctx.beginPath();ctx.arc(x,y,.6+i%5*.38,0,6.3);ctx.fillStyle='rgba(230,251,255,'+(.17+i%4*.12)+')';ctx.fill()
    }
  }
  if(!shown)return;
  const ray=(x,y,len,glow)=>{
    let gr=ctx.createRadialGradient(x,y,0,x,y,len*3.2);
    gr.addColorStop(0,'#fff6bfff');gr.addColorStop(.23,glow);gr.addColorStop(1,'#ffd68900');
    ctx.fillStyle=gr;ctx.fillRect(x-len*3.2,y-len*3.2,len*6.4,len*6.4);
    ctx.beginPath();ctx.moveTo(x-len,y);ctx.lineTo(x-len*.14,y-len*.16);ctx.lineTo(x,y-len*1.45);ctx.lineTo(x+len*.13,y-len*.15);ctx.lineTo(x+len,y);ctx.lineTo(x+len*.1,y+len*.14);ctx.lineTo(x,y+len*1.45);ctx.lineTo(x-len*.12,y+len*.12);ctx.closePath();ctx.fillStyle='#fffbd9';ctx.fill()
  };
  if(success||id===2){
    for(let i=0;i<(success?25:10);i++){
      let p=(i*.173+(reduce?0:t*.00052))%1,a=i*2.4+p*.65;
      let rad=(id===2?.14:.41)*s;
      ray(tx+Math.cos(a)*rad,ty+(.44-p*.92)*s,(1+Math.sin(p*3.14)*2.7),'#ffad4599')
    }
    if(success&&id===0)ray(tx,ty-s*.423,s*.058,'#ffb318aa')
  }
  const b=(t-burst)/1350;
  if(!reduce&&b>=0&&b<1)for(let i=0;i<32;i++){
    let a=i*2.4,d=s*(.3+(i%8)/16)*(1-(1-b)**3);
    ray(tx+Math.cos(a)*d,ty+Math.sin(a)*d+s*(b*b*.64-.45*b),6*(1-b),'#ffb72ecc')
  }
}
