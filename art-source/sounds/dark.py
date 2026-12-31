# Level 3, Blackout: the tall thing in armor that hides, clicks, walks and cuts, the armored ball that rolls and splits, and the dark itself.
from sounds import *; from cold import buzz, crack, sizzle, glint, gas; from dead import bent, rattle, throat, V, wood, crypt, hall, loop, fit; from guns import NV; import sys
g_=np.random.default_rng; ME=F+'mechanical/mechanical-'; RP=N+'rpg-audio/'; RW=F+'reverse-whooshes/reverse-whoosh-'; WH=F+'whooshes/whoosh-'; SW=F+'swishes-and-zips/swish-'; SM=F+'shimmers/shimmer-'; DG=F+'digital/digital-'; CM=F+'cinematic-hits/cinematic-metal-'; AV=F+'appear-and-vanish/appear-'
def im(k,i,at=0,sec=None,p=1.): return norm(rec(IM+f'impact{k}_00{i%5}.mp3',at,sec,p))
def push(sec,f0,f1,tau,die,drive=1.6): k=int(sec*R); return ends(sat(sweep(k,f0,f1,tau)*fall(k,die,.006),drive),.001,sec*.3)
def hum(n,f,parts,drive=2.): ph=2*np.pi*np.cumsum(np.broadcast_to(f,(n,)))/R; return norm(sat(sum(a*np.sin(k*ph+k) for k,a in parts),drive))
# ---- the cloaker
def clicks(i):      # it feels its way with these: hollow ticks that slow down. This is how you find it while it can't be seen
    g=g_(5000+i); n=int(.7*R); m=np.zeros((n,2)); t=.004; gap=(.030,.042,.026,.036)[i]; k=int(.07*R); f=(640,560,720,600)[i]
    for q in range((9,6,11,7)[i]):
        e=noise(k,g)*fall(k,.0022)*6; c=bell(bell(bell(hp(e,260),f*(1-.012*q),17,5.),f*2.1,13,5.),f*3.9,8,4.); put(m,ends(norm(c),.0002,.02),t,-.5*q+g.uniform(-1.5,1),g.uniform(-.1,.1)); t+=gap*(1+.17*q)
    return ends(wet(m,wood,-7)[:n],.0004,.22)
def hides(i):      # the light bends around it and closes: a tone that sinks away with a phase running through it, and a little glass at the end
    g=g_(5020+i); n=int(.95*R); t=tm(n); u=np.minimum(1,t/.8); m=np.zeros((n,2)); env=np.sin(np.pi*np.minimum(1,t/.86))**1.2
    x=norm(rec(AV+f'{("materialise","dissolve")[i]}.flac',0,None,(.9,.8)[i])); x=fit(x[::-1] if i==0 else x,n); put(m,shape(hp(x,140),env**.5),0,-3)
    f=(1180,1060)[i]*2**(-2.2*u**.85)*(1+.035*np.sin(2*np.pi*np.cumsum(9+34*u)/R)); a=2*np.pi*np.cumsum(f)/R; y=np.sin(a+2.6*(1-u)*np.sin(a*1.5+.4)+1.2*np.sin(a*.5)); k=(np.arange(n)-(22+120*np.sin(np.pi*u)**2)*(1+.3*np.sin(2*np.pi*2.2*t))).clip(0); y=y+.8*np.interp(k,np.arange(n),y); put(m,shape(wide(sat(norm(y),1.8)),env),0,-6)
    put(m,push(.6,190,62,.16,.2),.12,-13); put(m,glint(g,n,6,2600,6500,.3,.03),.5,-19); m=tilt(m,[-20,-9,-6,-4.5,-8,-15,-26],head=1.); return ends(wet(m,small,-10)[:n],.015,.3)
