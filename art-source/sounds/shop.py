# Coins, an upgrade being fitted, and the jolt that brings the player back.
from dark import *
MO=F+'money/money-'
def coin_(g,f,sec=.3):      # one coin that lands: a hard tick, and a rim that rings, none of its tones in tune with another
    n=int(sec*R); t=tm(n); y=sum(a*np.sin(2*np.pi*f*k*(1+g.uniform(-.004,.004))*t+q)*np.exp(-t/d) for q,(k,a,d) in enumerate(((1,1,.03),(1.483,.8,.022),(2.06,.7,.016),(2.71,.5,.01),(3.4,.35,.007)))); return ends(norm(wide(y+hp(noise(n,g),3000)*fall(n,.0016)*2.4)),.0002,.05)
def brass(k,p): x=wide(tink(60+k)); L=int(len(x)/p); i=np.arange(L)*p; return norm(np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in (0,1)],1))      # a cartridge case, played faster, is as small and hard as a coin
def coins(i):      # a handful, poured into the hand
    g=g_(5600+i); n=int(1.05*R); m=np.zeros((n,2)); put(m,norm(rec(RP+'handleCoins2.mp3',.035,None,(1.,1.09)[i])),0,-2); put(m,norm(rec(RP+'handleCoins2.mp3',.035,None,(1.16,.96)[i])),.17,-6,.15); at=0.
    for q in range(6): l=-7-.5*q+g.uniform(-2,2); p=g.uniform(-.35,.35); put(m,coin_(g,g.uniform(4500,7500),.32),at,l-6,p); put(m,brass(int(g.integers(5)),g.uniform(1.3,1.8)),at,l+4,p); at+=g.uniform(.03,.07)*(1+.05*q)
    return ends(wet(m,small,-15)[:n],.0004,.3)
def fitted():      # paid, and it clicks into place: two coins, the part slides in, and a solid lock
    g=g_(5620); n=int(.95*R); m=np.zeros((n,2)); put(m,brass(1,1.5),0,-15,-.15); put(m,brass(3,1.7),.07,-17,.15)
    put(m,ends(norm(rec(A+'D_4.wav',.94,.52,.96)),.002,.12),.06,-3); put(m,ends(norm(rec(A+'D_13.wav',.37,.3,.92)),.002,.12),.47,-1); put(m,im('Metal_heavy',1,0,.3,.72),.475,-9); put(m,push(.22,150,62,.04,.06),.475,-7)
    return ends(wet(m,small,-13)[:n],.001,.25)
def getup():      # a charge that fires through the body, then the heart: one beat, a gap, and it runs again
    g=g_(5630); n=int(2.5*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.006,400),0,0); put(m,push(.5,190,44,.07,.16),0,1); k=int(.42*R); put(m,shape(norm(buzz(k,g,118,86,.4,.6,500,9000)),np.exp(-tm(k)/.11)),.002,-3); put(m,ends(norm(rec(CM+'big.flac',0,.7,.8)),.0004,.4),0,-6)
    h=norm(lp(rec(OG+'heartbeat-2.mp3',0,.62),1500)); d=norm(sat(h*1.4,1.8))
    for at,l in ((.52,-3.5),(1.12,-2),(1.60,-2),(2.02,-4)): put(m,ends(d[:int(.46*R)],.002,.1),at,l); put(m,push(.16,96,52,.03,.05),at,l-5); put(m,push(.14,82,50,.03,.05),at+.19,l-8)
    w=int(1.1*R); u=np.arange(w)/w; air=bp(noise(w,g,True),500,3600)*np.sin(np.pi*u**.55)[:,None]**2; put(m,norm(air),.42,-15)      # and a breath
    return ends(wet(m,small,-15)[:n],.0004,.4)
def all_shop():
    for i in range(2): out(f'coins{i}',coins(i),-15)
    out('fitted',fitted(),-12.5); out('getup',getup(),-9)
if __name__=='__main__':
    import pack; OUT.clear(); all_shop(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds6','4')
