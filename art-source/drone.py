# The hunter drone. Faces -y. x right, z up, in metres.
from kit import *
def loft(secs, mat, bevel=.012, seg=2, name='loft', angle=22):
    # secs: (y, half width, top, bottom, chamfer side-top, chamfer side-bottom)
    bm = bmesh.new(); rings = []
    for y, w, zt, zb, ct, cb in secs:
        h = zt - zb; p = [(-w * (1 - ct), zt), (w * (1 - ct), zt), (w, zt - h * .38), (w, zb + h * .3), (w * (1 - cb), zb), (-w * (1 - cb), zb), (-w, zb + h * .3), (-w, zt - h * .38)]; rings.append([bm.verts.new((a, y, b)) for a, b in p])
    n = 8
    for A, B in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = setmat(obj(me, name), mat)
    return round_(o, bevel, seg, angle) if bevel else o
def both(fn):
    a = fn(); b = dup(a); b.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); b.data.flip_normals(); return [a, b]
DUCT = [(sx * .56, sy * .40, .06) for sx in (-1, 1) for sy in (-1, 1)]; R = .262
def build():
    body, eye, glow, arms = [], [], [], []
    hull = loft([(-.50, .11, .03, -.10, .45, .4), (-.43, .17, .075, -.145, .42, .4), (-.22, .235, .135, -.17, .4, .42), (.12, .245, .15, -.16, .4, .45), (.40, .18, .125, -.10, .45, .5), (.56, .10, .08, -.03, .4, .5)], 'hull', .014); body.append(hull)
    # face: a dark visor under a heavy brow
    v = prism([(-.13, .035), (.13, .035), (.165, -.015), (.10, -.105), (-.10, -.105), (-.165, -.015)][::-1], 'y', -.03, .03, 'visor', .008); v.data.transform(Matrix.Translation((0, -.497, 0)) @ Matrix.Rotation(.1, 4, 'X')); body.append(v)
    br = prism([(-.60, .055), (-.595, .035), (-.46, .075), (-.18, .165), (.02, .175), (.02, .195), (-.2, .195), (-.45, .115)], 'x', -.115, .115, 'shell', .01); body.append(br)
    body += both(lambda: place(prism([(-.60, .062), (-.585, .03), (-.44, .06), (-.2, .13), (-.05, .145), (-.05, .165), (-.22, .16), (-.45, .098)], 'x', .122, .2, 'shell', .01), (0, 0, 0), (0, 0, 0)))
    # eye: ring, lens, iris
    body.append(lathe([(-.555, .052), (-.572, .058), (-.578, .068), (-.57, .078), (-.53, .083), (-.50, .083)], (0, 0, -.035), 'y', 'gunmetal', 40, angle=25)); body.append(lathe([(-.552, 0), (-.553, .03), (-.55, .053), (-.52, .055)], (0, 0, -.035), 'y', 'visor', 36))
    eye.append(lathe([(-.5565, .0), (-.5565, .017), (-.554, .019)], (0, 0, -.035), 'y', 'eye', 28)); eye.append(lathe([(-.5555, .034), (-.5585, .036), (-.5585, .044), (-.5555, .046)], (0, 0, -.035), 'y', 'eye', 40))
    for i in range(6):
        t = i / 6 * 2 * math.pi + .5; body.append(screw(math.cos(t) * .071, -.576, -.035 + math.sin(t) * .071, .0055, .003, 'y', -1))
    for s in (-1, 1):
        for i in range(2): body.append(cyl(s * (.098 + i * .028), -.53 + i * .006, -.012 - i * .012, .0105, .02, 'y', 'gunmetal', 16)); eye.append(cyl(s * (.098 + i * .028), -.541 + i * .006, -.012 - i * .012, .0065, .004, 'y', 'eye', 12))
    # armour: cheeks, flanks, spine, tail
    def cheek():
        p = prism([(-.50, .0), (-.40, .045), (-.12, .055), (-.02, .0), (-.06, -.10), (-.34, -.13), (-.47, -.075)], 'x', -.011, .011, 'shell', .008); cut(p, prism([(-.36, -.02), (-.16, -.02), (-.18, -.06), (-.35, -.06)], 'x', -.1, .1, 'black', 0)); p.data.transform(Matrix.Translation((.238, 0, -.02)) @ Matrix.Rotation(-.235, 4, 'Z') @ Matrix.Translation((0, .0, 0))); return p
    body += both(cheek); body += both(lambda: place(box(0, 0, 0, .012, .2, .035, 'black', .003), (.226, -.27, -.055), (0, 0, -.235)))
    body += both(lambda: prism([(.04, .06), (.30, .055), (.42, -.0), (.36, -.075), (.08, -.1), (.0, -.03)], 'x', .243, .263, 'shell', .008)); body += both(lambda: screw(.264, .09, -.02, .012, .006, 'x', 1)); body += both(lambda: screw(.264, .33, -.01, .012, .006, 'x', 1))
    for i in range(5): body += both(lambda i=i: prism([(.13 + i * .035, .03), (.145 + i * .035, .03), (.135 + i * .035, -.055), (.12 + i * .035, -.055)], 'x', .255, .268, 'black', .003))
    body.append(prism([(.05, .16), (.05, .2), (.12, .225), (.42, .175), (.60, .11), (.60, .08), (.42, .12)], 'x', -.075, .075, 'shell', .012))
    for i in range(4): body.append(box(0, .16 + i * .065, .222 - i * .0135, .1, .03, .016, 'black', .004, rot=(-.17, 0, 0)))
    body += both(lambda: prism([(.06, .15), (.14, .185), (.40, .14), (.5, .095), (.4, .11), (.12, .15)], 'x', .09, .165, 'hull', .008))
    body += both(lambda: prism([(.44, .10), (.66, .27), (.72, .27), (.62, .085), (.52, .06)], 'x', .085, .1, 'shell', .005)); body += both(lambda: prism([(.655, .255), (.665, .272), (.725, .272), (.718, .25)], 'x', .083, .102, 'accent', .003))
    # exhausts
    body += both(lambda: lathe([(.44, .02), (.46, .042), (.585, .046), (.60, .04), (.60, .034), (.55, .03), (.55, 0)], (.13, 0, .02), 'y', 'gunmetal', 24, angle=25)); glow += both(lambda: lathe([(.553, 0), (.553, .028), (.556, .029)], (.13, 0, .02), 'y', 'glow', 20))
    # light strips on the flanks
    glow += both(lambda: prism([(-.31, -.033), (-.19, -.033), (-.196, -.045), (-.306, -.045)], 'x', .0, .004, 'glow', 0)); [o.data.transform(Matrix.Translation(((.247 if i == 0 else -.247), 0, 0)) @ Matrix.Rotation((-.235 if i == 0 else .235), 4, 'Z')) for i, o in enumerate(glow[-2:])]
    # belly: sensor ball and twin emitters
    body.append(cyl(0, -.24, -.18, .075, .05, 'z', 'gunmetal', 28, bevel=.008)); body.append(lathe([(-.065, 0), (-.06, .025), (-.04, .05), (0, .066), (.03, .064)], (0, -.24, -.215), 'z', 'visor', 28)); body.append(prism([(-.12, -.15), (.3, -.13), (.24, -.21), (-.06, -.225)], 'x', -.06, .06, 'hull', .012))
    def gun():
        p = [box(.165, -.16, -.2, .075, .3, .085, 'hull', .012), box(.165, -.16, -.152, .05, .2, .04, 'gunmetal', .006), lathe([(-.31, .02), (-.31, .034), (-.36, .036), (-.37, .026), (-.40, .026), (-.41, .035), (-.43, .035), (-.44, .026), (-.47, .026), (-.48, .035), (-.50, .035), (-.51, .026), (-.58, .024), (-.60, .031), (-.66, .031), (-.67, .026), (-.67, .016), (-.6, .014), (-.6, 0)], (.165, 0, -.205), 'y', 'gunmetal', 24, angle=25), tube([(.165, -.03, -.17), (.165, .06, -.15), (.13, .12, -.13), (.1, .16, -.11)], .013, 'rubber')]
        p += [box(.207, -.2 + i * .05, -.2, .012, .022, .06, 'black', .003) for i in range(4)]; return join(p, 'gun')
    body += both(gun); glow += both(lambda: join([lathe([(-.385 - i * .07, .027), (-.385 - i * .07, .0295), (-.395 - i * .07, .0295), (-.395 - i * .07, .027)], (.165, 0, -.205), 'y', 'glow', 20) for i in range(3)] + [lathe([(-.602, 0), (-.602, .0135), (-.6, .014)], (.165, 0, -.205), 'y', 'glow', 16)], 'gl'))
    # fans: duct, struts, motor, and the arm that carries each one
    ducts = []
    for sx, sy in ((1, -1), (1, 1)):
        c = (.56, sy * .40, .06); q = []
        q.append(lathe([(-.06, R - .012), (-.066, R + .004), (-.055, R + .03), (.0, R + .037), (.045, R + .03), (.062, R + .012), (.064, R - .004), (.045, R - .014), (0, R - .01), (-.06, R - .012)], c, 'z', 'shell', 56, angle=32))
        q.append(lathe([(-.012, R + .036), (-.012, R + .044), (.016, R + .044), (.016, R + .036)], c, 'z', 'black', 56, angle=30))
        q.append(lathe([(-.055, 0), (-.05, .03), (-.02, .05), (.02, .05), (.03, .044), (.03, 0)], c, 'z', 'gunmetal', 28, angle=30))
        for k in range(3): t = k / 3 * 2 * math.pi + (.4 if sy < 0 else 1.2); q.append(place(prism([(.03, -.012), (R - .005, -.007), (R - .005, .007), (.03, .012)], 'z', -.035, -.012, 'hull', .003), c, (0, 0, t)))
        # arm from the hull
        a, b = Vector((.18, sy * .17 + .02, .035)), Vector((c[0] - (R + .03) * .72, c[1] - sy * (R + .03) * .52, .045)); d = b - a; L = d.length; ang = math.atan2(d.y, d.x); M = Matrix.Translation(a) @ Matrix.Rotation(ang, 4, 'Z')
        w = prism([(-.03, -.07), (L * .55, -.05), (L + .03, -.036), (L + .03, .036), (L * .55, .05), (-.03, .07)], 'z', -.026, .026, 'hull', .01); w.data.transform(M); q.append(w); w = prism([(.03, -.048), (L * .5, -.036), (L - .02, -.024), (L - .02, .024), (L * .5, .036), (.03, .048)], 'z', .022, .038, 'shell', .006); w.data.transform(M); q.append(w)
        w = cyl(L * .5, 0, -.04, .013, L * .9, 'x', 'steel', 12); w.data.transform(M); q.append(w); w = screw(L * .15, 0, .04, .012, .006, 'z', 1); w.data.transform(M); q.append(w); w = screw(L * .8, 0, .04, .009, .005, 'z', 1); w.data.transform(M); q.append(w)
        t = math.atan2(sy * .7, 1); g_ = box(math.cos(t) * (R + .035), math.sin(t) * (R + .035), .002, .02, .06, .034, 'black', .004, rot=(0, 0, t)); g_ = place(g_, c); q.append(g_); gg = place(box(math.cos(t) * (R + .046), math.sin(t) * (R + .046), .002, .004, .04, .016, 'glow', 0, rot=(0, 0, t)), c); glow.append(gg); m = dup(gg); m.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); m.data.flip_normals(); glow.append(m)
        o = join(q, f'arm{len(ducts)}'); ducts.append(o); m = dup(o); m.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); m.data.flip_normals(); ducts.append(m)
    blades = []
    for k in range(5):
        bm = bmesh.new(); vs = []; N = 7
        for i in range(N):
            r = .035 + (R - .055) * i / (N - 1); tw = .75 - .42 * i / (N - 1); w = .026 + .016 * math.sin(i / (N - 1) * 2.6)
            for e in (-1, 1): vs.append(bm.verts.new((r, e * w * math.cos(tw), e * w * math.sin(tw))))
        for i in range(N - 1): bm.faces.new((vs[2 * i], vs[2 * i + 2], vs[2 * i + 3], vs[2 * i + 1]))
        me = bpy.data.meshes.new('bl'); bm.to_mesh(me); bm.free(); o = setmat(obj(me, 'bl'), 'black'); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .005; apply_mods(o); smooth(o, 40); blades.append(place(o, (0, 0, 0), (0, 0, k / 5 * 2 * math.pi)))
    blades.append(lathe([(.045, 0), (.04, .018), (.025, .032), (0, .036)], (0, 0, 0), 'z', 'shell', 20))
    return dict(body=join(body, 'body'), arm0=ducts[0], arm1=ducts[1], arm2=ducts[2], arm3=ducts[3], rotor=join(blades, 'rotor'), eye=join(eye, 'eye'), glow=join(glow, 'glow'))
if __name__ == '__main__':
    from preview import *
    reset(); P = build(); print({k: tri_count(o) for k, o in P.items()}); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/drone_geo.blend')
    for sx, sy, z in DUCT: dup(P['rotor'], (sx, sy, z + .035), (0, 0, sx * 3 + sy))
    bpy.data.objects.remove(P['rotor'], do_unlink=True); COL.update(hull=(.03, .032, .036, .5, .45), shell=(.2, .21, .22, .2, .45), visor=(.005, .005, .006, 0, .08), eye=(1, .05, .01, 0, .5), glow=(1, .15, .02, 0, .5)); simple()
    for n, st in (('eye', 14), ('glow', 6)): b = bpy.data.materials[n].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .07, .015, 1) if n == 'eye' else (1, .2, .03, 1); b.inputs['Emission Strength'].default_value = st
    world(strength=1.); S = '/home/user/work/shots/'
    shoot(S + 'd1.jpg', (.5, -3.0, .25), (0, 0, .0), 32, (900, 620), 8); shoot(S + 'd2.jpg', (-1.9, -1.6, 1.3), (0, 0, .0), 36, (800, 620), 8); shoot(S + 'd3.jpg', (1.7, -1.7, -.8), (0, 0, .0), 36, (800, 620), 8)
