# The other three guns: a shotgun from real shotguns, a rail gun from a rifle's crack, sparks and ringing metal, a launcher's hollow thump.
from sounds import *; import sys
NV=G+'Master Tracks/Nova/'; T=P+'Tikka/W_24P.wav'
SG=[(P+'Nova/O_17P.wav',.68,0,1.),(P+'Mossberg/N_26P.wav',.78,1,.97),(P+'Model 12/K_17P.wav',.9,0,1.),(P+'Mossberg/N_26P.wav',4.56,0,1.03)]
def first(path,near,side,back=.25,ahead=.1):      # the exact start of a shot close to a time
    x=np.abs(whole(path)[:,side]); a=max(0,int((near-back)*R)); s=x[a:int((near+ahead)*R)]; return (a+int(np.argmax(s>s.max()*.2)))/R
def shotgun(i):
    n=int(.95*R); g=np.random.default_rng(700+i); f,near,side,pitch=SG[i]; at=first(f,near,side)-.0005; raw=norm(rec(f,at,.9,pitch)); m=np.zeros((n,2)); put(m,sat(raw*1.7,1.2),0,0); put(m,hp(raw,1700)[:int(.04*R)]*fall(int(.04*R),.011)[:,None],0,3)
    k=int(.4*R); boom=sat(sweep(k,168*g.uniform(.96,1.04),52,.045)*fall(k,.07,.015),2.6); put(m,ends(boom,.0008,.08),.001,-9); air=bp(noise(int(.3*R),g),230,1300)*fall(int(.3*R),.05,.018)*2.4; put(m,ends(sat(air,2.4),.0005,.05),.001,-3)
    m=tilt(m,np.array([-13,-6,-4.2,-5.5,-8.5,-13.5,-22])+g.uniform(-.7,.7,7),head=.3,k=1.); m=mould(m,[(0,0),(.006,-.5),(.03,-2),(.07,-6),(.12,-11),(.2,-17),(.33,-24),(.55,-32),(.95,-50)],most=16); return ends(wet(m,AIR,-13)[:n],.0002,.3)
def rack():      # the pump: back, then forward
    n=int(.46*R); m=np.zeros((n,2)); put(m,ends(norm(rec(NV+'O_2.wav',.845,.17,.93)),.001,.05),0,-2); put(m,ends(norm(rec(NV+'O_7.wav',1.572,.09,.9)),.001,.03),.03,-6); put(m,ends(norm(rec(NV+'O_2.wav',1.163,.24,.9)),.002,.09),.185,0); put(m,ends(norm(rec(NV+'O_7.wav',.42,.08,.86)),.001,.03),.2,-4)
    for at,v in ((.012,-6),(.215,-3)): put(m,ends(lp(norm(rec(IM+'impactPlate_heavy_001.mp3',0,.12,.8)),1300),.0005,.06),at,v)
    return handle(m)[:n]
def rail(i):
    n=int(1.35*R); g=np.random.default_rng(730+i); m=np.zeros((n,2)); at=first(T,(.74,5.36,.74)[i],i%2)-.0004; c=norm(rec(T,at,.6,(1.1,1.18,1.04)[i])); put(m,sat(c*2.2,1.2)[:int(.3*R)]*fall(int(.3*R),.055,.012)[:,None],0,2); put(m,hp(c,2400)[:int(.03*R)]*fall(int(.03*R),.006)[:,None],0,3)
    k=int(.5*R); put(m,ends(sat(sweep(k,150,42,.05)*fall(k,.1,.02),2.8),.001,.1),0,-9)                                             # the push
    k=int(1.2*R); t=tm(k); f0=g.uniform(.97,1.03); ring=sum(a*np.sin(2*np.pi*f*f0*t+q)*np.exp(-t/d) for f,d,a,q in ((247,.2,.7,0),(419,.17,.8,1),(683,.14,.8,2),(1093,.1,.8,3),(1741,.08,.7,4),(2857,.05,.6,5))); put(m,ends(ring*(1+.5*np.sin(2*np.pi*43*t)*np.exp(-t/.25)),.001,.3),.004,-17)      # the rails sing
    k=int(1.2*R); t=tm(k); from scipy.ndimage import uniform_filter1d as uf
    for ch in (0,1):      # sparks running along it: a crackle that thins out
        hits=np.zeros(k); at_=np.cumsum(g.exponential(.0016+.011*np.linspace(0,1,900)**1.3)); at_=at_[at_<1.15]; hits[(at_*R).astype(int)]=g.uniform(.2,1,len(at_))*np.exp(-at_/.36)*np.sign(g.uniform(-1,1,len(at_))); z=bp(fftconvolve(hits,hp(noise(int(.004*R),g),1500)*fall(int(.004*R),.0011)*4)[:k],1500,11000)+hp(noise(k,g),3200)*.12*np.exp(-t/.16); q=np.zeros((k,2)); q[:,ch]=z; put(m,ends(q*2.2,.001,.2),.006,0)
    e=norm(rec(OG+'electric-1.mp3',.05+.1*i,.9,1.)); put(m,ends(shape(e,np.exp(-tm(len(e))/.3)),.01,.3),.02,-7)
    put(m,ends(bp(norm(rec(P+'AR-15/D_24P.wav',.7,1.2,.6)),120,1500),.02,.6),.05,-6); m=tilt(m,[-13,-7,-5.5,-6,-7.5,-10.5,-18],head=.3,k=1.); m=mould(m,[(0,0),(.008,-.5),(.04,-3.5),(.09,-9),(.17,-14.5),(.3,-19),(.55,-25),(.9,-34),(1.35,-52)],most=16); return ends(wet(m,AIR,-12)[:n],.0002,.4)
