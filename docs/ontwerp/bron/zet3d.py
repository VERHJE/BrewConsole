# Eigen zetgerei voor de schets, zonder merknaam. python zet3d.py <beeld> <laag> <schaal px/cm> <samples> <uitmap>
# beeld: set | dicht ; met + erachter: helder | wit | chemex | kan      laag: e (leeg) f (vol) d (droog) k (ketel + straal) maat
import bpy, bmesh, sys, math, json, os, random
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
beeld, soort = sys.argv[1].split('+'); laag, S, smp, uit = sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
os.makedirs(uit, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; random.seed(4)
pi, rad = math.pi, math.radians
# ---------- materiaal
def mat(naam, bouw):
    m = bpy.data.materials.new(naam); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); o = n.new('ShaderNodeOutputMaterial'); bouw(m.node_tree, n, o); return m
def glas(ior=1.47, kl=(.985, .992, .988), schaduw=.94, ruw=0.):
    def f(t, n, o):
        g = n.new('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = ruw; g.inputs['Color'].default_value = (*kl, 1)
        tr, lp, mx = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeLightPath'), n.new('ShaderNodeMixShader'); tr.inputs[0].default_value = (schaduw,) * 3 + (1,)
        t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
    return f
def koffie(t, n, o):
    glas(1.33, (1, 1, 1), 1)(t, n, o); v = n.new('ShaderNodeVolumeAbsorption'); v.inputs['Color'].default_value = (.90, .70, .39, 1); v.inputs['Density'].default_value = .80; t.links.new(v.outputs[0], o.inputs[1])
def pbr(kl, ruw, metaal=0., lak=0.):
    def f(t, n, o):
        p = n.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (*kl, 1); p.inputs['Roughness'].default_value = ruw; p.inputs['Metallic'].default_value = metaal; p.inputs['Coat Weight'].default_value = lak; t.links.new(p.outputs[0], o.inputs[0])
    return f
def R(n, soort_, **kw):
    x = n.new(soort_)
    for k, v in kw.items():
        if hasattr(x, k): setattr(x, k, v)
        else: x.inputs[k.replace('_', ' ')].default_value = v
    return x
def ramp(n, *st):
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(st): e.new(.5)
    for q, (p, k) in zip(e, st): q.position = p; q.color = (*k, 1)
    return r
def papier(zlijn, onder, vol):   # kleur loopt met de hoogte: nat en bruin onder de koffielijn, crème erboven
    def f(t, n, o):
        L = t.links.new; tc, sep, no, no2 = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), R(n, 'ShaderNodeTexNoise', Scale=1.5, Detail=6.), R(n, 'ShaderNodeTexNoise', Scale=26., Detail=3.); L(tc.outputs['Object'], sep.inputs[0]); L(tc.outputs['Object'], no.inputs['Vector']); L(tc.outputs['Object'], no2.inputs['Vector'])
        a = R(n, 'ShaderNodeMath', operation='MULTIPLY_ADD'); a.inputs[1].default_value = .55 if vol else 1.5; L(no.outputs[0], a.inputs[0]); L(sep.outputs['Z'], a.inputs[2])
        z0 = (.275 if vol else .75); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = onder + z0; mr.inputs['From Max'].default_value = zlijn + 1.7 + z0; L(a.outputs[0], mr.inputs[0]); q = (zlijn - onder) / (zlijn + 1.7 - onder)
        wit = (.93, .905, .86)
        if vol == 'droog': r = ramp(n, (0, wit), (1, wit))
        elif vol: r = ramp(n, (0, (.03, .012, .005)), (q - .10, (.055, .022, .008)), (q - .015, (.10, .045, .018)), (q + .02, (.52, .33, .16)), (q + .12, (.70, .54, .33)), (1, wit))
        else: r = ramp(n, (0, (.03, .012, .005)), (.30, (.055, .023, .010)), (.46, (.14, .068, .032)), (.60, (.33, .20, .105)), (q - .02, (.50, .35, .20)), (q + .04, (.64, .49, .31)), (q + .15, (.78, .67, .50)), (1, wit))
        L(mr.outputs[0], r.inputs[0]); bu = R(n, 'ShaderNodeBump', Strength=.16, Distance=.05); L(no2.outputs[0], bu.inputs['Height'])
        d, tl, mx = R(n, 'ShaderNodeBsdfDiffuse', Roughness=1.), n.new('ShaderNodeBsdfTranslucent'), n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .42
        for s in (d, tl): L(r.outputs[0], s.inputs[0]); L(bu.outputs[0], s.inputs['Normal'])
        L(d.outputs[0], mx.inputs[1]); L(tl.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    return f
def schuim(r0):   # bovenkant van de koffie in het filter: schuim in kringen, bellen, donkere maling langs de rand
    def f(t, n, o):
        L = t.links.new; M = lambda op, a, b=None, c=None: (lambda x: ([x.inputs.__getitem__(i).__setattr__('default_value', v) if isinstance(v, (int, float)) else L(v, x.inputs[i]) for i, v in enumerate((a, b, c)) if v is not None], x.outputs[0])[1])(R(n, 'ShaderNodeMath', operation=op))
        tc = n.new('ShaderNodeTexCoord'); P = tc.outputs['Object']; sep = n.new('ShaderNodeSeparateXYZ'); L(P, sep.inputs[0]); x, y = sep.outputs[0], sep.outputs[1]; ra = M('DIVIDE', M('SQRT', M('ADD', M('MULTIPLY', x, x), M('MULTIPLY', y, y))), r0); th = M('ARCTAN2', y, x)
        wv = R(n, 'ShaderNodeTexNoise', Scale=.55, Detail=5., Roughness=.62, Distortion=1.1); L(P, wv.inputs['Vector']); fi = R(n, 'ShaderNodeTexNoise', Scale=9., Detail=6., Roughness=.7); L(P, fi.inputs['Vector'])
        kring = M('SINE', M('ADD', M('ADD', M('MULTIPLY', ra, 12.5), M('MULTIPLY', th, 1.)), M('MULTIPLY', wv.outputs[0], 7.)))     # spiraal van het gieten
        v = M('ADD', M('ADD', M('MULTIPLY', kring, .165), M('MULTIPLY', wv.outputs[0], .75)), M('MULTIPLY', M('SUBTRACT', fi.outputs[0], .5), .55)); v = M('SUBTRACT', v, M('MULTIPLY', M('SMOOTH_MIN', M('MAXIMUM', M('SUBTRACT', ra, .74), 0), 1., .01), 1.15))
        kl = ramp(n, (.10, (.022, .008, .003)), (.25, (.075, .030, .011)), (.36, (.19, .085, .034)), (.48, (.36, .19, .085)), (.66, (.60, .39, .21))); L(v, kl.inputs[0])
        def bel(s, sm):
            b = R(n, 'ShaderNodeTexVoronoi', feature='F1', Scale=s, Randomness=1.); L(P, b.inputs['Vector']); return M('SMOOTH_MAX', M('SUBTRACT', sm, b.outputs['Distance']), 0., .05)
        h = M('ADD', M('ADD', M('MULTIPLY', bel(6., .40), 1.1), M('MULTIPLY', bel(15., .4), .55)), M('MULTIPLY', fi.outputs[0], .35)); bu = R(n, 'ShaderNodeBump', Strength=.9, Distance=.16); L(h, bu.inputs['Height'])
        p = R(n, 'ShaderNodeBsdfPrincipled', Roughness=.3); p.inputs['Subsurface Weight'].default_value = .0; p.inputs['Coat Weight'].default_value = .35; p.inputs['Coat Roughness'].default_value = .12; L(kl.outputs[0], p.inputs['Base Color']); L(bu.outputs[0], p.inputs['Normal']); L(p.outputs[0], o.inputs[0])
    return f
def maling(t, n, o):
    L = t.links.new; tc = n.new('ShaderNodeTexCoord'); no = R(n, 'ShaderNodeTexVoronoi', Scale=11.); L(tc.outputs['Object'], no.inputs['Vector']); r = ramp(n, (0, (.11, .052, .022)), (.5, (.045, .019, .008)), (1, (.014, .006, .002))); L(no.outputs['Distance'], r.inputs[0]); bu = R(n, 'ShaderNodeBump', Strength=1., Distance=.09, invert=True); L(no.outputs['Distance'], bu.inputs['Height'])
    p = R(n, 'ShaderNodeBsdfPrincipled', Roughness=.62 if laag == 'd' else .38); L(r.outputs[0], p.inputs['Base Color']); L(bu.outputs[0], p.inputs['Normal']); L(p.outputs[0], o.inputs[0])
def hout(licht_=(.80, .50, .25), donker=(.53, .27, .11)):
    def f(t, n, o):
        L = t.links.new; tc, mp, m2 = n.new('ShaderNodeTexCoord'), R(n, 'ShaderNodeMapping', Scale=(5, 5, .55)), R(n, 'ShaderNodeMapping', Scale=(26, 26, 1.6)); w, v = R(n, 'ShaderNodeTexNoise', Scale=.8, Detail=5., Distortion=.6), R(n, 'ShaderNodeTexNoise', Scale=1., Detail=4.); mx = R(n, 'ShaderNodeMath', operation='MULTIPLY_ADD'); mx.inputs[1].default_value = .45
        md = tuple((a + b) / 2 for a, b in zip(licht_, donker)); r = ramp(n, (.46, donker), (.62, md), (.86, licht_)); p = R(n, 'ShaderNodeBsdfPrincipled', Roughness=.38); p.inputs['Coat Weight'].default_value = .18; p.inputs['Coat Roughness'].default_value = .25
        for a, b in ((tc.outputs['Object'], mp.inputs[0]), (tc.outputs['Object'], m2.inputs[0]), (mp.outputs[0], w.inputs['Vector']), (m2.outputs[0], v.inputs['Vector']), (v.outputs[0], mx.inputs[0]), (w.outputs[0], mx.inputs[2]), (mx.outputs[0], r.inputs[0]), (r.outputs[0], p.inputs['Base Color']), (p.outputs[0], o.inputs[0])): L(a, b)
    return f
def verloop(kleur, sterk, straal, zacht, licht=False):
    def f(t, n, o):
        s = R(n, 'ShaderNodeEmission', Strength=sterk) if licht else (lambda q: (q.inputs['Specular IOR Level'].__setattr__('default_value', .22), q)[1])(R(n, 'ShaderNodeBsdfPrincipled', Roughness=.24)); s.inputs[0].default_value = (*kleur, 1); tr, mx, tc, ln, mr = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeTexCoord'), R(n, 'ShaderNodeVectorMath', operation='LENGTH'), R(n, 'ShaderNodeMapRange', interpolation_type='SMOOTHERSTEP')
        mr.inputs['From Min'].default_value = straal * (1 - zacht); mr.inputs['From Max'].default_value = straal; L = t.links.new
        L(tc.outputs['Object'], ln.inputs[0]); L(ln.outputs['Value'], mr.inputs[0]); L(mr.outputs[0], mx.inputs[0]); L(s.outputs[0], mx.inputs[1]); L(tr.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    return f
# ---------- vormen
def maak(naam, vs, fs, m, glad=True, dik=0):
    me = bpy.data.meshes.new(naam); me.from_pydata(vs, [], fs); me.validate(); ob = bpy.data.objects.new(naam, me); sc.collection.objects.link(ob); ob.data.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); (bmesh.ops.reverse_faces(bm, faces=bm.faces) if bm.calc_volume(signed=True) < 0 else None); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = glad
    return ob
def draai(naam, prof, m, seg=192, dicht=False, vorm=None):   # omwentelingslichaam; vorm(i, hoek, r, z) mag elk punt verplaatsen
    vs, fs, n = [], [], len(prof)
    for i in range(seg):
        a = 2 * pi * i / seg
        for k, (r, z) in enumerate(prof):
            if vorm: r, z = vorm(k, a, r, z)
            vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n if dicht else n - 1): l = (k + 1) % n; fs.append((i * n + k, j * n + k, j * n + l, i * n + l))
    return maak(naam, vs, fs, m)
