# The spitter: what comes up its throat, how it lands, and what it sounds like when that goes wrong.
from dark import *; from dead import *; from level2 import crackle
g_=np.random.default_rng
Q=lambda k,a=0,l=None,p=1.: norm(rec(OG+k+'.mp3',a,l,p)); SL=lambda i,a=0,l=None,p=1.: norm(rec(N+f'sci-fi-sounds/slime_00{i}.mp3',a,l,p))
def glide(x,p0,p1,curve=1.): return wide(bent(x,p0,p1,curve))
def blubs(g,sec,rate0,rate1,f=(170,420),up=1.7):      # single bubbles that come up: short tones that slide upwards, more and more of them
    n=int(sec*R); m=np.zeros((n,2)); q=.01
    while q<sec-.06: k=int(g.uniform(.03,.075)*R); t=tm(k); f0=g.uniform(*f); fr=f0*(1+(up-1)*(t/t[-1])**1.5); x=np.sin(2*np.pi*np.cumsum(fr)/R)*np.minimum(1,t/.004)*np.exp(-t/(k/R*.38)); put(m,x,q,g.uniform(-9,0),g.uniform(-.25,.25)); u=q/sec; q+=g.exponential(1/(rate0+(rate1-rate0)*u))
    return norm(m)
def sizzle(g,sec,tau,lo=2600,hi=11000):      # acid that eats into something
    n=int(sec*R); t=tm(n); x=bp(noise(n,g,True),lo,hi,1); k=n//190+1; w=np.repeat(g.random(k)**3,190)[:n]; return norm(shape(x,(.25+1.5*w)*np.exp(-t/tau))+.5*shape(hp(x,6000),w*np.exp(-t/(tau*.7))))
def wetslap(i,low=1.):
    g=g_(7000+i); n=int(.6*R); m=np.zeros((n,2)); put(m,Q(f'squish-{[3,4,1,5][i%4]}',0,.3,.62*low),0,0); put(m,Q(f'splash-{[4,2,5,1][i%4]}',0,.5,.8*low),0,-2); put(m,Q(f'squish-{[2,5,3,4][i%4]}',0,.4,.8*low),.012,-4); put(m,pick(g,['impactSoft_heavy','impactSoft_medium'],0,.3,(.7,.9)),0,-3); return norm(m)
PICK=dict(gurgle=[38,70,5],spat=[75,13,35],flung=[55],splat=[17,4],pops=[81,59,31],chokes=[6,110])
# d: which of many mixes. The ones that are used were picked by how surely a sound recogniser calls them wet, see PICK
def gurgle(i,d=None):      # it comes up: a growl that fills with bubbles, higher and fuller until it lets go
    sec=1.25; n=int(sec*R); t=tm(n); u=t/sec; d=PICK['gurgle'][i] if d is None else d; g=g_(7100+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); a=[('zombie',4,.5,.86),('roar',2,.52,.9),('zombie',2,.55,.95),('roar',1,.5,.8)][d%4]; x=bent(V(a[0],a[1]),a[2],a[3],1.2); x=np.pad(x,(0,max(0,n-len(x))))[:n]; v=throat(sat(norm(rattle(x,g,w(17,30),.85)),3.),.8); put(m,shape(norm(v),.35+.65*u),0,w(-14,-4))
    b=glide(Q('bubbles-1',w(.1,2.2),2.2),w(.7,1.),w(1.,1.4),1.3)[:n]; put(m,shape(norm(b),(.25+.75*u)[:len(b)]),0,w(-6,0)); b=glide(Q('bubbles-4',w(1.3,2.9),1.9),w(.55,.9),w(.9,1.2))[:n]; put(m,shape(norm(lp(b,3200)),(.2+.8*u)[:len(b)]),0,w(-8,0)); put(m,shape(blubs(g,sec,9,40),.3+.7*u),0,w(-16,-6)); s=glide(SL(1,w(0,2.5),2.),w(.55,.8),w(.9,1.2))[:n]; put(m,shape(norm(lp(s,2600)),(.15+.85*u**1.5)[:len(s)]),0,w(-12,-3))
    return ends(tilt(wet(m,small,-16)[:n],[-14,-6.5,-3.5,-6,-11,-19,-29],head=1.,k=w(.25,.6)),.05,.05)
