# The drones and their shots, explosions and the airstrike.
from sounds import *; from rotor import loop
hall=room(.6,21,1.4,5200)
def charge(sec=1.):      # winds up while the eye flares, and stops dead just before the shot
    n=int(sec*R); t=tm(n)/sec; g=np.random.default_rng(3); f=170*np.exp(1.62*t**1.3); ph=2*np.pi*np.cumsum(f)/R; tr=.5+.5*np.sin(2*np.pi*np.cumsum(9+30*t**1.6)/R); y=np.sin(ph+1.5*np.sin(ph*1.006)*(.4+.8*t))*.55+np.sin(ph*1.498+1.1*np.sin(ph*.5))*.4+np.sin(ph*.5)*.35; y=sat(y*tr,1.6)*(.14+.86*t**1.6)
    air=bp(noise(n,g,True),700,4200)*(t**2.2*.8)[:,None]; s=np.zeros(n); z=np.zeros(n)
    for k,at in enumerate((0,.08)): m=int(.05*R); s[int(at*R):int(at*R)+m]+=np.sin(2*np.pi*(880+130*k)*tm(m))*np.minimum(1,tm(m)/.003)*np.exp(-tm(m)/.018)*.45      # two short pips: this one is about to fire
    for q in range(26): a=int((g.random()**.6)*(n-900)); l=int(g.uniform(.001,.005)*R); z[a:a+l]+=noise(l,g)*g.uniform(.3,1.4)*(a/n)**1.5      # little arcs
    y=wide(lp(y,4200)+s+hp(z,1800)*.9)+air; e=np.ones(n); k=int(.045*R); e[-k:]=np.linspace(1,0,k)**.5; return wet(shape(y,e),small,-10)[:n+int(.05*R)]
def cannon(i):
    g=np.random.default_rng(500+i); p=[1.,.93,1.07][i%3]; n=int(.75*R); m=np.zeros((n,2)); t=tm(n); f=(150+2500*np.exp(-t/.028)+500*np.exp(-t/.11))*p; ph=2*np.pi*np.cumsum(f)/R; y=np.sin(ph+2.2*np.sin(ph*.5)*np.exp(-t/.07))+.5*np.sin(ph*2.02+1.2*np.sin(ph*1.5)); y=sat(y*np.exp(-t/.085),2.6)
    put(m,y,0,-3); k=int(.25*R); f0=SF+f'laserLarge_00{[0,2,4][i%3]}.mp3'; put(m,ends(hp(norm(rec(f0,0,.6,.9*p)),200),.001,.2),.004,-7); b=norm(mono(rec(P+'AK-47/C_28P.wav',r.start(P+'AK-47/C_28P.wav',[.6,3.27,6.02][i%3],0),.12,.62))); put(m,lp(shape(sat(b*3,1),fall(len(b),.035,.01)),4200),0,-2)
    put(m,sat(sweep(k,150*p,44,.04)*fall(k,.06,.02),2),0,-7); put(m,shape(bp(noise(n,g,True),900,6500),np.exp(-t/.05)),0,-6); m=wet(m,hall,-10)[:n]; m=mould(m,[(0,0),(.01,-1),(.05,-4),(.12,-10),(.25,-18),(.45,-30),(.75,-50)],10); return ends(bell(lp(hp(m,55),11000),420,2,.8),.0004,.2)
def flyby(i):      # a bolt going past the ear
    g=np.random.default_rng(600+i); n=int(.7*R); t=tm(n)-.24; w=.07; e=1/(1+(t/w)**2)**1.2; e*=np.where(t>0,np.exp(-t/.16),1); f=(470-190*np.tanh(t/.06))*[1,.9,1.12][i%3]; ph=2*np.pi*np.cumsum(f)/R; hum=np.sin(ph+.7*np.sin(ph*.5))*.5+np.sin(ph*2.01)*.2; air=noise(n,g,True); air=moving_lp(air,900+7500*e); y=wide(hum*e*.35)+shape(bp(air,260,10000,1),e)*3; return ends(wet(y,hall,-15)[:n],.02,.25)
def hurt(i):
    g=np.random.default_rng(700+i); n=int(.7*R); m=np.zeros((n,2)); t=tm(n); k=int(.4*R); put(m,sat(sweep(k,185,42,.055)*fall(k,.09,.04),3),0,1.5); put(m,norm(rec(IM+f'impactPunch_heavy_00{i}.mp3',0,.3,.8)),0,0); put(m,norm(rec(IM+f'impactPlate_heavy_00{i}.mp3',0,.3,.7)),.004,-7); y=np.zeros(n)
    for q in range(34): a=int(g.random()**1.5*.42*R); l=int(g.uniform(.002,.009)*R); y[a:a+l]+=(sat(np.sin(2*np.pi*g.uniform(90,140)*tm(l)*8),6)*.6+noise(l,g)*2)*g.uniform(.3,1)
    put(m,hp(y*np.exp(-t/.16),1400),0,-7); put(m,np.sin(2*np.pi*3150*t)*np.minimum(1,t/.03)*np.exp(-t/.22),.02,-30); return ends(wet(m,small,-10)[:n],.0004,.25)
def fizz(i):      # a bolt shot out of the air
    g=np.random.default_rng(750+i); n=int(.4*R); t=tm(n); y=hp(noise(n,g),1800)*np.exp(-t/.045)*2; f=900+2600*np.exp(-t/.03); y+=np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-t/.05)*.8; k=int(.12*R); y[:k]+=sat(sweep(k,260,90,.02)*fall(k,.03),2); return ends(wet(y,small,-10)[:n],.0004,.15)
