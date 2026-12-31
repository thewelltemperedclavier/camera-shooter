# Practice pictures: rendered bodies the way a player sees their own, over real rooms; photos of other people; rooms with nobody.
import numpy as np, cv2, glob, json, os, pickle
B='/home/user/work/legs/bodies/'; W,H=256,144
def rays(w,h,half,yaw,pitch,roll,flip=False):
    X,Y=np.meshgrid((np.arange(w,dtype='f4')+.5)/w*2-1,1-(np.arange(h,dtype='f4')+.5)/h*2); X=X*half; Y=Y*half*h/w; c,q=np.cos(roll),np.sin(roll); X,Y=X*c-Y*q,X*q+Y*c; X=X.astype('f4'); Y=Y.astype('f4')
    if flip: X=-X
    c,q=np.cos(pitch),np.sin(pitch); y=Y*c+q; z=Y*q-c; c,q=np.cos(yaw),np.sin(yaw); x,z=X*c-z*q,X*q+z*c; return np.arctan2(x,-z),np.arctan2(y,np.hypot(x,z))
def look(p,lon,lat,turn=0.,how=cv2.INTER_LINEAR):
    h,w=p.shape[:2]; return cv2.remap(p,(((lon+turn)/(2*np.pi)+.5)%1*w-.5).astype('f4'),((.5-lat/np.pi)*h-.5).astype('f4'),how,borderMode=cv2.BORDER_WRAP)