def charge_up():      # the cells fill again: a thin rising whine, like a camera flash, over a hum
    n=int(1.02*R); t=tm(n); u=np.minimum(1,t/.88); f=620+3300*u**1.25; ph=2*np.pi*np.cumsum(f)/R; e=(.25+.75*u)*np.minimum(1,t/.05)*np.where(t<.88,1,np.exp(-(t-.88)/.025)); wob=1+.25*np.sin(2*np.pi*(14+30*u)*t)
    m=np.stack([(np.sin(ph*(1+d))+.22*np.sin(2*ph*(1+d)+1)+.12*np.sin(3*ph)) for d in (-.0016,.0016)],1)*(e*wob*.16)[:,None]; h=2*np.pi*np.cumsum(105+95*u)/R; put(m,sat(np.sin(h)+.6*np.sin(3*h)+.4*np.sin(5*h),1.6)*e*.2,0,-13); b=norm(rec(SF+'engineCircular_002.mp3',.1,.9,1.3)); put(m,shape(b,np.linspace(.05,1,len(b))**1.6)*.4,0,-5)
    g=np.random.default_rng(9)
    for k in range(5): put(m,ends(hp(noise(int(.012*R),g),2400)*fall(int(.012*R),.002)*2.5,.0002,.004),.1+k*.17,-8+k,(k%2-.5)*.6)      # one tick for each coil
    j=int(.14*R); put(m,ends(damp([1760,2637,3520],[.04,.03,.02],[1,.6,.3],j),.001,.04),.88,-9); return ends(m,.02,.05)
def lob(i):
    n=int(.62*R); g=np.random.default_rng(760+i); m=np.zeros((n,2)); k=int(.3*R); put(m,ends(sat(sweep(k,(150,142,158)[i],70,.035)*fall(k,.06,.012),2.2),.0012,.06),0,-5); q=noise(int(.4*R),g); tube=sum(bp(q,f*.93,f*1.07,1)*a for f,a in ((228,2.6),(455,2.8),(705,2),(1010,1.3)))*fall(len(q),.05,.012); put(m,ends(sat(tube*3,1.4),.001,.1),0,2)
    put(m,ends(bp(noise(int(.25*R),g,True),650,5200)*fall(int(.25*R),.04,.006)[:,None]*2,.0008,.06),.001,-2); x=norm(rec(P+'AK-47/C_31P.wav',r.start(P+'AK-47/C_31P.wav',.6,0),.35,.62)); put(m,ends(lp(hp(x,150),2600),.0006,.12),0,1); put(m,ends(norm(rec(NV+'O_12.wav',first(NV+'O_12.wav',1.72,0)-.001,.06,.9)),.001,.02),.05,-12)
    m=tilt(m,[-14,-7,-3.6,-5.5,-10,-17,-26],head=.2,k=1.); return ends(wet(m,AIR,-12)[:n],.0004,.2)
def drum_turn():      # a ratchet and a spring
    n=int(.34*R); m=np.zeros((n,2))
    for at,gain,p in ((0,-5,.72),(.065,-7,.8),(.16,0,.62)): put(m,ends(norm(rec(NV+'O_9.wav',.775,.07,p)),.001,.04),at,gain); put(m,ends(lp(norm(rec(IM+'impactPlate_medium_002.mp3',0,.08,1.1)),1800),.0005,.04),at+.002,gain-7)
    return handle(m)[:n]
def clank(i):      # a grenade off the floor
    n=int(.42*R); g=np.random.default_rng(780+i); m=np.zeros((n,2)); put(m,lp(norm(rec(IM+f'impactMetal_heavy_00{(i*2)%5}.mp3',0,.3,g.uniform(1.1,1.3))),4200),0,0); put(m,ends(damp([520,930,1490],[.03,.025,.016],[1,.8,.5],int(.25*R)),.0005,.08),0,-12); put(m,ends(sat(lp(noise(int(.04*R),g),900)*fall(int(.04*R),.01)*3,2),.0005,.01),0,-4); return ends(wet(m,small,-13)[:n],.0003,.15)
def three_guns():
    for i in range(4): out(f'shotgun{i}',shotgun(i),-8)
    out('rack',rack(),-11.5)
    for i in range(3): out(f'rail{i}',rail(i),-8.5); out(f'lob{i}',lob(i),-9.5); out(f'clank{i}',clank(i),-15)
    out('railup',charge_up(),-20); out('drum',ends(drum_turn(),.001,.08),-16)
if __name__=='__main__': three_guns(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