def shows(i):      # it tears open: a hard crack, sparks that go on jumping over the armor, a picture that breaks up
    g=g_(5040+i); n=int(.85*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.005,500),0,2); put(m,push(.2,170,70,.03,.06),0,-3); put(m,ends(norm(rec(CM+'big.flac',0,.5,(1.3,1.18)[i])),.0004,.4),0,-7); x=norm(rec(DG+'static.flac',.05,.55,(1.,.9)[i])); put(m,shape(x,np.exp(-tm(len(x))/.16)),.004,-5); put(m,im('Glass_medium',i+1,0,.4,.6),.004,-10)
    put(m,shape(buzz(n,g,(120,96)[i],(88,74)[i],.4,.55,700,9000),np.exp(-t/.2)*(.35+.65*(np.sin(2*np.pi*23*t+i)>-.2))),.002,3)
    for q in range(9): at=.05+.6*(q/9)**1.2+g.uniform(0,.035); put(m,crack(g,g.uniform(.0012,.004),g.uniform(900,2600)),at,-4-1.1*q+g.uniform(-3,2),g.uniform(-.5,.5)); k=int(g.uniform(.012,.04)*R); put(m,ends(norm(buzz(k,g,g.uniform(90,180),80,.2,.6,1200,9500)),.0005,.004),at+.004,-6-1.1*q,g.uniform(-.5,.5))
    return ends(wet(m,small,-13)[:n],.0004,.3)
def step_(i):      # a heavy foot in metal: weight, plate on a hard floor, the plates above it settle, and the joint that lifts it again
    g=g_(5060+i); n=int(.46*R); m=np.zeros((n,2)); p=(1.,.93,1.06,.97,1.02)[i]; short=lambda x,k: shape(x,np.exp(-tm(len(x))/k))
    put(m,ends(norm(rec(OG+f'ground_slam-{(4,1,4,1,4)[i]}.mp3',.028,.4,.8*p)),.0004,.2),0,-2); put(m,short(ends(norm(rec(CM+'big.flac',0,.4,.92*p)),.0004,.25),.11),0,-4); put(m,short(im('Metal_heavy',i,0,.34,.58*p),.07),0,-6); put(m,short(ends(norm(rec(SF+f'impactMetal_00{i}.mp3',0,.36,.72*p)),.0004,.2),.09),0,-7)
    put(m,im('Soft_heavy',i,0,.3,.7*p),0,-2); put(m,hp(norm(rec(IM+f'footstep_concrete_00{i}.mp3',0,None,.7)),1300),0,-8)
    put(m,ends(hp(norm(rec(OG+f'chain-{(2,4,3,2,4)[i]}.mp3',.01,.24,g.uniform(.75,.95))),700),.002,.12),.05+.02*g.random(),-9,.2); k=int(.15*R); u=np.arange(k)/k; put(m,shape(wide(hum(k,(210+190*u**.7)*p,[(1,1),(2,.5),(3,.7),(5,.4),(7,.25)],2.2)),np.sin(np.pi*u)**.7),.17,-19)
    m=tilt(m,[-10,-5,-3.5,-6.5,-7.5,-13,-22],head=.2); return ends(wet(m,small,-14)[:n],.0006,.14)
def winds(i):      # the blade slides out and heats up: .85 s to shoot
    g=g_(5080+i); n=int(1.02*R); t=tm(n); u=np.minimum(1,t/.84); m=np.zeros((n,2)); put(m,norm(rec(RP+f'drawKnife{(1,2)[i]}.mp3',0,None,(.62,.7)[i])),.02,-2); put(m,norm(rec(ME+'ratchet-heavy.flac',0,.5,(1.05,.95)[i])),.0,-9)
    e=(.08+.92*u**1.8)*np.where(t<.84,1,np.exp(-(t-.84)/.035)); h=hum(n,(98,104)[i]*2**(1.35*u**1.4),[(1,1),(2,.7),(3,.6),(5,.4),(8,.3)],2.4); put(m,shape(wide(h),e*(1+.5*np.sin(2*np.pi*np.cumsum(14+22*u)/R))),0,-11); put(m,shape(buzz(n,g,60,330,.4,.45,700,8000),e**1.5),0,-2); x=norm(rec(RP+f'drawKnife{(3,1)[i]}.mp3',.02,None,.42)); put(m,ends(x,.1,.2),.2,-8)
    y=norm(rattle(throat(fit(norm(bent(V('roar',(4,5)[i]),.8,1.05)),n)[:,0],1.1),g,31,.7)); put(m,wide(ends(y,.05,.1)),.10,-3); return ends(wet(m,small,-13)[:n],.004,.08)
