# What a bullet sounds like on different things: glass, a TV, wood, a couch, a curtain, tiles, leaves. Plaster walls and metal are in sounds.py.
from kit import *; from sounds import out, norm, small, IM, OG, damp, OUT
RP=N+'rpg-audio/'; CA=N+'casino-audio/'; FO=F+'foley/foley-'
def pick(g,name,n,p,sec=.5,wide_=.6,ext='mp3'): return norm(rec(IM+f'{name}_00{int(g.integers(n))}.{ext}',0,sec,p)),g.uniform(-wide_,wide_)
def crack(g,sec=.03,lo=700,hi=7000,die=.004,hard=4): k=int(sec*R); return ends(sat(bp(noise(k,g),lo,hi)*fall(k,die),hard),.0002,.008)      # the bullet itself: a short, hard snap
def thud(g,f=120,to=62,die=.035): k=int(.16*R); return ends(sat(sweep(k,f,to,.02)*fall(k,die),1.6),.0004,.04)
def shard(g,f,k=1.): l=int(.034*k*R); return ends(damp([f,f*1.43,f*2.2],[.006*k,.0042*k,.003*k],[1,.6,.4],l)+hp(noise(l,g),3500)*fall(l,.0015)*.8,.0002,.006)      # one piece of glass that lands on another
def glass(i):      # breaks, and the pieces rain down
    g=np.random.default_rng(700+i); n=int(.98*R); m=np.zeros((n,2)); put(m,crack(g,.03,1300,11000,.003,5),0,0); put(m,norm(rec(IM+f'impactGlass_heavy_00{i%5}.mp3',0,.6,g.uniform(.92,1.12))),.002,-2); put(m,norm(rec(IM+f'impactPlate_light_00{(i+1)%5}.mp3',0,.25,g.uniform(1.5,1.9))),.001,-6); put(m,norm(rec(IM+f'impactGlass_medium_00{(i*2+1)%5}.mp3',0,.5,g.uniform(1.1,1.35))),.014,-5,g.uniform(-.4,.4))
    k=int(.09*R); put(m,ends(damp([2350*g.uniform(.94,1.06),3720,5480,7900],[.014,.010,.007,.005],[1,.8,.7,.5],k),.0003,.02),.0005,-7); burst=hp(noise(n,g,True),4200); put(m,shape(burst,np.exp(-tm(n)/.06)*np.minimum(1,tm(n)/.002)),.001,-9)
    for q in range(34): at=.018+g.random()**1.35*.66; put(m,shard(g,g.uniform(2900,8600),g.uniform(.7,1.7)),at,-6-15*at-7*g.random(),g.uniform(-.8,.8))
    for q in range(6): x,p=pick(g,'impactGlass_light',5,g.uniform(1.4,2.6),.3,.8); at=.06+g.random()*.5; put(m,ends(x,.0005,.06),at,-14-13*at-4*g.random(),p)
    return ends(wet(hp(m,240),small,-15)[:n],.0002,.25)
def zap(i):      # a TV's insides: an arc that buzzes with the mains and breaks off
    g=np.random.default_rng(740+i); n=int(.55*R); m=np.zeros((n,2)); t=tm(n); y=np.zeros(n); at=.0; on=1.
    while at<.5:
        k=int(at*R); l=min(n-k,int(.007*R)); y[k:k+l]+=(noise(l,g)*fall(l,.0016)*3+np.sin(2*np.pi*g.uniform(1700,2600)*tm(l))*fall(l,.0012)*.6)*on*g.uniform(.5,1.); at+=1/120*(1 if g.random()<.86 else g.uniform(.2,.6)); on=on*.0+(1. if g.random()<.90-at*.55 else .05)
    put(m,sat(bp(y,500,9500)*np.exp(-t/.26)*1.6,1.5),.008,-1); put(m,norm(rec(OG+'electric-1.mp3',.0,.5,g.uniform(.95,1.15))),.01,-10)
    for k in range(7): put(m,crack(g,.012,2500,12000,.0016,5),.02+g.random()**1.4*.38,-6-9*g.random(),g.uniform(-.6,.6))
    return ends(hp(m,260),.001,.14)
def wood(i):      # splits, with splinters ticking away
    g=np.random.default_rng(760+i); n=int(.5*R); m=np.zeros((n,2)); put(m,crack(g,.03,900,8000,.0035,5),0,0); put(m,norm(rec(IM+f'impactPlank_medium_00{i%5}.mp3',0,.35,g.uniform(.95,1.15))),.0,-1); put(m,norm(rec(OG+f'wood_chop-{1+i%5}.mp3',0,.4,g.uniform(1.05,1.25))),.001,-2); put(m,norm(rec(IM+f'impactWood_heavy_00{(i*2+1)%5}.mp3',0,.3,g.uniform(.8,.95))),.001,-5)
    for k in range(11): at=.012+g.random()**1.5*.13; put(m,crack(g,.008,1200,7000,.0014,4),at,-8-8*g.random(),g.uniform(-.5,.5))      # fibres tearing
    for k in range(6): x,p=pick(g,'impactWood_light',5,g.uniform(1.5,2.5),.12); at=.10+g.random()*.27; put(m,ends(x,.0005,.04),at,-15-9*g.random(),p)
    return ends(wet(hp(m,110),small,-14)[:n],.0002,.14)
