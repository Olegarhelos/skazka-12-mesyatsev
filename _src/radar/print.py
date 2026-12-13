"""One A4 entry sign for the free hunt. Run from _src/radar."""
from pathlib import Path
import math, subprocess, json
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor as color
from reportlab.lib.units import mm
from pypdf import PdfReader
root=Path(__file__).resolve().parents[2]
dest=root/'radar'
dest.mkdir(exist_ok=True)
target='https://olegarhelos.github.io/skazka-12-mesyatsev/radar/'
matrix=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./_src/qr.js').buildQrMatrix('"+target+"').map(r=>Array.from(r))))"],cwd=root))
for family,file in [('title','georgiab.ttf'),('text','segoeui.ttf'),('head','segoeuib.ttf')]:
    fm.registerFont(TTFont(family,'C:/Windows/Fonts/'+file))
pdf=dest/'start.pdf'
doc=canvas.Canvas(str(pdf),pagesize=A4,pageCompression=1,invariant=1)
w,h=A4
doc.setTitle('Двенадцать месяцев • Вход в охоту за подснежниками')
doc.setAuthor('Живая сказка')
ink='#09283a';teal='#106557';gold='#c08a33';pale='#eaf5f0';blue='#66adbb'
def fill(q):doc.setFillColor(color(q))
def stroke(q,lw=1):doc.setStrokeColor(color(q));doc.setLineWidth(lw)
def title(text,y,face,size,tint):
    fill(tint);doc.setFont(face,size)
    assert fm.stringWidth(text,face,size)<w-72,text
    doc.drawCentredString(w/2,y,text)
def sparkle(x,y,r,tint):
    fill(tint);p=doc.beginPath()
    for j in range(8):
        a=j*math.pi/4;d=r if j%2==0 else r*.25
        (p.moveTo if j==0 else p.lineTo)(x+math.sin(a)*d,y+math.cos(a)*d)
    p.close();doc.drawPath(p,fill=1,stroke=0)
for margin,width,col in [(27,1.5,ink),(32,.55,gold)]:
    stroke(col,width);doc.roundRect(margin,margin,w-2*margin,h-2*margin,17,fill=0)
for s in [-1,1]:
    for x,y,r in [(78,781,10),(104,768,5),(96,794,3),(63,756,4),(101,49,5),(71,64,6)]:
        sparkle(w/2+s*(w/2-x),y,r,teal if r<6 else gold)
title('Ж И В А Я   С К А З К А',778,'head',13,teal)
title('Двенадцать месяцев',721,'title',37,ink)
title('Найди 12 подснежников в классе',686,'head',21,teal)
title('Сканируй код камерой телефона',645,'text',17,ink)
side=109*mm;x=(w-side)/2;y=318
stroke(teal,1.6);doc.roundRect(x-3,y-3,side+6,side+6,9,fill=0)
for s in [-1,1]:
    for j in range(6):
        a=math.pi/2*(j/5-.5)
        dx=193+23*math.cos(2*a)
        loc=w/2+s*dx;yy=y+side/2+194*math.sin(a)
        sparkle(loc,yy,12 if j%2 else 9,[blue,gold,teal][j%3])
cell=side/(len(matrix)+8)
fill(ink)
for r,row in enumerate(matrix):
    for col,on in enumerate(row):
        if on:doc.rect(x+(col+4)*cell,y+side-(r+5)*cell,cell+.06,cell+.06,stroke=0,fill=1)
doc.linkURL(target,(x,y,x+side,y+side),relative=0,thickness=0)
items=[('Выбери «Искать в классе»','Разреши камеру и доступ к движению телефона.'),
       ('Встань в центре класса','Наведи звезду на доску и нажми «Здесь доска».'),
       ('Поворачивайся на месте','Следи за радаром. Коснись цветка и помоги месяцу.')]
for i,(a,b) in enumerate(items):
    yy=271-i*66
    fill(pale);doc.circle(83,yy-4,18,stroke=0,fill=1)
    fill(teal);doc.setFont('title',17);doc.drawCentredString(83,yy-10,str(i+1))
    fill(ink);doc.setFont('head',17);doc.drawString(117,yy,a)
    fill(ink);doc.setFont('text',14.5);doc.drawString(117,yy-21,b)
title('Обзор можно двигать пальцем.',63,'head',14,teal)
doc.showPage();doc.save()
check=PdfReader(pdf)
assert len(check.pages)==1 and 'Двенадцать месяцев' in check.pages[0].extract_text()
print(pdf)
