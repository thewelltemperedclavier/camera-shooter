# The warden: shots that ring off its armor, pieces of that tearing off and clattering over the floor, its voice behind the visor, and its rage.
from dark import *; from dead import *; from surfaces import tear, shard; from acid import glide
RI=lambda k,a=0,l=None,p=1.: norm(rec(OG+k+'.mp3',a,l,p)); quick=lambda x,tau: shape(x,np.exp(-tm(len(x))/tau))
def snap_(g,sec=.03,lo=900,hi=9000,die=.0035,hard=5): k=int(sec*R); return ends(sat(bp(noise(k,g),lo,hi)*fall(k,die),hard),.0002,.008)
def strap(g,sec,p=1.):      # hooks and loops that let go, faster and faster
    return tear(g,sec,1400*p,9500,420,1500)
FR=lambda k,a=0,l=None,p=1.: norm(rec(FS+k+'.mp3',a,l,p))
def steel(g,d,lo=.45,hi=.7):      # the recordings that ring like thick plate when they are slowed down
    k,j=[('Mining',1),('Metal_heavy',0),('Mining',3),('Metal_light',0),('Mining',2),('Metal_medium',1),('Mining',4)][d%7]; return im(k,j,0,.6,g.uniform(lo,hi))
# d: which of many mixes. The ones that are used were picked by how surely a sound recogniser calls them metal, glass, a growl or steps, see PICK
PICK=dict(rings=[54,80,166,190],sheds=[149,98,62],visor=[79,22],clatters=[192,2,130,101],rages=[49,86],muffled=[78,52,18,133],gear=[58,138,154,110])
def rings(i,d=None):      # a bullet on a steel plate with padding behind it: a hard snap, a short ring, and now and then the bullet sings away
    d=PICK['rings'][i] if d is None else d; g=g_(8000+d); w=lambda a,b: g.uniform(a,b); n=int(.62*R); t=tm(n); m=np.zeros((n,2)); put(m,snap_(g,.03,700,6500,.004,6),0,w(-4,0)); put(m,quick(steel(g,d),w(.07,.16)),0,w(-5,0)); put(m,quick(RI(f'clang-{1+d%4}',0,.5,w(.7,1.)),w(.07,.14)),0,w(-10,-4)); put(m,quick(RI(f'hammer-{1+d%5}',0,.3,w(.6,1.)),w(.05,.1)),0,w(-8,-2)); put(m,quick(im('Plate_heavy',d//4,0,.3,w(.6,.95)),w(.05,.1)),.0005,w(-7,-1)); put(m,quick(im('Metal_heavy',d//3,0,.3,w(.6,1.)),.1),.001,w(-8,-2)); f=w(620,1150)
    put(m,ends(wide(damp([f,f*1.51,f*2.37,f*3.1],[w(.05,.10),.05,.03,.02],[1,.6,.5,.3],int(.4*R))),.0006,.1),0,w(-16,-9)); put(m,im('Soft_heavy',d,0,.2,w(.8,1.1)),0,w(-9,-5))
    if d%2: k=int(w(.34,.5)*R); u=tm(k)/(k/R); x=np.sin(2*np.pi*np.cumsum(w(2600,4200)*2**(-w(.7,1.5)*u**.7)*(1+.012*np.sin(2*np.pi*w(28,44)*tm(k))))/R); x=x+.5*bp(noise(k,g),1800,5200); put(m,shape(wide(x),np.minimum(1,u/.06)*np.exp(-u/.34)),.012,w(-21,-15),w(-.5,.5))
    return ends(tilt(wet(m,small,-13)[:n],[-17,-7,-3.5,-4.5,-9,-16,-26],head=.2,k=w(.3,.7)),.0003,.25)
def sheds(i,d=None):      # a piece of it tears off: a crack, straps that rip, a buckle that lets go, and steel that swings away
    d=PICK['sheds'][i] if d is None else d; g=g_(8100+d); w=lambda a,b: g.uniform(a,b); n=int(.95*R); m=np.zeros((n,2)); put(m,snap_(g,.04,500,7000,.006,6),0,-1); put(m,quick(steel(g,d,.4,.6),w(.16,.3)),0,w(-3,1)); put(m,quick(FR('gate-1',0,.5,w(.45,.7)),.12),0,w(-4,1)); put(m,quick(RI(f'clang-{1+(d+1)%4}',0,.9,w(.6,.9)),w(.14,.3)),0,w(-9,-3)); put(m,quick(im('Plate_heavy',d//3,0,.45,w(.5,.8)),.2),.002,w(-4,0)); put(m,quick(im('Metal_heavy',d//2,0,.5,w(.5,.8)),.2),.012,w(-4,0)); x=norm(rec(OG+f'car_crash-{1+d%2}.mp3',w(0,.25),.7,w(.9,1.3))); put(m,shape(x,np.minimum(1,tm(len(x))/.002)*np.exp(-tm(len(x))/w(.1,.22))),.004,w(-7,0)); put(m,norm(rec(CM+'big.flac',0,.6,w(.8,1.1))),0,w(-7,-1)); put(m,im('Punch_heavy',d,0,.3,w(.7,.95)),0,w(-5,-1))
    put(m,strap(g,w(.16,.26)),.03,w(-8,-3)); put(m,strap(g,w(.10,.18),1.3),w(.16,.24),w(-13,-8),w(-.5,.5)); put(m,norm(rec(ME+f"latch-{('heavy','light')[d%2]}.flac",0,.3,w(.9,1.2))),w(.02,.07),w(-9,-5)); put(m,ends(hp(RI(f'chain-{1+d%4}',.01,.4,w(.9,1.2)),900),.002,.2),.08,w(-15,-9)); put(m,norm(rec(WH+'medium-hard.flac',0,.5,w(.9,1.2))),.14,w(-20,-14)); return ends(tilt(wet(m,small,-13)[:n],[-13,-5.5,-3.5,-5,-9,-15,-25],head=.3,k=w(.3,.6)),.0004,.35)
def visor(i,d=None):      # the visor: thick plastic that cracks through, a hinge that snaps, and the splinters
    d=PICK['visor'][i] if d is None else d; g=g_(8160+d); w=lambda a,b: g.uniform(a,b); n=int(.95*R); m=np.zeros((n,2)); put(m,snap_(g,.04,1200,11000,.004,6),0,0); put(m,im('Glass_heavy',d,0,.6,w(.72,.95)),.001,w(-4,0)); put(m,RI(f'ice-{1+d%4}',0,.6,w(.8,1.1)),.003,w(-8,-3)); put(m,RI(f'plastic-{1+(d//2)%4}',0,.5,w(.7,1.)),.002,w(-9,-4)); put(m,quick(im('Plate_light',d,0,.3,w(1.,1.4)),.08),0,w(-9,-4)); put(m,im('Glass_medium',d+2,0,.5,w(.9,1.2)),w(.05,.09),w(-9,-4),w(-.4,.4)); put(m,im('Punch_medium',d,0,.25,.8),0,-6)
    for q in range(26): at=.03+g.random()**1.3*.55; put(m,shard(g,w(1900,5600),w(.8,1.8)),at,-9-13*at-7*g.random(),w(-.8,.8))
    return ends(tilt(wet(m,small,-13)[:n],[-22,-11,-6.5,-4,-5,-8.5,-17],head=.25,k=w(.3,.6)),.0003,.3)
def clatters(i,d=None):      # it lands, rocks, and lies still
    d=PICK['clatters'][i] if d is None else d; g=g_(8200+d); w=lambda a,b: g.uniform(a,b); n=int(.6*R); m=np.zeros((n,2)); at=0.; gap=w(.085,.13); v=0.
    for q in range(5):
        a=('Plate_medium','Plate_heavy','Metal_medium','Tin_medium')[int(g.integers(4))]; put(m,quick(im(a,int(g.integers(5)),0,.3,w(.5,.85)*(1+.05*q)),w(.05,.09)),at,v+w(-3,0),w(-.25,.25)); put(m,quick(steel(g,int(g.integers(7)),.5,.85),w(.03,.07)),at,v+w(-9,-3),w(-.3,.3)); put(m,quick(FR(('gate-1','gavel-1')[q%2],0,.3,w(.5,.9)),.06),at,v+w(-6,0)); put(m,quick(RI(f'chain-{1+int(g.integers(4))}',.01,.2,w(.6,.9)),.06),at,v+w(-16,-10)); at+=gap; gap*=w(.55,.78); v-=w(2.5,5)
    put(m,im('Soft_heavy',d,0,.3,.8),0,-4); put(m,norm(rec(IM+f'footstep_concrete_00{d%5}.mp3',0,.2,w(.6,.8))),0,w(-7,-3)); return ends(tilt(wet(m,small,-12)[:n],[-14,-5,-3.5,-5.5,-10,-17,-27],head=.5,k=w(.3,.7)),.0004,.2)
def helm(x,g,tube=.0052,comb=.36,f=640):      # the same voice inside a closed helmet: short echoes of itself, dark, with its breath on the visor
    x=np.pad(x,(0,int(.12*R))); c=x.copy(); d=int(tube*R)
    for q in range(1,5): c[q*d:]+=x[:-q*d]*comb**q*(1 if q%2 else .8)
    return lp(bell(bell(hp(c,80),f,6,1.5),f*2.4,3,1.8),2300,2)
def muffled(i,d=None):
    d=PICK['muffled'][i] if d is None else d; g=g_(8300+d); w=lambda a,b: g.uniform(a,b); k,j=[('zombie',4),('zombie',1),('zombie',2),('zombie',5),('zombie',3),('roar',2),('roar',3)][d%7]; p=w(.55,.8); x=mono(bent(V(k,j),p,p*w(.72,.92),.8))[:int(w(1.6,2.1)*R)]; y=helm(norm(rattle(sat(norm(x),w(1.6,3.2)),g,w(22,36),w(.45,.8))),g,w(.0042,.0064),w(.25,.45),w(520,760)); n=len(y); m=wide(norm(ends(y,.03,.35))); t=tm(n)/(n/R)
    b=bp(noise(n,g,True),350,1500,1); put(m,shape(norm(b),np.sin(np.pi*t)**2*(.6+.4*np.sin(2*np.pi*w(2.,3.5)*t))),0,w(-24,-16)); m=squash(m,-18,3,.004,.12,3); return ends(tilt(wet(m,small,-15)[:n],[-22,-7,-3.5,-7.5,-17,-28,-40],head=1.,k=w(.3,.6)),.02,.3)
def rages(i,d=None):      # nothing holds it back any more
    d=PICK['rages'][i] if d is None else d; g=g_(8400+d); w=lambda a,b: g.uniform(a,b); n=int(1.55*R); x=np.zeros(n)
    for q,(k,j) in enumerate([(('roar',3),('roar',5)),(('roar',2),('zombie',3)),(('roar',4),('roar',1)),(('zombie',1),('roar',3)),(('roar',5),('roar',2))][d%5]): p=w(.72,1.05); y=fit(mono(bent(V(k,j),p,p*w(.7,.9),.8)),n)[:,0]; x+=norm(rattle(sat(norm(y),w(2.,3.6)),g,w(26,46),w(.3,.65)))*db(-3.5*q)
    y=norm(throat(x,w(1.,1.25)))+under(x,g,w(.3,.6)); m=wide(norm(y)); m=squash(m,-16,3,.004,.12,3); return ends(tilt(wet(m,wood,-12)[:n],[-20,-7,-4,-4,-8,-14,-25],head=1.,k=w(.3,.6)),.008,.45)
def gear(i,d=None):      # a heavy boot, and everything on its belt with it
    d=PICK['gear'][i] if d is None else d; g=g_(8500+d); w=lambda a,b: g.uniform(a,b); n=int(.42*R); m=np.zeros((n,2)); put(m,norm(rec(IM+f"footstep_{['concrete','wood'][d%2]}_00{d%5}.mp3",0,.25,w(.66,.95))),0,0); put(m,norm(rec(RP+f'footstep0{d%10}.mp3',0,.25,w(.7,1.))),0,w(-6,0)); put(m,im('Soft_heavy',d,0,.25,w(.65,.9)),0,w(-12,-5)); put(m,push(.1,80,52,.03,.025,1.2),0,-16); put(m,ends(norm(rec(RP+f"{['clothBelt','beltHandle1','handleSmallLeather','beltHandle2'][d%4]}.mp3",0,.35,w(.9,1.2))),.002,.15),w(.03,.06),w(-11,-5)); put(m,ends(hp(RI(f'chain-{1+d%4}',.01,.25,w(1.,1.4)),1600),.002,.12),w(.02,.05),w(-21,-14)); put(m,quick(im('Plate_light',d,0,.2,w(.9,1.2)),.04),w(.03,.07),w(-19,-12))
    return ends(tilt(wet(m,small,-15)[:n],[-17,-6,-3.5,-5.5,-9,-15,-25],head=.3,k=w(.2,.5)),.0006,.14)
MONOR=[f'{k}{i}' for k,c in (('rings',4),('sheds',3),('visor',2),('clatters',4),('muffled',4),('gear',4)) for i in range(c)]
def all_riot():
    for i in range(4): out(f'rings{i}',rings(i),-13); out(f'clatters{i}',clatters(i),-15); out(f'muffled{i}',muffled(i),-14); out(f'gear{i}',gear(i),-19)
    for i in range(3): out(f'sheds{i}',sheds(i),-11)
    for i in range(2): out(f'visor{i}',visor(i),-11); out(f'rages{i}',rages(i),-11)
if __name__=='__main__':      # both of them go into one file, fetched with the night
    import pack, acid; OUT.clear(); acid.all_acid(); all_riot(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds10','4',acid.MONOA+MONOR)
