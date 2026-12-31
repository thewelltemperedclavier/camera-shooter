# The gun, bullet hits, the marks on the display and the end of a round.
from kit import *; import rifle as r
A=G+'Master Tracks/AR-15/'; P=G+'Prepared SFX/'; IM=N+'impact-sounds/'; OG=N+'opengameart/'; FS=N+'freesound/'; SF=N+'sci-fi-sounds/'
C={'blast': 1.7495, 'crack': 1.5751, 'thump': -12, 'growl': -5.6116, 'wet': -9, 'tail': -6.0, 'ride': 17.8787, 'dec': 0.0555, 'dsat': 1.4514, 'air_len': 0.4668, 'bright': 7219.8604, 'bolt': -11.2024, 'low': -3, 'mid': -0.1446, 'high': 0}      # found by a search for the mix a sound recogniser is surest about
AIR=room(.5,7,1.,7200); OUT={}
def out(name,x,lev,top=.97,**k): x=limit(level(wide(x),lev),top); OUT[name]=x; save('s_'+name,x); return x
def norm(x): return x/(np.abs(x).max()+1e-9)

# ---- the rifle: a real shot, held up as it dies away, with a low push, the bolt, a room round it and a real echo behind it
SHAPE=[(0,0),(.003,-.5),(.015,-3.5),(.035,-9),(.06,-14.5),(.09,-19),(.14,-23),(.25,-28),(.42,-36),(.62,-50)]; TONE=[-10,-6.5,-5,-6,-9,-13.5,-22]
def shot(i):
    a=C; n=int(.62*R); m=np.zeros((n,2)); g=np.random.default_rng(140+i); f,at,side,pitch=r.SHOTS[i]; at=r.start(f,at,side)-.0004; x=norm(mono(rec(f,at,.2,pitch,side))[:int(.2*R)]); raw=hp(x,60); t=tm(len(x)); x=sat(raw*2.4,1.)*db(np.minimum(a['ride'],t/.0032*1.05)); b=shape(norm(x),fall(len(x),a['dec'],.012))
    dry=np.zeros((int(.24*R),2)); put(dry,b,0,a['blast']); put(dry,hp(b,1900)[:int(.05*R)],0,a['crack']); put(dry,r.thump(i),.0012,-10); put(dry,r.growl(i),.0015,a['growl']); dry=sat(dry*.95,a['dsat'])
    put(m,wet(dry,AIR,-14),0); k=(i*37)%3; tl=norm(rec(P+'AR-15/D_24P.wav',.654+.02*k,.5)); put(m,ends(hp(tl,200),.03,.3),.045,0)
    m=tilt(m,np.array(TONE)+g.uniform(-1,1,7)*.8); m=mould(m,SHAPE); put(m,hp(raw,1200)[:int(.012*R)]*fall(int(.012*R),.003,.002),0,2); put(m,r.bolt(i),.043+g.uniform(-.004,.006),-17+g.uniform(-2,1),.12); return ends(lp(m,15500),.0002,.18)
def tail():      # rings on after the last shot
    n=int(1.7*R); m=np.zeros((n,2)); put(m,norm(rec(P+'AR-15/D_24P.wav',.66,1.7)),0,0); put(m,norm(rec(P+'AK-47/C_31P.wav',r.start(P+'AK-47/C_31P.wav',.6,0)+.12,1.6,.92)),.03,-3); m=lp(hp(m,170),6500,1); return ends(shape(m,np.minimum(1,tm(n)/.02)),.012,1.0)
def tink(seed):      # an empty case on the floor
    g=np.random.default_rng(seed); n=int(.5*R); m=np.zeros(n); at=0.; gap=g.uniform(.11,.17); amp=1.; modes=np.array([2870,4130,5560,7420,9650,12100])*g.uniform(.94,1.06)
    for b in range(4+seed%2):
        k=int(at*R); l=min(n-k,int(.12*R)); t=tm(l); y=sum(g.uniform(.3,1)*np.sin(2*np.pi*f*t+g.uniform(0,6))*np.exp(-t/g.uniform(.008,.034)) for f in modes*g.uniform(.995,1.005)); y+=hp(noise(l,g),5000)*np.exp(-t/.0016)*3; m[k:k+l]+=y*amp; at+=gap; gap*=g.uniform(.5,.68); amp*=g.uniform(.4,.66)
        if at>.42: break
    return ends(wet(m,room(.25,seed+50,.7,9000),-10)[:n],.0002,.12)