def sector(naam, prof, m, a0, a1, seg=180):   # gesloten doorsnede, gedraaid van hoek a0 naar a1, met dichte uiteinden
    n = len(prof); vs = [(r * math.cos(a), r * math.sin(a), z) for a in [a0 + (a1 - a0) * i / seg for i in range(seg + 1)] for r, z in prof]
    fs = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(seg) for k in range(n)] + [tuple(range(n)), tuple(range(seg * n, seg * n + n))]
    ob = maak(naam, vs, fs, m); b = ob.modifiers.new('b', 'BEVEL'); b.width = .09; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = rad(50); return ob
def koord(naam, punten_, dik_, m, plat=1.):   # veter langs punten in de ruimte
    c = bpy.data.curves.new(naam, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = dik_; c.bevel_resolution = 6; c.use_fill_caps = True; p = glad(punten_, 12); q = c.splines.new('POLY'); q.points.add(len(p) - 1)
    for a, b in zip(q.points, p): a.co = (*b, 1)
    ob = bpy.data.objects.new(naam, c); sc.collection.objects.link(ob); ob.data.materials.append(m); q.use_smooth = True; return ob
def boog(cx, cz, r, a0, a1, n=8): return [(cx + r * math.cos(rad(a0 + (a1 - a0) * i / n)), cz + r * math.sin(rad(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def glad(p, n=10):   # Catmull-Rom door de punten
    q = [p[0]] + list(p) + [p[-1]]; out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(len(a))))
    return out + [tuple(p[-1])]
def slang(naam, pad, m, seg=28, hol=0, kop=True):   # buis langs (x, z, straal in het vlak, straal in de diepte)
    vs, fs = [], []; n = len(pad)
    def ring(i, f=1.):
        x, z, a, b = pad[i]; x0, z0 = pad[max(0, i - 1)][:2]; x1, z1 = pad[min(n - 1, i + 1)][:2]; l = math.hypot(x1 - x0, z1 - z0) or 1; nx, nz = -(z1 - z0) / l, (x1 - x0) / l; b0 = len(vs)
        for k in range(seg): c, s = math.cos(2 * pi * k / seg), math.sin(2 * pi * k / seg); e = .8; c, s = math.copysign(abs(c) ** e, c), math.copysign(abs(s) ** e, s); vs.append((x + nx * c * a * f, s * b * f, z + nz * c * a * f))
        return b0
    rs = [ring(i) for i in range(n)]
    if hol: rs = [ring(i, hol) for i in range(min(14, n - 1), -1, -1)] + rs
    for a, b in zip(rs, rs[1:]):
        for k in range(seg): l = (k + 1) % seg; fs.append((a + k, a + l, b + l, b + k))
    if kop: fs += [tuple(range(rs[0], rs[0] + seg)), tuple(range(rs[-1], rs[-1] + seg))]
    return maak(naam, vs, fs, m)
# ---------- het gerei
dicht = beeld == 'dicht'; vol = laag == 'f'; droog = laag == 'd'
G = mat('glas', glas()); HELDER = mat('helder', glas(1.49, (.975, .985, .99), .95)); KERAMIEK = mat('keramiek', pbr((.80, .78, .74), .16, 0, .6)); ZWART = mat('zwart', pbr((.012, .012, .013), .34)); STAAL = mat('staal', pbr((.62, .60, .57), .17, 1)); KOFFIE = mat('koffie', koffie); BED = mat('bed', maling); BEL = mat('bel', glas(1.24, (1, .97, .92), 1)); WATER = mat('water', glas(1.33, (1, 1, 1), 1))
T30 = math.tan(rad(30)); chemex = soort == 'chemex'; maten = {}
if not chemex:
    # serveerkan met zwarte band en greep
    W = .15; buiten = glad([(4.35, .0), (4.78, .35), (4.86, 1.1), (4.62, 3.6), (4.1, 6.4), (3.86, 7.9), (3.9, 9.2), (4.12, 9.9)]); bi = []
    for i, (r, z) in enumerate(buiten): a, b = buiten[max(0, i - 1)], buiten[min(len(buiten) - 1, i + 1)]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; bi.append((r - W * dz / l, z + W * dx / l))
    bi = [q for q in bi if q[1] > .3]
    if laag not in 'kw':
        draai('kan', [(0, .06), (4.1, .06)] + buiten + bi[::-1] + [(4.0, .3), (0, .3)], G)
        bz = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(buiten, buiten[1:]) if a[1] <= z <= b[1]), 4)
        zz = [7.15 + 1.75 * i / 12 for i in range(13)]; draai('band', [(bz(z) + .02, z) for z in zz] + [(bz(z) + .24, z) for z in zz[::-1]], ZWART, dicht=True)
        slang('greep', [(x, z, a, b) for x, z, a, b in glad([(3.9, 8.1, .75, .62), (5.0, 8.35, .55, .62), (6.3, 8.75, .42, .62), (7.4, 8.35, .42, .62), (8.05, 7.0, .4, .62), (8.35, 5.0, .38, .6), (8.6, 3.2, .36, .56), (8.75, 2.3, .22, .4)])], ZWART)
    kr = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(bi, bi[1:]) if a[1] <= z <= b[1]), bi[0][0]) + .012
    KZ0, KZ1, ZB = .31, 6.15, 9.98
    # filterhouder
    t0, t1 = ZB + .42, ZB + 8.3; ro = lambda z: 1.35 + (z - t0) * T30 * .985; DIK, RIB = .2, .2; m = KERAMIEK if soort == 'wit' else HELDER
    rp = lambda z: ro(z) - DIK - RIB - .03          # buitenkant van het papier
    def rib(k, a, r, z):
        if k < nb: return r, z                       # buitenwand blijft glad
        s = (z - t0) / (t1 - t0); u = 24 * a / (2 * pi) + 3.1 * s ** 1.25; w = (.5 + .5 * math.cos(2 * pi * (u % 1))) ** 5
        if int(math.floor(u + .5)) % 2: w *= min(1, max(0, (s - .34) / .1))
        return r - RIB * w * min(1, max(0, (1 - s) / .08)) * min(1, s / .05), z
    if soort != 'kan' and laag not in 'kw':
        nz = 64; zz = [t0 + (t1 - t0) * i / nz for i in range(nz + 1)]; bu = [(ro(z), z) for z in zz] + boog(ro(t1) - DIK / 2 + .03, t1 + .03, DIK / 2 + .05, 0, 180, 8); nb = len(bu); draai('kegel', bu + [(ro(z) - DIK, z) for z in zz[::-1]], m, 480, True, rib)
        draai('voet', [(1.2, ZB + .1), (4.75, ZB + .02)] + boog(4.75, ZB + .16, .14, -90, 90, 6) + [(4.5, ZB + .30), (3.2, ZB + .36), (2.1, ZB + .56), (1.62, ZB + .95), (1.3, ZB + .8), (1.2, ZB + .5)], m, dicht=True)
        draai('kraag', [(3.45, ZB - .75), (3.6, ZB - .75), (3.6, ZB + .1), (3.45, ZB + .1)], m, dicht=True)
        slang('oor', glad([(ro(t1 - 1.5) - .1, t1 - 1.5, .3, .5), (ro(t1 - 1.2) + .9, t1 - 1.05, .24, .46), (7.1, t1 - 1.75, .24, .46), (7.35, t1 - 3.3, .24, .46), (6.4, t1 - 4.75, .24, .46), (4.7, t1 - 5.55, .24, .46), (ro(t1 - 5.6) - .1, t1 - 5.5, .3, .5)]), m)
    PT, zv, bod = t1 + .95, t1 - 1.35, t0 + .15; rin = rp
