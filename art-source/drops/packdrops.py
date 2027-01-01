# Packs what the dead leave behind for the phone: every one hangs as it should, its middle at 0, and is 1 long.  python packdrops.py [folder for the files]
import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/btn']
import export; from export import *
if len(sys.argv) > 1: export.DST = sys.argv[1]
HANG = dict(stim=(90, 0, 0), twice=(0, 0, 0), hot=(90, 0, 0), missile=(90, 0, 0), coin=(0, 0, 0), boards=(0, 0, 0)); LEAN = dict(stim=24, hot=18, missile=26, coin=0, twice=0, boards=0)      # degrees: how it is turned, and how far it leans to the side
bpy.ops.wm.open_mainfile(filepath=OUT + '/drops.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; C = []; print(list(O))
for n, turn in HANG.items():
    m = O[n]; V = np.array([v.co for q in (m, O.get(n + '_lit')) if q for v in q.data.vertices]); mid = (V.min(0) + V.max(0)) / 2; r = np.linalg.norm(V - mid, axis=1).max() * 2; M = np.array((Matrix.Rotation(math.radians(LEAN[n]), 3, 'X') @ Euler([math.radians(v) for v in turn]).to_matrix()))
    for name, o in ((n, m), (n + '_lit', O.get(n + '_lit'))):
        if not o: continue
        P, N, UV, I = corners(o); P = (P - mid) / r @ M.T; N = N @ M.T; add(name, 'drops' if o is m else '', P, N, UV, I)
        if o is m: C.append((UV, I))
write('drops.bin'); pictures('drops', C, dict(base=1024, normal=1024, orm=512))
