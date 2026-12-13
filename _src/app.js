import detect from './detect.cjs';
import {makeScene} from './scene.js';
import {scenery} from './woods.js';
import {overlay,lights,ray} from './art.js';
const $=x=>document.getElementById(x),show=(id,v)=>$(id).toggleAttribute('hidden',!v);
const video=$('cam'),app=$('app'),field=$('field'),paper=$('paper'),panel=$('clue');
const g=$('magic').getContext('2d'),dust=$('dust').getContext('2d'),analysis=document.createElement('canvas'),ctx=analysis.getContext('2d',{willReadFrequently:true});
const detectOne=detect(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sim=SIMULATOR?window.forestTest:null;
const key='sheep.classroom.step.v1',saved=()=>{try{return [0,1,2][Number(sessionStorage.getItem(key))]||0}catch{return 0}};
const names=['Следы на снегу','Колокольчик','Лесная ёлка'];
const hints=['Под силуэтами лесных зверей, на стене слева от тумбы.','На передней стенке тумбы рядом со стеллажом.','На средней полке открытого стеллажа, рядом с книгами.'];
const tasks=['Осмотрите стену под лесными зверями. Ищите следы копыт.','Овечка обронила колокольчик. Посмотрите у тумбы.','Ищите рисунок ёлки на стеллаже с книгами.'];
const score=[...$('route').querySelectorAll('i')];
let view='home',step=saved(),muted=false,audio=null,session=0,stream=null,guard=0,photo=false,picture=null;
let current=null,foundAt=0,lastSeen=-5000,started=0,tries=0,dwell=0,atLast=-1000,showing=false,seenEnough=false,contact=null,wonAt=-5000,passing=-1;
let W,H,ratio,slot,changed=true,last=0,scanAt=0,shape=null,scene;
try{scene=makeScene($('scene'),()=>{scene=null;show('scene',false)})}catch{}
let lastTag;
function tag(text=''){
 if(lastTag===text)return;lastTag=text;show('tag',!!text);$('tag').textContent=text
}
function save(){try{sessionStorage.setItem(key,String(step))}catch{}}
function audioOn(){
 if(muted)return;
 try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}
}
function ring(melody,duration=.21){
 if(!audio||muted)return;
 try{melody.forEach((hz,j)=>{
  for(const [overtone,level] of [[1,.083],[2.01,.018],[3.97,.009]]){
   const o=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+j*duration;
   o.frequency.value=hz*overtone;gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(level,t+.013);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.86);o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+.91)
  }
 })}catch{}
}
$('sound').onclick=()=>{
 muted=!muted;$('sound').querySelector('use').setAttribute('href',muted?'#mute':'#loud');
 $('sound').setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
 if(!muted){audioOn();ring([784])}
};
function dismiss(){show('veil',false)}
function dialog(title,body,yes,run,no='',cancel){
 $('mtitle').textContent=title;$('info').innerHTML=body;$('yes').textContent=yes;$('no').textContent=no;
 show('no',!!no);show('veil',true);$('yes').onclick=()=>{dismiss();run?.()};$('no').onclick=()=>{dismiss();cancel?.()};$('yes').focus()
}
function resetLock(){
 current=null;dwell=0;lastSeen=-5000;showing=false;seenEnough=false;contact=null;tries=0;foundAt=0;atLast=-1000;scanAt=0;shape=null;
 $('meter').style.transform='scaleX(0)';tag()
}
function stop(){
 session++;clearTimeout(guard);
 if(stream){stream.getTracks().forEach(tr=>tr.stop());stream=null}
 video.srcObject=null;show('cam',false);if(sim)sim.hidden=true;
 picture=null;paper._img=null;show('paper',false);photo=false;
 $('play').disabled=false;passing=-1;resetLock();
}
function message(title,txt){
 if($('title').textContent===title&&$('text').textContent===txt)return;
 $('title').textContent=title;$('text').textContent=txt;changed=true
}
function paint(){
 const hunt=view==='hunt',home=view==='home';
 app.classList.toggle('hunt',hunt);
 show('landing',home||view==='loading');show('intro',home||view==='loading');show('route',hunt);show('clue',hunt);
 show('prize',view==='prize');show('back',!home);show('aim',hunt);
 $('play').querySelector('span').textContent=view==='loading'?'Открываем камеру…':step?'Продолжить поиск':'Начать поиск';
 if(hunt){
  score.forEach((el,i)=>el.className=i<step?'got':i===step?'on':'');
  $('step').textContent='Метка '+(step+1)+' из 3';$('sample').src='winter/art/'+(step+1)+'.png';
  $('sample').alt=names[step];$('pause').textContent=photo?'Сделать снимок':'Пауза';
  message(names[step],tasks[step])
 }
 changed=true
}
function home(){stop();dismiss();view='home';paint()}
function win(){
 stop();view='prize';wonAt=performance.now();step=0;save();paint();ring([523,659,784,1047,1319]);
}
function pause(){
 if(view!=='hunt'&&view!=='loading')return;
 const usePhoto=photo;stop();view='home';paint();
 dialog('Поиск на паузе','<p>Камера выключена. Продолжите с рисунка «'+names[step]+'».</p>','Продолжить',usePhoto?still:start,'На поляну',home)
}
function still(){
 stop();photo=true;view='hunt';paint();tag('Сфотографируйте весь квадрат');takePhoto()
}
function takePhoto(){
 if(passing>=0)return;
 $('capture').value='';$('capture').click()
}
$('capture').onchange=async()=>{
 const file=$('capture').files[0];if(!file||!photo)return;
 const ticket=session,img=new Image(),url=URL.createObjectURL(file);
 try{
  img.src=url;await img.decode();
  if(ticket!==session||!photo)return;
  resetLock();picture=img;show('paper',true);changed=true
 }catch{tag('Попробуйте другой снимок')}finally{URL.revokeObjectURL(url)}
};
function blocked(e){
 stop();view='home';paint();
 const text=e?.name==='NotAllowedError'?'Браузер не получил доступ к камере. В настройках сайта разрешите камеру и повторите попытку.':'Откройте ссылку в Safari или Chrome и разрешите доступ к камере. Если она занята, закройте другие приложения с камерой.';
 dialog('Камера недоступна','<p>'+text+'</p><p>Можно проверить рисунки по одному на снимках. Фото останутся на устройстве.</p><p><a href="./">Вернуться на поляну</a></p>','Повторить',start,'Искать по снимкам',still)
}
async function start(){
 if(view==='loading')return;
 stop();dismiss();audioOn();view='loading';paint();$('play').disabled=true;
 const id=++session;guard=setTimeout(()=>{if(id===session)blocked()},19000);
 try{
  if(sim){sim.hidden=false}
  else{
   const media=navigator.mediaDevices;
   if(!media?.getUserMedia)throw Error('camera');
   const input=await media.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
   if(id!==session){input.getTracks().forEach(t=>t.stop());return}
   stream=input;video.srcObject=input;video.muted=true;show('cam',true);await video.play();
   if(id!==session)return;
   stream.getVideoTracks()[0].onended=()=>{if(id===session)blocked()}
  }
  clearTimeout(guard);$('play').disabled=false;view='hunt';started=performance.now();paint()
 }catch(e){if(id===session)blocked(e)}
}
$('back').onclick=home;$('play').onclick=start;$('again').onclick=start;$('finish').onclick=home;
$('how').onclick=()=>dialog('Куда смотреть?','<p>Ищите три картинки в тёмных рамках. Они спрятаны в классном уголке.</p>'+[1,2,3].map(i=>'<img src="winter/art/'+i+'.png" alt="">').join('')+'<p>Сначала следы, затем колокольчик, потом ёлка. Держите весь квадрат в кадре. Погладьте Овечку пальцем, пока она видна.</p><p>Камера работает только во время поиска. Видео не записывается.</p><a href="marks.html">Открыть рисунки и схему</a>','Понятно',null,step?'Начать сначала':'',()=>{step=0;save();home()});
$('pause').onclick=()=>{if(photo)takePhoto();else pause()};
$('help').onclick=()=>dialog(names[step],'<p>'+hints[step]+'</p><p>Держите телефон прямо. Оставьте немного места со всех сторон тёмной рамки. Избегайте бликов.</p>'+(step===2?'<p>Когда Овечка выйдет, аккуратно приблизьтесь и проведите пальцем по её шёрстке.</p>':'')+(photo?'':'<p>Поиск по снимкам тоже работает без загрузки на сервер.</p>'),'Продолжить',null,photo?'Вернуть камеру':'Искать по снимкам',photo?start:still);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!photo)pause()});
addEventListener('pagehide',home);
addEventListener('pageshow',()=>{if(view==='home'){step=saved();paint()}});
function geometry(){
 W=app.clientWidth;H=app.clientHeight;
 slot=field.getBoundingClientRect();ratio=Math.min(1.7,devicePixelRatio||1,Math.sqrt(1800000/(W*H)));
 for(const v of [g,dust]){v.canvas.width=W*ratio;v.canvas.height=H*ratio;v.setTransform(ratio,0,0,ratio,0,0)}
 const floor=slot.top+slot.height*.94;
 scenery($('wood'),W,H,slot.top+slot.height*.43,floor,ratio);scene?.resize(W,H,ratio);
 changed=false;
}
window.addEventListener('resize',()=>{changed=true;resetLock();paper._img=null;if(view==='hunt'&&passing<0)paint()});
if(window.ResizeObserver)new ResizeObserver(()=>changed=true).observe(field);
function scan(t){
 const input=photo?picture:sim||video;
 if(!input)return;
 const w=input.videoWidth||input.naturalWidth||input.width,h=input.videoHeight||input.naturalHeight||input.height;
 if(!w||!h)return;
 const fit=photo?Math.min(W/w,H/h):Math.max(W/w,H/h);
 const a=w*fit,b=h*fit,x=(W-a)/2,y=(H-b)/2;
 const scale=Math.min(1.7,620/Math.max(W,H)),iw=Math.round(W*scale),ih=Math.round(H*scale);
 if(analysis.width!==iw||analysis.height!==ih){analysis.width=iw;analysis.height=ih}
 if(photo){
  ctx.fillStyle='#263746';ctx.fillRect(0,0,iw,ih)
 }
 ctx.drawImage(input,x*scale,y*scale,a*scale,b*scale);
 if(photo&&paper._img!==picture){
  paper.width=iw;paper.height=ih;paper.getContext('2d').drawImage(analysis,0,0);paper._img=picture
 }
 const m=detectOne(ctx.getImageData(0,0,iw,ih),step);
 if(passing>=0&&(!m||m.id!==step))return;
 if(!m||m.id!==step){
   if(t-lastSeen>320){
    if(current){resetLock();paint()}
    show('aim',true);
    if(m)tag(m.id<step?'Этот след уже найден':'Сначала найдите «'+names[step]+'»');
    else if(photo)tag('Нужен весь рисунок без бликов');
    else if(t-started>4500)tag('Вместите тёмную рамку целиком');
    else tag()
   }
   return
 }
 const px=m.x/scale,py=m.y/scale,span=m.span/scale;
 if(!photo&&passing<0){
  const inside=Math.abs(px-W/2)<W*.19&&Math.abs(py-H/2)<H*.19;
  if(!inside||span<Math.min(W,H)*.155){
   if(t-lastSeen>330){
    if(current){resetLock();paint()}
    show('aim',true);tag(inside?'Приблизьтесь к рисунку':'Поместите рисунок в центр кадра')
   }
   return
  }
 }
 const blend=current&&t-lastSeen<280?.55:1;
 if(!current||t-lastSeen>360){dwell=0;foundAt=t;tries=0;seenEnough=false}
 current={x:(current?.x||0)*(1-blend)+px*blend,y:(current?.y||0)*(1-blend)+py*blend,span:(current?.span||0)*(1-blend)+span*blend,angle:m.angle};
 dwell+=Math.min(150,Math.max(0,t-lastSeen))*(tries>0?1:0);lastSeen=t;tries++;
 show('aim',false);
 if(passing>=0)return;
 if(!seenEnough){
   const amount=Math.min(1,dwell/(step===2?620:900));
   $('meter').style.transform='scaleX('+amount+')';tag('Вижу! Задержите камеру');
   if(amount>=1&&tries>=3){
     seenEnough=true;
     if(step!==2){
      passing=t;score[step].className='got';
      ring(step===0?[493,659,784]:[1047,1319,1047,1568],.23);
      message(step===0?'Следы ожили!':'Слышите звон?',step===0?'Золотые следы ведут к тумбе. Найдите колокольчик.':'Овечка юркнула за ёлку. Посмотрите на стеллаже.');tag()
     }else{ring([659,880]);message('Вот она!','Приблизьтесь к ёлке. Держите рамку в кадре.');tag()}
   }
 }
 if(step===2&&seenEnough){
  const relative=current.span/Math.min(W,H);
  showing=relative>=(showing?.295:.34);
  if(showing){message('Погладьте Овечку','Проведите пальцем по шёрстке на экране. Держите ёлку в кадре.');tag()}
  else {message('Подойдите ближе','Овечка выглядывает из-за ёлки. Приблизьтесь к рисунку.');tag(photo?'Снимите покрупнее':'Не теряйте рамку из виду')}
 }
}
function advance(t){
 if(passing<0||t-passing<1900)return;
 passing=-1;step++;save();resetLock();started=t;
 if(photo){picture=null;paper._img=null;show('paper',false);tag('Сделайте следующий снимок')}
 paint()
}
function ready(t){return view==='hunt'&&step===2&&showing&&current&&t-lastSeen<330&&shape&&$('veil').hidden}
field.onpointerdown=e=>{
 const now=performance.now();if(!ready(now)||!e.isPrimary)return;
 const dx=e.clientX-shape.x,dy=e.clientY-shape.y;
 if(Math.hypot(dx,dy)>shape.size*.51)return;
 contact={id:e.pointerId,x:e.clientX,y:e.clientY,s:shape.size};field.setPointerCapture?.(e.pointerId)
};
field.onpointermove=e=>{
 if(!contact||e.pointerId!==contact.id||!ready(performance.now()))return;
 if(Math.hypot(e.clientX-contact.x,e.clientY-contact.y)>Math.min(56,Math.max(19,contact.s*.18)))win()
};
field.onpointerup=field.onpointercancel=()=>{if(contact)tag('Проведите пальцем по Овечке');contact=null};
function animal(t){
 if(view!=='hunt'){
  const s=Math.min(slot.width*.78,slot.height*.88,435)*(view==='prize'?.89:1);
  return {x:slot.left+slot.width*(view==='prize'?.54:.5),y:slot.top+slot.height*.94-s*.465,size:s,
   yaw:view==='prize'?.85:.63,prize:view==='prize',bounce:reduced?0:.2*Math.sin(Math.PI*Math.min(1,(t-wonAt)/800))}
 }
 if(!current||t-lastSeen>330)return null;
 const c=current;
 if(step===1&&passing>=0){
  const a=(t-passing)/1800;
  return {x:c.x+c.span*(.7-a*1.65),y:c.y-c.span*(.3+.13*Math.abs(Math.sin(a*Math.PI*3))),size:c.span*.69,roll:0,yaw:.23}
 }
 if(step!==2||!seenEnough)return null;
 const size=Math.min(c.span*1.51,slot.height*.97,slot.width*.9);
 const reveal=showing?Math.min(1,(t-foundAt-600)/630):.28;
 return {x:c.x-size*(showing?.10:.18),y:c.y-size*.03,size,
  fir:showing?.60:1.21,reveal,roll:-Math.max(-.29,Math.min(.29,c.angle))*.45,yaw:.45+reveal*.32}
}
function tick(t){
 requestAnimationFrame(tick);if(document.hidden||t-last<32)return;last=t;
 if(changed)geometry();
 const hunt=view==='hunt',time=reduced?100:t;
 if(hunt&&$('veil').hidden){
  if(t-scanAt>76){
   scanAt=t;
   try{scan(t)}catch{if(t-atLast>2500){tag('Проверьте освещение и рамку');atLast=t}}
  }
  advance(t)
 }
 g.clearRect(0,0,W,H);
 if(hunt&&current&&t-lastSeen<330)overlay(g,current,t-foundAt,step,Math.min(1,dwell/(step===2?620:900)));
 const aim=animal(t);
 if(aim&&shape&&hunt&&step===2){
  for(const key of ['x','y','size','reveal','fir'])aim[key]=shape[key]==null?aim[key]:shape[key]*.48+aim[key]*.52
 }
 shape=aim;
 const ok=scene?.draw(shape,time);
 show('flat',shape&&!ok);
 if(shape&&!ok)Object.assign($('flat').style,{width:shape.size+'px',top:shape.y+'px',left:shape.x+'px'});
 if(!hunt)lights(dust,W,H,time,shape,view==='prize',reduced);
 else {
  dust.clearRect(0,0,W,H);
  if(shape&&step===2)for(let i=0;i<8;i++){
   const p=(time/2000+i*.17)%1;
   ray(dust,shape.x+Math.sin(i*3.7)*shape.size*.54,shape.y+(p-.5)*shape.size,1+Math.sin(p*3.14)*3)
  }
 }
}
paint();requestAnimationFrame(tick)
