# What is seen through a broken window at night: a moon behind thin clouds, bare trees in fog, a fence. python night.py out.webp
import numpy as np, sys, math
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
W,H,S=1024,768,2; rng=np.random.default_rng(11)
def cloud(w,h,base,oct=5,seed=0,stretch=2.2):
    r=np.random.default_rng(seed); out=np.zeros((h,w)); a=1.; tot=0
    for o in range(oct):
        n=base*2**o; g=r.random((max(2,int(n*h/w*stretch))+2,n+2)); z=zoom(g,(h/(g.shape[0]-2),w/(g.shape[1]-2)),order=3)[:h,:w]; out+=z*a; tot+=a; a*=.5
    return out/tot
y,x=np.mgrid[0:H*S,0:W*S].astype('f4'); u=x/(W*S); v=y/(H*S)
hor=.60      # where the ground meets the sky
sky=np.zeros((H*S,W*S,3),'f4'); t=np.clip(v/hor,0,1)[...,None]
sky[:]=np.array([.020,.034,.066])*(1-t)+np.array([.105,.150,.200])*t
mx,my=.66,.235; d=np.hypot((u-mx)*W/H,(v-my)); moon=np.clip((.043-d)/.0025,0,1)
c1=cloud(W*S,H*S,4,6,3,1.6); c2=cloud(W*S,H*S,7,6,5,3.2); cl=np.clip((c1*.6+c2*.4-.44)*4.2,0,1)
craters=cloud(W*S,H*S,60,3,8,1.); face=.80+.35*(craters-.5)*2-.25*np.clip((d/.043),0,1)**4
halo=np.exp(-d*9)*.42+np.exp(-d*28)*.55+np.exp(-d*3.2)*.10
sky+=halo[...,None]*np.array([.50,.66,.86])*(.45+.55*cl[...,None])
sky=sky*(1-.35*cl[...,None])+cl[...,None]*(np.array([.045,.062,.085])+halo[...,None]*np.array([.34,.42,.52])*.9)
sky=sky*(1-moon[...,None])+moon[...,None]*(np.array([1.5,1.55,1.5])*face[...,None])*(1-.45*cl[...,None])
stars=(rng.random((H*S,W*S))>.99985)&(v<.42)&(cl<.25)&(d>.12); st=gaussian_filter(stars.astype('f4'),1.0)*9; sky+=st[...,None]*np.array([.5,.6,.8])
def tree(draw,x0,y0,h,wide,r,depth=0,ang=-math.pi/2):
    # a bare tree: a trunk that splits again and again
    L=h*(.30 if depth==0 else 1)*r.uniform(.8,1.15); n=5; px,py=x0,y0; a=ang
    for i in range(n):
        a+=r.uniform(-.16,.16)+(0 if depth==0 else (-math.pi/2-a)*.03); nx=px+math.cos(a)*L/n; ny=py+math.sin(a)*L/n; w=max(1,wide*(1-.45*(i+1)/n)); draw.line([(px,py),(nx,ny)],fill=255,width=max(1,int(round(w)))); draw.ellipse([nx-w/2,ny-w/2,nx+w/2,ny+w/2],fill=255)
        if depth<6 and (i>1 or depth>0) and r.random()<(.55 if depth<4 else .4): s=r.choice([-1,1]); tree(draw,nx,ny,L*r.uniform(.5,.8) if depth else h*r.uniform(.16,.26),max(1,w*r.uniform(.4,.62)),r,depth+1,a+s*r.uniform(.45,1.05))
        px,py=nx,ny
    if depth<7 and wide>1.1:
        for s in (-1,1): tree(draw,px,py,(L*.8 if depth else h*.26)*r.uniform(.7,1),max(1,wide*.55*r.uniform(.7,1.05)),r,depth+1,a+s*r.uniform(.2,.6))
img=sky
fogc=np.array([.112,.158,.205]); layers=[(.93,.62,14,.20,.34,9),(.72,.635,11,.30,.46,14),(.46,.655,8,.42,.62,22),(.16,.69,4,.66,.95,40)]
for k,(mixf,base,n,h0,h1,wd) in enumerate(layers):
    m=Image.new('L',(W*S,H*S),0); dr=ImageDraw.Draw(m); r=np.random.default_rng(40+k)
    for i in range(n):
        X=(i+r.uniform(.1,.9))/n*W*S; hh=r.uniform(h0,h1)*H*S
        if k==3 and abs(X/(W*S)-mx)<.10: X-=.2*W*S      # the moon stays free
        tree(dr,X,base*H*S+r.uniform(0,12),hh,wd*S/2*r.uniform(.7,1.15),r)
    gy=np.array(m,'f4')/255; hill=base+.012*np.sin(u*9+k*2)+.02*(cloud(W*S,H*S,5,3,60+k,.2)-.5); ground=np.clip((v-hill)/.004,0,1); a=np.maximum(gy,ground)
    if k<2: a=gaussian_filter(a,[2.4,1.4][k])
    dark=np.array([.010,.014,.020]); col=dark*(1-mixf)+fogc*mixf*(1.0+.25*np.exp(-np.abs(u-mx)*4)[...,None]); lit=col if col.ndim==3 else np.broadcast_to(col,img.shape)
    img=img*(1-a[...,None])+lit*a[...,None]
    mist=np.clip((v-(base-.10))/.13,0,1)*np.clip(1.15-(v-base)*1.4,.25,1)*(.35+1.1*cloud(W*S,H*S,4,5,80+k,3.4))*[.62,.55,.50,.42][k]; mist=np.clip(mist,0,.92)[...,None]; img=img*(1-mist)+fogc*(1.12+.5*np.exp(-np.abs(u-mx)*3.2)[...,None])*mist
# a leaning fence in front
m=Image.new('L',(W*S,H*S),0); dr=ImageDraw.Draw(m); r=np.random.default_rng(9)
for i in range(30):
    if r.random()<.13: continue
    X=(i+.5)/30*W*S+r.uniform(-8,8); b=.80*H*S; h=r.uniform(.155,.2)*H*S; a=r.uniform(-.09,.09); w=19*S/2; top=(X+math.sin(a)*h,b-h); dr.polygon([(X-w,b+140),(top[0]-w,top[1]+16),(top[0],top[1]-8),(top[0]+w,top[1]+16),(X+w,b+140)],fill=255)
for q in (.685,.755): dr.line([(0,q*H*S+8),(W*S*.36,q*H*S-4),(W*S*.7,q*H*S+9),(W*S,q*H*S)],fill=255,width=15)
a=(gaussian_filter(np.array(m,'f4')/255,.8)*np.clip((.86-v)/.12,0,1)**1.4)[...,None]; img=img*(1-a)+np.array([.012,.016,.023])*a
low=np.clip((v-.70)/.26,0,1)*(.55+.75*cloud(W*S,H*S,3,5,99,3.6)); low=np.clip(low,0,.94)[...,None]; img=img*(1-low)+fogc*1.05*low
img=img*(1-.25*np.clip(v-.85,0,1)[...,None]*4)
small=img.reshape(H,S,W,S,3).mean((1,3)); small+=(rng.random(small.shape)-.5)*.004; out=np.clip(small,0,1)**(1/2.2)
Image.fromarray((out*255+.5).astype('u1')).save(sys.argv[1],quality=int(sys.argv[2]) if len(sys.argv)>2 else 82,method=6)
