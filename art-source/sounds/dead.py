# Level 2, the night with the dead: their voices, the boards on the windows, bodies falling and burning, and the night itself.
from sounds import *; from drones import hall
O_=OG; T=F+'mechanical/mechanical-'; H=F+'cinematic-hits/cinematic-'; B=F+'booms-and-bass/'; FS=N+'freesound/'
wood=room(.45,71,1.1,4200); crypt=room(1.5,73,2.2,3000); yard=room(1.9,77,3.,2200)
def bent(x,p0,p1,curve=1.):      # played at a speed that glides from p0 to p1
    x=mono(x); n=int(len(x)/((p0+p1)/2)); p=p0+(p1-p0)*(np.arange(n)/n)**curve; i=np.minimum(np.cumsum(p),len(x)-2); k=i.astype(int); y=x[k]*(1-(i-k))+x[k+1]*(i-k); return y[:int(np.argmax(i>=len(x)-3)) or n]
def rattle(x,g,f=34,deep=.7,rough=.5):      # the throat closes and opens: what makes a growl of a voice
    n=len(x); t=tm(n); w=np.cumsum(f*(1+.22*lp(g.standard_normal(n)*18,6,1)))/R; s=.5+.5*np.sin(2*np.pi*w); s=s**(1+rough*2); return x*(1-deep+deep*s*1.5)
def throat(x,shift=1.):      # a slack mouth: dark, hollow, with little on top
    y=bell(bell(bell(x,430*shift,6,1.6),980*shift,4,2.2),2500*shift,3,2.); return lp(hp(y,70),4200*shift,2)
def under(x,g,p=.5): y=lp(sat(norm(rattle(x[:],g,27,.9)),2.5),320); return norm(y)*p
V=lambda k,i: mono(norm(rec(OG+f'{k}-{i}.mp3'))); W=lambda k,i: mono(norm(rec(FS+f'{k}-{i}.mp3')))
def fit(x,n): x=wide(x); return x[:n] if len(x)>=n else np.pad(x,((0,n-len(x)),(0,0)))
def trim(x,top=.03): e=np.abs(x)>top; a=int(np.argmax(e)); b=len(x)-int(np.argmax(e[::-1])); return x[max(0,a-200):b]
def voice(x,g,shift=1.,deep=.55,low=.5,drive=1.8,room_=small,wet_=-13,fade=(.03,.16)):
    x=trim(norm(x)); y=rattle(x,g,g.uniform(28,40),deep); y=norm(throat(sat(norm(y),drive),shift))+under(x,g,low); y=squash(norm(y),-16,3,.004,.12,3); y=wide(ends(y,*fade)); y=np.concatenate([y,np.zeros((int(.25*R),2))]); return ends(wet(y,room_,wet_)[:len(y)],.002,.12)
# (which recording, speed at the start and at the end, how the mouth is)
MOANS=[('zombie',1,.9,.8,1.),('zombie',2,.86,.7,.92),('zombie',4,.74,.6,.95),('zombie',3,.66,.55,1.05),('zombie',5,.62,.5,.9),('cow',1,.62,.5,.85),('zombie',2,1.02,.92,1.12),('zombie',1,.74,.62,.88)]
def moan(i):
    g=np.random.default_rng(3000+i); k,j,a,b,s=MOANS[i]; x=bent(V(k,j),a,b,.8); x=x[:int(2.6*R)]; return voice(x,g,s,.5+.2*g.random(),.55)
def lunge(i):      # it throws itself at you
    g=np.random.default_rng(3050+i); a=[('roar',4,1.1,.86),('zombie',3,.98,.8),('roar',5,1.15,.8),('zombie',4,1.12,.82)][i]; x=bent(V(a[0],a[1]),a[2],a[3]); m=voice(x,g,1.12,.6,.6,3.2); h=shape(bp(noise(len(m),g,True),900,5200,1),np.minimum(1,tm(len(m))/.03)*np.exp(-tm(len(m))/.22)); return m*.9+h*.35
