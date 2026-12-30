from preview import *
bpy.ops.wm.open_mainfile(filepath=OUT + '/hands.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; world(strength=1.); S = '/home/user/work/shots/'
shoot(S + 'g1.jpg', (.3, .6, -4.6), (.3, 0, 0), 34, (900, 620), 10); shoot(S + 'g2.jpg', (.6, 3.9, .9), (.45, 0, 0), 34, (700, 620), 10); shoot(S + 'g3.jpg', (-2.4, 1.5, -4.6), (-2.2, 0, 0), 36, (900, 620), 8)
