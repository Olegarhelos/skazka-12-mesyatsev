"""Build the four vector A4 signs from the game route. Requires ReportLab and Segoe UI/Georgia on Windows."""
import json, math
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
src=Path(__file__).resolve().parent
route=json.loads((src/'route.json').read_text('utf8'))
codes=json.loads((src.parent/'test/matrices.json').read_text('utf8'))
for name,font in [('Georgia','georgiab.ttf'),('Sans','segoeui.ttf'),('Bold','segoeuib.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+font))
out=src.parents[1]/'trail'/'guest-QR.pdf'
c=canvas.Canvas(str(out),pagesize=A4,pageCompression=1,invariant=1)
c.setTitle('12 месяцев • Тропа чудес • Четыре QR-кода для гостей')
c.setAuthor('Тропа чудес')
W,H=A4
navy='#0b263c'
gold='#ffda86'
snow='#e3f5f5'
def fill(col): c.setFillColor(HexColor(col))
def at(y):return H-y*mm
def text(s,x,y,size,font='Bold',colour=navy,align='center',maxmm=180):
    fill(colour)
    while pdfmetrics.stringWidth(s,font,size)>maxmm*mm:size-=.1
    c.setFont(font,size)
    {'center':c.drawCentredString,'left':c.drawString,'right':c.drawRightString}[align](x*mm,at(y),s)
def box(x,y,w,h,r,col):
    fill(col);c.roundRect(x*mm,at(y+h),w*mm,h*mm,r*mm,stroke=0,fill=1)
def poly(points,col):
    fill(col);p=c.beginPath()
    for j,(x,y) in enumerate(points):(p.moveTo if not j else p.lineTo)(x*mm,at(y))
    p.close();c.drawPath(p,stroke=0,fill=1)
def spark(x,y,r,col):
    poly([(x+math.sin(i*math.pi/4)*r*(.24 if i%2 else .78),y+math.cos(i*math.pi/4)*r*(.24 if i%2 else 1)) for i in range(8)],col)
def tree(x,y,s,col):
    for j in range(3):
        width=s*(.19+j*.052);tip=y-s*(1-j*.213)
        poly([(x,tip),(x+width,tip+s*.55),(x,tip+s*.475),(x-width,tip+s*.55)],col)
for i,(z,m) in enumerate(zip(route,codes)):
    colour=['#135561','#245273','#683348','#165C54'][i]
    c.bookmarkPage('p'+str(i));c.addOutlineEntry(z['place'],'p'+str(i))
    box(12,12,186,50,5,navy)
    for side in (1,-1):
        x0=15 if side==1 else 195
        for k,height in enumerate([12,19,27,16,11,7]):
            tree(x0+side*(2+k*6),60,height,colour if k%2==0 else '#336980')
        for k,height in enumerate([9,15,21,14,8]):
            tree(x0+side*(5+k*6),61.5,height,'#bce0e4' if k%2 else '#78acb7')
    for x,y,r in [(22,21,2),(36,26,1),(49,21,1.65),(45,39,1),(171,24,2),(161,19,1),(188,28,1.2),(167,38,.85),(31,18,.8),(181,18,.7)]:
        spark(x,y,r,gold)
    text('12 МЕСЯЦЕВ     /     ТРОПА ЧУДЕС',105,23,12,'Bold',gold)
    text(z['place'],105,39,30,'Georgia','#ffffff',maxmm=111)
    text('ТОЧКА  0'+str(i+1)+'   ИЗ   04',105,52,14,'Bold',snow)
    text(('Начните здесь','Вторая звезда','Третья звезда','Последняя звезда')[i],105,77,22,'Georgia',colour)
    text('Наведите камеру телефона на QR-код и откройте ссылку.' if i==0 else 'Отсканируйте код камерой телефона или прямо в игре.',105,87,14,'Sans')
    span=139;u=span/(len(m)+10);margin=(210-span)/2;top=91
    c.setStrokeColor(HexColor('#b0cdd0'));c.setLineWidth(.85)
    c.roundRect(margin*mm,at(top+span),span*mm,span*mm,5*mm,fill=0,stroke=1)
    fill('#041321')
    for row,values in enumerate(m):
        start=None
        for col,v in enumerate(values+[0]):
            if v and start is None:start=col
            if not v and start is not None:
                c.rect((margin+(start+5)*u)*mm,at(top+(row+6)*u),(col-start)*u*mm+.04,u*mm+.04,fill=1,stroke=0)
                start=None
    text('Код для ввода в игре',97,242,14,'Sans',navy,'right')
    text(' '.join(z['key']),103,242.4,18,'Bold',colour,'left')
    box(12,250,186,34,4,'#eaf3f4')
    text(z['name'],105,262,18,'Georgia',colour)
    text(z['task'],105,273,14,'Sans',navy,maxmm=172)
    c.showPage()
c.save()
print('PDF',out.name,out.stat().st_size)
