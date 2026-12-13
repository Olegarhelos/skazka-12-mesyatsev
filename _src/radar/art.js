export const tau=Math.PI*2, rad=tau/360, gold='#ffda87',cream='#fff8d1',mint='#89f7d1';
export const names='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
export const gen='Января Февраля Марта Апреля Мая Июня Июля Августа Сентября Октября Ноября Декабря'.split(' ');
export const colors=['#9edbff','#a8b6ff','#7bf4de','#abf0a5','#caed79','#ffdf69','#ffb35a','#ff9183','#ffb572','#fa9377','#e7abff','#98e5ff'];
export const pos=(a,r=1,x=220,y=220)=>[x+Math.sin(a)*r,y-Math.cos(a)*r];
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function disk(c,x,y,r,col,line,w=1){
 c.beginPath();c.arc(x,y,Math.max(0,r),0,tau);
 if(col){c.fillStyle=col;c.fill()}if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
}
export function path(c,d,col,line,w=1){
 const p=new Path2D(d);
 if(col){c.fillStyle=col;c.fill(p)}
 if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke(p)}
}
export function halo(c,x,y,r,col,power=.6){
 c.save();const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
 c.globalAlpha*=power;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
export function line(c,p,q,col,w=2){
 c.beginPath();c.moveTo(...p);c.lineTo(...q);c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
export function label(c,txt,x,y,size=15,col=cream,family='Arial'){
 c.save();c.font='bold '+size+'px '+family;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.shadowColor='#011026';c.shadowBlur=4;c.fillText(txt,x,y);c.restore()
}
export function star(c,x,y,r,col=gold,a=0){
 c.save();c.translate(x,y);c.rotate(a);c.fillStyle=col;c.beginPath();
 for(let i=0;i<8;i++)c.lineTo(...pos(i*tau/8,i%2?r*.24:r,0,0));c.fill();c.restore()
}
export function sun(c,x,y,r,t){
 halo(c,x,y,r*2.5,'#ffaf32');c.save();c.translate(x,y);c.rotate(t*.00035);
 for(let i=0;i<12;i++){c.rotate(tau/12);line(c,[0,r*.77],[0,r*(i%2?.99:1.24)],gold,2.8)}
 disk(c,0,0,r*.67,'#ffac30','#ffef94',2);disk(c,-r*.06,-r*.1,r*.48,'#ffe896');c.restore()
}
export function flake(c,x,y,r,a=0,col='#cdf9ff'){
 c.save();c.translate(x,y);c.rotate(a);c.scale(r/24,r/24);c.lineCap='round';
 for(let i=0;i<6;i++){
  c.rotate(tau/6);path(c,'M0 0V24M-5 17L0 12L5 17M-4 9L0 5L4 9',null,col,2)
 }c.restore()
}
export function bee(c,x,y,t,k=1){
 c.save();c.translate(x,y+Math.sin(t*.008)*3);c.scale(k,k);
 c.rotate(-.2);c.lineCap='round';
 path(c,'M-12 -3Q-14 -17 -21 -15M-14 -3Q-22 -17 -27 -11',null,cream,1.8);
 c.save();c.rotate(.23*Math.sin(t*.044));path(c,'M0 -3C-25 -22 -1 -34 2 -9C14 -37 31 -19 0 -3','#ceffffed','#ffffff',1.5);c.restore();
 c.scale(1.28,1);disk(c,0,0,11,'#422e2c',gold,1.5);
 path(c,'M-5 -10Q-10 0 -5 10L0 11Q-5 0 0 -11M4 -10Q0 0 4 10L8 7Q6 0 8 -7','#ffd158');
 disk(c,-10,-2,1.8,'white');c.restore()
}
export function flower(c,x,y,k,t,tint=mint,open=1){
 // The roots stay fixed while the stalk and the three outer petals move separately.
 c.save();c.translate(x,y);c.scale(k,k);
 halo(c,0,0,85,tint,.27);
 c.save();c.translate(0,59);c.scale(1,.18);disk(c,0,0,56,'#00193066');disk(c,0,-10,40,'#bcffff77');c.restore();
 path(c,'M-4 59Q-36 37 -37 -7Q-7 16 -4 59M-6 59Q8 8 40 -1Q15 35 -6 59','#479979','#124753',2);
 path(c,'M-4 59Q-20 27 -37 -7Q-5 20 -4 59M-6 59Q23 15 40 -1Q9 9 -6 59','#a1e197');
 c.translate(-4,58);c.rotate(.07*Math.sin(t*.0021+x));c.translate(4,-58);
 path(c,'M-4 58Q-30 -41 0 -53Q23 -61 22 -32',null,'#12544d',7);
 path(c,'M-4 58Q-30 -41 0 -53Q23 -61 22 -32',null,'#8be499',3.5);
 path(c,'M0 -53Q-5 -70 -33 -56Q-17 -58 -7 -45','#74c185');
 c.translate(22,-34);c.rotate(.24*Math.sin(t*.0023+x)+.14);
 halo(c,0,17,59,'#fff6b8',.44);
 disk(c,0,17,8,'#ffd153');
 for(let j of [-1,1,0]){
  c.save();c.rotate(j*(.19+.73*open));
  const f=c.createLinearGradient(-10,0,10,36);f.addColorStop(0,'#e9fff9');f.addColorStop(.5,'#fffdf0');f.addColorStop(1,j?'#9edfde':tint);
  path(c,'M0 0C-11 8 -17 32 0 44C17 32 11 8 0 0',f,'#56768e',1.15);
  path(c,'M0 6Q-5 24 0 37',null,'#b7dada',1.25);c.restore()
 }
 disk(c,0,-2,6,'#77bd62','#dafaaf',1.4);
 c.restore()
}
export function flame(c,x,y,k,t){
 c.save();c.translate(x,y);c.scale(k,k);halo(c,0,-46,155,'#ff8335',.72);
 for(let d of [-1,1]){
  c.save();c.rotate(d*.18);path(c,'M-62 -9H62V8H-62Z','#7a3721','#361d29',3);
  line(c,[-56,-6],[53,-6],'#fc8a3c',2);disk(c,62*d,0,9,'#bf6133','#441f27',2);disk(c,62*d,0,5,null,'#733424',1.4);c.restore()
 }
 for(let i=0;i<7;i++){
  const a=i<3?i-1:i<6?i-4:0;
  const h=(a?63:104)*(1+.1*Math.sin(i+t*.006))*(i<3?1:i<6?.76:.46);
  c.save();c.translate(a*(i<3?26:16),-5);c.transform(1,0,Math.sin(i*3+t*.005)*.15,1,0,0);c.scale(i<3?1:.73,h/100);
  path(c,'M0 0C-50 -10 -2 -62 -15 -100C-7 -94 8 -75 6 -45Q16 -52 15 -69C31 -35 39 -13 0 0',i<3?'#fa5e23':i<6?'#ffae2b':'#ffef78');c.restore()
 }
 for(let i=0;i<23;i++){
  const q=(i*.35+t*.00051)%1;c.globalAlpha=1-q;
  disk(c,Math.sin(12*i+q*5)*37,-35-q*110,1+i%3*.62,cream)
 }c.restore()
}
function face(c,i,active){
 const col=colors[i],old=i<2||i>=9,hair=old?'#ebefea':['#773925','#a74125','#542a24','#bd692b','#f4b24d'][i%5];
 const coat=['#315a85','#483e84','#176769','#2f7054','#517632','#af6a28','#b8442a','#8b2f37','#89532c','#87393c','#664676','#22587c'][i];
 c.save();disk(c,0,0,35,active?'#163a46':'#0e293e',active?gold:'#bd9863',1.35);
 c.clip();halo(c,0,12,44,col,active?.82:.45);
 path(c,'M-32 27Q-31 6 -11 4H11Q32 5 33 27V42H-34Z',coat,col,1.6);
 path(c,'M-23 10L0 24L23 10M0 23V37',null,gold,2.5);
 disk(c,0,-6,17,hair);disk(c,0,-3,13,'#efaa72');
 path(c,'M-11 -6Q-8 14 3 9Q12 8 12 -6Q4 -20 -11 -6','#ffcc91');
 for(const s of [-1,1]){disk(c,s*6,-4,1.6,'#2e2229');line(c,[s*3,-8],[s*9,-9],hair,1.9);disk(c,s*8,0,2.5,'#ed8e71')}
 if(old||i===6||i===8){
  c.save();c.scale(1,old?1:.63);
  path(c,'M-13 -4Q-11 3 0 2Q12 2 13 -4Q15 13 7 16L6 13Q5 20 -1 22Q-15 12 -13 -4',hair);
  path(c,'M0 1Q-9 1 -10 9L0 5L10 9Q8 1 0 1',old?'#fff7dc':'#632f22');c.restore()
 }else path(c,'M-4 3Q0 6 4 3',null,'#85372b',1.5);
 if(old){
  path(c,'M-16 -13Q-16 -26 0 -29Q16 -26 16 -13',coat,col,1.4);
  path(c,'M-17 -15Q0 -21 17 -15L17 -9Q0 -13 -17 -9Z','#f9efd4');star(c,0,-19,5,gold)
 }else{
  for(let j=-2;j<3;j++)disk(c,j*6,-14+j*j*1.3,5,hair);
  for(let j=-3;j<=3;j++){
   const [x,y]=pos(j*.39,19,0,-3);disk(c,x,y,3.8,j%2?col:'#78b26c')
  }star(c,0,-22,6,gold)
 }
 if(!active)disk(c,0,0,36,'#081c3244');c.restore()
}
export function wreath(c,found){
 const complete=found.length===12;
 disk(c,220,220,214,'#031a3088','#dcbc7a',1.5);disk(c,220,220,209,null,'#c29554',.7);
 disk(c,220,220,132,'#03223a70','#e5bb69',1.2);
 for(let i=0;i<144;i++)line(c,pos(i*tau/144,131),pos(i*tau/144,i%3?127:122),'#e8bf7990',i%3?.9:2);
 for(let i=0;i<12;i++){
  const a=i*tau/12,[x,y]=pos(a,172),[sx,sy]=pos(a+tau/24,166);
  const active=!found.length||found.includes(i)||complete;
  star(c,sx,sy,6,gold,a+tau/24);c.save();c.translate(x,y);face(c,i,active);c.restore();
  disk(c,x,y,35.3,null,active?'#ffe3a3':'#af9f80',1.6);
  if(found.includes(i))star(c,x+22,y-23,10,cream)
 }
}
export function girl(c,x,y,k){
 c.save();c.translate(x,y);c.scale(k,k);
 path(c,'M-13 26L-11 64L-26 66L-23 31M10 32L8 63L24 63L22 31','#472c2a','#160f1b',2);
 path(c,'M-4 -15Q-30 -11 -39 46Q-14 63 29 46L17 -2Z','#a12430','#642334',1.8);
 path(c,'M-34 41Q-15 55 25 41',null,'#eeaa55',3);
 path(c,'M-25 -4C-46 -59 6 -72 19 -43Q32 -30 10 -8L-6 1Q-32 12 -53 0Q-37 1 -25 -4','#c33a35','#f69a4e',1.6);
 disk(c,4,-28,18,'#662421');disk(c,7,-26,15,'#ffcb8f');disk(c,16,-28,2,'#372538');disk(c,11,-23,3,'#f69d6b');
 path(c,'M-11 -32Q0 -56 18 -38Q6 -36 -10 -15','#643124');
 path(c,'M-23 -10Q-6 9 15 -12',null,'#ffe2ae',5);path(c,'M-12 10Q-5 27 19 13',null,'#ea6340',14);
 disk(c,21,12,7,'#ffd486');path(c,'M16 20Q20 -4 37 17M14 18L19 31H36L42 16Z','#cf792e','#ffc674',3);c.restore()
}
