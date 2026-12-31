from kit import *
# Four rotors, each turning at its own changing speed. Everything repeats after `sec`, so it can be looped without a seam.
def loop(sec=4., f0=118., seed=1, spread=.035, wobble=.012, whine=.35, wash=.5, grit=2.2, top=58, tone=.95, blades=2, body=((210,5,1.2),(430,6,1.1),(950,5,1.),(2300,4,1.2)), noise_band=(700,7000)):
    g=np.random.default_rng(seed); n=int(sec*R); t=tm(n); per=lambda k:round(k*sec)/sec      # whole numbers of turns per loop
    def drift(lo,hi,cnt): return sum(g.normal()*np.sin(2*np.pi*(int(g.uniform(lo,hi)*sec)+1)/sec*t+g.uniform(0,6.28)) for _ in range(cnt))/cnt**.5
    y=np.zeros((n,2)); beat=np.zeros(n)
    for m in range(4):
        base=per(f0*(1+spread*(m-1.5)/1.5+g.uniform(-.006,.006))); ph=2*np.pi*base*t+2*np.pi*base*wobble*sec*0; w=drift(.3,2.2,4)+.35*drift(4,11,4); ph=ph+np.cumsum(w-w.mean())*2*np.pi*base*wobble/R
        v=np.zeros(n); amp=1+.16*drift(1,9,5)
        for h in range(1,top): v+=np.cos(h*ph+g.uniform(0,6.28))*h**-tone*(1+.25*np.sin(ph/blades*(1)+m)*(h%2))
        pulse=np.clip(np.cos(ph)*.5+.5,0,1)**5; air=noise(n,g); air=np.fft.irfft(np.fft.rfft(air)*((np.fft.rfftfreq(n,1/R)>noise_band[0])&(np.fft.rfftfreq(n,1/R)<noise_band[1]))/(1+np.fft.rfftfreq(n,1/R)/1800),n)
        v=v*.16*amp+air*(.35+1.5*pulse)*wash; mot=per(base*g.choice([19,21,23]))
        v+=whine*(.06*np.sin(2*np.pi*mot*t+(ph-2*np.pi*base*t)*19)+.035*np.sin(4*np.pi*mot*t+(ph-2*np.pi*base*t)*38)+.02*np.sin(2*np.pi*(mot+per(base/2))*t)); pan=[-.5,.5,-.3,.3][m]; put(y,v,0,0,pan); beat+=v
    y=np.concatenate([y,y,y]); y=hp(y,70)
    for f,gn,q in body: y=bell(y,f,gn,q)
    y=sat(y/np.abs(y).max()*1.,grit); y=lp(y,9500,1); return y[n:2*n]
