# A small smoke-and-fire simulation, drawn into flipbooks for the game.
import numpy as np, numba as nb, math, sys, time
from numba import njit, prange
f4 = np.float32
@njit(inline='always')
def tri(a, x, y, z, X, Y, Z):
    x = min(max(x, 0.), X - 1.001); y = min(max(y, 0.), Y - 1.001); z = min(max(z, 0.), Z - 1.001); i, j, k = int(x), int(y), int(z); fx, fy, fz = x - i, y - j, z - k
    c00 = a[i, j, k] * (1 - fz) + a[i, j, k + 1] * fz; c01 = a[i, j + 1, k] * (1 - fz) + a[i, j + 1, k + 1] * fz; c10 = a[i + 1, j, k] * (1 - fz) + a[i + 1, j, k + 1] * fz; c11 = a[i + 1, j + 1, k] * (1 - fz) + a[i + 1, j + 1, k + 1] * fz
    return (c00 * (1 - fy) + c01 * fy) * (1 - fx) + (c10 * (1 - fy) + c11 * fy) * fx
@njit(parallel=True, fastmath=True)
def advect(a, u, v, w, dt, out):
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                # step back half way first, for a more exact path
                x, y, z = i - .5 * dt * u[i, j, k], j - .5 * dt * v[i, j, k], k - .5 * dt * w[i, j, k]; uu, vv, ww = tri(u, x, y, z, X, Y, Z), tri(v, x, y, z, X, Y, Z), tri(w, x, y, z, X, Y, Z); out[i, j, k] = tri(a, i - dt * uu, j - dt * vv, k - dt * ww, X, Y, Z)
@njit(parallel=True, fastmath=True)
def sharpen(a, fwd, back, u, v, w, dt, out):          # MacCormack correction, kept inside the neighbours it came from
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                x, y, z = i - dt * u[i, j, k], j - dt * v[i, j, k], k - dt * w[i, j, k]; x = min(max(x, 0.), X - 1.001); y = min(max(y, 0.), Y - 1.001); z = min(max(z, 0.), Z - 1.001); p, q, r = int(x), int(y), int(z); lo = 1e9; hi = -1e9
                for d in range(8): s = a[p + (d & 1), q + (d >> 1 & 1), r + (d >> 2)]; lo = min(lo, s); hi = max(hi, s)
                out[i, j, k] = min(max(fwd[i, j, k] + .5 * (a[i, j, k] - back[i, j, k]), lo), hi)
def move(a, u, v, w, dt, sharp=True):
    f = np.empty_like(a); advect(a, u, v, w, dt, f)
    if not sharp: return f
    b = np.empty_like(a); advect(f, u, v, w, -dt, b); o = np.empty_like(a); sharpen(a, f, b, u, v, w, dt, o); return o
@njit(parallel=True, fastmath=True)
def divergence(u, v, w, src, out):
    X, Y, Z = u.shape
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1): out[i, j, k] = .5 * (u[i + 1, j, k] - u[i - 1, j, k] + v[i, j + 1, k] - v[i, j - 1, k] + w[i, j, k + 1] - w[i, j, k - 1]) - src[i, j, k]
@njit(parallel=True, fastmath=True)
def relax(p, d, colour, om):
    X, Y, Z = p.shape
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1 + ((i + j + 1 + colour) & 1), Z - 1, 2): p[i, j, k] += om * ((p[i - 1, j, k] + p[i + 1, j, k] + p[i, j - 1, k] + p[i, j + 1, k] + p[i, j, k - 1] + p[i, j, k + 1] - d[i, j, k]) / 6 - p[i, j, k])
@njit(parallel=True, fastmath=True)
def project(u, v, w, p):
    X, Y, Z = p.shape
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1): u[i, j, k] -= .5 * (p[i + 1, j, k] - p[i - 1, j, k]); v[i, j, k] -= .5 * (p[i, j + 1, k] - p[i, j - 1, k]); w[i, j, k] -= .5 * (p[i, j, k + 1] - p[i, j, k - 1])
@njit(parallel=True, fastmath=True)
def curls(u, v, w, eps, dt):          # vorticity confinement: puts back the small swirls the grid smears out
    X, Y, Z = u.shape; cx = np.zeros_like(u); cy = np.zeros_like(u); cz = np.zeros_like(u); m = np.zeros_like(u)
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1):
                a = .5 * (w[i, j + 1, k] - w[i, j - 1, k] - v[i, j, k + 1] + v[i, j, k - 1]); b = .5 * (u[i, j, k + 1] - u[i, j, k - 1] - w[i + 1, j, k] + w[i - 1, j, k]); c = .5 * (v[i + 1, j, k] - v[i - 1, j, k] - u[i, j + 1, k] + u[i, j - 1, k]); cx[i, j, k] = a; cy[i, j, k] = b; cz[i, j, k] = c; m[i, j, k] = math.sqrt(a * a + b * b + c * c)
    for i in prange(2, X - 2):
        for j in range(2, Y - 2):
            for k in range(2, Z - 2):
                gx = m[i + 1, j, k] - m[i - 1, j, k]; gy = m[i, j + 1, k] - m[i, j - 1, k]; gz = m[i, j, k + 1] - m[i, j, k - 1]; l = 1 / (math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-4); gx *= l; gy *= l; gz *= l
                u[i, j, k] += dt * eps * (gy * cz[i, j, k] - gz * cy[i, j, k]); v[i, j, k] += dt * eps * (gz * cx[i, j, k] - gx * cz[i, j, k]); w[i, j, k] += dt * eps * (gx * cy[i, j, k] - gy * cx[i, j, k])