def rushes(i):      # a run of three steps' length in half a second
    g=g_(5100+i); n=int(.75*R); m=np.zeros((n,2)); put(m,norm(rec(WH+'medium-hard.flac',0,None,(.86,.78)[i])),0,0); put(m,shape(norm(lp(hp(noise(n,g,True),60),420,2)),np.sin(np.pi*np.minimum(1,tm(n)/.62))**1.5),0,1); put(m,ends(lp(norm(fit(bent(V('roar',(4,5)[i]),.62,.5),n)),1800),.03,.2),.02,-5)
    for q in range(4): put(m,im('Plate_heavy',q+i,0,.2,g.uniform(.7,.85)),.04+.125*q,-5+1.5*q); put(m,norm(rec(IM+f'footstep_concrete_00{(q+i)%5}.mp3',0,None,.62)),.04+.125*q,-1+1.5*q)
    m=tilt(m,[-9,-4,-4.5,-7,-11,-16,-26],head=.6); return ends(wet(m,small,-13)[:n],.004,.25)
def slash(i):      # the blade goes by: air, and steel that rings after it
    g=g_(5120+i); n=int(.55*R); t=tm(n); m=np.zeros((n,2)); a=fit(norm(rec(SW+'hard.flac',0,None,(.78,.9,.68)[i])),n); put(m,a,0,0); put(m,norm(rec(WH+'fast-hard.flac',0,None,(1.,1.12,.9)[i])),0,-1); put(m,norm(rec(WH+'medium-hard.flac',.08,None,(1.2,1.35,1.1)[i])),0,-4); f=(2150,2480,1890)[i]; r=damp([f,f*1.47,f*2.09,f*2.76],[.10,.075,.05,.03],[1,.7,.6,.35],n)*np.minimum(1,t/.02); put(m,wide(r),.05,-25)
    put(m,shape(buzz(n,g,300,180,.1,.3,1500,9000),np.sin(np.pi*np.minimum(1,t/.2))),.0,-9); return ends(wet(m,small,-12)[:n],.001,.2)
def cut_(i):      # through your vest: a blow, cloth and a hot edge
    g=g_(5140+i); n=int(.6*R); m=np.zeros((n,2)); put(m,norm(rec(RP+f'knifeSlice{("","2","")[i]}.mp3',0,None,(.8,.86,.68)[i])),0,-2); put(m,im('Punch_heavy',i,0,.3,.72),.012,1); put(m,im('Punch_heavy',i+1,0,.3,.95),.016,-1); put(m,norm(rec(OG+f'ground_slam-{(3,1,3)[i]}.mp3',(0,.028,0)[i],None,(1.,1.1,.85)[i])),.012,-2); put(m,push(.26,120,42,.04,.06,2.4),.01,2); put(m,push(.2,260,95,.03,.05,3.),.01,-1); put(m,ends(sizzle(.1+.3*i,.3,1.1),.002,.2),.02,-9); m=tilt(m,[-7,-3.5,-4.5,-8,-11,-16,-23],head=.2); return ends(wet(m,small,-15)[:n],.0004,.2)
