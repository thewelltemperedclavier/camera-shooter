# Parts of the rifle shot, cut from real recordings of rifles.
from kit import *
A=G+'Master Tracks/AR-15/'; P=G+'Prepared SFX/'
# (file, start of the shot, microphone, pitch) for the blast that each version is built on
SHOTS=[(P+'AR-15/D_32P.wav',.7037,1,1.),(A+'D_29.wav',.6343,0,.97),(P+'AR-15/D_32P.wav',5.6,0,1.03),(A+'D_27.wav',.5029,1,1.),(P+'AK-47/C_28P.wav',.6112,1,1.06),(A+'D_27.wav',4.78,0,1.02)]
def start(path, near, side):      # exact first moment of a shot close to a time
    x=np.abs(whole(path)[:,side]); a=int((near-.06)*R); b=int((near+.12)*R); s=x[a:b]; return (a+int(np.argmax(s>s.max()*.12)))/R
def blast(i, long=.16):
    f,at,side,pitch=SHOTS[i]; at=start(f,at,side)-.0006; x=mono(rec(f,at,long,pitch,side)); x=x/np.abs(x[:int(.02*R)]).max(); n=len(x); t=tm(n)
    x=hp(x,55); x=sat(x*2.4,1.)                                   # flatten the first crack, so that what follows is heard
    ride=db(np.minimum(26,t/.0032*1.05)); x=x*ride; x=x/np.abs(x).max()      # hold the blast up as it dies away
    return shape(x,fall(n,.030,.012))
def thump(seed, f0=172, f1=58, long=.2):
    g=np.random.default_rng(seed); n=int(long*R); s=sweep(n,f0*g.uniform(.97,1.03),f1,.030)*fall(n,.040,.012); s=sat(s*1.0,2.6); return ends(s,.0008,.03)
def growl(seed, long=.14):      # the push of air that small speakers can still play
    g=np.random.default_rng(seed); n=int(long*R); x=bp(noise(n,g),230,900)*1.9; return ends(sat(x*fall(n,.026,.006),2.2),.0005,.02)
def bolt(seed): f=[(A+'D_7.wav',.10+.262),(A+'D_12.wav',.318),(A+'D_13.wav',.372)][seed%3]; return ends(mono(rec(f[0],f[1],.11,1.02+.02*(seed%4),0)),.001,.03)