def scream(i):      # a runner
    g=np.random.default_rng(3080+i); a,b=[(.86,.7),(1.,.78)][i]; x=bent(V('scream',1),a,b,1.4)[:int(1.5*R)]; y=bent(V('roar',5),.95,.8); m=voice(x,g,1.25,.45,.35,2.6,wood,-10,(.01,.2)); put(m,voice(y,g,1.1,.7,.6,3.),0,-4); return m
def groan(i):      # the last breath
    g=np.random.default_rng(3100+i); a=[('zombie',4,.9,.5),('zombie',2,.95,.52),('zombie',5,.9,.46),('zombie',3,.85,.45)][i]; x=bent(V(a[0],a[1]),a[2],a[3],.7)[:int(1.3*R)]; e=np.exp(-tm(len(x))/.6); return voice(x*e,g,.95,.7,.6)
def brute(i):
    g=np.random.default_rng(3130+i); a=[('roar',2,.72,.6),('roar',3,.76,.58),('roar',1,.7,.55)][i]; x=bent(V(a[0],a[1]),a[2],a[3])[:int(2.6*R)]; m=voice(x,g,.8,.6,1.,3.,wood,-9,(.02,.4)); k=int(.7*R); put(m,sat(sweep(k,70,34,.2)*fall(k,.2,.05),2.),0,-6); return m
# ---- wood
def pick(g,names,a=0,l=None,p=(1,1)): return norm(rec(IM+f'{g.choice(names)}_00{g.integers(5)}.mp3',a,l,g.uniform(*p)))
def bang(i):      # a fist against the boards
    g=np.random.default_rng(3200+i); n=int(.75*R); m=np.zeros((n,2)); put(m,pick(g,['impactPlank_medium'],0,.5,(.62,.78)),0,0); put(m,pick(g,['impactWood_heavy'],0,.5,(.55,.7)),.003,-3); put(m,pick(g,['impactPunch_medium'],0,.3,(.8,1.)),0,-7); k=int(.3*R); put(m,sat(sweep(k,125,62,.03)*fall(k,.05,.01),2.),0,-4)
    for q in range(4): put(m,pick(g,['impactWood_light','impactPlank_medium'],0,.2,(1.1,1.7)),.03+.05*q+g.uniform(0,.02),-15-3*q,g.uniform(-.4,.4))
    return ends(wet(m,wood,-9)[:n],.0004,.25)
def snap(i):      # a board breaks and flies in
    g=np.random.default_rng(3230+i); n=int(1.*R); m=np.zeros((n,2)); put(m,norm(rec(OG+f'wood_chop-{[2,4,3,5][i%4]}.mp3',0,.24,g.uniform(.7,.85))),0,0); put(m,norm(rec(OG+f'twig_snap-{1+i%2}.mp3',0,None,g.uniform(.55,.75))),.004,-2); put(m,pick(g,['impactPlank_medium'],0,.5,(.75,.95)),.01,-3); put(m,norm(rec(N+f'rpg-audio/creak{1+i%3}.mp3',.02,.3,g.uniform(1.3,1.7))),.0,-13)
    z=np.zeros(n)
    for q in range(46): a=int((.004+g.random()**1.8*.34)*R); l=int(g.uniform(.0008,.004)*R); z[a:a+l]+=noise(l,g)[:len(z[a:a+l])]*g.uniform(.4,1.6)
    put(m,bp(z,1100,7500,1),0,-5)
    for q in range(5): put(m,pick(g,['impactWood_light'],0,.2,(1.1,1.8)),.1+.09*q+g.uniform(0,.04),-14-2*q,g.uniform(-.6,.6))
    return ends(wet(m,wood,-10)[:n],.0004,.3)
def plank(i):      # a board lands on the floor, and rattles to rest
    g=np.random.default_rng(3260+i); n=int(.6*R); m=np.zeros((n,2)); t=0.
    for q in range(4): put(m,pick(g,['impactPlank_medium','impactWood_medium'],0,.35,(.85,1.15)),t,-4.5*q,g.uniform(-.2,.2)); t+=.12*.62**q+g.uniform(0,.01)
    return ends(wet(m,small,-12)[:n],.0004,.2)
