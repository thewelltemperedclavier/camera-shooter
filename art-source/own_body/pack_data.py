# Everything the practice pictures are made from, in one flat file that is read straight from the disk, so that it never fills the memory.
import numpy as np, pickle, gc; from data import Data
d=Data(photos=False); f=open('/home/user/work/legs/all.bin','wb'); at=0
def put(a):
    global at; a=np.ascontiguousarray(a); pad=-at%64; f.write(b'\0'*pad); at+=pad; r=(at,a.dtype.str,a.shape); f.write(a.tobytes()); at+=a.nbytes; return r
I=dict(hdr={k:put(v) for k,v in d.hdr.items()},body=[]); d.hdr=None; gc.collect()
for b in d.body: I['body'].append({k:(put(v) if isinstance(v,np.ndarray) else v) for k,v in b.items()})
d=None; gc.collect(); p=pickle.load(open('/home/user/work/legs/photos.pkl','rb'))
for k in ('ims','masks','none'): I[k]=[put(a) for a in p[k]]; p[k]=None; gc.collect()
f.close(); pickle.dump(I,open('/home/user/work/legs/all.idx','wb')); print('written',round(at/1e9,2),'GB',{k:len(v) for k,v in I.items()})
