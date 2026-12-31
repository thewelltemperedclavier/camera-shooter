# The cloaker's own movements, from recorded people: python cloakset.py. The same steps as for the dead (../zombies/clipset.py), on its own bones.
import os, sys, pickle; os.environ['WHO'] = 'cloaker'; sys.path[:0] = ['/home/user/work/art/zom', '/home/user/work/art']
sys.argv, ARGS = sys.argv[:1] + ['none'], sys.argv[1:]; PKL = '/home/user/work/art/out/cloaker.pkl'; d_ = pickle.load(open(PKL, 'rb'))
if True: sys.path.insert(0, '/home/user/work/art/cloak'); from cloaker import END as E_; import numpy as np; d_['mark'].update({k: np.asarray(E_[k]) for k in ('foot.L', 'foot.R')}); from cloaker import J as J_, frame as frame_; e_, w_ = J_['fore.R'], J_['hand.R']; L_ = np.linalg.norm(w_ - e_); o_, u_, v_, n_ = frame_(e_, w_ - e_, (-.62, .25, .75)); d_['mark'].update(blade0=o_ + n_ * .1135 + v_ * L_ * .9, blade1=o_ + n_ * .0565 + v_ * (L_ + .61)); pickle.dump(d_, open(PKL, 'wb'))
import clips; from clips import *; from clipset import quat
SET = {      # name: (recording, from, to, loop: shortest and longest round, pictures a second kept)
    'creep': ('077/77_14', 1., 6., (1., 3.2), 15), 'dash': ('077/77_10', .6, 3.4, (.5, 1.1), 24), 'cut': ('002/02_09', 4.2, 5.6, None, 24), 'spring': ('049/49_04', 1.0, 1.7, None, 24), 'ready': ('002/02_09', 5.3, 6.3, (.5, .95), 10)}
if __name__ == '__main__':
    out, see = {}, {}
    for a in ARGS: k, v = a.split('='); p = v.split(','); SET[k] = (p[0], float(p[1]), float(p[2]), (float(p[3]), float(p[4])) if len(p) > 3 else None, SET[k][4])
    for n, (src, a, b, lp, keep) in SET.items():
        print(n); W, H, fps = onto(src); H = ground(W, H, 25 if lp else 13); st = None; b = min(b, len(H) / fps - .05)
        if lp: W, H, st = loop(W, H, a, b, *lp, fps, least=dict(dash=1.2, creep=.3).get(n, 0.)); ang = np.arctan2(st[0], st[2]) if np.hypot(st[0], st[2]) > .25 else facing(W)
        else: W, H = W[int(a * fps):int(b * fps)], H[int(a * fps):int(b * fps)]; ang = facing(W[:12]) if n != 'spring' else heading(H)
        W, H = turn(W, H, ang, H[0]); T = len(H) / fps; m = max(2, round(T * keep)) + (0 if lp else 1); at = np.arange(m) / m * len(H) if lp else np.linspace(0, len(H) - 1, m); i = np.round(at).astype(int); w, hh = W[i], H[i]; see[n] = dict(W=w, H=hh, fps=m / T)
        L = np.empty((m, len(NAMES), 4)); [L.__setitem__((slice(None), k), quat(w[:, k] if UP[q] is None else np.einsum('fji,fjk->fik', w[:, NAMES.index(UP[q])], w[:, k]))) for k, q in enumerate(NAMES)]
        for f in range(1, m): L[f] *= np.where((L[f] * L[f - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        go = hh[:, [0, 2]] - hh[0, [0, 2]]; total = go[-1]
        if lp: s_, c_ = np.sin(-ang), np.cos(-ang); total = np.array([c_ * st[0] + s_ * st[2], -s_ * st[0] + c_ * st[2]])
        out[n] = dict(q=L, y=hh[:, 1], go=go, total=total, loop=bool(lp), T=T); print('  ', m, 'frames', round(T, 2), 's', 'speed', round(float(np.hypot(*total)) / T, 2), 'm/s', 'total', total.round(2))
    pickle.dump(dict(names=NAMES, clips=out), open(OUT + 'cloak_clips.pkl', 'wb')); strip(see, '/home/user/work/shots/cc.jpg'); print('frames', sum(len(c['y']) for c in out.values()))
