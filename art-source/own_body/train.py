# Trains the network on practice pictures that are made while it learns. python train.py steps [from.weights.h5]
import sys, os, time, pickle, multiprocessing as mp, numpy as np
N_=int(sys.argv[1]); TOP=float(sys.argv[3]) if len(sys.argv)>3 else 1.; WARM=120 if TOP==1 else 40; BATCH=24; OUT='/home/user/work/legs/net/run/'; os.makedirs(OUT,exist_ok=True)
def maker(q,seed,d):
    import cv2; cv2.setNumThreads(1); os.nice(3); r=np.random.default_rng(seed)
    while True:
        a=[]; 
        while len(a)<12:
            try: a.append(d.one(r))
            except Exception as e: print('one went wrong',e,flush=True)
        q.put((np.stack([x for x,_ in a]),np.stack([y for _,y in a])))
if __name__=='__main__':
    from data import Data; import cv2; d=Data(); print('bodies',len(d.body),'rooms',len(d.hdr),flush=True); q=mp.Queue(24); P=[mp.Process(target=maker,args=(q,100+k+int(time.time()),d),daemon=True) for k in range(1)]; [p.start() for p in P]; d=None
    from model import *; tf.config.threading.set_intra_op_parallelism_threads(4); m=build(); load(m)
    if len(sys.argv)>2: m.load_weights(sys.argv[2])
    old={f'{a}{i}' for a in 'dp' for i in range(1,14)}|{'c0'}; still={'c0'}|{f'{a}{i}' for a in 'dp' for i in range(1,4)}; V=[v for v in m.trainable_variables if v.path.split('/')[0] not in still]; isold=[v.path.split('/')[0] in old for v in V]; VO=[v for v,o in zip(V,isold) if o]; VN=[v for v,o in zip(V,isold) if not o]; print('numbers',m.count_params(),'ready-made',len(VO),'new',len(VN),flush=True)
    plan=lambda top: keras.optimizers.schedules.CosineDecay(top*.05,max(50,N_-WARM),alpha=.02,warmup_target=top,warmup_steps=WARM); optN=keras.optimizers.AdamW(plan(3e-3*TOP),weight_decay=1e-4,clipnorm=1.); optN.build(VN); optO=keras.optimizers.AdamW(plan(2.2e-4*TOP),weight_decay=1e-5,clipnorm=1.); optO.build(VO)      # Adam takes steps of the same size whatever the slope, so the ready-made part needs its own, smaller ones
    def lossof(y,z):
        b,o=y[...,:1],y[...,1:]; near=tf.nn.max_pool2d(b,5,1,'SAME')+tf.nn.max_pool2d(-b,5,1,'SAME'); w=1.+2.*near      # the edge counts more
        ce=lambda t,l: tf.reduce_mean(tf.nn.sigmoid_cross_entropy_with_logits(t,l)*w); dice=lambda t,l: tf.reduce_mean(1-(2*tf.reduce_sum(t*tf.sigmoid(l),(1,2,3))+40)/(tf.reduce_sum(t,(1,2,3))+tf.reduce_sum(tf.sigmoid(l),(1,2,3))+40))
        return ce(b,z[...,:1])+.5*dice(b,z[...,:1])+ce(o,z[...,1:])+.5*dice(o,z[...,1:])
    @tf.function(jit_compile=False)
    def step(x,y):
        x=tf.cast(x,tf.float32)/127.5-1; y=tf.cast(y,tf.float32)/255
        with tf.GradientTape() as t: l=lossof(y,m(x,training=True))
        g=t.gradient(l,VN+VO); optN.apply_gradients(zip(g[:len(VN)],VN)); optO.apply_gradients(zip(g[len(VN):],VO)); return l
    all_=m.weights; ema=[tf.Variable(v,trainable=False) for v in all_]
    @tf.function
    def keep(k):
        for e,v in zip(ema,all_): e.assign(e*k+tf.cast(v,e.dtype)*(1-k)) if e.dtype.is_floating else e.assign(v)
    from judge import X,Y,score
    def test():
        back=[v.numpy() for v in all_]; [v.assign(e) for v,e in zip(all_,ema)]; Z=np.concatenate([1/(1+np.exp(-m(X[i:i+24].astype('f4')/127.5-1,training=False).numpy())) for i in range(0,len(X),24)]); m.save_weights(OUT+'last.weights.h5'); [v.assign(b) for v,b in zip(all_,back)]; m.save_weights(OUT+'raw.weights.h5'); out=[]
        score(Z,'  test'); return ''
    t0=time.time(); run=None
    for n in range(1,N_+1):
        a=[q.get() for _ in range(BATCH//12)]; x=np.concatenate([p[0] for p in a]); y=np.concatenate([p[1] for p in a]); l=float(step(x,y)); keep(tf.constant(min(.998,n/(n+20)),tf.float32)); run=l if run is None else run*.97+l*.03
        if n in (5,20,60) or n%50==0: print(n,f'loss {run:.3f}  {(time.time()-t0)/n:.2f} s a step, waiting pictures {q.qsize()*12}, memory {int(open("/proc/self/statm").read().split()[1])//256} MB',flush=True)
        if n%200==0 or n==N_: test()
    print('ALL DONE',flush=True)
