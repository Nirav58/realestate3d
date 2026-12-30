"""The home: a 2-bedroom riverfront plan, 17.0 x 10.0 m plus a 2.4 m deep balcony.

x runs along the river front, y from the glass (0) to the back wall (10), z up.
"""
import math
import numpy as np
from geo import Kit, SCALE, rotx, roty, rotz

PI = math.pi
W, D, H, LOW = 17.0, 10.0, 2.95, 2.72     # LOW = dropped ceiling border

SCALE.update(teak=1.1, ash=1.2, deck=1.1, herring=1.3, floor=2.4, quartz=1.8, micro=2.2, plaster=2.6,
             linen=.35, indigo=.35, clay=.35, sand=.35, zellige=1.0, print=.42, print2=.42)

rng = np.random.default_rng(11)
k = Kit()


def light(kind, loc, power, color=(1, .80, .58), size=.1, rot=(0, 0, 0), size_y=None, spot=None):
    R, t = k.T
    k.lights.append(dict(kind=kind, loc=tuple(R @ np.array(loc, float) + t), power=power, color=color, size=size,
                         size_y=size_y, rot=rot, spot=spot))


WARM = (1, .78, .55)
SOFT = (1, .85, .68)


# ------------------------------------------------------------------ shell
def wall(x0, y0, x1, y1, openings=(), mat="plaster", outer="", z1=H):
    """Axis aligned wall block; openings are (start, end, bottom, top) along the long side."""
    along_x = (x1 - x0) > (y1 - y0)
    a0, a1 = (x0, x1) if along_x else (y0, y1)
    cuts = sorted(openings)
    segs, p = [], a0
    for s, e, b, t in cuts:
        segs.append((p, s, 0, z1))
        if b > 0:
            segs.append((s, e, 0, b))
        if t < z1:
            segs.append((s, e, t, z1))
        p = e
    segs.append((p, a1, 0, z1))
    for s, e, b, t in segs:
        if e - s < 1e-3:
            continue
        sk = "t" + ("b" if b == 0 else "") + outer
        o = {"k": ((e, y1, b), (s, y1, b), (s, y1, t), (e, y1, t)), "l": ((x0, e, b), (x0, s, b), (x0, s, t), (x0, e, t)),
             "r": ((x1, s, b), (x1, e, b), (x1, e, t), (x1, s, t))}
        if outer:
            k.quad(*o[outer], "cap@home", atlas="flat")
        if along_x:
            k.box(s, y0, b, e, y1, t, mat, skip=sk)
            k.quad((s, y0, t), (e, y0, t), (e, y1, t), (s, y1, t), "cap@home", atlas="flat")
        else:
            k.box(x0, s, b, x1, e, t, mat, skip=sk)
            k.quad((x0, s, t), (x1, s, t), (x1, e, t), (x0, e, t), "cap@home", atlas="flat")


def floor(x0, y0, x1, y1, mat, z=0, turn=False):
    s = SCALE.get(mat, 1)
    p = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    uv = [((y, x) if turn else (x, y)) for x, y in p]
    k.quad(*[(x, y, z) for x, y in p], mat, uv=np.array(uv) / s)


def ceil(x0, y0, x1, y1, z=H, mat="ceil"):
    k.quad((x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z), mat)


def tray(x0, y0, x1, y1, b=.55, cove=26):
    """Ceiling with a dropped border and a hidden light slot, single sided so it vanishes from above."""
    ceil(x0, y0, x1, y0 + b, LOW); ceil(x0, y1 - b, x1, y1, LOW)
    ceil(x0, y0 + b, x0 + b, y1 - b, LOW); ceil(x1 - b, y0 + b, x1, y1 - b, LOW)
    g = .14
    ceil(x0 + b - g, y0 + b - g, x1 - b + g, y1 - b + g, H)
    X0, Y0, X1, Y1 = x0 + b, y0 + b, x1 - b, y1 - b
    e = .05
    k.quad((X0, Y0, LOW), (X1, Y0, LOW), (X1, Y0, LOW + e), (X0, Y0, LOW + e), "ceil")
    k.quad((X1, Y1, LOW), (X0, Y1, LOW), (X0, Y1, LOW + e), (X1, Y1, LOW + e), "ceil")
    k.quad((X0, Y1, LOW), (X0, Y0, LOW), (X0, Y0, LOW + e), (X0, Y1, LOW + e), "ceil")
    k.quad((X1, Y0, LOW), (X1, Y1, LOW), (X1, Y1, LOW + e), (X1, Y0, LOW + e), "ceil")
    # outer riser closes the slot
    a, b_, c, d = X0 - g, Y0 - g, X1 + g, Y1 + g
    for p, q in (((c, b_), (a, b_)), ((a, d), (c, d)), ((a, b_), (a, d)), ((c, d), (c, b_))):
        k.quad((p[0], p[1], LOW), (q[0], q[1], LOW), (q[0], q[1], H), (p[0], p[1], H), "ceil")
    # glowing slot: a thin bright strip just inside the lip
    z = LOW + e
    for a, b2 in (((X0 - g, Y0 - g), (X1 + g, Y0)), ((X0 - g, Y1), (X1 + g, Y1 + g)), ((X0 - g, Y0), (X0, Y1)), ((X1, Y0), (X1 + g, Y1))):
        k.quad((a[0], a[1], z), (b2[0], a[1], z), (b2[0], b2[1], z), (a[0], b2[1], z), "cove", atlas="glow")
    lx, ly = X1 - X0, Y1 - Y0
    zz = LOW + e + .02
    for x, y, sx, sy in ((X0 / 2 + X1 / 2, Y0 - g / 2, lx, .06), (X0 / 2 + X1 / 2, Y1 + g / 2, lx, .06),
                         (X0 - g / 2, Y0 / 2 + Y1 / 2, .06, ly), (X1 + g / 2, Y0 / 2 + Y1 / 2, .06, ly)):
        light("AREA", (x, y, zz), cove * max(sx, sy) , SOFT, size=sx, size_y=sy, rot=(PI, 0, 0))


def downlight(x, y, z=LOW, p=26, ang=70):
    k.lathe([(.045, 0), (.052, .004), (.045, .008)], "brass", n=16, loc=(x, y, z - .008))
    k.quad(*[(x + .04 * math.cos(a), y + .04 * math.sin(a), z - .004) for a in (0, -PI / 2, -PI, -3 * PI / 2)], "bulb", atlas="glow")
    light("SPOT", (x, y, z - .02), p, SOFT, size=.04, spot=ang)


def slats(x0, x1, z0, z1, y, mat="teak", pitch=.07, w=.042, d=.03, R=None, loc=(0, 0, 0)):
    """Vertical slat panel facing -y, at local y."""
    k.box(x0, y - .012, z0, x1, y, z1, "dark", skip="k", R=R, loc=loc)
    n = int((x1 - x0) / pitch)
    p = (x1 - x0) / n
    for i in range(n):
        x = x0 + i * p + (p - w) / 2
        k.box(x, y - .012 - d, z0, x + w, y - .012, z1, mat, skip="k", grain=2, R=R, loc=loc)


def glazing(x0, x1, n, h=2.5, open_=None):
    """Sliding glass doors in bronze frames on y = 0..0.12."""
    f = .045
    k.box(x0, .02, h, x1, .12, h + .06, "bronze"); k.box(x0, .02, 0, x1, .12, .02, "bronze")
    p = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * p, x0 + (i + 1) * p
        yy = .045 if i % 2 else .09
        if open_ == i:
            a, b = a - p * .82, b - p * .82
            yy = .06
        k.box(a, yy - .018, .02, a + f, yy + .018, h, "bronze"); k.box(b - f, yy - .018, .02, b, yy + .018, h, "bronze")
        k.box(a + f, yy - .018, .02, b - f, yy + .018, .09, "bronze"); k.box(a + f, yy - .018, h - .06, b - f, yy + .018, h, "bronze")
        k.quad((a + f, yy, .09), (b - f, yy, .09), (b - f, yy, h - .06), (a + f, yy, h - .06), "glass", atlas="glass")