def nail(i):      # hammered in: one hard blow, the board answers
    g=np.random.default_rng(3290+i); n=int(.42*R); m=np.zeros((n,2)); put(m,norm(rec(OG+f'hammer-{1+i%5}.mp3',0,.3,g.uniform(.92,1.05))),0,-2); put(m,pick(g,['impactWood_heavy'],0,.35,(.85,1.)),.001,0); put(m,pick(g,['impactPlank_medium'],0,.35,(.8,.95)),.002,-4); put(m,damped(g),.0,-12); return ends(wet(m,wood,-10)[:n],.0003,.18)
def damped(g): n=int(.1*R); return wide(damp([2350*g.uniform(.95,1.05),3900,5600],[.018,.012,.007],[.8,.5,.3],n))
# ---- hits, limbs, bodies
def flesh(i):      # a bullet into old cloth and what is under it
    g=np.random.default_rng(3320+i); n=int(.34*R); m=np.zeros((n,2)); put(m,pick(g,['impactPunch_heavy','impactPunch_medium'],0,.28,(.95,1.2)),0,0); put(m,pick(g,['impactSoft_medium'],0,.28,(.9,1.2)),0,-3); k=int(.12*R); put(m,hp(shape(noise(k,g,True),np.exp(-tm(k)/.012)),1300),0,-8); put(m,cloth('touch',i,.2,1.2),.01,-15); return ends(lp(wet(m,small,-15)[:n],7000,1),.0002,.12)
def skull(i):      # in the head
    g=np.random.default_rng(3350+i); n=int(.5*R); m=np.zeros((n,2)); put(m,flesh(i),0,-1); put(m,norm(rec(OG+f'twig_snap-{1+i%2}.mp3',0,None,g.uniform(.85,1.1))),.0,-3); put(m,norm(rec(OG+f'wood_chop-{[5,3][i%2]}.mp3',0,None,g.uniform(1.,1.2))),0,-5); return ends(wet(m,small,-14)[:n],.0002,.18)
def torn(i):      # an arm or a leg comes off
    g=np.random.default_rng(3380+i); n=int(.8*R); m=np.zeros((n,2)); put(m,norm(rec(OG+f'twig_snap-{1+i%2}.mp3',0,None,g.uniform(.5,.66))),0,0); put(m,pick(g,['impactPunch_heavy'],0,.4,(.7,.85)),.0,-3); put(m,cloth('slide',i,.4,1.1),.02,-9); s=norm(rec(OG+f'dig-1.mp3',.05,.45,g.uniform(.9,1.2))); put(m,s,.03,-10); return ends(wet(m,small,-13)[:n],.0004,.25)
def body(i,heavy=0):      # it hits the floor
    g=np.random.default_rng(3410+i+heavy*7); n=int((.75+.35*heavy)*R); m=np.zeros((n,2)); p=(.62,.75) if heavy else (.75,.92); k=int(.4*R); put(m,sat(sweep(k,92-20*heavy,40,.05)*fall(k,.07+.05*heavy,.015),2.),0,-3); put(m,pick(g,['impactSoft_heavy'],0,.5,p),0,0); put(m,pick(g,['impactPunch_heavy'],0,.4,p),.07,-5); put(m,cloth('slide',i,.35,1.),.02,-11); put(m,pick(g,['footstep_wood','footstep_carpet'],0,.3,(.7,.9)),.16,-8,.2)
    if heavy: put(m,norm(rec(OG+f'ground_slam-{1+i%5}.mp3',0,.7,.8)),.0,-5)
    return ends(lp(wet(m,small,-13)[:n],5200,1),.0004,.3)
def ash(i):      # it burns up: a rush of air, then embers
    g=np.random.default_rng(3450+i); sec=1.9; n=int(sec*R); t=tm(n)/sec; m=np.zeros((n,2)); x=fit(norm(rec(OG+f'campfire-{[2,3][i%2]}.mp3',.1,sec,1.25)),n); put(m,shape(x,np.sin(np.pi*np.minimum(1,t*1.05))**.8),0,-3); a=bp(noise(n,g,True),300,3800,1); put(m,shape(a,np.sin(np.pi*t**.7)**2),0,-9); s=fit(norm(rec(FS+f'frying_sizzle-{1+i}.mp3',.2,sec,.8)),n); put(m,shape(s,np.sin(np.pi*t)**1.5),0,-10); return ends(lp(wet(m,small,-14)[:n],6500,1),.05,.4)