# which voices, how fast each starts and ends, how loud, how much it rattles and how fast, the drive; then the helmet. Found by a search for what a sound recogniser is surest to call a roar, heard through a phone's speaker
ROARS=[([('roar',2,.637,.523,0,.166,25.2,2.29),('roar',3,1.071,.66,-3.9,.4,50.6,1.47)],.00547,.32,689,5642),([('roar',2,.624,.509,.43,.206,29.9,2.94),('roar',3,1.084,.701,-3.7,.4,57.5,1.61)],.00547,.372,728,5399)]
def call(i):      # the leader wakes the others: a roar through a helmet, with the room behind it
    v,tube,comb,f,seed=ROARS[i]; g=g_(seed); n=int(2.4*R); x=0; d=int(tube*R)
    for k,j,a,b,l,deep,fast,drive in v: x=x+norm(rattle(sat(norm(fit(bent(V(k,j),a,b,.8),n)[:,0]),drive),g,fast,deep))*db(l)
    c=x.copy()
    for q in range(1,4): c[q*d:]+=x[:-q*d]*comb**q
    m=squash(wide(norm(bell(bell(hp(c,90),f,4,1.4),f*2.7,5,1.6))),-16,3,.004,.12,3); m=tilt(m,[-20,-8,-4.5,-4,-7.5,-13,-24],head=1.); return ends(wet(m,crypt,-10)[:n],.004,.8)
def fails(i):      # the end of it: everything in the suit runs down
    g=g_(5180+i); n=int(1.45*R); t=tm(n); m=np.zeros((n,2)); put(m,norm(rec(DG+'power-down.flac',0,None,(.72,.62)[i])),0,-5); f=(620,540)[i]*2**(-2.6*(t/1.3)**1.2)+30; put(m,shape(wide(hum(n,f,[(1,1),(2,.6),(3,.5),(4,.3),(6,.2)],2.)),np.minimum(1,t/.02)*np.exp(-t/.55)*(1+.3*np.sin(2*np.pi*(17-9*t)*t))),0,-5); put(m,shape(buzz(n,g,260,40,.35,.5,900,9000),np.exp(-t/.4)),0,-4); q=0.
    while q<.8: put(m,crack(g,.002,1000)[:int(.014*R)],q,-4-9*q+g.uniform(-3,2),g.uniform(-.5,.5)); q+=g.exponential(.03+.1*q)
    y=norm(rattle(lp(sat(norm(fit(bent(V('roar',(3,2)[i]),.56,.34),n)[:,0]),2.),1500),g,21,.5)); put(m,wide(ends(y,.02,.5)),.05,-5); put(m,shape(norm(gas(n,g,300,4200,.05,.4)),np.exp(-t/.6)),.3,-13); put(m,push(.35,120,42,.05,.08),0,-4); return ends(wet(m,small,-11)[:n],.0006,.5)
def falls(i):      # all that metal on the floor
    g=g_(5200+i); n=int(1.25*R); m=np.zeros((n,2)); put(m,norm(rec(OG+f'ground_slam-{(1,3)[i]}.mp3',(.028,0)[i],None,(.72,.62)[i])),0,0); put(m,im('Soft_heavy',i,0,None,.55),0,-4); put(m,push(.3,88,38,.04,.07),0,-6); put(m,ends(hp(norm(rec(OG+f'chain-{(3,2)[i]}.mp3',.01,.6,.75)),700),.004,.2),.06,-9); t=0.
    for q in range(9): put(m,hp(im(('Plate_heavy','Metal_heavy','Metal_medium')[q%3],q+i,0,None,g.uniform(.55,.8)+.03*q),150),t,-3-2.2*q+g.uniform(-2,1),g.uniform(-.4,.4)); t+=g.uniform(.03,.075)*(1+.25*q)
    put(m,norm(rec(IM+f'footstep_concrete_00{i}.mp3',0,None,.5)),0,0); put(m,ends(norm(rec(CM+'big.flac',0,1.1,(.8,.72)[i])),.0006,.6),.004,-3); put(m,norm(rec(OG+f'ground_slam-{(4,1)[i]}.mp3',(.028,.028)[i],None,.6)),.17,-3); m=tilt(m,[-9,-4,-4,-7,-11,-17,-27],head=.5); return ends(wet(m,wood,-11)[:n],.0006,.4)
