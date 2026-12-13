import {makeRenderer} from './render.js';
import {scenery,effects} from './forest.js';
import jsQR from 'jsqr';
import stops from './route.json';
import {stage,decode,completedNumber} from './pass.mjs';
const $=id=>document.getElementById(id),video=$('feed'),key='skazka.guests.2027.1';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const star='<svg aria-hidden="true"><use href="#star"/></svg>';
const context=$('spark').getContext('2d'), frame=document.createElement('canvas'),gc=frame.getContext('2d',{willReadFrequently:true});
const steps=stops.map(z=>{const item=document.createElement('li');$('steps').append(item);return item});
let current=decode(new URL(location.href).searchParams.get('q'),stops,true),completed=0,stored=true;
function read(){try{return completedNumber(localStorage.getItem(key))}catch{stored=false;return completed}}
completed=read();
try{localStorage.setItem(key+'.check','1');localStorage.removeItem(key+'.check')}catch{stored=false}
function save(n){completed=n;try{localStorage.setItem(key,String(n))}catch{stored=false}}
const mode=()=>stage(current,completed);
let engine,modelId=-1,serial=0,fallback=false,ready=false,spin=0,burst=-4000,fire=0;
let camera='off',session=0,stream,timer,scanAt=0,mark=null,drag=null,hold,timeout;
let w,h,dpr,left,top,vw,vh,sz=0,tx=0,ty=0,dirty=true,previous=0,lastMessage='',msgAt=0;
const show=(id,on)=>$(id).toggleAttribute('hidden',!on);
function toast(text){
 if(text===lastMessage&&performance.now()-msgAt<1700)return;
 lastMessage=text;msgAt=performance.now();clearTimeout(timeout);
 $('toast').textContent=text;show('toast',true);timeout=setTimeout(()=>show('toast',false),2300)
}
function dialog(title,body,label='Понятно',after=null){
 $('title2').textContent=title;$('copy').innerHTML=body;
 $('ok').textContent=label;show('ok',!!label);show('modal',true);
 $('ok').onclick=()=>{dismiss();after?.()};
 if(label)$('ok').focus();
}
function dismiss(){show('modal',false)}
$('close').onclick=dismiss;$('modal').onclick=e=>{if(e.target===$('modal'))dismiss()};
addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
const waitFor=()=>stops[completed];
function clue(){return 'Найдите QR № '+(completed+1)+' '+waitFor().where+'.'}
function help(){
 dialog('Как пройти тропу','<p>Начните у входа. Отсканируйте QR № 1, выполните задание и идите за следующей звездой. До конца пути осталось '+(4-completed)+' из 4.</p><p>Воспользуйтесь камерой телефона или кнопкой сканирования в игре. Можно также ввести цифры с нужного листа.</p><p>Кнопка «В классе» показывает героя поверх QR. Приблизьте телефон, и герой вырастет. Кадры остаются в телефоне.</p><p>'+(stored?'Звёзды сохраняются в этом браузере. Открывайте все ссылки здесь.':'Сохранение отключено. Оставьте эту вкладку открытой и сканируйте коды внутри игры.')+'</p>'+(completed?'<button id="again">Начать заново</button>':''));
 if($('again'))$('again').onclick=()=>restart(false)
}
function restart(atDoor){
 dialog('Начать сначала?','<p>Звёзды этого маршрута будут сброшены на вашем телефоне. Прогресс книги сохранится.</p>','Сбросить звёзды',()=>{stop();save(0);openStation(atDoor?0:-1)})
}
$('help').onclick=help;
function numeric(reason=''){
 if(completed===4)return;
 stop();update();
 dialog('Код с листа № '+(completed+1),'<p>'+(reason?reason+' ':'')+'Введите четыре цифры под QR-кодом. '+clue()+'</p><form id="digits"><input type="text" inputmode="numeric" autocomplete="off" aria-label="Четыре цифры" maxlength="4" pattern="[0-9]{4}" placeholder="0000" required><div id="err" role="alert"></div><button>Проверить код</button></form>',null);
 const input=$('digits').querySelector('input');input.focus();
 $('digits').onsubmit=e=>{
   e.preventDefault();const n=decode(input.value.trim(),stops,true);
   if(n!==completed){$('err').textContent=n<0?'Код не найден. Сверьте цифры на листе.':'Это точка № '+(n+1)+'. '+clue();input.select();return}
   dismiss();openStation(n)
 }
}
$('manual').onclick=()=>{if(mode()==='won'&&current===0)restart(true);else numeric()};
function reward(){
 dialog('Хранитель четырёх звёзд','<div class="stars">'+star.repeat(4)+'</div><p>Вы зажгли ёлку, подружились с Овечкой, согрели братьев и разбудили первые цветы.</p><p>Братья-месяцы дарят вам ещё одно чудо. Откройте сундук, чтобы узнать своё новогоднее предсказание.</p>','Открыть сундук',()=>{location.href='../index.html?zone=4'})
}
try{
 engine=makeRenderer($('gl'),async n=>{const res=await fetch('assets/'+n);if(!res.ok)throw Error(n);return res.arrayBuffer()},()=>{engine=null;modelId=-1;update()});
}catch{}
async function load(id){
 if(modelId===id)return;
 modelId=id;const seq=++serial;ready=false;fallback=false;show('lite',false);
 if(id<0)return;
 try{
  if(!engine)throw Error();
  await engine.select(id,()=>seq===serial);
 }catch{
  if(seq!==serial)return;
  fallback=true;$('lite').src='assets/'+id+'.png';
 }
 if(seq===serial)ready=true;
}
function update(){
 dirty=true;const status=mode(),next=waitFor(),task=stops[current],seeking=camera==='scan',busy=camera==='wait';
 const reached=status==='won',active=status==='task',success=status==='done';
 const item=reached?stops[3]:active||success?task:next;
 const focus=reached?3:completed;
 steps.forEach((el,i)=>{
   el.className=i<completed?'got':i===focus?'here':'';
   el.innerHTML='<i>'+(i<completed?star:i+1)+'</i>'+stops[i].label;
   el.setAttribute('aria-label',stops[i].place+(i<completed?' — выполнено':i===focus?' — текущая точка':''));
 });
 $('score').lastElementChild.textContent=completed+' / 4';
 $('trail').classList.toggle('cam',camera==='scan'||camera==='show');
 show('aim',seeking);show('see',active&&!busy);$('see').lastElementChild.textContent=camera==='show'?'Без камеры':'В классе';
 show('manual',(!reached&&!active)||(reached&&current===0));
 $('manual').textContent=reached?'Начать для нового гостя':'Ввести 4 цифры с листа';
 show('codeicon',!active&&!reached&&!seeking&&!busy);
 let where,title,hint,action;
 if(busy){
  where='Камера';title='Открываем камеру';hint='Разрешите доступ к камере. Изображение останется на телефоне.';action='Отмена';
 }else if(seeking){
  where='Точка '+(completed+1)+' из 4';title=next.place;hint='Наведите камеру на QR № '+(completed+1)+' '+next.where+'.';action='Закрыть камеру';
 }else if(reached){
  where='Финиш · 4 из 4';title='Все звёзды собраны!';hint='Подснежники расцвели. Братья-месяцы приготовили для вас подарок.';action='Получить награду'
 }else if(active){
  where='Точка '+(current+1)+' · '+task.place;title=task.name;hint=task.task;action=task.action+(current===2?' · '+fire+' / 3':'');
 }else{
  where=success?task.result:status==='early'?'Сначала пройдите точку № '+(completed+1):completed?'Продолжите путь':'Начало маршрута';
  title=next.place;
  hint=(status==='early'?'Это QR № '+(current+1)+'. ':'')+clue()+(stored?'':' Сканируйте в этой вкладке.');
  action='Сканировать QR № '+(completed+1);
 }
 $('where').textContent=where;$('title').textContent=title;$('hint').textContent=hint;$('act').lastElementChild.textContent=action;
 load(busy||seeking?-1:item.id);
}
function openStation(n){
 current=n;fire=0;spin=0;mark=null;drag=null;clearTimeout(hold);show('toast',false);burst=-4000;
 try{history.replaceState(null,'',location.pathname+(n>=0?'?q='+stops[n].key:''))}catch{}
 update()
}
function sound(){
 try{
  const a=sound.ac||(sound.ac=new (window.AudioContext||window.webkitAudioContext)());a.resume().catch(()=>{});
  [523,660,784,1047].slice(0,completed===4?4:2).forEach((f,i)=>{
    const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.105;
    o.frequency.value=f;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.63);o.start(t);o.stop(t+.66)
  })
 }catch{}
}
function sync(){
 if(!stored)return;
 const value=read();
 if(value!==completed){stop();completed=value;fire=0;dismiss();update()}
}
function complete(){
 if(mode()!=='task'||camera==='wait'||!$('modal').hidden)return;
 sync();if(mode()!=='task')return;
 burst=performance.now();
 if(current===2&&++fire<3){update();sound();return}
 stop();save(current+1);sound();update();toast(completed===4?'★  Четыре звезды!':'★  Звезда получена')
}
$('act').onclick=()=>{
 if(camera==='wait'||camera==='scan'){stop();update();return}
 if(mode()==='won')reward();else if(mode()==='task')complete();else start(false)
};
$('see').onclick=()=>{if(camera!=='off'){stop();update()}else start(true)};
$('view').onpointerdown=e=>{
 if(mode()!=='task'||camera==='wait'||!e.isPrimary)return;
 const x=e.clientX,y=e.clientY;
 if(Math.hypot(x-tx,y-ty)>Math.max(60,sz*.63))return;
 drag={x,y,p:e.pointerId};$('view').setPointerCapture?.(e.pointerId);
 if(current===3)hold=setTimeout(()=>{if(drag){drag=null;complete()}},700)
};
$('view').onpointermove=e=>{
 if(!drag||drag.p!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(current===1){spin=dx*.006;if(Math.hypot(dx,dy)>28){drag=null;complete()}}
};
$('view').onpointercancel=()=>{drag=null;clearTimeout(hold)};
$('view').onpointerup=e=>{
 if(!drag||drag.p!==e.pointerId)return;
 drag=null;clearTimeout(hold);
 if(current===1)toast('Проведите пальцем по шёрстке');
 else if(current===3)toast('Подержите палец чуть дольше');
 else if(current===0&&Math.hypot(e.clientX-tx,e.clientY-(ty-sz*.422))>Math.max(43,sz*.23))toast('Коснитесь звезды наверху');
 else complete()
};
function stop(){
 ++session;clearTimeout(timer);clearTimeout(hold);drag=null;camera='off';mark=null;
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
 video.srcObject=null;show('feed',false);show('toast',false);
 if(TEST_GUEST_SCANNER)window.trailTestFrame.hidden=true;
}
function unavailable(view){
 stop();update();
 if(view)toast('Камера недоступна. Играйте на экране.');
 else numeric('Камера недоступна.')
}
async function start(view){
 sync();if(completed===4||view!==(mode()==='task'))return;
 const signal=++session;camera='wait';update();
 timer=setTimeout(()=>{if(signal===session)unavailable(view)},16000);
 try{
  if(TEST_GUEST_SCANNER){window.trailTestFrame.hidden=false}
  else {
   const src=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720}},audio:false});
   if(signal!==session){src.getTracks().forEach(t=>t.stop());return}
   stream=src;video.srcObject=src;show('feed',true);await video.play();if(signal!==session)return;
   src.getVideoTracks()[0].onended=()=>{if(signal===session)unavailable(view)}
  }
  clearTimeout(timer);camera=view?'show':'scan';scanAt=0;update();
  if(view)toast('Наведите камеру на QR № '+(current+1))
 }catch{if(signal===session)unavailable(view)}
}
function detect(t){
 const input=TEST_GUEST_SCANNER?window.trailTestFrame:video;
 const a=input.videoWidth||input.width,b=input.videoHeight||input.height;if(!a||!b)return;
 const scale=Math.min(1,640/Math.max(a,b)),iw=Math.round(a*scale),ih=Math.round(b*scale);
 if(frame.width!==iw||frame.height!==ih){frame.width=iw;frame.height=ih}
 gc.drawImage(input,0,0,iw,ih);
 const found=jsQR(gc.getImageData(0,0,iw,ih).data,iw,ih,{inversionAttempts:'dontInvert'});if(!found)return;
 const n=decode(found.data,stops);
 if(camera==='scan'){
   if(n!==completed){toast(n<0?'Нужен QR-код «Тропы чудес»':'Это точка № '+(n+1)+'. Найдите QR № '+(completed+1));return}
   camera='show';openStation(n);
 }
 if(n!==current)return;
 const {topLeftCorner:p,topRightCorner:q,bottomLeftCorner:r,bottomRightCorner:s}=found.location;
 const mul=Math.max(w/iw,h/ih);
 mark={x:w*.5+((p.x+q.x+r.x+s.x)/4-iw*.5)*mul,y:h*.5+((p.y+q.y+r.y+s.y)/4-ih*.5)*mul,size:Math.hypot(p.x-q.x,p.y-q.y)*mul*1.35,time:t}
}
function resize(){
 const box=$('view').getBoundingClientRect();const root=$('trail').getBoundingClientRect();
 w=root.width;h=root.height;left=box.left;top=box.top-root.top;vw=box.width;vh=box.height;
 dpr=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1700000/(w*h)));
 $('spark').width=w*dpr;$('spark').height=h*dpr;context.setTransform(dpr,0,0,dpr,0,0);
 scenery($('woods'),w,h,top+vh*.5,top+vh*.92,dpr);engine?.resize(w,h,dpr);dirty=false
}
function tick(t){
 requestAnimationFrame(tick);if(document.hidden||t-previous<31)return;previous=t;
 if(dirty)resize();
 if((camera==='scan'||camera==='show')&&t-scanAt>(camera==='scan'?155:120)){
   scanAt=t;try{detect(t)}catch{unavailable(camera==='show')}
 }
 const shown=modelId>=0&&ready,cam=camera==='show',p=cam&&mark&&t-mark.time<1100?mark:null;
 const size=p?Math.max(64,Math.min(p.size,vw*.94,vh*.94)):Math.min(vw*.9,vh*.82,445);
 const x=p?Math.max(left+size*.43,Math.min(p.x,left+vw-size*.43)):left+vw/2;
 const y=p?Math.max(top+size*.5,Math.min(p.y,top+vh-size*.5)):top+vh*.91-size*(engine?.half()??.46);
 const f=reduced||!sz?1:.26;sz+=(size-sz)*f;tx+=(x-tx)*f;ty+=(y-ty)*f;
 show('lite',shown&&fallback);
 if(shown&&fallback)Object.assign($('lite').style,{left:tx+'px',top:ty+'px',height:sz*1.18+'px'});
 const won=mode()==='done'||mode()==='won';
 engine?.draw(false,shown&&!fallback,tx,ty,sz,t,spin,won,t-burst,won?3:fire,reduced);
 effects(context,w,h,tx,ty,sz,t,camera!=='off',won,burst,modelId,shown,reduced)
}
addEventListener('storage',e=>{if(e.key===key||e.key===null)sync()});
addEventListener('pageshow',sync);
function pause(){stop();update()}
addEventListener('pagehide',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else sync()});
addEventListener('resize',()=>dirty=true);
if(window.ResizeObserver)new ResizeObserver(()=>dirty=true).observe($('view'));
update();requestAnimationFrame(tick);
