# Level 2: walls bursting open, the new enemies, the lights going out, and the scan of the room.
from sounds import *; from rotor import loop; from drones import hall, FAR, blastwave
O_=OG; T=F+'mechanical/mechanical-'; big=room(1.1,41,1.9,4600)
def bits(m,g,names,cnt,t0,t1,gain,pitch,spread=.8,skew=1.5,long=.3):      # many small pieces falling
    for k in range(cnt): u=g.random(); put(m,ends(norm(rec(IM+f'{g.choice(names)}_00{g.integers(5)}.mp3',0,long,g.uniform(*pitch))),.001,.08),t0+u**skew*(t1-t0),gain-9*g.random()-5*u,g.uniform(-spread,spread))
def crackle(n,g,cnt,t0,t1,edge=2400): 
    z=np.zeros(n)
    for q in range(cnt): a=int((t0+g.random()**1.6*(t1-t0))*R); l=int(g.uniform(.0008,.005)*R); z[a:a+l]+=noise(l,g)[:len(z[a:a+l])]*g.uniform(.3,1.6)
    return hp(z,edge)
def servo(sec,p0,p1,bend=1.,which=1,at=.25):      # a real electric motor whose pitch is bent
    x=norm(mono(rec(OG+f'drill-{which}.mp3',at))); n=int(sec*R); p=p0+(p1-p0)*(np.arange(n)/n)**bend; i=np.cumsum(p); i=np.minimum(i,len(x)-2); k=i.astype(int); y=x[k]*(1-(i-k))+x[k+1]*(i-k); return ends(y*(i<len(x)-3),.006,.04)
# ---- the walls
def thump(i):      # something heavy against the other side
    g=np.random.default_rng(900+i); n=int(1.15*R); m=np.zeros((n,2)); k=int(.5*R); put(m,sat(sweep(k,104-7*i,44,.06)*fall(k,.09,.02),2.),0,-4); put(m,norm(lp(rec(OG+f'ground_slam-{1+i%5}.mp3',.003,.4,.6),2600)),0,-1); put(m,norm(rec(IM+f'impactWood_heavy_00{i%5}.mp3',0,.5,.62)),.001,-3); put(m,norm(rec(IM+f'impactSoft_heavy_00{i%5}.mp3',0,.5,.6)),.0,-4); put(m,norm(rec(IM+f'impactMining_00{(i+2)%5}.mp3',0,.5,.6)),.004,-8)
    bits(m,g,['impactGeneric_light','impactMining'],10,.07,.85,-19,(1.,1.9)); put(m,lp(crackle(n,g,40,.03,.7,1500),7000),0,-15); d=bp(noise(n,g,True),1200,6500,1); put(m,shape(d,np.minimum(1,tm(n)/.06)*np.exp(-tm(n)/.2)),0,-24); return ends(bell(wet(m,hall,-9)[:n],330,-3,1.),.0004,.35)
def breach(i):      # and through it
    g=np.random.default_rng(950+i); sec=2.9; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); f,at,p=FAR[[1,3][i%2]]; b=norm(rec(f,r.start(f,at,0)-.002,sec,p*.74)); put(m,mould(b,[(0,0),(.05,-1),(.2,-5),(.55,-11),(1.1,-18),(2.,-30),(sec,-46)],12,.03),0,1)
    x=norm(rec(SF+f'explosionCrunch_00{[4,3][i%2]}.mp3',0,1.6,.8)); put(m,mould(x,[(0,0),(.1,-3),(.4,-9),(1.,-18),(1.6,-34)],12,.03),.004,-5); k=int(.9*R); put(m,sat(sweep(k,88,34,.11)*fall(k,.17,.04),2.2),.002,-7); put(m,lp(norm(rec(OG+f'car_crash-{1+i%2}.mp3',0,1.4,.6)),5200),.012,-11); put(m,norm(rec(OG+'ground_slam-5.mp3',.003,.4,.5)),0,-5)
    for q in range(20): put(m,ends(norm(rec(IM+f'impactMining_00{g.integers(5)}.mp3',0,.5,g.uniform(.42,.8))),.001,.1),.08+g.random()**1.2*1.6,-9-8*g.random(),g.uniform(-.85,.85))
    bits(m,g,['impactMining','impactGeneric_light','impactPlank_medium','impactSoft_medium'],36,.14,2.4,-14,(.6,1.4)); put(m,lp(crackle(n,g,120,.02,2.,1500),6500),0,-17); x=noise(n,g,True); edge=260+3600*np.exp(-t/.3)+800*np.exp(-t/1.1); put(m,shape(moving_lp(x,edge),np.minimum(1,t/.02)*(np.exp(-t/.34)+.18*np.exp(-t/1.)) ),0,-8)
    m=squash(wet(m,big,-12)[:n],-14,1.9,.004,.14,1); return ends(lp(tilt(m,[-6,-5,-6,-7.5,-11.5,-18,-30],k=.7),11000,1),.0004,.8)