def curtain(x0, x1, y, z1=2.68, mat="linen", folds=9, amp=.045, seed=0):
    def fn(U, V):
        a = U * folds * 2 * PI + seed
        x = x0 + (x1 - x0) * U + .012 * np.sin(a * 2)
        yy = y + amp * (.55 + .45 * (1 - V)) * np.sin(a) + .012 * np.sin(a * .37 + V * 3)
        return x, yy, .015 + V * (z1 - .015)
    k.sheet(fn, folds * 10, 6, mat, uvs=((x1 - x0) * 1.8, z1), atlas="soft", flip=True)   # lit from the room side


def door(x0, x1, y, z=2.3, face=-1, mat="teak", axis="x", panel=True):
    """Closed door leaf with frame."""
    t = .05
    if axis == "x":
        k.box(x0, y - t / 2, .005, x1, y + t / 2, z, mat, grain=2)
        for s in (-1, 1):
            k.box(x0 - .05, y + s * .06 - .035, 0, x0, y + s * .06 + .035, z + .05, "teak", grain=2)
            k.box(x1, y + s * .06 - .035, 0, x1 + .05, y + s * .06 + .035, z + .05, "teak", grain=2)
            k.box(x0 - .05, y + s * .06 - .035, z, x1 + .05, y + s * .06 + .035, z + .05, "teak", grain=0)
            k.rbox(.018, .03, .34, "brass", r=.006, seg=1, loc=(x1 - .1, y + s * .045, .92))


def frame_opening(x0, x1, y0, y1, z, axis):
    """Teak lining for a doorway."""
    t = .035
    if axis == "x":
        k.box(x0, y0 - .012, 0, x0 + t, y1 + .012, z, "teak", grain=2)
        k.box(x1 - t, y0 - .012, 0, x1, y1 + .012, z, "teak", grain=2)
        k.box(x0, y0 - .012, z - t, x1, y1 + .012, z, "teak", grain=0)
    else:
        k.box(x0 - .012, y0, 0, x1 + .012, y0 + t, z, "teak", grain=2)
        k.box(x0 - .012, y1 - t, 0, x1 + .012, y1, z, "teak", grain=2)
        k.box(x0 - .012, y0, z - t, x1 + .012, y1, z, "teak", grain=1)


# -------------------------------------------------------------- furniture
def picture(w, h, mat, loc, R, fr="teak", b=.025):
    k.box(-w / 2 - b, 0, -h / 2 - b, w / 2 + b, .03, h / 2 + b, fr, R=R, loc=loc, skip="k")
    V = [(-w / 2, -.002, -h / 2), (w / 2, -.002, -h / 2), (w / 2, -.002, h / 2), (-w / 2, -.002, h / 2)]
    k.put(V, [(0, 1, 2, 3)], mat, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], R=R, loc=loc)


def plant(x, y, z=0, h=1.7, n=9, pot="clay_pot", r=.2, seed=1, leaf=.34, spread=.55):
    """Broad leaf plant: arching stems with bent blades."""
    g = np.random.default_rng(seed)
    ph = r * 1.7
    k.lathe([(0, 0), (r * .72, 0), (r * .8, .02), (r, ph - .02), (r, ph), (r * .9, ph), (r * .88, ph - .05), (0, ph - .05)], pot, n=26, loc=(x, y, z))
    for i in range(n):
        a = i * 2.4 + g.random() * .5
        hh = h * (.55 + .45 * g.random())
        lean = spread * (.35 + .65 * g.random())
        t = np.linspace(0, 1, 7)
        path = np.stack([np.cos(a) * lean * t ** 1.7 * .6, np.sin(a) * lean * t ** 1.7 * .6, (ph - .05) + (hh - ph) * t], -1)
        k.tube(path + [x, y, z], np.linspace(.011, .005, 7), "stem", n=4, atlas="veg")
        m = 4 + int(3 * g.random())
        for j in range(m):
            u = .45 + .55 * (j + 1) / m
            p = np.array([np.interp(u, t, path[:, c]) for c in range(3)]) + [x, y, z]
            b = a + (j % 2 * 2 - 1) * (.6 + g.random()) if j < m - 1 else a
            L = leaf * (.7 + .5 * g.random())
            droop = .35 + .5 * g.random()
            wd = L * .27
            def fn(U, V, p=p, b=b, L=L, droop=droop, wd=wd):
                s = (V - .5) * 2
                wid = wd * np.sin(np.clip(U, 0, 1) ** .75 * PI) ** .8
                out = L * (U - .18 * U ** 2)
                up = L * (.55 * U - droop * 1.25 * U ** 2)
                X = p[0] + np.cos(b) * out - np.sin(b) * s * wid
                Y = p[1] + np.sin(b) * out + np.cos(b) * s * wid
                return X, Y, p[2] + up + np.abs(s) * wid * .35
            k.sheet(fn, 6, 2, "leaf", atlas="veg")


def grass(x, y, z, h=.5, n=40, r=.1, seed=2, mat="leaf"):
    g = np.random.default_rng(seed)
    for i in range(n):
        a, q = g.random() * 2 * PI, r * math.sqrt(g.random())
        L, b = h * (.6 + .5 * g.random()), a + g.random()
        bx, by = x + q * math.cos(a), y + q * math.sin(a)
        ln = .3 + .45 * g.random()
        def fn(U, V, L=L, b=b, bx=bx, by=by, ln=ln):
            w = .009 * (1 - U ** 2) * (V - .5) * 2
            o = L * ln * U ** 2
            return bx + np.cos(b) * o - np.sin(b) * w, by + np.sin(b) * o + np.cos(b) * w, z + L * (U - .25 * U ** 3)
        k.sheet(fn, 4, 1, mat, atlas="veg")


def branches(x, y, z, h=.8, n=7, seed=3, mat="twig", bud="bud"):
    g = np.random.default_rng(seed)
    for i in range(n):
        a = i * 2 * PI / n + g.random()
        t = np.linspace(0, 1, 8)
        l = h * (.7 + .4 * g.random())
        s = .22 + .2 * g.random()
        P = np.stack([np.cos(a) * s * l * t ** 1.5 + .012 * np.sin(t * 9 + i), np.sin(a) * s * l * t ** 1.5, l * t], -1) + [x, y, z]
        k.tube(P, np.linspace(.004, .0015, 8), mat, n=4, atlas="veg")
        for j in range(9):
            u = .35 + .65 * j / 8
            p = np.array([np.interp(u, t, P[:, c]) for c in range(3)]) + (g.random(3) - .5) * .05
            k.sphere(.011 + .007 * g.random(), bud, loc=p, n=6, atlas="veg")


def vase(x, y, z, h=.3, r=.09, mat="ceramic"):
    k.lathe([(0, 0), (r * .55, 0), (r * .95, h * .22), (r, h * .4), (r * .75, h * .68), (r * .32, h * .86), (r * .4, h), (r * .32, h), (r * .25, h * .86), (0, h * .8)], mat, n=24, loc=(x, y, z), crease=60)


def books(x, y, z, n=3, rz=.2, seed=0):
    g = np.random.default_rng(seed)
    zz = z
    for i in range(n):
        h = .022 + .018 * g.random()
        k.rbox(.27 - .02 * i, .2 - .012 * i, h, ["paint_indigo", "paint_cream", "paint_clay"][(i + seed) % 3], r=.003, seg=1, loc=(x, y, zz), R=rotz(rz + .25 * (g.random() - .5)))
        zz += h
    return zz


