# The bulwark and its shield of light, and the bomber with its bombs.
from dark import *; from cold import buzz, crack, glint; from storm import vowel, grains; from level2 import crackle, servo; from dead import loop as round_, rattle; from rotor import loop as rotors
from drones import charge, cannon, blastwave; from surfaces import shard
saw=lambda ph,d=0.: 2*((ph*(1+d)+d*40)%1)-1
def fans(sec=3.):      # the bulwark flies: three big slow fans that carry a lot of weight, and the coil that feeds the shield
    n=int(sec*R); t=tm(n); g=g_(9000); m=np.zeros((n,2)); put(m,norm(rotors(sec,68,41,spread=.028,wobble=.009,whine=.22,wash=.95,grit=2.6,top=54,tone=.86,blades=3,body=((138,6,1.1),(300,5,1.1),(760,4,1.),(2100,3,1.2)),noise_band=(420,5200))),0,0)
    put(m,norm(grains(lp(rec(SF+'spaceEngineLarge_003.mp3',.4,3.8,.72),2600),n,.5,g)),0,-7); return bell(m,2600,-2,.8)
def ward(sec=2.):      # the shield hums: light that is held in place, and never quite holds still
    n=int(sec*R); t=tm(n); g=g_(9010); m=np.zeros((n,2)); beat=.72+.28*np.sin(2*np.pi*2.5*t); L=R//5
    put(m,wide(hum(n,100.,[(1,.5),(2,1.),(3,.25),(4,.8),(6,.7),(8,.4),(10,.35),(12,.3),(14,.22),(18,.16)],2.6)*beat),0,-3,-.1); put(m,wide(hum(n,100.5,[(2,.8),(4,.6),(6,.6),(10,.3)],2.4)*(1.5-beat)),0,-8,.1)
    buzz_=round_(bp(noise(n+L,g,True),1500,7000,1),n,L); put(m,shape(norm(buzz_),(.3+.7*np.clip(np.cos(2*np.pi*200*t),0,1)**3)*(.75+.25*np.sin(2*np.pi*1.5*t+1))),0,-7); z=np.zeros(n)
    for q in range(60): a=int(g.random()*(n-2000)); l=int(g.uniform(.001,.006)*R); z[a:a+l]+=noise(l,g)*ends(np.ones(l),.0006,.002)*g.uniform(.3,1.5)
    put(m,norm(hp(z,2200)),0,-13); return m
def deflects(i,d=None):      # a shot runs into light: a dull clap, a tone that is knocked down, and the cells ring
    d=PICK['deflects'][i] if d is None else d; g=g_(9100+d); w=lambda a,b: g.uniform(a,b); n=int(.46*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,w(.002,.005),600),0,w(-5,0)); f=w(180,330)+w(1700,4200)*np.exp(-t/w(.010,.026)); ph=2*np.pi*np.cumsum(f)/R; y=np.sin(ph+w(1.2,3.2)*np.sin(ph*w(.43,.61))*np.exp(-t/.06)); put(m,wide(norm(sat(y*np.exp(-t/w(.03,.06)),2.6))),0,w(-4,0))
    b=w(700,1250); ring=sum(a*np.sin(2*np.pi*b*q*w(.985,1.015)*t+w(0,6))*np.exp(-t/(w(.05,.12)/q**.5)) for q,a in ((1,1.),(1.47,.9),(2.09,.8),(2.56,.7),(3.39,.5),(4.08,.4),(5.43,.3))); put(m,wide(norm(ring*(1+.7*np.sin(2*np.pi*w(60,140)*t)))*np.minimum(1,t/.001)),.001,w(-11,-5)); put(m,shape(buzz(n,g,w(500,900),w(80,160),.06,.35,900,9000),np.exp(-t/w(.05,.11))),0,w(-7,-1))
    put(m,push(.14,w(210,270),w(70,95),.02,.03,2.),0,w(-8,-3)); return ends(tilt(wet(m,small,-12)[:n],[-17,-8,-5,-4,-6,-9,-16],head=.25,k=w(.3,.7)),.0003,.16)
