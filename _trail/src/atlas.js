import {makeRenderer} from './render.js';
import {effects} from './forest.js';
const $=s=>document.getElementById(s),map=$('atlas'),photo=$('photo'),gl=$('model'),canvas=$('snow'),g=canvas.getContext('2d');
const boxes=[
 [2,50,682,330],
 [692,50,682,330],
 [2,435,682,330],
 [692,435,682,330]
];
const stations=[
 {id:0,label:'Вход и ТВ',title:'Ёлка Января',card:'Часы',story:'Переведи взгляд с экрана на часы у двери. Подойди и зажги огни на ёлке.',placement:'Закрепи рисунок на свободной стене между телевизором и дверью. Экран можно оставить для заставки сказки.',cx:270,cy:171,width:59},
 {id:3,label:'Классный уголок',title:'Огненная Овечка',card:'Овечка',story:'Среди лесных зверей спряталась Овечка. Найди её и коснись золотистой шёрстки.',placement:'Поставь карточку на левый край тумбы рядом со стеллажом, под силуэтами зверей. Разверни её к классу.',cx:359,cy:250,width:42},
 {id:2,label:'Классная доска',title:'Костёр братьев',card:'Костёр',story:'Братья-месяцы собрались на поляне. Трижды коснись огня, чтобы согреть их.',placement:'Помести рисунок на зелёной части доски между надписью и белыми фигурками. Магниты оставь за краями рисунка.',cx:323,cy:152,width:43},
 {id:1,label:'Окна',title:'Первые цветы',card:'Зимний лес',story:'Найди зимний лес на подоконнике и согрей подснежники в корзинке.',placement:'Поставь карточку среди корзинок на левом подоконнике. Подложи плотный матовый картон, чтобы свет из окна не просвечивал.',cx:149,cy:199,width:54}
];
const file=name=>window.pack[name];
const png=i=>'data:image/png;base64,'+file(i+'.png');
function badge(el,z){el.querySelector('img').src=png(z.id);el.querySelector('span').textContent=z.label}
const load=async n=>{const str=atob(file(n)),a=new Uint8Array(str.length);for(let i=0;i<str.length;i++)a[i]=str.charCodeAt(i);return a.buffer};
let engine,at=0,who=0,ready=false,is3d=true,vw=0,vh=0,ratio=1,burst=-3000,drag=null,points=stations.map(z=>[z.cx,z.cy]);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,key='skazka.plan.winter.2';
try{
  let memo=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(memo)&&memo.length===4&&memo.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))points=memo;
}catch(e){}
try{engine=makeRenderer(gl,load,()=>{ready=false;engine=null;show(false)})}catch{}
const tabs=stations.map((z,i)=>{
  const b=document.createElement('button');b.innerHTML='<i>0'+(i+1)+'</i> '+z.label;
  $('locations').append(b);b.onclick=()=>choose(i);
  const print=document.createElement('section');
  print.innerHTML='<h2>0'+(i+1)+' · '+z.label+'</h2><div class="guidecard"><img alt=""><span></span></div>';
  badge(print,z);$('sheets').append(print);
  return b
});
$('room').src=window.classReference;
function fillScene(){
  const [x,y,w,h]=boxes[at];
  const img=$('room');
  img.style.width=(1376/w*100)+'%';img.style.height=(768/h*100)+'%';
  img.style.top=(-y/h*100)+'%';img.style.left=(-x/w*100)+'%';
  img.alt='Эскиз. '+stations[at].label
}
async function choose(i){
  at=i;
  const z=stations[i],n=++who;ready=false;
  fillScene();tabs.forEach((t,j)=>{t.classList.toggle('sel',i===j);t.setAttribute('aria-pressed',String(i===j))});
  $('number').textContent='МЕСТО 0'+(i+1)+' / 04';$('hero').textContent=z.title;$('questline').textContent=z.story;
  $('tagtitle').textContent='Метка «'+z.card+'»';$('spot').textContent=z.placement;
  badge($('sample'),z);badge($('target'),z);locate();show(is3d);
  if(engine)try{await engine.select(z.id,()=>who===n);if(n===who){ready=true;show(is3d)}}catch(e){if(n===who)show(false)}
}
function locate(){
  const z=stations[at];let [x,y]=points[at];
  x=Math.min(682-z.width/2-1,Math.max(z.width/2+1,x));y=Math.max(z.width*.67+1,Math.min(329-z.width*.67,y));
  points[at]=[x,y];
  $('target').style.width=(z.width/682*100)+'%';
  for(let el of [$('position'),$('halo'),$('target')]){el.style.left=(x/682*100)+'%';el.style.top=(y/330*100)+'%'}
}
function moved(){
  try{localStorage.setItem(key,JSON.stringify(points))}catch{}
  $('cap').textContent='Место на схеме изменено.';
}
function show(v){
  is3d=v&&!!engine;
  $('modeAR').disabled=!engine;
  $('modeAR').classList.toggle('sel',is3d);$('modePin').classList.toggle('sel',!is3d);
  $('modeAR').setAttribute('aria-pressed',is3d);$('modePin').setAttribute('aria-pressed',!is3d);
  gl.hidden=canvas.hidden=$('halo').hidden=!is3d||!ready;
  $('target').hidden=is3d&&ready;
  $('zoom').disabled=!is3d;
  $('dist').style.opacity=is3d?1:.4;
  $('cap').textContent=is3d?'Перетащи фигуру или коснись нужного места.':'Перетащи метку на свободное место.';
  if(!engine)$('cap').textContent='План в 2D. Для 3D нужен WebGL.';
}
function resize(){
  photo.scrollTop=0;photo.scrollLeft=0;
  const r=photo.getBoundingClientRect();vw=r.width;vh=r.height;
  if(!vw||!vh)return;ratio=Math.min(2,devicePixelRatio||1);
  canvas.width=vw*ratio;canvas.height=vh*ratio;g.setTransform(ratio,0,0,ratio,0,0);
  engine?.resize(vw,vh,ratio);
}
$('modePin').onclick=()=>show(false);$('modeAR').onclick=()=>{show(true);burst=performance.now()};
$('undo').onclick=()=>{points[at]=[stations[at].cx,stations[at].cy];locate();moved();show(is3d)};
function move(e){const r=photo.getBoundingClientRect();points[at]=[(e.clientX-r.left)*682/r.width,(e.clientY-r.top)*330/r.height];locate()}
photo.onpointerdown=e=>{if(e.button!==0)return;drag=e.pointerId;photo.setPointerCapture?.(e.pointerId);move(e)};
photo.onpointermove=e=>{if(drag===e.pointerId)move(e)};
photo.onpointercancel=photo.onpointerup=e=>{if(drag===e.pointerId){drag=null;moved();burst=performance.now()}};
$('position').onkeydown=e=>{
 const k=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key);if(k<0)return;
 e.preventDefault();e.stopPropagation();points[at][Math.floor(k/2)]+=k%2?4:-4;locate();moved();
};
document.addEventListener('keydown',e=>{if(map.hidden||e.target.tagName==='INPUT'||!['ArrowRight','ArrowLeft'].includes(e.key))return;choose((at+(e.key==='ArrowRight'?1:3))%4)});
let prev=0;
function render(t){
  requestAnimationFrame(render);
  if(map.hidden||!ready||!is3d||t-prev<34||!vw)return;prev=t;
  const [x,y]=points[at],z=stations[at],px=x*vw/682,py=y*vh/330;
  const size=vw/682*(z.width+Number($('zoom').value)*[1.57,.84,.43,.87][at]);
  const modelY=(at===1||at===3)?py+z.width*.67*vw/682-size*engine.half():py;
  const cy=Math.max(size*.51+1,Math.min(modelY,vh-size*.5-2));
  const cx=Math.max(size*.49,Math.min(px,vw-size*.49));
  engine.draw(false,true,cx,cy,size,t,0,true,t-burst,3,reduce);
  g.save();g.globalAlpha=Math.min(.82,size/160);
  effects(g,vw,vh,cx,cy,size,t,true,true,burst,z.id,true,reduce);g.restore();
}
window.openPlan=i=>{
  $('game').hidden=true;map.hidden=false;$('sheets').hidden=false;map.scrollTop=0;resize();choose(i);
};
function enter(){
  map.hidden=true;$('sheets').hidden=true;$('game').hidden=false;
  window.jumpToStation(at)
}
$('playgo').onclick=enter;$('testHere').onclick=enter;$('printAll').onclick=()=>window.print();
addEventListener('resize',resize);
photo.addEventListener('scroll',()=>{photo.scrollTop=0;photo.scrollLeft=0});
if(window.ResizeObserver)new ResizeObserver(resize).observe(photo);
window.openPlan(0);requestAnimationFrame(render);