# ---- handling the rifle
small=room(.22,11,.6,8000)
def handle(x): return bell(wet(hp(x,190),small,-13),2600,2.5,.8)
def cloth(kind,i,sec,p=1.): return ends(hp(norm(rec(F+f'foley/foley-fabric-{kind}.flac',0,sec,p)),260),.01,.08)
def handling():
    out('mag_out',handle(ends(rec(A+'D_5.wav',1.215,.56,.97),.002,.12)),-13.5); out('mag_in',handle(ends(rec(A+'D_4.wav',.94,.52,.96),.002,.12)),-12); out('bolt',handle(ends(rec(A+'D_13.wav',.37,.3,.95),.002,.12)),-12); out('dry',handle(ends(rec(A+'D_16.wav',.366,.2,.97),.001,.08)),-17)
    x=np.zeros((int(.36*R),2)); put(x,cloth('slide',0,.3,1.25),0,0); put(x,ends(norm(rec(A+'D_18.wav',.36,.12)),.002,.05),.07,-15); out('raise',ends(x,.005,.1),-23); x=np.zeros((int(.3*R),2)); put(x,cloth('touch',0,.25,1.05),0); put(x,ends(norm(rec(A+'D_20.wav',.36,.1)),.002,.04),.05,-14); out('lower',ends(x,.005,.1),-24)

# ---- where bullets land
def wall(i):
    g=np.random.default_rng(300+i); n=int(.55*R); m=np.zeros((n,2)); put(m,norm(rec(IM+f'impactMining_00{i%5}.mp3',0,.3,g.uniform(1.1,1.35))),0,-2); put(m,ends(sat(bp(noise(int(.05*R),g),500,5200)*fall(int(.05*R),.007),3),.0003,.01),0,-1); put(m,norm(rec(OG+f'ground_slam-{2+i%2}.mp3',.003,.2,1.5)),0,-8)
    for k in range(9): put(m,ends(norm(rec(IM+f'impactGeneric_light_00{g.integers(5)}.mp3',0,.07,g.uniform(1.6,2.6))),.001,.03),.07+g.random()**1.5*.38,-21-9*g.random(),g.uniform(-.6,.6))
    d=hp(noise(n,g,True),2600); put(m,shape(d,np.exp(-tm(n)/.09)*np.minimum(1,tm(n)/.02)),0,-19); return ends(hp(m,130),.0003,.15)
def metal(i):
    g=np.random.default_rng(400+i); n=int(.6*R); m=np.zeros((n,2)); put(m,norm(rec(IM+f'impactPlate_medium_00{i%5}.mp3',0,.4,g.uniform(1.15,1.5))),0,0); put(m,norm(rec(IM+f'impactMetal_light_00{(i*2)%5}.mp3',0,.4,g.uniform(.85,1.1))),.001,-3); put(m,ends(sat(hp(noise(int(.03*R),g),1800)*fall(int(.03*R),.004),4),.0002,.01),0,-2)
    if i%2==0: k=int(.42*R); t=tm(k); f=g.uniform(4200,5200)*np.exp(-t/.33)+260*np.sin(2*np.pi*g.uniform(17,26)*t); y=np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-t/.1)*np.minimum(1,t/.012)+bp(noise(k,g),2500,7000)*np.exp(-t/.07)*.5; put(m,ends(y,.002,.1),.012,-13,g.uniform(-.5,.5))
    for k in range(12): l=int(.004*R); put(m,hp(noise(l,g),4000)*fall(l,.0009)*3,.01+g.random()**1.6*.3,-14-10*g.random(),g.uniform(-.7,.7))
    return ends(wet(m,small,-12)[:n],.0003,.2)
