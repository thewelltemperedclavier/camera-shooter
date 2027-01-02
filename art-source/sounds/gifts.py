# What the dead leave behind and what it does when it is shot, and the furnace, the one of them with a fire in its belly.
from rounds import *; from dead import loop, fit, cloth, flesh as into_flesh, FS, B
from level2 import crackle, bits
from drones import blastwave
from cold import glint, gas
CAMP=[OG+f'campfire-{i}.mp3' for i in (1,2,3)]; STEAM=OG+'steam_whistle-1.mp3'; HEART=OG+'heartbeat-1.mp3'
glass=lambda f,sec,g,bright=1.: wide(norm(damp([f*k*(1+g.uniform(-.003,.003)) for k in (1,2.01,3.02,4.2,5.9)],[sec*.34,sec*.2,sec*.12,sec*.07,sec*.04],[1,.34*bright,.2*bright,.12*bright,.07*bright],int(sec*R))))
def swell_(x,up,down): n=len(x); t=tm(n); return shape(x,np.minimum(1,t/up)**1.6*np.exp(-np.maximum(0,t-up)/down))
# ---- it appears, and can be heard until it is taken
def gift():      # something heavy is there: air drawn in, a lump of iron that lands on nothing and rattles, and embers
    sec=1.25; n=int(sec*R); g=g_(5800); m=np.zeros((n,2)); put(m,norm(rec(RW+'short-soft.flac',0,.42,.8)),0,-3); at=.3; k=int(.95*R)
    put(m,norm(hp(rec(IM+'impactPlate_heavy_003.mp3',0,.8,.52),170)),at,0); put(m,norm(hp(rec(IM+'impactMetal_heavy_002.mp3',0,.5,.6),170)),at,-2); put(m,norm(hp(rec(IM+'impactWood_heavy_001.mp3',0,.4,.7),110)),at,-4); put(m,push(.35,120,46,.05,.1),at,-4)
    for q in range(5): put(m,norm(hp(rec(IM+'impactMetal_light_00%d.mp3'%(q%5),0,.14,g.uniform(.55,.75)),300)),at+.10+.055*q*(1+.1*q),-9-2.5*q,g.uniform(-.4,.4))
    put(m,fit(norm(hp(rec(CAMP[0],2.,.9,1.),400)),k),at,-8); return ends(lp(wet(m,hall,-10)[:n],6500,1),.004,.5)
def shine(sec=2.4):      # goes round: a low warm hum with embers in it, that breathes, so that the ear finds it
    n=int(sec*R); t=tm(n); g=g_(5806); beat=.5+.5*np.cos(2*np.pi*t*2/sec); y=sum(a*np.sin(2*np.pi*np.round(f*sec)/sec*t+k) for k,(f,a) in enumerate(((220.,.4),(440.,1.),(442.5,.8),(587.33,.8),(880.,.55),(883.,.4),(1174.7,.2)))); L=int(.3*R); emb=loop(norm(hp(rec(CAMP[0],2.,sec+.5,1.),700)),n,L); return wide(norm(y)*(.25+.75*beat**1.5))*.6+emb*(.5+.4*beat)[:,None]
def taken():      # under all of them: a soft blow, and it goes into you
    sec=.5; n=int(sec*R); g=g_(5810); m=np.zeros((n,2)); put(m,push(.3,150,58,.04,.08),0,-5); put(m,norm(hp(rec(WH+'fast-medium.flac',0,.3,1.15),500)),0,-3); put(m,wide(norm(damp([660,990,1650],[.05,.035,.02],[1,.6,.35],int(.3*R)))),.012,-5); put(m,glint(g,n,9,4200,9800,.18),0,-15); return ends(m,.0006,.2)
