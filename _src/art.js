const tau=2*Math.PI;
export function ray(g,x,y,r,color='#ffbd40'){
 g.save();g.translate(x,y);
 const grad=g.createRadialGradient(0,0,0,0,0,r*3.5);
 grad.addColorStop(0,'#fffadc');grad.addColorStop(.24,color+'ba');grad.addColorStop(1,color+'00');
 g.fillStyle=grad;g.fillRect(-r*3.5,-r*3.5,7*r,7*r);
 g.beginPath();for(let i=0;i<8;i++){let a=i*Math.PI*.25,d=(i%2?.2:1)*r;g.lineTo(d*Math.sin(a),1.32*d*Math.cos(a))}g.closePath();
 g.fillStyle='#fff5c4';g.fill();g.restore()
}
function prints(g,x,y,s,a){
 g.save();g.translate(x,y);g.scale(s,s);g.rotate(a);g.fillStyle='#ffe790';g.strokeStyle='#fff7ce';g.lineWidth=.09;g.shadowBlur=18;g.shadowColor='#ffb032';
 for(let d of [-1,1]){
  g.beginPath();g.ellipse(d*.31,0,.22,.56,.18*d,0,tau);g.fill();g.stroke()
 }
 g.restore()
}
function bell(g,p){
 g.save();g.rotate(.46*Math.sin(p*10));g.translate(0,.02);
 g.lineCap='round';g.lineJoin='round';g.strokeStyle='#733715';g.lineWidth=.032;
 g.fillStyle='#ffc047';g.beginPath();g.arc(0,-.21,.055,0,tau);g.stroke();
 g.beginPath();g.arc(0,.17,.067,0,tau);g.fill();g.stroke();
 g.beginPath();g.moveTo(-.239,.16);g.bezierCurveTo(-.13,.03,-.21,-.18,0,-.18);g.bezierCurveTo(.21,-.18,.13,.03,.239,.16);g.closePath();
 let m=g.createLinearGradient(-.18,0,.16,0);m.addColorStop(0,'#da651a');m.addColorStop(.35,'#fffaad');m.addColorStop(1,'#f79419');
 g.fillStyle=m;g.fill();g.stroke();g.restore()
}
export function overlay(g,m,t,mode,progress){
 const {x,y,span:s}=m;
 g.save();g.translate(x,y);g.rotate(m.angle);
 g.lineWidth=3;g.lineJoin='round';g.strokeStyle='#ffdf88';g.shadowBlur=9;g.shadowColor='#f4ab2f';
 g.beginPath();const q=s*.535;
 for(let i=0;i<4;i++){g.moveTo(-q,-q*.73);g.lineTo(-q,-q);g.lineTo(-q*.73,-q);g.rotate(Math.PI/2)}g.stroke();g.shadowBlur=0;
 if(mode===0){
  for(let i=0;i<6;i++){
   const d=t/220-i;
   if(d<0)continue;
   g.globalAlpha=Math.min(1,d*2);
   prints(g,(-.23+.075*i+(i%2?.075:-.06))*s,(.33-i*.144)*s,s*.139,.25);
  }
 }else if(mode===1){g.save();g.scale(s*1.24,s*1.24);bell(g,t/1000);g.restore()}
 g.restore();
 for(let i=0;i<15;i++){
  const u=(i*.118+t/1650)%1,angle=i*2.4+t/900;
  ray(g,x+Math.cos(angle)*s*.55,y+Math.sin(angle)*s*.50-u*15,Math.sin(u*Math.PI)*4.2+.1)
 }
 if(progress>0&&progress<1){
  const cy=y-s*.52;
  g.lineWidth=5;g.strokeStyle='#fff7bd';g.beginPath();g.arc(x,cy,16,-Math.PI/2,-Math.PI/2+tau*progress);g.stroke()
 }
}
export function lights(g,w,h,t,scene,win,reduce){
 g.clearRect(0,0,w,h);
 if(!reduce)for(let i=0;i<77;i++){
  let x=(i*139.113)%w+Math.sin(t*.00064+i)*10,y=(i*85.13+t*(.012+.003*(i%6)))%h;
  g.fillStyle='rgba(243,255,255,'+(.17+.095*(i%6))+')';g.beginPath();g.arc(x,y,.5+i%5*.39,0,tau);g.fill()
 }
 if(scene)for(let i=0;i<(win?32:13);i++){
  let u=(i*.28+t*.00029)%1,a=i*2.35+.13*Math.sin(t*.001+i);
  ray(g,scene.x+Math.cos(a)*scene.size*(.48+i%4*.05),scene.y+scene.size*(.5-u),.3+Math.sin(u*Math.PI)*(win?5:3))
 }
}
