"""Entry point, see photo.py for the commands."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from photo import *

if MODE in ("still", "room"):
    w, spp = int(ARGS[0]), int(ARGS[1]); K, root = build_home(FLOOR_Z); import marina; marina.city(plot=False); marina.day_sky(); render_setup(spp)
    for n in ARGS[2:] or [c for c in CAMS if c != 'arm']:
        p, t, f = CAMS[n]; P = lambda q: (q[0] + 1, q[1], q[2] + FLOOR_Z)
        if MODE == "still": shoot(f"{OUT}/{n}.png", P(p), P(t), f, w=w, h=int(w * .6))
        else:
            # four overlapping strips: a whole 8K picture does not fit in memory while it is being denoised
            r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_y, r.border_max_y = 0, 1
            for i in range(4):
                r.border_min_x, r.border_max_x = max(0, i * w // 4 - 64) / w, min(w, (i + 1) * w // 4 + 64) / w
                if not os.path.exists(f"{OUT}/{n}_{i}.png"): shoot(f"{OUT}/{n}_{i}.png", P(p), pano=True, w=w, h=w // 2)
            r.use_border = False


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


# the nine places around the tower from which it is photographed; angle 0 looks straight in from the water
VIEWS, RADIUS, EYE, AIM, FOV = [-64, -48, -32, -16, 0, 16, 32, 48, 64], 318., 40., 47., 57.


def view_pose(i):
    a = math.radians(VIEWS[i]); return (RADIUS * math.sin(a), -RADIUS * math.cos(a) + 4, EYE), (0, 4, AIM)


if MODE in ("tower", "turn"):
    import marina
    w, spp = int(ARGS[0]), int(ARGS[1]); marina.our_tower(); marina.city(); marina.day_sky(); render_setup(spp); sc.view_settings.view_transform = "Khronos PBR Neutral"; sc.view_settings.look = "None"; sc.view_settings.exposure = float(os.environ.get("EXPO", "-.6")); sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 16
    if MODE == "turn":
        # smaller pictures every 2 degrees, shown only while the tower is turning; named by degrees from the first view
        t0 = time.time()
        for d in map(int, ARGS[2:] or [d for s in (2, 1) for d in range(s * 2 if s == 2 else 2, 128, 4) if d % 16]):
            if os.path.exists(f"{OUT}/turn{d:03d}.png"): continue
            a = math.radians(d - 64); shoot(f"{OUT}/turn{d:03d}.png", (RADIUS * math.sin(a), -RADIUS * math.cos(a) + 4, EYE), (0, 4, AIM), FOV, w=w, h=w * 9 // 16, raw_too=True); os.remove(f"{OUT}/turn{d:03d}.exr"); print("turn", d, round(time.time() - t0), flush=True)
        sys.exit()
    for i in map(int, ARGS[2:] or range(9)):
        if not os.path.exists(f"{OUT}/view{i}.png"): p, t = view_pose(i); shoot(f"{OUT}/view{i}.png", p, t, FOV, w=w, h=w * 9 // 16, raw_too=True)

if MODE == "plan":
    w, spp = int(ARGS[0]), int(ARGS[1]); import marina; K, root = build_home(0, 0); marina.day_sky(); render_setup(spp)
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

if MODE == "stand":
    # light stand-in of the whole city: the website projects the photographs on it
    import marina
    marina.our_tower(); marina.city(); V, F, b = [], [], 0

    def split(v, f):
        """Flat ground many kilometres wide loses precision on graphics cards, so it is cut into tiles."""
        v = np.asarray(v, float); lo, hi = v.min(0), v.max(0)
        if len(v) != 4 or max(hi - lo) < 600: return [(v, f)]
        grid = lambda a, b: np.unique(np.clip([-1e5, -5000, -2500, *np.arange(-1500, 1501, 150), 2500, 5000, 1e5], a, b)); X, Y, Z = grid(lo[0], hi[0]), grid(lo[1], hi[1]), [lo[2], hi[2]]
        A, B, up = (X, Y, 0) if hi[2] == lo[2] else (X, Z, 1); p = [(x, y, lo[2]) if not up else (x, lo[1], y) for y in B for x in A]; n = len(A); return [(np.array(p), [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(B) - 1) for i in range(n - 1)])]

    for v, f in [q for s in marina.STAND for q in split(*s)]: V.append(np.asarray(v, float)); F += [tuple(i + b for i in q) for q in f]; b += len(v)
    V = np.concatenate(V); me = bpy.data.meshes.new("stand"); me.from_pydata(V.tolist(), [], F); o = bpy.data.objects.new("stand", me)
    for x in list(bpy.data.objects): x.select_set(False)
    sc.collection.objects.link(o); o.select_set(True); print("stand", len(V), len(F))
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/stand_raw.glb", use_selection=True, export_format="GLB", export_normals=False, export_texcoords=False, export_materials="NONE", export_animations=False)

if MODE == "sky":
    # the bare sky, shown behind the city wherever a photograph has a building in the way
    import marina
    marina.day_sky(); render_setup(24); sc.view_settings.view_transform = "Khronos PBR Neutral"; sc.view_settings.look = "None"; sc.view_settings.exposure = -.6; shoot(f"{OUT}/sky.png", (0, 0, 40), pano=True, w=2048, h=1024)
