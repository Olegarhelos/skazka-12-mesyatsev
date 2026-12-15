'use strict';
(() => {
 const $=s=>document.getElementById(s), app=$('app'), video=$('video'), view=$('view');
 const show=(s,yes)=>$(s).hidden=!yes, clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 const images={goat:$('sheep'),fir:$('tree')}, items={},models={};
 const names={goat:'Овечка',fir:'Ёлка',fire:'Костёр',flowers:'Подснежники',months:'Братья'};
 const initialOrder=['fir','months','goat','flowers','fire'];
 // The illustration is an opt-in comparison. The printed QR keeps the full cast.
 const sketch=-2,tryJanuary=new URLSearchParams(location.search).has('january');
 let who=-1,group,portrait,illustration,january=null,sheep=null,coverSheep=null;
 let greeting=$('welcome').textContent,normal=$('info').textContent;
 const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const backdrop=document.createElement('canvas');
 const hit=document.createElement('canvas');
 hit.width=hit.height=1;
 const sample=hit.getContext('2d',{willReadFrequently:true});
 let time=0,anim=0;
 let mode='home',input=null,active='goat',mirror=false,ready=false,session=0,ratio=.75;
 let stream=null,still=null,framed=true,facing='user',timed=false,job=0,working=false;
 let output=null,blobUrl=null,drag=null,order=initialOrder.slice(),ticket=0;
 const nextPaint=()=>{cancelAnimationFrame(ticket);ticket=requestAnimationFrame(layout)};
 const pressed=(el,yes)=>$(el).setAttribute('aria-pressed',String(yes));
 function setMode(m){
  mode=m;app.dataset.state=m;drag=null;
  show('headline',m==='home');show('home',m==='home');show('editor',m==='edit');show('preview',m==='preview');
  show('exit',m!=='home');show('trim',m==='edit');
  show('result',m==='preview');show('video',m==='edit'&&!!stream);
  for(const key of ['timer','shoot','flip'])show(key,input==='camera');
  show('done',input==='album');show('countdown',false);nextPaint();schedule()
 }
 function stop(){
  session++;clearInterval(job);job=0;working=false;drag=null;
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;video.hidden=true
 }
 function forget(){
  $('result').removeAttribute('src');$('save').removeAttribute('href');
  if(blobUrl)URL.revokeObjectURL(blobUrl);
  blobUrl=null;output=null
 }
 function home(msg=greeting){
  stop();forget();still=null;input=null;timed=false;pressed('timer',false);
  $('timer').querySelector('span').textContent='Таймер';
  $('welcome').textContent=msg;$('start').disabled=$('open').disabled=!ready;
  $('start').querySelector('span').textContent=ready?'Включить камеру':'Загружаем героев…';
  setMode('home')
 }
 function select(name,raise=true){
  active=name;
  if(raise)order=order.filter(key=>key!==name).concat(name);
  for(const key of order){
   pressed(key,key===active);
   $(key).classList.toggle('off',!items[key].visible);
   $(key).disabled=!images[key]&&!models[key]
  }
  const item=items[name];
  const all=name==='months'&&who===-1;
  $('size').min=all?34:16;$('size').max=all?100:92;
  $('size').value=item.size;
  $('size').setAttribute('aria-label','Размер · '+names[name]);
  $('size').disabled=!item.visible;
  $('toggle').textContent=item.visible?'Скрыть':'Показать';
  show('turn',!!models[name]&&!all&&!(name==='months'&&who===sketch));
  $('turn').disabled=!item.visible;
  draw();schedule()
 }
 function reset(){
  order=initialOrder.slice();
  who=january?sketch:-1;$('who').value=String(who);
  const brothers=!!models.months;
  group={x:.5,y:null,floor:.91,size:96,visible:brothers,angle:0};
  portrait={x:.31,y:null,floor:.868,size:61,visible:true,angle:.15};
  illustration={x:.28,y:null,floor:.868,size:78,visible:true};
  items.months=january?illustration:group;
  items.goat={x:january?.77:brothers?.154:.178,y:null,floor:.907,size:january?36:brothers?23:33,visible:true};
  items.fir={x:brothers?.815:.78,y:null,floor:.862,size:brothers?61:65,visible:true};
  items.fire={x:brothers?.5:.455,y:null,floor:.924,size:brothers?34:39,visible:true,angle:.19};
  items.flowers={x:january?.14:brothers?.84:.727,y:null,floor:.918,size:brothers?22:26,visible:true,angle:.23};
  select(brothers?'months':models.fire?'fire':'goat',false)
 }
 function frame(g,w,h,cover){
  const k=Math.min(w,h);
  g.save();g.lineJoin='round';
  const L=k*.026;
  g.strokeStyle='#10233555';g.lineWidth=k*.007;
  g.strokeRect(L,L,w-L*2,h-L*2);
  g.strokeStyle='#ffe1a0';g.lineWidth=k*.003;
  g.strokeRect(L,L,w-L*2,h-L*2);
  for(let x of [L,w-L])for(let y of [L,h-L])spark(g,x,y,k*.023,'#ffdd91');
  if(!cover){
   const label='Двенадцать месяцев  ·  2027';
   g.font='italic '+Math.round(k*.038)+'px Georgia,serif';
   g.textBaseline='middle';g.textAlign='center';
   const q=g.measureText(label).width/2+k*.04;
   const y=h-k*.055;g.fillStyle='#08293beb';
   g.beginPath();g.moveTo(w/2-q,y-k*.038);g.lineTo(w/2+q,y-k*.038);
   g.lineTo(w/2+q+k*.025,y);g.lineTo(w/2+q,y+k*.038);
   g.lineTo(w/2-q,y+k*.038);g.lineTo(w/2-q-k*.025,y);g.closePath();g.fill();g.stroke();
   g.fillStyle='#fff3d3';g.fillText(label,w/2,y)
  }g.restore()
 }
 function spark(g,x,y,r,color){
  g.beginPath();g.fillStyle=color;
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,l=j%2?r*.23:r;
   g.lineTo(x+l*Math.cos(a),y+l*Math.sin(a)*1.23)
  }g.fill()
 }
 function background(g,w,h){
  const k=Math.min(w,h);
  const gradient=g.createLinearGradient(0,0,0,h);
  ['#04152f','#0c556d','#87d9c7','#2d667f'].forEach((col,i)=>gradient.addColorStop(i/3,col));
  g.fillStyle=gradient;g.fillRect(0,0,w,h);
  for(let i=0;i<100;i++){
   const x=((i*.61803399)%1)*w,y=((i*.372921+i*i*.1371)%1)*h*.78;
   if(i%7===0)spark(g,x,y,k*.009,'#ffebb6');
   else{g.fillStyle='#efffff99';g.beginPath();g.arc(x,y,k*(.001+i%3*.0013),0,Math.PI*2);g.fill()}
  }
  for(let row=0;row<3;row++){
   g.fillStyle=['#377f89','#19556d','#0b3a53'][row];
   for(let i=0;i<26;i++){
    const x=i*w/25,y=h*(.74+row*.03),size=h*(.12+Math.abs(x/w-.5)*.39+.077*Math.sin(27*i+row));
    for(let j=0;j<6;j++){
     const top=y-size*(1-j*.134),r=size*(.074+j*.024);
     g.beginPath();g.moveTo(x,top);g.lineTo(x-r,top+size*.37);g.lineTo(x+r,top+size*.37);g.fill()
    }
   }
  }
  const snow=g.createLinearGradient(0,.73*h,0,h);snow.addColorStop(0,'#f1fffc');snow.addColorStop(1,'#739bb8');
  g.fillStyle=snow;g.beginPath();g.moveTo(0,h*.76);g.quadraticCurveTo(w*.52,h*.83,w,h*.72);g.lineTo(w,h);g.lineTo(0,h);g.fill()
 }
 function bounds(name,w,h){
  const item=items[name],im=images[name],k=Math.min(w,h*.89);
  const all=name==='months'&&who===-1;
  const r=im?im.naturalWidth/im.naturalHeight:all?2.5:name==='months'?(who===sketch?january.naturalWidth/january.naturalHeight:.7):1;
  const height=item.size/100*(all?Math.min(w,h*1.25)/r:k),width=r*height;
  const behindGroup=name==='fir'&&who===-1&&items.months.visible;
  const floor=(behindGroup?.78:item.floor)*h-(all?.13*k:0);
  const x=clamp(item.x*w,width/2,w-width/2),y=clamp(item.y===null?floor-height/2:item.y*h,height/2,h-height/2);
  return {x,y,width,height}
 }
 function sprite(name,capture){
  if(name==='goat'&&sheep)return sheep.render(time,capture);
  if(name==='months'&&january&&(mode==='home'||who===sketch))return january;
  const which=mode==='home'?-1:who;
  const angle=mode==='home'&&name==='months'?0:items[name]?.angle??.19;
  return images[name]||models[name]?.render(time,angle,capture,which)
 }
 function renderHero(g,name,x,y,height,flip=false,capture=false){
  const im=sprite(name,capture);
  if(!im)return;
  const width=height*(im.naturalWidth||im.width)/(im.naturalHeight||im.height);
  if(mode==='home'&&name==='goat')coverSheep={x,y,width,height};
  g.save();g.translate(x,y);if(flip)g.scale(-1,1);
  if(name==='fire'){
   const flicker=.91+.06*Math.sin(time*.013)+.03*Math.cos(time*.021);
   g.save();g.translate(0,height*.05);g.scale(1,.91);
   const r=height*.78*flicker,glow=g.createRadialGradient(0,0,0,0,0,r);
   glow.addColorStop(0,'#ffdb78d1');glow.addColorStop(.4,'#ff8e264c');glow.addColorStop(1,'#ff710000');
   g.fillStyle=glow;g.fillRect(-r,-r,2*r,2*r);g.restore()
  }
  const all=name==='months'&&(mode==='home'?!january:who===-1);
  const radius=width*(all?.206:.55);
  for(const offset of all?[-.297,.297]:[0]){
   g.save();g.translate(offset*width,height*(name==='fire'?.401:im===january?.479:.459));g.scale(1,.15);
   const shade=g.createRadialGradient(0,0,0,0,0,radius);
   shade.addColorStop(0,'#03152e9c');shade.addColorStop(1,'#02152a00');g.fillStyle=shade;
   g.fillRect(-radius,-radius,2*radius,2*radius);g.restore()
  }
  g.drawImage(im,-width/2,-height/2,width,height);
  if(name==='fire'){
   for(let i=0;i<10;i++){
    const u=(i*.618+time*(.00079+i%3*.000155))%1;
    const px=height*(.14*Math.sin(i*4.8)+.095*u*Math.sin(4*u+i*3));
    const py=height*(.088-u*(.53+.17*Math.cos(i)));
    const s=height*(.008+i%3*.003)*Math.sin(Math.PI*u);
    g.fillStyle='#ff903759';g.beginPath();g.arc(px,py,s*2,0,Math.PI*2);g.fill();
    spark(g,px,py,s,'#ffedad')
   }
  }
  g.restore()
 }
 function cover(g,w,h){
  g.drawImage(backdrop,0,0,w,h);
  if(ready&&january){
   const k=Math.min(w,h*.78),m=Math.min(w*.86,h*.548);
   renderHero(g,'fir',w*.78,h*.787-k*.32,k*.64);
   renderHero(g,'months',w*.29,h*.881-m/2,m);
   renderHero(g,'goat',w*.77,h*.91-k*.193,k*.386);
   renderHero(g,'flowers',w*.143,h*.948-k*.108,k*.216);
   renderHero(g,'fire',w*.5,h*.953-k*.186,k*.372)
  }else if(ready&&models.months){
   const k=Math.min(w,h*.89),m=Math.min(w*.39,h*.426);
   renderHero(g,'fir',w*.80,h*.79-k*.31,k*.62);
   renderHero(g,'months',w*.5,h*.824-m/2,m);
   renderHero(g,'goat',w*.149,h*.94-k*.123,k*.246,true);
   renderHero(g,'flowers',w*.855,h*.946-k*.117,k*.234);
   renderHero(g,'fire',w*.50,h*.96-k*.2,k*.4)
  }else if(ready){
   const f=Math.min(h*.528,w*.664),s=Math.min(h*.35,w*.344);
   const b=Math.min(h*.246,w*.274),a=Math.min(h*.375,w*.39);
   renderHero(g,'fir',w*.734,h*.849-f/2,f);
   renderHero(g,'goat',w*.213,h*.874-s/2,s,true);
   renderHero(g,'flowers',w*.764,h*.923-b/2,b);
   renderHero(g,'fire',w*.467,h*.953-a/2,a)
  }
  frame(g,w,h,true)
 }
 function fillPhoto(g,img,w,h,reflect){
  const iw=img.videoWidth||img.naturalWidth,ih=img.videoHeight||img.naturalHeight;
  if(!iw||!ih)throw Error('missing frame');
  const z=Math.max(w/iw,h/ih);
  g.save();if(reflect){g.translate(w,0);g.scale(-1,1)}
  g.drawImage(img,(w-iw*z)/2,(h-ih*z)/2,iw*z,ih*z);g.restore()
 }
 function paint(g,w,h,capture){
  g.clearRect(0,0,w,h);g.imageSmoothingQuality='high';
  if(mode==='home'){cover(g,w,h);return}
  if(mode!=='edit'||!ready)return;
  if(capture)fillPhoto(g,still||video,w,h,!still&&mirror);
  else if(still)g.drawImage(backdrop,0,0,w,h);
  for(const name of order){
   if(!items[name].visible)continue;
   const p=bounds(name,w,h);
   renderHero(g,name,p.x,p.y,p.height,name==='goat'&&p.x<w*.5,capture)
  }
  if(framed)frame(g,w,h,false)
 }
 function draw(){
  if(mode==='preview')return;
  const g=view.getContext('2d');paint(g,view.width,view.height,false)
 }
 function schedule(){
  cancelAnimationFrame(anim);
  const flame=models.fire&&(mode==='home'||items.fire?.visible);
  const animal=sheep&&(mode==='home'||items.goat?.visible);
  if(!ready||(!flame&&!animal)||quiet||document.hidden||mode==='preview')return;
  function tick(now){
   if(now-time>=48&&!working){time=now;draw()}
   anim=requestAnimationFrame(tick)
  }
  anim=requestAnimationFrame(tick)
 }
 function layout(){
  const w=$('space').clientWidth,h=$('space').clientHeight;
  if(!w||!h)return;
  if(mode==='home')ratio=Math.min(1.3,w/h);
  else if(mode==='edit')ratio=still?clamp(still.naturalWidth/still.naturalHeight,.5,2):w/h>1.15?4/3:3/4;
  const width=Math.min(w,h*ratio),height=width/ratio;
  Object.assign($('card').style,{width:width+'px',height:height+'px'});
  const scale=Math.min(2,window.devicePixelRatio||1,1350/Math.max(width,height));
  view.width=Math.round(width*scale);view.height=Math.round(height*scale);
  backdrop.width=view.width;backdrop.height=view.height;
  if(mode==='home')background(backdrop.getContext('2d'),view.width,view.height);
  if(mode==='edit'&&still)fillPhoto(backdrop.getContext('2d'),still,view.width,view.height,false);
  draw()
 }
 function edit(source){
  input=source;setMode('edit');$('info').textContent=normal;
  $('flip').disabled=false;
  if(!items.goat)reset();
  layout();schedule()
 }
 async function openCamera(side){
  if(!ready)return;
  stop();forget();still=null;const code=session;
  $('start').disabled=true;$('flip').disabled=true;
  $('start').querySelector('span').textContent='Подключаем камеру…';
  $('info').textContent='Подключаем камеру…';
  let timer=setTimeout(()=>{if(code===session)home('Камера не отвечает. Открой ссылку в Safari или Chrome либо выбери фото.')},22000);
  try{
   const src=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:side},width:{ideal:1920},height:{ideal:1440}}});
   if(session!==code){src.getTracks().forEach(t=>t.stop());return}
   const track=src.getVideoTracks()[0];
   stream=src;video.srcObject=stream;video.muted=true;video.hidden=false;
   await video.play();if(session!==code)return;
   facing=track.getSettings?.().facingMode||side;mirror=facing==='user';
   video.style.transform=mirror?'scaleX(-1)':'none';
   track.onended=()=>{if(session===code)home('Камера отключилась. Включи её ещё раз или выбери фото.')};
   edit('camera')
  }catch(err){
   if(session===code)home(err.name==='NotAllowedError'?'Разреши камеру в настройках сайта или выбери готовое фото.':'Открой ссылку в Safari или Chrome, освободи камеру или выбери фото.')
  }finally{clearTimeout(timer)}
 }
 async function fromFile(file){
  if(!file)return;
  stop();const code=session,url=URL.createObjectURL(file);
  try{
   const im=new Image();im.src=url;await im.decode();
   if(code===session){still=im;edit('album')}
  }catch{if(code===session)home('Не удалось открыть снимок. Попробуй другую фотографию.')}
  finally{URL.revokeObjectURL(url)}
 }
 function snap(){
  if(mode!=='edit'||working||(!still&&!stream))return;
  working=true;const code=session;
  const final=document.createElement('canvas');
  final.width=Math.round(1920*Math.min(ratio,1));final.height=Math.round(final.width/ratio);
  try{
   paint(final.getContext('2d'),final.width,final.height,true);
   final.toBlob(file=>{
    if(code!==session)return;
    if(!file){working=false;$('info').textContent='Попробуй сделать снимок ещё раз.';return}
    stop();forget();
    const name='12-mesyatsev-'+Date.now()+'.jpg';
    blobUrl=URL.createObjectURL(file);$('result').src=blobUrl;
    $('save').href=blobUrl;$('save').download=name;
    try{
     const photo=new File([file],name,{type:'image/jpeg'});
     if(navigator.share&&navigator.canShare?.({files:[photo]}))output=photo
    }catch{}
    show('send',!!output);
    $('notice').textContent='Можно удержать снимок и сохранить в Фото';
    $('again').textContent=still?'Изменить':'Ещё снимок';
    setMode('preview')
   },'image/jpeg',.94)
  }catch{working=false;$('info').textContent='Не удалось взять кадр. Попробуй ещё раз.'}
 }
 function shoot(){
  if(job||working||mode!=='edit'||(!still&&!stream))return;
  if(!timed||still){snap();return}
  let n=3;show('countdown',true);$('countdown').textContent=n;
  job=setInterval(()=>{
   if(--n){$('countdown').textContent=n;return}
   clearInterval(job);job=0;show('countdown',false);snap()
  },1000)
 }
 $('send').onclick=async()=>{
  if(!output)return;
  try{await navigator.share({files:[output]})}
  catch(err){if(err.name!=='AbortError')$('notice').textContent='Нажми «Скачать» или удерживай снимок для сохранения.'}
 };
 $('again').onclick=()=>{if(still){forget();setMode('edit');$('info').textContent=normal}else openCamera(facing)};
 $('start').onclick=()=>{reset();openCamera('user')};
 $('flip').onclick=()=>{if(!job&&!working&&stream)openCamera(facing==='user'?'environment':'user')};
 $('timer').onclick=()=>{
  if(job||working)return;
  timed=!timed;pressed('timer',timed);$('timer').querySelector('span').textContent=timed?'3 сек':'Таймер'
 };
 $('trim').onclick=()=>{framed=!framed;pressed('trim',framed);draw()};
 $('exit').onclick=()=>home();
 $('open').onclick=()=>{reset();$('album').value='';$('album').click()};
 $('album').onchange=()=>fromFile($('album').files?.[0]);
 $('shoot').onclick=$('done').onclick=shoot;
 function greet(){
  if(!quiet&&sheep){time=performance.now();sheep.greet(time);draw()}
 }
 for(const key of initialOrder)$(key).onclick=()=>{
  items[key].visible=true;select(key,key!=='months');
  if(key==='goat')greet()
 };
 $('who').onchange=e=>{
  who=Number(e.target.value);
  if(january&&!items.goat.resized&&items.goat.y===null)items.goat.size=who===-1?22:36;
  portrait.angle=.15;
  items.months=who===-1?group:who===sketch?illustration:portrait;
  items.months.visible=true;
  // Keep the tree behind the new cast and the small props in front.
  order=['fir','months',...order.filter(key=>key!=='months'&&key!=='fir')];
  select('months',false)
 };
 $('toggle').onclick=()=>{items[active].visible=!items[active].visible;select(active,false)};
 $('turn').onclick=()=>{items[active].angle+=Math.PI/6;draw()};
 $('size').oninput=e=>{items[active].size=Number(e.target.value);items[active].resized=true;draw()};
 function point(e){const b=view.getBoundingClientRect();return [(e.clientX-b.left)*view.width/b.width,(e.clientY-b.top)*view.height/b.height]}
 // A tap in a transparent corner of a sprite should reach the figure behind it.
 function targetAt(x,y){
  let fallback=null;
  for(const name of order.slice().reverse()){
   if(!items[name].visible)continue;
   const p=bounds(name,view.width,view.height);
   const u=(x-p.x)/p.width,v=(y-p.y)/p.height;
   if(Math.abs(u)>.53||Math.abs(v)>.53)continue;
   if(name==='months'&&who===-1&&Math.abs(u)<.12)continue;
   if(!fallback)fallback={name,p};
   const im=sprite(name,false);
   const sx=.5+(name==='goat'&&p.x<view.width*.5?-u:u);
   sample.clearRect(0,0,1,1);
   sample.drawImage(im,Math.floor(sx*im.width),Math.floor((v+.5)*im.height),1,1,0,0,1,1);
   if(sample.getImageData(0,0,1,1).data[3]>32)return {name,p}
  }
  return fallback
 }
 view.onpointerdown=e=>{
  if(!e.isPrimary||working)return;
  if(mode==='home'&&coverSheep){
   const [x,y]=point(e),p=coverSheep;
   if(Math.abs(x-p.x)<p.width/2&&Math.abs(y-p.y)<p.height/2)greet();
   return
  }
  if(mode!=='edit')return;
  const [x,y]=point(e),target=targetAt(x,y);
  if(!target)return;
  const {name,p}=target;
  drag={id:e.pointerId,dx:x-p.x,dy:y-p.y,startX:e.clientX,startY:e.clientY,moved:false};
  view.setPointerCapture(e.pointerId);select(name)
 };
 view.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return;
  drag.moved=true;
  const [x,y]=point(e),p=bounds(active,view.width,view.height);
  items[active].x=clamp(x-drag.dx,p.width/2,view.width-p.width/2)/view.width;
  items[active].y=clamp(y-drag.dy,p.height/2,view.height-p.height/2)/view.height;
  draw()
 };
 view.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.moved&&active==='goat')greet();
  drag=null
 };
 view.onpointercancel=()=>drag=null;
 window.addEventListener('resize',nextPaint);
 if(window.ResizeObserver)new ResizeObserver(nextPaint).observe($('space'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream)home();schedule()});
 window.addEventListener('pagehide',()=>home());
 window.addEventListener('pageshow',()=>{nextPaint();schedule()});
 layout();
 const loadModel=async name=>{
  try{models[name]=await window.WinterModels.load(name)}
  catch(err){console.warn('Model unavailable',name,err)}
 };
 async function loadSketch(){
  if(!tryJanuary)return;
  try{
   const im=new Image();im.src='january.png';await im.decode();
   january=im;
   $('who').add(new Option('Январь · эскиз',String(sketch)),1);
   $('who').options[2].textContent='Январь · 3D';
   greeting=quiet?'Сфотографируйся с Январём или сравни его с прежней фигуркой.':'Январь в новом наряде. Коснись овечки, чтобы она поздоровалась!'
  }catch(err){console.warn('January preview unavailable',err)}
 }
 // Keep the PNG available while the 3D mesh is loading or on slower connections.
 if(!quiet&&window.WinterSheep)window.WinterSheep.load().then(animal=>{
  sheep=animal;
  normal='Коснись овечки или перетащи героев';
  if(mode==='edit')$('info').textContent=normal;
  if(ready){draw();schedule()}
 }).catch(err=>console.warn('Using the still sheep',err));
 Promise.all([...Object.values(images).map(im=>im.decode()),loadModel('fire'),loadModel('flowers'),loadModel('months'),loadSketch()]).then(()=>{
  ready=true;
  show('brothers',!!models.months);
  home(models.fire&&models.flowers&&models.months?greeting:'Часть предметов не загрузилась. Обнови страницу или снимай с теми, что есть.')
 }).catch(()=>{
  $('welcome').textContent='Не удалось загрузить героев. Проверь интернет и обнови страницу.';
  $('start').disabled=false;$('start').querySelector('span').textContent='Обновить страницу';$('start').onclick=()=>location.reload()
 })
})();