# ---- what each of them does
def stim():      # a hiss of gas under the skin, the heart takes two hard beats, and a breath
    sec=1.5; n=int(sec*R); g=g_(5820); m=np.zeros((n,2)); put(m,norm(gas(int(.4*R),g,1900,9000,.006,.09)),0,-5); put(m,ticked(g),0,-10)
    for a,v in ((.10,0),(.55,-2)): h=norm(rec(HEART,0,.42,1.06)); put(m,h,a,v); put(m,push(.16,84,46,.03,.05),a,-9+v)
    put(m,norm(rec(OG+'breath-1.mp3',0,None,.9)),.72,-4)
    for f,v,d in ((130.81,-15,.1),(196.,-16,.16),(261.63,-19,.24),(392.,-24,.32)): x=glass(f,sec-d,g,.5); put(m,swell_(x,.18,.35),d,v,g.uniform(-.4,.4))
    return ends(wet(m,small,-14)[:n],.0008,.5)
def ticked(g): k=int(.06*R); return wide(damp([2900*g.uniform(.95,1.05),4700,6900],[.012,.008,.004],[.8,.5,.3],k))
def twice():      # two blows on iron, the second one harder, and a chain that runs out behind them
    sec=1.5; n=int(sec*R); g=g_(5830); m=np.zeros((n,2))
    for q,(a,v,r) in enumerate(((0.,-3,.74),(.23,0,.58))):
        put(m,norm(hp(rec(IM+'impactMetal_heavy_00%d.mp3'%(1+2*q),0,.8,r),110)),a,v); put(m,norm(hp(rec(IM+'impactPlate_heavy_00%d.mp3'%(1+q),0,.7,r),150)),a,v-2); put(m,push(.45,128,44,.06,.12),a,v-3); put(m,norm(rec(H+'drum-big.flac',0,1.1,.9-.12*q)),a,v-6); c=sat(hp(noise(int(.06*R),g,True),700)*fall(int(.06*R),.010)[:,None]*6,1.6); put(m,norm(lp(c,5200,1)),a,v-5)
    for q in range(13): put(m,norm(hp(rec(IM+'impactMetal_light_00%d.mp3'%(q%5),0,.12,g.uniform(.6,.95)),400)),.33+.045*q+g.uniform(0,.014),-9-1.0*q,g.uniform(-.5,.5))
    return ends(tilt(wet(squash(m,-12,2.,.004,.12,1),hall,-13)[:n],[-9,-5,-3,-5,-9,-15,-25],head=.4,k=.5),.0005,.6)
def hot():      # it catches fire: a strike, a rush of flame, and a low drum that means it
    sec=1.7; n=int(sec*R); t=tm(n); g=g_(5840); m=np.zeros((n,2)); put(m,norm(rec(H+'drum-big.flac',0,1.3,.84)),.02,-9); put(m,push(.5,105,38,.07,.14),.02,-8); f=fit(norm(rec(SF+'thrusterFire_002.mp3',0,1.5,.86)),n); put(m,norm(hp(shape(f,np.minimum(1,t/.05)*np.exp(-np.maximum(0,t-.12)/.4)),260)),0,-3); x=hp(noise(n,g,True),350); put(m,norm(shape(moving_lp(x,300+5200*np.exp(-t/.16)),np.minimum(1,t/.03)*np.exp(-t/.26))),0,-5)
    put(m,norm(hp(noise(int(.09*R),g,True),2600)*fall(int(.09*R),.022)[:,None]),0,-4); z=fit(norm(rec(FS+'frying_sizzle-1.mp3',.1,1.6,.9)),n); put(m,shape(z,np.minimum(1,t/.04)*np.exp(-np.maximum(0,t-.25)/.35)),.02,-6)
    c=fit(norm(rec(CAMP[2],.1,1.6,1.)),n); put(m,norm(hp(shape(c,np.minimum(1,t/.2)*np.exp(-np.maximum(0,t-.5)/.5)),400)),0,-6); q=hum(n,55*np.ones(n),[(1,1.),(2,.7),(3,.5),(5,.25)],2.6); put(m,wide(q*np.minimum(1,t/.06)*np.exp(-t/.5)),0,-20); return ends(tilt(wet(squash(m,-12,2.,.004,.12,1),small,-14)[:n],[-11,-7,-5,-6,-11,-16,-26],head=.5,k=.6),.001,.6)
