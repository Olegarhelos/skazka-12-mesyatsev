"""Feed simulated camera data (not player frames) into the actual tracking code."""
from pathlib import Path
import cv2 as cv, numpy as np, subprocess, json
root=Path(__file__).resolve().parents[2]
base=cv.imread(str(root/'live'/'picture.jpg'),0)
preview=cv.imread(str(root/'live'/'preview.jpg'),0)
np.random.seed(6)
spec=[]
images=[]
w,h=432,768
def case(label,x,y,width,angle=0,skew=0,blur=.75,first=True):
    p=np.float32([[-1,-.5625],[1,-.5625],[1,.5625],[-1,.5625]])
    p[:,1]*=1+skew*p[:,0]
    p=p@np.float32([[np.cos(angle),np.sin(angle)],[-np.sin(angle),np.cos(angle)]])*width/2+[x,y]
    corners=np.float32([[0,0],[base.shape[1],0],[base.shape[1],base.shape[0]],[0,base.shape[0]]])
    m=cv.getPerspectiveTransform(corners,p.astype('float32'))
    obj=cv.warpPerspective(base,m,(w,h),borderValue=228)
    obj=cv.GaussianBlur(obj,(5,5),blur)
    obj=obj*.68+np.random.normal(25,3,obj.shape)
    images.append(np.uint8(np.clip(obj,0,255)))
    spec.append([label,w,h,p.tolist(),first])
for width in (155,200,250,300,355,406):
    case(str(width),214,332,width)
for angle,skew in ((.09,.07),(-.16,.09),(.24,-.02),(.3,.09),(-.37,.11),(0,.18)):
    case('tilt %.2f/%.2f'%(angle,skew),215,380,318,angle,skew)
case('blur',203,377,340,0,0,1.5)
for t in range(20):
    case('move'+str(t),190+2*t,300+4*t,265+6*t,.02*t,.005*t,.6,t==0)
for k in range(4):
    spec.append(['absent',w,h,None,False]);images.append(np.random.randint(0,180,(h,w),dtype=np.uint8))
w,h=768,432
case('landscape',391,211,566,-.08,.08)
case('wide',380,210,663,.02,.04)
data=json.dumps(spec).encode()+b'\n'+preview.tobytes()+b''.join(a.tobytes() for a in images)
subprocess.run(['node',str(Path(__file__).with_suffix('.cjs'))],input=data,check=True)
