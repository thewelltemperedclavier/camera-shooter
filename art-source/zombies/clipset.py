# The set of movements for the phone, cut into loops where they go round: python clipset.py
from clips import *
SET = {      # name: (recording, from, to, loop: shortest and longest round, pictures a second kept)
    'shamble': ('120/120_22', 1.5, 7.5, (1.5, 3.6), 15), 'reach': ('104/104_41', 2.2, 8, (1.4, 4.2), 15), 'drag': ('091/91_25', 3.5, 9.5, (1.2, 3.2), 15), 'run': ('104/104_53', 1.25, 2.45, (.55, .9), 24), 'crawl': ('133/133_02', 4.4, 8.4, (.9, 2.4), 15),
    'bang': ('082/82_17', 6., 11., (.8, 2.), 20), 'swipe': ('076/76_05', .55, 2.15, None, 20), 'back': ('090/90_18', .85, 2., None, 20), 'rise': ('140/140_01', .95, 4.6, None, 15), 'up': ('133/133_01', 8.05, 9.75, None, 15), 'down': ('133/133_02', 1.95, 4.2, None, 15)}
FOURS = dict(crawl=(0, 1), up=(0, .12), down=(.85, 1))      # on hands and knees in this part: the knees touch the floor too
def quat(M):
    t = np.einsum('...ii', M); q = np.empty(M.shape[:-2] + (4,)); q[..., 3] = np.sqrt(np.maximum(0, 1 + t)) / 2
    for i, (a, b, c) in enumerate(((0, 1, 2), (1, 2, 0), (2, 0, 1))): q[..., i] = np.copysign(np.sqrt(np.maximum(0, 1 + M[..., a, a] - M[..., b, b] - M[..., c, c])) / 2, M[..., c, b] - M[..., b, c])
    return q / np.linalg.norm(q, axis=-1, keepdims=True)
if __name__ == '__main__':
    out, see = {}, {}
    for n, (src, a, b, lp, keep) in SET.items():
        print(n); W, H, fps = onto(src); H = ground(W, H, 25 if lp else 13); st = None
        if lp: W, H, st = loop(W, H, a, b, *lp, fps, least=dict(crawl=.3).get(n, 0.)); ang = np.arctan2(st[0], st[2]) if np.hypot(st[0], st[2]) > .25 else facing(W)
        else: W, H = W[int(a * fps):int(b * fps)], H[int(a * fps):int(b * fps)]; ang = facing(W[:12])
        if n == 'rise': q = joints(W, H); d_ = q['head'][0] - q['hips'][0]; ang = np.arctan2(d_[0], d_[2])      # lying down, forward is where the head is
        W, H = turn(W, H, ang, H[0])
        if n in FOURS:      # tipped a little, so that hands and knees both rest on the floor
            p = joints(W, H); hand = np.minimum(p['hand.L_end'][:, 1], p['hand.R_end'][:, 1]) - .015; knee = np.minimum(p['shin.L'][:, 1], p['shin.R'][:, 1]) - .06; long = .5 * (p['hand.L'] + p['hand.R'] - p['shin.L'] - p['shin.R'])[:, 2]; f = np.linspace(0, 1, len(H)); a_, b_ = FOURS[n]; on = (f >= a_) & (f <= b_); tip = np.arctan2((knee - hand)[on].mean(), long[on].mean()) if n != 'up' else np.radians(10); print('   knees above hands', round(float((knee - hand)[on].mean()), 3), 'm, tipped', round(np.degrees(tip), 1)); k = np.clip(np.minimum((f - a_) / .25 + 1, (b_ - f) / .25 + 1), 0, 1); k = k * k * (3 - 2 * k)
            for i in range(len(H)): t_ = -tip * k[i]; X = np.array([[1, 0, 0], [0, np.cos(t_), -np.sin(t_)], [0, np.sin(t_), np.cos(t_)]]); W[i] = X @ W[i]
            H = ground(W, H, 9)
        T = len(H) / fps; m = max(2, round(T * keep)) if lp else max(2, round(T * keep)) + 1; at = np.arange(m) / m * len(H) if lp else np.linspace(0, len(H) - 1, m); i = np.round(at).astype(int); w, hh = W[i], H[i]; see[n] = dict(W=w, H=hh, fps=m / T)
        L = np.empty((m, len(NAMES), 4)); [L.__setitem__((slice(None), k), quat(w[:, k] if UP[q] is None else np.einsum('fji,fjk->fik', w[:, NAMES.index(UP[q])], w[:, k]))) for k, q in enumerate(NAMES)]
        for f in range(1, m): L[f] *= np.where((L[f] * L[f - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        go = hh[:, [0, 2]] - hh[0, [0, 2]]; total = np.array([0., 0.])
        if lp: s_, c_ = np.sin(-ang), np.cos(-ang); total = np.array([c_ * st[0] + s_ * st[2], -s_ * st[0] + c_ * st[2]])
        else: total = go[-1]
        fw = np.zeros((m, 3)); out[n] = dict(q=L, y=hh[:, 1], go=go, total=total, loop=bool(lp), T=T); print('  ', m, 'frames', round(T, 2), 's', 'speed', round(float(np.hypot(*total)) / T, 2), 'm/s', 'total', total.round(2))
    pickle.dump(dict(names=NAMES, clips=out), open(OUT + 'zom_clips.pkl', 'wb')); strip(see, '/home/user/work/shots/c3.jpg'); print('frames', sum(len(c['y']) for c in out.values()))
