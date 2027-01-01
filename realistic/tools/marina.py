"""Waterfront city for the photo-real version: glass towers, marina, palms. Everything is modelled here.

Also produces a light stand-in of the same scene (boxes and blobs) on which the website projects the photographs.
"""
import math
import numpy as np
import bpy
from geo import Kit, SCALE, rotz, rotx, roty
import photo as P
from photo import N, srgb, sc, material

PI = math.pi
WATER, QUAY, FAR = -3.2, -66.0, -392.0         # water level, our edge, opposite edge (y)
P.HAZE, P.AIR = (.50, .68, .95), .62


def hz(n, s): return P.hazed(n, s, 500., 9000., P.HAZE, .80)


def cglass(name, tint=(.50, .74, 1., 1), pw=1.5, ph=3.4, blind=.13, base=.36, warm=.0, wob=.012):
    """Coated facade glass. Each pane leans by a hair, so reflections break up the way they do on real towers."""
    n = N(name); g = n.add("NewGeometry"); tc = n.add("TexCoord").outputs["Object"]; s = n.add("SeparateXYZ"); n.link(tc, s.inputs[0]); ns = n.add("SeparateXYZ"); n.link(g.outputs["Normal"], ns.inputs[0])
    side = n.math("GREATER_THAN", n.math("ABSOLUTE", ns.outputs[0]), .7); u = n.math("ADD", n.math("MULTIPLY", s.outputs[1], side), n.math("MULTIPLY", s.outputs[0], n.math("SUBTRACT", 1, side)))
    cb = n.add("CombineXYZ"); n.link(n.math("FLOOR", n.math("DIVIDE", u, pw)), cb.inputs[0]); n.link(n.math("FLOOR", n.math("DIVIDE", s.outputs[2], ph)), cb.inputs[1]); n.link(n.math("MULTIPLY", n.add("ObjectInfo").outputs["Random"], 77.), cb.inputs[2])
    w = n.add("TexWhiteNoise", noise_dimensions="3D"); n.link(cb.outputs[0], w.inputs[0])
    sub = n.add("VectorMath", operation="SUBTRACT"); n.link(w.outputs["Color"], sub.inputs[0]); sub.inputs[1].default_value = (.5, .5, .5); sl = n.add("VectorMath", operation="SCALE"); n.link(sub.outputs[0], sl.inputs[0]); sl.inputs["Scale"].default_value = wob
    ad = n.add("VectorMath", operation="ADD"); n.link(g.outputs["Normal"], ad.inputs[0]); n.link(sl.outputs[0], ad.inputs[1]); nm = n.add("VectorMath", operation="NORMALIZE"); n.link(ad.outputs[0], nm.inputs[0])
    r = w.outputs[0]; fz = n.math("FRACT", n.math("DIVIDE", s.outputs[2], ph)); drop = n.math("GREATER_THAN", fz, n.math("MULTIPLY", r, 3.2))
    c = n.mix(n.math("MULTIPLY", n.math("LESS_THAN", r, blind), drop), n.mix(r, (.010, .022, .040, 1), (.022, .045, .075, 1)), (.20, .21, .22, 1))
    d = n.bsdf(c, .7)
    if warm:
        e = n.add("Emission"); e.inputs[0].default_value = (1, .7, .42, 1); n.link(n.math("MULTIPLY", n.math("GREATER_THAN", r, .72), warm), e.inputs[1]); a = n.add("AddShader"); n.link(d, a.inputs[0]); n.link(e.outputs[0], a.inputs[1]); d = a.outputs[0]
    gl = n.add("BsdfGlossy"); gl.inputs["Roughness"].default_value = .02; gl.inputs[0].default_value = tint; n.link(nm.outputs[0], gl.inputs["Normal"])
    lw = n.add("LayerWeight"); lw.inputs[0].default_value = .5; f = n.math("ADD", base, n.math("MULTIPLY", n.math("POWER", lw.outputs[1], 3.5), 1 - base))
    m = n.add("MixShader"); n.link(f, m.inputs[0]); n.link(d, m.inputs[1]); n.link(gl.outputs[0], m.inputs[2]); return n.done(hz(n, m.outputs[0]))


def wall(name, color, rough=.75, joint=3.4):
    n = N(name); s = n.add("SeparateXYZ"); n.link(n.add("TexCoord").outputs["Object"], s.inputs[0]); c = n.mix(n.ramp(n.noise(.25, 6), .3, .7, 0, .18), srgb(color), (.45, .40, .34, 1), "MULTIPLY")
    streak = n.add("Mapping"); streak.inputs["Scale"].default_value = (.9, .9, .035); n.link(n.pos(), streak.inputs[0]); c = n.mix(n.ramp(n.noise(1.2, 4, streak.outputs[0]), .5, .8, 0, .16), c, (.55, .50, .45, 1), "MULTIPLY")
    return n.done(hz(n, n.bsdf(c, rough, 0, n.bump(n.noise(3, 5), .004, .4))))


def sea(name):
    n = N(name); p = n.pos(); cam = n.add("CameraData").outputs["View Distance"]; mp = n.add("Mapping"); mp.inputs["Scale"].default_value = (1, 1.7, 1); n.link(p, mp.inputs[0])
    h = n.math("ADD", n.math("MULTIPLY", n.noise(.10, 4, mp.outputs[0]), 1.4), n.math("ADD", n.math("MULTIPLY", n.noise(.42, 5, mp.outputs[0]), .55), n.math("MULTIPLY", n.noise(1.9, 4, mp.outputs[0]), .13)))
    b = n.add("Bump"); b.inputs["Distance"].default_value = .62; n.link(n.ramp(cam, 60, 1600, 1., .30), b.inputs["Strength"]); n.link(h, b.inputs["Height"])
    c = n.mix(n.ramp(n.noise(.012, 4), .35, .65), srgb("#0a4650"), srgb("#157277"))
    return n.done(hz(n, n.bsdf(c, n.ramp(cam, 80, 2500, .035, .16), 0, b.outputs[0], Specular_IOR_Level=.5)))


