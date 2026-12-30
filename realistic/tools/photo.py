"""Version 2: the same home, photographed.

Every room is path traced in late-afternoon sun as a 360 degree picture, the tower as an orbit of stills.

  python realistic/tools/photo.py room   <texdir> <outdir> <width> <spp> [room ...]     full 360 pictures
  python realistic/tools/photo.py still  <texdir> <outdir> <width> <spp> [camera ...]   test photos
  python realistic/tools/photo.py plan   <texdir> <outdir> <width> <spp>                cut-away from above
  python realistic/tools/photo.py orbit  <texdir> <outdir> <width> <spp> <first> <last>
  python realistic/tools/photo.py mesh   <texdir> <outdir>                              geometry for walking between pictures
"""
import os, sys, math, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
import numpy as np
import bpy
from mathutils import Vector, Matrix

MODE, TEX, OUT = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
ARGS = sys.argv[4:]
os.makedirs(OUT, exist_ok=True)
FLOOR_Z = 8.6 + 21 * 3.4                      # floor 22
SUN_EL, SUN_AZ = 15.0, 32.0                   # degrees; azimuth measured from the river axis towards the left
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


# ------------------------------------------------------------------ materials
class N:
    """Small helper so that node graphs read like expressions."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.add("OutputMaterial")

    def add(s, kind, **kw):
        n = s.t.nodes.new("ShaderNode" + kind)
        for k, v in kw.items():
            if k.startswith("i_"):
                n.inputs[k[2:].replace("_", " ")].default_value = v
            else:
                setattr(n, k, v)
        return n

    def link(s, a, b): s.t.links.new(a, b)

    def uv(s, layer="UVMap"): return s.add("UVMap", uv_map=layer).outputs[0]

    def img(s, name, uv=None):
        n = s.add("TexImage"); n.image = bpy.data.images.load(f"{TEX}/{name}.jpg", check_existing=True); s.link(uv or s.uv(), n.inputs[0]); return n

    def pos(s): return s.add("NewGeometry").outputs["Position"]

    def noise(s, scale, detail=3, vec=None, rough=.55):
        n = s.add("TexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
        s.link(vec or s.pos(), n.inputs["Vector"]); return n.outputs[0]

    def ramp(s, x, a, b, lo=0., hi=1.):
        n = s.add("MapRange"); n.inputs[1].default_value = a; n.inputs[2].default_value = b; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi; s.link(x, n.inputs[0]); return n.outputs[0]

    def math(s, op, a, b=0.):
        n = s.add("Math", operation=op)
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: s.link(v, n.inputs[i])
        return n.outputs[0]

    def mix(s, f, a, b, mode="MIX"):
        n = s.add("Mix", data_type="RGBA", blend_type=mode)
        for sock, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float)): sock.default_value = v
            elif isinstance(v, (list, tuple)): sock.default_value = v
            else: s.link(v, sock)
        return n.outputs[2]

    def bump(s, h, dist, strength=1., normal=None):
        n = s.add("Bump"); n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = dist; s.link(h, n.inputs["Height"])
        if normal: s.link(normal, n.inputs["Normal"])
        return n.outputs[0]

    def bevel(s, r=.0025):
        n = s.add("Bevel", samples=2); n.inputs[0].default_value = r; return n.outputs[0]

    def bsdf(s, color=None, rough=.5, metal=0., normal=None, **kw):
        n = s.add("BsdfPrincipled")
        for k, v in (("Base Color", color), ("Roughness", rough), ("Metallic", metal), ("Normal", normal)):
            if v is None: continue
            if isinstance(v, (int, float)) or isinstance(v, (list, tuple)): n.inputs[k].default_value = v
            else: s.link(v, n.inputs[k])
        for k, v in kw.items(): n.inputs[k.replace("_", " ")].default_value = v
        return n.outputs[0]

    def done(s, shader): s.link(shader, s.out.inputs[0]); return s.m


def fabric(name, tex, tint=None, sheen=.35, weave=.0009, wrinkle=.010):
    n = N(name); i = n.img(tex); c = i.outputs[0]
    if tint: c = n.mix(1., c, tint, "MULTIPLY")
    v = n.noise(3.0, 4)
    c = n.mix(n.ramp(v, .3, .7, .0, .05), c, (.02, .02, .025, 1))
    th = n.math("ADD", n.math("MULTIPLY", n.noise(900, 2), .6), n.math("MULTIPLY", i.outputs[0], .8))
    b = n.bump(n.noise(7.5, 5, rough=.5), wrinkle, .55)
    b = n.bump(th, weave, .7, b)
    return n.done(n.bsdf(c, .92, 0, b, Sheen_Weight=sheen, Sheen_Roughness=.45, Specular_IOR_Level=.25))


def voile(name):
    n = N(name); i = n.img("linen"); c = n.mix(1., i.outputs[0], (.95, .93, .89, 1), "MULTIPLY")
    d = n.bsdf(c, .95, 0, n.bump(n.noise(700, 2), .0008, .5)); t = n.add("BsdfTranslucent"); n.link(c, t.inputs[0]); m = n.add("MixShader"); m.inputs[0].default_value = .5
    n.link(d, m.inputs[1]); n.link(t.outputs[0], m.inputs[2]); return n.done(m.outputs[0])


def wood(name, tex, rough=.42, coat=.12, dark=.0):
    n = N(name); i = n.img(tex); lum = n.add("RGBToBW"); n.link(i.outputs[0], lum.inputs[0])
    c = n.mix(n.ramp(n.noise(2.2, 3), .3, .7, 0, .22), i.outputs[0], (.10, .05, .025, 1), "MULTIPLY") if dark else i.outputs[0]
    r = n.math("ADD", n.ramp(lum.outputs[0], .1, .6, rough + .16, rough - .06), n.ramp(n.noise(14, 4), .3, .7, -.05, .05))
    b = n.bump(lum.outputs[0], .0006, .6, n.bevel())
    return n.done(n.bsdf(c, r, 0, b, Coat_Weight=coat, Coat_Roughness=.28))


def stone(name, tex, rough=.12, coat=.0, joint=False, bev=.002):
    n = N(name); i = n.img(tex)
    r = n.ramp(n.noise(5, 6), .3, .7, rough - .04, rough + .07)
    b = n.bump(n.noise(30, 5), .0002, .35, n.bevel(bev))
    return n.done(n.bsdf(i.outputs[0], r, 0, b, Coat_Weight=coat))


def paint(name, color, rough=.85, bump=.0007, scale=70, bev=.0, spec=.4, tex=None):
    n = N(name); c = n.img(tex).outputs[0] if tex else srgb(color)
    c = n.mix(n.ramp(n.noise(.9, 4), .3, .7, 0, .035), c, (.35, .3, .24, 1), "MULTIPLY")
    b = n.bump(n.noise(scale, 6, rough=.6), bump, .5, n.bevel(bev) if bev else None)
    return n.done(n.bsdf(c, rough, 0, b, Specular_IOR_Level=spec))


def metal(name, color, rough=.24):
    n = N(name); r = n.ramp(n.noise(9, 5), .3, .7, rough - .07, rough + .10)
    return n.done(n.bsdf(srgb(color), r, 1., n.bevel(.0015)))


def emit(name, color, strength, soft=False):
    n = N(name); e = n.add("Emission"); e.inputs[0].default_value = srgb(color); e.inputs[1].default_value = strength
    if soft:
        lw = n.add("LayerWeight"); lw.inputs[0].default_value = .35
        n.link(n.ramp(lw.outputs[1], 0, 1, strength, strength * .45), e.inputs[1])
    return n.done(e.outputs[0])


def glass(name, k=1.):
    n = N(name); f = n.add("Fresnel"); f.inputs[0].default_value = 1.32
    t = n.add("BsdfTransparent"); t.inputs[0].default_value = (.93, .965, .95, 1); g = n.add("BsdfGlossy"); g.inputs["Roughness"].default_value = .0
    m = n.add("MixShader"); n.link(n.math("MULTIPLY", f.outputs[0], k), m.inputs[0]); n.link(t.outputs[0], m.inputs[1]); n.link(g.outputs[0], m.inputs[2])
    return n.done(m.outputs[0])


def leaf(name, a, b):
    n = N(name); o = n.add("NewGeometry"); c = n.mix(n.ramp(n.noise(5, 3), .3, .7), srgb(a), srgb(b))
    vein = n.add("TexWave"); vein.inputs["Scale"].default_value = 6; n.link(n.uv(), vein.inputs[0])
    p = n.bsdf(c, .38, 0, n.bump(vein.outputs[1], .0015, .25), Specular_IOR_Level=.5)
    tr = n.add("BsdfTranslucent"); n.link(n.mix(.6, c, (.45, .55, .08, 1)), tr.inputs[0])
    m = n.add("MixShader"); m.inputs[0].default_value = .32; n.link(p, m.inputs[1]); n.link(tr.outputs[0], m.inputs[2])
    return n.done(m.outputs[0])


HAZE = (.80, .735, .71)


def hazed(n, shader, start=180., full=3600., color=HAZE, k=.985):
    """Aerial perspective: distant things drift towards the colour of the evening air."""
    cam = n.add("CameraData").outputs["View Distance"]
    f = n.math("MULTIPLY", n.math("POWER", n.ramp(cam, start, full), .62), k)
    e = n.add("Emission"); e.inputs[0].default_value = (*color, 1); e.inputs[1].default_value = AIR
    m = n.add("MixShader"); n.link(f, m.inputs[0]); n.link(shader, m.inputs[1]); n.link(e.outputs[0], m.inputs[2]); return m.outputs[0]


AIR = .60
F = {
    "teak": lambda n: wood(n, "teak", .40), "ash": lambda n: wood(n, "ash", .46), "deck": lambda n: wood(n, "deck", .55, .0), "deck2": lambda n: wood(n, "deck", .55, 0),
    "herring": lambda n: wood(n, "herring", .34, .2), "floor": lambda n: stone(n, "floor", .13, bev=.001), "quartz": lambda n: stone(n, "quartz", .10), "micro": lambda n: stone(n, "micro", .42),
    "plaster": lambda n: paint(n, None, tex="plaster"), "ceil": lambda n: paint(n, "#f3f0ea", .9), "cab": lambda n: paint(n, "#3c4d46", .42, .0002, 200, .002),
    "linen": lambda n: fabric(n, "linen", (.86, .84, .80, 1)), "voile": lambda n: voile(n), "indigo": lambda n: fabric(n, "indigo", sheen=.8, wrinkle=.007), "clay": lambda n: fabric(n, "clay", sheen=.7, wrinkle=.007), "sand": lambda n: fabric(n, "sand", weave=.0025),
    "print": lambda n: fabric(n, "print"), "print2": lambda n: fabric(n, "print2"), "rug": lambda n: fabric(n, "rug", weave=.004, wrinkle=.004, sheen=.2),
    "zellige": lambda n: zellige(n), **{f"art{i}": (lambda n, i=i: paint(n, None, .7, .0006, 300, tex=f"art{i}")) for i in range(1, 6)},
    "dark": lambda n: paint(n, "#141516", .7), "screen": lambda n: paint(n, "#050608", .06, .00001, 5, spec=.6), "bronze": lambda n: metal(n, "#4b3a2c", .34), "brass": lambda n: metal(n, "#c8944a", .22),
    "mirror": lambda n: metal(n, "#f2f4f4", .0), "ceramic": lambda n: paint(n, "#f1ede5", .13, .0002, 20, spec=.6), "clay_pot": lambda n: paint(n, "#a3512e", .8, .0015, 45),
    "paint_indigo": lambda n: paint(n, "#2a3f69", .7), "paint_cream": lambda n: paint(n, "#e9e0d0", .7), "paint_clay": lambda n: paint(n, "#b05c39", .7),
    "leaf": lambda n: leaf(n, "#1f4a1f", "#4d7a34"), "stem": lambda n: paint(n, "#55602f", .7), "twig": lambda n: paint(n, "#6d5743", .9), "bud": lambda n: paint(n, "#f4eadc", .9), "marigold": lambda n: paint(n, "#ee8512", .9, .004, 90),
    "orange": lambda n: paint(n, "#e07a17", .38, .0012, 160), "candle": lambda n: paint(n, "#f3ead8", .5), "facade": lambda n: paint(n, "#e4ddd0", .8, .001, 40, .006), "cap": lambda n: paint(n, "#d9d2c4", .9), "glass": glass,
    "railglass": lambda n: glass(n, .22), "globe": lambda n: emit(n, "#ffdcae", 2.6, True), "cove": lambda n: emit(n, "#ffdfb8", 4), "bulb": lambda n: emit(n, "#ffe6c8", 14), "shade": lambda n: emit(n, "#ffd3a0", 3.2, True), "flame": lambda n: emit(n, "#ffb049", 60),
    # the plot
    "stone": lambda n: paint(n, "#e2dacb", .75, .002, 12, .01), "sandstone": lambda n: paint(n, "#cfae80", .85, .004, 8, .015), "soffit": lambda n: wood(n, "teak", .5), "cloth": lambda n: fabric(n, "linen"), "leafy": lambda n: leaf(n, "#2d5426", "#5d8038"),
    "ground": lambda n: ground(n), "strip": lambda n: emit(n, "#ffcf94", 6), "lamp": lambda n: emit(n, "#ffd9a8", 12), "win": lambda n: window(n), "corewin": lambda n: window(n), "lobby": lambda n: window(n, 1.6), "pool": lambda n: water(n, "#0c8c96", .12, 3),
}


def zellige(name):
    n = N(name); i = n.img("zellige"); lum = n.add("RGBToBW"); n.link(i.outputs[0], lum.inputs[0])
    return n.done(n.bsdf(i.outputs[0], n.ramp(n.noise(18, 3), .3, .7, .05, .2), 0, n.bump(n.noise(11, 3), .006, .5, n.bump(lum.outputs[0], .002, .5)), Coat_Weight=.6, Coat_Roughness=.05))


def ground(name):
    n = N(name); i = n.img("ground")
    c = n.mix(n.ramp(n.noise(.35, 6), .3, .7, 0, .45), i.outputs[0], (.32, .30, .12, 1), "MULTIPLY")
    return n.done(hazed(n, n.bsdf(c, .9, 0, n.bump(n.noise(6, 6), .06, .6))))


def window(name, k=.55):
    """Glass with a dim room behind."""
    n = N(name); uv = n.uv(); s = n.add("SeparateXYZ"); n.link(uv, s.inputs[0]); fx = n.math("FRACT", s.outputs[0])
    rnd = n.add("ObjectInfo").outputs["Random"]; wn = n.add("TexWhiteNoise", noise_dimensions="2D"); cb = n.add("CombineXYZ"); n.link(n.math("FLOOR", s.outputs[0]), cb.inputs[0]); n.link(n.math("MULTIPLY", rnd, 91.), cb.inputs[1]); n.link(cb.outputs[0], wn.inputs[0])
    r = wn.outputs[0]
    curtain = n.math("LESS_THAN", fx, n.math("MULTIPLY", r, .42))
    room = n.mix(n.ramp(s.outputs[1], 0, 1), (.055, .040, .028, 1), (.20, .15, .10, 1))
    col = n.mix(curtain, room, (.62, .57, .48, 1))
    em = n.add("Emission"); n.link(n.mix(n.math("GREATER_THAN", r, .55), (.02, .015, .01, 1), (1, .62, .32, 1)), em.inputs[0]); em.inputs[1].default_value = k
    d = n.bsdf(col, .8); a = n.add("AddShader"); n.link(d, a.inputs[0]); n.link(em.outputs[0], a.inputs[1])
    g = n.add("BsdfGlossy"); g.inputs["Roughness"].default_value = .01; g.inputs[0].default_value = (.95, .97, 1, 1)
    f = n.add("Fresnel"); f.inputs[0].default_value = 1.9; m = n.add("MixShader"); n.link(f.outputs[0], m.inputs[0]); n.link(a.outputs[0], m.inputs[1]); n.link(g.outputs[0], m.inputs[2])
    return n.done(m.outputs[0])


def water(name, color, wave, scale, far=False):
    n = N(name); p = n.pos()
    mp = n.add("Mapping"); mp.inputs["Scale"].default_value = (1, 1.9, 1); n.link(p, mp.inputs[0])
    cam = n.add("CameraData").outputs["View Distance"]
    h = n.math("ADD", n.noise(scale * .22, 5, mp.outputs[0]), n.math("MULTIPLY", n.noise(scale, 4, mp.outputs[0]), .35))
    st = n.ramp(cam, 60, 1500, 1., .22)
    b = n.add("Bump"); b.inputs["Distance"].default_value = wave; n.link(st, b.inputs["Strength"]); n.link(h, b.inputs["Height"])
    s = n.bsdf(srgb(color), n.ramp(cam, 100, 2500, .04, .22), 0, b.outputs[0], Specular_IOR_Level=.55)
    return n.done(hazed(n, s, 500, 7000, k=.8) if far else s)


def facade(name):
    """City building: rows of windows from world position, wall colour per building."""
    n = N(name); g = n.add("NewGeometry"); s = n.add("SeparateXYZ"); n.link(g.outputs["Position"], s.inputs[0]); ns = n.add("SeparateXYZ"); n.link(g.outputs["Normal"], ns.inputs[0])
    side = n.math("GREATER_THAN", n.math("ABSOLUTE", ns.outputs[0]), .5)
    u = n.math("ADD", n.math("MULTIPLY", s.outputs[1], side), n.math("MULTIPLY", s.outputs[0], n.math("SUBTRACT", 1, side)))
    rnd = n.add("ObjectInfo").outputs["Random"]
    fu, fv = n.math("FRACT", n.math("DIVIDE", u, 3.4)), n.math("FRACT", n.math("DIVIDE", s.outputs[2], 3.2))
    inn = lambda x, a, b: n.math("MULTIPLY", n.math("GREATER_THAN", x, a), n.math("LESS_THAN", x, b))
    w = n.math("MULTIPLY", inn(fu, .22, .74), inn(fv, .30, .78)); w = n.math("MULTIPLY", w, n.math("LESS_THAN", n.math("ABSOLUTE", ns.outputs[2]), .5))
    slab = n.math("MULTIPLY", n.math("LESS_THAN", fv, .09), 1.)
    cr = n.add("ValToRGB"); n.link(rnd, cr.inputs[0]); e = cr.color_ramp.elements; e[0].color = srgb("#c9a77e"); e[1].color = srgb("#a5653f")
    for p, c in ((.25, "#e8dcc6"), (.5, "#cdb799"), (.72, "#d2b48a")): cr.color_ramp.elements.new(p).color = srgb(c)
    wall = n.mix(n.ramp(n.noise(.12, 6), .3, .7, 0, .4), cr.outputs[0], (.30, .25, .2, 1), "MULTIPLY"); wall = n.mix(1., wall, (.56, .53, .50, 1), "MULTIPLY"); wall = n.mix(n.math("MULTIPLY", slab, .5), wall, (.9, .86, .8, 1))
    a = n.bsdf(wall, .85); b = n.bsdf((.05, .06, .07, 1), .06, 0, Specular_IOR_Level=.9)
    m = n.add("MixShader"); n.link(w, m.inputs[0]); n.link(a, m.inputs[1]); n.link(b, m.inputs[2])
    return n.done(hazed(n, m.outputs[0]))


def canopy(name, a="#33521f", b="#6d8436"):
    n = N(name); rnd = n.add("ObjectInfo").outputs["Random"]; c = n.mix(rnd, srgb(a), srgb(b)); c = n.mix(n.ramp(n.noise(1.3, 3), .3, .7, 0, .5), c, (.35, .42, .2, 1), "MULTIPLY")
    p = n.bsdf(c, .6, Specular_IOR_Level=.3); t = n.add("BsdfTranslucent"); n.link(n.mix(.5, c, (.5, .55, .08, 1)), t.inputs[0])
    m = n.add("MixShader"); m.inputs[0].default_value = .35; n.link(p, m.inputs[1]); n.link(t.outputs[0], m.inputs[2]); return n.done(hazed(n, m.outputs[0]))


cache = {}


def material(name):
    b = name.split("@")[0]
    if name.endswith("@site") and b == "sand": b = "sandstone"
    if name == "glass@balcony": b = "railglass"
    if b not in cache:
        cache[b] = F[b](b)
    return cache[b]


# ------------------------------------------------------------------ surroundings, centred on the tower
def mesh_from(name, V, F_, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F_); me.materials.append(mat); me.update(); return me


def put(me, loc, rot=0, scale=(1, 1, 1), parent=None):
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = scale; sc.collection.objects.link(o); return o


def tree_mesh(seed, leaves=5200):
    g = np.random.default_rng(seed); V, F1 = [], []
    blobs = [(g.normal(0, 1.15), g.normal(0, 1.15), 4.6 + g.random() * 2.6, 1.0 + g.random() * .9) for _ in range(11)]
    for i in range(leaves):
        bx, by, bz, r = blobs[i % len(blobs)]
        d = g.normal(size=3); d /= np.linalg.norm(d); p = np.array([bx, by, bz]) + d * r * (.72 + .33 * g.random()) * np.array([1, 1, .72])
        a, b = g.normal(size=3), g.normal(size=3); a /= np.linalg.norm(a); b -= a * (a @ b); b /= np.linalg.norm(b); s = .11 + .09 * g.random()
        k = len(V); V += [tuple(p - a * s), tuple(p + b * s * .55), tuple(p + a * s), tuple(p - b * s * .55)]; F1.append((k, k + 1, k + 2, k + 3))
    me = mesh_from(f"tree{seed}", V, F1, material_canopy())
    return me


_can = {}


def material_canopy():
    if not _can: _can["m"] = canopy("canopy")
    return _can["m"]


def surroundings(plot=True, near=True):
    g = np.random.default_rng(8)
    riv = water("river", "#0b2a2e", .55, .32, True)
    me = mesh_from("river", [(-9000, -66, -3), (9000, -66, -3), (9000, -930, -3), (-9000, -930, -3)], [(3, 2, 1, 0)], riv); put(me, (0, 0, 0))
    n = N("land"); land = n.done(hazed(n, n.bsdf(n.mix(n.ramp(n.noise(.02, 6), .35, .65), srgb("#4f5f33"), srgb("#857a50")), .95)))
    put(mesh_from("far", [(-9000, -930, -1), (9000, -930, -1), (9000, -9000, -1), (-9000, -9000, -1)], [(3, 2, 1, 0)], land), (0, 0, 0))
    G = 130 if plot else 0
    for x0, x1, y0, y1 in ((-9000, -G, -66, 9000), (G, 9000, -66, 9000), (-G, G, 130, 9000)) if plot else ((-9000, 9000, -66, 9000),):
        put(mesh_from("near", [(x0, y0, -.05), (x1, y0, -.05), (x1, y1, -.05), (x0, y1, -.05)], [(0, 1, 2, 3)], land), (0, 0, 0))
    n = N("quay"); quay = n.done(hazed(n, n.bsdf(srgb("#c9b38f"), .9)))
    put(mesh_from("quay", [(-9000, -928, -3), (9000, -928, -3), (9000, -930, 2.2), (-9000, -930, 2.2)], [(3, 2, 1, 0)], quay), (0, 0, 0))
    # buildings: box + parapet + rooftop tank room
    fac = facade("city"); V, F1 = [], []
    def bx(x0, y0, z0, x1, y1, z1):
        k = len(V); V.extend([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)])
        F1.extend([(k + a, k + b, k + c, k + d) for a, b, c, d in ((4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5))])
    def block(x, y, w, d, h):
        nonlocal V, F1
        V, F1 = [], []
        w, d = w / 2, d / 2; bx(-w, -d, 0, w, d, h); bx(-w * .5, -d * .3, h, w * .1, d * .5, h + 3); bx(w * .3, -d * .6, h, w * .6, -d * .2, h + 2.2)
        for a in ((-w, -d, w, -d + .3), (-w, d - .3, w, d), (-w, -d, -w + .3, d), (w - .3, -d, w, d)): bx(a[0], a[1], h, a[2], a[3], h + 1)
        put(mesh_from("b", V, F1, fac), (x, y, -1), 0)
    for i in range(520):
        x, y = (g.random() - .5) * 5200, -952 - g.random() ** 1.7 * 900; c = math.exp(-((x - 620) / 480) ** 2) + .8 * math.exp(-((x + 900) / 380) ** 2)
        block(x, y, 16 + g.random() * 26, 14 + g.random() * 20, 9 + g.random() * 20 + c * g.random() ** 2 * 105)
    if near:
        for i in range(-46, 47):
            for j in range(34):
                x, y = i * 58, 128 + j * 54
                if i % 5 == 0 or j % 5 == 4 or g.random() < .14: continue
                
                for q in range(3 if g.random() < .7 else 1):      # small plots packed together, two to six floors
                    block(x + (q - 1) * 16 + g.random() * 3, y + (g.random() - .5) * 9, 12 + g.random() * 6, 16 + g.random() * 16, 7 + g.random() * 13 + (g.random() > .97) * 26)
    # hills
    n = N("hill"); hill = n.done(hazed(n, n.bsdf(srgb("#66703f"), 1), 1000, 9500, k=.94))
    for dist, h, sd in ((7600, 420, 1), (5600, 230, 2)):
        r = np.random.default_rng(sd); xs = np.linspace(-9000, 9000, 160); p = r.random(6) * 6
        hh = h * (.45 + .28 * np.sin(xs / 1300 + p[0]) + .16 * np.sin(xs / 520 + p[1]) + .08 * np.sin(xs / 210 + p[2]) + .04 * np.sin(xs / 90 + p[3]))
        V = [(x, -dist, -5) for x in xs] + [(x, -dist - 900, max(z, 4)) for x, z in zip(xs, hh)]; m = len(xs)
        put(mesh_from("hill", V, [(i, m + i, m + i + 1, i + 1) for i in range(m - 1)], hill), (0, 0, 0))
    # trees
    T = [tree_mesh(s, 5200 if plot else 1500) for s in (1, 2, 3)]
    n = N("bark"); bark = n.done(n.bsdf(srgb("#5b4632"), .95))
    tv = [(r * math.cos(a), r * math.sin(a), z) for r, z in ((.24, 0), (.15, 4.4)) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    trunk = mesh_from("trunk", tv, [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)], bark)
    def tree(x, y, s): r = g.random() * 6.28; put(T[int(g.integers(3))], (x, y, 0), r, (s, s, s * (.9 + g.random() * .3))); near and put(trunk, (x, y, 0), r, (s, s, s))
    for i in range(520): tree((g.random() - .5) * 4200, -938 - g.random() * 16, 1.2 + g.random())
    for i in range(2600 if near else 260):
        x, y = (g.random() - .5) * (4600 if i % 2 else 1500), -58 + g.random() * 172
        if abs(x) > 136: tree(x, y, .9 + g.random() * .8)
    if near:
        for i in range(5200):
            x, y = (g.random() - .5) * 3600, 104 + g.random() ** 1.4 * 1500
            tree(x, y, .7 + g.random() * .75)
    return tree


def add_plot_trees(tree):
    g = np.random.default_rng(3)
    def free(x, y):
        a = abs(x)
        if a < 34 and -48 < y < 25 or y < -55 or y > 71: return False
        if (x / 28) ** 2 + ((y - 43) / 22) ** 2 < 1: return False
        if 37 < a < 51 and -34 < y < -20: return False
        if a < 98 and abs(y - (-10 - 5 * math.sin((a - 22) / 75 * 9))) < 3.4: return False
        if abs(y - (-44 + 4 * math.cos((a - 22) / 90 * 8))) < 3.4: return False
        return abs(((a - 44) / 15) ** 2 + ((y + 27) / 16.5) ** 2 - 1) > .36
    k = 0
    while k < 210:
        x, y = (g.random() - .5) * 250, -54 + g.random() * 124
        if free(x, y): tree(x, y, .6 + g.random() * .55); k += 1


def sky():
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes["Background"]
    s = t.nodes.new("ShaderNodeTexSky"); s.sky_type = "MULTIPLE_SCATTERING"; s.sun_disc = False; s.sun_elevation = math.radians(SUN_EL)
    s.sun_rotation = math.radians(180 + SUN_AZ); s.aerosol_density = 1.6; s.air_density = 1.1; s.ozone_density = 1.6
    # thin high cloud
    tc = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 3.2, 7); t.links.new(tc.outputs["Generated"], mp.inputs[0])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.1; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = .62; nz.inputs["Distortion"].default_value = .5; t.links.new(mp.outputs[0], nz.inputs[0])
    r = t.nodes.new("ShaderNodeMapRange"); r.inputs[1].default_value = .52; r.inputs[2].default_value = .78; r.inputs[4].default_value = .55; t.links.new(nz.outputs[0], r.inputs[0])
    mx = t.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; t.links.new(r.outputs[0], mx.inputs[0]); t.links.new(s.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (9.5, 6.6, 4.6, 1)
    t.links.new(mx.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = SKY
    l = bpy.data.lights.new("sun", "SUN"); l.energy = SUN; l.color = (1, .74, .47); l.angle = math.radians(.9)
    o = bpy.data.objects.new("sun", l); d = Vector((-math.sin(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), -math.cos(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)), math.sin(math.radians(SUN_EL))))
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(o)


SKY, SUN = .135, 12.


# ------------------------------------------------------------------ the home
def build_home(z=0., x=1., props=True):
    import home
    home.SCALE['voile'] = .35; cur = home.curtain; home.curtain = lambda *a, **k: cur(*a, **{**k, 'mat': 'voile'})
    K = home.make(); root = bpy.data.objects.new("home", None); sc.collection.objects.link(root); root.location = (x, 0, z)
    for a in K.parts:
        o = K.build(a, material); o.parent = root
        if a == "glow": o.visible_shadow = False
    for i, L in enumerate(K.lights):
        d = bpy.data.lights.new(f"L{i}", L["kind"]); d.color = L["color"]; p = L["power"]
        if L["kind"] == "AREA": d.shape = "RECTANGLE"; d.size = L["size"]; d.size_y = L["size_y"]
        elif L["kind"] == "SPOT": d.spot_size = math.radians(L["spot"]); d.spot_blend = .8; d.shadow_soft_size = L["size"]; p *= 1.6
        else: d.shadow_soft_size = L["size"]; p *= .8
        d.energy = p * LAMPS * (3.2 if L['loc'][0] < 4.8 and L['loc'][1] > 6.6 else 1.); o = bpy.data.objects.new(d.name, d); o.location = L["loc"]; o.rotation_euler = L["rot"]; o.parent = root; sc.collection.objects.link(o)
        o.visible_glossy = False
    if props and os.path.isdir(MODELS):
        for n, loc, rz, s in PROPS:
            import_model(n, loc, rz, s).parent = root
    return K, root


PROPS = [("GlassVaseFlowers", (13.55, 2.98, .36), .4, 1.25), ("GlassVaseFlowers", (3.0, .72, .45), 1.2, 1.1), ("GlassVaseFlowers", (2.42, 9.74, .857), .2, .95),
         ("ScatterPlant", (1.95, 6.27, .62), .6, 1.15), ("ScatterPlant", (7.22, -1.25, .4), 2.0, .9), ("ScatterPlant", (10.85, 9.78, .72), 0, 1.2)]


LAMPS = .55


def import_model(name, loc, rz, scale=1., drop=()):
    """Khronos sample models, see CREDITS."""
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f"{MODELS}/{name}/glTF-Binary/{name}.glb"); new = [o for o in sc.objects if o not in before]
    flies = [o for o in new if 'firefly' in o.name]; new = [o for o in new if o not in flies]
    for o in flies: o.hide_render = True
    tops = [o for o in new if o.parent is None]; e = bpy.data.objects.new(name, None); sc.collection.objects.link(e)
    for o in tops: o.parent = e
    e.location = loc; e.rotation_euler = (0, 0, rz); e.scale = (scale,) * 3
    return e


MODELS = os.environ.get("MODELS", "/home/claude/work/ext/glTF-Sample-Assets/Models")


def render_setup(spp):
    sc.render.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.adaptive_min_samples = max(8, spp // 4)
    c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.denoising_prefilter = "ACCURATE"; c.use_light_tree = True
    sc.render.use_persistent_data = True; sc.view_settings.view_transform = VIEW; sc.view_settings.look = LOOK; sc.view_settings.exposure = EXPO
    sc.render.image_settings.file_format = "PNG"


VIEW, LOOK = "AgX", "AgX - Medium High Contrast"
EXPO = float(os.environ.get("EXPO", "0.05"))
CAMS = {"living": ((10.2, 1.0, 1.5), (15.6, 3.6, 1.05), 76), "living2": ((15.1, 5.35, 1.5), (10.0, 1.2, 1.15), 76), "kitchen": ((10.0, 5.2, 1.5), (15.2, 9.2, 1.0), 74),
        "primary": ((4.1, 5.75, 1.5), (.5, 2.3, .9), 76), "bath": ((3.75, 7.0, 1.5), (1.9, 9.7, .98), 78), "bed2": ((8.6, 4.45, 1.5), (5.6, 1.9, .92), 78), "foyer": ((10.3, 6.35, 1.5), (7.3, 8.3, 1.25), 72), "balcony": ((9.35, -.75, 1.5), (15.4, -2.9, 1.15), 78),
        "arm": ((14.6, .9, .7), (16.2, 1.1, .3), 40)}


def develop(raw, path):
    """Scene-linear exposure to picture."""
    im = bpy.data.images.load(raw); im.colorspace_settings.name = "Linear Rec.709"; r = sc.render.image_settings; keep = r.file_format; r.file_format = "PNG"; im.save_render(path, scene=sc); r.file_format = keep; bpy.data.images.remove(im)


def shoot(path, p, t=None, fov=70, pano=False, w=800, h=480, raw_too=False):
    raw_too = raw_too or pano
    sc.render.resolution_x, sc.render.resolution_y = w, h; cd = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", cd); o.location = p; sc.collection.objects.link(o); sc.camera = o; cd.clip_end = 30000; cd.clip_start = .02
    if pano:
        cd.type = "PANO"; cd.panorama_type = "EQUIRECTANGULAR"; o.rotation_euler = (math.pi / 2, 0, 0)
    else:
        cd.angle = math.radians(fov); o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    raw = path.replace('.png', '.exr') if raw_too else path
    if raw_too: sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.exr_codec = 'DWAA'
    sc.render.filepath = raw; t0 = time.time(); bpy.ops.render.render(write_still=True)
    if raw_too: develop(raw, path)
    print(os.path.basename(path), round(time.time() - t0), "s", flush=True)
