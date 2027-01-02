# What can be bought since version 31: time that goes slowly, the shock vest, the wingman, and what some of the guns' specials do.
from dark import *; from cold import buzz, crack, glint, arcshot; from storm import vowel, grains, whirr; from level2 import crackle, servo, bits; from dead import loop as round_, thunder; from rotor import loop as rotors
from drones import charge, blastwave; from surfaces import shard; from gifts import CAMP
saw=lambda ph: 2*(ph%1)-1
def sinks():      # time lets go: everything in the room slides down at once, and is heard from far below
    sec=1.5; n=int(sec*R); t=tm(n); g=g_(9900); m=np.zeros((n,2)); f=44+250*np.exp(-t/.21); ph=np.cumsum(f)/R; e=np.minimum(1,t/.004)*np.exp(-np.maximum(0,t-.25)/.36)
    put(m,wide(norm(moving_lp(saw(ph)+.8*saw(ph*1.006+.3)+.7*saw(ph*.5),160+4200*np.exp(-t/.17)))*e),0,-3); put(m,push(1.1,150,31,.10,.34,2.2),0,0); put(m,shape(norm(moving_lp(noise(n,g,True),260+7600*np.exp(-t/.13))),np.minimum(1,t/.002)*np.exp(-t/.34)),0,-5)
    x=norm(rec(SM+'short-sparkle.flac')); q=np.cumsum(1.5*2**(-2.6*np.minimum(1,t/.8))); i=np.minimum(q.astype(int),len(x)-1); put(m,hp(x[i],700)*(q<len(x)-2)[:,None]*np.exp(-t/.5)[:,None],0,-15)
    return ends(tilt(wet(m,hall,-9)[:n],[-5,-3.5,-5,-9,-14,-20,-30],head=.5,k=.6),.0006,.6)
def rises():      # and it picks everything up again: the same slide the other way, and it catches
    sec=1.; n=int(sec*R); t=tm(n); g=g_(9910); u=np.minimum(1,t/.52); m=np.zeros((n,2)); f=46*2**(2.5*u**1.7); ph=np.cumsum(f)/R; e=np.where(t<.52,.1+.9*u**2.2,np.exp(-(t-.52)/.07))
    put(m,wide(norm(moving_lp(saw(ph)+.8*saw(ph*1.006+.3)+.7*saw(ph*.5),140+4600*u**2.4))*e),0,-3); put(m,shape(norm(moving_lp(noise(n,g,True),240+7800*u**2.6)),np.where(t<.52,u**2.4,np.exp(-(t-.52)/.05))),0,-4); put(m,push(.34,170,62,.03,.08,2.2),.515,-2); put(m,crack(g,.004,900),.515,-14); return ends(tilt(wet(m,hall,-12)[:n],[-8,-4.5,-4.5,-6.5,-10,-15,-23],head=.9,k=.6),.004,.35)
def heart(sec=1.12):      # goes round: the player's own, with the blood behind it
    n=int(sec*R); t=tm(n); g=g_(9920); m=np.zeros((n,2)); h=norm(lp(rec(OG+'heartbeat-2.mp3',0,.62,.8),900)); put(m,ends(h[:int(.5*R)],.004,.2),.04,-3)
    for at,l,f in ((.05,0,74),(.33,-4.5,88)): put(m,push(.26,f,f*.52,.035,.075,2.2),at,l)
    L=int(.2*R); put(m,round_(norm(lp(noise(n+L,g,True),240)),n,L)*(.35+.65*np.exp(-((t-.12)%sec)/.25))[:,None],0,-22); return m
def burns(sec=2.3,low=520.):      # goes round: cloth on fire, quick and hungry
    n=int(sec*R); t=tm(n); L=int(.35*R); g=g_(9930); m=np.zeros((n,2)); put(m,round_(norm(hp(rec(CAMP[2],.3,sec+.5,1.06),low)),n,L),0,0); put(m,round_(norm(hp(np.tile(rec(CAMP[1],.2,2.2,1.12),(2,1)),low)),n,L),0,-1); put(m,round_(norm(hp(rec(CAMP[0],4.1,sec+.5,1.12),420)),n,L),0,-9)
    fl=sum(np.sin(2*np.pi*k/sec*t+g.uniform(0,6.28))*g.uniform(.5,1) for k in (9,14,19,27)); air=round_(norm(bp(noise(n+L,g,True),420,2600,1)),n,L); put(m,shape(air,np.clip(.55+.3*fl,.08,1.6)),0,-17); z=np.zeros(n)
    for q in range(60): a=int(g.random()*(n-3000)); l=int(g.uniform(.0008,.005)*R); z[a:a+l]+=noise(l,g)*ends(np.ones(l),.0003,.002)*g.uniform(.3,1.6)
    put(m,norm(hp(z,1500)),0,-9); return m