def flat(name, color, rough=.9, bump=.02, scale=2., tint=(.6, .55, .5, 1), amt=.3):
    n = N(name); return n.done(hz(n, n.bsdf(n.mix(n.ramp(n.noise(scale * .2, 6), .3, .7, 0, amt), srgb(color), tint, "MULTIPLY"), rough, 0, n.bump(n.noise(scale, 5), bump, .5))))


P.F.update({
    "g_blue": lambda n: cglass(n), "g_teal": lambda n: cglass(n, (.55, .88, .90, 1), 1.4, 3.6, .10, .36), "g_dark": lambda n: cglass(n, (.50, .62, .78, 1), 1.6, 3.5, .10, .30), "g_beige": lambda n: cglass(n, (.75, .84, .95, 1), 1.2, 3.3, .25, .25, .10),
    "g_home": lambda n: cglass(n, (.46, .72, 1., 1), 1.5, 3.4, .13, .40, .10), "w_white": lambda n: wall(n, "#eceae4"), "w_cream": lambda n: wall(n, "#ddd3c0"), "w_sand": lambda n: wall(n, "#cdbfa6"), "w_grey": lambda n: wall(n, "#a9aeb2"), "w_dark": lambda n: wall(n, "#3a434b", .4),
    "w_wood": lambda n: flat(n, "#a88a68", .7, .004, 9, amt=.4), "railc": lambda n: P.glass(n, .55), "steel": lambda n: P.metal(n, "#b9bec2", .3), "gel": lambda n: P.paint(n, "#f6f6f3", .12, .0001, 5, spec=.6), "navyhull": lambda n: P.paint(n, "#10233f", .1, .0001, 5, spec=.6), "wooddhow": lambda n: P.wood(n, "teak", .35), "blackglass": lambda n: P.paint(n, "#06090c", .05, .0001, 5, spec=.8),
    "pave": lambda n: flat(n, "#c4bfb5", .75, .004, 6), "asphalt": lambda n: flat(n, "#4a4c50", .85, .01, 8), "lawn": lambda n: flat(n, "#5d7a3a", .95, .05, 9, (.80, .80, .45, 1), .6), "quaywall": lambda n: flat(n, "#a9a296", .85, .02, 3), "trunk": lambda n: flat(n, "#85705a", .95, .03, 14), "awning": lambda n: P.fabric(n, "linen"),
    "frond": lambda n: P.leaf(n, "#35601f", "#6f8f35"), "paint_w": lambda n: flat(n, "#f2f0ea", .6, .001, 5, amt=.05), "car": lambda n: P.paint(n, "#d9dcde", .12, .0001, 5, spec=.7), "car2": lambda n: P.paint(n, "#20262d", .12, .0001, 5, spec=.7), "car3": lambda n: P.paint(n, "#8c2320", .12, .0001, 5, spec=.7), "aqua": lambda n: P.water(n, "#19a9b5", .05, 2.5),
})

STAND = []          # stand-in geometry: (vertices, faces)


def boxes(k, B, mat, **kw):
    """Many axis aligned boxes in one go: rows of x0 y0 z0 x1 y1 z1."""
    B = np.asarray(B, float).reshape(-1, 6)
    if not len(B): return
    x0, y0, z0, x1, y1, z1 = B.T; V = np.stack([np.stack(c, -1) for c in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))], 1).reshape(-1, 3)
    q = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)]); k.put(V, (q[None] + np.arange(len(B))[:, None, None] * 8).reshape(-1, 4), mat, uv=np.zeros((len(V), 2)), **kw)


def hollow(k, x0, y0, x1, y1, z0, z1, t, mat):
    boxes(k, [(x0, y0, z0, x1, y0 + t, z1), (x0, y1 - t, z0, x1, y1, z1), (x0, y0 + t, z0, x0 + t, y1 - t, z1), (x1 - t, y0 + t, z0, x1, y1 - t, z1)], mat)


# ------------------------------------------------------------------ towers. All stand on z = 0, centred, about real size
def curtain_tower(k, w, d, floors, glass, white, fin=3.0, fh=3.7, crown=8, fins=True, band=.55):
    H = floors * fh; x, y = w / 2, d / 2; boxes(k, [(-x, -y, 0, x, y, H)], glass)
    boxes(k, [(-x - .18, -y - .18, i * fh, x + .18, y + .18, i * fh + band) for i in range(floors + 1)], white)
    m = []
    for a in np.arange(-x + 1.5, x - .1, 1.5): m += [(a - .035, -y - .07, 0, a + .035, -y, H), (a - .035, y, 0, a + .035, y + .07, H)]
    for a in np.arange(-y + 1.5, y - .1, 1.5): m += [(-x - .07, a - .035, 0, -x, a + .035, H), (x, a - .035, 0, x + .07, a + .035, H)]
    boxes(k, m, "steel")
    if fins:
        f = []; nx, ny = max(2, round(w / fin / 2)), max(2, round(d / fin / 2))
        for a in np.linspace(-x, x, nx + 1): f += [(a - .22, -y - .75, 0, a + .22, -y, H + crown * .5), (a - .22, y, 0, a + .22, y + .75, H + crown * .5)]
        for a in np.linspace(-y, y, ny + 1): f += [(-x - .75, a - .22, 0, -x, a + .22, H + crown * .5), (x, a - .22, 0, x + .75, a + .22, H + crown * .5)]
        boxes(k, f, white)
    hollow(k, -x - .2, -y - .2, x + .2, y + .2, H, H + 1.4, .3, white); boxes(k, [(-x * .55, -y * .55, H, x * .55, y * .55, H + crown)], glass); hollow(k, -x * .6, -y * .6, x * .6, y * .6, H + crown - 1, H + crown + .6, .4, white); boxes(k, [(-.18, -.18, H + crown, .18, .18, H + crown * 2.6)], "steel")
    # thin things on the roof, only for the stand-in: mast and fin tips against the sky
    k.extra = [(-.25, -.25, H + crown, .25, .25, H + crown * 2.6)] + ([(b[0], b[1], H + 1, b[3], b[4], b[5]) for b in f] if fins else [])
    return [(-x, -y, 0, x, y, H + 1), (-x * .6, -y * .6, H, x * .6, y * .6, H + crown)]


