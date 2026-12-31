# The photos with outlined people and those with nobody, made small and put in one place for the training. Run with -I.
import json, zipfile, io, numpy as np, cv2, sys
D='/home/user/work/legs/oi/'; R=json.load(open(D+'real.json')); Z={}
def z(part,first):
    k=(part,first)
    if k not in Z: Z[k]=zipfile.ZipFile(f'{D}masks/{part}-masks-{first}.zip')
    return Z[k]
print(R['use'][0], R['none'][0], list(Z)); import collections
ims=[]; ms=[]; bad=0
for part,i,masks in R['use']:
    im=cv2.imread(f'{D}real/{i}.jpg')
    if im is None: bad+=1; continue
    H,W=im.shape[:2]; m=np.zeros((H,W),np.uint8)
    for p in masks:
        n=p.split('/')[-1]; b=z(part,n[0]).read(n); q=cv2.imdecode(np.frombuffer(b,np.uint8),0); m|=cv2.resize(q,(W,H),interpolation=cv2.INTER_NEAREST)
    s=min(1,640/max(H,W)); w,h=round(W*s),round(H*s); ims.append(cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)); ms.append(((cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA)>127)*255).astype(np.uint8))
print('with people',len(ims),'missing',bad)
none=[]; bad=0
for part,i in R['none']:
    im=cv2.imread(f'{D}real/{i}.jpg')
    if im is None: bad+=1; continue
    H,W=im.shape[:2]; s=min(1,512/max(H,W)); none.append(cv2.resize(im,(round(W*s),round(H*s)),interpolation=cv2.INTER_AREA))
print('nobody',len(none),'missing',bad)
import pickle; pickle.dump({'ims':ims,'masks':ms,'none':none},open('/home/user/work/legs/photos.pkl','wb'),4)
o=[]
for k in range(0,48): im,m=ims[k*20%len(ims)],ms[k*20%len(ims)]; v=im.copy(); v[m>0]=(v[m>0]*.4+np.array([40,220,40])*.6).astype(np.uint8); o.append(cv2.copyMakeBorder(cv2.resize(v,None,fx=150/v.shape[0],fy=150/v.shape[0]),0,0,0,2,cv2.BORDER_CONSTANT)); 
rows=[]; r=[]; w=0
for v in o:
    if w+v.shape[1]>1800: r.append(np.zeros((150,1800-w,3),np.uint8)); rows.append(np.hstack(r)); r=[]; w=0
    r.append(v); w+=v.shape[1]
cv2.imwrite('/home/user/work/shots/photos.jpg',np.vstack(rows),[1,80])