def ignites(i,d=None):      # one breath of air, and it stands in flames
    d=PICK['ignites'][i] if d is None else d; sec=.95; n=int(sec*R); t=tm(n); g=g_(9940+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); air=norm(rec(WH+('slow-medium','medium-soft','medium-medium','slow-soft')[d%4]+'.flac',0,sec,w(.6,.95))); put(m,hp(air,90),0,0); a=w(.08,.16); up=np.minimum(1,t/a)**1.6
    f=norm(rec(SF+'thrusterFire_002.mp3',w(0,.5),1.,w(.9,1.3)))[:n]; f=np.pad(f,((0,n-len(f)),(0,0))); put(m,shape(hp(f,260),up*np.exp(-np.maximum(0,t-a)/w(.15,.3))),0,w(-12,-3)); put(m,shape(norm(moving_lp(noise(n,g,True),260+w(2200,5200)*np.exp(-((t-a)/w(.10,.2))**2))),up*np.exp(-np.maximum(0,t-a)/w(.14,.26))),0,w(-12,-3))
    c=norm(hp(rec(CAMP[g.integers(3)],w(.1,2.),1.,1.1),500)); put(m,ends(c[:n],.06,.35),0,w(-6,0)); return ends(wet(m,small,-15)[:n],.002,.4)
def cracks(i,d=None):      # a grenade comes apart in the air, and three small ones fly off
    d=PICK['cracks'][i] if d is None else d; sec=.6; n=int(sec*R); t=tm(n); g=g_(9950+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); put(m,crack(g,.009,320),0,0); put(m,push(.3,w(210,270),w(62,80),.025,.06,2.4),0,-2); put(m,im('Plate_heavy',d,0,.4,w(1.1,1.35)),0,-4); put(m,im('Metal_medium',d+1,0,.35,w(1.2,1.5)),.004,-6); put(m,norm(blastwave(d%4)[:n]),0,w(-6,0))
    for q in range(3): put(m,shape(whirr(g,.34,w(150,230),w(60,90),.16,900,6200),np.linspace(1,0,int(.34*R))**1.2),.03+.03*q,-15,(-.8,0,.8)[q])
    return ends(tilt(wet(m,small,-12)[:n],[-13,-6,-4.5,-4.5,-7.5,-12,-20],head=.3,k=.5),.0003,.25)
def pings(i,d=None):      # the slug of the rail gun leaves the wall again: one hard blow, and it sings away
    d=PICK['pings'][i] if d is None else d; sec=.8; n=int(sec*R); t=tm(n); g=g_(9960+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); put(m,crack(g,.005,700),0,w(-4,1)); put(m,im(('Metal_heavy','Metal_medium','Plate_medium')[d%3],d,0,.4,w(1.1,1.7)),0,w(-9,-1)); f=w(900,2600)+w(1200,4200)*np.exp(-t/w(.05,.2)); ph=2*np.pi*np.cumsum(f)/R; flap=1+w(.1,.8)*np.sin(2*np.pi*np.cumsum(w(45,130)*np.exp(-t/w(.2,.6)))/R)
    put(m,wide(norm(sat(np.sin(ph+w(.2,1.8)*np.sin(ph*w(.49,1.51))),1.8)*flap)*np.minimum(1,t/.003)*np.exp(-t/w(.08,.24))),.002,w(-8,0),w(-.3,.3)); put(m,shape(norm(bp(noise(n,g,True),1400,9500)),flap*np.exp(-t/w(.05,.16))),.0,w(-14,-3)); put(m,shape(buzz(n,g,w(300,420),90,.1,.3,1400,11000),np.exp(-t/.08)),0,w(-16,-8)); put(m,push(.16,210,80,.02,.035),0,-9); return ends(tilt(wet(m,hall,-15)[:n],[-22,-12,-7.5,-4,-4.5,-8,-15],head=.3,k=.5),.0003,.35)
