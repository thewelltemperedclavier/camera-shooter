# Two soft light rooms for reflections: a studio for the start screen, a plain room for the first moments of a round.
import numpy as np, cv2, gzip, os
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'; out = b''
for f in ('studio_small_09', 'lythwood_room'):
    import glob; p = [q for q in glob.glob('/home/user/work/art/hdr/*') if f in q][0]; a = cv2.imread(p, cv2.IMREAD_UNCHANGED)[..., :3][..., ::-1].astype(np.float32); a = cv2.resize(a, (256, 128), interpolation=cv2.INTER_AREA); L = a @ [.2126, .7152, .0722]; w = np.cos(np.linspace(np.pi / 2, -np.pi / 2, 128))[:, None]; m = (L * w).sum() / (w.sum() * 256); a = np.minimum(a / m, 60); b = np.ones((128, 256, 4), np.float16); b[..., :3] = a[::-1]; out += b.tobytes(); print(p, a.shape, 'mean', m, 'max', a.max())
g = gzip.compress(out, 9); open('/home/user/camera-shooter/art/rooms.bin', 'wb').write(g); print(len(out), len(g))
