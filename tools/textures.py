"""Generates every tiling texture and artwork used by the home (numpy only, nothing downloaded)."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "tex"
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(22)


def hexc(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def noise(w, h, fx, fy, seed, octaves=4):
    """Tiling value noise; fx, fy = cells across the tile."""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        g = r.random((fy, fx))
        y = np.arange(h) / h * fy
        x = np.arange(w) / w * fx
        yi, xi = y.astype(int), x.astype(int)
        ty, tx = y - yi, x - xi
        ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
        a = g[np.ix_(yi % fy, xi % fx)]
        b = g[np.ix_(yi % fy, (xi + 1) % fx)]
        c = g[np.ix_((yi + 1) % fy, xi % fx)]
        d = g[np.ix_((yi + 1) % fy, (xi + 1) % fx)]
        TX, TY = tx[None, :], ty[:, None]
        out += amp * ((a * (1 - TX) + b * TX) * (1 - TY) + (c * (1 - TX) + d * TX) * TY)
        tot += amp
        amp *= .5
        fx, fy = fx * 2, fy * 2
    return out / tot


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


def save(name, arr, q=88):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    im.save(f"{OUT}/{name}.jpg", quality=q)


def wood(name, dark, light, planks=0, size=1024, seed=1, knots=.5):
    """Grain runs vertically."""
    h = w = size
    warp = noise(w, h, 4, 2, seed) * 1.6
    x = np.arange(w)[None, :] / w
    ring = noise(w, h, 24, 2, seed + 1, 3)
    grain = .5 + .5 * np.sin((x * 14 + warp * knots * 2.2 + ring * .9) * 2 * np.pi)
    grain = grain ** 1.5
    fine = noise(w, h, 256, 6, seed + 2, 2)
    t = np.clip(.18 + .38 * grain * ring * 1.6 + .5 * (fine - .5) + .35 * (ring - .4), 0, 1)
    img = mix(hexc(light), hexc(dark), t)
    if planks:
        pw = w // planks
        for i in range(planks):
            tone = 1 + (rng.random() - .5) * .16
            roll = rng.integers(0, h)
            s = np.roll(img[:, i * pw:(i + 1) * pw], roll, 0) * tone
            img[:, i * pw:(i + 1) * pw] = s
            j = rng.integers(0, h)
            img[j:j + 2, i * pw:(i + 1) * pw] *= .55
            img[:, i * pw:i * pw + 2] *= .5
    save(name, img)


def herringbone(name, dark, light, size=1024):
    """Straight-laid 45 degree free block herringbone, tiling."""
    n = 8                         # block length / width ratio is 4:1
    u = size // (n * 2)
    base = Image.open(f"{OUT}/_plank.png").convert("RGB")
    B = np.asarray(base) / 255.
    img = np.zeros((size, size, 3))
    L, W = 4 * u * 2, u * 2
    cells = size // W
    for cy in range(cells):
        for cx in range(cells):
            k = (cx - cy) % 8
            # each cell belongs either to a horizontal or a vertical block
            if k < 4:
                off, horiz = k, True
                bid = (cx - k, cy, 0)
            else:
                off, horiz = 7 - k, False
                bid = (cx, cy - (7 - k), 1)
            r = np.random.default_rng(abs(hash((bid[0] % cells, bid[1] % cells, bid[2]))) % 2**32)
            ox, oy = r.integers(0, B.shape[1] - W), r.integers(0, B.shape[0] - L)
            patch = B[oy:oy + L, ox:ox + W] * (1 + (r.random() - .5) * .2)
            seg = patch[off * W:(off + 1) * W].copy()
            seg[:, :2] *= .6
            if off == 0:
                seg[:2] *= .6
            if horiz:
                seg = seg.transpose(1, 0, 2)
            img[cy * W:(cy + 1) * W, cx * W:(cx + 1) * W] = seg
    save(name, img, 90)


def stone(name, base, vein, tiles=2, size=2048, grout="#b9b2a6", amt=.35):
    n1 = noise(size, size, 3, 3, 40, 6)
    n2 = noise(size, size, 5, 5, 41, 6)
    ridge = 1 - np.abs(2 * n1 - 1)
    v = np.clip((ridge - .93) / .07, 0, 1) ** 2 * n2 * amt * 1.8
    cloud = (noise(size, size, 6, 6, 43, 5) - .5) * .09
    speck = (noise(size, size, 256, 256, 44, 2) - .5) * .05
    img = mix(hexc(base), hexc(vein), np.clip(v, 0, 1)) * (1 + cloud + speck)[..., None]
    if tiles:
        s = size // tiles
        for i in range(tiles):
            for j in range(tiles):
                img[i * s:(i + 1) * s, j * s:(j + 1) * s] *= 1 + (rng.random() - .5) * .035
        for i in range(tiles):
            img[i * s:i * s + 3] = hexc(grout)
            img[:, i * s:i * s + 3] = hexc(grout)
    save(name, img)


def weave(name, color, contrast=.16, size=512, n=64, seed=7):
    y, x = np.mgrid[0:size, 0:size] / size
    a = np.sin(x * n * 2 * np.pi)
    b = np.sin(y * n * 2 * np.pi)
    chk = ((np.floor(x * n) + np.floor(y * n)) % 2) * 2 - 1
    t = np.where(chk > 0, np.abs(a), np.abs(b))
    m = noise(size, size, 8, 8, seed, 5) - .5
    img = hexc(color)[None, None] * (1 + contrast * (t - .6) + m * .16)[..., None]
    save(name, img)


def plaster(name, color, size=1024):
    m = noise(size, size, 5, 5, 12, 6) - .5
    f = noise(size, size, 40, 30, 13, 4) - .5
    save(name, hexc(color)[None, None] * (1 + m * .10 + f * .05)[..., None])


def zellige(name, color, n=10, size=1024):
    img = np.zeros((size, size, 3))
    s = size / n
    c = hexc(color)
    y, x = np.mgrid[0:size, 0:size]
    for i in range(n):
        for j in range(n):
            y0, y1, x0, x1 = int(i * s), int((i + 1) * s), int(j * s), int((j + 1) * s)
            tone = 1 + (rng.random() - .5) * .55
            gx, gy = (rng.random(2) - .5) * .35
            yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0] / s - .5
            img[y0:y1, x0:x1] = c * (tone * (1 + gx * xx + gy * yy))[..., None]
            img[y0:y0 + 3, x0:x1] = hexc("#8d938a")
            img[y0:y1, x0:x0 + 3] = hexc("#8d938a")
    save(name, img * (1 + (noise(size, size, 30, 30, 5) - .5) * .12)[..., None])


def rug(name, a, b, size=1024):
    """Dhurrie: stepped diamonds in two tones, our own drawing."""
    y, x = np.mgrid[0:size, 0:size] / size
    n = 5
    u, v = (x * n) % 1 - .5, (y * n) % 1 - .5
    st = np.floor((np.abs(u) + np.abs(v)) * 10) / 10
    pat = ((st * 10) % 4 < 1).astype(float) * .55 + (st < .1) * .4
    edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    pat = np.where(edge < .035, .9, np.where(edge < .05, 0, pat))
    rib = .5 + .5 * np.sin(y * 260 * 2 * np.pi / 2)
    n1 = noise(size, size, 90, 90, 3, 3) - .5
    save(name, mix(hexc(a), hexc(b), pat) * (1 + .10 * (rib - .5) + .25 * n1)[..., None], 90)


def blockprint(name, bg, ink, dot, size=512):
    """Block-print cushion cloth: eight petal rosettes on a half-drop grid."""
    y, x = np.mgrid[0:size, 0:size] / size
    img = np.broadcast_to(hexc(bg), (size, size, 3)).copy()
    for ox, oy in ((0, 0), (.125, .125)):
        u, v = ((x + ox) * 4) % 1 - .5, ((y + oy) * 4) % 1 - .5
        r, th = np.hypot(u, v), np.arctan2(v, u)
        pet = r < .2 + .1 * np.cos(8 * th)
        img[pet] = hexc(ink)
        img[(r < .13) & (r > .10)] = hexc(bg)
        img[r < .06] = hexc(dot)
    save(name, img * (1 + (noise(size, size, 60, 60, 9, 3) - .5) * .2)[..., None])


def canvas(img):
    a = np.asarray(img, float) / 255
    n = np.random.default_rng(4).normal(0, .018, a.shape[:2])
    t = noise(a.shape[1], a.shape[0], 40, 40, 8, 4) - .5
    return a * (1 + n + t * .10)[..., None]


def art():
    """Kite-festival triptych, dune print and a corridor panel. All original."""
    S = 2
    W, H = 1500 * S, 700 * S
    im = Image.new("RGB", (W, H), "#e9e0cf")
    d = ImageDraw.Draw(im)
    d.ellipse([W * .60, H * .12, W * .60 + H * .42, H * .54], fill="#e2a63d")
    for i, (c, base, amp, ph) in enumerate([("#b9bfc4", .62, .05, 0), ("#6d7f96", .72, .06, 2), ("#2c3f66", .84, .05, 4)]):
        pts = [(x, H * (base + amp * np.sin(x / W * 7 + ph) + amp * .5 * np.sin(x / W * 17 + ph * 2))) for x in range(0, W + 20, 20)]
        d.polygon(pts + [(W, H), (0, H)], fill=c)

    def kite(cx, cy, s, rot, a, b):
        R = np.array([[np.cos(rot), -np.sin(rot)], [np.sin(rot), np.cos(rot)]])
        P = lambda *p: tuple(R @ np.array(p) * s + (cx, cy))
        d.polygon([P(0, -1), P(.8, 0), P(0, 1)], fill=a)
        d.polygon([P(0, -1), P(-.8, 0), P(0, 1)], fill=b)
        d.polygon([P(0, 1), P(.22, 1.35), P(-.22, 1.35)], fill=a)
        q = [P(0, 1.2 + t * 4) for t in np.linspace(0, 1, 30)]
        q = [(x + np.sin(i / 5) * s * .18, y) for i, (x, y) in enumerate(q)]
        d.line(q, fill="#4a4a4a", width=3 * S)

    kite(W * .16, H * .27, 105 * S, .35, "#26406f", "#c4572e")
    kite(W * .44, H * .40, 74 * S, -.3, "#e2a63d", "#26406f")
    kite(W * .86, H * .22, 88 * S, -.42, "#c4572e", "#f3ede0")
    kite(W * .53, H * .15, 40 * S, .2, "#c4572e", "#26406f")
    im = im.resize((1500, 700), Image.LANCZOS)
    A = canvas(im)
    for i in range(3):
        save(f"art{i + 1}", A[:, i * 500:(i + 1) * 500], 92)
    im = Image.new("RGB", (900, 1200), "#ece5d8")
    d = ImageDraw.Draw(im)
    d.ellipse([310, 190, 590, 470], fill="#c4572e")
    for i in range(9):
        y = 560 + i * 66
        pts = [(x, y + 46 * np.sin(x / 900 * 5 + i * .55)) for x in range(0, 901, 10)]
        d.line(pts, fill="#2c3f66", width=6 + i * 3)
    save("art4", canvas(im), 92)
    im = Image.new("RGB", (900, 900), "#26406f")
    d = ImageDraw.Draw(im)
    for k in range(8, 0, -1):
        r = k * 50
        d.polygon([(450, 450 - r), (450 + r, 450), (450, 450 + r), (450 - r, 450)], fill=["#e2a63d", "#26406f", "#ece5d8", "#c4572e"][k % 4])
    save("art5", canvas(im), 92)


wood("teak", "#6b4226", "#b98352", seed=3)
wood("ash", "#b08e68", "#dcc4a0", seed=9, knots=.35)
wood("deck", "#5f3f28", "#9a6e48", planks=8, seed=15)
wood("_p", "#8f6a45", "#c9a378", seed=21, knots=.3)
Image.open(f"{OUT}/_p.jpg").save(f"{OUT}/_plank.png")
herringbone("herring", None, None)
stone("floor", "#ded8cd", "#b9ad98", tiles=2, amt=.22)
stone("quartz", "#efece6", "#8f8b86", tiles=0, size=1024, amt=.6)
stone("micro", "#b9b3a8", "#97907f", tiles=0, size=1024, amt=.1)
plaster("plaster", "#f0eadf")
weave("linen", "#f3eee4", .10)
weave("indigo", "#2b4170", .22)
weave("clay", "#b3603c", .2)
weave("sand", "#cdc0a8", .2)
zellige("zellige", "#476a5e")
rug("rug", "#dcd2bf", "#34497a")
blockprint("print", "#2b4170", "#e9e0cf", "#c4572e")
blockprint("print2", "#e9e0cf", "#b3603c", "#2b4170")
art()
for f in ("_p.jpg", "_plank.png"):
    os.remove(f"{OUT}/{f}")
print("textures", len(os.listdir(OUT)))
