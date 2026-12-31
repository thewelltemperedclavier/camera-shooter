# The outline of each gun seen from its right side, as a path for the buttons in the game. Prints one line per gun.
import sys; from kit import *; import cv2
W, S = 100, 40      # units wide, and dots per unit while drawing
def outline(objs, long=None):
    T = []
    for o in objs:
        me = o.data; me.calc_loop_triangles(); V = np.array([o.matrix_world @ v.co for v in me.vertices]); T.append(V[np.array([t.vertices for t in me.loop_triangles])][:, :, 1:])
    T = np.concatenate(T); lo, hi = T.min((0, 1)), T.max((0, 1)); k = W / (long or hi[0] - lo[0]); size = (hi - lo) * k; im = np.zeros((int(size[1] * S) + 3 * S, int(size[0] * S) + 3 * S), np.uint8)
    q = np.stack([(T[..., 0] - lo[0]) * k * S + S, (hi[1] - T[..., 1]) * k * S + S], -1); [cv2.fillConvexPoly(im, t.astype(np.int32), 255) for t in q]
    im = cv2.morphologyEx(im, cv2.MORPH_CLOSE, np.ones((int(.5 * S),) * 2, np.uint8)); im = cv2.morphologyEx(im, cv2.MORPH_OPEN, np.ones((int(.35 * S),) * 2, np.uint8)); cs, tree = cv2.findContours(im, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); d = ''
    for c in cs:
        if cv2.contourArea(c) < 2.2 * S * S: continue
        p = cv2.approxPolyDP(c, .16 * S, True)[:, 0] / S - 1; r = [f'{x:.1f} {y:.1f}'.replace('.0', '') for x, y in p]; d += 'M' + r[0] + 'L' + ' '.join(r[1:]) + 'z'
    return d, size
if __name__ == '__main__':
    for g, f, names in (('rifle', 'rifle', ('near', 'far', 'bolt', 'handle', 'trigger', 'mag')), ('shotgun', 'shotgun', ()), ('railgun', 'railgun_geo', ()), ('launcher', 'launcher_geo', ()), ('arcgun', 'arcgun_geo', ()), ('freezer', 'freezer_geo', ())):
        if len(sys.argv) > 1 and g not in sys.argv[1:]: continue
        bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{f}.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; use = [O[n] for n in names] if names else [o for n, o in O.items() if n in ('body', 'slide', 'bolt', 'trigger', 'mag', 'drum', 'glow', 'magglow', 'ball', 'gauge', 'ice')]
        if g == 'launcher' and abs(O['drum'].location.z) < .01 and abs(np.mean([v.co.z for v in O['drum'].data.vertices])) < .05: O['drum'].location.z = -.25; bpy.context.view_layer.update()
        d, size = outline(use); print('PATH', g, [round(float(x), 1) for x in size], len(d), d)