def balcony_tower(k, w, d, floors, glass, white, fh=3.4, bays=4, crown=7):
    H = floors * fh; x, y = w / 2, d / 2; boxes(k, [(-x, -y, 0, x, y, H)], glass); S, R, L, D = [], [], [], []; b = w / bays; e = d / max(2, round(d / b))
    for i in range(1, floors + 1):
        z = i * fh; S.append((-x - .1, -y - .1, z - .35, x + .1, y + .1, z))
        for j in range(bays):
            a = -x + j * b
            if (j % 2 == 0) or i % 9 == 0:
                for s in (-1, 1): S.append((a + .3, min(s * y, s * (y + 1.7)), z - .24, a + b - .3, max(s * y, s * (y + 1.7)), z)); R.append((a + .3, s * (y + 1.66) - .02, z, a + b - .3, s * (y + 1.66) + .02, z + 1.05)); L.append((a + .3, s * (y + 1.66) - .035, z + 1.05, a + b - .3, s * (y + 1.66) + .035, z + 1.12))
        for j in range(int(round(d / e))):
            a = -y + j * e
            if j % 2 == 0:
                for s in (-1, 1): S.append((min(s * x, s * (x + 1.6)), a + .3, z - .24, max(s * x, s * (x + 1.6)), a + e - .3, z)); R.append((s * (x + 1.56) - .02, a + .3, z, s * (x + 1.56) + .02, a + e - .3, z + 1.05))
    boxes(k, S, white); boxes(k, R, "railc"); boxes(k, L, "steel")
    for j in range(bays + 1): a = -x + j * b; D += [(a - .32, -y - .5, 0, a + .32, -y + .1, H + 2), (a - .32, y - .1, 0, a + .32, y + .5, H + 2)]
    for j in range(int(round(d / e)) + 1): a = -y + j * e; D += [(-x - .5, a - .3, 0, -x + .1, a + .3, H + 2), (x - .1, a - .3, 0, x + .5, a + .3, H + 2)]
    boxes(k, D, white); hollow(k, -x - .4, -y - .4, x + .4, y + .4, H, H + 1.6, .3, white); boxes(k, [(-x * .5, -y * .5, H, x * .5, y * .5, H + crown)], white); boxes(k, [(-x * .5 - .05, -y * .4, H + 1.5, x * .5 + .05, y * .4, H + crown - 1)], glass)
    return [(-x - .6, -y - .6, 0, x + .6, y + .6, H + 1.6), (-x * .5, -y * .5, H, x * .5, y * .5, H + crown)]


def stone_tower(k, w, d, floors, white, fh=3.3, steps=3):
    """Residential tower with punched windows, bay projections and a stepped top."""
    out, z0 = [], 0; k_fl = [int(floors * .80), int(floors * .13), floors - int(floors * .80) - int(floors * .13)][:steps]; sc_ = [1, .88, .66]; W_, F_, G_ = [], [], []
    for q, fl in enumerate(k_fl):
        x, y = w / 2 * sc_[q], d / 2 * sc_[q]; H = fl * fh; G_.append((-x + .35, -y + .35, z0, x - .35, y - .35, z0 + H)); out.append((-x, -y, z0, x, y, z0 + H + 1))
        for ax, L, half in ((0, x, y), (1, y, x)):
            nb = max(3, int(round(2 * L / 3.3))); p = 2 * L / nb
            for s in (-1, 1):
                def bx(a0, a1, z, zz, dep=.38, off=0.): lo, hi = sorted((s * (half + off), s * (half + off - dep))); return (a0, lo, z, a1, hi, zz) if ax == 0 else (lo, a0, z, hi, a1, zz)
                for i in range(nb + 1): a = -L + i * p; W_.append(bx(max(a - .62, -L), min(a + .62, L), z0, z0 + H, .38, .12 if i % 3 == 0 else 0))
                for f in range(fl + 1): z = z0 + f * fh; W_.append(bx(-L, L, z - .55, z + .5))
                for f in range(fl):
                    z = z0 + f * fh
                    for i in range(nb):
                        a = -L + (i + .5) * p; F_.append(bx(a - .03, a + .03, z + .5, z + fh - .55, .30, -.06))
                        if i % 3 == 1: W_.append(bx(a - p * .46, a + p * .46, z + .02, z + .2, 1.1, 1.1)); F_.append(bx(a - p * .46, a + p * .46, z + 1.1, z + 1.16, .05, 1.1)); F_ += [bx(b - .02, b + .02, z + .2, z + 1.1, .04, 1.1) for b in np.linspace(a - p * .44, a + p * .44, 7)]
        z0 += H; W_ += [(-x - .3, -y - .3, z0 - .2, x + .3, -y + .2, z0 + 1.2), (-x - .3, y - .2, z0 - .2, x + .3, y + .3, z0 + 1.2), (-x - .3, -y, z0 - .2, -x + .2, y, z0 + 1.2), (x - .2, -y, z0 - .2, x + .3, y, z0 + 1.2)]; W_.append((-x, -y, z0 - .2, x, y, z0 + .1))
    boxes(k, W_, white); boxes(k, G_, "g_beige"); boxes(k, F_, "w_dark"); x, y = w * .13, d * .13; boxes(k, [(-x, -y, z0, x, y, z0 + 6)], white); return out