def brick(i):
    g=np.random.default_rng(970+i); n=int(.42*R); m=np.zeros((n,2)); p=g.uniform(.5,.72); put(m,lp(norm(rec(IM+f'impactMining_00{i%5}.mp3',0,.4,p)),5200),0,0); put(m,norm(rec(IM+f'footstep_concrete_00{(i*2)%5}.mp3',0,.3,p)),0,-2); put(m,norm(rec(IM+f'impactSoft_heavy_00{i%5}.mp3',0,.3,p*1.3)),0,-3); k=int(.12*R); put(m,sat(sweep(k,230*p,84,.02)*fall(k,.03),2),0,-6); put(m,lp(norm(rec(IM+f'impactMining_00{(i+3)%5}.mp3',0,.2,p*1.5)),6000),g.uniform(.09,.16),-10-4*g.random()); put(m,lp(crackle(n,g,10,.01,.25,1500),7000),0,-21); return ends(wet(m,small,-11)[:n],.0004,.15)
# ---- the darts: small fast blades, and a scream as they come down on you
def whine(i):      # its motors flat out, higher and louder as it comes
    g=np.random.default_rng(1000+i); sec=1.05; n=int(sec*R); t=tm(n)/sec; p=[1.,1.1][i%2]; a=norm(servo(sec,1.05*p,2.35*p,1.5,1,.1)); b=norm(servo(sec,.8*p,1.75*p,1.6,3,.2)); f=(215+330*t**1.6)*p; ph=2*np.pi*np.cumsum(f*(1+.01*np.interp(tm(n),np.arange(0,sec+.1,.03),g.standard_normal(int(sec/.03)+4)[:len(np.arange(0,sec+.1,.03))])))/R; buzz=sat(sum(np.cos(h*ph+h*h)*h**-.9 for h in range(1,16))*.4,1.8)
    y=wide(lp(a*.6+b*.55+buzz*.5,6500)); air=shape(bp(noise(n,g,True),400,5200,1),t**2.2*1.5); e=(.18+.82*t**1.3); k=int(.06*R); e[-k:]*=np.linspace(1,0,k); return ends(wet(shape(bell(y,1400,3,.9)+air,e),small,-11)[:n],.012,.03)
# ---- the crawlers: steel feet and little motors
def step_(g,p=1.): x=norm(rec(IM+f"{g.choice(['impactPlate_light','impactMetal_light','impactTin_medium'])}_00{g.integers(5)}.mp3",0,.16,g.uniform(1.25,1.9)*p)); y=norm(rec(IM+f'footstep_concrete_00{g.integers(5)}.mp3',0,.14,g.uniform(1.3,1.7)*p)); k=min(len(x),len(y)); return ends(x[:k]*.7+y[:k]*.8,.0005,.05)
def legs(sec=2.):      # looped
    g=np.random.default_rng(1100); n=int(sec*R); m=np.zeros((n*2,2)); cnt=26
    for k in range(cnt*2-3): j=k%cnt; q=np.random.default_rng(1110+j); at=(k+q.uniform(-.22,.22)+.3)*sec/cnt; put(m,step_(q),max(0,at),-1-5*q.random()-(3 if j%3 else 0),q.uniform(-.4,.4))
    m=m[n:2*n]; s=np.zeros(n); per=round(9*sec)/sec; t=tm(n); f=310+70*np.sin(2*np.pi*per*t)+40*np.sin(2*np.pi*round(3.5*sec)/sec*t); ph=np.cumsum(f-f.mean()+round(f.mean()*sec)/sec)*2*np.pi/R; s=np.sin(ph+1.6*np.sin(2*ph))*(.5+.5*np.sin(2*np.pi*per*t+1)); return hp(m,240)+wide(bp(s,260,3400,1))*.13
