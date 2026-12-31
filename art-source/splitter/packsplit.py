# Packs the splitter for the phone.
import sys; sys.path.insert(0, '/home/user/work/art')
from export import *
bpy.ops.wm.open_mainfile(filepath=OUT + '/splitter.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; print(list(O)); C = {}
for k in ('lobe', 'core'): C[k] = corners(O[k]); add(k, 'splitter', *C[k])
add('coreglow', '', *corners(O['coreglow'])); write('splitter.bin'); pictures('splitter', [(c[2], c[3]) for c in C.values()], dict(base=1024, normal=1024, orm=512))
