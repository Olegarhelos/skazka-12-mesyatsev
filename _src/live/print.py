"""One landscape A4 poster. Keep the QR code outside the tracked rectangle."""
from pathlib import Path
import json, math, struct, subprocess, zlib
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.colors import HexColor
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader
root=Path(__file__).resolve().parents[2]
out=root/'live'
url='https://olegarhelos.github.io/skazka-12-mesyatsev/live/'
qr=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./_src/qr.js').buildQrMatrix('"+url+"').map(r=>Array.from(r))))"],cwd=root))
def block(name,data):
    return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
size=len(qr)+8
matrix=[[0]*size]*4+[[0]*4+row+[0]*4 for row in qr]+[[0]*size]*4
raw=b''.join((b'\0'+b''.join((b'\x08\x25\x3c' if v else b'\xff\xff\xff')*12 for v in row))*12 for row in matrix)
(out/'qr.png').write_bytes(b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>IIBBBBB',size*12,size*12,8,2,0,0,0))+block(b'IDAT',zlib.compress(raw,9))+block(b'IEND',b''))
for name,font in [('title','georgiab.ttf'),('bold','segoeuib.ttf'),('text','segoeui.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+font))
paper=out/'poster.pdf'
w,h=landscape(A4)
c=Canvas(str(paper),pagesize=(w,h),invariant=1,pageCompression=1)
c.setTitle('Живая картина · Двенадцать месяцев')
c.setAuthor('Двенадцать месяцев')
ink='#08253c';blue='#164b64';gold='#af7a29'
def star(x,y,r):
    p=c.beginPath()
    for i in range(8):
        a=i*math.pi/4;s=r if i%2==0 else r*.24
        (p.lineTo if i else p.moveTo)(x+s*math.cos(a),y+s*math.sin(a)*1.15)
    p.close();c.setFillColor(HexColor(gold));c.drawPath(p,fill=1,stroke=0)
def label(x,y,text,font,pt,color):
    assert pdfmetrics.stringWidth(text,font,pt)+x<w-23
    c.setFont(font,pt);c.setFillColor(HexColor(color));c.drawString(x,y,text)
m=27;pw=w-2*m;ph=pw*9/16;bottom=h-m-ph
c.drawImage(str(out/'picture.jpg'),m,bottom,pw,ph)
c.setLineWidth(1);c.setStrokeColor(HexColor(gold));c.rect(m-4,bottom-4,pw+8,ph+8)
for x in [m-4,w-m+4]:
    for y in [bottom-4,h-m+4]:star(x,y,5.8)
side=94;x=m-1;y=15;step=side/size
c.setFillColor(HexColor(ink))
for i,row in enumerate(matrix):
    for j,dark in enumerate(row):
        if dark:c.rect(x+j*step,y+side-(1+i)*step,step+.05,step+.05,fill=1,stroke=0)
c.linkURL(url,(x,y,x+side,y+side),relative=0,thickness=0)
label(139,81,'Оживи картину','title',25,ink)
label(140,55,'1. Сканируй QR-код и нажми «Включить камеру».','bold',14,blue)
label(140,32,'2. Разреши доступ и наведи телефон на весь рисунок с костром.','text',14,ink)
for x,y,r in [(728,82,5),(773,64,15),(735,36,9),(805,32,4),(801,94,5)]:star(x,y,r)
c.showPage();c.save()
reader=PdfReader(paper)
assert len(reader.pages)==1 and 'Оживи картину' in reader.pages[0].extract_text()
assert reader.pages[0]['/Annots'][0].get_object()['/A']['/URI']==url
print(url, paper.stat().st_size)
