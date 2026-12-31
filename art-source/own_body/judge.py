# How well a set of numbers does on the test views. python judge.py weights.h5... [batch]
import sys, pickle, numpy as np, cv2; from model import *
T=pickle.load(open('/home/user/work/legs/truth3.pkl','rb')); T=[t for t in T if t[4]>.4]; X=np.stack([cv2.resize(t[5],(256,144),interpolation=cv2.INTER_AREA) for t in T]); Y=np.stack([cv2.resize(t[6].astype('f4'),(128,72),interpolation=cv2.INTER_AREA) for t in T])>127; has=Y.mean((1,2))>.006; none=Y.mean((1,2))<.0005
def score(Z,name):
    o=[]
    for c in (0,1):
        z=Z[...,c]>.5; i=(z&Y).sum((1,2)); u=(z|Y).sum((1,2)); o.append(f"match {np.mean((i/np.maximum(u,1))[has]):.3f} missing {1-(i[has].sum()/Y[has].sum()):.3f} false {(z[none].mean((1,2))>.01).mean():.2f} of empty, {100*z[none].mean():.1f}% of them")
    print(name,' | '.join(o),flush=True)
if __name__=='__main__':
    print(len(T),'views, legs in',has.sum(),'empty',none.sum()); m=build()
    for w in sys.argv[1:]:
        m.load_weights(w)
        for tr in ((False,True) if 'raw' in w else (False,)):
            Z=np.concatenate([1/(1+np.exp(-m(X[i:i+24].astype('f4')/127.5-1,training=tr).numpy())) for i in range(0,len(X),24)]); score(Z,w.split('/')[-1]+(' batch' if tr else ''))