def sofa():
    """L sofa against the right wall, facing the slatted wall."""
    k.at(16.95, 2.75, 0, rz=PI / 2)      # local +y points to -x ... back sits on local y = 0
    # local: x along wall, y out of the wall (negated by the rotation), so use negative depth
    L, dp = 3.5, .98
    sgn = 1
    def r(w, d, h, m, x, y, z, rr=.06, R=None):
        k.rbox(w, d, h, m, r=rr, seg=3, loc=(x, y, z), R=R)
    r(L, dp, .2, "linen", 0, dp / 2, .1, .04)
    for s in (-1, 1):
        r(.21, dp + .02, .46, "linen", s * (L / 2 - .095), dp / 2 + .005, .12, .07)
    r(L - .3, .22, .62, "linen", 0, .11, .14, .08)
    w = (L - .42) / 3
    for i in range(3):
        x = -L / 2 + .21 + w * (i + .5)
        r(w - .012, dp - .22, .19, "linen", x, .22 + (dp - .22) / 2, .29, .06)
        k.rbox(w - .03, .2, .46, "linen", r=.08, seg=3, loc=(x, .30, .46), R=rotx(-.16))
    # chaise at the window end
    r(1.02, .85, .2, "linen", -L / 2 + .72, dp + .42, .1, .04)
    r(1.0, .9, .19, "linen", -L / 2 + .72, dp + .40, .29, .06)
    for x, m, a in ((-1.25, "indigo", .25), (-.86, "print", -.1), (.75, "clay", .15), (1.22, "print2", -.2)):
        k.cushion(.5, .5, .2, m, loc=(x, .46, .70), R=rotz(a) @ rotx(PI / 2 - .32))
    # throw over the chaise
    def fn(U, V):
        x = -L / 2 + .32 + .8 * U
        s = V * 1.15
        y = np.where(s < .72, 1.13 + s, 1.85 + .03)
        z = np.where(s < .72, .492 + .006 * np.sin(U * 25 + V * 8), .492 - (s - .72))
        return x, y, z
    k.sheet(fn, 24, 24, "print2", uvs=(.8, 1.15), atlas="soft", flip=False)
    for x in (-L / 2 + .12, L / 2 - .12):
        for y in (.12, dp - .12):
            k.cyl(.022, .1, "bronze", n=10, loc=(x, y, 0))
    k.at()


def lounge(x, y, rz, mat="indigo"):
    """Curved barrel chair."""
    k.at(x, y, 0, rz)
    k.lathe([(0, .06), (.36, .06), (.39, .1), (.39, .34), (.35, .38), (0, .38)], mat, n=36, crease=60)
    k.lathe([(0, .37), (.30, .37), (.335, .40), (.335, .46), (.29, .50), (0, .51)], mat, n=36, crease=60)
    # wrapped back
    a0, a1 = PI * .02, PI * .98
    def shell(U, V):
        a = a0 + (a1 - a0) * U
        top = .60 + .17 * np.sin(np.clip((U - .02) / .96, 0, 1) * PI) ** .7
        ph = V * 2 * PI
        rr = .40 + .062 * np.cos(ph)
        zz = np.where(np.sin(ph) > 0, top - .06 + .06 * np.sin(ph), .16 + .04 * np.sin(ph))
        return rr * np.cos(a), rr * np.sin(a), zz
    k.sheet(shell, 40, 16, mat, uvs=(1.4, 1.4))
    for a in (a0, a1):
        k.rbox(.13, .11, .52, mat, r=.05, seg=3, loc=(.40 * math.cos(a), .40 * math.sin(a), .12))
    k.cyl(.26, .06, "bronze", n=28, loc=(0, 0, 0))
    k.cushion(.42, .42, .16, "print2" if mat == "indigo" else "print", loc=(0, .22, .66), R=rotx(PI / 2 - .3))
    k.at()


def dining_chair(x, y, rz):
    k.at(x, y, 0, rz)     # faces -y (towards local -y); back at +y
    k.rbox(.47, .46, .075, "indigo", r=.035, seg=3, loc=(0, 0, .42))
    def bk(U, V):
        a = PI * (.14 + .72 * U)
        ph = V * 2 * PI
        rr = .255 + .022 * np.cos(ph)
        z0, z1 = .56, .78
        z = (z0 + z1) / 2 + ((z1 - z0) / 2) * np.clip(np.sin(ph) * 1.6, -1, 1)
        return rr * np.cos(a), rr * np.sin(a) - .02, z
    k.sheet(bk, 24, 12, "indigo", uvs=(.7, .5))
    for s in (-1, 1):
        k.tube([(s * .2, .19, 0), (s * .205, .2, .42), (s * .195, .19, .72)], .014, "teak", n=8)
        k.tube([(s * .21, -.2, 0), (s * .2, -.19, .43)], .014, "teak", n=8)
    k.at()


def stool(x, y, rz=0):
    k.at(x, y, 0, rz)
    k.lathe([(0, .64), (.17, .64), (.19, .66), (.19, .69), (.16, .715), (0, .72)], "indigo", n=28, crease=60)
    def bk(U, V):
        a = PI * (.12 + .76 * U); ph = V * 2 * PI
        return (.19 + .014 * np.cos(ph)) * np.cos(a), (.19 + .014 * np.cos(ph)) * np.sin(a), .82 + .05 * np.clip(np.sin(ph) * 1.6, -1, 1)
    k.sheet(bk, 20, 10, "teak", uvs=(.6, .2))
    for i in range(4):
        a = PI / 4 + i * PI / 2
        k.tube([(.2 * math.cos(a), .2 * math.sin(a), 0), (.13 * math.cos(a), .13 * math.sin(a), .65)], .011, "brass", n=8)
        if i in (0, 1):
            k.tube([(.16 * math.cos(a), .16 * math.sin(a), .64), (.19 * math.cos(a), .19 * math.sin(a), .82)], .009, "brass", n=8)
    t = np.linspace(0, 2 * PI, 25)
    k.tube(np.stack([.175 * np.cos(t), .175 * np.sin(t), np.full_like(t, .24)], -1), .008, "brass", n=6)
    k.at()


def round_table(x, y, r, h, top="quartz", base="teak"):
    k.lathe([(0, 0), (r - .012, 0), (r, .01), (r, .028), (r - .012, .038), (0, .038)], top, n=48, loc=(x, y, h - .038))
    n = 26
    rb = r * .62
    for i in range(n):
        a = i * 2 * PI / n
        k.box(-.022, -.014, 0, .022, .014, h - .04, base, R=rotz(a + PI / 2), loc=(x + rb * math.cos(a), y + rb * math.sin(a), 0), skip="tb", grain=2)
    k.cyl(rb - .012, h - .042, "dark", n=28, loc=(x, y, 0.001))


def globe_lamp(x, y, z, r, p, cord=None, mat="globe"):
    k.sphere(r, mat, loc=(x, y, z), atlas="glow", n=28)
    if cord:
        k.tube([(x, y, z + r), (x, y, (z + r + cord) / 2), (x, y, cord)], .003, "bronze", n=5)
        k.cyl(.02, .035, "brass", n=14, loc=(x, y, z + r - .008))
    light("POINT", (x, y, z), p, WARM, size=r * .9)


def table_lamp(x, y, z, p=9):
    k.lathe([(0, 0), (.06, 0), (.065, .01), (.03, .04), (.045, .12), (.03, .2), (.008, .24), (0, .24)], "ceramic", n=22, loc=(x, y, z), crease=60)
    k.lathe([(.125, .22), (.085, .42)], "shade", n=28, loc=(x, y, z), atlas="glow")
    k.lathe([(.083, .419), (.123, .221)], "shade", n=28, loc=(x, y, z), atlas="glow")
    light("POINT", (x, y, z + .31), p, WARM, size=.05)