def damp(fs,taus,amps,n): t=tm(n); return sum(a*np.sin(2*np.pi*f*t)*np.exp(-t/k) for f,k,a in zip(fs,taus,amps))
def marks():
    n=int(.1*R); g=np.random.default_rng(5); y=damp([1950,3300,820],[.0035,.0025,.006],[.8,.5,.9],n)+bp(noise(n,g),1800,9000)*fall(n,.0022)*2.6; out('tick',ends(y,.0003,.03),-21)
    n=int(.32*R); y=damp([2640,3960,5310,7900],[.09,.06,.04,.02],[1,.55,.4,.3],n)+hp(noise(n,g),3500)*fall(n,.002)*1.5+damp([310],[.03],[.7],n); out('head',ends(y,.0004,.1),-20)
    n=int(.3*R); y=damp([1480,2220],[.02,.014],[.8,.5],n); k=int(.062*R); z=np.zeros(n); z[k:]=damp([1110,1665,555],[.06,.035,.05],[1,.5,.6],n-k); z[k:]+=hp(noise(n-k,g),2500)*fall(n-k,.002); out('kill',ends(y+z+sat(sweep(n,210,85,.03)*fall(n,.04),2)*.6,.0004,.1),-18.5)
# ---- the end of a round
def horn(f,sec,rise=.04,open_=2600,g=None):      # a soft brass-like note, brighter as it swells
    n=int(sec*R); t=tm(n); y=np.zeros((n,2))
    for c,det in enumerate((-.0022,.0025)):
        ph=2*np.pi*f*(1+det)*t+.004*f*np.sin(2*np.pi*5.1*t)*np.minimum(1,t/.5)/5.1*2*np.pi*.5
        for h in range(1,12): fc=open_*(.25+.75*np.minimum(1,t/(rise*3))*np.exp(-t/(sec*.55))); y[:,c]+=np.sin(h*ph+h*c)*h**-1.05/(1+(h*f/fc)**2)
    return shape(y,np.minimum(1,t/rise)**1.4*np.exp(-t/(sec*.36)))
def stings():
    big=room(1.5,31,2.2,5200); n=int(2.7*R); k=int(.5*R); hit=sat(sweep(k,120,43,.05)*fall(k,.13,.02),2)
    m=np.zeros((n,2)); put(m,hit,0,-3); put(m,hit,.34,0)
    for at,notes,v in ((0,(146.83,220.,293.66),-6),(.17,(164.81,246.94,329.63),-6),(.34,(146.83,220.,293.66,369.99,440.),-2)):
        for q,f in enumerate(notes): put(m,horn(f,.42 if at<.3 else 2.2,.02 if at<.3 else .035,6500),at,v-1.5*q,(q%3-1)*.4)
    out('win',ends(wet(m,big,-9)[:n],.002,.7),-16)
    m=np.zeros((n,2)); put(m,hit,0,0); t=tm(n)
    for q,(f,v) in enumerate(((73.42,0),(110.,-3),(146.83,-4),(174.61,-5),(155.56,-9))): put(m,horn(f,2.6,.05,2600),0,v,(q%3-1)*.4)
    y=horn(174.61,.5,.03,3000); put(m,y,0,-3,.2); y=horn(155.56,2.0,.05,2700); put(m,y,.45,-2,-.2); put(m,hit,.45,-4)
    out('lose',ends(moving_lp(wet(m,big,-9)[:n],3800*np.exp(-t/1.1)+250),.002,.8),-15)
    k=int(.16*R); t=tm(k); y=np.sin(2*np.pi*784*t)*np.exp(-t/.045)+.35*np.sin(2*np.pi*1568*t)*np.exp(-t/.02)+.5*np.sin(2*np.pi*196*t)*np.exp(-t/.02); out('beep',ends(wet(y,small,-14)[:k],.0015,.05),-20)

def all_():
    for i in range(6): out(f'rifle{i}',shot(i),-9.5)
    out('tail',tail(),-19.5)
    for i in range(5): out(f'case{i}',tink(60+i),-30)
    handling()
    for i in range(5): out(f'wall{i}',wall(i),-20); out(f'metal{i}',metal(i),-16.5)
    marks(); stings()
if __name__=='__main__': all_()