# ---- the splitter
def rolls(sec=2.4):      # an iron ball on a hard floor: a rumble with the ridges of its shell in it. Goes round and round
    g=g_(5300); L=int(.4*R); n=int(sec*R); N2=n+L; t=tm(N2); turn=2.5; w=2*np.pi*turn*t; am=.7+.16*np.sin(w)+.12*np.sin(w*6)+.1*np.sin(w*2+1)+.2*lp(g.standard_normal(N2)*20,9,1); x=noise(N2,g,True); r=norm(lp(hp(x,55),190,2))*1.0+norm(bell(bell(bp(x,190,1500,1),410,9,3.),760,7,4.))*.55; m=shape(r,np.maximum(.08,am)); k=0
    while k/(turn*6)<N2/R: put(m,lp(hp(im('Metal_light',int(g.integers(5)),0,.12,g.uniform(.42,.56)),220),4200),max(0,k/(turn*6)+g.uniform(-.004,.004)),-21+g.uniform(-6,3),g.uniform(-.2,.2)); k+=1
    e=norm(fit(rec(SF+'engineCircular_002.mp3',.4,N2/R*.62+.1,.62),N2)); m+=lp(e,1500)*db(-13); m=tilt(m,[-13,-5,-3.5,-6,-13,-20,-30],head=2.); return loop(m,n,L)
def jaws(i):      # the shell comes apart and the core glows: a ratchet, a catch, and heat
    g=g_(5320+i); n=int(.85*R); t=tm(n); m=np.zeros((n,2)); put(m,norm(rec(ME+'lock-heavy.flac',0,None,(.82,.92)[i])),0,-2); put(m,norm(rec(ME+'ratchet-heavy.flac',0,None,(.72,.8)[i])),.05,-1); put(m,norm(rec(SF+f'doorOpen_00{i}.mp3',0,None,(.8,.9)[i])),.03,-7); put(m,norm(rec(ME+'latch-heavy.flac',0,None,.7)),.5,0); put(m,push(.16,130,60,.02,.03),.5,-5)
    u=np.minimum(1,t/.5); put(m,shape(wide(hum(n,(128,140)[i]*2**(.8*u),[(1,1),(2,.7),(3,.5),(4,.4),(7,.25)],2.4)),u**2*np.exp(-np.maximum(0,t-.55)/.09)),0,-9); put(m,shape(bp(noise(n,g,True),1200,7000,1)*4,u**2*np.exp(-np.maximum(0,t-.5)/.08)),.0,-15); return ends(wet(m,small,-13)[:n],.0006,.25)
def leaps(i):      # let go like a spring
    g=g_(5340+i); n=int(.6*R); m=np.zeros((n,2)); put(m,im('Metal_heavy',i,0,None,.8),0,0); put(m,norm(gas(n,g,700,8000,.004,.07)),.004,-4); put(m,ends(norm(rec(OG+f'spring-{(1,5)[i]}.mp3',0,.5,(1.1,.8)[i])),.0006,.2),0,-6); put(m,norm(rec(WH+'fast-hard.flac',0,None,(.8,.9)[i])),.03,-2); k=int(.3*R); put(m,wide(ends(damp([310,622,1010,1540],[.07,.05,.03,.02],[1,.7,.5,.3],k)*(1+.6*np.sin(2*np.pi*26*tm(k))),.001,.1)),.002,-8); put(m,push(.2,70,190,.05,.06),0,-5); return ends(wet(m,small,-13)[:n],.0004,.25)
def thunks(i):      # its whole weight on the floor or against a cupboard
    g=g_(5360+i); n=int(.5*R); m=np.zeros((n,2)); put(m,im('Metal_heavy',i,0,None,(.62,.7,.56,.66)[i]),0,0); put(m,lp(norm(rec(OG+f'ground_slam-{(1,3,1,3)[i]}.mp3',(.028,0,.028,0)[i],None,(.95,.9,.82,.8)[i])),4200),0,-1); put(m,im('Soft_heavy',i,0,None,.6),0,-1); put(m,im('Plate_heavy',i+1,0,.3,.56),.002,-4); put(m,push(.24,110,44,.03,.05,2.),0,-1); f=g.uniform(250,300); put(m,wide(damp([f,f*2.3,f*3.7],[.05,.03,.015],[1,.5,.3],int(.25*R))),0,-13); m=tilt(m,[-9,-4,-4,-7,-12,-19,-30],head=.2); return ends(wet(m,wood,-12)[:n],.0004,.2)
