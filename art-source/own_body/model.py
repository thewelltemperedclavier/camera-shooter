# A small network that marks people in a picture, and which of that is the player's own body. The first part is the one of BodyPix 0.50
# (Apache 2.0), the rest is new.
import os; os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL','3'); os.environ.setdefault('KERAS_BACKEND','tensorflow')
import json, numpy as np, tensorflow as tf, keras
from keras import layers as K
M='/home/user/work/legs/models/bp050/'
STEPS=[(1,32),(2,64),(1,64),(2,128),(1,128),(2,256),(1,256),(1,256),(1,256),(1,256),(1,256),(1,256),(1,256)]      # stride and width of each of the 13 blocks
def weights():
    m=json.load(open(M+'model-stride16.json')); raw=b''.join(open(M+p,'rb').read() for g in m['weightsManifest'] for p in g['paths']); at=0; W={}
    for g in m['weightsManifest']:
        for w in g['weights']: n=int(np.prod(w['shape'])) if w['shape'] else 1; t=np.dtype(w['dtype']); W[w['name'].replace('MobilenetV1/','')]=np.frombuffer(raw,t,n,at).reshape(w['shape']); at+=n*t.itemsize
    return W
def build(w=256,h=144,wide=(64,48,24,16),wide_at=(12,)):
    x=inp=K.Input((h,w,3),name='picture'); x=K.Conv2D(16,3,2,'same',name='c0')(x); x=K.ReLU(6)(x); skip={}
    for i,(s,c) in enumerate(STEPS,1):
        x=K.DepthwiseConv2D(3,s,'same',name=f'd{i}')(x); x=K.ReLU(6)(x); x=K.Conv2D(c,1,name=f'p{i}')(x); x=K.ReLU(6)(x)
        if i in (1,3,5): skip[i]=x      # half, quarter, eighth
    def conv(x,c,k=1,name=None): x=K.Conv2D(c,k,padding='same',use_bias=False,name=name)(x); x=K.BatchNormalization(momentum=.97,name=name+'_n')(x); return K.ReLU(6)(x)
    def dw(x,c,name): x=K.DepthwiseConv2D(3,padding='same',use_bias=False,name=name+'_d')(x); x=K.BatchNormalization(momentum=.97,name=name+'_dn')(x); x=K.ReLU(6)(x); return conv(x,c,1,name)
    a,b,c,d=wide; top=x; x=conv(top,a,1,'u0'); g=K.GlobalAveragePooling2D(keepdims=True)(top); g=conv(g,a,1,'all'); x=K.Add()([x,g])      # what the whole picture looks like has a say everywhere
    x=dw(x,a,'u1'); x=K.UpSampling2D(2,interpolation='bilinear')(x); x=K.Concatenate()([x,conv(skip[5],b//2,1,'s5')]); x=dw(x,b,'u2'); x=dw(x,b,'u2b')
    x=K.UpSampling2D(2,interpolation='bilinear')(x); x=K.Concatenate()([x,conv(skip[3],c//2,1,'s3')]); x=dw(x,c,'u3'); x=dw(x,c,'u3b')
    x=K.UpSampling2D(2,interpolation='bilinear')(x); x=K.Concatenate()([x,conv(skip[1],d//2,1,'s1')]); x=dw(x,d,'u4'); out=K.Conv2D(2,3,padding='same',name='out')(x)
    return keras.Model(inp,out)
def load(m):
    W=weights(); m.get_layer('c0').set_weights([W['Conv2d_0/weights'],W['Conv2d_0/Conv2D_bias']])
    for i in range(1,14): m.get_layer(f'd{i}').set_weights([W[f'Conv2d_{i}_depthwise/depthwise_weights'],W[f'Conv2d_{i}_depthwise/depthwise_bias']]); m.get_layer(f'p{i}').set_weights([W[f'Conv2d_{i}_pointwise/weights'],W[f'Conv2d_{i}_pointwise/Conv2D_bias']])
if __name__=='__main__':
    import sys, cv2, time; m=build(); load(m); print('numbers in it',m.count_params())
    # the same as the ready-made one?
    sys.argv=['x']; exec(open('/home/user/work/legs/cmp.py').read().split("if __name__")[0]); im=cv2.resize(wide(cv2.imread(D+'img/'+L[OWN[3]]+'.jpg'))[...,::-1],(256,144),interpolation=cv2.INTER_AREA).astype('f')[None]/127.5-1
    s,ins,outs=bodypix('bp050'); g=s.graph; last=[o.name for o in g.get_operations() if o.type=='Relu6'][-1]; seg=[o for o in outs if o.endswith('float_segments')][0]; f=s.run(last+':0',{ins[0]+':0':im}); feat=keras.Model(m.input,m.get_layer('p13').output); q=np.clip(feat.predict(im,verbose=0),0,6); print(last,f.shape,q.shape,'greatest difference',np.abs(f-q).max(),'typical size',np.abs(f).mean())
    for n in (1,16):
        x=np.random.rand(n,144,256,3).astype('f'); m.predict(x,verbose=0); t=time.time(); [m.predict(x,verbose=0) for _ in range(5)]; print(n,'pictures',round((time.time()-t)/5*1000),'ms')