@njit(parallel=True, fastmath=True)
def splat(T, S, u, v, w, P, V, R, heat, soot, push):        # blobs of burning stuff thrown into the grid
    X, Y, Z = T.shape
    for i in prange(X):
        for n in range(len(P)):
            r = R[n]; dx = i - P[n, 0]
            if abs(dx) > r: continue
            for j in range(max(1, int(P[n, 1] - r)), min(Y - 1, int(P[n, 1] + r) + 2)):
                for k in range(max(1, int(P[n, 2] - r)), min(Z - 1, int(P[n, 2] + r) + 2)):
                    d = (dx * dx + (j - P[n, 1]) ** 2 + (k - P[n, 2]) ** 2) / (r * r)
                    if d < 1:
                        g = (1 - d) ** 2; T[i, j, k] = max(T[i, j, k], heat[n] * min(1., g * 2.2)); S[i, j, k] = max(S[i, j, k], soot[n] * min(1., g * 1.6)); q = push * min(1., g * 1.5); u[i, j, k] += (V[n, 0] - u[i, j, k]) * q; v[i, j, k] += (V[n, 1] - v[i, j, k]) * q; w[i, j, k] += (V[n, 2] - w[i, j, k]) * q
@njit(parallel=True, fastmath=True)
def forces(T, S, v, w, u, dt, lift, weigh, cool, fade, drag, burn):
    X, Y, Z = T.shape; k_ = math.exp(-drag * dt); f_ = math.exp(-fade * dt)
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                t = T[i, j, k]; v[i, j, k] = (v[i, j, k] + dt * (lift * t - weigh * S[i, j, k])) * k_; u[i, j, k] *= k_; w[i, j, k] *= k_; n = t / (1 + 3 * cool * dt * t * t * t) ** (1 / 3.) - dt * cool * .12; n = max(n, 0.); S[i, j, k] = (S[i, j, k] + burn * (t - n)) * f_; T[i, j, k] = n
                e = min(i, X - 1 - i, j, Y - 1 - j, k, Z - 1 - k)
                if e < 6: q = e / 6.; S[i, j, k] *= .8 + .2 * q; T[i, j, k] *= .8 + .2 * q; u[i, j, k] *= .85 + .15 * q; v[i, j, k] *= .85 + .15 * q; w[i, j, k] *= .85 + .15 * q
@njit(parallel=True, fastmath=True)
def light(S, sig, dx, dy, dz, amb):        # how much light gets through to each cell from a direction, by marching towards it
    X, Y, Z = S.shape; L = np.empty_like(S)
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                a = 0.; st = 2.2
                if S[i, j, k] > .003:
                    for q in range(1, 17):
                        x, y, z = i + dx * q * st, j + dy * q * st, k + dz * q * st
                        if x < 0 or y < 0 or z < 0 or x > X - 2 or y > Y - 2 or z > Z - 2: break
                        a += S[int(x), int(y), int(z)] * st
                    L[i, j, k] = math.exp(-a * sig)
                else: L[i, j, k] = 1.
    return L