def splits(i):      # one becomes three: the core cracks, the shell flies off, three small motors start
    g=g_(5380+i); n=int(1.35*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.006,350),0,2); put(m,push(.4,165,45,.035,.07,3.),0,1); put(m,push(.35,310,120,.03,.06,3.),0,-2); put(m,norm(rec(CM+'big.flac',0,1.2,(1.35,1.5)[i])),0,-4); put(m,norm(rec(OG+f'ground_slam-{(5,2)[i]}.mp3',0,None,.8)),0,0); put(m,ends(norm(rec(OG+f'clang-{(1,3)[i]}.mp3',0,.7,1.2)),.0005,.4),.004,-7); put(m,shape(wide(lp(hp(noise(n,g,True),180),3800))*4,np.exp(-t/.09)),.001,-3)
    for q in range(6): put(m,im(('Plate_heavy','Metal_heavy')[q%2],q+i,0,None,g.uniform(.8,1.25)),.05+.06*q+g.uniform(0,.05),-5-2.5*q,g.uniform(-.7,.7))
    for q in range(3):      # each a little higher than the last
        k=int(.34*R); u=np.minimum(1,tm(k)/.22); f=(190+62*q+20*i)*2**(1.2*u); put(m,ends(wide(bp(hum(k,f,[(1,1),(2,.8),(3,.6),(5,.4)],2.6)*(1+.5*np.sign(np.sin(2*np.pi*(26+9*q)*tm(k)))),200,4200,1)),.01,.12),.34+.17*q,-8,(-.7,.7,0)[q]); put(m,im('Plate_light',q+i,0,.2,.8),.34+.17*q,-9,(-.7,.7,0)[q])
    m=tilt(m,[-8,-5,-5,-6.5,-8.5,-12,-18],head=.4); return ends(wet(m,wood,-12)[:n],.0004,.45)
# ---- the dark
def ping():      # the radar looks round once: low and round, darker as it dies away
    n=int(1.9*R); t=tm(n); f=784*(1+.012*np.exp(-t/.03)); w=2*np.pi*np.cumsum(f)/R; x=np.sin(w)*np.exp(-t/.21)+.42*np.sin(1.5*w)*np.exp(-t/.10)+.25*np.sin(3*w)*np.exp(-t/.05)+.12*np.sin(5.02*w)*np.exp(-t/.025); m=shape(wide(x),np.minimum(1,t/.003)); m=m+wide(ends(bp(noise(n,g_(5400)),500,2600,1)*np.exp(-t/.05),.002,.1))*.5; k=wet(m,crypt,-1)[:n]; q=np.minimum(1,t/.8)[:,None]; return ends(lp(k,3600,1)*(1-q)+lp(k,900,1)*q,.002,.9)
def flick(i):      # a lamp that can't hold
    g=g_(5420+i); n=int(.55*R); t=tm(n); on=np.zeros(n); q=0.
    while q<.42: a=int(q*R); b=int((q+g.uniform(.02,.07))*R); on[a:b]=1; q=b/R+g.uniform(.015,.05)
    on=lp(on,400,1); h=hum(n,120,[(1,1),(2,1),(3,.7),(5,.6),(8,.5),(13,.4)],3.); m=shape(wide(bp(h,200,6500,1)),on*np.exp(-t/.5)); put(m,shape(buzz(n,g,240,240,1,.3,1800,11000),on),0,-3); d=np.flatnonzero(np.diff((on>.5).astype(int))>0)
    for a in d: put(m,im('Glass_light',int(g.integers(5)),0,.06,1.5),a/R,-13); put(m,crack(g,.0012,1800)[:int(.01*R)],a/R,-6)
    return ends(m,.0006,.12)