def vest(d=None):      # the vest lets go: a thunderclap against the chest, and lightning that runs over everybody near
    d=PICK['vest'][0] if d is None else d; sec=1.7; n=int(sec*R); t=tm(n); g=g_(9970+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); put(m,norm(blastwave(2+d%2)[:n]),0,0); put(m,norm(thunder(d//2%2)[:n]),0,w(-16,-6)); put(m,crack(g,.012,260),0,w(-6,0)); put(m,push(.6,185,36,.05,.13,2.6),0,w(-14,-6))
    for q in range(5): a=w(.0,.09)+q*w(.05,.13); put(m,crack(g,w(.003,.008),w(500,1400)),a,w(-9,-3)-1.5*q,w(-.8,.8)); k=int(w(.05,.14)*R); put(m,ends(hp(noise(k,g,True),w(900,2200))*(.4+.6*(g.random(k//90+1).repeat(90)[:k]>.45))[:,None],.0005,.03),a,w(-15,-8)-1.5*q,w(-.8,.8))      # it jumps from one to the next: a snap, and a torn hiss behind it
    put(m,crackle(n,g,120,.05,1.4,1500),0,w(-13,-7)); return ends(wet(m,hall,-12)[:n],.0003,.6)
def charged():      # it is full again: the whine of a flash that fills, and a relay that closes
    sec=.66; n=int(sec*R); t=tm(n); g=g_(9980); u=np.minimum(1,t/.40); m=np.zeros((n,2)); ph=2*np.pi*np.cumsum(2100+3300*u**.8)/R; e=np.where(t<.40,np.minimum(1,t/.12)*(.4+.6*u),np.exp(-(t-.40)/.012)); put(m,wide(norm(np.sin(ph)+.25*np.sin(.5*ph+1))*e),0,-9); put(m,shape(buzz(n,g,50,620,.34,.3,1800,10000),e*u),0,-4); put(m,wide(hum(n,100.,[(1,.6),(2,1.),(4,.7),(6,.5),(10,.3)],2.4)*e),0,-13)
    put(m,norm(rec(ME+'latch-heavy.flac',0,.3,1.05)),.395,0); put(m,crack(g,.004,900),.40,-2); put(m,im('Metal_light',2,0,.12,.8),.40,-6); return ends(tilt(wet(m,small,-13)[:n],[-22,-13,-7,-4.5,-4.5,-8,-14],head=.6,k=.5),.004,.2)
def hums(sec=2.5):      # goes round: the wingman's four small fans, lighter and smoother than those that come for the player
    return lp(hp(rotors(sec,154,91,spread=.035,wobble=.011,whine=.4,wash=.5,tone=.95),260,2),7500,1)
def joins(d=None):      # it swings in past the player's shoulder, and says hello: two short beeps
    d=PICK['joins'][0] if d is None else d; sec=1.25; n=int(sec*R); t=tm(n); g=g_(9990+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); x=hp(hums(2.5),w(260,620),2); mid=w(.36,.46); side=w(.20,.30)
    near=.22*np.minimum(1,t/.1)+np.exp(-((t-mid)/side)**2); q=np.cumsum(w(1.15,1.35)-w(.14,.3)/(1+np.exp(-(t-mid)/w(.05,.1)))); i=q.astype(int)%len(x); put(m,shape(norm(x[i]),near),0,w(-9,-3)); put(m,shape(norm(bp(noise(n,g,True),w(500,900),w(5000,9000))),np.exp(-((t-mid)/(side*.7))**2)),0,w(-10,-3))
    a=mid+w(.16,.24); f=w(1250,1750); step=(1.335,1.5,1.26)[d%3]; l=w(.07,.10)
    for j,(at,high) in enumerate(((a,1.),(a+l+.035,step))+(((a+2*l+.07,step*step),) if d%2 else ())):
        k=int((l if j<1 else l*1.5)*R); u=np.linspace(0,1,k); ph=2*np.pi*f*high*np.arange(k)/R; put(m,ends(wide(lp(np.sign(np.sin(ph))*.35+np.sin(ph)+.3*np.sin(2*ph),7000)),.002,.03)*(1-.5*u)[:,None],at,w(-7,-2))
    return ends(wet(m,small,w(-16,-11))[:n],.01,.3)
def helps(i,d=None):      # one of its shots: light and quick
    d=PICK['helps'][i] if d is None else d; sec=.34; n=int(sec*R); t=tm(n); g=g_(9995+d); w=lambda a,b: g.uniform(a,b); m=np.zeros((n,2)); ph=2*np.pi*np.cumsum(w(300,560)+w(1600,3600)*np.exp(-t/w(.010,.03)))/R; put(m,wide(norm(sat(np.sin(ph+w(.5,2.6)*np.sin(ph*w(.4,.6))*np.exp(-t/.03)),2.2))*np.exp(-t/w(.025,.05))),0,w(-9,-1)); put(m,crack(g,w(.0025,.006),900),0,0); put(m,push(.12,w(190,260),w(70,100),.016,.03),0,w(-5,0)); put(m,shape(norm(bp(noise(n,g,True),700,7500)),np.exp(-t/w(.03,.07))),0,w(-8,-1))
    put(m,im('Plate_light',d,0,.12,w(.9,1.4)),0,w(-12,-5)); return ends(tilt(wet(m,small,-13)[:n],[-22,-10,-6.5,-4.5,-5.5,-9,-16],head=.2,k=.5),.0003,.14)
PICK=dict(joins=[8],ignites=[31,23,15],cracks=[14,10,38],pings=[15,58,45],helps=[38,5,17],vest=[22])      # which of the many that were tried is used: those a sound recognizer heard best as what they are
MONOC=['burns','charged','hums','joins']+[f'{k}{i}' for k in ('ignites','cracks','pings','helps') for i in range(3)]
def all_bought():
    out('slowin',sinks(),-12); out('slowout',rises(),-14); out('heart',heart(),-15); out('burns',burns(),-15); out('vest0',vest(),-8); out('charged',charged(),-15); out('hums',hums(),-17); out('joins',joins(),-14)
    for i in range(3): out(f'ignites{i}',ignites(i),-12); out(f'cracks{i}',cracks(i),-11); out(f'pings{i}',pings(i),-12); out(f'helps{i}',helps(i),-14)
if __name__=='__main__':
    import pack; pack.LOOPS|={'heart','burns','hums'}; OUT.clear(); all_bought(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds12','4',MONOC)