def podium(k, w, d, h=11):
    x, y = w / 2, d / 2; boxes(k, [(-x, -y, 0, x, y, h)], "g_dark"); boxes(k, [(-x - 1.4, -y - 1.4, z, x + 1.4, y + 1.4, z + .8) for z in (4.6, 8.2, h)], "w_white"); boxes(k, [(a - .2, -y - 1.2, 0, a + .2, -y - .8, h) for a in np.linspace(-x, x, max(3, int(w / 6)))], "w_white"); return [(-x - 1.2, -y - 1.2, 0, x + 1.2, y + 1.2, h + .8)]


def yacht(k, L=22., hull="gel"):
    """Hull lofted from sections, three deck levels, dark windows."""
    n = 26; t = np.linspace(0, 1, n); half = L * .115 * np.clip(1 - (np.clip(t - .45, 0, 1) / .55) ** 2.3, 0, 1) ** .8 + .001; x = (t - .5) * L; sheer = 1.5 + .95 * t ** 2; S = []
    for i in range(n): S.append([(x[i], 0, -.6), (x[i] * .985, half[i] * .72, -.1), (x[i], half[i] * .95, .7), (x[i] + .35 * t[i], half[i], sheer[i])])
    S = np.array(S); m = 4
    for s in (1, -1):
        V = S.reshape(-1, 3) * (1, s, 1); F = [(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n - 1) for j in range(m - 1)]; F = F if s < 0 else [f[::-1] for f in F]; k.put(V, F[::-1], hull, uv=np.zeros((len(V), 2)))
    d = [(tuple(S[i, 3]), tuple(S[i + 1, 3]), (S[i + 1, 3][0], -S[i + 1, 3][1], S[i + 1, 3][2]), (S[i, 3][0], -S[i, 3][1], S[i, 3][2])) for i in range(n - 1)]
    for q in d: k.put([q[3], q[2], q[1], q[0]], [(0, 1, 2, 3)], "w_wood", uv=np.zeros((4, 2)))
    k.put([(-L / 2, half[0], 1.5), (-L / 2, -half[0], 1.5), (-L / 2, -half[0] * .72, -.1), (-L / 2, half[0] * .72, -.1)], [(0, 1, 2, 3)], hull, uv=np.zeros((4, 2)))
    b = L * .1; k.rbox(L * .52, b * 1.75, 1.0, "gel", r=.4, seg=3, loc=(-L * .05, 0, 1.6)); k.rbox(L * .50, b * 1.78, .75, "blackglass", r=.2, loc=(-L * .05, 0, 2.05)); k.rbox(L * .50, b * 1.85, .22, "gel", r=.1, loc=(-L * .07, 0, 2.8)); k.rbox(L * .30, b * 1.45, .95, "blackglass", r=.3, seg=3, loc=(-L * .05, 0, 3.0)); k.rbox(L * .36, b * 1.6, .2, "gel", r=.09, loc=(-L * .08, 0, 3.95)); k.cyl(.07, 2.2, "steel", loc=(-L * .1, 0, 4.1), n=8); k.rbox(.3, 1.8, .2, "gel", r=.05, loc=(-L * .1, 0, 5.2))
    for s in (-1, 1): k.tube([(x[i] + .3 * t[i], s * half[i] * .95, sheer[i] + .75) for i in range(9, n - 1)], .025, "steel", n=5)
    return [(-L / 2 - .4, -L * .125, -1.5, L * .47, L * .125, 2.2), (L * .47, -L * .04, -1.5, L * .53, L * .04, 2.7), (-L * .3, -L * .09, 2, L * .2, L * .09, 4.2)]


def palm(k, h=9., seed=1):
    g = np.random.default_rng(seed); t = np.linspace(0, 1, 9); lean = .5 * g.normal(); P_ = np.stack([lean * t ** 2, .3 * g.normal() * t ** 2, h * t], -1); k.tube(P_, np.linspace(.26, .16, 9) + .02 * (np.arange(9) % 2), "trunk", n=9); top = P_[-1]; k.sphere(.42, "trunk", loc=top, n=8)
    for i in range(30):
        a = i * 2.4 + g.random() * .4; up = .95 - 1.25 * (i / 30) + .1 * g.normal(); L = 3.1 + .7 * g.random(); s = np.linspace(0, 1, 12); r = L * (s - .16 * s ** 2) * math.cos(up * .8); z = L * (math.sin(up) * s - (.62 + .25 * (i / 30)) * s ** 2); R = np.stack([math.cos(a) * r, math.sin(a) * r, z], -1) + top; k.tube(R, np.linspace(.035, .008, 12), "frond", n=4)
        sd = np.array([-math.sin(a), math.cos(a), 0]); fw = np.array([math.cos(a), math.sin(a), 0]); V, F = [], []
        for j in np.linspace(.12, 1, 34):
            p = np.array([np.interp(j, s, R[:, c]) for c in range(3)]); l = .85 * math.sin(PI * min(1, .14 + j * .86)) ** .7 + .06
            for sg in (-1, 1): q = p + sd * sg * l * .78 + fw * l * .5 + np.array([0, 0, -l * .42]); w = fw * .045; b = len(V); V += [p - w, p + w, q + w * .2, q - w * .2]; F.append((b, b + 1, b + 2, b + 3))
        k.put(np.array(V), F, "frond", uv=np.tile([(0, 0), (1, 0), (1, 1), (0, 1)], (len(F), 1)))
    return [(-1.9, -1.9, h - 1.2, 1.9, 1.9, h + 1.4), (-.22, -.22, 0, .22, .22, h - 1.2)]


