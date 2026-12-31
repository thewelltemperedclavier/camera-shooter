# The arc gun and the freeze gun: lightning out of a glass ball, gas under pressure, and ice that forms, cracks and falls to the floor.
from sounds import *; from guns import NV; import sys
g_=np.random.default_rng
def buzz(n,g,f0,f1,tau,rough=.25,lo=900,hi=9000):      # a long spark is many short ones, one after the other: f0 to f1 a second
    t=0.; z=np.zeros((n,2)); k=int(.007*R)
    while t<n/R:
        f=f1+(f0-f1)*np.exp(-t/tau); a=int(t*R); c=noise(k,g,True)*fall(k,.0009+.0012*g.random())[:,None]*g.uniform(1-rough*1.6,1+rough)*4; q=c[:max(0,n-a)]; z[a:a+len(q)]+=q; t+=(1/f)*g.uniform(1-rough,1+rough)
    return bp(z,lo,hi,1)
def crack(g,tau=.004,lo=700): n=int(.05*R); return sat(hp(noise(n,g,True),lo)*fall(n,tau)[:,None]*7,1.6)
def sizzle(at,sec,p=1.): return hp(norm(rec(OG+'electric-1.mp3',at,sec,p)),500)
def arcshot(i, rate=(250,118), hold=1.6, snap=2., low=3.):
    g=g_(4000+i); n=int(1.05*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.0045,420),0,1+snap); put(m,crack(g,.003,900),.066+.02*g.random(),-6+snap,-.3); put(m,crack(g,.0025,1100),.15+.03*g.random(),-10+snap,.3)      # lightning strikes more than once
    k=int(.3*R); put(m,ends(sat(sweep(k,(150,140,162,146)[i],44,.035)*fall(k,.07,.015),3.),.0006,.08),0,-3+low)                    # the push
    e=np.exp(-np.maximum(0,t-.11*hold)/(.085*hold)); wob=1+.35*lp(g.standard_normal(n)*20,30,1); z=buzz(n,g,rate[0]*g.uniform(.94,1.06),rate[1],.12,.16,1300,12500); put(m,shape(z,e*wob),.002,2)       # the bolt itself: it tears the air a couple of hundred times a second
    w=lp(sat(lp(buzz(n,g,rate[0]*.5,rate[1]*.5,.12,.2,60,2600),1100)*5,2.4),1500); put(m,shape(w,e),.002,-5+low)                       # and the growl under it
    h=2*np.pi*np.cumsum(120*(1+.35*np.exp(-t/.05)))/R; hum=sat(np.sin(h)+.8*np.sin(2*h+1)+.7*np.sin(3*h)+.6*np.sin(5*h)+.5*np.sin(9*h)+.4*np.sin(15*h),2.6); put(m,shape(bp(hum,90,4200,1),e*wob),.003,-8+low)
    x=sizzle(.05+.55*i,1.,g.uniform(.95,1.15)); put(m,shape(x,np.exp(-tm(len(x))/.26)*np.minimum(1,tm(len(x))/.02)),.03,-3)
    for q in range(6): put(m,crack(g,.0014,1800)[:int(.012*R)],.26+.09*q+g.uniform(0,.07),-14-2*q,g.uniform(-.7,.7))              # the last sparks
    m=tilt(m,[-13,-7.5,-7.5,-6,-5.2,-6.6,-13],head=.3,k=.9); m=mould(m,[(0,0),(.01,-.5),(.06,-2.5),(.13*hold,-4),(.22*hold,-9),(.36*hold,-18),(.6,-29),(1.05,-50)],most=15); return ends(wet(m,AIR,-13)[:n],.0002,.3)
def shocked(i):      # the bolt lands: a snap and a rattle of sparks
    g=g_(4040+i); n=int(.5*R); t=tm(n); m=np.zeros((n,2)); put(m,crack(g,.0035,1100),0,1); put(m,crack(g,.002,1500),.03+.03*g.random(),-3); z=buzz(n,g,(620,540,680,580)[i],330,.12,.42,1500,12000); put(m,shape(z,np.exp(-t/.085)),.001,1)
    e=sizzle(.3+.7*i,.45,g.uniform(1.1,1.35)); put(m,shape(e,fall(len(e),.13)),.005,0); q=.06
    while q<.38: put(m,crack(g,.0009,2000)[:int(.007*R)],q,-7-26*q+g.uniform(-3,2),g.uniform(-.5,.5)); q+=g.exponential(.02)
    k=int(.1*R); put(m,ends(sat(sweep(k,170,80,.02)*fall(k,.022),2.),.0006,.03),0,-13); return ends(wet(m,small,-14)[:n],.0002,.16)
