#!/bin/sh
# Turns raw bakes into the files the site loads:  tools/pack.sh <home bake dir> <site bake dir> <texture dir>
set -e
G=${GLTF:-npx @gltf-transform/cli}; R=$(cd "$(dirname "$0")/.." && pwd)
$G meshopt "$1/home_raw.glb" "$R/assets/home.glb" --quantize-position 16 --quantize-texcoord 16 --quantize-normal 10
$G meshopt "$2/site_raw.glb" "$R/assets/site.glb" --quantize-position 16 --quantize-texcoord 16 --quantize-normal 10
python3 - "$1" "$2" "$3" "$R/assets" <<'P'
import sys, glob, os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
h, s, t, o = sys.argv[1:]
for d, names in ((h, ("shell", "furn", "soft")), (s, ("site", "mod"))):
    for n in names:
        im = Image.open(f"{d}/lm_{n}.png").convert("RGB"); im.save(f"{o}/lm_{n}.webp", lossless=n == "shell", quality=97, method=5)   # walls show every compression block, so keep them lossless
        if d == h: im.resize((im.width // 2,) * 2, Image.BOX).save(f"{o}/lm_{n}_s.webp", lossless=n == "shell", quality=95, method=5)
for f in glob.glob(f"{t}/*.jpg"):
    Image.open(f).save(f"{o}/tex/{os.path.basename(f)[:-4]}.webp", quality=84, method=6)
P
