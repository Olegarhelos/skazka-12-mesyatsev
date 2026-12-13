import {makeRenderer} from './render.js';
import {verifier} from './verify.js';
import {scenery,effects} from './forest.js';
const $=id=>document.getElementById(id),range=$('scale').querySelector('input'),feed=$('feed');
const demoPack=window.pack,mobile=!demoPack;
// Station order follows the classroom views. Keep the old MindAR ids and saved bits.
const order=[0,3,2,1];
const places=['Ищи часы на стене между телевизором и дверью.','Ищи зимний лес среди корзинок на подоконнике.','Ищи рисунок костра над белыми фигурками на доске.','Ищи Овечку под силуэтами зверей у классного уголка.'];
const data=[
 ['clock','Вход','Ёлка Января','Вход и ТВ','Зажечь огоньки','Коснись ёлки, и на ветках вспыхнут огни.','Январь зажёг первую гирлянду.'],
 ['pine','Окна','Первые цветы','У окон','Согреть цветы','Коснись корзинки и помоги весне разбудить цветы.','Подснежники согрелись и раскрылись.'],
 ['flame','Доска','Костёр братьев','У доски','Раздуть огонь','Коснись огня три раза, чтобы согреть братьев.','Все двенадцать братьев собрались у огня.'],
 ['horn','Уголок','Огненная Овечка','Классный уголок','Позвать Овечку','Коснись Овечки, чтобы она принесла тебе звезду.','Овечка принесла золотую звезду.']
];
const key='skazka.trail.1',reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const bytes=async name=>{
  if(demoPack){const s=atob(demoPack[name]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer}
  const result=await fetch('assets/'+name);
  if(!result.ok)throw Error(name);return await result.arrayBuffer()
};
const card=i=>demoPack?'data:image/png;base64,'+demoPack[i+'.png']:'assets/'+i+'.png';
let stars=0,idx=0,serial=0,fire=0,yaw=0,lastMagic=-9999,banner,saveOK=true;
try{stars=Number(localStorage.getItem(key))&15}catch(e){saveOK=false}
const done=i=>!!(stars&(1<<i)),count=()=>data.filter((_,i)=>done(i)).length;
function upcoming(){for(let n=1;n<=4;n++){let i=order[(order.indexOf(idx)+n)%4];if(!done(i))return i}return idx}
let engine=null,lite=false,loaded=false,live=false,busy=false,tracked=null,close=false;
let token=0,ctrl=null,trackTime=0,stream=null,guard,sim=null,test=window.simulateTrail;
let w=0,h=0,top=0,floor=0,cenX=0,cenY=0,s=0,unit=1,baseSize=0,dirty=true;
const ctx=$('spark').getContext('2d');
try{engine=makeRenderer($('gl'),bytes,()=>{engine=null;stop();select(idx);note('Включён режим с иллюстрациями')})}catch(e){console.warn('Режим с иллюстрациями',e)}
const stops=data.map(([icon,name],i)=>{
  const b=document.createElement('button');b.innerHTML='<i><svg><use href="#'+icon+'"/></svg><b>★</b></i>'+name;
  b.onclick=()=>{if(live||busy){help(i);return}select(i)};$('stops').append(b);return b
});
order.forEach(i=>$('stops').append(stops[i]));
if(window.openPlan){
  const plan=document.createElement('button');plan.id='planSwitch';plan.textContent='Класс';
  plan.onclick=()=>{stop();window.openPlan(order.indexOf(idx))};
  $('cameraBtn').before(plan)
}
function note(text){clearTimeout(banner);$('fly').textContent=text;$('fly').hidden=false;banner=setTimeout(()=>$('fly').hidden=true,2450)}
function resize(){
  w=$('game').clientWidth;h=$('game').clientHeight;
  const box=$('view').getBoundingClientRect();top=box.top;floor=top+box.height*.89;cenX=box.left+box.width/2;cenY=(top+floor)/2+5;
  baseSize=Math.max(64,Math.min(box.height*.81,box.width*(idx===0?1.06:.88),470));
  unit=Math.min(1.65,window.devicePixelRatio||1,Math.sqrt(1900000/(w*h)));
  $('spark').width=w*unit;$('spark').height=h*unit;ctx.setTransform(unit,0,0,unit,0,0);
  scenery($('woods'),w,h,cenY,floor,unit);engine?.resize(w,h,unit);dirty=false
}
function update(){
  stops.forEach((b,i)=>{b.className=(done(i)?'done ':'')+((!live||tracked)&&idx===i?'active':'');b.setAttribute('aria-pressed',String(b.classList.contains('active')));b.setAttribute('aria-label',data[i][1]+(done(i)?' — звезда получена':''))});
  const item=data[idx],scan=live&&!tracked;
  $('game').classList.toggle('live',live);$('score').lastElementChild.textContent=count()+' / 4';
  $('cameraBtn').classList.toggle('on',live||busy);
  $('cameraBtn').lastElementChild.textContent=busy?'Отмена':live?'Без камеры':'Камера';
  $('scale').hidden=live||busy;$('aim').hidden=!scan;$('loading').hidden=loaded||scan||busy;
  $('where').textContent=scan||busy?'Режим камеры':'Точка '+(order.indexOf(idx)+1)+' · '+item[3];
  const title=$('title'),hint=$('hint'),act=$('act');act.disabled=false;
  title.textContent=item[2];hint.textContent=item[5];act.textContent=item[4];
  if(busy){title.textContent='Открываем камеру';hint.textContent='Разреши доступ к задней камере. Кадры остаются на телефоне.';act.textContent='Продолжить без камеры'}
  else if(scan){title.textContent=stars===15?'Все звёзды собраны':'Найди рисунок';hint.textContent=stars===15?'Тебя ждёт награда.':places[done(idx)?upcoming():idx];act.textContent=stars===15?'Открыть награду':'Показать все рисунки'}
  else if(done(idx)){hint.textContent=live&&stars!==15?places[upcoming()]:item[6];act.textContent=stars===15?'Открыть награду':live?'Где следующая звезда?':'Дальше · '+data[upcoming()][1]}
  else if(!close){hint.textContent=live?'Подойди немного ближе. Сохраняй весь плакат в кадре.':'Передвинь ползунок вправо или нажми «Подойти ближе».';
    act.textContent=live?'Подойди к плакату':'Подойти ближе';act.disabled=live}
  else if(idx===2){act.textContent='Раздуть огонь · '+fire+' / 3'}
  if(!loaded&&!scan&&!busy)act.disabled=true;
  dirty=true;
}
async function select(i){
  const ticket=++serial;idx=i;loaded=false;lite=false;yaw=0;
  if(!live){range.value=55;close=false}
  $('lite').hidden=true;update();
  try{
    if(!engine)throw Error('Нет WebGL');
    await engine.select(i,()=>ticket===serial);
  }catch(e){
    if(ticket!==serial)return;
    $('lite').querySelector('img').src=card(i);$('lite').querySelector('img').alt=data[i][1];$('lite').querySelector('em').textContent=data[i][1];lite=true
  }
  if(ticket===serial){loaded=true;update()}
}
function save(){try{localStorage.setItem(key,String(stars));saveOK=true}catch(e){saveOK=false}}
function ding(){
  try{let a=ding.a||(ding.a=new (window.AudioContext||window.webkitAudioContext)());a.resume().catch(()=>{});
    [523,660,784,1047].slice(0,stars===15?4:2).forEach((f,i)=>{
      let o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.095;
      o.frequency.value=f;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.055,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.58);o.start(t);o.stop(t+.6)
    })
  }catch(e){}
}
function modal(title,body,label='Понятно',fn){
  $('shade').hidden=false;$('content').innerHTML='<h2 id="dtitle">'+title+'</h2>'+body;$('ok').textContent=label;
  $('ok').onclick=()=>{dismiss();fn?.()};$('ok').focus();
}
function dismiss(){$('shade').hidden=true}
$('close').onclick=dismiss;$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()};
window.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
function help(i){
  const one=Number.isInteger(i);
  const pics='<div id="thumbs">'+order.map((k,n)=>'<div><div class="cardimg"><img src="'+card(k)+'" alt="'+data[k][1]+'"><em>'+data[k][1]+'</em></div><span>'+(n+1)+' · '+data[k][1]+'</span></div>').join('')+'</div>';
  const book=mobile?'<p><a href="../index.html">Вернуться в книгу</a> · <a href="posters.html" target="_blank" rel="noopener">Плакаты крупно</a></p>':'';
  const txt=one?'<p>'+places[i]+' Наведи камеру на весь рисунок.</p><div class="cardimg" style="width:146px;margin:auto"><img alt="'+data[i][1]+'" src="'+card(i)+'"><em>'+data[i][1]+'</em></div>':
    '<p>Собери четыре звезды в любом порядке. Камера узнаёт эти рисунки в классе или на другом экране.</p>'+pics+
    '<p><b>С камерой.</b> Встань напротив рисунка. Держи его целиком в кадре и плавно приблизься. Когда загорится кнопка, коснись героя.</p>'+
    '<p><b>Без камеры.</b> Выбери точку сверху и приблизь героя ползунком. Вращай 3D-фигуру пальцем.</p>'+
    '<p>'+(saveOK?'Звёзды сохраняются в этом браузере.':'Браузер отключил сохранение. Звёзды останутся до закрытия страницы.')+' Кадры обрабатываются на устройстве.</p>'+book+
    (stars?'<button id="again">Сбросить звёзды</button>':'');
  modal(one?data[i][2]:'Как играть',txt,one?'Понятно':'К игре');
  if($('again'))$('again').onclick=()=>modal('Начать заново?','<p>Сбросятся только четыре звезды на этой тропе. Прогресс книги и охоты сохранится.</p>','Сбросить звёзды',()=>{stars=0;fire=0;save();stop();select(0)})
}
$('help').onclick=()=>help();
function win(){
  if(live)stop();
  modal('Хранитель четырёх звёзд','<div class="win">'+'<svg><use href="#star"/></svg>'.repeat(4)+'</div><p>Ты зажёг огни на ёлке, согрел цветы, разбудил братьев у костра и позвал Огненную Овечку.</p><p>Пусть в новом году рядом с тобой всегда будет тот, с кем можно разделить чудо!</p>'+(mobile?'<p><a href="../index.html?zone=4">Открыть сундук предсказаний</a></p>':''),'Вернуться на тропу')
}
function act(tapped){
  if(busy){stop();return}
  if(live&&!tracked){if(stars===15)win();else help();return}
  if(!loaded)return;
  if(done(idx)){
    if(tapped){lastMagic=performance.now();ding();return}
    if(stars===15)win();else if(live)help(upcoming());else select(upcoming());return
  }
  if(!close){if(!live){range.value=96;close=true;update()}else note('Подойди ближе к плакату');return}
  lastMagic=performance.now();
  if(idx===2&&++fire<3){update();ding();return}
  stars|=1<<idx;save();update();ding();note(stars===15?'Собраны все четыре звезды!':'★  Звезда получена')
}
$('act').onclick=()=>act(false);
range.oninput=()=>{const ready=+range.value>=65;if(close!==ready){close=ready;update()}};
let drag=null;
$('view').onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,angle:yaw};$('view').setPointerCapture?.(e.pointerId)};
$('view').onpointermove=e=>{if(drag&&!live)yaw=drag.angle+(e.clientX-drag.x)*.012};
$('view').onpointercancel=()=>drag=null;
$('view').onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<11&&(!live||tracked)&&!busy&&$('shade').hidden){
    const x=tracked?.x??cenX,y=tracked?.y??cenY;
    if(Math.hypot(e.clientX-x,e.clientY-y)<Math.max(52,s*.6))act(true)
  }drag=null
};
function stop(){
  token++;clearTimeout(guard);const c=ctrl;ctrl=null;
  try{c?.stopProcessVideo();c?.dispose();c?.worker?.terminate()}catch(e){}
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  if(sim){sim.remove();sim=null}
  feed.srcObject=null;feed.hidden=true;tracked=null;live=false;busy=false;close=+range.value>=65;update()
}
function arError(msg){
  stop();modal('Играем без камеры', '<p>'+msg+'</p><p>Все четыре задания доступны с ползунком. Для камеры открой ссылку по HTTPS в Chrome на Android или Safari на iPhone и разреши доступ.</p>','Продолжить')
}
async function start(){
  if(live||busy){stop();return}
  if(!engine||(!test&&(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)))return arError('Здесь недоступны камера или аппаратная 3D-графика.');
  const session=++token;busy=true;tracked=null;close=false;update();
  guard=setTimeout(()=>{if(session===token)arError('Запуск занял слишком много времени.')},30000);
  try{
    if(!test){
      const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720}},audio:false});
      if(session!==token){st.getTracks().forEach(t=>t.stop());return}
      stream=st;feed.srcObject=st;feed.hidden=false;feed.muted=true;await feed.play();
      if(session!==token)return;
      st.getVideoTracks()[0].onended=()=>{if(session===token)arError('Камера остановилась.')}
    }
    const [source,model]=await Promise.all([window.getTracker(),bytes('targets.mind')]);
    if(session!==token)return;
    const f=test?(sim=await test()):feed;
    if(session!==token)return;
    const vw=test?f.width:f.videoWidth,vh=test?f.height:f.videoHeight;
    if(!vw||!vh)throw Error('Video size');
    if(!test){f.width=vw;f.height=vh}
    const ratio=Math.min(1,720/Math.max(vw,vh)),iw=Math.round(ratio*vw),ih=Math.round(ratio*vh);
    // Downsample only analysis. The full camera feed stays behind the transparent renderer.
    let input=f,paint;
    if(ratio<1||iw===ih){
      input=document.createElement('canvas');input.width=iw;input.height=ih===iw?ih-1:ih;
      const gc=input.getContext('2d',{alpha:false});
      paint=()=>{if(session!==token)return;gc.drawImage(f,0,0,input.width,input.height);requestAnimationFrame(paint)};paint()
    }
    let proj,dims,check,stamp=-1000,verified=-1,lastGood=0,original=-1;
    ctrl=new source.Controller({inputWidth:input.width,inputHeight:input.height,maxTrack:1,warmupTolerance:2,missTolerance:5,filterMinCF:.001,filterBeta:.025,onUpdate:d=>{
      if(session!==token||d.type!=='updateMatrix')return;
      let i=d.targetIndex;
      if(!d.worldMatrix){
        if(i===original){original=-1;verified=-1;if(tracked){tracked=null;close=false;update()}}
        return
      }
      const now=performance.now();
      if(original!==i||now-stamp>135){
        if(original!==i){original=i;verified=-1}
        stamp=now;
        const best=check(d.worldMatrix,dims[i]);
        if(best>=0){verified=best;lastGood=now}
        else if(now-lastGood>380)verified=-1
      }
      if(verified<0){if(tracked){tracked=null;close=false;update()}return}
      i=verified;
      const p=engine.track(proj,d.worldMatrix,dims[i],input.width,input.height);if(!p)return;
      const was=!!tracked,previous=close;
      trackTime=performance.now();tracked=p;
      const fraction=p.span/Math.min(w,h*.75);
      close=fraction>=(close&&i===idx?.48:.54);
      if(i!==idx)select(i);else if(!was||previous!==close)update()
    }});
    proj=ctrl.getProjectionMatrix();
    const compiled=ctrl.addImageTargetsFromBuffer(model);
    dims=compiled.dimensions;check=verifier(input,compiled.trackingDataList,proj);
    await ctrl.dummyRun(input);if(session!==token)return;
    clearTimeout(guard);busy=false;live=true;update();ctrl.processVideo(input)
  }catch(e){if(session===token)arError(e?.name==='NotAllowedError'?'Браузер не получил разрешение на камеру.':e?.name==='NotFoundError'?'На устройстве нет доступной камеры.':'Не удалось запустить распознавание. Можно повторить попытку.')}
}
$('cameraBtn').onclick=start;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(live||busy))stop()});
window.addEventListener('pagehide',stop);
window.addEventListener('resize',()=>{dirty=true});
feed.addEventListener('resize',()=>{if(live&&feed.videoWidth&&feed.videoWidth!==feed.width){stop();note('Экран повёрнут. Включи камеру снова.')}});
if(window.ResizeObserver)new ResizeObserver(()=>dirty=true).observe($('view'));
let last=0;
function tick(t){
  requestAnimationFrame(tick);
  if($('game').hidden)return;
  if(t-last<30&&!dirty)return;last=t;
  if(dirty)resize();
  if(tracked&&t-trackTime>1600){tracked=null;close=false;update()}
  const show=loaded&&(!live||!!tracked)&&!busy;
  const x=tracked?.x??cenX;
  const aim=tracked?tracked.span:baseSize*(.36+.0064*Number(range.value));
  s=tracked?aim:s+(aim-s)*(reduce?1:.25);
  cenY=floor+10-s*(engine?.half()??.48);
  const y=tracked?.y??cenY;
  $('lite').hidden=!show||!lite;
  if(lite&&show)Object.assign($('lite').style,{left:x+'px',top:y+'px',width:(s*.75)+'px',height:s+'px'});
  engine?.draw(live,show&&!lite,x,y,s,t,yaw,done(idx),t-lastMagic,fire,reduce);
  effects(ctx,w,h,x,y,s,t,live,done(idx),lastMagic,idx,show,reduce)
}
window.jumpToStation=n=>{dismiss();select(order[n]);dirty=true};
select(done(0)&&stars<15?upcoming():0);requestAnimationFrame(tick);