def arc_up():      # the ball fills: a hum that climbs, sparks that come closer together, a relay that shuts
    n=int(.98*R); t=tm(n); u=np.minimum(1,t/.82); g=g_(4080); ph=2*np.pi*np.cumsum(82+150*u**1.6)/R; e=(.15+.85*u**1.3)*np.where(t<.82,1,np.exp(-(t-.82)/.03)); h=sat(np.sin(ph)+.7*np.sin(2*ph)+.6*np.sin(3*ph+.5)+.4*np.sin(7*ph),1.8)
    m=wide(bp(h,90,3600,1)*e*.3); w=2*np.pi*np.cumsum(900+2300*u**1.4)/R; m+=np.stack([np.sin(w*(1+d)) for d in (-.002,.002)],1)*(e*.05)[:,None]; q=0.
    while q<.8: put(m,crack(g,.0014,1700)[:int(.01*R)],q,-15+9*q/.8+g.uniform(-3,1),g.uniform(-.5,.5)); q+=.10*(1-.8*q/.8)*g.uniform(.6,1.4)
    put(m,ends(norm(rec(NV+'O_9.wav',.775,.07,.8)),.001,.04),.82,-7); put(m,crack(g,.003,900),.822,-10); return ends(m,.015,.1)
# ---- cold
def glint(g,n,count,lo,hi,span,tau=.05):      # tiny crystals that ring, each at its own height
    m=np.zeros((n,2))
    for q in range(count): k=int(min(.35,tau*7)*R); f=lo*(hi/lo)**g.random(); put(m,ends(damp([f,f*2.76,f*5.4],[tau*g.uniform(.6,1.3),tau*.4,tau*.2],[1,.45,.2],k),.0003,.03),span*g.random()**1.5,-4*g.random()-2,g.uniform(-.7,.7))
    return m
def gas(n,g,lo,hi,rise,tau): t=tm(n); x=noise(n,g,True); return shape(bp(x,lo,hi,1)+bell(bp(x,lo,hi,1),2600,9,1.2)*.5,np.minimum(1,t/rise)*np.exp(-np.maximum(0,t-rise)/tau))*3.2
def frostshot(i):      # short, because six of them come in a second
    g=g_(4100+i); n=int(.42*R); m=np.zeros((n,2)); put(m,gas(n,g,900,11000,.006,.12),0,2); x=norm(rec(OG+'spray-2.mp3',.15+.4*i,.4,g.uniform(.8,.95))); put(m,shape(x,np.exp(-tm(len(x))/.16)),.0,0)
    k=int(.2*R); put(m,ends(sat(sweep(k,(150,162,140,156)[i],62,.03)*fall(k,.04,.006),2.),.0012,.05),0,-9); put(m,ends(lp(norm(rec(IM+f'impactSoft_medium_00{i}.mp3',0,.15,1.3)),1700),.0005,.05),0,-13)
    put(m,glint(g,n,7,3100,8200,.16,.035),.012,-13); put(m,ends(norm(rec(IM+f'impactGlass_light_00{i}.mp3',0,.2,1.5)),.0005,.08),.006,-15); return ends(wet(m,small,-15)[:n],.0006,.2)
def vent():      # the valve opens and lets the pressure out
    g=g_(4140); n=int(.72*R); t=tm(n); m=np.zeros((n,2)); put(m,ends(norm(rec(NV+'O_9.wav',.775,.07,1.1)),.001,.04),0,-9); x=gas(n,g,1400,11000,.02,.2); put(m,shape(x,.7+.3*np.sin(2*np.pi*(21-9*t)*t)),.012,-1); put(m,ends(norm(rec(OG+'hiss-2.mp3',0,.6,1.1)),.01,.3),.02,-6); put(m,glint(g,n,6,3600,8000,.5,.04),.05,-19); return ends(m,.001,.3)
def icehit(i):      # it freezes over where the cold lands
    g=g_(4160+i); n=int(.5*R); m=np.zeros((n,2)); put(m,ends(norm(rec(OG+f'ice-{[4,3,1,2][i]}.mp3',[.0,.1,.2,.35][i],.42,g.uniform(1.25,1.5))),.002,.15),0,-1); put(m,gas(n,g,1800,9000,.003,.05),0,-9); put(m,glint(g,n,9,2600,7600,.22,.04),.0,-11)
    q=0.
    while q<.28: put(m,crack(g,.0008,2200)[:int(.006*R)],q,-13-22*q,g.uniform(-.5,.5)); q+=g.exponential(.012)
    return ends(wet(m,small,-14)[:n],.0008,.2)
