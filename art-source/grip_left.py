from handrig import *
OCT = [(-.14, -.37), (.14, -.37), (.31, -.2), (.31, .09), (.2, .245), (-.2, .245), (-.31, .09), (-.31, -.2)]
sdf = lambda q: poly_sdf(OCT, np.array([q[0], q[2]]))
def frame(f, p):           # columns: where the hand's f, t, p axes point in rifle space
    f = np.array(f, float); f /= np.linalg.norm(f); p = np.array(p, float); p -= f * (p @ f); p /= np.linalg.norm(p); return np.stack([f, np.cross(p, f), p], 1)
def solve(J, f0, p0, wrist0, thumb0, rad=.115, verbose=True):
    x0 = np.concatenate([[0, 0, 0], wrist0, np.tile([.75, .8, .45, 0], 4), thumb0]); B = frame(f0, p0)
    def unpack(x):
        R = np.array(Euler(x[:3], 'XYZ').to_matrix()) @ B; T = x[3:6]; ang = {}
        for i, f in enumerate(FING): a = x[6 + i * 4:10 + i * 4]; ang[f] = [a[0], a[1], a[2], a[3], (-.02, 0, .04, .09)[i]]
        ang['thumb'] = x[22:27]; return R, T, ang
    def res(x):
        R, T, ang = unpack(x); M = fk(J, ang); g = lambda n: R @ M[n][1] + T; r = list((x[:3]) * 1.0) + list((x[3:6] - wrist0) * .7)
        for i, f in enumerate(FING):
            c = CH[f]; k = [g(n) for n in c]; rr = rad * (1, 1.02, .97, .86)[i]
            for a, b, w in ((k[1], None, .8), (k[1], k[2], 1), (k[2], None, 1), (k[2], k[3], 1), (k[3], None, 1), (k[3], k[4], 1.2), (k[4], None, 1.2)):
                q = a if b is None else (a + b) / 2; d = sdf(q) - rr * (1.25 if a is k[1] and b is None else 1.); r.append(w * d * (4 if d < 0 else 1.6))
            a = ang[f]; r += [.05 * (a[0] - .8), .05 * (a[1] - .9), .09 * (a[2] - .5 * a[1]), .3 * (a[3] - (.0, .0, .0, .0)[i])]
        for i in range(3):          # neighbouring fingers curl alike
            for j in range(3): r.append(.12 * (x[6 + i * 4 + j] - x[10 + i * 4 + j]))
        c = CH['thumb']; k = [g(n) for n in c]; tr = rad * 1.12
        for q, w in ((k[1], .7), ((k[1] + k[2]) / 2, 1), (k[2], 1), ((k[2] + k[3]) / 2, 1.2), (k[3], 1.3)): d = sdf(q) - tr; r.append(w * d * (4 if d < 0 else 1.6))
        r += list((x[22:27] - thumb0) * .12); return np.array(r)
    s = least_squares(res, x0, max_nfev=60); R, T, ang = unpack(s.x)
    if verbose: print('fit cost', round(s.cost, 4)); print({k: np.round(v, 2).tolist() for k, v in ang.items()}, 'wrist', np.round(T, 2))
    return R, T, ang

# ---- the same solver for other things to hold. `sd` is the distance to the thing, targets pin chosen joints to points
def solve_on(J, sd, f0, p0, wrist0, thumb0, pins={}, rad=.115, free=.7, turn=1., curl=(.75, .8, .45, 0), wt=1.3):
    x0 = np.concatenate([[0, 0, 0], wrist0, np.tile(curl, 4), thumb0]); B = frame(f0, p0)
    def unpack(x):
        R = np.array(Euler(x[:3], 'XYZ').to_matrix()) @ B; ang = {f: [*x[6 + i * 4:10 + i * 4], (-.02, 0, .04, .09)[i]] for i, f in enumerate(FING)}; ang['thumb'] = x[22:27]; return R, x[3:6], ang
    def res(x):
        R, T, ang = unpack(x); M = fk(J, ang); g = lambda n: R @ M[n][1] + T; r = list(x[:3] * turn) + list((x[3:6] - wrist0) * free)
        for i, f in enumerate(FING):
            k = [g(n) for n in CH[f]]; rr = rad * (1, 1.02, .97, .86)[i]
            for a, b, w in ((k[1], None, .8), (k[1], k[2], 1), (k[2], None, 1), (k[2], k[3], 1), (k[3], None, 1), (k[3], k[4], 1.2), (k[4], None, 1.2)):
                q = a if b is None else (a + b) / 2; d = sd(q) - rr * (1.25 if a is k[1] and b is None else 1.); r.append((0 if (f in pins and d > 0) else 1) * w * d * (4 if d < 0 else 1.6))
            a = ang[f]; r += [.05 * (a[0] - .8), .05 * (a[1] - .9), .09 * (a[2] - .5 * a[1]), .3 * a[3]] + [3 * min(0, v + .1) for v in a[:3]]
        for i in range(3):
            for j in range(3): r.append((.0 if FING[i] in pins else .12) * (x[6 + i * 4 + j] - x[10 + i * 4 + j]))
        k = [g(n) for n in CH['thumb']]; tr = rad * 1.12
        for q, w in ((k[1], .7), ((k[1] + k[2]) / 2, 1), (k[2], 1), ((k[2] + k[3]) / 2, 1.2), (k[3], wt)): d = sd(q) - tr; r.append((0 if ('thumb' in pins and d > 0) else 1) * w * d * (4 if d < 0 else 1.6))
        for f, pp in pins.items():
            for ji, pt in pp: r += list((g(CH[f][ji]) - np.array(pt)) * 1.5)
        r += list((x[22:27] - thumb0) * .12); return np.array(r)
    s = least_squares(res, x0, max_nfev=80); R, T, ang = unpack(s.x); print('fit cost', round(s.cost, 4), {k: np.round(v, 2).tolist() for k, v in ang.items()}, 'wrist', np.round(T, 2)); return R, T, ang
def rrect(hx, hy, r): return lambda x, y: (lambda qx, qy: math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r)(abs(x) - hx + r, abs(y) - hy + r)
_g = rrect(.195, .26, .1); _m = rrect(.165, .32, .04)
def grip_sd(q):                 # pistol grip: a leaning rounded bar
    ax = np.array([0, -.3, -1.0]); ax /= np.linalg.norm(ax); fw = np.array([0, 1.0, -.3]); fw /= np.linalg.norm(fw); d = np.asarray(q) - np.array([0, -.9, -1.05]); return _g(d[0], d @ fw)
def mag_sd(q):
    ax = np.array([0, .19, -1.0]); ax /= np.linalg.norm(ax); fw = np.array([0, 1.0, .19]); fw /= np.linalg.norm(fw); d = np.asarray(q) - np.array([0, .72, -1.5]); return _m(d[0], d @ fw)