def land(i):
    g=np.random.default_rng(1200+i); n=int(.6*R); m=np.zeros((n,2)); k=int(.3*R); put(m,sat(sweep(k,150,58,.03)*fall(k,.05,.01),2.2),0,-3); put(m,lp(norm(rec(IM+f'impactPlate_heavy_00{i%5}.mp3',0,.45,.95)),6500),0,-3); put(m,norm(rec(IM+f'impactMetal_heavy_00{(i+1)%5}.mp3',0,.4,1.1)),.002,-8); put(m,norm(rec(IM+f'footstep_concrete_00{i%5}.mp3',0,.3,.7)),.0,-4)
    for q,at in enumerate((.0,.024,.05,.08,.12)): put(m,step_(g,.85),at+g.uniform(0,.01),-6-1.5*q,g.uniform(-.5,.5))
    put(m,norm(servo(.2,1.5,.8,.8,2,.1)),.06,-19); return ends(wet(m,small,-10)[:n],.0004,.2)
def jump(i):
    g=np.random.default_rng(1240+i); n=int(.5*R); m=np.zeros((n,2)); put(m,lp(norm(rec(IM+f'impactPlate_medium_00{i}.mp3',0,.3,.8)),5000),0,-3); put(m,step_(g,.8),0,-4); put(m,norm(rec(T+'ratchet-heavy.flac',0,.28,1.5)),0,-7); put(m,norm(servo(.26,.9,2.1,.7,1,.3)),.0,-9); k=int(.45*R); a=noise(k,g,True); put(m,shape(bp(a,350,3000,1),np.sin(np.pi*np.minimum(1,tm(k)/.38))**2),.03,-5); put(m,lp(norm(rec(OG+f'hiss-{2+i%3}.mp3',.02,.3,.9)),5000),0,-13); return ends(wet(m,small,-12)[:n],.0008,.15)
def hiss(i):      # crouching: about to spring at you
    g=np.random.default_rng(1260+i); sec=1.; n=int(sec*R); t=tm(n)/sec; m=np.zeros((n,2)); put(m,shape(norm(servo(sec,.7,1.9,1.8,1,.1)),.25+.75*t),0,-5); put(m,shape(norm(servo(sec,.5,1.25,1.8,3,.3)),.2+.8*t),0,-8); a=bp(noise(n,g,True),1300,5200,1); put(m,shape(a,(.1+.9*t**1.6)),0,-10); at=.02
    while at<sec-.03: put(m,ends(norm(rec(T+'latch-heavy.flac',0,.07,g.uniform(1.2,1.4))),.0004,.02),at,-10+7*at,g.uniform(-.3,.3)); at+=.13-.09*at/sec
    e=np.ones(n); k=int(.03*R); e[-k:]=np.linspace(1,0,k); return ends(lp(wet(shape(m,e),small,-12)[:n],7500,1),.01,.02)
def scurry(i):      # quick steel feet, and a chirp from its motors
    g=np.random.default_rng(1280+i); n=int(.6*R); m=np.zeros((n,2)); at=0.
    for k in range(9): put(m,step_(g,.95),at,-2-5*abs(k-4)/4,g.uniform(-.4,.4)); at+=g.uniform(.03,.05)
    put(m,norm(servo(.16,1.3,1.9,1.,2,.1)),.0,-13); put(m,norm(servo(.18,1.7,1.2,1.,1,.4)),.2,-14); return ends(wet(m,small,-10)[:n],.0005,.15)
