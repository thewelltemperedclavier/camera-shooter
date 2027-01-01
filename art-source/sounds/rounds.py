# The night without an end: a round is over, and the high score has been passed.
from shop import *; from dead import bellnote, H
def survived():      # quiet at last: two bells, the second a fourth higher, a far drum, and the wind lets go
    sec=3.; n=int(sec*R); t=tm(n); g=g_(5700); m=np.zeros((n,2))
    for a,f,v,p in ((0.,110.,-1,-.2),(.46,146.83,0,.2)): put(m,wide(norm(bellnote(f,sec-a,g))),a,-4+v,p); put(m,wide(norm(bellnote(f*2.0,(sec-a)*.5,g))),a,-16+v,p)
    put(m,norm(rec(H+'drum-big.flac',0,1.8,.7)),0,-7); put(m,push(.4,92,46,.05,.12),0,-9)
    u=np.arange(n)/n; air=bp(noise(n,g,True),260,1900,1)*(np.sin(np.pi*np.minimum(1,u*1.25)**.5)[:,None]**2); put(m,norm(air),.05,-21); return ends(wet(m,hall,-9)[:n],.0006,1.2)
def record():      # passed it: a hard bright strike, its echo a fifth up, and a glint on top
    sec=1.5; n=int(sec*R); t=tm(n); g=g_(5710); m=np.zeros((n,2))
    for a,f,v,p in ((0.,587.33,0,-.25),(.11,880.,-1,.25),(.22,1174.66,-3,0.)):
        l=n-int(a*R); put(m,wide(norm(damp([f*k for k in (1,2.004,2.76,4.07,5.43)],[.5,.3,.16,.1,.05],[1,.5,.42,.25,.16],l))),a,-3+v,p); put(m,coin_(g,f*5.2,.2),a,-17+v,p)
    put(m,push(.25,150,70,.03,.06),0,-8); put(m,im('Metal_heavy',1,0,.25,1.15),0,-13); return ends(wet(m,small,-12)[:n],.0004,.5)
def all_rounds(): out('survived',survived(),-13); out('record',record(),-14)
if __name__=='__main__':
    import pack; OUT.clear(); all_rounds(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds7','4')
