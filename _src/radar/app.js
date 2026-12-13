import {tau,dist,pos,star,disk,label,line,halo,bee,flower,flame,wreath,girl,colors,names,gen,gold,mint,cream} from './art.js';
import {challenge,tasks} from './tasks.js';
import {compass,sightings,clamp,drawRadar,drawBud,drift} from './compass.js';
import {scenery} from '../woods.js';

const $=id=>document.getElementById(id),world=$('world'),stage=$('stage'),fx=$('fx'),video=$('cam'),guide=$('guide');
const c=stage.getContext('2d'),sky=fx.getContext('2d'),dial=document.createElement('canvas');
const sensor=compass(),key='months.radar.v1',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state='home',found=[],choice='',session=0,stream=null,audio=null,muted=false,voice=null,game=null,id=-1,held=null;
let top=67,bottom=590,W=0,H=0,scale=1,resize=true,last=0,visible=[],focus=-1,wonAt=0,helpText='',particle=[];
let lastChime=0,clock=0,playing=false,autoNext=false,calibrating=false;
const hitNotes=[523,659,784,1046];
const getTime=()=>performance.now();
function save(){
 try{localStorage.setItem(key,JSON.stringify({found,choice}))}catch{}
}
try{
 const old=JSON.parse(localStorage.getItem(key));
 if(Array.isArray(old?.found)){
  found=[...new Set(old.found.filter(i=>Number.isInteger(i)&&i>=0&&i<12))];
  if(found.length===12&&['snow','palace'].includes(old.choice))choice=old.choice
 }
}catch{}
function unlock(){
 if(muted)return;
 try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}
}
function play(notes,delay=.145){
 if(muted||!audio)return;
 try{
  notes.forEach((hz,i)=>{
   for(let [m,a] of [[1,.105],[2.005,.022],[4.02,.008]]){
    const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+i*delay;
    o.frequency.value=m*hz;g.gain.setValueAtTime(.0001,at);
    g.gain.exponentialRampToValueAtTime(a,at+.019);
    g.gain.exponentialRampToValueAtTime(.0001,at+1.25);
    o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+1.3)
   }
  })
 }catch{}
}
function hush(){if(voice){window.speechSynthesis?.cancel();voice=null}}
function narrate(str){
 hush();
 if(muted||!str||!window.speechSynthesis)return;
 try{
  voice=new SpeechSynthesisUtterance(str);voice.lang='ru-RU';voice.rate=.97;
  voice.pitch=state==='task'?.86+id%4*.07:1.03;
  const v=speechSynthesis.getVoices().find(v=>/^ru/i.test(v.lang));if(v)voice.voice=v;
  speechSynthesis.speak(voice)
 }catch{}
}
$('sound').onclick=()=>{
 muted=!muted;hush();
 $('waves').setAttribute('d',muted?'M16 9l6 6M22 9l-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14');
 $('sound').setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
 if(!muted){unlock();play([784])}else audio?.suspend().catch(()=>{})
};
function write(id,str){
 if($(id).textContent!==str){$(id).textContent=str;resize=true}
}
function tip(str){write('action',str)}
function screen(s,upper,title,speaker,text,action,buttons,help){
 hush();state=s;resize=true;held=null;autoNext=false;guide.hidden=true;
 world.className=(stream?'live ':'')+(s==='home'?'cover ':s==='hunt'||s==='align'?'roam ':'')+s;
 write('overline',upper);$('title').innerHTML=title;write('speaker',speaker);write('speech',text);tip(action);
 $('choices').replaceChildren();
 for(const [name,fn,style='link'] of buttons){
  const b=document.createElement('button');b.className=style;b.textContent=name;
  b.onclick=()=>{unlock();fn()};$('choices').append(b)
 }
 helpText=help;stage.setAttribute('aria-label',title.replace(/<[^>]*>/g,' ')+' '+action);
 stage.tabIndex=s==='task'?0:-1
}
function closeCamera(){
 session++;sensor.stop();calibrating=false;
 if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}
 video.srcObject=null;video.hidden=true;playing=false;world.classList.remove('live')
}
function redrawDial(){
 dial.width=dial.height=880;const p=dial.getContext('2d');p.scale(2,2);wreath(p,found)
}
const intro='Королева требует подснежников посреди зимы. Поможешь девочке найти по цветку у каждого из двенадцати братьев?';
const about='Встань в центре класса лицом к доске. Разреши камеру и повороты экрана. Ищи 12 цветов в любом порядке. В лесу можно поворачивать обзор пальцем.\n\nНаходки сохраняются в этом браузере. Игра не записывает видео и не отправляет кадры.';
function home(){
 closeCamera();redrawDial();game=null;particle=[];lastChime=0;
 if(found.length===12){choice?ending(choice):lastChoice();return}
 screen('home','Живая сказка','Двенадцать <span>месяцев</span>',found.length?'Собрано '+found.length+' из 12':'Охота за подснежниками',
 found.length?'У костра уже горят твои звёзды. Братья хранят остальные цветы. Кого отыщем дальше?':intro,'',
 [[found.length?'Продолжить с камерой':'Искать в классе',start,'primary'],['Искать в волшебном лесу',forest,'second']],about)
}
function forest(){
 closeCamera();sensor.center();playing=true;play([392,523,659]);
 hunt();if(!found.length)narrate('Поверни лес пальцем. Найди двенадцать подснежников.')
}
function cameraError(error){
 closeCamera();redrawDial();
 const msg=error?.name==='NotAllowedError'?'Доступ к камере закрыт. Разреши его в настройках сайта и попробуй снова.':'Открой игру в Safari или Chrome. Проверь, свободна ли камера.';
 screen('blocked','Живая сказка','Где искать?','Камера недоступна',msg,'В лесу те же двенадцать братьев и все задания.',
 [['Искать в лесу',forest,'primary'],['Включить камеру ещё раз',start,'second'],['На поляну',home]],about)
}
async function start(){
 closeCamera();const token=++session;sensor.center();
 screen('loading','Живая сказка','Открываем камеру','Класс','Разреши камеру и доступ к движению телефона.','',[['Перейти в лес',forest],['Назад',home]],about);
 // Both prompts originate directly in the same user gesture, including on iOS.
 sensor.start();
 try{
  const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
  if(token!==session){input.getTracks().forEach(track=>track.stop());return}
  stream=input;video.srcObject=input;video.hidden=false;video.muted=true;await video.play();
  if(token!==session)return;
  input.getVideoTracks()[0].onended=()=>{if(token===session)cameraError()};
  playing=true;align()
 }catch(err){if(token===session)cameraError(err)}
}
function align(){
 calibrating=true;
 screen('align','Начало отсчёта','','Первый ориентир','Наведи звезду на центр доски','Встань в центре класса. Держи телефон прямо.',
 [['Здесь доска',()=>{sensor.center();calibrating=false;play([392,523,659]);hunt()},'primary'],['Назад',home]],
 'Доска задаёт направление Января для всех гостей. Можно выбрать и другой общий ориентир. Дальше просто поворачивайся на месте. Если направление собьётся, нажми «На доску».');
 narrate('Наведи звезду на середину доски. Здесь начнётся наш круг.')
}
const count=()=>found.length+' из 12';
function hunt(){
 game=null;focus=-1;visible=[];lastChime=0;
 const buttons=stream?[['На доску',align],['К костру',home]]:[['К началу круга',()=>{sensor.center();focus=-1}],['К костру',home]];
 screen('hunt',count()+'  ✦  '+(stream?'Класс':'Лес'),'','Радар','Ищи светящиеся цветы','',buttons,
 'Верх радара показывает, куда ты смотришь. Повернись так, чтобы точка попала в светлый сектор. Коснись цветка и помоги его месяцу.\n\n'+(stream?'Стой на одном месте. Если повороты не работают, веди пальцем по экрану. «На доску» заново задаёт общее направление.':'Веди по экрану влево или вправо, чтобы осмотреть весь лес.')+' «К костру» покажет твои звёзды и сохранит находки.')
}
function task(i){
 if(found.includes(i))return;
 id=i;const [title,say,clue,help]=tasks[i];
 const controls=[['К радару',hunt]];if(i===2)controls.unshift(['Ещё раз',()=>game.replay()]);
 screen('task','Цветок '+gen[i],title,names[i],say,clue,controls,help);
 game=challenge(id,play,tip,burst,win);
 if(id===2)game.replay();else narrate(say)
}
function burst(x,y){
 if(reduced)return;
 for(let j=0;j<21;j++){
  const a=tau*j/21,v=.034+(j%6)*.036;
  particle.push({x,y,dx:v*Math.sin(a),dy:v*Math.cos(a),start:clock,col:j%2?gold:mint})
 }
}
const tale=[
 'На снегу вспыхнул первый цветок. Девочка заметила огонёк и свернула с тропы.',
 'Второй огонёк привёл её к поляне. В самой чаще горел костёр.',
 'Вокруг костра сидели двенадцать братьев. Январь укрыл девочку своей шубой.',
 '«За чем ты в лес пришла?» Девочка показала братьям королевский указ.',
 '«Подснежники зимой? Да где же их взять?» Апрель тихонько поднял руку.',
 '«Уже полкорзины! Брат Январь, уступи мне всего один час».',
 'Посох перешёл к Февралю. Ветер взвился до звёзд и утих.',
 'Март стукнул посохом о землю. По поляне побежал первый ручей.',
 'Наконец Апрель принял посох. На ветках лопнули почки.',
 'Девочка услышала сонное жужжание. Кто ещё проснулся среди зимы?',
 '«Скоро вернётся мороз!» Под листьями мерцал последний бутон.',
 'И вот все двенадцать цветов раскрылись. Только последний почему-то шевелился…'
];
function onward(){if(found.length===12)lastChoice();else hunt()}
function win(){
 if(state!=='task'||found.includes(id))return;
 found.push(id);save();redrawDial();wonAt=clock;play(hitNotes);
 const prose=tale[found.length-1];
 screen('won',count()+'  ✦  Корзина','Звезда '+gen[id],'У костра',prose,'',
 [[found.length===12?'Узнать, кто там':'К радару',onward,'second']],
 'Золотые звёзды показывают, каким братьям ты уже помог. Остальные ждут тебя на радаре.');
 autoNext=true;burst(220,190);burst(220,235);narrate(prose)
}
function lastChoice(){
 closeCamera();game=null;
 screen('choice','Двенадцать звёзд','Последний цветок','Апрель','На последнем подснежнике спит шмель. Скоро снова зима. Куда отнесём его вместе с цветком?','',
 [['Укрыть под снегом',()=>ending('snow'),'primary'],['Взять с собой во дворец',()=>ending('palace'),'second']],
 'Выбери, кому доверить шмеля. У каждой развязки своё пожелание.');narrate($('speech').textContent)
}
function ending(which){
 choice=which;save();redrawDial();
 const snow=which==='snow';
 screen('end','Двенадцать месяцев',snow?'Поляна Апреля':'Сад Королевы','12 из 12  ·  '+(snow?'Лес':'Дворец'),
 snow?'Под снежным одеялом шмель дождался весны. А в апреле девочка нашла на том месте целую поляну подснежников.':'В тепле шмель проснулся и сел Королеве на нос. Она рассмеялась, отменила указ и открыла для всех зимний сад.',
 snow?'Пусть твоё маленькое добро вырастет во что-то большое.':'Пусть в этом году даже строгие лица чаще улыбаются.',
 [['Другая развязка',lastChoice,'second'],['Играть сначала',reset]],'Все братья зажгли свои звёзды. Можно посмотреть другой финал или начать новую охоту.');
 play([392,523,659,784,1046,1318],.22);narrate($('speech').textContent)
}
function reset(){found=[];choice='';save();home()}
function resume(){guide.hidden=true;resize=true;$('help').focus()}
$('back').onclick=resume;
$('help').onclick=()=>{
 held=null;game?.input([0,0],'up');hush();
 write('htitle',state==='task'?names[id]:'Как играть');write('hint',helpText);
 $('reset').hidden=!found.length;$('reset').textContent='Начать сначала';$('back').textContent='Вернуться в сказку';
 $('read').hidden=muted||!window.speechSynthesis;
 $('read').onclick=()=>{resume();narrate($('speech').textContent+' '+$('action').textContent)};
 $('reset').onclick=()=>{
  write('htitle','Начать заново?');write('hint','Твои находки на этом устройстве исчезнут.');
  $('read').hidden=true;$('reset').textContent='Да, начать заново';$('reset').onclick=reset
 };
 guide.hidden=false;$('back').focus()
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!guide.hidden)resume();else if(state==='task')hunt();else if(playing)home()}});
window.addEventListener('pagehide',()=>{hush();closeCamera()});
window.addEventListener('pageshow',e=>{if(e.persisted)home()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){hush();held=null;if(stream||state==='loading')home()}});
function layout(){
 W=world.clientWidth;H=world.clientHeight;
 scale=Math.min(2,devicePixelRatio||1,Math.sqrt(2150000/(W*H)));
 if(fx.width!==Math.floor(W*scale)||fx.height!==Math.floor(H*scale)){
  fx.width=W*scale;fx.height=H*scale;sky.setTransform(scale,0,0,scale,0,0);
  scenery($('wood'),W,H,H*.40,H*.72,scale)
 }
 top=document.querySelector('header').getBoundingClientRect().bottom+7;
 const info=$('story').getBoundingClientRect();
 bottom=W>H&&H<=650?H-12:info.top-12;
 const slot=$('slot'),s=Math.max(1,Math.min(slot.clientWidth,slot.clientHeight,530));
 stage.style.width=stage.style.height=s+'px';
 const pixels=Math.round(s*scale);
 if(stage.width!==pixels){stage.width=stage.height=pixels;c.setTransform(pixels/440,0,0,pixels/440,0,0)}
 resize=false
}
function fieldPoint(e){
 const r=stage.getBoundingClientRect();
 return [(e.clientX-r.left)*440/r.width,(e.clientY-r.top)*440/r.height]
}
function startTouch(e){
 if(held||!guide.hidden||!e.isPrimary)return;
 held={id:e.pointerId,x:e.clientX,y:e.clientY,swipe:false};
 e.currentTarget.setPointerCapture(e.pointerId);
 if(state==='task')game.input(fieldPoint(e),'down')
}
function move(e){
 if(!held||held.id!==e.pointerId)return;
 if(state==='task')game.input(fieldPoint(e),'move');
 if(state==='hunt'){
  const dx=e.clientX-held.x,dy=e.clientY-held.y;
  if(!held.swipe&&Math.hypot(dx,dy)<6)return;
  held.swipe=true;sensor.drag(-dx*(W>H?88:62)/W,dy*43/H);
  held.x=e.clientX;held.y=e.clientY
 }
}
function end(e){
 if(!held||held.id!==e.pointerId)return;
 const h=held;held=null;
 if(state==='task')game.input(fieldPoint(e),'up');
 if(e.type==='pointercancel'||state!=='hunt'||h.swipe)return;
 const p=[e.clientX,e.clientY];
 const q=visible.find(v=>dist([v.x,v.y],p)<v.size*.63+9||Math.abs(p[0]-v.x)<55&&Math.abs(p[1]-v.y-v.size*.57-14)<24);
 if(q){unlock();particle=[];task(q.i)}
}
for(const el of [stage,fx]){
 el.addEventListener('pointerdown',startTouch);el.addEventListener('pointermove',move);
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
}
window.addEventListener('keydown',e=>{
 if(state!=='hunt'||!guide.hidden)return;
 if(e.key==='ArrowRight')sensor.drag(10,0);
 if(e.key==='ArrowLeft')sensor.drag(-10,0);
 if(e.key==='ArrowUp')sensor.drag(0,6);
 if(e.key==='ArrowDown')sensor.drag(0,-6);
 if(e.key==='Enter'&&visible.length&&e.target.tagName!=='BUTTON')task(visible[0].i)
});
function snow(t){
 sky.save();sky.fillStyle='#fff';
 for(let j=0;j<(stream?24:72);j++){
  const x=(j*147.673+Math.sin(j+t*.00066)*16+W)%W,y=(j*93.573+t*(.012+(j%6)*.005))%H;
  sky.globalAlpha=.18+.11*(j%6);disk(sky,x,y,.65+j%5*.33,'#fcffff')
 }sky.restore()
}
function radar(t,dt){
 const view=sensor.view(dt),mid=(top+bottom)/2;
 if(!stream)drift(sky,W,H,view.yaw,view.pitch);
 snow(t);
 if(calibrating){
  disk(sky,W/2,mid,40,'#08244477',cream,1.8);star(sky,W/2,mid,23,gold);return
 }
 const all=sightings(W,H,top,bottom,view,found);
 let sz=clamp(Math.min(W*.31,(bottom-top)*.27),64,153);
 const r=55*clamp(Math.min(W,H)/375,.82,1.23);
 for(const q of all){
  q.size=sz*(.84+.16*(1-Math.min(1,q.near/30)));
  if(Math.abs(q.h)>45)q.on=false;
  if(q.x>W-2*r-40&&q.y<top+2*r+18)q.on=false;
  if(W>H&&H<=650&&q.x>W*.57&&q.y>$('story').getBoundingClientRect().top-32)q.on=false
 }
 visible=all.filter(q=>q.on);
 for(const q of visible.slice().reverse())drawBud(sky,q,t,q.size);
 drawRadar(sky,all,W,H,top,t);
 const q=visible[0]||all[0];if(!q)return;
 const mode=stream?(view.gyro?'Повороты телефона':'Обзор пальцем'):'Волшебный лес';
 write('speaker',mode);
 if(visible.length){
  if(focus!==q.i&&clock-lastChime>800){play([432+q.i*17]);lastChime=clock}
  focus=q.i;write('speech','Коснись цветка '+gen[q.i]);
  tip(stream&&view.gyro?'Или повернись к другой точке на радаре.':'Смахни в сторону, чтобы осмотреться.')
 }else{
  focus=-1;
  const up=q.v>0,rt=q.h>0;
  let vertical=Math.abs(q.h)<21&&(q.y<top+26||q.y>bottom-24);
  const text=vertical?(up?'Чуть выше':'Чуть ниже'):(rt?'Ищи справа':'Ищи слева');
  write('speech',text+'  ·  '+names[q.i]);
  tip(stream&&view.gyro?'Поворачивайся на месте за золотой стрелкой.':'Веди пальцем '+(vertical?(up?'вниз':'вверх'):(rt?'влево':'вправо'))+'.');
  const x=vertical?W/2:rt?W-38:38,y=vertical?(up?top+44:bottom-44):mid;
  disk(sky,x,y,23,'#072135ea',gold,1.3);
  sky.save();sky.translate(x,y);sky.rotate(vertical?(up?-Math.PI/2:Math.PI/2):(rt?0:Math.PI));
  const bounce=3*Math.sin(t*.005);
  for(const d of [-1,1])line(sky,[bounce-6,d*10],[bounce+5,0],gold,3);sky.restore()
 }
}
function cover(t){
 c.drawImage(dial,0,0,440,440);
 girl(c,153,240,1.08);flame(c,234,276,state==='won'?.55+found.length*.047:.94,t);
 flower(c,294,256,.66,t,mint);
 if(state==='end'||state==='won'&&found.length>=8)for(let i=0;i<5;i++)flower(c,147+36*i,291+Math.sin(i*.78)*25,.39,t+500*i,colors[i]);
 for(let i=0;i<12;i++){
  const a=i*tau/12;
  if(found.includes(i))star(c,...pos(a,122),7+2*Math.sin(i+t*.004),cream,a)
 }
}
function loop(t){
 requestAnimationFrame(loop);
 const dt=Math.min(60,t-last);last=t;
 if(document.hidden||!guide.hidden)return;
 clock+=dt;if(resize)layout();
 const now=reduced?0:t;
 sky.clearRect(0,0,W,H);
 if(state==='hunt'||state==='align'){radar(now,dt);return}
 snow(now);c.clearRect(0,0,440,440);
 if(state==='task')game.draw(c,now,dt);
 else if(autoNext){
  cover(now);
  const k=reduced?1:Math.min(1,(clock-wonAt)/880),p=pos(id*tau/12,122*(1-(1-k)**3));
  halo(c,...p,44,colors[id]);star(c,...p,13+15*(1-k),cream,k*tau);
  if(clock-wonAt>Math.max(5600,$('speech').textContent.length*92)&&!speechSynthesisBusy())onward()
 }else if(state==='choice'){
  halo(c,220,220,209,mint);flower(c,187,235,2.4,t,mint);bee(c,244,130,t,2)
 }else cover(now);
 particle=particle.filter(p=>{
  const age=clock-p.start;if(age>670)return false;
  star(c,p.x+age*p.dx,p.y+age*p.dy+.00019*age*age,7*(1-age/670),p.col,age*.006);return true
 })
}
window.addEventListener('resize',()=>resize=true);
if(window.ResizeObserver){
 const observer=new ResizeObserver(()=>resize=true);
 for(const el of [world,$('slot'),$('story')])observer.observe(el)
}
function speechSynthesisBusy(){return !!voice&&window.speechSynthesis?.speaking&&clock-wonAt<12000}
home();requestAnimationFrame(loop);