@njit(parallel=True, fastmath=True)
def blur(a, r):
    X, Y, Z = a.shape; b = a.copy(); c = np.empty_like(a)
    for ax in range(3):
        n = a.shape[ax]
        for i in prange(X):
            for j in range(Y):
                for k in range(Z):
                    s = 0.; m = 0
                    for q in range(-r, r + 1, 2):
                        p = (i, j, k)[ax] + q
                        if p < 0 or p >= n: continue
                        s += b[p, j, k] if ax == 0 else b[i, p, k] if ax == 1 else b[i, j, p]; m += 1
                    c[i, j, k] = s / m
        b, c = c, b
    return b
@njit(parallel=True, fastmath=True)
def draw(T, S, L, L2, G, sig, glow, size, cx, cy, half):       # looking along -z; heat, cover, light on the smoke
    X, Y, Z = T.shape; H = np.zeros((size, size), f4); A = np.zeros((size, size), f4); B = np.zeros((size, size), f4); C = np.zeros((size, size), f4); ss = .75
    for py in prange(size):
        for px in range(size):
            x = cx + (px + .5 - size / 2) / size * 2 * half; y = cy - (py + .5 - size / 2) / size * 2 * half; tr = 1.; h = 0.; b = 0.; c = 0.
            if x < 0 or y < 0 or x > X - 2 or y > Y - 2: continue
            z = Z - 2.
            while z > 1 and tr > .004:
                s = tri(S, x, y, z, X, Y, Z); t = tri(T, x, y, z, X, Y, Z)
                if s > .002 or t > .02:
                    e = max(0., t - .12) / .88; e = e * e * (1.6 + e * 5.); a = 1 - math.exp(-(s * sig + e * .02) * ss); h += tr * (e * .10 * ss + a * glow * tri(G, x, y, z, X, Y, Z)); b += tr * a * tri(L, x, y, z, X, Y, Z); c += tr * a * tri(L2, x, y, z, X, Y, Z); tr *= 1 - a
                z -= ss
            H[py, px] = h; A[py, px] = 1 - tr; B[py, px] = b; C[py, px] = c
    return H, A, B, C
@njit(parallel=True, fastmath=True)
def settle(a, o, q):          # takes out the one-cell checkerboard the pressure step can't see
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                if i < 1 or j < 1 or k < 1 or i > X - 2 or j > Y - 2 or k > Z - 2: o[i, j, k] = a[i, j, k]
                else: o[i, j, k] = a[i, j, k] + q * ((a[i - 1, j, k] + a[i + 1, j, k] + a[i, j - 1, k] + a[i, j + 1, k] + a[i, j, k - 1] + a[i, j, k + 1]) / 6 - a[i, j, k])
class Sim:
    def __init__(s, X, Y, Z): s.T, s.S, s.u, s.v, s.w, s.p, s.d, s.src = (np.zeros((X, Y, Z), f4) for _ in range(8))
    def step(s, dt, lift, weigh, cool, fade, drag, burn, eps, it=26, src=None):
        u, v, w = s.u, s.v, s.w; s.u, s.v, s.w = move(u, u, v, w, dt), move(v, u, v, w, dt), move(w, u, v, w, dt); forces(s.T, s.S, s.v, s.w, s.u, dt, lift, weigh, cool, fade, drag, burn); curls(s.u, s.v, s.w, eps, dt)
        s.src[:] = 0 if src is None else src; divergence(s.u, s.v, s.w, s.src, s.d); s.p *= .8
        for k in range(it): relax(s.p, s.d, 0, 1.7 if k < it - 4 else 1.); relax(s.p, s.d, 1, 1.7 if k < it - 4 else 1.)
        project(s.u, s.v, s.w, s.p)
        for n in 'uvw': o = np.empty_like(s.T); settle(getattr(s, n), o, .2); setattr(s, n, o)
        s.T, s.S = move(s.T, s.u, s.v, s.w, dt), move(s.S, s.u, s.v, s.w, dt)