def claw(i):      # nails through the air, right in front of you, and through your sleeve
    g=np.random.default_rng(3480+i); n=int(.5*R); t=tm(n); m=np.zeros((n,2)); a=bp(noise(n,g,True),700,4800,1); put(m,shape(a,np.exp(-((t-.05)/.035)**2)),0,-3); put(m,norm(rec(FS.replace('freesound','opengameart')+f'slap-1.mp3',0,.2,.75)),.055,-5); 
    for q in range(3): k=int(.09*R); put(m,shape(bp(noise(k,g,True),1800,6500,1),np.exp(-tm(k)/.03)),.06+.022*q,-9,-.3+.3*q)
    put(m,cloth('slide',i,.25,1.3),.06,-6); return ends(m,.002,.2)
# ---- the night
def night(sec=14.):      # looped: wind round the house, crickets far off, and something low under it
    n=int(sec*R); g=np.random.default_rng(3500); x=wide(norm(rec(OG+'wind-4.mp3',.3,14.6,1.))); L=int(.6*R); y=x[:n].copy(); y=y[:n] if len(y)>=n else np.pad(y,((0,n-len(y)),(0,0))); w=np.linspace(0,1,L)[:,None]; tail_=x[n:n+L]; tail_=np.pad(tail_,((0,L-len(tail_)),(0,0))); y[:L]=y[:L]*np.sqrt(w)+tail_*np.sqrt(1-w); y=np.stack([y[:,0],np.roll(y[:,1],int(.013*R))],1)
    t=tm(n); m=lp(y,900,1)*1.; k=lambda f: round(f*sec)/sec; d=sum(a*np.sin(2*np.pi*k(f)*t+p) for f,a,p in ((41.2,1,0),(41.9,.8,1),(61.7,.35,2),(82.6,.22,.5))); m+=wide(norm(d)*(.6+.4*np.sin(2*np.pi*k(.143)*t))*.33)
    c=wide(norm(rec(OG+'crickets-3.mp3',0,None,1.))); 
    if len(c)<n: c=np.concatenate([c]*(n//len(c)+1))
    c=c[:n]; q=int(.3*R); e=np.ones(n); e[:q]=np.linspace(0,1,q); e[-q:]=np.linspace(1,0,q); m+=shape(lp(hp(c,1800),5200,1),e*(.5+.5*np.sin(2*np.pi*k(.214)*t+2)))*db(-24); return m
def dusk():      # night falls: everything sinks, and a wolf far away
    sec=4.6; n=int(sec*R); t=tm(n); g=np.random.default_rng(3510); m=np.zeros((n,2)); put(m,norm(rec(F+'risers-and-fallers/faller-4s-soft.flac',0,None,.8)),0,-7); f=98*np.exp(-t/2.4)+30; ph=2*np.pi*np.cumsum(f)/R; h=np.sin(ph)+.5*np.sin(2.01*ph)+.3*np.sin(3.02*ph); put(m,shape(sat(h*.7,1.5),np.minimum(1,t/.5)*np.exp(-np.maximum(0,t-1.6)/1.1)),0,-7); w=wide(lp(hp(norm(rec(FS+'wolf_howl-1.mp3',0,3.2,.92)),250),1500)); put(m,wet(w,yard,-3),1.2,-12,.35); put(m,norm(rec(H+'drum-big.flac',0,2.5,.7)),.02,-5); return ends(m,.02,1.)
def bellnote(f,sec,g):      # a large cracked bell
    n=int(sec*R); return damp([f*k for k in (.5,1,1.19,1.51,2.0,2.52,2.99,4.1,5.43)],[sec*.5,sec*.42,sec*.28,sec*.24,sec*.2,sec*.12,sec*.1,sec*.06,sec*.04],[.5,1,.65,.4,.55,.28,.22,.18,.12],n)
def wave(last=0):      # the next ones are coming
    sec=3.4+.6*last; n=int(sec*R); t=tm(n); g=np.random.default_rng(3520+last); m=np.zeros((n,2)); at=.62; k=int(at*R); sw=shape(bp(noise(k,g,True),200,2600,1),(np.arange(k)/k)**3.2); put(m,sw,0,-9); put(m,wide(lp(V('zombie',1)[::-1][:k],1600))*((np.arange(min(k,len(V('zombie',1))))/k)**2)[:,None],0,-12)
    for q,(a,v) in enumerate(((at,0),)+(((at+.62,-1.),) if last else ())): put(m,wide(norm(bellnote(73.4 if q==0 else 69.3,2.7,g))),a,-3+v); put(m,norm(rec(H+f"drum-{'massive' if last else 'big'}.flac",0,2.2,.75)),a,-3+v); put(m,norm(rec(B+'boom-hit-medium.flac',0,1.5,.8)),a,-8+v)
    return ends(wet(m,crypt,-10)[:n],.02,1.1)
def dawn():      # the sun is up: a warm chord opens, birds, a rooster
    sec=6.2; n=int(sec*R); t=tm(n); g=np.random.default_rng(3540); m=np.zeros((n,2))
    for q,f in enumerate((73.42,110.,146.83,220.,277.18,369.99,554.37)):      # D major, from low to high
        a=.12*q; l=n-int(a*R); u=tm(l); v=sum(np.sin(2*np.pi*f*c*u*(1+.0011*d)+g.uniform(0,6))*c**-1.35 for c in range(1,7) for d in (-1,1)); e=np.minimum(1,u/1.3)*np.exp(-np.maximum(0,u-2.8)/1.3); put(m,wide(lp(shape(v,e),900+2600*q/6)),a,-15-1.2*q,(-1)**q*.35)
    m=norm(m)*.8; b=wide(norm(rec(OG+'bird-2.mp3',0,None,1.))); put(m,wet(b,yard,-8),1.7,-13,-.5); put(m,wet(wide(norm(rec(OG+'bird-4.mp3',0,None,1.))),yard,-8),3.,-15,.55); put(m,wet(wide(lp(norm(rec(FS+'rooster-2.mp3',0,None,.97)),3200)),yard,-2),2.2,-14,.3); return ends(wet(m,hall,-12)[:n],.03,1.4)
def thunder(i):
    x=wide(norm(rec(OG+'thunder-1.mp3',[0,.35][i],None,[.82,.68][i]))); n=min(len(x),int(4.8*R)); m=lp(x[:n],[1500,800][i],1); return ends(wet(m,yard,-12)[:n],[.004,.25][i],1.4)
def all_dead():
    for i in range(8): out(f'moan{i}',moan(i),-15)
    for i in range(4): out(f'lunge{i}',lunge(i),-12.5)
    for i in range(2): out(f'scream{i}',scream(i),-13)
    for i in range(4): out(f'groan{i}',groan(i),-15.5)
    for i in range(3): out(f'brute{i}',brute(i),-10)
    for i in range(5): out(f'bang{i}',bang(i),-12)
    for i in range(4): out(f'snap{i}',snap(i),-11)
    for i in range(3): out(f'plank{i}',plank(i),-15)
    for i in range(5): out(f'nail{i}',nail(i),-13)
    for i in range(5): out(f'flesh{i}',flesh(i),-14)
    for i in range(3): out(f'skull{i}',skull(i),-12)
    for i in range(3): out(f'torn{i}',torn(i),-13)
    for i in range(3): out(f'body{i}',body(i),-13.5)
    out('bodybig',body(3,1),-10)
    for i in range(2): out(f'ash{i}',ash(i),-19)
    for i in range(3): out(f'claw{i}',claw(i),-12)
    out('night',night(),-23); out('dusk',dusk(),-12); out('wave',wave(),-12); out('wavelast',wave(1),-11); out('dawn',dawn(),-13)
    for i in range(2): out(f'thunder{i}',thunder(i),-15)
if __name__=='__main__':
    import sys, pack; pack.LOOPS.add('night'); all_dead(); pack.pack(sys.argv[1],dict(OUT),'sounds3')
