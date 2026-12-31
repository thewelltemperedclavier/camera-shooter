# Reads motion recordings (BVH) as numpy arrays and draws them as stick figures.
import numpy as np, sys, math
def read(path):
    L = open(path, errors='replace').read().split('\n'); names, parent, off, ch = [], [], [], []; st = []; i = 0; n_ch = 0; end = 0
    while True:
        t = L[i].split(); i += 1
        if not t: continue
        if t[0] in ('ROOT', 'JOINT'): names.append(t[1]); parent.append(st[-1] if st else -1); off.append(None); ch.append(None); cur = len(names) - 1
        elif t[0] == 'End': names.append(names[st[-1]] + '_end'); parent.append(st[-1]); off.append(None); ch.append((0, [])); cur = len(names) - 1
        elif t[0] == '{': st.append(cur)
        elif t[0] == '}': st.pop()
        elif t[0] == 'OFFSET': off[cur] = [float(x) for x in t[1:4]]
        elif t[0] == 'CHANNELS': ch[cur] = (n_ch, t[2:]); n_ch += int(t[1])
        elif t[0] == 'MOTION': break
    nf = int(L[i].split()[1]); dt = float(L[i + 1].split()[2]); D = np.array([[float(x) for x in l.split()] for l in L[i + 2:i + 2 + nf] if l.strip()]); return dict(names=names, parent=np.array(parent), off=np.array(off), ch=ch, D=D, dt=dt)
def R1(ax, a):
    c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a); return np.stack({'X': [o, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, o, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, o]}[ax], -1).reshape(*a.shape, 3, 3)
def solve(b, step=1):       # world turns and places of every joint in every frame, y up
    D = b['D'][::step]; n = len(b['names']); R = np.zeros((len(D), n, 3, 3)); P = np.zeros((len(D), n, 3))
    for j in range(n):
        at, chs = b['ch'][j]; loc = np.broadcast_to(np.eye(3), (len(D), 3, 3)).copy(); pos = np.broadcast_to(b['off'][j], (len(D), 3)).copy()
        for k, c in enumerate(chs):
            v = D[:, at + k]
            if c.endswith('position'): pos[:, 'XYZ'.index(c[0])] = v
            else: loc = loc @ R1(c[0], np.radians(v))
        p = b['parent'][j]
        if p < 0: R[:, j] = loc; P[:, j] = pos
        else: R[:, j] = R[:, p] @ loc; P[:, j] = P[:, p] + np.einsum('fij,fj->fi', R[:, p], pos)
    return R, P
def strip(path, out, n=16, step=None, side=True, h=230):       # a row of figures, evenly spaced in time
    from PIL import Image, ImageDraw
    b = read(path); R, P = solve(b); f = np.linspace(1, len(P) - 1, n).astype(int); s = h * .82 / np.ptp(P[1, :, 1]); W = 105; im = Image.new('RGB', (W * n, h), (24, 26, 24)); d = ImageDraw.Draw(im); hip = b['names'].index('LeftUpLeg'), b['names'].index('RightUpLeg'); y0 = P[1:, :, 1].min()
    for k, i in enumerate(f):
        p = P[i]; r = p[hip[0]] - p[hip[1]]; r[1] = 0; r /= np.linalg.norm(r) + 1e-9; fw = np.cross(r, [0, 1, 0]); ax = fw * .85 - r * .5 if side else -r; c = p[0]
        q = lambda v: (k * W + W / 2 + (v - c) @ ax * s, h - 12 - (v[1] - y0) * s)
        for j, pa in enumerate(b['parent']):
            if pa >= 0: nm = b['names'][j]; d.line([q(p[pa]), q(p[j])], fill=(240, 160, 80) if 'Left' in nm else (120, 200, 210) if 'Right' in nm else (235, 235, 225), width=3)
    d.text((4, 2), f"{path.split('/')[-1]}  {len(P) * b['dt']:.1f}s  goes {np.linalg.norm((P[-1, 0] - P[1, 0]) * [1, 0, 1]) / np.ptp(P[1, :, 1]) * 1.7:.1f} m", fill=(255, 255, 255)); im.save(out) if out else None; return im
if __name__ == '__main__':
    from PIL import Image
    ims = [strip(p, None) for p in sys.argv[2:]]; o = Image.new('RGB', (ims[0].size[0], sum(i.size[1] for i in ims))); y = 0
    for i in ims: o.paste(i, (0, y)); y += i.size[1]
    o.save(sys.argv[1], quality=88)