# ---- the gunship
def gunburst(i):      # its guns: slower and heavier than the rifle
    g=np.random.default_rng(1300+i); n=int(.7*R); m=np.zeros((n,2)); x=shot(i); p=[.74,.7,.78][i%3]; t=np.arange(0,len(x)-1,p); k=t.astype(int); x=x[k]*(1-(t-k))[:,None]+x[np.minimum(k+1,len(x)-1)]*(t-k)[:,None]; put(m,x,0,0); s=[(P+'AK-47/C_28P.wav',.6),(P+'AK-47/C_28P.wav',3.27),(P+'AK-47/C_28P.wav',6.02)][i%3]; b=norm(rec(s[0],r.start(s[0],s[1],0)-.0003,.6,.66)); put(m,mould(b,[(0,0),(.03,-5),(.1,-13),(.3,-24),(.6,-44)],12),0,-3); k=int(.3*R); put(m,sat(sweep(k,150,46,.04)*fall(k,.07,.02),2.),.001,-5); return ends(tilt(m,[-8,-5,-5.5,-7,-11,-16.5,-27],k=.6),.0003,.25)
def launch(i):
    g=np.random.default_rng(1340+i); sec=1.2; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); x=norm(rec(SF+f'thrusterFire_00{i%2}.mp3',.4,sec,1.25)); put(m,shape(x,np.minimum(1,t/.006)*(np.exp(-t/.28)+.12)),0,-1); k=int(.3*R); put(m,sat(sweep(k,240,62,.03)*fall(k,.05,.01),2.2),0,-4); a=noise(n,g,True); put(m,shape(moving_lp(a,1200+7500*np.exp(-t/.16)),np.minimum(1,t/.008)*np.exp(-t/.3)),0,-2); put(m,ends(norm(rec(T+'lock-heavy.flac',0,.3,1.2)),.001,.1),0,-9); put(m,crackle(n,g,40,.02,.8,1500),0,-12); return ends(wet(m,hall,-10)[:n],.0008,.45)
def rush(sec=1.5):      # a rocket under way, looped
    x=norm(rec(SF+'thrusterFire_002.mp3',.5,sec+.4,1.5)); n=int(sec*R); k=int(.35*R); y=x[:n].copy(); w=np.linspace(0,1,k)[:,None]; y[:k]=y[:k]*np.sqrt(w)+x[n:n+k]*np.sqrt(1-w); g=np.random.default_rng(8); t=tm(n); f=round(172*sec)/sec; ph=2*np.pi*f*t; b=np.sin(ph+1.5*np.sin(ph*2))*(.6+.4*np.sin(2*np.pi*round(24*sec)/sec*t)); return hp(y,300,1)*1.+wide(b)*.16
def ship(sec=4.):      # four big ducted rotors and a turbine under them, looped
    a=loop(sec,54.,5,spread=.05,wobble=.008,whine=.12,wash=.85,grit=2.4,top=70,tone=.8,body=((62,6,1.),(130,5,1.),(320,4,1.),(900,3,1.)),noise_band=(180,5200)); x=norm(rec(SF+'spaceEngineLow_002.mp3',.2,sec+.6,1.)); n=int(sec*R); k=int(.5*R); y=x[:n].copy(); w=np.linspace(0,1,k)[:,None]; y[:k]=y[:k]*np.sqrt(w)+x[n:n+k]*np.sqrt(1-w); t=tm(n); f=round(1240*sec)/sec; tur=np.sin(2*np.pi*f*t+3*np.sin(2*np.pi*round(.5*sec)/sec*t))*.5+np.sin(2*np.pi*round(1862*sec)/sec*t+2*np.sin(2*np.pi*round(.75*sec)/sec*t))*.3; beat=.62+.38*np.clip(np.cos(2*np.pi*round(13.5*sec)/sec*t),-.4,1); return shape(norm(a),beat)*1.+y*.5+wide(tur)*.035
