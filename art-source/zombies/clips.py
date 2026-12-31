# Recorded people onto the zombies' bones. Everything here in the game's axes: x to the left hand, y up, facing +z, metres.
import sys, os; sys.path.insert(0, '/home/user/work/art')
from bvh import *; import pickle
CMU = '/home/user/work/mocap/cmu/data/'; OUT = '/home/user/work/art/out/'
MAP = dict(hips='Hips', spine1='LowerBack', spine2='Spine', chest='Spine1', neck='Neck', head='Head'); [MAP.update({'clav' + s: S + 'Shoulder', 'arm' + s: S + 'Arm', 'fore' + s: S + 'ForeArm', 'hand' + s: S + 'Hand', 'thigh' + s: S + 'UpLeg', 'shin' + s: S + 'Leg', 'foot' + s: S + 'Foot'}) for s, S in (('.L', 'Left'), ('.R', 'Right'))]
T3 = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
D = pickle.load(open(OUT + os.environ.get('WHO', 'zom_drifter') + '.pkl', 'rb')); UP = D['up']; NAMES = [n for n in D['names'] if n in MAP]; REST = {k: T3(np.asarray(v)) for k, v in D['joints'].items()}; MARK = {k: T3(np.asarray(v)) for k, v in D['mark'].items()}
END = {'hand.L': MARK['finger3-3.L'], 'hand.R': MARK['finger3-3.R'], 'foot.L': MARK['foot.L'], 'foot.R': MARK['foot.R'], 'head': MARK['head']}; CHILD = {'hips': 'spine1', 'spine1': 'spine2', 'spine2': 'chest', 'chest': 'neck', 'neck': 'head'}; [CHILD.update({'clav' + s: 'arm' + s, 'arm' + s: 'fore' + s, 'fore' + s: 'hand' + s, 'thigh' + s: 'shin' + s, 'shin' + s: 'foot' + s}) for s in ('.L', '.R')]
def between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = a @ b
    if s < 1e-9: return np.eye(3)
    k = c / s; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + s * K + (1 - d) * K @ K
def onto(path):           # -> turns (frames, bones, 3, 3) in the world, hips (frames, 3)
    b = read(CMU + path + '.bvh'); R, P = solve(b); ix = b['names'].index; R0, P0 = R[0], P[0]; k = (REST['hips'][1] - .075) / (P0[ix('Hips')][1] - min(P0[ix('LeftFoot')][1], P0[ix('RightFoot')][1])); W = np.zeros((len(R) - 1, len(NAMES), 3, 3))
    for i, n in enumerate(NAMES):
        j = ix(MAP[n]); A = np.eye(3)
        if n[:3] in ('arm', 'for', 'han', 'thi', 'shi'):
            t = (REST[CHILD[n]] if n in CHILD else END[n]) - REST[n]; kid = {'arm': 'ForeArm', 'for': 'Hand', 'han': 'HandIndex1', 'thi': 'Leg', 'shi': 'Foot'}[n[:3]]; S = 'Left' if n.endswith('.L') else 'Right'; m = P0[ix(S + kid)] - P0[j]; A = between(t, m)
            if n[:3] == 'han': A = between((REST[n] - REST['fore' + n[4:]]), np.array([1. if n.endswith('.L') else -1., 0, 0]))      # the hand goes on in line with the forearm
        W[:, i] = R[1:, j] @ R0[j].T @ A
    return W, P[1:, ix('Hips')] * k, 1 / b['dt']
def joints(W, H):         # where every bone starts, and the ends of hands, feet and head
    pos = {'hips': H}; ix = NAMES.index
    for n in NAMES[1:]: p = UP[n]; pos[n] = pos[p] + np.einsum('fij,j->fi', W[:, ix(p)], REST[n] - REST[p])
    for n, e in END.items(): pos[n + '_end'] = pos[n] + np.einsum('fij,j->fi', W[:, ix(n)], e - REST[n])
    for s in ('.L', '.R'): pos['heel' + s] = pos['foot' + s] + np.einsum('fij,j->fi', W[:, ix('foot' + s)], np.array([0, -REST['foot' + s][1], -.055])); pos['toe' + s] = pos['foot' + s] + np.einsum('fij,j->fi', W[:, ix('foot' + s)], np.array([0, -REST['foot' + s][1], .17]))
    return pos
def smooth(a, n):
    if n < 2: return a
    k = np.hanning(n + 2)[1:-1]; k /= k.sum(); p = n // 2; return np.stack([np.convolve(np.pad(a[:, i], (p, n - 1 - p), 'edge'), k, 'valid') for i in range(a.shape[1])], 1)
