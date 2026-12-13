window.simulateTrail=async function(){
  const c=document.createElement('canvas');c.width=480;c.height=640;
  c.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
  const ctx=c.getContext('2d'),images=[];
  for(let i=0;i<4;i++){const p=new Image();p.src='assets/'+i+'.png';await p.decode();images.push(p)}
  document.getElementById('woods').after(c);
  const lab=document.createElement('div');lab.id='lab';lab.style='position:fixed;z-index:30;top:26%;left:3px;display:grid;gap:2px';
  let k=0,span=240;
  for(const label of ['#1','#2','#3','#4','far','near','lost']){let b=document.createElement('button');b.innerText=label;b.onclick=()=>{if(label.startsWith('#'))k=[0,3,2,1][Number(label.slice(1))-1];else span=label==='lost'?0:label==='far'?136:240;paint()};lab.append(b)}
  document.body.append(lab);
  function paint(){
    ctx.fillStyle='#c5c0b5';ctx.fillRect(0,0,480,640);if(!span)return;
    ctx.drawImage(images[k],240-span*.5,320-span*2/3,span,span*4/3);
    const y=320-span*2/3+span*4/3*.0415;
    ctx.fillStyle='#ffda82';ctx.beginPath();ctx.roundRect(240-span*.33,y,span*.66,span*4/3*.0695,span*.05);ctx.fill();
    ctx.fillStyle='#152b3a';ctx.font='bold '+(span*.044)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(['ВХОД И ТВ','ОКНА','КЛАССНАЯ ДОСКА','КЛАССНЫЙ УГОЛОК'][k],240,y+span*.0463)
  }
  paint();return c
};