def charge2(sec=2.7):      # the core: a long wind-up that nobody can miss
    n=int(sec*R); t=tm(n)/sec; g=np.random.default_rng(33); f=62*np.exp(1.9*t**1.5); ph=2*np.pi*np.cumsum(f)/R; tr=.55+.45*np.sin(2*np.pi*np.cumsum(5+27*t**2)/R); y=np.sin(ph+1.8*np.sin(ph*1.004)*(.5+t))*.6+np.sin(ph*2.01+1.4*np.sin(ph*.5))*.5+np.sin(ph*4.03+1.2*np.sin(ph))*.3*t; y=sat(y*tr,2.)*(.2+.8*t**1.3); hi=np.sin(2*np.pi*np.cumsum(700+1300*t**2.4)/R)*t**2.5*.07; air=shape(bp(noise(n,g,True),500,5200),t**2*1.1); z=np.zeros(n)
    for q in range(90): a=int((g.random()**.55)*(n-1200)); l=int(g.uniform(.001,.006)*R); z[a:a+l]+=noise(l,g)*g.uniform(.3,1.5)*(a/n)**1.3
    e=np.ones(n); k=int(.05*R); e[-k:]=np.linspace(1,0,k)**.5; return ends(wet(shape(wide(lp(y,3800)+hi+lp(hp(z,1500),7000)*.8)+air,e),hall,-13)[:n],.05,.02)
def blast(i):      # and what comes out of it
    g=np.random.default_rng(1400+i); sec=1.7; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); f=48+2100*np.exp(-t/.05)+420*np.exp(-t/.2); ph=2*np.pi*np.cumsum(f)/R; y=np.sin(ph+2.6*np.sin(ph*.5)*np.exp(-t/.2))+.6*np.sin(ph*1.5+1.5*np.sin(ph)); put(m,sat(y*np.exp(-t/.24),1.8),0,-5); put(m,ends(hp(norm(rec(SF+'laserLarge_003.mp3',0,1.,.5)),120),.001,.3),.004,-6); f0,at,p=FAR[2]; b=norm(rec(f0,r.start(f0,at,0)-.002,sec,.7)); put(m,mould(b,[(0,0),(.04,-2),(.15,-8),(.5,-17),(1.,-27),(sec,-44)],12,.03),0,-3); k=int(.7*R); put(m,sat(sweep(k,120,34,.09)*fall(k,.16,.04),2.2),0,-6); put(m,crackle(n,g,90,.01,1.),0,-13); return ends(tilt(wet(m,big,-13)[:n],[-7,-5,-6,-7,-10,-15,-25],k=.5),.0004,.6)

# ---- the lights, and the scan
def breaker(p=1.): m=np.zeros((int(.5*R),2)); put(m,norm(rec(T+'switch-heavy.flac',0,.12,.62*p)),0,-3); put(m,norm(rec(IM+'impactMetal_heavy_001.mp3',0,.4,.7*p)),.004,-4); put(m,norm(rec(T+'lock-heavy.flac',0,.4,.75*p)),.0,-6); return m
def powerdown():
    n=int(1.9*R); t=tm(n); m=np.zeros((n,2)); g=np.random.default_rng(61); put(m,breaker(),.0,0); k=int(.4*R); put(m,sat(sweep(k,105,40,.06)*fall(k,.09,.02),2.2),0,-3); f=120*np.exp(-t/.95)+14; ph=2*np.pi*np.cumsum(f)/R; h=sum(np.sin(q*ph+q)*q**-.7 for q in range(1,14)); put(m,shape(sat(h*.5,1.6),np.exp(-t/.55)*np.minimum(1,t/.01)),.01,-7); z=crackle(n,g,26,.0,.5,1800); put(m,z,0,-9); put(m,breaker(.8),.33,-9,.5); put(m,breaker(.7),.62,-14,-.6); return ends(wet(m,big,-8)[:n],.0006,.6)
def powerup():
    n=int(1.5*R); t=tm(n); m=np.zeros((n,2)); g=np.random.default_rng(62); put(m,breaker(1.12),0,0); f=30+90*(1-np.exp(-t/.28)); ph=2*np.pi*np.cumsum(f)/R; h=sum(np.sin(q*ph+q*q)*q**-.6 for q in range(1,16)); put(m,shape(sat(h*.5,1.5),np.minimum(1,t/.35)*np.exp(-np.maximum(0,t-.45)/.28)),.02,-10)
    for at,v in ((.09,-9),(.16,-13),(.3,-10),(.36,-14),(.52,-12)): l=int(.07*R); q=tm(l); y=damp([3100,4650,7200,2050],[.012,.01,.006,.018],[.7,.5,.4,.5],l)+np.sign(np.sin(2*np.pi*100*q))*bp(noise(l,g),1200,6000)*.8*np.exp(-q/.03); put(m,ends(y,.0004,.02),at,v,g.uniform(-.6,.6))
    return ends(wet(m,hall,-10)[:n],.0006,.4)
