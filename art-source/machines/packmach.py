# The bulwark, the bomber and its bomb for the phone: three meshes whose parts are moved by bones, and the two sheets they share: colour with
# how metallic it is in the alpha (from a half to 1: where it is 0 a browser may lose the colour), and bumps with the roughness in blue.  python packmach.py
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/mach')
import json, struct, gzip, os; from kit import *; from machines import *; from export import corners, T3; from PIL import Image
DST = '/home/user/work/art/packed/'; ART = sys.argv[1] if len(sys.argv) > 1 else '/home/user/camera-shooter/art/'; CHUNKS = []; META = []
def put(a): b = np.ascontiguousarray(a).tobytes(); off = sum(map(len, CHUNKS)); CHUNKS.append(b + b'\0' * (-len(b) % 4)); return [off, int(np.asarray(a).size)]
bpy.ops.wm.open_mainfile(filepath=OUT + '/mach.blend'); Q = {n: bpy.data.objects[n] for n in ('hull', 'hullteal', 'hulleye', 'arm', 'armteal', 'fan', 'wing', 'wingglow', 'wingeye', 'claw', 'bomb', 'bombglow')}
NAMES = [['hull'] + [f'arm{i}' for i in range(4)] + ['fan0', 'fan1'], ['wing', 'fan0', 'fan1', 'claw0', 'claw1', 'bomb'], ['bomb']]; hinge = lambda k, n: HINGE[k].get(n, (0, 0, 0)) if k < 2 else (0, 0, 0)
A, B, C = placed(Q); here = Vector(BOMB); hang = [[dup(o, loc=here), 'bomb', l] for o, _, l in C]; B += hang
for k, (who, parts) in enumerate((('bulwark', A), ('bomber', B), ('bomb', C))):
    P, N, UV, BO, I, n = [], [], [], [], [], 0
    for o, bone, lamp in parts:
        p, nn, uv, i = corners(o); uv = uv if not lamp else np.zeros_like(uv); P.append(p); N.append(nn); UV.append(uv); BO.append(np.tile([NAMES[k].index(bone), 0, 0, lamp], (len(p), 1))); I.append(i + n); n += len(p)
    P, N, UV, BO, I = map(np.concatenate, (P, N, UV, BO, I)); key = np.concatenate([np.round(P, 5), np.round(N, 1), np.round(UV, 4), BO], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = inv.reshape(-1)[I.ravel()]; seen = {}; new = np.empty(len(idx), np.uint32)
    for j, i in enumerate(idx): new[j] = seen.setdefault(i, len(seen))
    at = first[np.fromiter(seen, np.int64, len(seen))]; p3, n3, uv, bo = T3(P[at]), T3(N[at]), UV[at], BO[at]; lo, hi = p3.min(0), p3.max(0); q = np.zeros((len(at), 4), np.uint8); q[:, 0] = 255
    m = dict(name=who, nv=len(at), ni=len(new), lo=lo.round(5).tolist(), hi=hi.round(5).tolist()); m['at'] = dict(p=put(np.round((p3 - lo) / (hi - lo) * 65535).astype(np.uint16)), n=put(np.round(n3 / np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)), uv=put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), bi=put(bo.astype(np.uint8)), bw=put(q), i=put(new.astype(np.uint16)))
    m['bones'] = NAMES[k]; m['hinge'] = [T3(np.asarray(hinge(k, b), float)).round(4).tolist() for b in NAMES[k]]; META.append(m); print(who, 'points', len(at), 'triangles', len(new) // 3)
# places the game has to know: the tips of the arms, the gun in its eye, the fans, where the bomb hangs
tip = np.array([(0, -.109 - .078 * math.cos(rad(24)) , .399 - .078 * math.sin(rad(24)))]); tips = []
for a in ANGLES: r, y = ARM + float(tip[0][2]), HY + float(tip[0][1]); tips.append(T3(np.array([r * math.sin(rad(a)), y, r * math.cos(rad(a))])).round(4).tolist())
mark = dict(tips=tips, eye=T3(np.array([0, -.226, 0.])).round(4).tolist(), pods=[[*T3(np.array([s * POD[0], POD[1], POD[2]])).round(4).tolist(), FAN, math.radians(-s * TILT)] for s in (1, -1)], ducts=[[*T3(np.array([s * DUCT2[0], DUCT2[1], gull(DUCT2[0])])).round(4).tolist(), DR - .008, 0] for s in (1, -1)], bomb=T3(np.array(BOMB)).round(4).tolist(), ball=BR, eyes=T3(np.array([0, -.3525, -.014])).round(4).tolist())
head = json.dumps(dict(meshes=META, mark=mark), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + b''.join(CHUNKS); open(f'{DST}machines.bin', 'wb').write(gzip.compress(raw, 9)); print('file', os.path.getsize(f'{DST}machines.bin') // 1024, 'KB'); print(json.dumps(mark))
# the sheets
import cv2; from scipy.ndimage import distance_transform_edt
B0, O, M = (np.asarray(Image.open(f'{OUT}/mach_{k}.png').convert('RGB')).astype(np.float32) / 255 for k in ('base', 'orm', 'normal')); S = B0.shape[0]; mask = np.zeros((S, S), np.uint8)
for n_ in ('hull', 'fan', 'wing', 'bomb'):
    if n_ in bpy.data.objects: _, _, uv, i = corners(bpy.data.objects[n_]); [cv2.fillConvexPoly(mask, t, 1, shift=4) for t in np.round((uv[i] * [S, -S] + [0, S]) * 16).astype(np.int32)]
for o, *_ in A + B: _, _, uv, i = corners(o); [cv2.fillConvexPoly(mask, t, 1, shift=4) for t in np.round((uv[i] * [S, -S] + [0, S]) * 16).astype(np.int32)]
ij = distance_transform_edt(cv2.dilate(mask, np.ones((3, 3), np.uint8)) == 0, return_distances=False, return_indices=True); far = lambda a: a[ij[0], ij[1]]; B0, O, M = far(B0), far(O), far(M)
lin = np.where(B0 <= .04045, B0 / 12.92, ((B0 + .055) / 1.055) ** 2.4) * (.38 + .62 * O[..., :1] ** 1.2); s = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - .055)      # what lies deep gets its shadow in the colour
c = np.concatenate([s, .5 + .5 * O[..., 2:3]], 2); c = Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); bands = [b.resize((1024, 1024), Image.LANCZOS) for b in c.split()]; Image.merge('RGBA', bands).save(f'{ART}mach_c.webp', 'WEBP', quality=82, method=6, exact=True, alpha_quality=80)
m = np.concatenate([M[..., :2], O[..., 1:2]], 2); Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(f'{ART}mach_n.webp', 'WEBP', quality=78, method=6); print('sheets', [os.path.getsize(f'{ART}mach_{k}.webp') // 1024 for k in 'cn'], 'KB')
