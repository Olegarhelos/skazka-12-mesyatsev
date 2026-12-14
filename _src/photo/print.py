"""Make an A4 camera sign and a separate, pixel-aligned copy of its QR code."""
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from pypdf import PdfReader
import json, math, subprocess, zlib, struct
root=Path(__file__).resolve().parents[2]
out=root/'photo'
url='https://olegarhelos.github.io/skazka-12-mesyatsev/photo/'
qr=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./_src/qr.js').buildQrMatrix('"+url+"').map(r=>Array.from(r))))"],cwd=root))
def chunk(name,data):
    return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
def png(filename,scale):
    edge=4;size=len(qr)+2*edge
    matrix=[[0]*size]*edge+[[0]*edge+r+[0]*edge for r in qr]+[[0]*size]*edge
    data=b''.join((b'\0'+b''.join((b'\x08\x27\x37' if v else b'\xff\xff\xff')*scale for v in row))*scale for row in matrix)
    filename.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size*scale,size*scale,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b''))
png(out/'qr.png',8)
for name,font in [('serif','georgiab.ttf'),('head','segoeuib.ttf'),('text','segoeui.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+font))
file=out/'start.pdf'
c=Canvas(str(file),pagesize=A4,invariant=1,pageCompression=1)
c.setTitle('Фотозона с Овечкой и ёлкой')
c.setAuthor('Двенадцать месяцев')
w,h=A4
ink='#082737';pine='#0b6356';gold='#bc8c36';teal='#77b9bc'
def fill(col):c.setFillColor(HexColor(col))
def stroke(col,thickness=1):c.setStrokeColor(HexColor(col));c.setLineWidth(thickness)
def title(y,t,f,sz,col):
    assert pdfmetrics.stringWidth(t,f,sz)<w-77
    c.setFont(f,sz);fill(col);c.drawCentredString(w/2,y,t)
def star(x,y,r,col=gold):
    p=c.beginPath()
    for i in range(8):
        a=math.pi*i/4;s=r if i%2==0 else .22*r
        (p.moveTo if not i else p.lineTo)(x+math.cos(a)*s,y+math.sin(a)*s*1.2)
    p.close();fill(col);c.drawPath(p,stroke=0,fill=1)
for m,col,sz in [(25,ink,1.6),(30,gold,.6)]:
    stroke(col,sz);c.roundRect(m,m,w-2*m,h-2*m,17,stroke=1,fill=0)
for d in [-1,1]:
    for x,y,l in [(212,764,12),(179,789,5),(231,735,5),(187,691,7),(221,568,7),(197,509,4),(229,460,9),(187,418,5),(235,358,4)]:
        star(w/2+d*x,y,l,gold if l>6 else teal)
title(778,'Д В Е Н А Д Ц А Т Ь    М Е С Я Ц Е В','head',13,pine)
title(708,'Фотозона','serif',51,ink)
title(667,'С Овечкой и ёлкой','head',24,pine)
title(621,'Сканируй QR-код камерой телефона','text',18,ink)
side=297;x=(w-side)/2;y=298;cell=side/(len(qr)+8)
stroke(pine,1.6);c.roundRect(x-4,y-4,side+8,side+8,12,fill=0)
fill(ink)
for i,row in enumerate(qr):
    for j,bit in enumerate(row):
        if bit:c.rect(x+(j+4)*cell,y+side-(5+i)*cell,cell+.07,cell+.07,stroke=0,fill=1)
c.linkURL(url,(x,y,x+side,y+side),relative=0,thickness=0)
c.drawImage(str(out/'fir.png'),44,62,width=127,height=205,mask='auto',preserveAspectRatio=True)
c.drawImage(str(out/'goat.png'),408,68,width=142,height=160,mask='auto',preserveAspectRatio=True)
title(246,'Включи камеру','head',19,ink)
title(217,'или выбери готовое фото','text',15,pine)
star(w/2,188,7)
title(151,'Передвинь героев','head',18,ink)
title(126,'пальцем и сохрани','text',16,ink)
title(103,'снимок на память','text',16,ink)
c.showPage();c.save()
reader=PdfReader(file)
assert len(reader.pages)==1 and 'Фотозона' in reader.pages[0].extract_text()
assert reader.pages[0]['/Annots'][0].get_object()['/A']['/URI']==url
print('A4 and QR ready',url)
