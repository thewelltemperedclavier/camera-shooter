# The drone blast: a burst of burning fuel, throwing out streamers, rising and turning to smoke.
import sys; from fluid import *; from PIL import Image; from scipy.ndimage import uniform_filter
N = int(sys.argv[1]) if len(sys.argv) > 1 else 72; SZ = int(sys.argv[2]) if len(sys.argv) > 2 else 128; FR = int(sys.argv[3]) if len(sys.argv) > 3 else 16; seed = int(sys.argv[4]) if len(sys.argv) > 4 else 5; name = sys.argv[5] if len(sys.argv) > 5 else 'blast'
r = np.random.default_rng(seed); k = N / 128.; sim = Sim(N, int(N * 1.06), N); C = np.array([N / 2, N * .42, N / 2]); t0 = time.time()
unit = lambda n: (lambda q: q / np.linalg.norm(q, axis=1, keepdims=True))(r.normal(size=(n, 3)))
# a lumpy ball of fuel, plus lumps thrown out of it
n0 = 90; fib = lambda n, j: (lambda i: (lambda y, a: np.stack([np.sqrt(1 - y * y) * np.cos(a), y, np.sqrt(1 - y * y) * np.sin(a)], 1))(1 - 2 * (i + .5) / n, i * 2.39996))(np.arange(n)) + r.normal(size=(n, 3)) * j; nz = lambda q: q / np.linalg.norm(q, axis=1, keepdims=True); D0 = nz(fib(n0, .22)); P0 = C + D0 * (r.random((n0, 1)) ** .5 * 9 * k); V0 = D0 * (r.random((n0, 1)) ** 1.1 * 400 + 60) * k; R0 = (r.random(n0) ** 2 * 6.5 + 3.2) * k
n1 = 22; D1 = nz(fib(n1, .3)); D1[:, 1] = D1[:, 1] * .85 + .12; P1 = C + D1 * 5 * k; V1 = D1 * (r.random((n1, 1)) * 190 + 190) * k; R1 = (r.random(n1) * 1.8 + 1.7) * k; life = r.random(n1) * .3 + .14
from scipy.ndimage import gaussian_filter, zoom
def swirl(sig, amp):          # random eddies: the curl of blurred noise, so it stirs without squeezing
    A = [gaussian_filter(r.normal(size=sim.T.shape).astype(f4), sig * k, mode='wrap') for _ in range(3)]; g = lambda a, x: np.gradient(a, axis=x); c = [g(A[2], 1) - g(A[1], 2), g(A[0], 2) - g(A[2], 0), g(A[1], 0) - g(A[0], 1)]; m = np.sqrt(sum(q * q for q in c)).mean(); return [q / m * amp * k for q in c]
W1, W2 = swirl(5, 1.), swirl(2.6, 1.); T_END = 2.0; times = T_END * (np.arange(FR) / (FR - 1)) ** 1.55 + .012; out = []; t = 0.; q = 0; dt = .0085
while q < FR:
    h = min(dt if t < .35 else .014, max(1e-4, times[q] - t))
    if t < .055: splat(sim.T, sim.S, sim.u, sim.v, sim.w, (P0 + V0 * t * .55).astype(f4), V0.astype(f4), (R0 * (1 + t * 7)).astype(f4), np.full(n0, 1.15, f4), np.full(n0, .25, f4), .75)
    m = t < life
    if m.any(): sl = 3.2; go = (1 - np.exp(-t * sl)) / sl; pos = P1 + V1 * go; pos[:, 1] -= 60 * k * t * t; vel = V1 * math.exp(-t * sl); f = np.clip(1 - t / life, 0, 1); splat(sim.T, sim.S, sim.u, sim.v, sim.w, pos[m].astype(f4), (vel[m] * .8).astype(f4), (R1 * (1 + t * 3.2) * (.55 + .45 * f))[m].astype(f4), (.5 + .62 * f)[m].astype(f4), np.full(m.sum(), .55, f4), .5)
    src = np.maximum(0, sim.T - .25) * (15. * math.exp(-t / .09)) if t < .4 else None
    stir = np.clip(sim.T * 2, 0, 1) * h * 60
    for a, n in enumerate('uvw'): getattr(sim, n)[:] += stir * ((W1[a] * 46 + W2[a] * 30) * math.exp(-t / .16) + W2[a] * 3.)
    sim.step(h, lift=105 * k, weigh=-6 * k, cool=1.9, fade=.12 + .9 * max(0, t - .8), drag=1.5 if t < .25 else .7, burn=1.9, eps=(12. if t < .5 else 7.) , src=src); t += h
    if t >= times[q] - 1e-6:
        S = sim.S; L = light(S, .115 / k, -.42, .82, .39, 0); L2 = light(S, .085 / k, .75, -.2, .62, 0); G = uniform_filter(uniform_filter(np.minimum(1., np.maximum(0, sim.T - .18)) ** 1.5, int(11 * k) | 1), int(11 * k) | 1).astype(f4); out.append(draw(sim.T, S, L, L2, G, .16 / k, 1.5, SZ, C[0], C[1] + 8 * k, N * .495)); q += 1
print(name, 'done', round(time.time() - t0, 1), 's', flush=True); np.savez_compressed(f'{name}.npz', H=np.stack([o[0] for o in out]), A=np.stack([o[1] for o in out]), B=np.stack([o[2] for o in out]), C=np.stack([o[3] for o in out]), t=times)