def bed(x, y, w, L, spread="indigo", pil=("linen", "print")):
    """Head on the wall at x, projecting +x, centred on y."""
    k.rbox(L, w + .1, .2, "teak", r=.02, loc=(x + L / 2, y, .1), grain=0)
    k.box(x + .15, y - w / 2 + .1, 0, x + L - .15, y + w / 2 - .1, .1, "dark", skip="bt")
    k.rbox(L - .06, w, .25, "linen", r=.07, seg=3, loc=(x + L / 2, y, .28))
    # duvet with soft folds
    ang = 1.2
    def duv(U, V):
        s = (V - .5) * (w + .62)
        hw = w / 2 + .035
        over = np.clip(np.abs(s) - hw, 0, None)
        yy = np.sign(s) * np.minimum(np.abs(s), hw + .015 * np.minimum(over * 20, 1))
        xx = .62 + U * (L - .60)
        f = .016 * np.sin(xx * 9 + s * 3.1) * np.sin(s * 5.3 + 1) + .010 * np.sin(xx * 21 - s * 8)
        edge = np.clip(U / .06, 0, 1)
        zz = .53 + .055 * np.sqrt(edge) + f - over
        yy = yy + np.sign(s) * np.where(over > 0, .016 * np.sin(xx * 14), 0)
        return x + xx, y + yy, zz
    k.sheet(duv, 56, 52, "linen", uvs=(L, w + .6))
    def thr(U, V):
        s = (V - .5) * (w + .7)
        hw = w / 2 + .055
        over = np.clip(np.abs(s) - hw, 0, None)
        yy = np.sign(s) * np.minimum(np.abs(s), hw + .015 * np.minimum(over * 20, 1))
        xx = L - .72 + U * .62
        f = .014 * np.sin(xx * 9 + s * 3.1) * np.sin(s * 5.3 + 1) + .008 * np.sin(xx * 21 - s * 8)
        return x + xx, y + yy + np.sign(s) * np.where(over > 0, .016 * np.sin(xx * 14), 0), .60 + f - over
    k.sheet(thr, 22, 52, spread, uvs=(.62, w + .7))
    for i, s in enumerate((-1, 1)):
        k.cushion(.46, .74, .2, "linen", loc=(x + .22, y + s * w * .25, .74), R=roty(-1.02))
        k.cushion(.44, .66, .18, pil[1], loc=(x + .40, y + s * w * .235, .73), R=roty(-.95))
    k.cushion(.30, .62, .16, "clay", loc=(x + .60, y, .70), R=roty(-.85))


def nightstand(x, y):
    k.rbox(.42, .5, .3, "teak", r=.015, loc=(x + .22, y, .18), grain=1)
    k.box(x + .431, y - .23, .315, x + .433, y + .23, .325, "dark")
    k.rbox(.44, .52, .02, "quartz", r=.006, seg=1, loc=(x + .22, y, .48))
    k.cyl(.006, .09, "brass", loc=(x + .455, y, .39), R=rotx(PI / 2), n=8)


def jali(w, h, mat, R, loc, cell=.1, t=.018, arch=False):
    """Pierced lattice of overlapping diamonds."""
    b = .011
    nx, nz = max(1, round(w / cell)), max(1, round(h / cell))
    cx, cz = w / nx, h / nz
    for i in range(nx):
        for j in range(nz):
            x, z = -w / 2 + (i + .5) * cx, (j + .5) * cz
            for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
                p0, p1 = np.array([sx * cx / 2, 0]), np.array([0, sz * cz / 2])
                d = p1 - p0; L = np.linalg.norm(d); q = np.array([-d[1], d[0]]) / L * b / 2
                pts = [p0 + q, p1 + q, p1 - q, p0 - q]
                V = [(x + p[0], -t / 2, z + p[1]) for p in pts] + [(x + p[0], t / 2, z + p[1]) for p in pts]
                F = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (2, 6, 7, 3)]
                if sx * sz < 0:
                    F = [f[::-1] for f in F]
                k.put(V, F, mat, R=R, loc=loc, atlas="veg")
    for a in ((-w / 2 - .03, 0, -w / 2, h), (w / 2, 0, w / 2 + .03, h), (-w / 2 - .03, -.03, w / 2 + .03, 0), (-w / 2 - .03, h, w / 2 + .03, h + .03)):
        k.box(a[0], -t, a[1], a[2], t, a[3], mat, R=R, loc=loc)


# ------------------------------------------------------------------ rooms
def shell():
    k.atlas = "shell"
    k.room = "living"
    floor(4.8, 5.2, 17, 10, "floor"); floor(9.25, 0, 17, 5.2, "floor")
    k.room = "primary"; floor(0, 0, 4.95, 6.6, "herring")
    k.room = "bed2"; floor(4.95, 0, 9.25, 5.35, "herring")
    k.room = "bath"; floor(0, 6.5, 4.8, 10, "micro")
    k.room = "living"; floor(4.95, 6.6, 7.1, 10, "micro", z=.002)
    # outer walls
    k.room = "living"
    wall(4.95, 10, 17.2, 10.2, [(7.75, 8.75, 0, 2.35)], outer="k")
    wall(17, 0, 17.2, 10, outer="r")
    k.room = "bath"; wall(-.2, 10, 4.95, 10.2, outer="k")
    wall(-.2, 6.6, 0, 10, outer="l")
    k.room = "primary"; wall(-.2, 0, 0, 6.6, outer="l")
    # inner walls
    wall(4.8, .04, 4.95, 6.5, [(5.45, 6.4, 0, 2.3)])
    wall(0, 6.5, 4.8, 6.65, [(3.45, 4.35, 0, 2.3)])
    k.room = "bath"; wall(4.8, 6.5, 4.95, 10)
    k.room = "living"
    wall(9.25, .04, 9.4, 5.35)
    wall(4.95, 5.2, 9.25, 5.35, [(8.05, 9.0, 0, 2.3)])
    wall(4.95, 6.5, 7.2, 6.65, [(5.7, 6.55, 0, 2.3)])
    wall(7.05, 6.65, 7.2, 10)
    # front: lintel and posts between the glass runs
    k.room = "living"
    for a, b, t in ((-.2, 17.2, 2.56),):
        k.box(a, 0, t, b, .15, H, "plaster", skip="t")
        k.quad((a, 0, H), (b, 0, H), (b, .15, H), (a, .15, H), "cap@home", atlas="flat")
    for a, b in ((-.2, .15), (4.65, 5.1), (9.1, 9.6), (16.85, 17.2)):
        k.box(a, 0, 0, b, .15, 2.56, "plaster", skip="tb")
    glazing(9.6, 16.85, 4, open_=1)
    k.room = "bed2"; glazing(5.1, 9.1, 3)
    k.room = "primary"; glazing(.15, 4.65, 3, open_=1)
    # ceilings
    k.room = "living"
    tray(9.4, .15, 17, 5.55, .6, cove=15)
    ceil(9.4, 5.55, 17, 10, LOW); ceil(4.95, 5.35, 9.4, 6.5, LOW); ceil(7.2, 6.5, 9.4, 10, LOW); ceil(4.95, 6.65, 7.05, 10, LOW)
    k.room = "primary"; tray(0, .15, 4.8, 6.5, .55, cove=13)
    k.room = "bed2"; tray(4.95, .15, 9.25, 5.2, .5, cove=12)
    k.room = "bath"; ceil(0, 6.65, 4.8, 10, 2.6)
    # linings
    k.room = "living"
    frame_opening(4.8, 4.95, 5.45, 6.4, 2.3, "y")
    frame_opening(8.05, 9.0, 5.2, 5.35, 2.3, "x")
    door(7.75, 8.75, 10.05, 2.35); k.box(7.75, 10.0, 0, 8.75, 10.2, .012, 'teak', skip='b'); k.box(7.7, 10.19, 0, 8.8, 10.2, 2.4, 'dark')
    door(5.7, 6.55, 6.575, 2.3)
    k.room = "primary"; frame_opening(3.45, 4.35, 6.5, 6.65, 2.3, "x")
    # skirting line, slim bronze
    k.room = "living"
    k.box(9.4, 0.15, 0, 9.415, 5.35, .07, "teak", skip="l"); k.box(16.985, .15, 0, 17, 9.4, .07, "teak", skip="r")
    for x, y in ((10.1, .55), (12.2, .55), (14.3, .55), (16.4, .55)):
        downlight(x, y, p=16)
    for x, y in ((10.3, 6.6), (12.6, 9.2), (14.2, 9.2), (15.8, 9.2), (13.2, 6.3), (16.2, 6.3)):
        downlight(x, y, p=24)
    for x in (5.6, 7.4):
        downlight(x, 5.92, p=16)
    downlight(8.25, 7.6, p=20); downlight(8.25, 9.2, p=18)
    k.room = "bath"
    for x, y in ((1.0, 7.5), (2.4, 9.0), (3.9, 7.5), (4.1, 9.2)):
        downlight(x, y, 2.6, p=20)