def fails_(i,d=None):      # it can't hold any longer: the light cracks through, sparks run off it, and the coil dies away
    d=PICK['fails_'][i] if d is None else d; g=g_(9200+d); w=lambda a,b: g.uniform(a,b); sec=1.7; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.009,350),0,0); put(m,push(.7,w(170,220),38,.07,.2,2.4),0,-2)
    f=42+w(420,640)*np.exp(-t/w(.14,.24)); put(m,wide(norm(vowel(saw(np.cumsum(f)/R,-.005)+saw(np.cumsum(f)/R,.006),w(2600,3600),w(160,240),w(.2,.3),4.))*np.minimum(1,t/.004)*np.exp(-np.maximum(0,t-.15)/w(.25,.4))),0,w(-4,-1))
    for q in range(3): put(m,im(('Glass_heavy','Glass_medium')[q%2],d+q,0,.8,w(.6,1.05)),.004+.07*q*g.random(),w(-4,1)-2*q,w(-.5,.5))
    [put(m,shard(g,w(1700,6200),w(.8,1.9)),.02+g.random()**1.3*.7,-8-10*g.random(),w(-.8,.8)) for q in range(34)]; put(m,shape(buzz(n,g,900,w(40,90),.22,.35,700,8500),np.exp(-t/w(.25,.4))),.01,w(-6,-2)); put(m,crackle(n,g,38,.15,1.3,1700),0,-17); return ends(tilt(wet(m,hall,-12)[:n],[-11,-5.5,-4.5,-5,-8,-12,-19],head=.45,k=.6),.0003,.6)
hall=room(.6,21,1.4,5200)
def holds():      # it is back: the light runs out from the middle to the tips of the arms, and closes
    sec=.95; n=int(sec*R); t=tm(n); u=np.minimum(1,t/.42); g=g_(9300); m=np.zeros((n,2)); f=70*2**(1.66*u**1.5); e=np.where(t<.42,.12+.88*u**2,np.exp(-(t-.42)/.13)); put(m,wide(hum(n,f,[(1,.7),(2,1.),(3,.8),(5,.6),(8,.4)],2.4)*e),0,-3); put(m,shape(buzz(n,g,80,420,.3,.4,900,8500),np.where(t<.42,u**2,np.exp(-(t-.42)/.03))),0,-7)
    back=norm(rec(SM+'short-sparkle.flac'))[::-1]; put(m,ends(back[-int(.4*R):],.12,.004),.02,-11); put(m,crack(g,.005,500),.42,-3); put(m,push(.3,190,68,.03,.07,2.),.42,-3); put(m,norm(hp(rec(SF+'forceField_003.mp3',0,.5,.9),250)),.42,-8); put(m,glint(g,n,9,1900,5200,.3,.06),.43,-16); return ends(tilt(wet(m,hall,-13)[:n],[-12,-6,-4,-5,-8,-12,-19],head=.9,k=.6),.004,.3)
def draws():      # a gap opens in the shield, and the eye behind it fills: .95 s to put a shot through
    sec=1.; n=int(sec*R); t=tm(n); g=g_(9400); u=np.minimum(1,t/.95); m=np.zeros((n,2)); put(m,norm(servo(.3,.7,1.05,which=1)),0,-9); put(m,norm(rec(ME+'switch-heavy.flac',0,.2,.8)),0,-8); c=norm(mono(charge(1.05)))[:n]; q=np.arange(0,n-1,.66); i=q.astype(int); low=np.zeros(n); k=min(n,len(i)); low[-k:]=(c[i]*(1-(q-i))+c[np.minimum(i+1,n-1)]*(q-i))[:k]
    put(m,wide(hum(n,62*2**(1.8*u**1.5),[(1,1.),(2,.9),(3,.7),(4,.5),(6,.4),(9,.2)],2.6)*(.1+.9*u**1.7)*(.7+.3*np.sin(2*np.pi*np.cumsum(7+26*u**1.5)/R))),0,-1); put(m,wide(c*u),0,-9); put(m,shape(norm(bp(noise(n,g,True),500,3800)),u**2.4),0,-9); e=np.ones(n); z=int(.03*R); a=int(.955*R); e[a:a+z]=np.linspace(1,0,z); e[a+z:]=0; return wet(shape(m,e),small,-12)[:n]