def car(k, m):
    k.rbox(4.4, 1.8, .75, m, r=.25, seg=3, loc=(0, 0, .3)); k.rbox(2.4, 1.6, .6, "blackglass", r=.25, seg=3, loc=(-.2, 0, .95)); k.rbox(1.6, 1.5, .08, m, r=.03, loc=(-.25, 0, 1.52))
    for x in (-1.35, 1.35):
        for y in (-.8, .8): k.cyl(.34, .22, "w_dark", loc=(x, y + .11, .34), R=rotx(PI / 2), n=16)
    return []


# ------------------------------------------------------------------ placing
def solid(b):
    STAND.append((np.array([(b[i], b[j], b[l]) for l in (2, 5) for i, j in ((0, 1), (3, 1), (3, 4), (0, 4))], float), [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]))


EXTRA = {}


def proto(name, fn, *a, **kw):
    k = Kit(); k.room = "m"; k.atlas = name; box = fn(k, *a, **kw); EXTRA[name] = getattr(k, "extra", []); o = k.build(name, material); me = o.data; me["proto"] = name; bpy.data.objects.remove(o); return me, np.array(box, float).reshape(-1, 6)


def place(p, x, y, z=0, rz=0., s=1., sz=None, stand=True):
    me, box = p; o = bpy.data.objects.new(me.name, me); o.location = (x, y, z); o.rotation_euler = (0, 0, rz); o.scale = (s, s, sz or s); sc.collection.objects.link(o)
    if stand:
        R = rotz(rz)
        name = me.get("proto", "tree"); round_ = [b for i, b in enumerate(box) if name == "tree" or name.startswith("pm") and i == 0]
        for b in round_:
            # leaves: a rounded lump instead of a box
            c, h = (b[:3] + b[3:]) / 2, (b[3:] - b[:3]) / 2 * 1.06; V = np.array([c + h * (math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)) for e in np.linspace(-PI / 2, PI / 2, 5) for a in np.arange(8) * PI / 4]) * (s, s, sz or s) @ R.T + (x, y, z); STAND.append((V, [(j * 8 + i, j * 8 + (i + 1) % 8, j * 8 + 8 + (i + 1) % 8, j * 8 + 8 + i) for j in range(4) for i in range(8)]))
        for b in [*(b for b in box if not any(b is q for q in round_)), *EXTRA.get(name, [])]: V = np.array([(b[i], b[j], b[l]) for l in (2, 5) for i, j in ((0, 1), (3, 1), (3, 4), (0, 4))]) * (s, s, sz or s) @ R.T + (x, y, z); STAND.append((V, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]))


def quad(name, pts, mat, stand=True):
    me = bpy.data.meshes.new(name); me.from_pydata(pts, [], [tuple(range(len(pts)))]); me.materials.append(material(mat)); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if stand: STAND.append((np.array(pts, float), [tuple(range(len(pts)))]))


def rect(name, x0, y0, x1, y1, z, mat): quad(name, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat)


