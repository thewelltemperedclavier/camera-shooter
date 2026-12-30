# Where the rifle sits in front of the eye, shared with the game: eye at the origin looking along +y.
from kit import *
HIP = dict(at=(.52, 4.75, -1.36), yaw=4.2, pitch=5.2, roll=5.0)
def hold(p=HIP):
    return Matrix.Translation(p['at']) @ Matrix.Rotation(math.radians(p['yaw']), 4, 'Z') @ Matrix.Rotation(math.radians(p['pitch']), 4, 'X') @ Matrix.Rotation(math.radians(p['roll']), 4, 'Y')
def eye_shot(path, objs, shoot, p=HIP, res=(402, 874), spp=6, fov=50):
    M = hold(p); old = [o.matrix_world.copy() for o in objs]
    for o in objs: o.matrix_world = M @ o.matrix_world
    shoot(path, (0, 0, 0), (0, 10, 0), fov, res, spp)
    for o, m in zip(objs, old): o.matrix_world = m