else:
    # naar foto's van een echte Chemex: wijde trechter met schenktuit, licht houten manchet in twee helften, leren veter met kraal, bolle buik
    W = .2; p = glad([(4.5, 0), (5.15, .32), (5.95, 1.7), (6.25, 3.5), (6.02, 5.3), (5.05, 7.4), (3.85, 9.2), (3.05, 10.6), (2.5, 12.0), (2.36, 13.2), (2.66, 14.4), (3.6, 16.2), (4.95, 18.7), (6.2, 21.0), (6.42, 21.35)]); bi = []
    for i, (r, z) in enumerate(p): a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; bi.append((r - W * dz / l, z + W * dx / l))
    bi = [q for q in bi if q[1] > .3]; kr = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(bi, bi[1:]) if a[1] <= z <= b[1]), bi[0][0]) + .012; KZ0, KZ1, t1, bod = .33, 5.0, 21.35, 10.9
    buitenr = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(p, p[1:]) if a[1] <= z <= b[1]), p[-1][0])
    AT = rad(-90 - 17); XY = lambda r, z, da=0: (r * math.cos(AT + da), r * math.sin(AT + da), z); sm = lambda x: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, x)))
    def tuitvorm(k, a, r, z):   # het kanaal waar je uit schenkt, van de rand tot onder de manchet
        d = (a - AT + pi) % (2 * pi) - pi; w = math.exp(-(max(r, 2.3) * d / 1.12) ** 4) if abs(d) < 1 else 0; h = sm((z - 7.2) / 3.2)
        return r + w * h * (.72 + .28 * sm((z - 19.6) / 1.8)), z - w * .34 * sm((z - 19.8) / 1.5)
    if laag not in 'kwv':
        rnd = boog(6.42 - W * .45, 21.35, W * .62, 0, 180, 6); draai('chemex', [(0, .05), (4.2, .05)] + p[:-1] + rnd + bi[::-1][2:] + [(4.2, .32), (0, .32)], G, 360, False, tuitvorm)
        HOUT = mat('hout', hout()); ho = glad([(4.18, 9.3), (4.3, 9.75), (4.05, 10.8), (3.6, 11.9), (3.44, 12.8), (3.58, 13.8), (4.05, 15.1), (4.44, 16.0), (4.4, 16.35)], 6); gat = 1.18 / 3.5
        sector('manchet', ho + [(buitenr(z) + .04, z) for z in [16.35 - (16.35 - 9.3) * i / 24 for i in range(25)]], HOUT, AT + gat, AT + 2 * pi - gat, 260)
        LEER = mat('leer', pbr((.40, .155, .05), .52)); draai('veter', [(3.46, 12.52), (3.6, 12.55), (3.62, 12.78), (3.6, 13.0), (3.46, 13.03)], LEER, 200, True)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.66, location=XY(4.1, 12.85), segments=64, ring_count=32); bpy.context.object.data.materials.append(mat('kraal', hout((.74, .40, .14), (.50, .23, .07)))); bpy.ops.object.shade_smooth()
    if laag == 'v':   # de veters hangen voor het glas: eigen laag, dan schuiven ze niet mee met de koffie
        LEER = mat('leer', pbr((.40, .155, .05), .52)); og = lambda z: (4.45 if z > 9.3 else max(buitenr(z), 3.9) + .3)
        koord('lus', [XY(4.25 + .1 * math.cos(q), 12.85 - .1 + .80 * math.sin(q), .80 * math.cos(q) / 4.2) for q in [rad(-90 + 15 * i) for i in range(25)]], .105, LEER)
        def eind(naam, xs):
            pt = [XY(og(z) + e, z, da) for da, z, e in xs]; koord(naam, pt, .125, LEER); x, y, z = pt[-1]
            bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.15, location=(x, y, z + .1), rotation=(.3, .5, 0)); bpy.context.object.data.materials.append(LEER); bpy.ops.object.shade_smooth()
            bpy.ops.mesh.primitive_cone_add(radius1=.24, radius2=.10, depth=.6, location=(x, y - .03, z - .28)); bpy.context.object.data.materials.append(LEER)
        for dz in (0, .28): bpy.ops.mesh.primitive_torus_add(major_radius=.24, minor_radius=.16, location=XY(4.5, 11.85 - dz), rotation=(.25 - dz, .2, 0)); bpy.context.object.data.materials.append(LEER); bpy.ops.object.shade_smooth()
        eind('links', [(-.02, 11.7, .05), (-.15, 11.5, .25), (-.25, 10.7, .3), (-.28, 9.6, .15), (-.25, 8.3, .05), (-.25, 7.0, .02)]); eind('rechts', [(.02, 11.7, .05), (.12, 11.55, .25), (.19, 10.9, .3), (.20, 10.1, .15), (.15, 9.2, .05), (.115, 8.5, .02)])
    rin = lambda z: max(.06, min(kr(min(z, 21.1)) - .07, 6.02 - (21.1 - min(z, 21.1)) * .583)) + max(0, z - 21.1) * .46; PT, zv = t1 + .95, t1 - 1.75