def deepfreeze():      # the cold runs out over the floor: a deep crack, a wind that widens, ice that grows further and further away
    sec=3.2; n=int(sec*R); t=tm(n); g=g_(5850); m=np.zeros((n,2)); put(m,push(.9,92,27,.16,.3),0,-5); put(m,norm(rec(H+'drum-big.flac',0,1.6,.6)),0,-8); x=noise(n,g,True); w=norm(shape(bp(x,500,5200,1)+bell(bp(x,500,5200,1),1500,10,1.4)*.6,np.minimum(1,t/.22)**1.4*np.exp(-np.maximum(0,t-.22)/.75))); put(m,w,0,-2)
    for k in range(26):
        a=.03+1.9*(k/26)**1.15+g.uniform(0,.05); far=a/2.; c=sat(hp(noise(int(.05*R),g,True),900+500*far)*fall(int(.05*R),g.uniform(.003,.010))[:,None]*6,1.5); put(m,norm(c),a,-7-11*far-4*g.random(),g.uniform(-.9,.9)); put(m,wide(damp([g.uniform(1500,3800),g.uniform(4000,6500)],[.03,.015],[.7,.4],int(.12*R))),a,-16-9*far,g.uniform(-.9,.9))
    put(m,glint(g,n,60,2800,9800,2.4),.05,-13); return ends(wet(m,hall,-9)[:n],.0006,1.1)
def ended():      # it is used up: the glow sinks away
    sec=.9; n=int(sec*R); g=g_(5860); m=np.zeros((n,2)); put(m,glass(587.33,sec,g,.6),0,-3,-.15); put(m,glass(440.,sec-.13,g,.6),.13,-3,.15); put(m,gas(n,g,500,2600,.05,.22),0,-15); return ends(wet(m,small,-12)[:n],.002,.45)
# ---- the furnace
def belly(sec=3.):      # goes round: fire behind ribs. It draws breath like a bellows, and crackles
    n=int(sec*R); t=tm(n); L=int(.4*R); g=g_(5870); breath=.5-.5*np.cos(2*np.pi*t*2/sec); fire=loop(norm(rec(CAMP[0],2.,sec+.6,.8)),n,L); more=loop(norm(hp(np.tile(rec(CAMP[1],.5,2.3,.9),(2,1)),300)),n,L); roar=loop(norm(bp(noise(n+L,g,True),160,800,1)),n,L); return bell(norm(hp(fire,150)),1700,5,.7)+more*db(-8)+shape(roar,.2+.8*breath)*db(-14)
def bubbles(g,n,count,lo,hi,rush):      # what boils: each bubble is a short note that runs up
    z=np.zeros(n)
    for q in range(count): k=int(g.uniform(.012,.04)*R); f=g.uniform(lo,hi); a=int((1-g.random()**rush)*(n-k)); z[a:a+k]+=np.sin(2*np.pi*np.cumsum(f*(1+.9*np.linspace(0,1,k)**2))/R)*np.sin(np.pi*np.linspace(0,1,k))**1.5*g.uniform(.4,1)
    return z
def fuse():      # the pressure gets away from it: it boils over, and a hiss climbs out of it. It stops dead as it bursts
    sec=1.; n=int(sec*R); t=tm(n); u=t/sec; g=g_(5880); m=np.zeros((n,2)); x=noise(n,g,True); lo=bp(x,700,2400,1); hi=bp(x,1900,4800,1); put(m,norm(lo*(1-u)[:,None]*.9+hi*(.25+u**1.4)[:,None]*1.5),0,-2); put(m,fit(norm(rec(FS+'frying_sizzle-1.mp3',.2,1.1,1.)),n),0,-5)
    put(m,norm(bubbles(g,n,70,180,620,1.7)),0,-2); w=mono(norm(rec(STEAM,.25,1.4))); p=np.cumsum(.42+.3*u**1.4); i=np.minimum(p,len(w)-2); k=i.astype(int); put(m,(w[k]*(1-(i-k))+w[k+1]*(i-k))*(.1+.9*u**2),0,-16); put(m,fit(norm(rec(CAMP[1],.5,1.2,1.2)),n),0,-10); q=hum(n,70+60*u**1.5,[(1,1.),(2,.8),(3,.6),(5,.35),(7,.2)],2.4); put(m,wide(q*(.3+.7*u)),0,-9); return ends(lp(lp(shape(m,.30+.70*u**1.3),5200,1),7500,1),.02,.006)
