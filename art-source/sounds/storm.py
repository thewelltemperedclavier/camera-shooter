# The minigun, the gravity gun and the blade gun: six barrels on a motor, a black hole, and saw blades.
from dark import *; from level2 import crackle; from drones import blastwave; from dead import flesh as into_flesh, torn
def grains(x,n,size,g):      # a short steady piece of a recording, laid over itself until it goes round
    k=int(size*R); m=np.zeros((n,2)); w=np.hanning(k)[:,None]; x=wide(x); q=0
    while q<n: a=int(g.integers(0,max(1,len(x)-k))); i=(np.arange(k)+q)%n; m[i]+=x[a:a+k]*w; q+=k//2
    return m
# ---- the minigun
def motor(sec=1.5):      # at full speed, goes round: an electric motor, its gears, and six barrels that come by 18 times a second
    n=int(sec*R); t=tm(n); g=g_(6000); L=int(.2*R); turn=.5+.5*np.cos(2*np.pi*27/sec*t); m=np.zeros((n,2)); put(m,norm(grains(rec(OG+'drill-3.mp3',.08,.6,.78),n,.3,g)),0,0); put(m,norm(grains(lp(rec(OG+'drill-1.mp3',.15,.5,.5),2600),n,.3,g)),0,-2)
    put(m,norm(hum(n,208*np.ones(n),[(1,1.),(2,1.),(3,.8),(4,.5),(5,.4)],2.4))*(.6+.4*turn),0,-9); gear=sum(a*np.sin(2*np.pi*np.round(f*sec)/sec*t+k) for k,(f,a) in enumerate(((1092,1.),(1111,.6),(546,1.),(819,.6)))); put(m,norm(gear)*(.66+.34*turn),0,-17); put(m,shape(norm(loop(bp(noise(n+L,g,True),250,2600,1),n,L)),.25+.75*turn),0,-7)
    for q in range(27): put(m,ends(im('Metal_medium',q,0,.06,g.uniform(.8,.95)),.0005,.03),q*sec/27,-7+g.uniform(-1.5,1.5),g.uniform(-.3,.3))
    return bell(m,2600,-3,.8)
def spool():      # the gears catch, and the weight of six barrels begins to move
    sec=.6; n=int(sec*R); t=tm(n); u=np.minimum(1,t/.45); g=g_(6005); m=np.zeros((n,2)); put(m,norm(rec(ME+'switch-heavy.flac',0,.2,.72)),0,-1); put(m,im('Metal_heavy',1,0,.3,.62),.008,-2); put(m,im('Plate_heavy',2,0,.25,.7),.05,-7); ph=2*np.pi*np.cumsum(60+150*u**1.3)/R
    w=norm(sat(sum(a*np.sin(k*ph+k) for k,a in ((1,1.),(2,1.),(3,.8),(4,.6),(6,.4),(9,.3))),2.4)); put(m,wide(w*(.25+.75*u)*np.exp(-np.maximum(0,t-.4)/.07)),.01,-5); beat=np.cumsum(3+15*u**1.2)/R; last=-1
    for q in range(n):
        if int(beat[q])!=last: last=int(beat[q]); put(m,ends(im('Metal_medium',last,0,.08,.8+.25*u[q]),.0005,.04),q/R,-6,(last%2-.5)*.4)
    return ends(wet(m,small,-15)[:n],.0005,.15)
def one(i,g):      # a single shot: the rifle's, lower and heavier
    x=shot(i%6); p=g.uniform(.84,.9); at=np.arange(0,len(x)-1,p); k=at.astype(int); f=(at-k)[:,None]; x=(x[k]*(1-f)+x[np.minimum(k+1,len(x)-1)]*f)[:int(.55*R)]; m=np.zeros((int(.55*R),2)); put(m,norm(x),0,0); put(m,r.thump(i,g.uniform(150,164),54,.2),.001,-3); put(m,lp(r.growl(i,.16),700),.001,-1); return m*db(g.uniform(-1.,.8))