PD = .05
if soort != 'kan' and laag not in 'kwv':
    # papier met golvende rand boven de houder uit, en de gevouwen naad
    golf = lambda a: .13 * math.sin(2 * a + .6) + .10 * math.sin(3 * a + 2.1) + .05 * math.sin(7 * a) + (.18 * math.exp(-((a - 2.2) / .16) ** 2) - .10 * math.exp(-((a - 2.55) / .1) ** 2))
    if chemex:   # vierkant filter: twee punten opzij, een lage vouw voor en achter
        punt = lambda a, m_, b_: max(0, 1 - abs((a - m_ + pi) % (2 * pi) - pi) / b_)
        golf = lambda a: 2.5 * punt(a, pi - .12, .95) + 1.6 * punt(a, .16, .95) + .35 * punt(a, 1.6, .6) + .30 * punt(a, -1.35, .55) + .05 * math.sin(3 * a + 2.1)
    def pv(k, a, r, z):
        s = max(0, (z - t1 + .5) / (PT - t1 + .5)); r += (.30 * golf(a) * s * s if chemex else 0) + s * s * (.10 * math.sin(3 * a + 1) + .07 * math.sin(5 * a + .4)) + .012 * math.sin(24 * a + 19 * (z - bod) / (t1 - bod)); return r, z + (golf(a) * s if z > t1 - .5 else 0)
    zz = [bod + (PT - bod) * i / 60 for i in range(61)]; P = mat('papier', papier(zv, bod, 'droog' if droog else vol)); draai('filter', [(rin(z), z) for z in zz] + [(rin(z) - PD, z) for z in zz[::-1]], P, 360, True, pv)
    ri = lambda z: rin(z) - PD - .015
    if vol:
        r0 = ri(zv); SCH = mat('schuim', schuim(r0)); n = 90; draai('oppervlak', [(r0 * i / n, zv + (.10 * max(0, i / n - .93) / .07)) for i in range(n + 1)], SCH, 240, False, lambda k, a, r, z: (r, z + .022 * math.sin(3 * a + r * 2.2) * math.sin(r * 2.6)))
        vz = [bod + .1 + (zv - bod - .15) * i / 20 for i in range(21)]; draai('drab', [(0, bod + .1)] + [(ri(z), z) for z in vz] + [(0, zv - .06)], mat('drab', pbr((.03, .012, .005), .5)))
        for i in range(260):   # losse bellen, vooral in de kring en langs de rand
            q = random.random(); rr = r0 * ((.30 + .10 * random.gauss(0, 1)) if q < .45 else (.62 + .13 * random.gauss(0, 1)) if q < .75 else random.uniform(.8, .95)); a = random.gauss(-1.9, .75) if q < .45 else random.uniform(0, 2 * pi); s = min(.24, max(.04, random.lognormvariate(-2.6, .55)))
            bpy.ops.mesh.primitive_uv_sphere_add(radius=s, location=(rr * math.cos(a), rr * math.sin(a), zv - s * .12), segments=20, ring_count=12); ob = bpy.context.object; ob.data.materials.append(BEL); bpy.ops.object.shade_smooth()
    else:
        zb1 = bod + ((4.2 if droog else 3.9) if not chemex else (6.3 if droog else 6.0)); hol = .10 if droog else .75; vz = [bod + .1 + (zb1 - bod - .1) * i / 12 for i in range(13)]; draai('bed', [(0, bod + .1)] + [(ri(z), z) for z in vz] + [(ri(zb1) * (1 - i / 24), zb1 - hol * (1 - (1 - i / 24) ** 2) ** 1.5) for i in range(1, 25)], BED, 200)