def soft(i):      # a dull thump, cloth tearing, air and stuffing
    g=np.random.default_rng(780+i); n=int(.42*R); t=tm(n); m=np.zeros((n,2)); put(m,norm(rec(IM+f'impactSoft_heavy_00{i%5}.mp3',0,.4,g.uniform(.9,1.1))),0,-4); k=int(.12*R); put(m,ends(sat(lp(noise(k,g),420,3)*fall(k,.022,.004)*6,1.4),.0006,.03),0,-1); put(m,lp(crack(g,.03,400,3500,.006,3),4200),0,-5)
    put(m,tear(g,.075,900,5200),.004,-9); y=lp(hp(noise(n,g,True),600),3600); put(m,shape(y,np.exp(-t/.10)*np.minimum(1,t/.02)),0,-12); put(m,ends(hp(norm(rec(FO+'fabric-touch.flac',0,.3,g.uniform(1.2,1.5))),500),.002,.08),.03,-10); put(m,norm(rec(RP+'cloth3.mp3',.0,.35,g.uniform(.9,1.1))),.0,-3); put(m,norm(rec(RP+'dropLeather.mp3',.0,.3,g.uniform(.8,.95))),.0,-7); return ends(hp(m,75),.0004,.14)
def tear(g,sec,lo,hi,a=260,b=620):      # threads that give one after the other, faster and faster
    k=int(sec*R); y=np.zeros(k); at=0; 
    while at<k-90: l=int(g.uniform(30,90)); y[at:at+l]+=(noise(l,g)*np.hanning(l)*3*g.uniform(.5,1.))[:k-at]; at+=int(R/(a+(b-a)*at/k)/g.uniform(.7,1.4))
    return ends(bp(y+noise(k,g)*.25,lo,hi)*np.interp(np.arange(k)/k,[0,.1,.7,1],[.3,1,.8,0])*1.6,.001,.02)
def rip(i):      # through a curtain
    g=np.random.default_rng(800+i); n=int(.38*R); m=np.zeros((n,2)); put(m,norm(rec(IM+f'impactSoft_medium_00{i%5}.mp3',0,.3,g.uniform(1.25,1.5))),0,-9); put(m,tear(g,g.uniform(.13,.19),1100,8200),.002,-4); x=norm(rec(CA+'cards-pack-open-1.mp3',[.02,.10,.18][i],.34,g.uniform(.8,.95))); put(m,ends(hp(x,350),.004,.10),.004,1); put(m,ends(hp(norm(rec(FO+'fabric-slide.flac',.02,.32,g.uniform(1.5,1.9))),900),.002,.12),.03,-8); put(m,crack(g,.02,800,5000,.003,3),0,-6); return ends(hp(m,170),.0004,.12)
def tile(i):      # a hard snap, and stone chips skittering over the floor
    g=np.random.default_rng(820+i); n=int(.6*R); m=np.zeros((n,2)); put(m,crack(g,.03,900,7500,.0035,5),0,0); put(m,norm(rec(IM+f'impactMining_00{(i+2)%5}.mp3',0,.3,g.uniform(1.3,1.55))),0,-1); put(m,norm(rec(IM+f'footstep_concrete_00{i%5}.mp3',0,.2,g.uniform(1.2,1.5))),.001,-4); k=int(.05*R); put(m,ends(bp(noise(k,g),1700,3400)*fall(k,.007)*4,.0003,.01),.0005,-3)
    for q in range(6):      # chips that bounce: dry little knocks, no ring
        at=.04+g.random()*.15; gap=g.uniform(.05,.11); v=-9-6*g.random(); p=g.uniform(-.7,.7); f=g.uniform(1300,2900)
        while at<.5 and gap>.012: l=int(.012*R); put(m,ends(bp(noise(l,g),f*.75,f*1.5)*fall(l,.0018)*6,.0002,.004),at,v,p); at+=gap; gap*=g.uniform(.55,.78); v-=g.uniform(1.5,4)
    d=hp(noise(n,g,True),2200); put(m,shape(d,np.exp(-tm(n)/.07)*np.minimum(1,tm(n)/.015)),0,-17); return ends(wet(hp(m,150),small,-14)[:n],.0002,.16)
def leaves(i):
    g=np.random.default_rng(840+i); n=int(.55*R); m=np.zeros((n,2)); put(m,ends(norm(rec(OG+f'leaves-{2+i%2}.mp3',0,.5,g.uniform(.95,1.15))),.001,.2),0,0,.2); put(m,ends(norm(rec(OG+f'leaves-{1+(i+3)%5}.mp3',0,.4,g.uniform(.85,1.))),.002,.2),.05,-3,-.4); put(m,ends(norm(rec(FO+'fabric-slide.flac',0,.4,g.uniform(1.2,1.5))),.01,.2),.03,-7,.1); put(m,norm(rec(OG+'twig_snap-2.mp3',0,.2,g.uniform(1.0,1.25))),0,-9)
    for k in range(26): l=int(g.uniform(.004,.012)*R); f=g.uniform(1500,6000); put(m,ends(bp(noise(l,g),f*.6,f*1.6)*np.hanning(l)*3,.0005,.002),.02+g.random()**1.3*.42,-9-9*g.random(),g.uniform(-.8,.8))
    return ends(hp(m,220),.0005,.22)
def all_hits():
    for i in range(4): out(f'glass{i}',glass(i),-16)
    for i in range(2): out(f'zap{i}',zap(i),-19)
    for i in range(5): out(f'wood{i}',wood(i),-16.5)
    for i in range(4): out(f'soft{i}',soft(i),-17)
    for i in range(3): out(f'rip{i}',rip(i),-20)
    for i in range(4): out(f'tile{i}',tile(i),-17.5)
    for i in range(3): out(f'leaves{i}',leaves(i),-21)
if __name__=='__main__': all_hits()