def city(plot=True):
    """plot=False leaves out our own bank, for photographs taken from inside the home."""
    g = np.random.default_rng(21)
    T = [proto("t0", curtain_tower, 26, 26, 46, "g_blue", "w_white"), proto("t1", curtain_tower, 32, 22, 38, "g_teal", "w_white", 4.5, 3.8, 10), proto("t2", balcony_tower, 30, 24, 52, "g_blue", "w_white"), proto("t3", balcony_tower, 26, 26, 40, "g_dark", "w_grey", 3.4, 4, 9),
         proto("t4", stone_tower, 30, 26, 42, "w_cream"), proto("t5", stone_tower, 26, 24, 34, "w_sand"), proto("t6", stone_tower, 34, 24, 26, "w_cream", 3.3, 2), proto("t7", curtain_tower, 24, 24, 58, "g_dark", "w_grey", 3.0, 3.7, 14, True, .4), proto("t8", balcony_tower, 40, 20, 24, "g_blue", "w_white", 3.4, 6)]
    PD = [proto("pd", podium, 62, 34), proto("pd2", podium, 48, 40, 15)]; Y = [proto("y0", yacht, 24), proto("y1", yacht, 34, "navyhull"), proto("y2", yacht, 15), proto("y3", yacht, 28, "gel")]; PM = [proto(f"pm{i}", palm, h, i) for i, h in ((1, 9), (2, 10.5), (3, 7.8))]; CR = [proto(f"c{i}", car, m) for i, m in enumerate(("car", "car2", "car3", "car"))]
    tr = [(P.tree_mesh(s, 4200), np.array([(-2.4, -2.4, 3.2, 2.4, 2.4, 7.2)])) for s in (1, 2)]
    quad("sea", [(-9000, FAR, WATER), (9000, FAR, WATER), (9000, QUAY + .2, WATER), (-9000, QUAY + .2, WATER)], "sea_")
    # opposite bank: promenade, podiums, towers in two rows, then the city behind
    rect("fp", -9000, FAR - 26, 9000, FAR, 0, "pave"); quad("fq", [(-9000, FAR, WATER - 1), (9000, FAR, WATER - 1), (9000, FAR, 0), (-9000, FAR, 0)][::-1], "quaywall"); rect("fl", -9000, FAR - 9000, 9000, FAR - 26, -.02, "asphalt")
    x = -1500.; i = 0
    while x < 1500:
        w = 54 + g.random() * 26; q = int(g.integers(len(T))); place(PD[i % 2], x, FAR - 52, 0, 0, w / 62)
        if g.random() > .13: place(T[(i * 5 + q) % 9], x + g.normal() * 4, FAR - 54 - g.random() * 8, 0, (g.random() - .5) * .5 + (g.random() > .5) * PI / 2, .92 + g.random() * .25, .62 + g.random() * .72)
        x += w + 14 + g.random() * 16; i += 1
    for r in range(5):
        for j in range(34): place(T[int(g.integers(9))], (j - 16.5) * 92 + g.normal() * 22, FAR - 150 - r * 105 + g.normal() * 16, 0, g.random() * 3, .95 + g.random() * .3, (.45 + .75 * g.random()) * (1 + .5 * math.exp(-((j - 20) / 5) ** 2)))
    for j in range(150): place(PM[j % 3], (j - 75) * 13 + g.random() * 2, FAR - 7 + (j % 2) * -9, 0, g.random() * 6, .9 + g.random() * .3, stand=False)
    # boats on the far side and out on the water
    for j in range(46):
        if g.random() < .8: place(Y[int(g.integers(4))], (j - 23) * 15 + g.normal() * 2, FAR + 17, WATER, PI / 2 + g.normal() * .02, .9 + g.random() * .3)
    for bx, by, a, q, s in ((-120, -190, .1, 0, 1.2), (96, -250, 3.3, 3, 1.1), (250, -170, .3, 1, 1.0), (-300, -260, 2.9, 2, 1.3), (30, -140, 3.0, 2, 1.1)): place(Y[q], bx, by, WATER, a, s)
    if not plot: return
    # our bank
    G = 130; rect("n1", -9000, QUAY, -G, QUAY + 24, 0, "pave"); rect("n2", G, QUAY, 9000, QUAY + 24, 0, "pave"); quad("nq", [(-9000, QUAY, WATER - 1), (9000, QUAY, WATER - 1), (9000, QUAY, 0), (-9000, QUAY, 0)], "quaywall"); rect("np", -G, QUAY, G, QUAY + 28, .0, "pave")
    rect("n3", -9000, QUAY + 24, -G, 9000, -.03, "asphalt"); rect("n4", G, QUAY + 24, 9000, 9000, -.03, "asphalt"); rect("n5", -G, 74, G, 9000, -.03, "asphalt"); [rect("pv2", -2600, 104 + r * 66, 2600, 140 + r * 66, .0, "pave") for r in range(9)]; rect("lawn", -G, QUAY + 28, G, 74, -.01, "lawn")
    for a, b, c, d in ((-46, QUAY + 27, 46, 26), (-G, -8, G, -2), (-G, 30, G, 44)): rect("pv", a, b, c, d, .015 if c < 100 else .01, "pave")
    for i in range(-30, 31): rect("ln", i * 7, 79.9, i * 7 + 3, 80.1, .0, "paint_w")
    for s in (-1, 1):
        x = s * 172.; i = 0
        while abs(x) < 1500:
            place(PD[i % 2], x, 6 + g.random() * 8, 0, 0, .95 + g.random() * .2); q = int(g.integers(9)); place(T[q], x + g.normal() * 4, 10 + g.random() * 8, 0, g.random() * .5 + (g.random() > .5) * PI / 2, .95 + g.random() * .2, (72 + g.random() * 34 + min(60, abs(x) * .05)) / (T[q][1][:, 5].max())); x += s * (84 + g.random() * 20); i += 1
    for r in range(7):
        for j in range(30): place(T[int(g.integers(9))], (j - 14.5) * 96 + g.normal() * 20, 150 + r * 105 + g.normal() * 16, 0, g.random() * 3, .95 + g.random() * .3, .30 + .55 * g.random())
    for j in range(170): place(PM[j % 3], (j - 85) * 11 + g.random(), QUAY + 6 + (j % 2) * 9, 0, g.random() * 6, .9 + g.random() * .35, stand=abs(j - 85) < 40)
    for s in (-1, 1):
        for j in range(8): place(PM[j % 3], s * (24 + (j % 2) * 7), QUAY + 30 + j * 9, 0, g.random() * 6, 1.05)
    n = 0
    while n < 230:
        x, y = (g.random() - .5) * 252, -34 + g.random() * 106
        if abs(x) < 50 and y < 30 or -11 < y < 1 or 27 < y < 47: continue
        place(tr[n % 2], x, y, 0, g.random() * 6, .6 + g.random() * .5, stand=True); n += 1
    for j in range(300): x, y = (g.random() - .5) * 1900, 62 + g.random() * 40; abs(y - 82) > 9 and place(tr[j % 2], x, y, 0, g.random() * 6, .7 + g.random() * .5, stand=False)
    for j in range(60): s = 1 if j % 2 else -1; place(CR[j % 4], (g.random() - .5) * 700, 80 + s * (2.2 + 3.4 * (j % 3 == 0)), 0, 0 if s > 0 else PI, stand=False)
    # low blocks, courtyards and greenery that fill the streets behind
    MR = [proto("mr0", stone_tower, 34, 20, 7, "w_cream", 3.3, 1), proto("mr1", balcony_tower, 36, 18, 6, "g_blue", "w_white", 3.4, 6, 2), proto("mr2", stone_tower, 24, 24, 9, "w_sand", 3.3, 1), proto("mr3", podium, 40, 26, 14)]
    for r in range(9):
        for j in range(44): place(MR[int(g.integers(4))], (j - 21.5) * 58 + g.normal() * 8, 112 + r * 66 + g.normal() * 9, 0, (g.random() > .5) * PI / 2, .85 + g.random() * .35)
    rect("green", -2200, 92, 2200, 101, .0, "lawn")
    for j in range(2600): x, y = (g.random() - .5) * 2600, 92 + g.random() ** 1.3 * 620; place(tr[j % 2], x, y, 0, g.random() * 6, .8 + g.random() * .7, stand=False)
    # pontoons with yachts in front of the tower
    k = Kit(); k.room = "m"; k.atlas = "pier"; B = [(-118, QUAY - 9, WATER + .5, 118, QUAY - 6.4, WATER + .9)]
    for i in range(-7, 8): B.append((i * 16 - .8, QUAY - 40, WATER + .5, i * 16 + .8, QUAY - 9, WATER + .9)) if i % 2 else None
    boxes(k, B, "w_wood"); boxes(k, [(x_, QUAY - 9.2 - (i % 2) * 30, WATER, x_ + .3, QUAY - 8.9 - (i % 2) * 30, 1.4) for i, x_ in enumerate(np.arange(-112, 116, 8))], "w_white"); k.build("pier", material)
    for b in B: STAND.append((np.array([(b[0], b[1], b[5]), (b[3], b[1], b[5]), (b[3], b[4], b[5]), (b[0], b[4], b[5])]), [(0, 1, 2, 3)]))
    for i in range(-7, 8):
        for q, yy in enumerate((-19, -33)):
            for sg in (-1, 1):
                if i % 2 and g.random() < .86: place(Y[int(g.integers(4)) if q else int(g.choice([0, 2, 3]))], i * 16 + sg * 7.2, QUAY + yy + g.normal(), WATER, (PI / 2 if sg > 0 else -PI / 2) + g.normal() * .02, .62 + g.random() * .22)
    for i, x in enumerate(np.arange(-112, 116, 8)): y = QUAY - 9.2 - (i % 2) * 30; solid((x, y, WATER, x + .3, y + .3, 1.4))
    # lamps, benches, umbrellas on the promenade
    k = Kit(); k.room = "m"; k.atlas = "st"
    for i in range(-20, 21): x = i * 9.; solid((x - .1, QUAY + 1.5, 0, x + .1, QUAY + 1.7, 5.1)); k.cyl(.07, 5, "w_dark", loc=(x, QUAY + 1.6, 0), n=8); k.rbox(.9, .3, .12, "w_white", r=.04, loc=(x, QUAY + 1.9, 5)); boxes(k, [(x + 3, QUAY + 2.2, .4, x + 5, QUAY + 2.8, .5)], "w_wood")
    for i in range(-5, 6):
        for y in (QUAY + 24, QUAY + 29): x = i * 6.4; solid((x - 1.7, y - 1.7, 2.3, x + 1.7, y + 1.7, 2.7)); k.cyl(.04, 2.6, "w_wood", loc=(x, y, 0), n=6); k.lathe([(2.1, 2.3), (0, 3.0)], "awning", loc=(x, y, 0), n=8); k.lathe([(0, 2.98), (2.1, 2.28)], "awning", loc=(x, y, 0), n=8); k.cyl(.5, .74, "w_wood", loc=(x + .1, y, 0), n=12)
    k.tube([(x, QUAY + .5, 1.05) for x in np.linspace(-130, 130, 40)], .035, "steel", n=6); boxes(k, [(x, QUAY + .47, 0, x + .05, QUAY + .53, 1.05) for x in np.arange(-130, 130, 1.6)], "steel"); k.build("st", material)


