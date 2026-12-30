"""Entry point, see photo.py for the commands."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from photo import *

if MODE in ("still", "room"):
    w, spp = int(ARGS[0]), int(ARGS[1]); K, root = build_home(FLOOR_Z); surroundings(plot=False, near=False); sky(); render_setup(spp)
    for n in ARGS[2:] or [c for c in CAMS if c != 'arm']:
        p, t, f = CAMS[n]; P = lambda q: (q[0] + 1, q[1], q[2] + FLOOR_Z)
        if MODE == "still": shoot(f"{OUT}/{n}.png", P(p), P(t), f, w=w, h=int(w * .6))
        elif not os.path.exists(f"{OUT}/{n}.png"): shoot(f"{OUT}/{n}.png", P(p), pano=True, w=w, h=w // 2)


def site():
    """Reuse the tower and plot modelled for version 1."""
    import geo
    src = open(os.path.join(HERE, "..", "..", "tools", "site.py")).read().split("\nM = {")[0]
    keep = sys.argv; sys.argv = ["site", "bake", TEX, OUT, "1", "1"]; ns = {"__file__": os.path.join(HERE, "..", "..", "tools", "site.py"), "__name__": "site_parts"}; exec(compile(src, "site.py", "exec"), ns); sys.argv = keep
    k = ns["k"]; ns["once"]()
    for a in list(k.parts): k.build(a, material)
    k.parts = {}; ns["module"](); parts = {a: k.build(a, material) for a in list(k.parts)}
    for f in range(ns["FLOORS"]):
        for s in (1, -1):
            for o in parts.values():
                c = o.copy(); c.location = (s, 0, ns["BASE"] + f * ns["FH"]); c.scale = (s, 1, 1); sc.collection.objects.link(c)
    for o in parts.values(): bpy.data.objects.remove(o)
    for x, y, z, p in ns["LAMPS"]:
        d = bpy.data.lights.new("p", "SPOT"); d.energy = p * .5; d.color = (1, .72, .44); d.spot_size = math.radians(150); d.spot_blend = 1; d.shadow_soft_size = .15
        o = bpy.data.objects.new("p", d); o.location = (x, y, z); sc.collection.objects.link(o)


# the orbit used by the website: frame i looks from angle A0 + i * STEP (0 = straight from the river)
A0, STEP, FRAMES, RADIUS, EYE, AIM, FOV = -72., 3., 49, 300., 58., 57., 50.


def orbit_pose(i):
    a = math.radians(A0 + i * STEP); return (RADIUS * math.sin(a), -RADIUS * math.cos(a) - 4, EYE), (0, 4, AIM)


if MODE == "orbit":
    w, spp, a, b = map(int, ARGS[:4]); every = int(ARGS[4]) if len(ARGS) > 4 else 1
    site(); add_plot_trees(surroundings()); sky(); render_setup(spp); sc.view_settings.exposure = -.45
    for i in range(a, b, every):
        if not os.path.exists(f"{OUT}/orbit{i:02d}.png"): p, t = orbit_pose(i); shoot(f"{OUT}/orbit{i:02d}.png", p, t, FOV, w=w, h=w * 9 // 16)

if MODE == "plan":
    w, spp = int(ARGS[0]), int(ARGS[1]); K, root = build_home(0, 0); sky(); render_setup(spp)
    # the roof is invisible to the camera only, so the rooms keep their light
    n = material("ceil@x")
    for base in ("ceil", "deck", "dark", "cove"):
        m = cache.get(base)
        if not m: continue
        t = m.node_tree; out = [x for x in t.nodes if x.type == "OUTPUT_MATERIAL"][0]; src = out.inputs[0].links[0].from_socket
        g = t.nodes.new("ShaderNodeNewGeometry"); lp = t.nodes.new("ShaderNodeLightPath"); ma = t.nodes.new("ShaderNodeMath"); ma.operation = "MULTIPLY"; t.links.new(g.outputs["Backfacing"], ma.inputs[0]); t.links.new(lp.outputs["Is Camera Ray"], ma.inputs[1])
        tr = t.nodes.new("ShaderNodeBsdfTransparent"); mx = t.nodes.new("ShaderNodeMixShader"); t.links.new(ma.outputs[0], mx.inputs[0]); t.links.new(src, mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = "RGBA"
    shoot(f"{OUT}/plan.png", (8.5, -10.6, 21.5), (8.5, 3.35, 0), 40, w=w, h=int(w * .72))

if MODE == "mesh":
    # bare geometry, only positions; the pictures are projected on it while walking
    import home
    K = home.make(); keep = []
    for a in ("shell", "furn", "soft", "flat"): keep.append(K.build(a, material))
    for o in keep:
        o.data.materials.clear()
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/shape_raw.glb", use_selection=True, export_format="GLB", export_normals=False, export_texcoords=False, export_materials="NONE", export_animations=False)
