"""Render the four A4 pages and the matching reference images."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
import math, os, subprocess, json, tempfile, base64
root=Path(__file__).resolve().parents[1]
os.chdir(root)
target='https://olegarhelos.github.io/skazka-12-mesyatsev/'
qr=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./_src/qr.js').buildQrMatrix('"+target+"').map(r=>Array.from(r))))"]))
for name,font in [('title','georgiab.ttf'),('reg','segoeui.ttf'),('bold','segoeuib.ttf')]:
 pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+font))
c=canvas.Canvas('sheep.pdf',pagesize=A4,invariant=1,pageCompression=1)
c.setTitle('По следам Овечки • Старт и три рисунка для поиска')
c.setAuthor('Сказка «12 месяцев»')
ink='#09283a'; dark='#06202e';cream='#fff9e9';mint='#a8e3cf';pine='#11746a';ice='#bfdfdf';gold='#ffbd42';red='#c84131';amber='#e7772d'
def fill(col):c.setFillColor(HexColor(col))
def rect(x,y,w,h,col,r=0):
 fill(col);c.roundRect(x,y,w,h,r,fill=1,stroke=0)
def circ(x,y,r,col):
 fill(col);c.circle(x,y,r,fill=1,stroke=0)
def line(x,y,u,v,width,col):
 c.setStrokeColor(HexColor(col));c.setLineWidth(width);c.setLineCap(1);c.line(x,y,u,v)
def shape(points,col):
 fill(col);p=c.beginPath();p.moveTo(*points[0])
 for v in points[1:]:
  if len(v)==2:p.lineTo(*v)
  else:p.curveTo(*v)
 p.close();c.drawPath(p,stroke=0,fill=1)
def star(x,y,r,col,n=4):
 shape([(x+math.sin(i*math.pi/n)*r*(.35 if i%2 else 1),y+math.cos(i*math.pi/n)*r*(.35 if i%2 else 1)) for i in range(n*2)],col)
def flake(x,y,r,col):
 for j in range(6):
  a=j*math.pi/3
  for p in (1,-1):
   u,v=math.cos(a),math.sin(a)
   line(x,y,x+u*r,y+v*r,r*.095,col)
   line(x+u*r*.55,y+v*r*.55,x+u*r*.78-p*v*r*.26,y+v*r*.78+p*u*r*.26,r*.09,col)
def words(text,x,y,size,font='bold',col=ink):
 fill(col);c.setFont(font,size);c.drawCentredString(x*mm,y*mm,text)
def fir(x,y,s,color):
 c.saveState();c.translate(x,y);c.scale(s,s)
 rect(-10,0,20,42,color,3)
 for j in range(3):
  b=24+j*39;h=87-j*9;w=74-j*13
  shape([(-w,b),(-w*.35,b+h*.49),(0,b+h),(w*.4,b+h*.46),(w,b),(w*.18,b+6)],color)
 c.restoreState()
def hoof(x,y,s,angle):
 c.saveState();c.translate(x,y);c.rotate(angle);c.scale(s,s)
 for d in (1,-1):
  c.saveState();c.scale(d,1)
  shape([(7,-39),(2,-10,6,23,22,53),(29,68,40,57,50,30),(67,-13,62,-51,32,-55),(20,-57,10,-51,7,-39)],ink)
  shape([(40,32),(56,11,55,-26,44,-32),(46,-10,47,10,40,32)],pine)
  c.restoreState()
 c.restoreState()
def badge(i):
 rect(0,0,400,400,dark);rect(22,22,356,356,cream)
 for x,y,d in [(45,45,1),(45,355,1),(355,355,-1),(355,45,-1)]:
  star(x,y,13,amber); circ(x+22*d,y,3,pine)
 if i==1:
  flake(80,259,28,ice);flake(331,124,22,ice);flake(193,315,12,pine)
  hoof(117,110,1.02,23);hoof(272,188,.96,-18);hoof(125,295,.8,15)
  star(212,67,18,gold);star(303,315,36,amber);star(253,290,12,pine)
  for x,y in [(80,202),(185,203),(209,135),(306,75),(194,262),(327,248),(261,348),(47,135)]:circ(x,y,5,pine)
 elif i==2:
  flake(68,193,22,ice);flake(323,282,23,mint)
  for x,y,r in [(62,285,22),(319,83,14),(337,221,13),(89,84,11)]:star(x,y,r,amber)
  c.saveState();c.translate(200,199);c.rotate(-14)
  circ(0,74,46,ink);circ(0,74,30,gold);circ(0,74,17,cream)
  circ(0,-92,40,ink);circ(0,-91,26,amber)
  shape([(-122,-76),(-80,-37,-94,53,-41,69),(41,69),(94,53,80,-37,122,-76)],ink)
  shape([(-85,-60),(-57,-15,-77,34,-30,54),(30,54),(77,34,57,-15,85,-60)],gold)
  shape([(16,48),(68,28,49,-13,80,-60),(37,-60),(56,-24,44,21,16,48)],amber)
  rect(-130,-97,260,52,ink,24);rect(-116,-82,232,23,gold,11)
  for d in [-1,1]:
   c.saveState();c.scale(d,1)
   shape([(0,76),(57,154,108,147,105,85),(107,40,52,55,0,76)],red)
   shape([(12,75),(44,66),(86,12),(54,23),(43,0)],red)
   c.restoreState()
  circ(0,81,23,ink);circ(0,81,14,red)
  star(-29,0,26,cream);c.restoreState()
  line(55,126,72,144,8,pine);line(63,111,83,122,8,pine)
 else:
  circ(270,257,72,gold);circ(290,275,58,cream)
  flake(90,310,21,mint);star(297,310,19,amber);star(67,206,15,gold)
  rect(183,59,34,70,ink)
  for b,w,h in [(81,142,130),(149,114,120),(216,84,106)]:
   shape([(200-w,b),(200-w*.55,b+h*.52),(200,b+h),(200+w*.50,b+h*.54),(200+w,b),(232,b+6),(211,b-7),(172,b+6),(151,b-3)],ink)
   shape([(200-w*.74,b+15),(200,b+h-15),(200+w*.71,b+20),(219,b+33),(192,b+11),(166,b+32)],pine)
   shape([(200-w*.95,b+2),(200-w*.53,b+h*.52),(200-w*.57,b+24),(200-w*.2,b+34),(200-w*.42,b+14)],ice)
  for x,y,r in [(130,126,12),(217,244,11),(240,170,12),(175,186,11),(240,120,10),(199,102,9)]:
   circ(x,y,r+3,cream);circ(x,y,r,red)
  star(200,328,35,amber,5);star(200,328,19,gold,5)
  for x,y in [(98,230),(60,126),(336,159),(302,202),(274,340),(134,343)]:circ(x,y,5,pine)
  shape([(76,55),(151,81,239,43,331,66),(280,39,131,38,76,55)],ice)
details=[
 ('По следам Овечки','Откройте камеру телефона и наведите её на QR-код.','Перейдите по ссылке и нажмите «Начать поиск».','Разрешите камеру и ищите рисунки в классе.'),
 ('Следы на снегу','Кто оставил на снегу маленькие следы?','Наведите камеру игры на весь квадрат.','Задержите телефон, пока следы не засветятся.'),
 ('Колокольчик','Слышите звон? Овечка где-то рядом.','Наведите камеру игры на весь квадрат.','Подождите, пока зазвенит колокольчик.'),
 ('Лесная ёлка','Кто прячется в ветвях?','Наведите камеру игры на весь квадрат.','Подойдите ближе и погладьте Овечку на экране.')]
for i,(name,subtitle,a,b) in enumerate(details):
 c.bookmarkPage('sheet'+str(i));c.addOutlineEntry(name,'sheet'+str(i))
 c.saveState();c.scale(mm,mm)
 rect(10,247,190,40,ink,5)
 for d in (0,1):
  for x,y,s in [(16,248,.061),(24,248,.122),(32,248,.078),(39,248,.04)]:fir(210-x if d else x,y,s,'#387780')
  for x,y,s in [(17,247,.042),(28,247,.068),(35,247,.028)]:fir(210-x if d else x,y,s,mint)
  for x,y,s in [(15,276,1.2),(26,279,2.2),(35,274,1.4),(39,269,.7)]:star(210-x if d else x,y,s,gold)
 for x in (15,195):star(x,30,2,amber)
 rect(25,37,160,1,ice)
 c.restoreState()
 words('12 МЕСЯЦЕВ     /     '+('СТАРТ' if i==0 else 'ПО СЛЕДАМ ОВЕЧКИ'),105,276,12,'bold',gold)
 words(name,105,258.5,29,'title',cream);words(subtitle,105,239,14,'reg')
 if i:
  c.saveState();c.translate(25*mm,74*mm);c.scale(.4*mm,.4*mm);badge(i);c.restoreState()
 else:
  fill(dark);s=139*mm/len(qr)
  for y,row in enumerate(qr):
   for x,v in enumerate(row):
    if v:c.rect(35.5*mm+x*s,223.5*mm-(y+1)*s,s+.04,s+.04,stroke=0,fill=1)
 words(a,105,60,16);words(b,105,50,14,'reg')
 words('КАМЕРА   •   ПОИСК   •   НАГРАДА' if not i else 'СКАЗКА «12 МЕСЯЦЕВ»     /     ЗИМНИЙ КВЕСТ',105,28,11,'bold',pine)
 words('Один QR-код на всю игру' if not i else 'Этот рисунок оживает в игре «По следам Овечки»',105,17,11,'reg')
 c.showPage()
c.save()
pop=os.environ.get('PDFTOPPM','pdftoppm')
with tempfile.TemporaryDirectory() as temp:
 templates=[]
 for i in range(1,4):
  def render(dpi,fmt,path):
   x=round(25*dpi/25.4);y=round(63*dpi/25.4);w=round(160*dpi/25.4)
   subprocess.run([pop,'-singlefile','-f',str(i+1),'-l',str(i+1),'-r',str(dpi),'-x',str(x),'-y',str(y),'-W',str(w),'-H',str(w),fmt,'sheep.pdf',str(path)],check=True)
  render(127,'-png',root/'winter/art'/str(i))
  name=Path(temp)/'key'
  render(127,'-gray',name)
  frame=(name.with_suffix('.pgm')).read_bytes()[-800*800:]
  small=[round(sum(sum(frame[row*800+x:row*800+x+20]) for row in range(y,y+20))/400) for y in range(0,800,20) for x in range(0,800,20)]
  templates.append(base64.b64encode(bytes(small)).decode())
 (root/'_src/templates.json').write_text(json.dumps(templates)+'\n')
subprocess.run([pop,'-singlefile','-f','1','-l','1','-r','127','-x','110','-y','355','-W','830','-H','830','-png','sheep.pdf','winter/art/start'],check=True)