P.F["sea_"] = sea


# ------------------------------------------------------------------ our tower. B home at x 1..18, mirrored for A
FH, BASE, FLOORS = 3.4, 13.6, 32


def our_floor(k):
    """One home of one floor: glass line, deep balcony with glass rail, white slab, bronze fins."""
    r = 2.2; arc = [(17.5 - r + r * math.sin(a), -2.75 + r - r * math.cos(a)) for a in np.linspace(0, PI / 2, 12)]; pts = [(-1., -2.75)] + arc + [(17.5, 10.6), (-1., 10.6)]; n = len(pts); z0, z1 = -.34, .02
    for i in range(n - 1): a, b = pts[i], pts[i + 1]; k.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), "w_white")
    c = (8, 4.)
    for z, m, fl in ((z1 - .01, "deck", 0), (z0, "soffit", 1)):
        for i in range(n): q = [(*c, z), (*pts[i], z), (*pts[(i + 1) % n], z)]; k.put(q[::-1] if fl else q, [(0, 1, 2)], m)
    rail = [(x * .994 if x > 0 else x, y * .985) for x, y in [(-.6, -2.75)] + arc + [(17.5, 2.2)]]
    for a, b in zip(rail[:-1], rail[1:]): k.quad((*a, .02), (*b, .02), (*b, 1.08), (*a, 1.08), "railc")
    k.tube([(x, y, 1.1) for x, y in rail], .03, "steel", n=6)
    k.box(-1, .0, 0, 17.2, 10.4, FH - .36, "g_home", skip="bt"); m = [(x - .045, -.09, 0, x + .045, 0, FH - .36) for x in (-.2, 1.65, 3.15, 4.65, 6.4, 7.8, 9.3, 11.4, 13.2, 15.0, 16.8)] + [(17.2, y - .045, 0, 17.29, y + .045, FH - .36) for y in np.arange(1.5, 10.3, 1.5)] + [(x - .045, 10.4, 0, x + .045, 10.49, FH - .36) for x in np.arange(-.5, 17.2, 1.5)]; boxes(k, m, "w_dark")
    boxes(k, [(4.6, -.35, 0, 5.15, .02, FH - .36), (9.05, -.35, 0, 9.65, .02, FH - .36), (-1, -2.6, 0, -.55, .05, FH - .36)], "w_white"); boxes(k, [(17.18, -.3, 0, 17.55, .5, FH - .36), (17.18, 5, 0, 17.6, 6.4, FH - .36), (17.18, 9.9, 0, 17.55, 10.75, FH - .36)], "w_white")
    boxes(k, [(.3, -2.3, 0, 2.4, -1.95, .45), (10., -2.3, 0, 11.4, -1.95, .45)], "w_white"); g = np.random.default_rng(4)
    for x0, x1 in ((.3, 2.4), (10., 11.4)):
        for i in range(int((x1 - x0) / .22)): k.sphere(.2 + .1 * g.random(), "leafy", loc=(x0 + .1 + i * .22, -2.12, .55 + .1 * g.random()), n=7)