def torch(on):      # the light on the gun: it dies with a sigh, and comes back with a click
    if on: n=int(.3*R); m=np.zeros((n,2)); put(m,norm(rec(ME+'switch-heavy.flac',0,None,.9)),0,0); put(m,shape(wide(hum(n,1500*2**(.6*np.minimum(1,tm(n)/.1)),[(1,1),(2,.3)],1.)),np.exp(-tm(n)/.06)),.012,-15); return ends(wet(m,small,-13)[:n],.0004,.12)
    n=int(.75*R); t=tm(n); m=np.zeros((n,2)); put(m,norm(rec(ME+'switch-heavy.flac',0,None,.7)),0,-3); put(m,shape(wide(hum(n,170+900*np.exp(-t/.14),[(1,1),(2,.5),(3,.4)],1.6)),np.exp(-t/.2)*(.75+.25*np.sign(np.sin(2*np.pi*23*t)))),.0,-4); put(m,push(.3,90,40,.06,.08),.0,-5); return ends(lp(wet(m,small,-12)[:n],5200),.0006,.3)
def gloom(sec=10.):      # goes round and round under it all: a low chord that never settles, air in a pipe, metal that gives somewhere far off
    n=int(sec*R); L=int(1.2*R); N2=n+L; t=tm(N2); g=g_(5460); k=lambda f: round(f*sec)/sec; a=np.zeros((N2,2))
    for f,l,s,q in ((55,0,.1,0),(110,-5,.2,1),(116.5,-9,.1,2),(164.8,-13,.3,3),(220,-15,.2,4),(311.1,-21,.1,5)):
        for c,dt in ((0,-.0021),(1,.0021)): a[:,c]+=np.sin(2*np.pi*k(f*(1+dt))*t+q)*(.6+.4*np.sin(2*np.pi*k(s)*t+q*1.3+c))*db(l)
    a=norm(sat(norm(a),1.5)); w=noise(N2,g,True); w=norm(bell(bell(bp(w,120,900,1),310,10,6.),470,8,7.)); m=a*db(-1)+shape(w,.4+.6*np.sin(2*np.pi*k(.1)*t+1)**2)*db(-9)
    for at,p,l,s in ((1.6,.30,-9,-.6),(5.2,.24,-7,.6),(8.0,.36,-12,.1)): x=fit(norm(rec(RP+('creak1.mp3' if s<0 else 'creak2.mp3'),0,None,p)),int(3.*R)); x=ends(lp(x,900),.1,.8); put(m,wet(x,crypt,-1),at,l,s)
    return loop(m,n,L)
FAR=[f'click{i}' for i in range(4)]+[f'cloakon{i}' for i in range(2)]+[f'cloakoff{i}' for i in range(2)]+[f'mstep{i}' for i in range(5)]+[f'{k}{i}' for k in ('windup','dash','fail','clatter','call','jaw','spring','split') for i in range(2)]+[f'slash{i}' for i in range(3)]+[f'thunk{i}' for i in range(4)]+['roll']      # these come from a place in the room and need one channel only
def all_dark():
    for i in range(4): out(f'click{i}',clicks(i),-15); out(f'thunk{i}',thunks(i),-11.5)
    for i in range(5): out(f'mstep{i}',step_(i),-14)
    for i in range(3): out(f'slash{i}',slash(i),-10.5); out(f'cut{i}',cut_(i),-9.5)
    for i in range(2): out(f'cloakon{i}',hides(i),-16); out(f'cloakoff{i}',shows(i),-11.5); out(f'windup{i}',winds(i),-12); out(f'dash{i}',rushes(i),-11); out(f'fail{i}',fails(i),-12.5); out(f'clatter{i}',falls(i),-11.5); out(f'call{i}',call(i),-9.5); out(f'jaw{i}',jaws(i),-12.5); out(f'spring{i}',leaps(i),-11); out(f'split{i}',splits(i),-8.5); out(f'flick{i}',flick(i),-19)
    out('roll',rolls(),-17); out('ping',ping(),-20); out('torchoff',torch(0),-16); out('torchon',torch(1),-18); out('gloom',gloom(),-24)
if __name__=='__main__':
    import pack; pack.LOOPS|={'roll','gloom'}; all_dark(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds5','4',mono=FAR)
