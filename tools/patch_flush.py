"""One-off repair of the version 1 light map: two inside walls ended flush with the front wall and baked black stripes on it.
Fills the stripes from the wall on both sides. Not needed again once the home is re-baked (home.py is fixed)."""
import sys
import numpy as np
from PIL import Image
for f in ("assets/lm_shell.webp", "assets/lm_shell_s.webp"):
    im = np.asarray(Image.open(f).convert("RGB")).astype(float); H, W = im.shape[:2]; o = im.copy()
    # each quad: u range, then v at x0 and x1 (metres along the front), black stripes a..b
    for u0, u1, v0, v1, x0, x1, bands in ((.1599, .1712, .9992, .497, -.2, 17.2, ((4.8, 4.95), (9.25, 9.4))), (.9182, .9922, .7267, .7137, 4.65, 5.1, ((4.8, 4.95),)), (.9182, .9922, .7574, .743, 9.1, 9.6, ((9.25, 9.4),))):
        a, b = int(u0 * W) - 2, int(np.ceil(u1 * W)) + 2; px = lambda x: (v0 + (x - x0) / (x1 - x0) * (v1 - v0)) * H
        for s, e in bands:
            r0, r1 = sorted((px(s - .05), px(e + .05))); r0, r1 = int(np.floor(r0)) - 1, int(np.ceil(r1)) + 1; c = o[int((px(s) + px(e)) / 2), a + 3:b - 3].mean()
            k = np.linspace(0, 1, r1 - r0 + 1)[:, None, None]; o[r0:r1 + 1, a:b] = im[r0 - 1, a:b][None] * (1 - k) + im[r1 + 1, a:b][None] * k; print(f, "middle before", round(c, 1), "after", round(o[(r0 + r1) // 2, a + 3:b - 3].mean(), 1), "rows", r0, r1)
    if "-n" not in sys.argv: Image.fromarray(o.round().clip(0, 255).astype("uint8")).save(f, lossless=True, quality=100, method=6)