def slug(i,d=None):      # a lump of light as heavy as a fist
    sec=1.; n=int(sec*R); t=tm(n); d=PICK['slug'][i] if d is None else d; g=g_(9450+d); m=np.zeros((n,2)); x=norm(cannon(d%3)); q=np.arange(0,len(x)-1,g.uniform(.6,.74)); k=q.astype(int); y=x[k]*(1-(q-k))[:,None]+x[np.minimum(k+1,len(x)-1)]*(q-k)[:,None]; put(m,y,0,0); put(m,push(.6,g.uniform(145,175),36,.05,.13,2.6),0,-1); put(m,norm(fit(blastwave(d%4),n)),0,g.uniform(-7,-1)); put(m,shape(norm(bp(noise(n,g,True),500,5000)),np.exp(-t/.06)),0,-8); return ends(tilt(wet(m,hall,-12)[:n],[-7,-4.5,-4.5,-6.5,-10,-14,-23],head=.35,k=.6),.0003,.4)
# ---- the bomber
def props(sec=3.,f0=54.,step=4):      # two heavy engines that never run quite as fast as each other, so that they throb
    n=int(sec*R); t=tm(n); g=g_(9500); m=np.zeros((n,2)); k=lambda f: np.round(f*sec)/sec; a=k(f0); b=a+step/sec
    for f,pan in ((a,-.35),(b,.35)):
        wob=np.cumsum(sum(g.normal()*np.sin(2*np.pi*q/sec*t+g.uniform(0,6)) for q in (1,2,3,5)))*2*np.pi*f*.0035/R; wob-=wob[-1]*t/sec; ph=2*np.pi*f*t+wob; y=sum(q**-.72*np.cos(q*ph+g.uniform(0,6.28))*(1+.3*np.cos(ph/1)*(q%2)) for q in range(1,46)); blow=.25+.75*np.clip(np.cos(2*ph)*.5+.5,0,1)**3; air=round_(bp(noise(n+R//5,g,True),240,3600,1),n,R//5); put(m,wide(norm(sat(norm(y)*1.6,2.2))),0,0,pan); put(m,shape(norm(air),blow),0,-5,pan)
    put(m,norm(grains(lp(rec(OG+'airplane-2.mp3',4.5,4.,1.),4200),n,.6,g)),0,0); m=np.tile(m,(3,1)); m=hp(m,48)
    for f,gn,q in ((112,4,1.1),(235,5,1.2),(520,4,1.),(1350,3,1.)): m=bell(m,f,gn,q)
    return lp(sat(norm(m),1.7),7000,1)[n:2*n]
def dives(d=None):      # it has seen you: both engines run up, and the siren in its nose climbs with them. 1.35 s, then the bomb
    d=PICK['dives'][0] if d is None else d; g=g_(9600+d); w=lambda a,b: g.uniform(a,b); sec=1.5; n=int(sec*R); t=tm(n); u=np.minimum(1,t/1.35); m=np.zeros((n,2)); e=np.minimum(1,t/.06)*np.where(t<1.35,1,np.exp(-(t-1.35)/.05)); f=w(210,330)*2**(w(.9,1.5)*(1-np.exp(-2.2*u))/(1-np.exp(-2.2))); tot=np.zeros(n); air=norm(bp(noise(n,g),500,5200))
    for q,a in ((1,1.),((1.2,1.25,1.335)[d%3],.8)):      # a wheel with holes chops the air, twice
        ph=np.cumsum(f*q)/R; gate=np.clip(np.cos(2*np.pi*ph)*2.4+.5,0,1); tot+=a*(gate-.5)*w(.7,1.)+a*gate*air*w(.1,.35)
    y=bell(bell(bp(norm(tot),350,4200,1),w(800,1100),6,1.4),w(2000,2700),5,1.6); put(m,wide(norm(sat(norm(y),w(1.2,2.2)))*e*(.3+.7*u)),0,-2); put(m,wide(norm(hum(n,58*2**(.9*u),[(k,k**-.6) for k in range(1,14)],2.4))*e*(.5+.5*u)),0,-5); put(m,shape(norm(moving_lp(noise(n,g,True),500+4200*u**1.5)),e*u**1.6),0,-4); put(m,norm(rec(ME+'switch-heavy.flac',0,.2,.9)),0,-10); return ends(tilt(wet(m,hall,-11)[:n],[-16,-8,-4,-4,-7,-12,-21],head=1.2,k=.5),.004,.1)
def lets(i):      # the claws spring open, and it falls away under them
    sec=.75; n=int(sec*R); t=tm(n); g=g_(9700+i); m=np.zeros((n,2)); put(m,norm(rec(ME+f"latch-{('heavy','light')[i]}.flac",0,.4,(.72,.66)[i])),0,-2); put(m,im('Metal_heavy',i,0,.4,(.72,.8)[i]),.006,0); put(m,im('Plate_heavy',2+i,0,.35,(.7,.62)[i]),.012,-3); put(m,norm(rec(WH+'medium-hard.flac',0,.6,(.8,.74)[i])),.05,-8)
    f=1250*2**(-1.1*t/.6); put(m,wide(np.sin(2*np.pi*np.cumsum(f)/R)*np.minimum(1,t/.08)*np.exp(-np.maximum(0,t-.3)/.12)),.04,-19); return ends(tilt(wet(m,small,-12)[:n],[-13,-5,-4,-5,-8,-13,-22],head=.3,k=.5),.0004,.25)
def hops(i,d=None):      # it strikes the floor, and a small charge throws it up again
    d=PICK['hops'][i] if d is None else d; g=g_(9800+d); w=lambda a,b: g.uniform(a,b); sec=.7; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); put(m,im('Soft_heavy',d,0,.4,w(.6,.85)),0,w(-4,0)); put(m,lp(im(('Metal_heavy','Plate_heavy')[d%2],d+1,0,.35,w(.42,.6)),2600),0,w(-8,-3)); put(m,push(.4,w(170,230),w(40,54),.035,.10,2.8),.014,w(-1,2)); put(m,crack(g,.009,250),.014,w(-3,1)); put(m,shape(norm(moving_lp(noise(n,g,True),300+5200*np.exp(-t/.06))),np.minimum(1,t/.002)*np.exp(-t/w(.08,.15))),.014,w(-3,1)); put(m,norm(fit(blastwave(d%4),n))*fall(n,.16)[:,None],.01,w(-7,0))
    for q in range(5): put(m,ends(im(g.choice(['Wood_light','Plate_light','Generic_light']),g.integers(5),0,.1,w(.9,1.4)),.0005,.05),.14+g.random()**1.3*.4,-22-7*g.random(),w(-.8,.8))
    return ends(tilt(wet(m,small,-11)[:n],[-8,-4.5,-4.5,-6.5,-10,-14,-23],head=.3,k=.6),.0003,.25)
def beep():      # its band lights up once
    n=int(.13*R); t=tm(n); y=sum(a*np.sin(2*np.pi*1420*k*t) for k,a in ((1,1.),(2,.22),(3,.3),(5,.08)))*np.minimum(1,t/.0015)*np.where(t<.055,1,np.exp(-(t-.055)/.006)); m=wide(sat(norm(y),1.4)); put(m,im('Metal_light',1,0,.03,1.7),0,-16); return ends(wet(m,small,-13)[:n],.0005,.03)
PICK=dict(deflects=[5,56,38,1],fails_=[86],hops=[24,5,8],dives=[9],slug=[30,27])
MONOB=['fans','ward','shieldfail','shieldback','draws','slug0','slug1','props','dives','lets0','lets1','beep']+[f'deflect{i}' for i in range(4)]+[f'hop{i}' for i in range(3)]
def all_machines():
    out('fans',fans(),-15); out('ward',ward(),-19); out('shieldfail',fails_(0),-10); out('shieldback',holds(),-13); out('draws',draws(),-15); out('props',props(),-15); out('dives',dives(),-13); out('beep',beep(),-15)
    for i in range(4): out(f'deflect{i}',deflects(i),-13)
    for i in range(3): out(f'hop{i}',hops(i),-11)
    for i in range(2): out(f'slug{i}',slug(i),-10); out(f'lets{i}',lets(i),-13)
if __name__=='__main__':
    import pack; pack.LOOPS|={'fans','ward','props'}; OUT.clear(); all_machines(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds11','4',MONOB)