elif soort == 'kan': PT = 9.9
TIP = (2.55, PT + 3.7) if not chemex else (1.75, PT + 4.5)
if laag == 'k':
    x, z = TIP; pad = glad([(x, z, .46, .46), (x + .35, z + .46, .47, .47), (x + 1.15, z + .80, .48, .48), (x + 2.4, z + .60, .50, .50), (x + 3.7, z - .5, .53, .53), (x + 4.8, z - 1.75, .57, .57), (x + 6.0, z - 2.55, .63, .63), (x + 7.4, z - 2.6, .70, .70), (x + 8.8, z - 2.1, .80, .80)], 12); slang('hals', pad, STAAL, 48, .84, False)
    k = draai('ketel', [(0, 0), (5.2, 0)] + boog(5.2, .4, .4, -90, 0) + [(5.5, 1.3)] + glad([(5.5, 1.3), (5.0, 5.0), (4.2, 9.2), (3.9, 9.9)]) + [(3.7, 10.1), (3.5, 10.4), (.8, 10.7), (0, 10.7)], STAAL); kn = draai('knop', [(0, 10.6), (.5, 10.7), (.9, 11.3), (.8, 11.8), (0, 11.95)], ZWART)
    gr = slang('greep', glad([(3.7, 9.6, .3, .8), (6.4, 10.6, .3, .8), (8.6, 9.6, .32, .8), (9.2, 6.8, .34, .8), (8.6, 3.6, .34, .8), (8.3, 2.6, .25, .6)]), ZWART)
    for o in (k, kn, gr): o.rotation_euler = (0, rad(-24), 0); o.location = (x + 13.7, 0, z - 5.2)
