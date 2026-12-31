# Small tools for making sounds. Everything is 48 kHz floats; stereo is (n, 2).
# G, N and F are where the recordings were unpacked, W is a folder for the finished clips. Change them before running.
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
from functools import lru_cache
R = 48000; G = '/home/user/buddingmonkey/freefirearmssfxlibrary/'; N = '/home/user/work/sound/npm/x-game-sound-effects-0.2.6/package/public/sounds/'; F = '/home/user/work/sound/npm/x-fastmotion-sfx-0.7.0/package/sounds/'
db = lambda d: 10**(d/20)
@lru_cache(64)
def whole(path):
    x, r = sf.read(path, always_2d=True); from math import gcd; g = gcd(R, r); return resample_poly(x, R//g, r//g, axis=0) if r != R else x
def rec(path, at=0, length=None, pitch=1., side=None):      # a piece of a recording. side: 0 or 1 for one microphone, None for both
    x = whole(path); a = int(at*R); n = len(x)-a if length is None else int(length*R*pitch); x = x[a:a+n].copy()
    if pitch != 1: t = np.arange(0, len(x)-1, pitch); i = t.astype(int); f = (t-i)[:, None]; x = x[i]*(1-f)+x[np.minimum(i+1, len(x)-1)]*f
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    return x if side is None else np.repeat(x[:, side:side+1], 2, 1)
def wide(x): return x if x.ndim == 2 else np.repeat(x[:, None], 2, 1)
def mono(x): return x if x.ndim == 1 else x.mean(1)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, R*.49), 'low', fs=R, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=R, output='sos'), x, axis=0)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, min(b, R*.49)], 'band', fs=R, output='sos'), x, axis=0)
def bell(x, f, gain, q=1.):      # one round bump or dip in the tone
    A = 10**(gain/40); w = 2*np.pi*f/R; al = np.sin(w)/2/q; b = [1+al*A, -2*np.cos(w), 1-al*A]; a = [1+al/A, -2*np.cos(w), 1-al/A]; from scipy.signal import lfilter; return lfilter(np.array(b)/a[0], np.array(a)/a[0], x, axis=0)
def tm(n): return np.arange(n)/R
def shape(x, e): return x*(e[:, None] if x.ndim == 2 else e)
def fall(n, tau, hold=0): t = tm(n); return np.exp(-np.maximum(0, t-hold)/tau)
def ends(x, a=.0005, b=.01): n = len(x); e = np.ones(n); i = max(1, min(n, int(a*R))); j = max(1, min(n, int(b*R))); e[:i] = np.linspace(0, 1, i); e[-j:] *= np.linspace(1, 0, j)**1.5; return shape(x, e)
def sat(x, drive): return np.tanh(x*drive)/np.tanh(drive)
def squash(x, thr=-18, ratio=4, att=.001, rel=.06, make=0):      # a compressor
    from scipy.ndimage import maximum_filter1d
    e = np.abs(mono(x)); lev = np.zeros(len(e)); a, b = np.exp(-1/(att*R)), np.exp(-1/(rel*R)); v = 0.
    for i, s in enumerate(e): v = a*v+(1-a)*s if s > v else b*v+(1-b)*s; lev[i] = v
    L = 20*np.log10(lev+1e-6); g = np.where(L > thr, (thr-L)*(1-1/ratio), 0); return shape(x, db(g+make))
def limit(x, top=.95, look=.002, rel=.05):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    p = np.abs(x).max(1) if x.ndim == 2 else np.abs(x); n = int(look*R); p = maximum_filter1d(p, n*2+1); g = np.minimum(1, top/np.maximum(p, 1e-9)); k = np.exp(-1/(rel*R)); v = 1.
    for i in range(len(g)): v = g[i] if g[i] < v else 1-(1-v)*k if 1-(1-v)*k < g[i] else g[i]; g[i] = v
    return shape(x, uniform_filter1d(g, n))
def put(mix, x, at=0., gain=0., pan=0.):
    x = wide(x); a = int(at*R); n = min(len(x), len(mix)-a)
    if n > 0: l, r = np.cos((pan+1)*np.pi/4)*2**.5, np.sin((pan+1)*np.pi/4)*2**.5; mix[a:a+n] += x[:n]*db(gain)*np.array([min(l, 1.2), min(r, 1.2)])
    return mix