def ortho(W): U, _, V = np.linalg.svd(W); return U @ np.diag([1, 1, 1.])[None] @ V if W.ndim == 3 else (U @ V)
FAT = {'heel.L': 0, 'heel.R': 0, 'toe.L': 0, 'toe.R': 0, 'shin.L': .06, 'shin.R': .06, 'hand.L': .03, 'hand.R': .03, 'hand.L_end': .015, 'hand.R_end': .015, 'fore.L': .045, 'fore.R': .045, 'hips': .105, 'chest': .115, 'spine2': .11, 'head': .08, 'head_end': .06, 'arm.L': .06, 'arm.R': .06}
def ground(W, H, n=25):      # sets the body down so that its lowest point touches the floor
    p = joints(W, H); y = np.min([p[k][:, 1] - r for k, r in FAT.items()], 0); H = H.copy(); H[:, 1] -= smooth(y[:, None], n)[:, 0]; return H
def heading(H): d = H[-1] - H[0]; return np.arctan2(d[0], d[2])
def turn(W, H, a, about): c, s = np.cos(-a), np.sin(-a); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); return Y @ W, (H - about) @ Y.T + about * [0, 1, 0]
def facing(W): f = W[:, 0, :, 2].copy(); f[:, 1] = 0; m = f.mean(0); return np.arctan2(m[0], m[2])
def loop(W, H, lo, hi, tmin, tmax, fps, blend=.25, least=0.):       # the best place to go round
    p = joints(W, H); K = np.stack([p[k] - H for k in ('foot.L', 'foot.R', 'hand.L', 'hand.R', 'head', 'shin.L', 'shin.R', 'chest')], 1); K = np.concatenate([K, H[:, None, :] * [0, 1, 0]], 1).reshape(len(H), -1); V = np.gradient(K, axis=0) * fps * .12; X = np.concatenate([K, V], 1); best = (9e9,)
    for a in range(int(lo * fps), int(hi * fps), 3):
        for T in range(int(tmin * fps), int(tmax * fps), 2):
            if a + T + 2 < len(X):
                e = np.abs(X[a] - X[a + T]).sum() + (99 if np.hypot(*(H[a + T] - H[a])[[0, 2]]) / T * fps < least else 0)
                if e < best[0]: best = (e, a, T)
    e, a, T = best; n = int(blend * fps); w = np.linspace(0, 1, n)[:, None, None, None]; w = w * w * (3 - 2 * w); Wl, Hl = W[a:a + T].copy(), H[a:a + T].copy(); step = H[a + T] - H[a]
    if a >= n: Wl[-n:] = ortho(Wl[-n:] * (1 - w) + W[a - n:a] * w); Hp = H[a - n:a] + step; Hl[-n:] = Hl[-n:] * (1 - w[:, 0, 0]) + Hp * w[:, 0, 0]
    step2 = Hl[-1] + (H[a + 1] - H[a]) - Hl[0]; print('   loop', round(a / fps, 2), 's, lasts', round(T / fps, 2), 's, misfit', round(e, 2), 'goes', round(float(np.hypot(step[0], step[2])), 2), 'm'); return Wl, Hl, step2 * [1, 0, 1]
def strip(clips, out, n=12, h=250):
    from PIL import Image, ImageDraw
    L = [('hips', 'spine1'), ('spine1', 'spine2'), ('spine2', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'head_end')]; [L.extend([('chest', 'arm' + s), ('arm' + s, 'fore' + s), ('fore' + s, 'hand' + s), ('hand' + s, 'hand' + s + '_end'), ('hips', 'thigh' + s), ('thigh' + s, 'shin' + s), ('shin' + s, 'foot' + s), ('heel' + s, 'toe' + s), ('foot' + s, 'heel' + s)]) for s in ('.L', '.R')]; w = 150; im = Image.new('RGB', (w * n, h * len(clips)), (24, 26, 24)); d = ImageDraw.Draw(im)
    for r, (name, c) in enumerate(clips.items()):
        p = joints(c['W'], c['H']); f = np.linspace(0, len(c['H']) - 1, n).astype(int); S = h * .43; y0 = (r + 1) * h - 14; d.line([(0, y0), (w * n, y0)], fill=(70, 74, 70))
        for k, i in enumerate(f):
            ctr = c['H'][i]; ax = np.array([.42, 0, .9]); q = lambda v: (k * w + w / 2 + (v - ctr) @ ax * S, y0 - v[1] * S)
            for a, b in L: d.line([q(p[a][i]), q(p[b][i])], fill=(240, 160, 80) if a.endswith('.L') or b.endswith('.L') else (120, 200, 210) if a.endswith('.R') or b.endswith('.R') else (235, 235, 225), width=3)
        d.text((5, r * h + 4), f"{name}  {len(c['H']) / c['fps']:.2f} s, goes {np.hypot(*(c['H'][-1] - c['H'][0])[[0, 2]]):.2f} m", fill=(255, 255, 255))
    im.save(out, quality=88)
if __name__ == '__main__':
    C = {}
    for a in sys.argv[2:]:
        n = a.split('@'); t = [float(x) for x in n[1].split('-')] if len(n) > 1 else None; W, H, fps = onto(n[0]); H = ground(W, H)
        if t: W, H = W[int(t[0] * fps):int(t[1] * fps)], H[int(t[0] * fps):int(t[1] * fps)]
        W, H = turn(W, H, facing(W[:20]), H[0]); C[a] = dict(W=W, H=H, fps=fps)
    strip(C, sys.argv[1])