def living():
    k.room, k.atlas = "living", "furn"
    # slatted wall with a long console and a dark screen
    k.at(9.4, 0, 0, rz=PI / 2)     # local x -> +y, local -y -> +x
    slats(.75, 5.2, .0, LOW, 0, pitch=.075)
    k.box(1.6, -.075, 1.0, 3.75, -.042, 2.2, "screen")
    k.box(1.0, -.46, .28, 4.7, -.045, .55, "ash", grain=0)
    k.box(.98, -.48, .55, 4.72, -.045, .575, "quartz")
    for i in range(1, 4):
        k.box(1.0 + i * .925 - .002, -.462, .29, 1.0 + i * .925 + .002, -.459, .54, "dark")
    light("AREA", (2.85, -.25, .26), 7, WARM, size=3.4, size_y=.05)
    vase(4.35, -.25, .575, .34, .085);
    books(1.35, -.25, .575, 3, seed=1)
    k.at()
    branches(9.65, 4.35, .575 + .3, .62, seed=5)
    sofa()
    lounge(12.15, 4.55, 2.45); lounge(11.75, 1.35, .75)
    k.put([(11.55, 1.15, .012), (15.95, 1.15, .012), (15.95, 4.55, .012), (11.55, 4.55, .012)], [(0, 1, 2, 3)], "rug", uv=[(0, 0), (1.3, 0), (1.3, 1), (0, 1)])
    k.box(11.55, 1.15, 0, 15.95, 4.55, .012, "sand", skip="tb")
    round_table(13.75, 2.65, .52, .36); round_table(14.45, 3.35, .34, .46, top="teak")
    z = books(13.6, 2.5, .36, 3, seed=2); vase(13.95, 2.85, .36, .2, .07, "clay_pot"); branches(13.95, 2.85, .54, .5, n=6, seed=8)
    k.lathe([(0, 0), (.05, 0), (.11, .035), (.105, .038), (.045, .008), (0, .008)], "brass", loc=(14.45, 3.35, .46), n=28)
    # kite triptych above the sofa
    R = rotz(-PI / 2)
    for i, m in enumerate(("art1", "art2", "art3")):
        picture(.78, 1.09, m, (16.97, 3.70 - i * .95, 1.72), R)
    # arc floor lamp
    t = np.linspace(0, 1, 26)
    P = np.stack([16.55 - 1.15 * np.sin(t * PI * .62) ** 1.6, np.full_like(t, 5.05) - .55 * t, 2.12 * np.sin(t * PI * .62)], -1)
    k.tube(P, .012, "brass", n=8); k.cyl(.17, .03, "quartz", loc=(16.55, 5.05, 0), n=32, bev=.006)
    e = P[-1]
    globe_lamp(e[0], e[1], e[2] - .16, .13, 16)
    # paper lanterns over the seating
    for x, y, z, r, p in ((13.5, 2.5, 2.18, .2, 17), (14.1, 2.95, 2.42, .13, 9), (13.75, 3.15, 1.98, .1, 6)):
        globe_lamp(x, y, z, r, p, cord=H)
    plant(16.45, .62, h=2.05, n=11, r=.21, seed=4, leaf=.42)
    curtain(9.62, 10.35, .24, folds=8); curtain(16.0, 16.84, .24, folds=9, seed=2)

    # ---- pooja niche in the foyer
    k.at(7.2, 8.35, 0, rz=PI / 2)      # faces +x
    k.box(-.75, -.36, 0, .75, 0, .55, "quartz", skip="kb")
    k.box(-.78, -.39, .55, .78, 0, .6, "teak", skip="k", grain=0)
    k.box(-.75, -.02, .6, .75, 0, 2.35, "ash", skip="k")
    for s in (-1, 1):
        k.box(s * .75 - .03, -.36, .6, s * .75 + .03, 0, 2.35, "teak", grain=2)
    k.box(-.78, -.36, 2.35, .78, 0, 2.41, "teak", grain=0)
    # cusped arch panel
    a = np.linspace(0, PI, 57)
    rr = .52 + .035 * np.abs(np.sin(a * 4.5))
    xi, zi = rr * np.cos(a), 1.55 + rr * np.sin(a) * 1.15
    V = [(x, -.33, z) for x, z in zip(xi, zi)] + [(x, -.33, 2.35) for x in xi]
    n = len(xi)
    k.put(V, [(n + i, n + i + 1, i + 1, i) for i in range(n - 1)], "ash", uv=[(v[0], v[2]) for v in V])
    V2 = [(x, -.33, z) for x, z in zip(xi, zi)] + [(x, -.29, z) for x, z in zip(xi, zi)]
    k.put(V2, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "brass")
    for s in (-1, 1):
        q = [(s * .52, -.33, .6), (s * .72, -.33, .6), (s * .72, -.33, 2.35), (s * .52, -.33, 1.55)]
        k.put(q, [(0, 1, 2, 3)] if s > 0 else [(3, 2, 1, 0)], "ash", uv=[(v[0], v[2]) for v in q])
    k.lathe([(0, 0), (.15, 0), (.16, .02), (.11, .03), (.11, .06), (0, .06)], "brass", loc=(0, -.17, .6), n=30)
    k.lathe([(0, 0), (.055, .0), (.085, .05), (.075, .12), (.035, .16), (.05, .19), (.012, .24), (0, .27)], "brass", loc=(0, -.17, .66), n=26, crease=60)
    k.lathe([(.30, 0), (.315, .004), (.30, .008)], "brass", loc=(0, -.03, 1.35), n=48, R=rotx(PI / 2))
    k.lathe([(0, 0), (.27, 0), (.27, .006), (0, .006)], "brass", loc=(0, -.022, 1.35), n=48, R=rotx(PI / 2))
    for x in (-.42, -.26, .26, .42):
        k.lathe([(0, 0), (.022, 0), (.036, .018), (.03, .02), (0, .012)], "brass", loc=(x, -.2, .6), n=16)
        k.sphere(.009, "flame", loc=(x, -.2, .634), atlas="glow", sz=1.9, n=10)
        light("POINT", (x, -.2, .66), .45, (1, .55, .2), size=.02)
    for i in range(18):
        x = -.5 + i / 17
        z = 2.28 - .34 * (1 - (2 * i / 17 - 1) ** 2) * .5
        k.sphere(.028, "marigold" if i % 4 else "paint_cream", loc=(x, -.355, z), n=8, atlas="veg")
    light("AREA", (0, -.2, 2.3), 7, WARM, size=1.1, size_y=.08)
    k.at()
    # foyer: slim slat screen, bench
    for i in range(15):
        y = 8.45 + i * .1
        k.box(9.30, y, 0, 9.36, y + .035, LOW, "teak", grain=2, skip="tb")
    k.at(7.3 + .05, 6.98, 0, 0)
    k.at()
    # corridor art
    picture(.62, .62, "art5", (7.35, 5.365, 1.6), rotz(PI))
    light("SPOT", (7.35, 6.1, 2.6), 16, SOFT, size=.04, spot=50, rot=(.75, 0, 0))