class Data:
    def __init__(s,bodies=None,hdrs=None,photos=True):
        if photos and bodies is None and hdrs is None and os.path.exists('/home/user/work/legs/all.idx'):      # read straight from the disk: see pack_data.py
            I=pickle.load(open('/home/user/work/legs/all.idx','rb')); raw=np.memmap('/home/user/work/legs/all.bin',np.uint8,'r'); get=lambda e: np.frombuffer(raw,np.dtype(e[1]),int(np.prod(e[2])),e[0]).reshape(e[2])
            s.hdr={k:get(v) for k,v in I['hdr'].items()}; s.body=[{k:(get(v) if k in ('c','kind','a','dark') else v) for k,v in b.items()} for b in I['body']]; s.ims,s.masks,s.none=([get(e) for e in I[k]] for k in ('ims','masks','none')); return
        s.hdr={}; s.body=[]
        for f in sorted(glob.glob('/home/user/work/legs/hdr/*.hdr'))[:hdrs]:
            p=cv2.imread(f,cv2.IMREAD_ANYDEPTH|cv2.IMREAD_COLOR)[...,::-1]; s.hdr[f]=np.minimum(p,400).astype('f4')
        for f in sorted(glob.glob(B+'*_c.png'))[:bodies]:
            j=json.load(open(f.replace('_c.png','.json'))); c=cv2.imread(f,cv2.IMREAD_UNCHANGED); i=cv2.imread(f.replace('_c','_i'),cv2.IMREAD_UNCHANGED)
            if c is None or i is None or j['hdr'] not in s.hdr: continue
            i=i[...,:3].astype('f4'); kind=i[...,::-1].argmax(-1).astype(np.uint8)      # red outfit 0, green skin 1, blue shoes 2
            a=cv2.resize(c[...,3],(256,128),interpolation=cv2.INTER_AREA).astype('f4')/65535; l=cv2.resize(c[...,:3].max(-1),(256,128),interpolation=cv2.INTER_AREA).astype('f4')/65535*8; m=np.median(l[a>.9]) if (a>.9).any() else 1
            s.body.append(dict(c=c[...,[2,1,0,3]],kind=kind,a=a,dark=((l<m*.05)&(a>.5)).astype('f4'),hdr=j['hdr'],turn=j['turn'],pose=j['pose'],name=os.path.basename(f)[:3]))
        d=pickle.load(open('/home/user/work/legs/photos.pkl','rb')) if photos else dict(ims=[],masks=[],none=[]); s.ims,s.masks,s.none=d['ims'],d['masks'],d['none']
    def crop(s,r,im,m=None,w=320,h=180,least=.45):
        IH,IW=im.shape[:2]; k=max(w/IW,h/IH); z=min(1.,r.uniform(least,1.25)); cw,ch=w/k*z,h/k*z; x=r.uniform(0,IW-cw); y=r.uniform(0,IH-ch); a=r.normal(0,.06); A=cv2.getRotationMatrix2D((0,0),0,1); c,q=np.cos(a)*cw/w,np.sin(a)*cw/w; A=np.array([[c,-q,x+cw/2-c*w/2+q*h/2],[q,c,y+ch/2-q*w/2-c*h/2]])
        f=cv2.WARP_INVERSE_MAP|(cv2.INTER_AREA if z>.6 else cv2.INTER_LINEAR); o=cv2.warpAffine(im,A,(w,h),flags=cv2.WARP_INVERSE_MAP|cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT); q=cv2.warpAffine(m,A,(w,h),flags=cv2.WARP_INVERSE_MAP|cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT) if m is not None else None
        if r.random()<.5: o=o[:,::-1]; q=q[:,::-1] if q is not None else None
        return o,q
    def light(s,im): return (im[...,::-1].astype('f4')/255)**2.2
    def room(s,r,lon=None,lat=None):      # a real room from a photo or a panorama, in linear light
        if lon is None and r.random()<.6 or r.random()<.35 and s.none: return s.light(s.crop(r,s.none[r.integers(len(s.none))])[0])
        if lon is None: lon,lat=rays(320,180,r.uniform(.33,.75),r.uniform(0,6.28),np.radians(r.uniform(-75,20)),r.normal(0,.08))
        k=list(s.hdr)[r.integers(len(s.hdr))]; return look(s.hdr[k],lon,lat,r.uniform(0,6.28))
    def someone(s,r,im):      # another person in the room, cut out of a photo
        k=r.integers(len(s.ims)); o,m=s.crop(r,s.ims[k],s.masks[k],least=.8); a=cv2.GaussianBlur(m,(3,3),0).astype('f4')[...,None]/255; z=r.uniform(.35,1.); A=np.array([[z,0,r.uniform(-40,320-320*z+40)],[0,z,r.uniform(0,180-180*z)]]); o=cv2.warpAffine(s.light(o),A,(320,180)); a=cv2.warpAffine(a,A,(320,180))[...,None]
        g=max(1e-3,im.mean())/max(1e-3,(o*a).sum()/(a.sum()*3+1e-3))*r.uniform(.5,1.8); return im*(1-a)+o*a*g,a[...,0]
    def own(s,r,im=None,whole=False):
        for _ in range(30):
            b=s.body[r.integers(len(s.body))]; half=r.uniform(.5,.75) if r.random()<.75 else r.uniform(.3,.5); yaw=r.normal(0,.55); pitch=np.radians(r.uniform(-85,8)); roll=r.normal(0,.1); flip=r.random()<.5
            lo,la=rays(32,18,half,yaw,pitch,roll,flip); a=look(b['a'],lo,la); n=a.mean()
            if not (.012<n<.85) or look(b['dark'],lo,la).sum()>a.sum()*.18: continue
            break
        lon,lat=rays(320,180,half,yaw,pitch,roll,flip); c=look(b['c'],lon,lat).astype('f4')/65535; a=c[...,3:]; c=c[...,:3]*8; kind=look(b['kind'],lon,lat,how=cv2.INTER_NEAREST)
        for k in range(3):      # other clothes, skin and shoes
            u=r.random(); on=(kind==k)[...,None]
            if k==1: g=np.exp(r.normal(0,.28))*np.exp(r.normal(0,.05,3)); c=np.where(on,c*g.astype('f4'),c); continue
            if u<.3: continue
            if u<.62: g=np.exp(r.uniform(-1.5,.7))*np.exp(r.normal(0,.38,3)); c=np.where(on,c*g.astype('f4'),c)
            else: l=c.mean(-1,keepdims=True); m=max(1e-3,float(l[on].mean()) if on.any() else 1); t=np.exp(r.normal(0,.22,3)) if u<.85 else np.exp(r.normal(0,.7,3)); w=r.choice([.02,.05,.1,.2,.4,.7])*r.uniform(.7,1.4)*3; c=np.where(on,(m*(l/m)**r.uniform(.6,1.2)*w*t).astype('f4'),c)
        if im is None: im=look(s.hdr[b['hdr']],lon,lat,b['turn']) if r.random()<.5 else s.room(r,lon,lat); same=True
        lb,lc=im.mean(),(c.sum()/(a.sum()*3+1e-3)); 
        if r.random()<.5: c=c*np.clip(lb/max(lc,1e-3)*np.exp(r.normal(-.1,.5)),.05,20)      # as bright as the room it is put in, more or less
        if r.random()<.65: q=cv2.GaussianBlur(a[...,0],(0,0),r.uniform(3,14)); q=np.roll(q,(r.integers(-6,10),r.integers(-10,10)),(0,1))[...,None]; im=im*(1-r.uniform(.15,.75)*q)
        return im*(1-a)+c,a[...,0],b
    def camera(s,r,im):      # what a phone's camera makes of the light
        g=np.exp(np.log(np.maximum(im,1e-4)).mean()); v=im*(.18/max(g,1e-4))**r.uniform(.75,1.)*np.exp(r.normal(-.15,.45)); v=v*np.exp(r.normal(0,.07,3)).astype('f4')
        if r.random()<.25:
            n=r.integers(2,9); k=np.zeros((n*2+1,)*2,'f4'); t=r.uniform(0,np.pi); cv2.line(k,(round(n-n*np.cos(t)),round(n-n*np.sin(t))),(round(n+n*np.cos(t)),round(n+n*np.sin(t))),1.); v=cv2.filter2D(v,-1,k/k.sum())
        elif r.random()<.2: v=cv2.GaussianBlur(v,(0,0),r.uniform(.5,1.6))
        if r.random()<.5: v=v*1.25/(v+.9)*1.05
        v=np.clip(v,0,1)**(1/r.uniform(1.9,2.5)); l=v.mean(-1,keepdims=True); v=l+(v-l)*r.uniform(.55,1.35); v=(v-.5)*r.uniform(.8,1.25)+.5
        n=r.exponential(.018); v=v+r.normal(0,n,v.shape[:2]+(1,)).astype('f4')+r.normal(0,n*.6,v.shape).astype('f4') if n>.004 else v; return v
    def one(s,r):
        u=r.random(); own=np.zeros((180,320),'f4'); body=own
        if u<.52 and s.body:
            im=other=None
            if r.random()<.14 and s.ims: im,other=s.someone(r,s.room(r))
            im,own,_=s.own(r,im); body=own if other is None else np.maximum(own,other)
        elif u<.77 and s.ims:
            k=r.integers(len(s.ims)); o,m=s.crop(r,s.ims[k],s.masks[k]); im=s.light(o); body=m.astype('f4')/255
            if r.random()<.15 and s.body: im,own,_=s.own(r,im); body=np.maximum(body,own)
        else:
            im=s.room(r)
            if r.random()<.15 and s.ims: im,body=s.someone(r,im)
        im=s.camera(r,im); im=cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA if r.random()<.5 else cv2.INTER_LINEAR); t=cv2.resize(np.stack([body,own],-1),(W//2,H//2),interpolation=cv2.INTER_AREA)
        return (np.clip(im,0,1)*255).astype(np.uint8),(np.clip(t,0,1)*255).astype(np.uint8)
if __name__=='__main__':
    import sys,time; t=time.time(); d=Data(); print('read in',round(time.time()-t),'s; bodies',len(d.body),'rooms',len(d.hdr)); r=np.random.default_rng(3); t=time.time(); o=[]
    for _ in range(80): a,b=d.one(r); b=cv2.resize(b,(W,H)); v=a[...,::-1].copy(); q=v.copy(); q[b[...,0]>127]=(q[b[...,0]>127]*.5+np.array([40,220,40])*.5).astype(np.uint8); q[b[...,1]>127]=(v[b[...,1]>127]*.5+np.array([40,140,255])*.5).astype(np.uint8); o.append(np.hstack([v,q]))
    print('a picture takes',round((time.time()-t)/80*1000,1),'ms'); cv2.imwrite('/home/user/work/shots/practice.jpg',np.vstack([np.hstack(o[i:i+4]) for i in range(0,len(o),4)])[:16*144],[1,85])