FAR=[(P+'AK-47/C_31P.wav',.6,.62),(P+'Tikka/W_24P.wav',.7546,.7),(P+'Nova/O_17P.wav',.6939,.52),(P+'AR-15/D_24P.wav',.5489,.68)]
def blastwave(i,big=0):      # a machine blowing up: a real shot from a distance, slowed down, with a fireball, a push and bits of metal
    g=np.random.default_rng(800+i+big*50); sec=1.9+1.1*big; n=int(sec*R); t=tm(n); m=np.zeros((n,2)); f,at,p=FAR[(i*2+(i>1)+big)%4]; p*=1-.22*big; b=norm(rec(f,r.start(f,at,0)-.002,sec,p)); b=mould(b,[(0,0),(.03,-2),(.1,-7),(.25,-12),(.6,-18),(1.1,-26),(sec,-42)] if not big else [(0,0),(.06,-1),(.25,-6),(.7,-12),(1.4,-20),(2.2,-28),(sec,-46)],12,.03); put(m,b,0,0)
    x=noise(n,g,True); k=np.arange(0,sec+.05,.03); rum=np.interp(t,k,1+.45*g.standard_normal(len(k))); edge=220+7000*np.exp(-t/(.08+.05*big))+1100*np.exp(-t/(.4+.3*big)); body=shape(moving_lp(x,edge),(np.exp(-t/(.13+.1*big))+.22*np.exp(-t/(.45+.35*big)))*np.clip(rum,.3,2)*np.minimum(1,t/.004)); put(m,sat(norm(body)*2,1.3),.002,-7)
    k=int((.45+.3*big)*R); put(m,sat(sweep(k,96-14*big,36,.1)*fall(k,.10+.08*big,.03),2),.004,-11+2*big)
    if not big:
        for q in range(9): f=g.choice(['impactPlate_light','impactMetal_light','impactPlate_medium']); put(m,ends(norm(rec(IM+f'{f}_00{g.integers(5)}.mp3',0,.22,g.uniform(.9,1.5))),.001,.08),.2+g.random()**1.2*1.2,-25-8*g.random(),g.uniform(-.8,.8))
        z=np.zeros(n)
        for q in range(40): a=int((.05+g.random()**1.5*.7)*R); l=int(g.uniform(.0015,.006)*R); z[a:a+l]+=noise(l,g)[:len(z[a:a+l])]*g.uniform(.4,1.6)
        put(m,hp(z,2600),0,-17)
    m=squash(m,-14,2.,.003,.12,2); return ends(tilt(m,[-9,-6,-5,-7,-11,-16,-26] if not big else [-6,-5,-6,-8,-13,-18,-28],k=.6),.0003,.5)
def strain(sec=2.):      # a badly hit drone: arcing, looped
    g=np.random.default_rng(9); n=int(sec*R); y=np.zeros(n)
    for q in range(16): a=int(g.random()*(sec-.12)*R); l=int(g.uniform(.01,.07)*R); y[a:a+l]+=sat(np.sin(2*np.pi*g.choice([100,120])*tm(l)+.6)*4+noise(l,g)*2,2)*ends(np.ones(l),.001,.006)*g.uniform(.3,1)
    return hp(y,1700)
def jet():
    n=int(3.*R); g=np.random.default_rng(77); t=tm(n)-1.35; near=1/(1+(t/.32)**2); f=1-.28*np.tanh(t/.3); x=noise(n,g,True); y=moving_lp(x,350+5200*near); y=shape(y,near**.8*(1+.2*np.interp(tm(n),np.arange(0,3.1,.04),g.standard_normal(78)))); ph=2*np.pi*np.cumsum(1850*f)/R; y=y*1.+wide((np.sin(ph)+.5*np.sin(ph*1.31)+.4*np.sin(ph*.52))*.05*near); lo=wide(lp(noise(n,g),160)*near**.5*4); return ends(sat(hp(y+lo*.5,45),1.6),.3,.7)
def radio():      # the airstrike is ready
    g=np.random.default_rng(12); n=int(.62*R); y=np.zeros(n)
    def beep(at,f,l,v): k=int(l*R); a=int(at*R); q=np.sin(2*np.pi*f*tm(k))+.3*np.sin(6*np.pi*f*tm(k)); y[a:a+k]+=ends(q,.002,.012)*v
    beep(.07,1040,.07,.6); beep(.17,1560,.13,.6); h=bp(noise(n,g),700,3600); e=np.zeros(n); e[int(.0*R):int(.06*R)]=1; e[int(.34*R):int(.43*R)]=1; e[int(.06*R):int(.34*R)]=.12; e=np.convolve(e,np.ones(160)/160,'same'); y=bp(sat(y+h*e*1.6,1.6),420,3900); return ends(wet(y,small,-16)[:n],.002,.05)
def all_drones():
    out('charge',charge(),-18.5); 
    for i in range(3): out(f'cannon{i}',cannon(i),-13); out(f'flyby{i}',flyby(i),-18); 
    for i in range(2): out(f'hurt{i}',hurt(i),-9.5); out(f'fizz{i}',fizz(i),-18)
    for i in range(4): out(f'boom{i}',blastwave(i),-9)
    for i in range(2): out(f'big{i}',blastwave(i,1),-7.5)
    out('rotor',loop(4.,118.,1),-16); out('strain',strain(),-20); out('jet',jet(),-13); out('radio',radio(),-18)
if __name__=='__main__': all_drones()