def kitchen():
    k.room, k.atlas = "kitchen", "furn"
    # tall units
    k.box(12.55, 9.36, .08, 14.0, 10, LOW, "cab", skip="kbt")
    for x in (13.27,):
        k.box(x - .002, 9.355, .1, x + .002, 9.362, LOW, "dark")
    k.box(12.55, 9.42, 0, 17, 10, .08, "dark", skip="kbt")
    k.box(13.32, 9.345, .95, 13.93, 9.36, 1.55, "screen"); k.box(13.32, 9.345, 1.6, 13.93, 9.36, 1.98, "screen")
    k.rbox(.014, .03, .9, "brass", r=.005, seg=1, loc=(13.2, 9.335, .9))
    # base run, back wall then along the right wall
    k.box(14.0, 9.4, .08, 17, 10, .86, "cab", skip="kbt")
    k.box(16.4, 6.9, .08, 17, 9.4, .86, "cab", skip="rbkt"); k.box(16.46, 6.96, 0, 17, 9.4, .08, "dark", skip="rbt")
    k.box(14.0, 9.37, .86, 17, 10, .9, "quartz", skip="k"); k.box(16.37, 6.87, .86, 17, 9.37, .9, "quartz", skip="rk")
    for x in (14.6, 15.2, 15.8):
        k.box(x - .002, 9.396, .09, x + .002, 9.401, .85, "dark")
    for y in (7.5, 8.1, 8.75):
        k.box(16.396, y - .002, .09, 16.401, y + .002, .85, "dark")
    k.box(14.0, 9.385, .815, 16.4, 9.4, .83, "brass"); k.box(16.385, 6.9, .815, 16.4, 9.4, .83, "brass")
    # splash, shelf with light
    k.box(14.0, 9.985, .9, 17, 10, 1.62, "zellige", skip="kbt"); k.box(16.985, 6.9, .9, 17, 9.985, 1.62, "zellige", skip="rbt")
    k.box(14.0, 9.72, 1.62, 17, 10, 1.66, "teak", grain=0); k.box(16.72, 6.9, 1.62, 17, 9.72, 1.66, "teak", grain=1)
    k.quad((14.05, 9.96, 1.615), (16.9, 9.96, 1.615), (16.9, 9.93, 1.615), (14.05, 9.93, 1.615), "cove", atlas="glow")
    light("AREA", (15.5, 9.9, 1.60), 26, SOFT, size=2.8, size_y=.05); light("AREA", (16.9, 8.4, 1.60), 20, SOFT, size=.05, size_y=2.6)
    k.box(14.0, 9.66, 2.1, 17, 10, LOW, "ash", skip="kt", grain=2)
    for x in (14.75, 15.5, 16.25):
        k.box(x - .002, 9.655, 2.1, x + .002, 9.661, LOW, "dark")
    g = np.random.default_rng(3)
    for i in range(12):
        x = 14.2 + i * .2 + .05 * g.random()
        if i % 3 == 0:
            vase(x, 9.85, 1.66, .14 + .06 * g.random(), .045, "ceramic" if i % 2 else "clay_pot")
        else:
            k.lathe([(0, 0), (.03, 0), (.045, .05), (.042, .05), (.028, .006), (0, .006)], "ceramic", loc=(x, 9.85, 1.66), n=18)
    k.box(14.9, 9.5, .902, 15.6, 9.88, .906, "screen", skip="b")                  # hob
    k.tube([(16.72, 8.2, .9), (16.72, 8.2, 1.2), (16.68, 8.2, 1.27), (16.56, 8.2, 1.29), (16.5, 8.2, 1.25), (16.5, 8.2, 1.2)], .012, "brass", n=8)
    k.box(16.45, 7.95, .901, 16.68, 8.45, .903, "dark", skip="b")
    # stone island with fluted teak front
    k.box(13.5, 7.35, .06, 16.0, 8.25, .86, "teak", skip="tb", grain=2)
    n = 44
    for i in range(n):
        x = 13.5 + (i + .5) * 2.5 / n
        k.lathe([(.026, .06), (.026, .86)], "teak", n=6, loc=(x, 7.35, 0), a0=PI, a1=2 * PI)
    k.rbox(2.7, 1.12, .05, "quartz", r=.008, seg=1, loc=(14.75, 7.76, .86)); k.box(13.36, 7.22, .0, 13.41, 8.32, .87, "quartz", skip="b"); k.box(16.09, 7.22, 0, 16.14, 8.32, .87, "quartz", skip="b")
    for x in (13.95, 14.75, 15.55):
        stool(x, 6.98, PI)
    k.lathe([(0, 0), (.09, 0), (.2, .09), (.195, .095), (.08, .012), (0, .012)], "ceramic", loc=(14.3, 7.8, .91), n=32)
    for i in range(6):
        a = i * 1.05
        k.sphere(.042, "orange", loc=(14.3 + .075 * math.cos(a) * (i > 0), 7.8 + .075 * math.sin(a) * (i > 0), .985 + .03 * (i == 0)), n=14)
    k.rbox(.34, .22, .02, "teak", r=.008, loc=(15.5, 7.85, .91), R=rotz(.3))
    # brass bells over the island
    for x in (13.95, 14.75, 15.55):
        z = 1.72
        k.lathe([(.15, 0), (.145, .05), (.10, .13), (.035, .19), (.02, .24), (0, .24)], "brass", loc=(x, 7.78, z), n=30, crease=60)
        k.lathe([(.03, .186), (.095, .127), (.14, .05), (.147, 0)], "brass", loc=(x, 7.78, z), n=30, crease=60)
        k.sphere(.055, "globe", loc=(x, 7.78, z + .04), atlas="glow", n=16)
        k.tube([(x, 7.78, z + .24), (x, 7.78, 2.4), (x, 7.78, LOW)], .003, "bronze", n=5)
        light("SPOT", (x, 7.78, z + .03), 34, WARM, size=.06, spot=140)
    # dining
    x, y = 11.3, 7.7
    k.rbox(1.02, 2.3, .045, "teak", r=.018, loc=(x, y, .71), grain=1)
    for s in (-1, 1):
        k.box(x - .3, y + s * .72 - .06, 0, x + .3, y + s * .72 + .06, .71, "teak", skip="tb", grain=2)
    for i in (-1, 0, 1):
        dining_chair(x - .68, y + i * .7, PI / 2); dining_chair(x + .68, y + i * .7, -PI / 2)
        for s in (-1, 1):
            px, py = x + s * .32, y + i * .7
            k.lathe([(0, 0), (.09, 0), (.135, .012), (.132, .015), (.088, .005), (0, .005)], "ceramic", loc=(px, py, .755), n=30)
            k.lathe([(0, 0), (.028, 0), (.034, .09), (.031, .09), (.026, .006), (0, .006)], "brass", loc=(px - s * .12, py + .17, .755), n=16)
    k.sheet(lambda U, V: (x - .16 + .32 * U, y - 1.05 + 2.1 * V, .757 + 0 * U), 1, 1, "print", uvs=(.32, 2.1))
    vase(x, y, .757, .26, .08); branches(x, y, .98, .7, n=9, seed=12)
    for dy, z, r in ((-.6, 1.68, .15), (0, 1.86, .19), (.62, 1.62, .13)):
        globe_lamp(x + .02, y + dy, z, r, 17, cord=LOW)
    picture(.95, 1.27, "art4", (10.5, 9.97, 1.55), np.eye(3)); light("SPOT", (10.5, 9.1, 2.65), 22, SOFT, size=.04, spot=55, rot=(.7, 0, 0))
    k.rbox(1.7, .4, .5, "ash", r=.01, loc=(10.55, 9.78, .22), grain=0); k.cyl(.02, .22, "bronze", loc=(9.85, 9.78, 0)); k.cyl(.02, .22, "bronze", loc=(11.25, 9.78, 0))
    vase(10.0, 9.78, .72, .22, .09, "clay_pot"); books(11.05, 9.78, .72, 2, seed=1)
    k.room = "living"


