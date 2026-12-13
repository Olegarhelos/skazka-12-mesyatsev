import {tau,pos,dist,gold,mint,cream,disk,path,label,line,halo,star,sun,flower,flake,bee,flame,colors} from './art.js';
// Title, speech, short gesture prompt, extra help shown via the question button.
export const tasks=[
 ['Зимнее стекло','Я спрятал первую искру весны за морозным узором. Видишь зелёный стебелёк?','Протри пальцем середину ледяного окна.','Проведи по стеклу несколько раз из стороны в сторону. Очисти больше половины окна.'],
 ['Вьюга','Метель не пускает девочку к костру. Свернёшь ветер в клубок?','Обведи вихрь пальцем два раза.','Проводи пальцем вдоль светлого кольца. Можно отрывать палец и продолжать с любого места.'],
 ['Первая капель','Послушай, как поют мои сосульки. Сможешь ответить им в лад?','Запомни и повтори мелодию из трёх звуков.','Смотри, какие сосульки вспыхнут. Нажми на них в том же порядке. Мелодию можно повторить и без звука.'],
 ['Мохнатый гость','Первый шмель проснулся. Отнеси его к цветку, пока крылья ещё сонные.','Перетащи шмеля на белый бутон.','Возьми шмеля слева и доведи его прямо до белых лепестков справа.'],
 ['Звёздная ветка','У этого ростка листья появляются, только если соединить звёзды.','Проведи от 1 до 5 по порядку.','Коснись первой звезды у корней и веди пальцем к следующим по номерам. Можно соединять по одной.'],
 ['Солнечный зайчик','У девочки замёрзли ладони. Давай пошлём ей немного летнего тепла.','Проведи солнце сквозь оба золотых кольца.','Перетащи солнце сверху вниз через две золотые окружности. Их можно собирать в любом порядке.'],
 ['Светлячки','Ночью дорогу не разглядеть. Кто поможет осветить тропинку?','Поймай трёх летающих светлячков.','Коснись каждого подвижного золотого огонька. Удобнее подождать, пока он подлетит ближе.'],
 ['Яблочный спас','В лесу девочка проголодалась. Помоги набрать ей спелых яблок.','Двигай корзинку и поймай три яблока.','Коснись экрана под падающим яблоком или веди корзинку пальцем. Пропущенные яблоки вернутся.'],
 ['Листопад','Ветер разметал письма братьев. Собери золотые листья в одну стопку.','Смахни все три листа вправо за край круга.','Поставь палец на лист и веди его вправо к краю круга. Можно двигать их по очереди.'],
 ['Тени ветвей','Ветер повернул небо. Верни три звезды в их золотые гнёзда.','Вращай синее кольцо до совпадения звёзд.','Круговым движением поверни белые звёзды к золотым кружкам. Большая звезда должна встать наверху.'],
 ['Тонкий лёд','Ручей уже затихает. Поймай последний всплеск, пока лёд не сомкнулся.','Дважды коснись капли, когда кольца совпадут.','Дождись, когда голубая окружность станет золотой. Коснись капли. Повтори ещё раз.'],
 ['Костёр братьев','Я оставил три искры на снегу. Согрей для девочки поляну.','Подними все три искры в костёр.','Перенеси золотые искры снизу в центр поленьев, по одной. Пламя будет расти.']
];
const notes=[523.25,659.25,784],bells=[[126,226],[220,259],[314,204]];
const branch=[[216,350],[140,266],[251,228],[166,136],[272,98]],rings=[[117,201],[288,296]],leaves=[[132,148],[225,225],[147,311]],coals=[[112,326],[220,365],[328,326]];
const angle=p=>Math.atan2(p[0]-220,220-p[1]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function challenge(id,sound,tip,bloom,done){
 let won=false,n=0,time=0,rot=-1.8,grab=-1,prev=null,pt=null,box=220,cycle=0,drop=0,ice=0,progress=0;
 const picked=new Set(),pattern=[0,2,1],stone=[0,2.5,4.1];
 const hand=[ [93,175],[232,84] ],bellsOn=[-9,-9,-9];
 let playAt=0,heard=-1;
 const frost=document.createElement('canvas'),scratched=new Set();
 if(id===0){
  frost.width=frost.height=440;const g=frost.getContext('2d');
  disk(g,220,220,169,'#acdbf2ec');g.globalAlpha=.78;
  for(let i=0;i<48;i++)flake(g,...pos(i*2.4,Math.sqrt(i/48)*145),11+((i*37)%20),i,'#edfaff');
  g.globalCompositeOperation='destination-out';g.globalAlpha=1;g.lineCap='round'
 }
 const unit=i=>{picked.add(i);n++;bloom(...pt);sound([440+95*n]);if(n===3)win()};
 function win(){
  if(won)return;won=true;progress=1;grab=-1;done()
 }
 function replay(){if(won)return;n=0;heard=-1;playAt=time;tip('Смотри, в каком порядке загораются сосульки.')}
 function hit(i){bellsOn[i]=time;sound([notes[i]])}
 const flies=i=>pos(i*tau/3+time*.00057,106+28*Math.sin(time*.002+i),220,219);
 const apple=()=>[ [167,320,117,253,148][cycle%5],94+drop*262];
 const wave=()=>88+55*Math.cos(time*.00275);
 const near=p=>Math.abs(wave()-88)<21&&dist(p,[220,220])<133;
 function input(p,what){
  if(won)return;
  if(what==='up'){prev=null;pt=null;grab=-1;return}
  const down=what==='down';
  if(down)prev=null;
  pt=p;
  if(id===0){
   const ctx=frost.getContext('2d');
   // Count samples traversed by the actual brush, even on slow devices.
   const count=prev?Math.max(1,Math.ceil(dist(prev,p)/11)):1;
   for(let j=1;j<=count;j++){
    const x=prev?prev[0]+(p[0]-prev[0])*j/count:p[0],y=prev?prev[1]+(p[1]-prev[1])*j/count:p[1];
    disk(ctx,x,y,39,'black');
    for(let i=0;i<21;i++)for(let k=0;k<21;k++){
     const cell=[70+i*15,70+k*15];
     if(dist(cell,[220,220])<150&&dist(cell,[x,y])<39)scratched.add(i*21+k)
    }
   }
   n=scratched.size;if(n>=162)win();else if(n>ice+37){sound([501+ice]);ice=n}
  }
  if((id===1||id===9)&&prev&&dist(p,[220,220])>39&&dist(prev,[220,220])>39){
   const turn=diff(angle(p),angle(prev));
   if(Math.abs(turn)<1.5){
    if(id===1){
     n+=Math.abs(turn);rot+=turn;
     if(n>ice+Math.PI){sound([400+n*28]);ice=n}
     if(n>=tau*1.85)win()
    }else{
     rot=diff(rot+turn,0);
     if(Math.abs(rot)<.2||Math.abs(rot)<1&&Math.abs(rot-turn)<1&&(rot-turn)*rot<0){rot=0;win()}
    }
   }
  }
  if(id===2&&down&&time-playAt>1910){
   const i=bells.findIndex(([x,y])=>Math.abs(x-p[0])<46&&p[1]>91&&p[1]<y+63);
   if(i>=0){
    hit(i);
    if(pattern[n]===i){n++;if(n===3)win()}
    else{n=0;tip('Чуть иначе. Посмотри ещё раз.');playAt=time+450;heard=-1}
   }
  }
  if(id===3||id===5||id===8||id===11){
   const items=id===8?leaves:id===11?coals:[hand[id===3?0:1]];
   if(down)grab=items.findIndex((a,i)=>!picked.has(i)&&dist(a,p)<57);
   if(grab>=0){
    const bounded=p.map(x=>clamp(x,51,389));
    if(id===3){hand[0]=bounded;if(dist(p,[313,211])<55)win()}
    if(id===5){hand[1]=bounded;rings.forEach((a,i)=>{if(!picked.has(i)&&dist(p,a)<46){
     picked.add(i);n++;sound([587+n*140]);bloom(...a);if(n===2)win()
    }})}
    if(id===8&&p[0]>354||id===11&&dist(p,[220,202])<85){unit(grab);grab=-1}
   }
  }
  if(id===4&&dist(p,branch[n])<41){n++;bloom(...p);sound([405+104*n]);if(n===5)win()}
  if(id===6){for(let i=0;i<3;i++)if(!picked.has(i)&&dist(p,flies(i))<47)unit(i)}
  if(id===7)box=clamp(p[0],65,375);
  if(id===10&&down){
   if(near(p)&&time-ice>360){ice=time;n++;bloom(220,220);sound([559+90*n]);if(n===2)win()}
   else tip('Поймай миг, когда круг станет золотым.')
  }
  prev=p
 }
 function draw(c,t,dt){
  if(!won)time+=dt;
  c.save();c.lineCap='round';c.lineJoin='round';
  disk(c,220,220,197,'#051c36ec','#d1ae69',1.6);
  disk(c,220,220,190,null,'#9cdccc70');
  for(let i=0;i<12;i++)star(c,...pos(i*tau/12,184),i%3?3:6,colors[id]);
  halo(c,220,220,198,colors[id],.2);
  if(id===0){
   flower(c,217,218,1.95,t,colors[id]);c.drawImage(frost,0,0);progress=n/162
  }else if(id===1){
   progress=n/(tau*1.85);
   for(let i=0;i<83;i++){
    let a=i*2.4+rot+time*.0005,r=(i*31%135+18)*(1-progress*.75);
    flake(c,...pos(a,r),i%6?4:13,a)
   }
   disk(c,220,220,135,null,'#cfefff9e',3);star(c,...pos(time*.002,135),15,gold);
   label(c,Math.min(2,Math.floor(progress*2))+' / 2',220,220,29);
  }else if(id===2){
   const step=Math.floor((time-playAt)/650);
   if(!won&&step>=0&&step<3&&step>heard){heard=step;hit(pattern[step])}
   if(!won&&step>=3&&heard===2){heard=3;tip('Твой черёд. Повтори три звука.')}
   bells.forEach(([x,y],i)=>{
    const on=time-bellsOn[i]<468&&bellsOn[i]>0;
    if(on)halo(c,x,y-32,99,'#ffd051',.84);
    const top=106-Math.sin(i*tau/4)*24;
    c.save();c.translate(x,top);c.rotate(on?.05*Math.sin(time*.019):0);
    path(c,'M-31 0Q-9 -12 31 0L0 '+(y-top)+'Z',on?gold:['#83d2ef','#80d5c6','#a7a9ef'][i],cream,2);
    path(c,'M-28 1L-3 1L0 '+(y-top-18)+'Z','#ffffff64');c.restore();
    if(on)star(c,x,y+20,16);label(c,i+1,x,314,21,on?gold:cream)
   });progress=n/3
  }else if(id===3){
   flower(c,280,245,1.28,t,colors[id]);halo(c,308,215,64,'#ffef99');
   bee(c,...hand[0],t,1.7);progress=1-dist(hand[0],[313,211])/235
  }else if(id===4){
   for(let i=0;i<branch.length;i++){
    const p=branch[i],ok=i<n;
    if(i)line(c,branch[i-1],p,ok?mint:'#a9e5da55',ok?6:2);
    if(i===n)halo(c,...p,47,'#ffd05b',.79);
    star(c,...p,28,ok?mint:i===n?gold:'#9dbbd7');
    disk(c,...p,15,'#142e43',ok?mint:gold);label(c,i+1,...p,16)
   }progress=n/5
  }else if(id===5){
   rings.forEach((p,i)=>{disk(c,...p,42,null,picked.has(i)?mint:gold,4);if(picked.has(i))star(c,...p,24,mint)});
   sun(c,...hand[1],38,t);progress=n/2
  }else if(id===6){
   for(let i=0;i<3;i++)if(!picked.has(i)){
    const [x,y]=flies(i);halo(c,x,y,48,'#ffbb23',.81);disk(c,x,y,10,gold,'white',2);
    for(let d of [-1,1])disk(c,x+10*d,y-10-Math.sin(t*.035)*4,7,'#fffcccab')
   }
   label(c,n+' / 3',220,220,24);progress=n/3
  }else if(id===7){
   if(!won){
    drop+=dt/2470;
    if(drop>.75&&drop<.97&&Math.abs(box-apple()[0])<68){
     bloom(...apple());n++;sound([392+110*n]);cycle++;drop=0;if(n===3)win()
    }else if(drop>=1){cycle++;drop=0}
   }
   let [x,y]=apple();
   if(!won){
    disk(c,x,y,22,'#ee4c32','#ffcf90',2);disk(c,x-7,y-8,5,'#ffc280');
    line(c,[x,y-17],[x+6,y-31],gold,3);disk(c,x+12,y-29,6,mint)
   }
   c.save();c.translate(box,316);
   path(c,'M-53 0Q0 -78 53 0M-57 0H57L44 41H-44Z','#99532d','#ffcb71',5);
   for(let i=0;i<3;i++)disk(c,-26+26*i,18,9,i<n?'#fa532f':'#562c2e',gold);c.restore();progress=n/3
  }else if(id===8){
   leaves.forEach((p,i)=>{
    if(picked.has(i))return;c.save();c.translate(...(i===grab&&pt?pt:p));c.rotate(.8+.13*Math.sin(t*.002+i));
    path(c,'M0 33Q-47 21 0 -44Q43 12 0 33',['#fa9432','#ffc457','#d05b2f'][i],gold,2);path(c,'M0 43V-25M-12 -6L0 2L10 -7M-13 8L0 16L13 8',null,'#a8462a',2);c.restore()
   });label(c,'→',342,224,39);progress=n/3
  }else if(id===9){
   disk(c,220,220,112,null,'#6faccb',12);
   stone.forEach((a,i)=>{
    disk(c,...pos(a,112),i?21:29,'#76541e',gold,3);
    star(c,...pos(a+rot,112),i?20:27,'#ddfcff')
   });progress=1-Math.min(1,Math.abs(rot)/Math.PI)
  }else if(id===10){
   const yes=near([220,220]);disk(c,220,220,88,null,gold,4);
   disk(c,220,220,wave(),null,yes?gold:'#80cfef',7);
   if(yes)halo(c,220,220,88,'#ffd571');
   path(c,'M220 182C195 214 183 243 220 248C256 243 246 214 220 182','#83dafa',cream,2);
   label(c,n+' / 2',220,226,17);progress=n/2
  }else{
   flame(c,220,246,.7+n*.28,t);
   coals.forEach((p,i)=>{
    if(picked.has(i))return;
    const v=i===grab&&pt?pt:p;halo(c,...v,43,'#ff7433',.8);star(c,...v,21,gold,t*.002)
   });progress=n/3
  }
  c.beginPath();c.arc(220,220,199,-tau/4,tau*(clamp(progress,0,1)-.25));c.lineWidth=6;c.strokeStyle=mint;c.stroke();c.restore()
 }
 return {input,draw,replay}
}