def switch(): m=np.zeros((int(.2*R),2)); put(m,norm(rec(T+'switch-heavy.flac',0,.12,1.05)),0,0); put(m,norm(rec(IM+'impactGeneric_light_002.mp3',0,.1,1.2)),.001,-6); put(m,norm(rec(T+'latch-light.flac',0,.1,.8)),.03,-9); return ends(wet(m,small,-15)[:int(.2*R)],.0004,.08)
def blip(f,l,v=1.,soft=.003): k=int(l*R); t=tm(k); return ends((np.sin(2*np.pi*f*t+.5*np.sin(4*np.pi*f*t)*np.exp(-t/.03))+.18*np.sin(2*np.pi*f*3*t)*np.exp(-t/.02))*np.exp(-t/(l*.42)),soft,l*.3)*v
def scan(): n=int(.42*R); m=np.zeros((n,2)); put(m,blip(1318.5,.2,.8),0); put(m,blip(1760,.24,.55),.075); g=np.random.default_rng(71); t=tm(n); put(m,shape(bp(noise(n,g,True),2200,9000,1),np.sin(np.pi*np.minimum(1,t/.34))**2),0,-19); return ends(wet(m,small,-12)[:n],.002,.12)
def mapped(): 
    n=int(1.5*R); m=np.zeros((n,2)); k=int(.35*R); put(m,sat(sweep(k,130,52,.05)*fall(k,.08,.02),2),.21,-5)
    for at,f,l,v in ((0,880,.16,.6),(.105,1318.5,.16,.65),(.21,1760,.75,.8),(.21,880,.75,.5),(.21,1318.5,.75,.35)): put(m,blip(f,l,v),at)
    return ends(wet(m,big,-15)[:n],.002,.5)
def cleared():      # low and wide: two chords over drums
    big_=room(1.8,31,2.4,4200); n=int(3.4*R); m=np.zeros((n,2)); CH=F+'cinematic-hits/cinematic-'; put(m,norm(rec(CH+'drum-massive.flac',0,3.3,1.)),0,-4); put(m,norm(rec(CH+'drum-big.flac',0,2.,1.)),.62,-5); put(m,lp(norm(rec(CH+'metal-big.flac',0,2.,.8)),2600),.62,-13)
    for at,notes,l,v in ((.0,(98.,146.83,196.,246.94),1.,-7),(.62,(73.42,146.83,220.,293.66,369.99),2.6,-3)):
        for q,f in enumerate(notes): put(m,horn(f,l,.09,2300),at,v-1.2*q,(q%3-1)*.45)
    return ends(wet(m,big_,-8)[:n],.002,.9)
def all_two():
    for i in range(3): out(f'thump{i}',thump(i),-11); out(f'land{i}',land(i),-15); out(f'scurry{i}',scurry(i),-23); out(f'gunburst{i}',gunburst(i),-12.5)
    for i in range(2): out(f'breach{i}',breach(i),-7); out(f'whine{i}',whine(i),-16.5); out(f'jump{i}',jump(i),-18.5); out(f'hiss{i}',hiss(i),-18); out(f'launch{i}',launch(i),-13); out(f'blast{i}',blast(i),-8.5)
    for i in range(6): out(f'brick{i}',brick(i),-17)
    out('buzz',loop(2.,204.,3,spread=.06,wobble=.016,whine=.5,wash=.35,grit=1.4,top=22,tone=1.15,body=((470,5,1.2),(980,4,1.1),(2200,2,1.)),noise_band=(900,5200)),-18.5); out('legs',legs(),-19); out('rush',rush(),-16); out('heavy',ship(),-14)
    out('charge2',charge2(),-13); out('powerdown',powerdown(),-13); out('powerup',powerup(),-15); out('switch',switch(),-20); out('scan',scan(),-23); out('mapped',mapped(),-18); out('cleared',cleared(),-15)
if __name__=='__main__': all_two()
