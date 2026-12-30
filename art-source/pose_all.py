from hands import *; from gun_pose import *
INV = hold().inverted(); EYE = lambda *p: np.array(INV @ Vector(p))
def poses(J):
    hold_ = solve(J, *map(np.array, ((.72, .6, .05), (.35, -.4, .85), (-.82, 1.5, -.66), [.1, .1, .2, .1, .3])))
    mag_ = solve_on(J, mag_sd, (.15, .8, .5), (.92, .1, .3), np.array((-.42, -.25, -1.95)), np.array([.1, .1, .1, .1, .2]))
    trig = solve_on(J, grip_sd, (-.3, .9, -.28), (.86, .5, .05), np.array((-.08, -1.95, -.62)), np.array([.35, -.3, .1, .2, .2]), pins=dict(index=[(2, (-.36, -.5, -.74)), (4, (-.05, -.1, -.84))]))
    return hold_, mag_, trig
ELBOW = EYE(-1.75, 3.1, -2.75)
def dressed(G, P, elbow, shift):
    X, M = G.pose(*P); R, T, _ = P; w = R @ np.array([-.4, 0, .01]) + T; back = R @ np.array([-1, 0, 0]); return X, sleeve(w, back, elbow, up=R @ np.array([0, 0, 1.]), shift=shift)
def left_hold(G, P): return dressed(G, P, ELBOW, 0.)
def left_mag(G, P): return dressed(G, P, np.array((-1.5, -3.1, -3.6)), 0.)
def right_trig(G, P):          # solved as a left hand on a mirrored rifle, then flipped
    X, (V, F, i) = dressed(G, P, np.array((-1.3, -4.6, -2.6)), 1.3); fl = np.array([-1, 1, 1]); i['N'] = i['N'] * fl; return [x * fl for x in X], (V * fl, [f[::-1] for f in F], i)
if __name__ == '__main__':
    from preview import *
    bpy.ops.wm.open_mainfile(filepath=OUT + '/rifle_geo.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; G = Glove().dress(); gun = [o for o in bpy.data.objects if o.type == 'MESH']; COL.update(tpr=(.018, .018, .019, 0, .5), patch=(.05, .05, .05, 0, .7), strap=(.03, .03, .03, 0, .8), glove=(.075, .072, .066, 0, .85), sleeve=(.17, .15, .105, 0, .95)); P = poses(G.J)
    for name, fn, p in (('hold', left_hold, P[0]), ('mag', left_mag, P[1]), ('trig', right_trig, P[2])):
        X, (V, F, i) = fn(G, p); fl = name == 'trig'; join([mesh_np(x, [f[::-1] for f in q] if fl else q, 'g', m) for x, (q, m) in zip(X, [(G.F, 'glove')] + [(q['F'], q['mat']) for q in G.parts])] + [mesh_np(V, F, 'sl', 'sleeve')], name); print(name, tri_count(bpy.data.objects[name]))
    simple(); world(strength=1.); S_ = '/home/user/work/shots/'; H = {k: bpy.data.objects[k] for k in ('hold', 'mag', 'trig')}
    H['mag'].hide_render = True; eye_shot(S_ + 'p1.jpg', gun + [H['hold'], H['trig']], shoot, spp=5); shoot(S_ + 'p2.jpg', (-4.6, .3, 1.6), (-.4, 1.4, -.5), 44, (700, 874), 5); shoot(S_ + 'p4.jpg', (3.4, -2.6, .4), (0, -.9, -1.0), 44, (600, 874), 5)
    H['mag'].hide_render = False; H['hold'].hide_render = True; shoot(S_ + 'p3.jpg', (-4.2, -1.3, .6), (-.1, .2, -1.3), 44, (700, 874), 5)
