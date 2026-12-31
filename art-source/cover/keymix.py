# Tries the final look offline: the same sums the main screen's shader does. python keymix.py out.jpg [crop]
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import sys, cv2, numpy as np
from scipy.ndimage import gaussian_filter
S = '/home/user/work/shots/'
def exr(p): a = np.load(p[:-4] + '.npy').astype(np.float32); return a[..., :3], a[..., 3]
def tone(x): x = np.maximum(x, 0) * .9; return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
def city(h, w, view=(-2.2, 2.2, .10, 2.60)):
    a = cv2.imread('/home/user/work/art/out/city.png')[..., ::-1].astype(np.float32) / 255; a = a ** 2.2; a = np.stack([gaussian_filter(a[..., i], 5) for i in range(3)], -1); X, Z = np.meshgrid(np.linspace(view[0], view[1], w), np.linspace(view[3], view[2], h)); u = (X - .84 + 1.35) / 2.7; v = 1 - (Z - .02) / 2.7; return cv2.remap(a, (u * 1023).astype(np.float32), (v * 1023).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def mix(kf=1.0, kc=1.0, mf=1.0, mc=1.0, cg=1.6):
    wf, wa = exr(S + 'k_wall_fire.exr'); wc, _ = exr(S + 'k_wall_fill.exr'); h, w = wa.shape; o = city(h, w) * cg; o = o * (1 - wa[..., None]) + wf * kf + wc * kc
    mfi, ma = exr(S + 'k_man_fire.exr'); mco, _ = exr(S + 'k_man_fill.exr'); mh, mw = ma.shape; x0 = round(.50 * w); y0 = h - mh; o[y0:y0 + mh, x0:x0 + mw] = o[y0:y0 + mh, x0:x0 + mw] * (1 - ma[..., None]) + mfi * mf + mco * mc; return o
if __name__ == '__main__':
    o = mix(*[float(v) for v in sys.argv[3:]]); b = sum(np.stack([gaussian_filter(np.maximum(o[..., i] - .8, 0), s) for i in range(3)], -1) * k for s, k in ((4, .25), (14, .18), (40, .10))); im = (tone(o + b) * 255).astype(np.uint8); h, w = im.shape[:2]
    if sys.argv[2] == 'phone': im = im[round((2.60 - 2.28) / 2.5 * h):round((2.60 - .41) / 2.5 * h), round(.17 / 4.4 * w):round(4.23 / 4.4 * w)]
    cv2.imwrite(sys.argv[1], im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90]); print(im.shape, [float(np.percentile(x, 99)) for x in (o,)])
