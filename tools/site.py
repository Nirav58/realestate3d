"""The tower and its riverfront plot. Baked the same way as the home.

  python tools/site.py bake <texdir> <outdir> <size> <spp>

Metres; the glass line of the tower is y = 0, the river lies towards -y.
Homes: B occupies x 1..18, A is its mirror image.
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from geo import Kit, SCALE, rotz, rotx, roty

mode, TEX, OUT, SIZE, SPP = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
os.makedirs(OUT, exist_ok=True)
PI = math.pi
FH, BASE, FLOORS = 3.4, 8.6, 32
TOP = BASE + FLOORS * FH
SCALE.update(stone=4.0, teak=1.6, deck=1.6)
k = Kit(); k.room = "site"


# --------------------------------------------------------------- one home of a typical floor (origin = home origin)
def module():
    k.atlas, k.room = "mod", "mod"
    z0 = -.36
    # slab with a softly rounded river corner
    r = 1.6
    pts = [(-1.0, -2.75)] + [(17.35 - r + r * math.sin(a), -2.75 + r - r * math.cos(a)) for a in np.linspace(0, PI / 2, 9)] + [(17.35, 10.35), (-1.0, 10.35)]
    P = np.array(pts); n = len(P)
    for i in range(n - 1):
        a, b = P[i], P[i + 1]
        k.quad((*a, z0), (*b, z0), (*b, .02), (*a, .02), "stone")
        # bronze shadow line under the edge
    for z, flip, m in ((.0, 0, "deck"), (z0, 1, "soffit")):
        c = np.array([8, 4.0])
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]
            q = [(*c, z), (*a, z), (*b, z)]
            k.put(q if not flip else q[::-1], [(0, 1, 2)], m)
    # end wall: fine vertical ribs
    k.box(17.05, -.1, 0, 17.2, 10.2, FH - .36, "stone", skip="tbl")
    for i in range(26):
        y = .1 + i * .395
        k.box(17.2, y, 0, 17.3, y + .16, FH - .36, "stone", skip="tbl")
    # back wall with small high windows
    k.box(8.0, 10.05, 0, 17.2, 10.2, FH - .36, "stone", skip="tblr")
    # piers and fins on the front
    for a, b in ((-.6, .15), (4.65, 5.1), (9.1, 9.6), (16.85, 17.2)):
        k.box(a, -.02, 0, b, .15, FH - .36, "stone", skip="tbk")
    k.box(-1.0, -.0, 0, -.6, .1, FH - .36, "stone", skip="tbk")
    k.box(-.2, 0, 2.56, 17.2, .12, FH - .36, "stone", skip="tbk")
    k.box(-.6, -2.6, 0, -.2, 0, FH - .36, "stone", skip="tbk")
    for x in (.2, 1.65, 3.15, 4.6, 5.12, 6.43, 7.76, 9.05, 9.62, 11.4, 13.2, 15.0, 16.8):
        k.box(x - .03, -.01, 0, x + .03, .05, 2.56, "bronze", skip="tbk")
    # rail
    k.box(-.2, -2.52, 1.04, 15.7, -2.47, 1.1, "bronze")
    # planter
    k.box(.2, -2.35, 0, 3.2, -2.0, .42, "stone", skip="b"); k.box(9.8, -2.35, 0, 11.4, -2.0, .42, "stone", skip="b")
    g = np.random.default_rng(4)
    for x0, x1 in ((.2, 3.2), (9.8, 11.4)):
        for i in range(int((x1 - x0) / .2)):
            k.sphere(.2 + .1 * g.random(), "leafy", loc=(x0 + .1 + i * .2, -2.17 + .1 * g.random(), .5 + .1 * g.random()), n=7)
    # windows carry uv = (room index + 0..1, 0..1)
    for i, (a, b) in enumerate(((.15, 4.65), (5.1, 9.1), (9.6, 13.2), (13.2, 16.85))):
        k.quad((a, .06, 0), (b, .06, 0), (b, .06, 2.56), (a, .06, 2.56), "win", uv=[(i, 0), (i + .999, 0), (i + .999, 1), (i, 1)], atlas="win")
    for i, (a, b) in enumerate(((9.6, 10.8), (12.6, 13.6), (15.0, 16.4))):
        k.quad((b, 10.21, 1.5), (a, 10.21, 1.5), (a, 10.21, 2.3), (b, 10.21, 2.3), "win", uv=[(5 + i, 0), (5.999 + i, 0), (5.999 + i, 1), (5 + i, 1)], atlas="win")


# --------------------------------------------------------------- everything that exists once
LAMPS = []


def lamp(x, y, z=0, h=3.4, p=260):
    k.cyl(.06, h, "bronze", loc=(x, y, z), n=8)
    k.lathe([(0, 0), (.22, .02), (.22, .1), (0, .12)], "bronze", loc=(x, y, z + h), n=12)
    k.lathe([(.18, 0), (0, 0)], "lamp", loc=(x, y, z + h - .005), n=12, atlas="glow")
    LAMPS.append((x, y, z + h - .1, p))


def bollard(x, y, z=0):
    k.cyl(.07, .6, "bronze", loc=(x, y, z), n=8)
    k.cyl(.075, .08, "lamp", loc=(x, y, z + .5), n=8, atlas="glow")
    LAMPS.append((x, y, z + .5, 14))


def stepwell(cx, cy, half=15.0, levels=9, run=1.15, rise=.62):
    """Square stepped pool: each terrace has mirrored stair pairs like the old wells of Gujarat."""
    for L in range(levels):
        a, b = half - L * run, half - (L + 1) * run
        z, z2 = -L * rise, -(L + 1) * rise
        for s in range(4):
            R = rotz(s * PI / 2)
            V = [(-a, -a, z), (a, -a, z), (b, -b, z), (-b, -b, z)]            # tread
            k.put([(-a, -a, z2 + 0), (a, -a, z2), (a - run, -a + run, z2), (-a + run, -a + run, z2)], [(0, 1, 2, 3)], "sand", R=R, loc=(cx, cy, 0))
            k.put([(a, -a, z), (a, -a, z2), (-a, -a, z2), (-a, -a, z)], [(3, 2, 1, 0)][:1], "sand", R=R, loc=(cx, cy, 0))
            # stair pairs climbing sideways along the riser
            w = 1.5
            m = int((2 * b - 1.0) / (2 * w + .5))
            for i in range(m):
                x = (i - (m - 1) / 2) * (2 * w + .5)
                for d in (-1, 1):
                    for t in range(4):
                        h = rise * (t + 1) / 5
                        x0, x1 = x + d * w * (1 - t / 4), x + d * w * (1 - (t + 1) / 4)
                        k.box(min(x0, x1), -a, z2, max(x0, x1), -a + .5, z2 + h, "sand", skip="bf", R=R, loc=(cx, cy, 0))
        if L % 2 == 0:
            for s in range(4):
                R = rotz(s * PI / 2)
                k.put([(-b, -a + .02, z2 + .05), (b, -a + .02, z2 + .05), (b, -a + .02, z2 + .10), (-b, -a + .02, z2 + .10)][::-1], [(0, 1, 2, 3)], "strip", R=R, loc=(cx, cy, 0), atlas="glow")
                p = R @ np.array([0, -a + .15, 0]) + (cx, cy, 0)
                AREAS.append(((p[0], p[1], z2 + .25), 2 * b, 210, s))
    b = half - levels * run
    zz = -levels * rise
    k.quad((cx - b, cy - b, zz + .3), (cx + b, cy - b, zz + .3), (cx + b, cy + b, zz + .3), (cx - b, cy + b, zz + .3), "pool", uv=[(0, 0), (1, 0), (1, 1), (0, 1)], atlas="pool")
    # small pavilion on the axis
    for x in (-1.6, 1.6):
        for y in (-1.6, 1.6):
            k.cyl(.16, 3.0, "sand", loc=(cx + x, cy + y, zz), n=10)
    k.rbox(4.2, 4.2, .3, "sand", r=.04, loc=(cx, cy, zz + 3))
    k.lathe([(1.7, 0), (1.65, .4), (1.35, .9), (.8, 1.3), (.15, 1.55), (.05, 2.0), (0, 2.0)], "sand", loc=(cx, cy, zz + 3.3), n=24, crease=60)
    LAMPS.append((cx, cy, zz + 2.6, 220))


AREAS = []
WELL = (0, -27)


def once():
    k.atlas, k.room = "site", "site"
    # core block at the back
    k.box(-8, 10.0, 0, 8, 16.6, TOP + 3.2, "stone", skip="bf")
    for i in range(41):
        x = -8 + i * .4
        if abs(x) > 2.6:
            k.box(x - .06, 16.6, 0, x + .06, 16.75, TOP + 3.2, "stone", skip="bf")
    k.quad((2.4, 16.62, BASE), (-2.4, 16.62, BASE), (-2.4, 16.62, TOP), (2.4, 16.62, TOP), "corewin", uv=[(0, 0), (1, 0), (1, FLOORS), (0, FLOORS)], atlas="win")
    # vertical light lines on the river corners and the gap between homes
    for s in (-1, 1):
        k.box(min(s * .02, s * .4), -2.7, BASE - .36, max(s * .02, s * .4), -2.55, TOP, "stone", skip="b")
    k.quad((-.02, -2.72, BASE), (.02, -2.72, BASE), (.02, -2.72, TOP), (-.02, -2.72, TOP), "strip", atlas="glow")
    k.box(-.02, -2.6, BASE, .02, 10, TOP, "stone", skip="b")
    # lobby: tall glass, ribs, canopy
    k.box(-19.5, -4.2, BASE - 1.0, 19.5, 17.4, BASE - .36, "stone")
    k.box(-19.9, -4.6, BASE - .75, 19.9, 17.8, BASE - .6, "bronze")
    k.box(-17.5, 0, 0, 17.5, 15.8, BASE - 1.0, "dark", skip="fbt")
    for i in range(29):
        x = -17.5 + i * 35 / 28
        k.box(x - .12, -.5, 0, x + .12, .1, BASE - 1.0, "teak", skip="tb", grain=2)
        k.box(x - .12, 15.8, 0, x + .12, 16.2, BASE - 1.0, "teak", skip="tb", grain=2)
    k.quad((-17.5, .12, 0), (17.5, .12, 0), (17.5, .12, BASE - 1), (-17.5, .12, BASE - 1), "lobby", uv=[(0, 0), (12, 0), (12, 1), (0, 1)], atlas="win")
    for s in (-1, 1):
        for y in (-3.6, 4, 11.5, 16.8):
            k.cyl(.32, BASE - 1.0, "stone", loc=(s * 18.9, y, 0), n=20)
        for i in range(12):
            y = .8 + i * 1.28
            k.box(min(s * 17.5, s * 17.8), y, 0, max(s * 17.5, s * 17.8), y + .2, BASE - 1.0, "teak", skip="tb", grain=2)
    for x in (-9, -3, 3, 9):
        k.cyl(.32, BASE - 1.0, "stone", loc=(x, -3.6, 0), n=20)
    for i in range(-3, 4):
        LAMPS.append((i * 5.4, -2.2, BASE - 1.3, 160)); LAMPS.append((i * 5.4, 17.0, BASE - 1.3, 90))
        k.lathe([(.16, 0), (0, 0)], "lamp", loc=(i * 5.4, -2.2, BASE - 1.01), n=12, atlas="glow")
    # crown: frame, pool, pergola, planting
    z = TOP
    k.box(-18.35, -2.75, z - .36, 18.35, 10.35, z + .02, "deck2", skip="b")
    for x0, y0, x1, y1 in ((-18.35, -2.75, 18.35, -2.55), (-18.35, 10.15, 18.35, 10.35), (-18.35, -2.55, -18.15, 10.15), (18.15, -2.55, 18.35, 10.15)):
        k.box(x0, y0, z, x1, y1, z + 1.15, "stone", skip="b")
        k.box(x0, y0, z + 5.0, x1, y1, z + 5.6, "stone")
        d = .02
        k.quad((x0 - d, y0 - d, z + 4.98), (x0 - d, y1 + d, z + 4.98), (x1 + d, y1 + d, z + 4.98), (x1 + d, y0 - d, z + 4.98), "strip", atlas="glow")
    for x in np.linspace(-18.25, 18.25, 9):
        for y in (-2.65, 10.25):
            k.box(x - .1, y - .1, z + 1.1, x + .1, y + .1, z + 5.0, "stone", skip="tb")
    k.box(-15, 1.0, z, -3, 5.0, z + .5, "stone", skip="b"); k.quad((-14.7, 1.3, z + .52), (-3.3, 1.3, z + .52), (-3.3, 4.7, z + .52), (-14.7, 4.7, z + .52), "pool", uv=[(0, 0), (1, 0), (1, 1), (0, 1)], atlas="pool")
    for i in range(24):
        x = 4 + i * .55
        k.box(x, .4, z + 3.0, x + .12, 6.4, z + 3.25, "teak", grain=1)
    for x in (4.2, 10.4, 16.6):
        for y in (.6, 6.2):
            k.box(x - .1, y - .1, z, x + .1, y + .1, z + 3, "teak", skip="tb", grain=2)
    for x in (5.6, 8.6, 11.8, 14.8):
        k.rbox(1.9, .8, .42, "cloth", r=.12, loc=(x, 4.8, z)); k.rbox(.9, .9, .34, "teak", r=.05, loc=(x, 3.1, z)); LAMPS.append((x, 3.4, z + 2.7, 60))
    g = np.random.default_rng(9)
    for x0, x1, y in ((-16.5, -2, 8.4), (3.5, 17, 8.6), (-16.5, -3, -.9)):
        k.box(x0, y - .5, z, x1, y + .5, z + .5, "stone", skip="b")
        for i in range(int((x1 - x0) / .55)):
            k.sphere(.42 + .25 * g.random(), "leafy", loc=(x0 + .3 + i * .55, y + .3 * (g.random() - .5), z + .75 + .2 * g.random()), n=8)
    LAMPS.extend([(-9, -.6, z + 2.6, 60), (-15.5, 6.6, z + 2.4, 60), (-9, 6.8, z + 2.4, 60)])
    # ground
    G = 130.0
    hole = 15.0
    cx, cy = WELL
    xs, ys = [-G, cx - hole, cx + hole, G], [-62, cy - hole, cy + hole, G]
    for i in range(3):
        for j in range(3):
            if i == j == 1:
                continue
            q = [(xs[i], ys[j]), (xs[i + 1], ys[j]), (xs[i + 1], ys[j + 1]), (xs[i], ys[j + 1])]
            k.quad(*[(x, y, 0) for x, y in q], "ground", uv=[((x + G) / (2 * G), (y + G) / (2 * G)) for x, y in q])
    stepwell(cx, cy, hole)
    k.box(cx - hole - .5, cy - hole - .5, 0, cx + hole + .5, cy - hole, .5, "sand", skip="b"); k.box(cx - hole - .5, cy + hole, 0, cx - 4, cy + hole + .5, .5, "sand", skip="b"); k.box(cx + 4, cy + hole, 0, cx + hole + .5, cy + hole + .5, .5, "sand", skip="b")
    k.box(cx - hole - .5, cy - hole, 0, cx - hole, cy + hole, .5, "sand", skip="b"); k.box(cx + hole, cy - hole, 0, cx + hole + .5, cy + hole, .5, "sand", skip="b")
    # river wall and ghat steps
    for i in range(6):
        k.box(-G, -62 - (i + 1) * .8, -3.2, G, -62 - i * .8, -.45 * (i + 1), "sand", skip="bk")
    k.quad((-G, -66.8, -2.7), (G, -66.8, -2.7), (G, -66.8, -2.66), (-G, -66.8, -2.66), "strip", atlas="glow")
    for i in range(26):
        lamp(-G + 5 + i * 10, -60.2, p=300)
    # garden walls and lamps around the well
    for s in (-1, 1):
        for i in range(6):
            bollard(s * 17.2, -13 - i * 5.2)
        for i in range(5):
            lamp(s * (24 + i * 9), -10 - 4 * math.sin(i * .9), p=230)
            lamp(s * (22 + i * 10), -44 + 3 * math.cos(i), p=230)
        for i in range(4):
            lamp(s * 27, 2 + i * 9, p=230)
    for i in range(14):
        a = i * 2 * PI / 14
        lamp(27 * math.cos(a), 43 + 15 * math.sin(a), p=240)
    for i in range(20):
        lamp(-G + 8 + i * 13, 70, h=6, p=700);
    # shade structures in the garden: jali pavilions
    for s in (-1, 1):
        x, y = s * 44, -27
        for a in (-3, 3):
            for b in (-3, 3):
                k.box(x + a - .15, y + b - .15, 0, x + a + .15, y + b + .15, 3.4, "sand", skip="b")
        k.box(x - 3.8, y - 3.8, 3.4, x + 3.8, y + 3.8, 3.7, "sand"); LAMPS.append((x, y, 3.1, 260)); k.box(x - 2.2, y - 2.2, 0, x + 2.2, y + 2.2, .45, "teak", skip="b")


M = {"stone": ("#dcd5c8", .8, 0), "sand": ("#c9a97c", .9, 0), "soffit": ("#a9794f", .7, 0), "deck": ("deck.jpg", .7, 0), "deck2": ("deck.jpg", .7, 0), "teak": ("teak.jpg", .6, 0),
     "bronze": ("#4a3a2c", .5, .6), "dark": ("#20242b", .7, 0), "cloth": ("#e6ddcd", .9, 0), "leafy": ("#3f6a3b", .9, 0), "ground": ("ground.jpg", .9, 0)}


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


def site_map(path, S=3072, G=130.0):
    """Painted plan of the plot: lawns, paths, boulevard, drop-off."""
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.new("RGB", (S, S), "#4a6440"); d = ImageDraw.Draw(im)
    px = lambda x, y: ((x + G) / (2 * G) * S, (1 - (y + G) / (2 * G)) * S)
    m = S / (2 * G)
    def rect(x0, y0, x1, y1, c): a, b = px(x0, y1), px(x1, y0); d.rectangle([*a, *b], fill=c)
    def line(pts, w, c): d.line([px(*p) for p in pts], fill=c, width=int(w * m), joint="curve")
    def ell(cx, cy, rx, ry, c, w=0):
        a, b = px(cx - rx, cy + ry), px(cx + rx, cy - ry); d.ellipse([*a, *b], fill=None if w else c, outline=c if w else None, width=int(w * m))
    pave, path_, road = "#b9a78c", "#a8967a", "#3b3d42"
    for i in range(-60, 61):      # mown stripes
        if i % 2:
            rect(i * 4.4, -62, i * 4.4 + 2.2, 62, "#46603c")
    rect(-G, -62, G, -56, pave)
    rect(-22, -46, 22, 20, pave); rect(-30, -6, 30, 22, pave)
    # curved garden walks
    t = np.linspace(0, 1, 80)
    for s in (-1, 1):
        line([(s * (22 + 75 * u), -10 - 5 * math.sin(u * 9)) for u in t], 3.2, path_)
        line([(s * (22 + 90 * u), -44 + 4 * math.cos(u * 8)) for u in t], 3.2, path_)
        line([(s * (30 + 14 * math.cos(a)) + s * 14, -27 + 16 * math.sin(a)) for a in np.linspace(0, 2 * PI, 60)], 2.4, path_)
        rect(min(s * 40, s * 48), -31, max(s * 40, s * 48), -23, pave)
        line([(s * 20, -27), (s * 42, -27)], 2.6, path_)
        ell(s * 78, -28, 13, 9, "#5b7a48"); ell(s * 78, -28, 13, 9, path_, 1.6)
        ell(s * 100, 20, 18, 14, "#5b7a48"); ell(s * 100, 20, 18, 14, path_, 1.6); ell(s * 62, 22, 16, 12, "#547145"); ell(s * 62, 22, 16, 12, path_, 1.6)
    # drop-off loop and boulevard behind the tower
    ell(0, 43, 25, 19, road); ell(0, 43, 17.5, 11.5, "#547145"); ell(0, 43, 17.5, 11.5, pave, .8); ell(0, 43, 6, 5, pave)
    rect(-24, 60, -17, 78, road); rect(17, 60, 24, 78, road)
    rect(-G, 76, G, 90, road); rect(-G, 82.4, G, 83.6, "#547145")
    rect(-G, 72.5, G, 76, pave); rect(-G, 90, G, 93, pave); rect(-G, 93, G, 130, "#39424a")
    for i in range(-30, 31):
        for y in (79.2, 86.8):
            rect(i * 4.4, y, i * 4.4 + 2.2, y + .16, "#c9c6bd")
    a = np.asarray(im, float)
    g = np.random.default_rng(1)
    n = np.asarray(Image.fromarray((g.random((S // 4, S // 4)) * 255).astype(np.uint8)).resize((S, S), 3), float) / 255 - .5
    n2 = np.asarray(Image.fromarray((g.random((60, 60)) * 255).astype(np.uint8)).resize((S, S), 3), float) / 255 - .5
    a = a * (1 + .22 * n + .22 * n2)[..., None]
    # paving joints near the tower
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(path, quality=88)


site_map(f"{TEX}/ground.jpg")
cache = {}


def material(name):
    if name in cache:
        return cache[name]
    base = name.split("@")[0]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    em = {"strip": ("#ffcf94", 5), "lamp": ("#ffd9a8", 14), "win": ("#ffc98c", 1.1), "corewin": ("#ffd7a6", 1.2), "lobby": ("#ffc27e", 3.2), "pool": ("#25c8d8", 1.6)}
    if base in em:
        b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Color"].default_value = srgb(em[base][0]); b.inputs["Emission Strength"].default_value = em[base][1]
    else:
        s, r, me = M[base]
        b.inputs["Roughness"].default_value = r; b.inputs["Metallic"].default_value = me
        if s.startswith("#"):
            b.inputs["Base Color"].default_value = srgb(s)
        else:
            t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{TEX}/{s}", check_existing=True)
            u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "UVMap"
            nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs["Base Color"])
    cache[name] = m
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
once(); O = {a: k.build(a, material) for a in list(k.parts)}
for a, o in O.items(): o.name = "once_" + a
k.parts = {}
module(); Mo = {a: k.build(a, material) for a in list(k.parts)}
for a, o in Mo.items(): o.name = "mod_" + a
for n, o in {**O, **{"m" + a: b for a, b in Mo.items()}}.items():
    print(n, len(o.data.polygons), len(o.data.materials))
MID = 14
for o in Mo.values():
    o.location = (1, 0, BASE + MID * FH)
dups = []
for f in range(FLOORS):
    for s in (1, -1):
        if f == MID and s == 1:
            continue
        for o in Mo.values():
            c = o.copy(); c.location = (s, 0, BASE + f * FH); c.scale = (s, 1, 1); sc.collection.objects.link(c); dups.append(c)
for o in (O["glow"],):
    o.visible_shadow = False; o.visible_diffuse = False
for x, y, z, p in LAMPS:
    d = bpy.data.lights.new("p", "SPOT"); d.energy = p * 4.5; d.color = (1, .74, .46); d.spot_size = math.radians(150); d.spot_blend = 1; d.shadow_soft_size = .15
    o = bpy.data.objects.new("p", d); o.location = (x, y, z); sc.collection.objects.link(o)
for (x, y, z), L, p, s in AREAS:
    d = bpy.data.lights.new("a", "AREA"); d.shape = "RECTANGLE"; d.size = L; d.size_y = .08; d.energy = p * L / 30 * 3; d.color = (1, .68, .36)
    o = bpy.data.objects.new("a", d); o.location = (x, y, z); o.rotation_euler = (.55, 0, s * PI / 2); sc.collection.objects.link(o)
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes["Background"]; bg.inputs[1].default_value = 1.0
# dusk dome: lilac low in the west, deep blue overhead
tc = nt.nodes.new("ShaderNodeTexCoord"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); cr = nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(tc.outputs["Generated"], sp.inputs[0]); nt.links.new(sp.outputs[2], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0])
cr.color_ramp.elements[0].color = (.42, .46, .85, 1); cr.color_ramp.elements[1].color = (.06, .14, .48, 1); cr.color_ramp.elements[1].position = .55
sc.render.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"; c.samples = SPP; c.max_bounces = 4; c.diffuse_bounces = 3; c.use_denoising = False
c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 5

import pyoidn
from PIL import Image
RANGE = 16.0
for nm, o, size in (("site", O["site"], SIZE), ("mod", Mo["mod"], SIZE // 2)):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    uv = o.data.uv_layers.new(name="Light"); o.data.uv_layers.active = uv
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=2.5 / size, margin_method="FRACTION", rotate_method="AXIS_ALIGNED", correct_aspect=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new("lm_" + nm, size, size, float_buffer=True)
    for m in o.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
    t = time.time(); bpy.ops.object.bake(type="DIFFUSE", target="IMAGE_TEXTURES", use_clear=True)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = np.ascontiguousarray(px.reshape(size, size, 4)[::-1, :, :3])
    print(nm, "bake", round(time.time() - t), np.percentile(px, (50, 99)))
    px = pyoidn.denoise(px, hdr=True)
    Image.fromarray((np.sqrt(np.clip(px / RANGE, 0, 1)) * 255 + .5).astype(np.uint8)).save(f"{OUT}/lm_{nm}.png")
    for m in o.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
for o in dups:
    bpy.data.objects.remove(o)
for o in Mo.values():
    o.location = (0, 0, 0)
for m in cache.values():
    for n in [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE"]:
        m.node_tree.nodes.remove(n)
for o in sc.objects:
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=f"{OUT}/site_raw.glb", use_selection=True, export_format="GLB", export_yup=True, export_image_format="NONE", export_animations=False)
print("done")
