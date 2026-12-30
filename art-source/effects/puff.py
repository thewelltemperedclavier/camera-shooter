# A small puff of dust or gun smoke, no fire.
import sys; from fluid import *; from scipy.ndimage import gaussian_filter
N, SZ, FR, name = 80, 128, 64, 'puff'; r = np.random.default_rng(4); k = N / 128.; sim = Sim(N, int(N * 1.06), N); C = np.array([N / 2, N * .42, N / 2]); t0 = time.time()
n = 60; D = r.normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); P = C + D * r.random((n, 1)) * 6 * k; V = D * (r.random((n, 1)) ** 1.3 * 230 + 30) * k; R = (r.random(n) ** 2 * 6 + 3) * k
A = [gaussian_filter(r.normal(size=sim.T.shape).astype(f4), 3.2 * k, mode='wrap') for _ in range(3)]; g = lambda a, x: np.gradient(a, axis=x); W = [g(A[2], 1) - g(A[1], 2), g(A[0], 2) - g(A[2], 0), g(A[1], 0) - g(A[0], 1)]; m = np.sqrt(sum(q * q for q in W)).mean(); W = [q / m for q in W]
T_END = 1.6; times = T_END * (np.arange(FR) / (FR - 1)) ** 1.5 + .012; out = []; t = 0.; q = 0
while q < FR:
    h = min(.01 if t < .3 else .016, max(1e-4, times[q] - t))
    if t < .05: splat(sim.T, sim.S, sim.u, sim.v, sim.w, (P + V * t * .6).astype(f4), V.astype(f4), (R * (1 + t * 7)).astype(f4), np.zeros(n, f4), np.full(n, .9, f4), .7)
    st = np.clip(sim.S * 3, 0, 1) * h * 60
    for a, c in enumerate('uvw'): getattr(sim, c)[:] += st * W[a] * k * (30 * math.exp(-t / .2) + 2.5)
    src = np.maximum(0, sim.S - .1) * (9. * math.exp(-t / .07)) if t < .3 else None; sim.step(h, lift=0., weigh=-22 * k, cool=1., fade=.5 + 1.6 * t, drag=1.6, burn=0., eps=9., src=src); t += h
    if t >= times[q] - 1e-6: S = sim.S; L = light(S, .1 / k, -.42, .82, .39, 0); L2 = light(S, .08 / k, .75, -.2, .62, 0); out.append(draw(sim.T, S, L, L2, sim.T, .13 / k, 0., SZ, C[0], C[1] + 6 * k, N * .495)); q += 1
print(name, 'done', round(time.time() - t0, 1), 's', flush=True); np.savez_compressed(f'{name}.npz', H=np.stack([o[0] for o in out]), A=np.stack([o[1] for o in out]), B=np.stack([o[2] for o in out]), C=np.stack([o[3] for o in out]), t=times)