def frozen(i):      # all of it is ice now: a creak that runs through it, and a dull knock as it locks
    g=g_(4200+i); n=int(1.25*R); m=np.zeros((n,2)); a=norm(rec(OG+f'ice-{[1,2][i]}.mp3',0,1.2,(.82,.9)[i])); put(m,a,0,0); put(m,norm(rec(OG+f'ice-{[2,1][i]}.mp3',.2,.8,1.25)),.03,-6); put(m,shape(gas(n,g,700,6500,.10,.28),1+.3*np.sin(2*np.pi*9*tm(n))),.0,-7); q=0.
    while q<.7: put(m,crack(g,.0012,1300)[:int(.01*R)],q,-9-14*q+g.uniform(-3,2),g.uniform(-.5,.5)); q+=g.exponential(.010+.03*q)
    k=int(.35*R); put(m,ends(sat(sweep(k,92,55,.05)*fall(k,.06,.02),1.6),.004,.1),.05,-15); put(m,ends(norm(rec(IM+f'impactGlass_medium_00{i}.mp3',0,.4,.62)),.0005,.2),.055,-5); put(m,glint(g,n,14,2400,7000,.5,.07),.04,-14); return ends(wet(m,small,-11)[:n],.001,.4)
def shattered(i):      # it goes to pieces
    g=g_(4240+i); n=int(1.6*R); m=np.zeros((n,2)); k=int(.4*R); put(m,ends(sat(sweep(k,(170,158,182)[i],50,.03)*fall(k,.05,.012),2.8),.0008,.1),0,-11); put(m,crack(g,.004,1100),0,0)
    for j,(nm,q,p,v,t) in enumerate((('heavy',i,.86,0,0),('heavy',(i+2)%5,1.05,-3,.018),('medium',(i+1)%5,.9,-4,.05),('heavy',(i+3)%5,1.3,-7,.09))): put(m,ends(norm(rec(IM+f'impactGlass_{nm}_00{q}.mp3',0,.7,p*g.uniform(.95,1.05))),.0004,.3),t,v,(-.3,.3,-.5,.5)[j])
    put(m,ends(norm(rec(OG+f'ice-{[3,4,1][i]}.mp3',0,.8,1.15)),.001,.3),0,0); put(m,ends(norm(rec(OG+f'ice-{[1,2,2][i]}.mp3',.1,.8,1.4)),.001,.3),.03,-3,.3); t=.12
    for q in range(17): p=g.uniform(1.1,2.1); put(m,ends(norm(rec(IM+f"impactGlass_{['light','medium'][q%4==0]}_00{g.integers(5)}.mp3",0,.3,p)),.0004,.12),t,-9-11*(t/1.2)+g.uniform(-4,2),g.uniform(-.8,.8)); t+=g.exponential(.03+.05*t)      # the pieces land
    t=.05
    for q in range(9): put(m,ends(lp(norm(rec(IM+f'impactMining_00{g.integers(5)}.mp3',0,.4,g.uniform(1.1,1.8))),7500),.0005,.15),t,-9-9*t+g.uniform(-3,2),g.uniform(-.7,.7)); t+=g.exponential(.05+.06*t)      # and the heavy ones
    put(m,glint(g,n,8,2600,6200,.3,.03),.02,-24); return ends(wet(m,small,-11)[:n],.0004,.5)
def clinked(i):      # one piece on the floor
    g=g_(4300+i); n=int(.3*R); m=np.zeros((n,2)); put(m,ends(norm(rec(IM+f'impactGlass_light_00{i}.mp3',0,.25,g.uniform(1.15,1.5))),.0004,.1),0,0); f=g.uniform(1900,2900); put(m,ends(damp([f,f*1.62,f*2.7],[.022,.014,.008],[1,.7,.4],int(.15*R)),.0003,.05),0,-6); return ends(m,.0003,.15)
MONO4=[f'shock{i}' for i in range(4)]+[f'icehit{i}' for i in range(4)]+[f'freeze{i}' for i in range(2)]+[f'shatter{i}' for i in range(3)]+[f'clink{i}' for i in range(5)]
def all_cold():
    for i in range(4): out(f'arc{i}',arcshot(i),-8.5); out(f'frost{i}',frostshot(i),-12.5); out(f'shock{i}',shocked(i),-12); out(f'icehit{i}',icehit(i),-14.5)
    out('arcup',arc_up(),-20); out('vent',vent(),-18)
    for i in range(2): out(f'freeze{i}',frozen(i),-11.5)
    for i in range(3): out(f'shatter{i}',shattered(i),-9)
    for i in range(5): out(f'clink{i}',clinked(i),-18)
if __name__=='__main__':
    from pack import pack; all_cold(); [save(k,v) for k,v in OUT.items()] ; print({k:round(len(v)/R,2) for k,v in OUT.items()})
    if len(sys.argv)>1: pack(sys.argv[1],dict(OUT),'sounds4',mono=MONO4)
