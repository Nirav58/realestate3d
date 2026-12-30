"""Re-develop the raw 360 exposures with a different brightness, no rendering.
  python develop.py <texdir> <outdir> <raw.exr>=<exposure> ..."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
jobs = sys.argv[3:]; sys.argv = ["develop", "develop", sys.argv[1], sys.argv[2]]
from photo import *
render_setup(1); sc.render.image_settings.color_depth = "8"
for j in jobs:
    raw, e = j.split("="); sc.view_settings.exposure = float(e); develop(os.path.abspath(raw), f"{OUT}/{os.path.basename(raw)[:-4]}.png"); print(raw, e)