def noise(n, rng, wide_=False): return rng.standard_normal((n, 2) if wide_ else n)*.3
def sweep(n, f0, f1, tau, phase=0.): t = tm(n); f = f1+(f0-f1)*np.exp(-t/tau); return np.sin(2*np.pi*np.cumsum(f)/R+phase)
def moving_lp(x, f):      # low-pass whose edge moves; f: edge at every sample
    y = np.empty_like(x); a = 1-np.exp(-2*np.pi*np.minimum(f, R*.45)/R); s1 = s2 = np.zeros(x.shape[1]) if x.ndim == 2 else 0.
    for i in range(len(x)): s1 = s1+a[i]*(x[i]-s1); s2 = s2+a[i]*(s1-s2); y[i] = s2
    return y
def room(seconds, seed, size=1., bright=6000, dens=1.):      # how a room answers: first a few clear bounces, then a wash
    g = np.random.default_rng(seed); n = int(seconds*R); y = np.zeros((n, 2)); 
    for k in range(int(26*dens)): t = (.004+.05*g.random()**1.4)*size; i = int(t*R); 
    y[:] = 0
    for k in range(int(30*dens)):
        t = (.0035+.06*g.random()**1.3)*size; i = int(t*R); amp = .55*np.exp(-t/.03/size)*(1 if g.random() < .5 else -1); w = g.random()
        if i < n: y[i, 0] += amp*np.cos(w*np.pi/2); y[i, 1] += amp*np.sin(w*np.pi/2)
    wash = g.standard_normal((n, 2))*.05; t = tm(n); wash = shape(wash, np.exp(-t/(seconds*.19))*np.minimum(1, t/(.02*size))); y = lp(y, bright*1.6, 1)+lp(wash, bright, 1); return hp(ends(y, .0001, seconds*.25), 120, 1)
def wet(x, ir, gain): x = wide(x); y = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1); y[:len(x)] = y[:len(x)]*db(gain)+x; y[len(x):] *= db(gain); return y
def level(x, want=-10., win=.05):      # sets how loud the loudest `win` seconds are
    e = mono(hp(x, 90))**2; n = max(1, int(win*R)); c = np.convolve(e, np.ones(n)/n, 'same') if len(e) > n else np.array([e.mean()]); return x*db(want)/np.sqrt(c.max()+1e-12)
W = '/tmp/clips/'
def save(name, x): import os; os.makedirs(W, exist_ok=True); sf.write(f'{W}{name}.wav', x, R, subtype='FLOAT')
def follow(x, win=.004):      # how loud, moment by moment, in dB
    from scipy.ndimage import uniform_filter1d
    return 10*np.log10(uniform_filter1d(mono(x)**2, max(1, int(win*R)), mode='nearest')+1e-10)
def mould(x, points, most=14, win=.006):      # gives a sound a chosen rise and fall. points: [(seconds, dB), ...]
    from scipy.ndimage import uniform_filter1d
    t = tm(len(x)); want = np.interp(t, [p[0] for p in points], [p[1] for p in points]); have = follow(x, win); have -= have[:int(.012*R)].max(); g = np.clip(want-have, -most, most); return shape(x, db(uniform_filter1d(g, int(.002*R), mode='nearest')))
def tilt(x, want, f=((20,80),(80,250),(250,800),(800,2500),(2500,6000),(6000,12000),(12000,22000)), head=.25, k=.8):      # brings the balance of low and high to a wanted one
    n = 1<<15; S = np.abs(np.fft.rfft(mono(x)[:int(head*R)], n))**2; q = np.fft.rfftfreq(n, 1/R); p = np.array([10*np.log10(S[(q >= a)&(q < b)].sum()/S.sum()+1e-9) for a, b in f]); c = np.array([np.sqrt(a*b) for a, b in f]); d = np.clip((np.array(want)-p)*k, -12, 12)
    m = 1024; h = np.fft.rfftfreq(m, 1/R); H = db(np.interp(np.log(np.maximum(h, 20)), np.log(c), d)); ir = np.fft.irfft(H*np.exp(0j), m); ir = np.roll(ir, m//2)*np.hanning(m); 
    # least delay version, so the crack stays sharp
    L = np.fft.fft(np.pad(ir, (0, 3072))); lg = np.log(np.abs(L)+1e-7); ce = np.fft.ifft(lg).real; w = np.zeros(4096); w[0] = 1; w[1:2048] = 2; w[2048] = 1; mp = np.fft.ifft(np.exp(np.fft.fft(ce*w))).real[:1024]*np.r_[np.ones(512), np.linspace(1, 0, 512)]
    x = wide(x); return np.stack([fftconvolve(x[:, i], mp)[:len(x)] for i in (0, 1)], 1)
