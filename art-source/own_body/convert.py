# From the trained numbers to a small file for the phone: whole numbers in and out. python convert.py in.weights.h5 out.tflite
import sys, gzip, time, pickle, numpy as np, cv2
from model import *
w,out=sys.argv[1:3]; m=build(); m.load_weights(w)
@tf.function(input_signature=[tf.TensorSpec([1,144,256,3],tf.float32)])
def net(x): return tf.sigmoid(m(x/127.5-1.,training=False))
cf=net.get_concrete_function(); T=pickle.load(open('/home/user/work/legs/truth.pkl','rb')); X=[cv2.resize(t[4],(256,144),interpolation=cv2.INTER_AREA) for t in T]
import os; P='/home/user/work/legs/net/calib.npy'
if not os.path.exists(P):
    from data import Data; d=Data(); r=np.random.default_rng(77); np.save(P,np.stack([d.one(r)[0] for _ in range(320)]))
C=np.load(P)
def data():
    for x in list(C)+X[::6]: yield [x.astype('f4')[None]]
c=tf.lite.TFLiteConverter.from_concrete_functions([cf],net); c.optimizations=[tf.lite.Optimize.DEFAULT]; c.representative_dataset=data; c.target_spec.supported_ops=[tf.lite.OpsSet.TFLITE_BUILTINS_INT8]; c.inference_input_type=tf.uint8; c.inference_output_type=tf.uint8
b=c.convert(); open(out,'wb').write(b); z=gzip.compress(b,9); open(out+'.gz','wb').write(z); print('size',len(b),'packed',len(z))
def run(b,x):
    i=tf.lite.Interpreter(model_content=b,num_threads=2); i.allocate_tensors(); I=i.get_input_details()[0]; O=i.get_output_details()[0]; print('out',O['shape'],O['quantization'],'in',I['quantization']); r=[]; t=time.time()
    for v in x: i.set_tensor(I['index'],v.astype(I['dtype'])[None]); i.invoke(); r.append(i.get_tensor(O['index'])[0])
    print('ms each',round((time.time()-t)/len(x)*1000,1)); return np.stack(r)
A=run(b,X[::4]).astype('f4')/255; F=np.stack([net(x.astype('f4')[None]).numpy()[0] for x in X[::4]]); print('int8 against float: mean difference',np.abs(A-F).mean().round(4),'changed sides',((A>.5)!=(F>.5)).mean().round(4))