def swells():      # no time left: skin stretches, everything is drawn in
    sec=.34; n=int(sec*R); t=tm(n); u=t/sec; g=g_(5890); m=np.zeros((n,2)); r=norm(rec(RW+'short-strong.flac')); r=fit(r[max(0,int(np.argmax(np.abs(mono(r))))-n+300):],n); put(m,r,0,-4); put(m,shape(norm(bp(noise(n,g,True),700,5200,1)),u**2),0,-4); put(m,fit(norm(cloth('slide',1,.34,.6)),n),0,-3); put(m,fit(norm(cloth('slide',2,.34,.8)),n),0,-5); put(m,norm(bubbles(g,n,18,140,420,1.2)),0,-8); return ends(m,.012,.004)
def erupt(i):      # a wet tear, and the fire gets out: a push that fills the room, flames that roll, and what is left of it coming down
    sec=2.5; n=int(sec*R); t=tm(n); g=g_(5900+i); m=np.zeros((n,2)); b=fit(blastwave(i,1),n); put(m,norm(b),.004,-1); c=sat(hp(noise(int(.11*R),g,True),420)*fall(int(.11*R),.016)[:,None]*7,1.6); put(m,norm(lp(c,6800,1)),0,0); put(m,push(.16,240,90,.012,.04),0,-1); put(m,norm(hp(rec(IM+'impactWood_heavy_00%d.mp3'%(1+i),0,.3,.6),150)),0,-3); put(m,push(.8,118,30,.09,.2),.002,-9)
    x=noise(n,g,True); k=np.arange(0,sec+.05,.045); roll=np.interp(t,k,1+.5*g.standard_normal(len(k))).clip(.25,2); put(m,norm(hp(shape(moving_lp(x,420+5200*np.exp(-t/.24)+1100*np.exp(-t/.8)),np.minimum(1,t/.05)*np.exp(-t/.42)*roll),240)),0,-2)
    for q in range(3): put(m,norm(hp(into_flesh(q),300)),.004+.018*q,-3,g.uniform(-.4,.4))
    c=fit(norm(rec(CAMP[1],.2+.4*i,2.4,.95)),n); put(m,shape(c,np.minimum(1,t/.25)*np.exp(-np.maximum(0,t-.5)/.8)),0,-10); bits(m,g,['impactSoft_medium','footstep_carpet','impactSoft_heavy'],11,.3,1.7,-13,(.7,1.15)); put(m,crackle(n,g,46,.1,1.8,1800),0,-16); return ends(tilt(squash(m,-13,2.2,.003,.14,2),[-8,-6,-5,-6,-10,-15,-25],head=.4,k=.7),.0004,.8)
def all_gifts():
    out('gift',gift(),-10.5); out('shine',shine(),-18); out('taken',taken(),-13); out('stim',stim(),-12); out('twice',twice(),-13); out('hot',hot(),-11); out('deepfreeze',deepfreeze(),-10); out('ended',ended(),-17)
    out('belly',belly(),-13); out('fuse',fuse(),-10); out('swells',swells(),-11)
    for i in (0,1): out(f'erupt{i}',erupt(i),-8)
MONO=('shine','belly','fuse','swells','gift')
if __name__=='__main__':
    import pack; pack.LOOPS|={'shine','belly'}; OUT.clear(); all_gifts(); print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack.pack(sys.argv[1],dict(OUT),'sounds8','4',MONO)
