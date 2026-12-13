// Only the local test page loads this camera substitute.
const canvas=document.createElement('canvas');canvas.width=480;canvas.height=640;
canvas.hidden=true;canvas.style.cssText='object-fit:cover';
document.querySelector('#feed').after(canvas);window.trailTestFrame=canvas;
const g=canvas.getContext('2d');
function put(n){
 const img=new Image();img.onload=()=>{
  g.fillStyle='#d6d4cd';g.fillRect(0,0,480,640);g.save();g.translate(240,320);g.rotate(-.05);
  g.drawImage(img,-212,-300,424,600);g.restore()
 };img.src='sheet-'+n+'.png'
}
const bar=document.createElement('div');bar.style.cssText='position:fixed;left:0;top:27%;display:grid;gap:3px;z-index:22';
for(let i=1;i<=4;i++){const b=document.createElement('button');b.textContent='#'+i;b.onclick=()=>put(i);bar.append(b)}
document.body.append(bar);put(1)
