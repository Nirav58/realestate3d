"""Strips of a 360 picture -> one picture, at a chosen brightness.  python join.py <texdir> <dir> <room>=<exposure>[,<cool>] ...  cool: 0 as rendered, .1 a cooler white balance"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
jobs = sys.argv[3:]; sys.argv = ["join", "develop", sys.argv[1], sys.argv[2]]
from photo import *
from PIL import Image
render_setup(1); sc.render.image_settings.color_depth = "8"
for j in jobs:
    n, e = j.split("="); e, _, cool = e.partition(","); cool = float(cool or 0); sc.view_settings.exposure = float(e); S = []
    for i in range(4): develop(os.path.abspath(f"{OUT}/{n}_{i}.exr"), f"{OUT}/tmp.png"); S.append(np.asarray(Image.open(f"{OUT}/tmp.png").convert("RGB")).astype(np.float32))
    H = S[0].shape[0]; W = H * 2; o = np.zeros((H, W, 3), np.float32); t = np.zeros((1, W, 1), np.float32)
    for i, a in enumerate(S):
        x = max(0, i * W // 4 - 64); k = np.ones(a.shape[1], np.float32); f = np.linspace(0, 1, 130)[1:-1]
        if i: k[:128] = f
        if i < 3: k[-128:] = f[::-1]
        o[:, x:x + a.shape[1]] += a * k[None, :, None]; t[:, x:x + a.shape[1]] += k[None, :, None]
    o /= t; o /= 255; o[..., 0] **= 1 + cool * .45; o[..., 2] **= 1 - cool; o *= 255; Image.fromarray((o + .5).clip(0, 255).astype("uint8")).save(f"{OUT}/{n}.png"); print(n, e, o.shape, 'mean', o.mean((0, 1)).round(), flush=True)
os.remove(f"{OUT}/tmp.png")