def spat(i,d=None):      # and out it goes
    sec=.75; n=int(sec*R); d=PICK['spat'][i] if d is None else d; g=g_(7150+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); a=[('roar',4,1.15,.7),('zombie',3,1.1,.72),('roar',5,1.05,.62)][d%3]; x=bent(V(a[0],a[1]),a[2],a[3])[:int(.34*R)]; put(m,ends(throat(sat(norm(rattle(x,g,38,.6)),3.5),1.15),.004,.12),0,w(-9,-2)); put(m,wetslap(d,w(.7,1.1)),.015,w(-5,0))
    k=int(.3*R); q=tm(k); put(m,norm(shape(moving_lp(hp(noise(k,g,True),320),500+5200*np.exp(-q/.06)),np.minimum(1,q/.012)*np.exp(-q/.07))),.005,w(-12,-5)); put(m,push(.2,170,70,.035,.06,2.2),.01,w(-9,-3)); put(m,Q(f'bubbles-{[2,5,3][d%3]}',0,.4,w(.7,1.1)),w(.02,.08),w(-5,0)); put(m,Q('splash-3',w(.05,.9),.6,w(.8,1.1)),.03,w(-10,-2)); put(m,ends(Q('bubbles-4',w(1.4,3.4),.6,w(.8,1.2)),.02,.3),.06,w(-10,-2)); put(m,shape(blubs(g,.5,30,6,(260,700)),np.exp(-tm(int(.5*R))/.16)),.08,-13)
    return ends(tilt(wet(m,small,-13)[:n],[-13,-6,-4,-5,-8.5,-14,-23],head=.25,k=.5),.001,.25)
def flung(i=0,d=None):      # on its way: a heavy lump that wobbles through the air
    sec=1.5; n=int(sec*R); t=tm(n); d=PICK['flung'][i] if d is None else d; g=g_(7180+d); r=lambda a,b: g.uniform(a,b); w=.5+.5*np.sin(2*np.pi*(r(6,8.5)+2.5*t)*t); m=np.zeros((n,2)); put(m,shape(bp(noise(n,g,True),240,1500,1),(.25+.75*w)),0,r(-9,-2)); s=glide(SL(1,r(0,2.5),2.2),r(.7,1.),r(.9,1.2))[:n]; put(m,shape(norm(lp(s,2400)),(.4+.6*w)[:len(s)]),0,r(-6,0)); b=glide(Q('bubbles-4',r(1.3,2.4),2.2),.8,1.1)[:n]; put(m,shape(norm(b),(.3+.7*w)[:len(b)]),0,r(-8,0))
    return ends(tilt(norm(m),[-18,-8,-4.5,-5,-10,-18,-28],head=1.,k=.4),.08,.4)
def splat(i,d=None):      # all over the player: a slap close to the ears, and then it runs and eats
    sec=2.1; n=int(sec*R); d=PICK['splat'][i] if d is None else d; g=g_(7200+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); put(m,wetslap(d*2,w(.55,.8)),0,0,-.35); put(m,wetslap(d*2+1,w(.6,.85)),.016,-1,.4); put(m,push(.35,128,46,.04,.10,2.6),0,w(-4,0)); put(m,Q('splash-3',.02,1.4,w(.75,1.05)),.02,w(-8,-1)); put(m,ends(Q('bubbles-4',w(1.3,2.9),1.4,1.),.05,1.),.15,w(-14,-7))
    for q in range(7): put(m,ends(Q(f'squish-{1+q%5}',0,.2,w(.8,1.4)),.002,.08),.10+.09*q+w(0,.05),-13-1.2*q,w(-.8,.8))
    put(m,sizzle(g,1.9,.55),.05,w(-18,-12)); f=hp(wide(norm(rec(there('frying_sizzle',1+i),.1,1.7,.95))),900); put(m,ends(f,.15,.9),.18,-15); put(m,shape(blubs(g,1.5,16,3,(220,620)),np.exp(-tm(int(1.5*R))/.5)),.15,-16); return ends(tilt(wet(m,small,-15)[:n],[-11,-5,-4,-6,-9,-13.5,-20],head=.3,k=.5),.0008,.7)