if laag == 'w':
    x, z = TIP; pt = []
    for i in range(61): u = i / 60 * 1.32; pt.append((x - .12 - 2.35 * u + .02 * math.sin(9 * u + 1), z + .10 + .35 * u - 7.6 * u * u, .19 - .075 * min(1, u * 1.1) + .010 * math.sin(16 * u), .19 - .075 * min(1, u * 1.1) + .012 * math.sin(13 * u + 2)))
    slang('straal', pt, WATER, 32)
def licht(naam, plek, doel, b, h, w, kl=(1, .93, .84)):
    d = bpy.data.lights.new(naam, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y, d.energy, d.color = b, h, w, kl; o = bpy.data.objects.new(naam, d); sc.collection.objects.link(o); o.location = plek; o.rotation_euler = (Vector(doel) - Vector(plek)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
if laag not in 'kwv':
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(mat('vloer', verloop((.004, .004, .004), 0, 11.5, .62)))
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 19, 3), rotation=(rad(68), 0, 0)); q = bpy.context.object; q.data.materials.append(mat('gloed', verloop((1, .86, .66), .8, 9.5, 1, True))); q.visible_camera = q.visible_diffuse = q.visible_glossy = q.visible_shadow = False
Z = 13 if soort != 'kan' else 6
licht('achter links', (-17, 17, 24), (0, 0, Z), 9, 12, 6200, (1, .87, .70)); licht('rechts', (22, 9, 15), (0, 0, Z - 3), 2.4, 24, 2500, (1, .90, .76)); licht('links', (-22, 3, 12), (0, 0, Z - 5), 3, 24, 2600, (1, .87, .70)); licht('voor', (-15, -24, 24), (0, 0, Z), 9, 9, 4200, (1, .92, .82)); licht('zon', (7, 25, 25), (0, 0, Z), 1.6, 1.6, 2600, (1, .90, .74)); licht('boven', (6, -3, 38), (0, 0, Z), 8, 8, 2300, (1, .92, .80))
if laag in 'kw': licht('k boven', (12, -6, 46), (12, 0, 20), 26, 5, 5200, (1, .95, .88)); licht('k voor', (-8, -34, 22), (12, 0, 18), 5, 22, 4200, (1, .94, .86)); licht('k rechts', (40, -8, 24), (14, 0, 18), 3, 24, 3000, (1, .93, .84)); licht('k onder', (6, -26, 2), (12, 0, 18), 20, 2, 900, (1, .9, .8))
# ---------- camera
hoek, D, mid, BR, HO = {('set', 'chemex'): (20, 110, (0, 11.6), 17.5, 28.5), ('dicht', 'chemex'): (34, 62, (.55, 15.0), 16, 15.5)}.get((beeld, soort), (20, 110, (1.55, 9.9), 18.5, 24) if not dicht else (34, 62, (.95, 14.6), 17, 15.5))
if soort == 'kan': HO, mid = 14.5, (1.8, 5.2)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; f = rad(hoek); co.location = (mid[0], -D * math.cos(f), mid[1] + D * math.sin(f)); co.rotation_euler = (pi / 2 - f, 0, 0); K = 3 if laag == 'k' else 1
cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = 36 * D / (BR * K)
r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = round(BR * S) * (1 if K == 1 else 1), round(HO * S); r.film_transparent = True
if K != 1: r.resolution_x, r.resolution_y = round(BR * S * K), round(HO * S * K)
c = sc.cycles; c.film_transparent_glass = True; c.film_transparent_roughness = .1; c.samples = smp; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 16; c.transmission_bounces = 14; c.glossy_bounces = 6; c.diffuse_bounces = 4; c.transparent_max_bounces = 24; c.caustics_refractive = True; c.sample_clamp_indirect = 5; c.use_adaptive_sampling = True; c.adaptive_threshold = .025
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.012, .012, .012, 1)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.threads_mode = 'AUTO'
bpy.context.view_layer.update(); px = lambda x, y, z: [round(v, 4) for v in (lambda q: (q.x, 1 - q.y))(world_to_camera_view(sc, co, Vector((x, y, z))))]
def kring(rf, z0, z1, n=20):   # per niveau: midden y, halve breedte, halve hoogte van de ellips
    o = []
    for i in range(n + 1): z = z0 + (z1 - z0) * i / n; q = rf(z); a, b, v, w = px(-q, 0, z), px(q, 0, z), px(0, -q, z), px(0, q, z); o.append([round((v[1] + w[1]) / 2, 4), round((b[0] - a[0]) / 2, 4), round((v[1] - w[1]) / 2, 4)])
    return o