def primary():
    k.room, k.atlas = "primary", "furn"
    y = 2.95
    # headboard wall: slats, upholstered panels, light ledge
    k.at(0, 0, 0, rz=PI / 2)       # local x -> +y, faces +x
    slats(.75, 5.2, 0, LOW, 0, pitch=.08, mat="ash")
    n = 7
    for i in range(n):
        w = 3.5 / n
        k.rbox(w - .008, .07, .82, "indigo", r=.03, seg=2, loc=(y - 1.75 + w * (i + .5), -.08, .32))
    k.box(y - 1.77, -.13, 1.15, y + 1.77, -.042, 1.18, "teak", grain=0)
    k.quad((y - 1.7, -.055, 1.183), (y + 1.7, -.055, 1.183), (y + 1.7, -.045, 1.183), (y - 1.7, -.045, 1.183), "cove", atlas="glow")
    light("AREA", (y, -.085, 1.19), 13, WARM, size=3.4, size_y=.03, rot=(PI, 0, 0))
    k.at()
    bed(.12, y, 1.86, 2.1)
    for s in (-1, 1):
        nightstand(.1, y + s * 1.32); table_lamp(.3, y + s * 1.32, .5)
    k.rbox(.46, 1.45, .13, "linen", r=.05, seg=3, loc=(2.62, y, .34));
    for s in (-1, 1):
        k.rbox(.4, .05, .34, "teak", r=.01, seg=1, loc=(2.62, y + s * .6, 0))
    k.box(.5, 1.0, 0, 3.5, 4.9, .012, "sand", skip="b")
    # wardrobe on the right wall
    k.box(4.2, 2.1, 0, 4.8, 5.2, LOW, "ash", skip="rtb", grain=2)
    for i in range(1, 6):
        yy = 2.1 + i * 3.1 / 6
        k.box(4.196, yy - .002, .05, 4.201, yy + .002, LOW, "dark")
        if i % 2:
            for s in (-1, 1):
                k.rbox(.022, .014, .7, "brass", r=.005, seg=1, loc=(4.185, yy + s * .04, .95))
    lounge(3.95, 1.15, -2.3, "clay")
    round_table(3.0, .72, .2, .45, top="quartz")
    vase(3.0, .72, .45, .16, .05, "ceramic");
    picture(.9, 1.2, "art4", (1.6, 6.47, 1.55), np.eye(3))
    light("SPOT", (1.6, 5.6, 2.62), 20, SOFT, size=.04, spot=55, rot=(.7, 0, 0))
    k.rbox(1.5, .4, .42, "teak", r=.012, loc=(1.6, 6.27, .2), grain=0); k.box(.95, 6.15, 0, 2.25, 6.4, .2, "dark", skip="tb")
    vase(1.05, 6.27, .62, .26, .08, "clay_pot"); branches(1.05, 6.27, .84, .55, n=6, seed=20)
    globe_lamp(2.15, 6.27, .74, .11, 6)
    for x, yy in ((.35, .55), (.35, 5.6), (3.9, 5.75)):
        downlight(x + .1, yy, p=14)
    for dx, z, r in ((0, 2.32, .15), (.28, 2.12, .1)):
        globe_lamp(2.4 + dx, 2.9 + dx * .6, z, r, 12, cord=H)
    plant(.45, .6, h=1.45, n=8, r=.17, seed=9, leaf=.34)
    curtain(.2, .85, .24, folds=7); curtain(3.95, 4.62, .24, folds=7, seed=1)


def bath():
    k.room, k.atlas = "bath", "furn"
    # tiled back wall with floating vanity
    k.box(.0, 9.985, 0, 4.8, 10, 2.6, "zellige", skip="kbt")
    k.box(1.35, 9.45, .52, 3.45, 9.985, .82, "teak", skip="k", grain=0)
    k.box(2.398, 9.446, .53, 2.402, 9.451, .81, "dark")
    k.rbox(2.14, .56, .035, "quartz", r=.006, seg=1, loc=(2.4, 9.705, .82))
    light("AREA", (2.4, 9.75, .51), 9, WARM, size=1.9, size_y=.05)
    for x in (1.9, 2.9):
        k.lathe([(0, 0), (.13, 0), (.2, .1), (.205, .13), (.195, .13), (.12, .02), (0, .015)], "ceramic", loc=(x, 9.68, .855), n=36, crease=60)
        k.tube([(x, 9.93, .855), (x, 9.93, 1.12), (x, 9.90, 1.16), (x, 9.80, 1.16), (x, 9.77, 1.13)], .011, "brass", n=8)
        k.lathe([(0, 0), (.36, 0), (.36, .012), (0, .012)], "mirror", loc=(x, 9.955, 1.62), R=rotx(PI / 2), n=56)
        k.lathe([(.36, -.004), (.374, 0), (.374, .016), (.36, .02)], "brass", loc=(x, 9.96, 1.62), R=rotx(PI / 2), n=56)
        k.lathe([(.33, 0), (.41, 0)], "cove", loc=(x, 9.978, 1.62), R=rotx(-PI / 2), n=56, atlas="glow")
        light("POINT", (x, 9.8, 1.62), 9, SOFT, size=.25)
    vase(3.3, 9.72, .855, .18, .045); grass(3.3, 9.72, 1.0, .3, 16, .02, seed=4)
    # freestanding tub
    def tub(U, V):
        a = U * 2 * PI
        prof = np.array([(.0, .02), (.30, .02), (.36, .06), (.40, .3), (.42, .56), (.40, .575), (.375, .55), (.35, .3), (.30, .13), (.0, .11)])
        t = V * (len(prof) - 1)
        r = np.interp(t, range(len(prof)), prof[:, 0]); z = np.interp(t, range(len(prof)), prof[:, 1])
        s = lambda c: np.sign(c) * np.abs(c) ** .82
        return .82 + r * s(np.cos(a)), 8.55 + r * 2.05 * s(np.sin(a)), z
    k.sheet(tub, 64, 45, "ceramic")
    k.tube([(1.45, 8.9, 0), (1.45, 8.9, .8), (1.42, 8.9, .86), (1.28, 8.9, .87), (1.22, 8.9, .83)], .014, "brass", n=8)
    k.rbox(.24, .8, .025, "teak", r=.006, seg=1, loc=(.82, 8.3, .578), R=rotz(PI / 2), grain=1)
    k.cyl(.035, .08, "candle", loc=(.68, 8.3, .604), n=16)
    # shower with fluted niche
    k.box(3.85, 8.05, .0, 3.862, 9.98, 2.1, "glass", atlas="glass", skip="bt")
    k.box(3.845, 8.03, 0, 3.868, 8.05, 2.1, "brass")
    k.box(4.785, 8.05, 0, 4.8, 9.985, 2.6, "zellige", skip="rbt")
    k.tube([(4.76, 9.0, 1.0), (4.76, 9.0, 2.2), (4.7, 9.0, 2.26), (4.42, 9.0, 2.26)], .011, "brass", n=8)
    k.cyl(.12, .012, "brass", loc=(4.4, 9.0, 2.235), n=36)
    # WC
    k.rbox(.52, .36, .1, "ceramic", r=.05, seg=3, loc=(4.5, 7.35, .34)); k.lathe([(0, .08), (.11, .08), (.17, .2), (.185, .36), (0, .36)], "ceramic", loc=(4.42, 7.35, 0), n=30, sx=1.35, crease=60)
    k.box(4.72, 6.95, 0, 4.8, 7.75, 1.15, "micro", skip="rb"); k.box(4.775 - .06, 7.27, .95, 4.72, 7.43, 1.05, "brass")
    k.rbox(.5, .75, .015, "indigo", r=.005, seg=1, loc=(2.4, 9.0, 0))
    # towel ladder
    for s in (-1, 1):
        k.tube([(2.0 + s * .22, 6.95, 0), (2.0 + s * .22, 6.7, 1.8)], .013, "teak", n=8)
    for z in (.4, .8, 1.2, 1.6):
        k.tube([(1.78, 6.95 - .139 * z, z), (2.22, 6.95 - .139 * z, z)], .011, "teak", n=8)
    k.sheet(lambda U, V: (1.82 + .36 * U, 6.95 - .139 * 1.2 + .03 * np.where(V < .5, -1, 1), 1.215 - np.abs(V - .5) * 1.1), 6, 24, "linen", uvs=(.4, 1.1), atlas="soft")
    plant(.5, 7.15, h=1.25, n=7, r=.15, seed=14, leaf=.3, pot="ceramic")


