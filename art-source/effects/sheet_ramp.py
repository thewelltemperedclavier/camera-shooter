import numpy as np
def ramp(h): h = np.maximum(h, 0); return np.stack([h * 1.0, np.maximum(0, h - .02) ** 1.35 * .42, np.maximum(0, h - .25) ** 1.8 * .11], -1)