def hail(count=24,gap=.055):      # 18 shots a second, goes round. Three times over, and the one in the middle is kept, so that every echo is in it
    n=int(count*gap*R); g=g_(6010); S=[one(i,g) for i in range(12)]; m=np.zeros((3*n+R,2)); seq=[int(v) for v in np.concatenate([g.permutation(12),g.permutation(12)])]
    for q in range(3*count): put(m,S[seq[q%count]],q*gap+.0016*np.sin(2.4*(q%count)),(1.5,-1.5,-.8)[q%3],.10*np.sin(1.7*(q%count)))      # every third one is a little louder: a beat instead of a buzz
    roar=np.tile(loop(bp(noise(n+R//5,g,True),70,620,1),n,R//5),(4,1))[:len(m)]; t=tm(len(m)); put(m,norm(lp(roar,420))*(.35+.65*np.maximum(0,np.cos(2*np.pi*t/gap-.5)))[:,None],0,-4)
    m=wet(m,AIR,-13)[:len(m)]; m=squash(m,-11,2.,.004,.05,2); m=tilt(m,HEAVY,head=.5,k=1.); m=sat(norm(m)*1.5,1.3); return m[n:2*n]
HEAVY=[-5.5,-2.2,-9,-11,-12.5,-17,-24]
def hailtail():      # its last shot, and what the street gives back
    n=int(1.9*R); g=g_(6020); m=np.zeros((n,2)); put(m,one(2,g),0,0); put(m,wet(one(0,g),AIR,-8),.001,-3); x=norm(tail()); put(m,x,.03,-7); put(m,lp(norm(blastwave(0)),800,1),.02,-9); return ends(tilt(m,HEAVY,head=.3,k=.9),.0003,.9)
# ---- the gravity gun
def vowel(x,f0,f1,tau,q=5.):      # a mouth that closes: a band that slides down through a rich tone
    n=len(x); f=f1+(f0-f1)*np.exp(-tm(n)/tau); y=np.zeros(n); a=b=0.; k=2*np.sin(np.pi*np.minimum(f,R/7)/R)
    for i in range(n): a+=k[i]*b; h=x[i]-a-b/q; b+=k[i]*h; y[i]=b
    return y
def well(i):      # it lets go of something that weighs as much as a mountain
    sec=1.25; n=int(sec*R); t=tm(n); g=g_(6100+i); m=np.zeros((n,2)); put(m,push(.8,(215,198)[i],34,.07,.17,2.4),0,-3); c=sat(hp(noise(int(.05*R),g,True),900)*fall(int(.05*R),.006)[:,None]*6,1.5); put(m,norm(c),0,-5)
    f=np.broadcast_to(68+56*np.exp(-t/.16),(n,)); ph=np.cumsum(f)/R; saw=sum(2*((ph*(1+d)+d*40)%1)-1 for d in (-.006,0,.0075)); w=norm(vowel(saw,2300,210,.13)); put(m,wide(w*np.minimum(1,t/.006)*np.exp(-np.maximum(0,t-.10)/.2)),0,-2)
    x=noise(n,g,True); put(m,norm(shape(moving_lp(hp(x,200),300+7000*np.exp(-t/.11)),np.minimum(1,t/.01)*np.exp(-t/.17))),0,-4); put(m,norm(rec(OG+f'portal-{1+i}.mp3',0,None,.62)),0,-7); put(m,norm(hp(rec(SF+f'forceField_00{i*2}.mp3',.03,.8,.8),150)),.02,-8)
    back=norm(rec(SM+'short-sparkle.flac'))[::-1]; put(m,ends(back[-int(.35*R):],.1,.004),.02,-15); put(m,glint(g,n,6,1500,4200,.4,.04),.03,-22); return ends(tilt(wet(m,hall,-11)[:n],[-10,-5,-4.5,-6,-10,-15,-23],head=.35,k=.7),.0003,.45)
def opens():      # it unfolds in the air: everything holds its breath, then the floor hums
    sec=1.; n=int(sec*R); t=tm(n); g=g_(6120); m=np.zeros((n,2)); a=.07; x=norm(rec(RW+'short-strong.flac')); e=int(np.argmax(np.abs(mono(x)))); put(m,ends(x[max(0,e-int(a*R)):e],.02,.002),0,-3); put(m,push(.85,128,31,.09,.26,2.2),a,-1); put(m,norm(hp(rec(H_+'drum-big.flac',0,.9,.7),60)),a,-7)
    k=int(.9*R); put(m,norm(vowel(mono(norm(hp(noise(k,g),120)))*np.exp(-tm(k)/.25),260,1500,.2,4.)),a,-6); put(m,norm(rec(OG+'portal-4.mp3',0,None,.7)),a,-5); put(m,glint(g,n,16,1500,5200,.6,.09),a,-14); return ends(tilt(wet(m,hall,-10)[:n],[-9,-5,-4.5,-6.5,-11,-17,-26],head=.5,k=.7),.004,.4)
def pulls(sec=2.05):      # while it pulls: air and dust go round and round, faster and faster, and the tone under it climbs until it stops dead
    n=int(sec*R); t=tm(n); u=t/sec; g=g_(6130); m=np.zeros((n,2)); rate=2.6+7.5*u**1.6; ph=2*np.pi*np.cumsum(rate)/R; f=46*2**(.15*u+.85*u**3)
    put(m,wide(hum(n,f,[(1,.8),(2,1.),(3,.9),(4,.6),(5,.6),(6,.35),(8,.3),(10,.2)],2.6)*(.55+.45*u)),0,-5); x=noise(n,g,True); air=np.zeros((n,2))
    for c,s in ((0,0.),(1,np.pi*.8)):      # one ear after the other
        z=np.zeros(n); fr=(330+1500*u**1.5)*(1+.35*np.sin(ph+s)); k_=2*np.sin(np.pi*np.minimum(fr,R/7)/R); a=b=0.; y=x[:,c]
        for i in range(n): a+=k_[i]*b; h=y[i]-a-b/3.2; b+=k_[i]*h; z[i]=b
        air[:,c]=z*(.55+.45*np.sin(ph+s))
    put(m,shape(norm(air),.35+.65*u),0,-2); q=.05
    while q<sec-.05: put(m,ends(im(g.choice(['Mining','Glass_light','Wood_light']),g.integers(5),0,.09,g.uniform(.9,1.7)),.0005,.04),q,-16+6*q/sec+g.uniform(-4,2),g.uniform(-.9,.9)); q+=g.exponential(.10*(1-.75*q/sec))
    w=norm(rec(RW+'long-strong.flac')); e=int(np.argmax(np.abs(mono(w)))); w=w[:e]; put(m,ends(w,.05,.003),max(0,sec-len(w)/R),-1); return ends(tilt(wet(m,small,-16)[:n],[-11,-6,-4,-6,-10,-16,-25],head=1.,k=.6),.05,.006)
def caves(i):      # it falls in on itself, and gives everything back at once
    sec=2.3; n=int(sec*R); t=tm(n); g=g_(6150+i); m=np.zeros((n,2)); a=.035; x=norm(rec(RW+'short-strong.flac',0,None,1.3)); e=int(np.argmax(np.abs(mono(x)))); put(m,ends(x[max(0,e-int(a*R)):e],.01,.001),0,-2); c=sat(hp(noise(int(.09*R),g,True),500)*fall(int(.09*R),.012)[:,None]*7,1.6); put(m,norm(c),a,0)
    put(m,norm(fit(blastwave(1+i,1),n)),a,-2); put(m,push(1.3,170,24,.10,.36,2.6),a,-3); k=int(1.1*R); f=40+330*np.exp(-tm(k)/.16); ph=np.cumsum(f)/R; saw=sum(2*((ph*(1+d))%1)-1 for d in (-.008,.006)); put(m,wide(norm(vowel(saw,1900,130,.2,4.))*np.exp(-tm(k)/.3)),a,-4)
    z=noise(n,g,True); put(m,norm(shape(moving_lp(hp(z,160),260+6500*np.exp(-t/.2)),np.minimum(1,t/.02)*np.exp(-t/.4))),a,-5); put(m,norm(rec(H_+'slam-massive.flac',0,2.,.9)),a,-7); put(m,glint(g,n,12,1900,5200,.9,.03),a+.02,-25); put(m,crackle(n,g,40,.1,1.5,1800),0,-16); return ends(tilt(squash(wet(m,hall,-11)[:n],-13,2.2,.003,.14,2),[-8,-5,-5,-7,-10,-15,-23],head=.5,k=.7),.0004,.8)
# ---- the blade gun
def plate(g,f0,sec,die=1.,rough=0.):      # a round plate of steel that was struck. rough: how much it flutters
    k=int(sec*R); t=tm(k); y=np.zeros(k)
    for q,(f,d,a) in enumerate(((1,.34,.6),(1.58,.30,1.),(2.24,.24,.9),(2.92,.18,.75),(3.67,.15,.7),(4.6,.10,.55),(5.9,.07,.4),(7.3,.05,.3))): v=f0*f*g.uniform(.985,1.015); y+=a*np.exp(-t/(d*die))*(np.sin(2*np.pi*v*t+g.uniform(0,6))+.6*np.sin(2*np.pi*v*1.006*t+g.uniform(0,6)))
    return y*(1+rough*np.sin(2*np.pi*15*t)*np.exp(-t/.22))
def whirr(g,sec,f0,f1,tau,lo=600,hi=5200):      # teeth in the air: a flutter whose pitch sinks as it flies away
    k=int(sec*R); t=tm(k); ph=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/tau))/R; return bp(noise(k,g,True),lo,hi,1)*((.5+.5*np.sin(ph))**2*(.8+.2*np.sin(ph/4)))[:,None]+.10*np.stack([sat(np.sin(ph*2)+.6*np.sin(ph*3+1),2)]*2,1)
def teeth(g,sec,f0,f1,tau,bright=1.):      # a saw at work: every tooth is a small blow, hundreds of them a second, and the steel rings along
    k=int(sec*R); t=tm(k); f=f1+(f0-f1)*np.exp(-t/tau); ph=np.cumsum(f*(1+.012*np.sin(2*np.pi*31*t)))/R; s_=sum(2*((ph*(1+d)+d*30)%1)-1 for d in (-.004,0,.005)); z=noise(k,g,True)*((1-ph%1)**3)[:,None]*3; y=wide(sat(s_*.8,1.8))*.42+z; y=bell(bell(hp(y,420),2600,7,1.3),4300,6*bright,1.6); return norm(y*(.8+.2*np.sin(2*np.pi*23*t))[:,None])
def saw(i):      # compressed air, a bolt that slams, and steel that howls as it leaves
    sec=.85; n=int(sec*R); g=g_(6200+i); m=np.zeros((n,2)); put(m,norm(gas(int(.3*R),g,500,7500,.002,.045)),0,-1); put(m,im('Metal_heavy',i*2,0,.3,(.58,.63,.55)[i]),0,0); put(m,im('Punch_heavy',i+1,0,.25,.7),0,0); put(m,push(.3,(176,164,190)[i],58,.035,.07,2.8),0,0); put(m,im('Plate_heavy',i,0,.3,.75),.035,-4)
    c=sat(hp(noise(int(.03*R),g,True),900)*fall(int(.03*R),.004)[:,None]*6,1.5); put(m,norm(c),0,-1); put(m,ends(norm(rec(RP+f'drawKnife{1+i%2}.mp3',.05,.3,1.05)),.002,.12),.0,-7)
    w=norm(hp(rec(OG+f'drill-{[3,1,3][i]}.mp3',(.1,.25,.5)[i],.7,(1.2,1.3,1.1)[i]),260)); t=tm(len(w)); put(m,shape(w,np.minimum(1,t/.008)*np.exp(-t/.17)),.004,-2); w=teeth(g,.8,(760,820,700)[i],330,.16); t=tm(len(w)); put(m,shape(w,np.minimum(1,t/.008)*np.exp(-t/.16)),.004,-9); q=whirr(g,.75,(120,132,112)[i],60,.2,400,4200); put(m,shape(norm(q),np.exp(-tm(len(q))/.2)),.008,-5); return ends(tilt(wet(m,AIR,-13)[:n],[-12,-6,-5,-5.5,-7,-11,-18],head=.25,k=.7),.0003,.3)
def sawup():      # the next blade comes up: a ratchet, steel on steel, and a motor that gives it speed
    sec=.62; n=int(sec*R); t=tm(n); g=g_(6220); m=np.zeros((n,2)); put(m,norm(rec(ME+'ratchet-heavy.flac',0,.3,1.25)),0,-3); put(m,norm(rec(RP+'drawKnife2.mp3',.05,.3,1.)),.05,-7); put(m,norm(rec(ME+'latch-heavy.flac',0,.2,1.)),.27,-1); put(m,im('Metal_medium',2,0,.2,1.1),.27,-5)
    u=np.clip((t-.27)/.2,0,1); f=90+120*u; w=bp(noise(n,g,True),900,5200,1)*((.5+.5*np.sin(2*np.pi*np.cumsum(f)/R))**2*u*np.exp(-np.maximum(0,t-.46)/.07))[:,None]; put(m,norm(w),0,-7); return ends(wet(m,small,-15)[:n],.001,.1)
def hews(i):      # through cloth and what is in it: teeth that bite, and a wet tear
    sec=.55; n=int(sec*R); g=g_(6240+i); m=np.zeros((n,2)); w=norm(hp(rec(OG+f'drill-{[1,3,1][i]}.mp3',(.3,.2,.6)[i],.26,(.95,.88,1.05)[i]),220)); t=tm(len(w)); put(m,shape(w,np.minimum(1,t/.003)*np.exp(-np.maximum(0,t-.05)/.05)),0,-4); put(m,norm(hp(into_flesh(i),160)),0,0); put(m,norm(rec(OG+f'squish-{[1,3,2][i]}.mp3',0,.3,(.85,.9,.72)[i])),.02,-3); put(m,norm(rec(FS+f'chop_food-{[4,5,6][i]}.mp3',0,.3,1.1)),0,-3)
    put(m,norm(hp(torn(i%2),200))[:n],.01,-5); put(m,push(.16,140,62,.03,.04,2.),0,-4); return ends(tilt(wet(m,small,-14)[:n],[-15,-7,-4.5,-4.5,-7,-12,-20],head=.2,k=.6),.0005,.2)
def shears(i):      # through a shell of metal: steel that grinds steel, and a spray of sparks
    sec=.65; n=int(sec*R); g=g_(6260+i); m=np.zeros((n,2)); w=norm(hp(rec(OG+f'drill-{[3,1,3][i]}.mp3',(.15,.3,.55)[i],.34,(1.5,1.65,1.38)[i]),300)); t=tm(len(w)); put(m,shape(w,np.minimum(1,t/.003)*np.exp(-np.maximum(0,t-.11)/.06)),0,0); w=teeth(g,.34,(980,1060,900)[i],640,.09,1.); t=tm(len(w)); put(m,shape(w,np.minimum(1,t/.003)*np.exp(-np.maximum(0,t-.07)/.05)),0,-9)
    put(m,im('Metal_heavy',i,0,.35,.9),0,-1); put(m,im('Plate_heavy',i+1,0,.3,.9),0,-3); put(m,push(.14,170,80,.02,.03,2.),0,-7); k=int(.5*R); q=hp(noise(k,g,True),3200)*np.exp(-tm(k)/.10)[:,None]*(.5+.5*g.random((k//240+1)).repeat(240)[:k])[:,None]; put(m,norm(q),0,-8); return ends(tilt(wet(m,small,-13)[:n],[-18,-11,-7,-4.5,-5,-8,-14],head=.2,k=.5),.0004,.25)
def rings(i):      # off a wall: one bright blow, and it sings on
    sec=.95; n=int(sec*R); g=g_(6280+i); m=np.zeros((n,2)); put(m,norm(rec(OG+'clang-4.mp3',0,.2,(.8,.9,.72,.85)[i])),0,-3); put(m,im('Metal_light',i,0,.2,1.),0,-4); put(m,ends(norm(plate(g,(1180,1290,1080,1390)[i],.9,1.15,.35)),.0004,.4),0,0); w=whirr(g,.4,150,105,.2,1200,7000); put(m,shape(norm(w),np.exp(-tm(len(w))/.13)),.004,-7)
    c=sat(hp(noise(int(.02*R),g,True),2500)*fall(int(.02*R),.002)[:,None]*6,1.4); put(m,norm(c),0,-3); return ends(wet(m,hall,-16)[:n],.0003,.4)
def sticks(i):      # it stays: a blow into something hard, and the blade trembles until it is still
    sec=1.; n=int(sec*R); g=g_(6300+i); m=np.zeros((n,2)); put(m,im('Wood_heavy' if i else 'Mining',i+1,0,.3,.72),0,0); put(m,im('Plate_heavy',i+2,0,.3,.8),0,-2); put(m,im('Metal_heavy',i+2,0,.2,1.),0,-4); put(m,push(.24,150,58,.035,.06,2.4),0,0); c=sat(hp(noise(int(.03*R),g,True),1500)*fall(int(.03*R),.003)[:,None]*6,1.5); put(m,norm(c),0,-4)
    k=int(.9*R); t=tm(k); wob=.5+.5*np.sin(2*np.pi*17*t*(1+.1*t)-1.2); y=norm(plate(g,(505,455)[i],.9,1.1)); put(m,ends(y*(1-.85*wob*np.exp(-t/.5)),.002,.4),.006,-8); return ends(wet(m,small,-14)[:n],.0003,.4)
H_=F+'cinematic-hits/cinematic-'
MONO9=['pulls','opens']+[f'{k}{i}' for k,c in (('caves',2),('hews',3),('shears',3),('rings',4),('sticks',2)) for i in range(c)]
def all_storm():
    out('motor',motor(),-17); out('spool',spool(),-14); out('hail',hail(),-10); out('hailtail',hailtail(),-11)
    for i in range(2): out(f'well{i}',well(i),-8.5); out(f'caves{i}',caves(i),-7.5); out(f'sticks{i}',sticks(i),-13)
    out('opens',opens(),-11); out('pulls',pulls(),-13); out('sawup',sawup(),-18)
    for i in range(3): out(f'saw{i}',saw(i),-9.5); out(f'hews{i}',hews(i),-11); out(f'shears{i}',shears(i),-11.5)
    for i in range(4): out(f'rings{i}',rings(i),-14)
if __name__=='__main__':
    import pack; pack.LOOPS|={'motor','hail'}; OUT.clear(); only=[a for a in sys.argv[2:]]; all_storm(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds9','4',MONO9)