def pops(i,d=None):      # shot out of the air
    sec=.85; n=int(sec*R); d=PICK['pops'][i] if d is None else d; g=g_(7240+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); k=int(.06*R); t=tm(k); put(m,np.sin(2*np.pi*np.cumsum(240+900*(t/t[-1])**2)/R)*np.minimum(1,t/.002)*np.exp(-t/.022),0,w(-12,-5)); put(m,wetslap(d,w(.8,1.2)),.008,w(-3,0)); put(m,Q('splash-3',w(.02,.9),.8,w(.9,1.2)),.0,w(-6,1)); put(m,Q(f'bubbles-{[2,5,3][d%3]}',0,.4,w(.9,1.4)),.02,w(-8,-1)); put(m,push(.12,210,95,.02,.03,2.),0,w(-10,-5))
    for q in range(12): put(m,ends(Q(f'squish-{1+(q+d)%5}',0,.06,w(1.1,1.8)),.001,.03),.14+.045*q+w(0,.03),-14-.9*q,w(-.6,.6))
    put(m,sizzle(g,.7,.18),.03,-19); return ends(tilt(wet(m,small,-12)[:n],[-16,-8,-4,-5,-8,-13,-21],head=.3,k=.4),.0006,.3)
def chokes(i,d=None):      # it goes down the wrong way
    sec=1.5; n=int(sec*R); d=PICK['chokes'][i] if d is None else d; g=g_(7280+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); q=0.
    for k in range(4):
        if d%2: a=[('burp',1),('burp',3),('burp',2),('burp',4)][(k+d//2)%4]; x=bent(W(*a),w(.8,1.),w(.55,.75))[:int((.30-.02*k)*R)]
        else: a=[('zombie',3),('roar',1),('zombie',5),('roar',3)][(k+d//2)%4]; x=bent(V(*a),w(.9,1.1)-.07*k,w(.5,.62)-.04*k)[:int((.26-.02*k)*R)]
        put(m,ends(throat(sat(norm(rattle(x,g,w(18,34),w(.3,.8))),w(1.5,3.5)),w(.9,1.15)),.003,.09),q,-1.8*k); put(m,ends(Q(f'bubbles-{[2,3,5][(k+d)%3]}',0,.3,w(.6,.95)),.002,.08),q+.02,w(-5,0)-1.5*k); put(m,wetslap(k+d,1.),q,w(-10,-3)-2*k); q+=w(.24,.31)
    b=Q('bubbles-1',w(.1,2.5),1.4,w(.8,1.2)); put(m,ends(b,.02,.5),.03,w(-9,-2)); put(m,ends(Q('splash-3',w(.05,.8),1.1,1.),.01,.5),.02,w(-14,-5)); return ends(tilt(wet(m,small,-14)[:n],[-14,-6.5,-3.5,-5.5,-10,-16,-25],head=.8,k=w(.3,.6)),.002,.35)
def sickmoan(i):      # a voice through a throat that is full
    g=g_(7320+i); k,a,b,s=[(('zombie',4),.58,.5,.82),(('zombie',1),.66,.52,.78),(('zombie',5),.5,.44,.85)][i]; x=bent(V(*k),a,b,.8)[:int(1.9*R)]; m=voice(x,g,s,.75,.7,2.6); n=len(m); t=tm(n)/(n/R); put(m,shape(blubs(g,n/R,15,9,(130,330),1.5),.5+.5*np.sin(np.pi*t)),0,-7); b=glide(Q('bubbles-1',.5+i,2.4),.6,.55); b=fit(b,n); put(m,shape(norm(b),np.sin(np.pi*t)),0,-6); return ends(m,.02,.25)
MONOA=['flung']+[f'{k}{i}' for k,c in (('gurgle',3),('spat',3),('pops',3),('chokes',2),('sickmoan',3)) for i in range(c)]
def all_acid():
    for i in range(3): out(f'gurgle{i}',gurgle(i),-14); out(f'spat{i}',spat(i),-11); out(f'pops{i}',pops(i),-12); out(f'sickmoan{i}',sickmoan(i),-15)
    for i in range(2): out(f'splat{i}',splat(i),-10); out(f'chokes{i}',chokes(i),-12)
    out('flung',flung(),-18)
if __name__=='__main__':
    import pack; OUT.clear(); all_acid(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds10','4',MONOA)
