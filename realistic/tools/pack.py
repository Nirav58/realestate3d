"""Rendered pictures -> web files.  python pack.py <rooms+plan dir> <tower views dir>
Three sizes each: _s arrives first, _m is for phones, the bare name is the sharp one."""
import os, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
R, O = sys.argv[1:3]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img")
for d in ("room", "city", "thumb"): os.makedirs(f"{D}/{d}", exist_ok=True)
FACE = dict(living=(.644, .5), balcony=(.86, .5), kitchen=(.64, .5), primary=(.36, .5), bed2=(.36, .5), bath=(.40, .5), foyer=(.38, .5), living2=(.36, .5))
SPOT = dict(living=((10.2, 1.0), (15.6, 3.6)), balcony=((9.35, -.75), (15.4, -2.9)), kitchen=((10, 5.2), (15.2, 9.2)), primary=((4.1, 5.75), (.5, 2.3)), bed2=((8.6, 4.45), (5.6, 1.9)), bath=((3.75, 7), (1.9, 9.7)), foyer=((10.3, 6.35), (7.3, 8.3)), living2=((15.1, 5.35), (10, 1.2)))
import math
import numpy as np
for n, (a, b) in SPOT.items():
    f = f"{R}/{n}.png"
    if not os.path.exists(f): print("missing", n); continue
    im = Image.open(f).convert("RGB"); im.save(f"{D}/room/{n}.webp", quality=82, method=5); im.resize((4096, 2048), Image.LANCZOS).save(f"{D}/room/{n}_m.webp", quality=80, method=5); im.resize((2048, 1024), Image.LANCZOS).save(f"{D}/room/{n}_s.webp", quality=72, method=6)
    # thumbnail: a flat view cut out of the 360 picture
    p = np.asarray(im); yaw = math.atan2(b[0] - a[0], b[1] - a[1]); W, H = 640, 400; k = math.tan(math.radians(39)); x, y = np.meshgrid((np.arange(W) / W * 2 - 1) * k, (np.arange(H) / H * 2 - 1) * k * H / W + .13)
    d = np.stack([x, np.ones_like(x), -y], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); az = np.arctan2(d[..., 0], d[..., 1]) + yaw; u = ((.5 + az / 2 / np.pi) % 1 * p.shape[1]).astype(int) % p.shape[1]; v = ((.5 - np.arcsin(d[..., 2]) / np.pi) * p.shape[0]).astype(int).clip(0, p.shape[0] - 1)
    Image.fromarray(p[v, u]).resize((320, 200), Image.LANCZOS).save(f"{D}/thumb/{n}.webp", quality=84)
if os.path.exists(f"{R}/plan.png"): Image.open(f"{R}/plan.png").save(f"{D}/plan.webp", quality=88, method=5)
for i in range(9):
    f = f"{O}/view{i}.png"
    if not os.path.exists(f): print("missing view", i); continue
    im = Image.open(f).convert("RGB")
    for q, w, k in (("", 3840, 82), ("_m", 2560, 80), ("_s", 1280, 72)): (im if w == im.width else im.resize((w, w * 9 // 16), Image.LANCZOS)).save(f"{D}/city/{i}{q}.webp", quality=k, method=5)
if os.path.exists(f"{O}/sky.png"): Image.open(f"{O}/sky.png").convert("RGB").save(f"{D}/city/sky.webp", quality=90, method=6)
T = os.path.join(os.path.dirname(O.rstrip("/")), "turn")
if os.path.isdir(T):
    os.makedirs(f"{D}/turn", exist_ok=True)
    for f in sorted(os.listdir(T)):
        if f.startswith("turn") and f.endswith(".png"): Image.open(f"{T}/{f}").convert("RGB").save(f"{D}/turn/{f[4:7]}.webp", quality=76, method=5)