def bed2():
    k.room, k.atlas = "bed2", "furn"
    y = 3.05
    k.at(4.95, 0, 0, rz=PI / 2)
    k.box(y - 1.35, -.03, 0, y + 1.45, 0, 1.25, "teak", skip="k", grain=0)
    k.box(y - 1.35, -.07, 1.25, y + 1.45, 0, 1.28, "teak", grain=0)
    for i in range(3):
        k.rbox(.5, .07, .5, "clay", r=.03, loc=(y - .52 + i * .52, -.05, .52))
    k.at()
    bed(5.0, y, 1.5, 2.05, spread="clay", pil=("linen", "print2"))
    nightstand(4.98, y - 1.08); table_lamp(5.18, y - 1.08, .5, 8)
    R = rotz(PI / 2)
    picture(.72, .72, "art5", (4.98, y, 1.92), R)
    k.box(5.4, 1.3, 0, 8.2, 4.3, .012, "sand", skip="b")
    # desk on the right wall
    k.rbox(.6, 1.7, .035, "teak", r=.008, loc=(8.94, 1.55, .71), grain=1)
    k.rbox(.5, .42, .52, "ash", r=.01, loc=(8.96, 2.17, .19), grain=1); k.box(8.66, .74, 0, 9.22, .77, .71, "teak", grain=2)
    k.rbox(.03, .56, .34, "screen", r=.008, seg=1, loc=(9.08, 1.5, .86)); k.box(9.05, 1.46, .745, 9.1, 1.54, .9, "bronze"); k.rbox(.13, .36, .012, "paint_cream", r=.004, seg=1, loc=(8.82, 1.5, .745))
    table_lamp(9.05, .95, .745, 6)
    dining_chair(8.45, 1.5, PI / 2)
    # shelves
    for z in (1.55, 1.95):
        k.box(9.02, .75, z, 9.25, 2.4, z + .03, "teak", skip="r", grain=1)
        light("AREA", (9.2, 1.55, z - .01), 3, WARM, size=.03, size_y=1.5)
    g = np.random.default_rng(6)
    for z in (1.58, 1.98):
        yy = .85
        while yy < 1.75:
            t = .018 + .03 * g.random(); h = .17 + .1 * g.random()
            k.box(9.06, yy, z, 9.21, yy + t, z + h, ["paint_indigo", "paint_cream", "paint_clay", "cab"][int(g.random() * 4)], skip="b"); yy += t + .002
        vase(9.14, 2.12, z, .2, .06, "ceramic" if z < 1.8 else "clay_pot")
    # wardrobe on the back wall
    k.box(4.95, 4.62, 0, 7.75, 5.2, LOW, "ash", skip="kltb", grain=2)
    for i in range(1, 5):
        x = 4.95 + i * .56
        k.box(x - .002, 4.616, .05, x + .002, 4.621, LOW, "dark")
        if i % 2:
            for s in (-1, 1):
                k.rbox(.014, .022, .7, "brass", r=.005, seg=1, loc=(x + s * .04, 4.605, .95))
    globe_lamp(7.0, 2.6, 2.28, .17, 15, cord=H)
    for x, yy in ((5.3, .5), (8.8, .5), (8.5, 4.7)):
        downlight(x, yy, p=13)
    curtain(5.12, 5.7, .24, folds=6); curtain(8.55, 9.08, .24, folds=6, seed=1)
    plant(5.4, .62 + .15, h=1.15, n=6, r=.14, seed=19, leaf=.28, pot="ceramic")


def balcony():
    k.room, k.atlas = "balcony", "shell"
    floor(-.2, -2.4, 17.2, 0, "deck", z=-.02)
    k.box(-.2, -2.55, -.32, 17.2, -2.4, .04, "facade", skip="b")
    # slatted ceiling, single sided planks
    n = 22
    for i in range(n):
        y0 = -2.55 + i * 2.55 / n
        k.quad((-.2, y0 + .095, 2.72), (17.2, y0 + .095, 2.72), (17.2, y0, 2.72), (-.2, y0, 2.72), "deck", uv=[(.0 + i * .13, 0), (.0 + i * .13, 14), (.09 + i * .13, 14), (.09 + i * .13, 0)])
    k.quad((-.2, 0, 2.76), (17.2, 0, 2.76), (17.2, -2.55, 2.76), (-.2, -2.55, 2.76), "dark")
    for x in (-.2, 17.05):
        k.box(x, -2.55, -.02, x + .15, 0, 2.72, "facade", skip="tb")
        k.quad((x, -2.55, 2.72), (x + .15, -2.55, 2.72), (x + .15, 0, 2.72), (x, 0, 2.72), "cap@home", atlas="flat")
    k.atlas = "furn"
    # glass rail
    n = 9
    for i in range(n):
        a, b = -.05 + i * 17.1 / n, -.05 + (i + 1) * 17.1 / n
        k.quad((a + .02, -2.44, .04), (b - .02, -2.44, .04), (b - .02, -2.44, 1.06), (a + .02, -2.44, 1.06), "glass", atlas="glass")
    k.box(-.05, -2.465, 1.06, 17.05, -2.415, 1.1, "bronze")
    for x in (1.5, 4.8, 8.3, 11.0, 13.2, 15.6):
        downlight(x, -1.2, 2.72, p=30)
    # hinchko: the swing seat, teak plank on brass rods
    sx, sy = 12.9, -1.25
    k.at(sx, sy, 0, 0)
    k.rbox(1.75, .66, .055, "teak", r=.02, loc=(0, 0, .44), grain=0)
    k.rbox(1.66, .6, .09, "linen", r=.04, seg=3, loc=(0, 0, .495))
    for s in (-1, 1):
        for d in (-1, 1):
            x, y = s * .82, d * .28
            z0, z1 = .46, 2.72
            m = 12
            for j in range(m):
                a, b = z0 + (z1 - z0) * j / m, z0 + (z1 - z0) * (j + 1) / m
                k.tube([(x, y, a + .012), (x, y, (a + b) / 2), (x, y, b - .012)], .007, "brass", n=6, atlas="veg")
                k.sphere(.016, "brass", loc=(x, y, b), n=8, atlas="veg")
        k.tube([(s * .82, -.28, .72), (s * .82, 0, .73), (s * .82, .28, .72)], .012, "teak", n=8)
    k.tube([(-.82, .28, .82), (0, .285, .83), (.82, .28, .82)], .014, "teak", n=8)
    for x, m, a in ((-.55, "print", .15), (-.12, "clay", -.12), (.45, "indigo", .1)):
        k.cushion(.46, .46, .18, m, loc=(x, .16, .80), R=rotz(a) @ rotx(PI / 2 - .3))
    k.at()
    # low table and chairs, planters
    lounge(6.35, -1.05, PI * 1.12, "sand"); lounge(8.1, -1.05, PI * .88, "sand"); round_table(7.22, -1.25, .27, .4, top="quartz")
    k.lathe([(0, 0), (.04, 0), (.05, .1), (.045, .1), (.036, .006), (0, .006)], "brass", loc=(7.22, -1.25, .4), n=18)
    for x0, w, sd in ((.15, 2.6, 1), (3.6, 1.6, 2), (9.5, 1.5, 3), (15.0, 1.8, 4)):
        k.box(x0, -2.3, -.02, x0 + w, -1.98, .38, "micro", skip="b");
        for i in range(int(w / .16)):
            grass(x0 + .1 + i * .16, -2.14, .36, .55, 16, .08, seed=sd * 50 + i)
    plant(16.35, -.6, h=2.0, n=10, r=.22, seed=30, leaf=.42); plant(.55, -.62, h=1.7, n=9, r=.2, seed=31, leaf=.36)
    plant(10.6, -.45, h=1.3, n=7, r=.16, seed=33, leaf=.3, pot="ceramic")


def make():
    shell(); living(); kitchen(); primary(); bath(); bed2(); balcony()
    return k