def our_tower():
    k = Kit(); k.room = "m"; k.atlas = "f"; our_floor(k); o = k.build("f", material); me = o.data; bpy.data.objects.remove(o)
    for f in range(FLOORS):
        for s in (1, -1): q = bpy.data.objects.new("f", me); q.location = (s, 0, BASE + f * FH); q.scale = (s, 1, 1); sc.collection.objects.link(q)
    top = BASE + FLOORS * FH; k = Kit(); k.room = "m"; k.atlas = "o"
    boxes(k, [(-.5, -2.95, BASE - .4, .5, -2.2, top + 9), (-8.4, 10.4, 0, 8.4, 16.8, top + 6.5)], "w_white"); boxes(k, [(-7.6, 16.8, i * FH + .5, 7.6, 16.86, i * FH + 3.) for i in range(int(top / FH) + 1)], "g_blue"); boxes(k, [(s * 8.4 - .06, 11.2, 4, s * 8.4 + .06, 16., top + 4) for s in (-1, 1)], "g_blue")
    # crown: glass screen between white blades, pool deck
    boxes(k, [(-18.5, -2.75, top - .34, 18.5, 10.6, top + .05)], "w_white"); boxes(k, [(-17.6, -2.5, top + .05, 17.6, 10.3, top + .1)], "deck")
    for a, b, c, d in ((-18.4, -2.7, 18.4, -2.5), (-18.4, 10.35, 18.4, 10.55), (-18.4, -2.5, -18.2, 10.35), (18.2, -2.5, 18.4, 10.35)): boxes(k, [(a, b, top, c, d, top + 5.2)], "railc"); boxes(k, [(a - .1, b - .1, top + 5.2, c + .1, d + .1, top + 5.9)], "w_white")
    boxes(k, [(x - .16, y - .25, top, x + .16, y + .25, top + 6.4) for x in np.linspace(-18.3, 18.3, 13) for y in (-2.6, 10.45)], "w_white"); boxes(k, [(-14, 1.5, top, -4, 5.5, top + .5)], "w_white"); boxes(k, [(-13.7, 1.8, top + .5, -4.3, 5.2, top + .53)], "aqua")
    for x in (6, 10, 14): k.lathe([(2., 2.4), (0, 3.1)], "awning", loc=(x, 3.5, top), n=8); k.cyl(.05, 2.7, "steel", loc=(x, 3.5, top), n=6)
    # podium: three glazed storeys, white ribbons, timber soffits, colonnade
    boxes(k, [(-24, -5, 0, 24, 19, BASE - 1.1)], "g_blue"); boxes(k, [(-26.5, -8.2, z, 26.5, 21, z + .75) for z in (4.5, 8.6)] + [(-27.2, -9, BASE - 1.35, 27.2, 21.6, BASE - .4)], "w_white"); boxes(k, [(-26.3, -8, z - .06, 26.3, 20.8, z) for z in (4.5, 8.6, BASE - 1.35)], "soffit")
    boxes(k, [(x - .3, -8.1, 0, x + .3, -7.5, BASE - 1.3) for x in np.linspace(-26, 26, 14)], "w_white"); boxes(k, [(x - .04, -5.12, 0, x + .04, -5, BASE - 1.3) for x in np.arange(-24, 24.1, 1.5)], "w_dark"); boxes(k, [(-26.4, -8.05, z + .75, 26.4, -8.0, z + 1.8) for z in (4.5, 8.6)], "railc")
    boxes(k, [(-6, -14, 4.1, 6, -7.8, 4.5)], "w_white"); boxes(k, [(-5.8, -13.8, 4.04, 5.8, -8, 4.1)], "soffit"); boxes(k, [(s * 5.4 - .12, -13.4, 0, s * 5.4 + .12, -13.1, 4.1) for s in (-1, 1)], "steel")
    g = np.random.default_rng(3)
    for x in np.arange(-26, 26, .8): k.sphere(.45 + .25 * g.random(), "leafy", loc=(x, -8.1 + g.random() * .5, BASE - .2), n=8)
    # reflecting pools and planting on the arrival axis
    for s in (-1, 1): boxes(k, [(min(s * 9, s * 24), -32, 0, max(s * 9, s * 24), -17, .45)], "w_white"); boxes(k, [(min(s * 9.4, s * 23.6), -31.6, .45, max(s * 9.4, s * 23.6), -17.4, .47)], "aqua")
    k.build("o", material)
    S = [(-18.6, -2.8, BASE - .4, 18.6, 10.7, top + 5.5), (-8.4, 10.4, 0, 8.4, 16.8, top + 6.5), (-26.5, -8.2, 0, 26.5, 21, BASE - .4), (-6, -14, 4, 6, -8, 4.5)]
    # stand-in with real balconies, so that the projected photographs line up while turning
    for f in range(FLOORS):
        z = BASE + f * FH; S += [(-18.5, -2.75, z - .34, 18.5, 10.6, z + .02)]
    S[0] = (-18.2, 0, BASE - .4, 18.2, 10.4, top); S += [(-.5, -2.95, BASE, .5, 0, top + 9), (-18.5, -2.7, top, 18.5, 10.55, top + 5.8)]
    for b in S: V = np.array([(b[i], b[j], b[l]) for l in (2, 5) for i, j in ((0, 1), (3, 1), (3, 4), (0, 4))]); STAND.append((V, [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]))


def day_sky():
    """Clear morning: deep blue above, paler at the horizon, crisp sun from the river side."""
    P.SUN_EL, P.SUN_AZ = 27.0, 34.0; P.SKY, P.SUN = .125, 11.5
    P.sky(); w = sc.world.node_tree
    s = [n for n in w.nodes if n.type == "TEX_SKY"][0]; s.sun_elevation = math.radians(P.SUN_EL); s.sun_rotation = math.radians(180 + P.SUN_AZ); s.aerosol_density = .5; s.air_density = 1.0; s.ozone_density = 3.2
    for n in w.nodes:
        if n.type == "MIX": n.inputs[7].default_value = (7.5, 8., 8.6, 1)
        if n.type == "MAP_RANGE": n.inputs[1].default_value = .60; n.inputs[2].default_value = .86; n.inputs[4].default_value = .30
    bpy.data.lights["sun"].color = (1, .885, .73)