g = {'verh': round(BR / HO, 4), 'mx': px(0, 0, 5)[0], 'kan': kring(kr, KZ0 + .02, KZ1), 'cm': round(1 / BR, 4)}
if soort != 'kan': g['fil'] = kring((lambda z: rin(z) - .07), bod + (3.7 if not chemex else 6.0), zv); g['buit'] = kring(rin, bod + (3.7 if not chemex else 6.0), zv); g['tuit'] = px(TIP[0], 0, TIP[1]); g['rand'] = [px(q[0] * math.cos(a), q[0] * math.sin(a), q[1]) for a in [pi + pi * i / 40 for i in range(41)] for q in [pv(0, a, rin(PT), PT)]] if laag not in 'kwv' else 0; g['uitloop'] = px(0, 0, (ZB - .1) if not chemex else 10.6)[1]
if chemex and laag not in 'kwv': g['top'] = min(px(q[0] * math.cos(a), q[0] * math.sin(a), q[1])[1] for a in [pi * i / 60 for i in range(120)] for q in [pv(0, a, rin(PT), PT)])
g['band'] = kring(lambda z: (bz(z) + .24) if not chemex else 4.2, 7.15 if not chemex else 9.3, 7.151 if not chemex else 9.301, 1)[0] if laag not in 'kwv' else 0
if soort != 'kan': g['voet'] = px(0, -4.9 if not chemex else -4.2, ZB if not chemex else 9.8)[1]; g['val'] = [px(TIP[0] - .12 - 2.35 * u, 0, TIP[1] + .10 + .35 * u - 7.6 * u * u) for u in [i / 20 * 1.32 for i in range(21)]]
json.dump(g, open(f'{uit}/{beeld}-{soort}{"-" + laag if laag in "kwv" else ""}.json', 'w'))
if laag == 'maat': sys.exit()
KT = KZ1
if laag == 'm': KZ1 = KZ0 + (KZ1 - KZ0) * .42
if vol or laag == 'm': s = [KZ0 + (KZ1 - KZ0) * i / 40 for i in range(41)]; draai('koffie', [(0, KZ0)] + [(kr(q), q) for q in s] + [(kr(KZ1) + .01, KZ1 + .05), (kr(KZ1) - .1, KZ1), (0, KZ1)], KOFFIE)
sc.view_settings.exposure = .3
KN = {'set': '.5,1,.5,.9', 'dicht': '.5,1,.42,.96'}[beeld]
if laag == 'k': os.environ['SNIJ'] = KN
if os.environ.get('SNIJ'): r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = [float(q) for q in os.environ['SNIJ'].split(',')]
r.filepath = f'{uit}/{beeld}-{soort}-{laag}.png'; bpy.ops.render.render(write_still=True)
