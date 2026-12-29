"""Build, light and bake the home with Blender Cycles.

  python tools/build_home.py preview <texdir> <outdir> [camera ...]    quick path-traced stills
  python tools/build_home.py bake    <texdir> <outdir> <size> <spp>     lightmaps + home.glb
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Vector
import home

mode, TEX, OUT = sys.argv[1:4]
TEX = os.path.abspath(TEX); OUT = os.path.abspath(OUT)
os.makedirs(OUT, exist_ok=True)

M = {   # name: texture or colour, roughness, metal
    "teak": ("teak", .48, 0), "ash": ("ash", .52, 0), "deck": ("deck", .6, 0), "herring": ("herring", .38, 0),
    "floor": ("floor", .22, 0), "quartz": ("quartz", .16, 0), "micro": ("micro", .5, 0), "plaster": ("plaster", .92, 0),
    "linen": ("linen", .95, 0), "indigo": ("indigo", .92, 0), "clay": ("clay", .92, 0), "sand": ("sand", .95, 0),
    "zellige": ("zellige", .14, 0), "rug": ("rug", 1, 0), "print": ("print", .95, 0), "print2": ("print2", .95, 0),
    **{f"art{i}": (f"art{i}", .8, 0) for i in range(1, 6)},
    "ceil": ("#ece7dd", .95, 0), "cab": ("#3f5049", .45, 0), "dark": ("#17181a", .8, 0), "screen": ("#0a0b0d", .08, 0),
    "bronze": ("#3a3029", .38, .8), "brass": ("#c99a55", .26, 1), "mirror": ("#e8ecee", .02, 1), "ceramic": ("#efebe3", .2, 0),
    "clay_pot": ("#a5532f", .75, 0), "paint_indigo": ("#2c426f", .7, 0), "paint_cream": ("#e8dfcf", .7, 0), "paint_clay": ("#b4603c", .7, 0),
    "leaf": ("#3d6238", .6, 0), "stem": ("#5b5a35", .8, 0), "twig": ("#7b6249", .9, 0), "bud": ("#f1e6d8", .9, 0), "marigold": ("#ee8c1b", .9, 0),
    "orange": ("#df7d1f", .45, 0), "candle": ("#f0e6d2", .6, 0), "facade": ("#d9d4ca", .8, 0), "cap": ("#1b2747", 1, 0), "glass": ("#ffffff", .03, 0),
}
GLOW = {"globe": (6, "#ffdcae"), "cove": (7, "#ffe2bd"), "bulb": (9, "#ffe6c8"), "shade": (2.6, "#ffcf98"), "flame": (12, "#ffb049")}


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


cache = {}


def material(name):
    if name in cache:
        return cache[name]
    base = name.split("@")[0]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    if base in GLOW:
        s, c = GLOW[base]
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        b.inputs["Emission Color"].default_value = srgb(c)
        b.inputs["Emission Strength"].default_value = s
    else:
        src, rough, metal = M[base]
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if src.startswith("#"):
            b.inputs["Base Color"].default_value = srgb(src)
        else:
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = bpy.data.images.load(f"{TEX}/{src}.jpg", check_existing=True)
            u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "UVMap"
            nt.links.new(u.outputs[0], t.inputs[0])
            nt.links.new(t.outputs[0], b.inputs["Base Color"])
        if base == "glass":
            nt.nodes.clear()
            o = nt.nodes.new("ShaderNodeOutputMaterial"); g = nt.nodes.new("ShaderNodeBsdfTransparent")
            nt.links.new(g.outputs[0], o.inputs[0])
    cache[name] = m
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
K = home.make()
obs = {}
for a in K.parts:
    t = time.time()
    obs[a] = K.build(a, material)
    print(f"{a}: {len(obs[a].data.polygons)} faces, {len(obs[a].data.materials)} materials")
for o in ("glow",):
    obs[o].visible_shadow = False
    obs[o].visible_diffuse = False
    obs[o].visible_glossy = mode == "preview"
obs["glass"].visible_shadow = False

GAIN = 1.25
for i, L in enumerate(K.lights):
    d = bpy.data.lights.new(f"L{i}", L["kind"])
    d.color = L["color"]
    p = L["power"] * GAIN
    if L["kind"] == "AREA":
        d.shape = "RECTANGLE"; d.size = L["size"]; d.size_y = L["size_y"]
    elif L["kind"] == "SPOT":
        d.spot_size = math.radians(L["spot"]); d.spot_blend = .8; d.shadow_soft_size = L["size"]; p *= 2.2
    else:
        d.shadow_soft_size = L["size"]; p *= .8
    d.energy = p
    o = bpy.data.objects.new(d.name, d); o.location = L["loc"]; o.rotation_euler = L["rot"]
    sc.collection.objects.link(o)

w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.05, .13, .42, 1); bg.inputs[1].default_value = 1.1

sc.render.engine = "CYCLES"
c = sc.cycles
c.device = "CPU"; c.max_bounces = 6; c.diffuse_bounces = 5; c.glossy_bounces = 2; c.transparent_max_bounces = 8
c.caustics_reflective = c.caustics_refractive = False
c.sample_clamp_indirect = 4; c.sample_clamp_direct = 0
sc.render.threads_mode = "AUTO"

CAMS = {
    "living": ((10.2, 1.0, 1.55), (15.6, 3.6, 1.05), 74), "living2": ((16.2, 5.3, 1.6), (10.2, .9, 1.1), 74),
    "kitchen": ((10.0, 5.2, 1.55), (15.2, 9.2, 1.0), 72), "primary": ((4.0, 5.7, 1.55), (.5, 2.3, .85), 74), "bath": ((4.1, 6.9, 1.55), (1.7, 9.6, .95), 76),
    "bed2": ((8.7, 4.6, 1.55), (5.6, 1.9, .9), 76), "balcony": ((9.6, -.5, 1.55), (15.6, -1.9, 1.0), 74), "foyer": ((10.4, 6.4, 1.55), (7.2, 8.4, 1.2), 70),
    "doll": ((8.5, -11.5, 15.5), (8.5, 3.7, 0), 46),
}
if mode == "preview":
    sc.render.resolution_x, sc.render.resolution_y = 600, 360
    c.samples = 20; c.use_denoising = True
    sc.view_settings.view_transform = "AgX"; sc.view_settings.exposure = float(os.environ.get("EXPO", 0))
    for n in sys.argv[4:] or CAMS:
        p, t, f = CAMS[n]
        cd = bpy.data.cameras.new(n); cd.angle = math.radians(f)
        o = bpy.data.objects.new(n, cd); o.location = p
        o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o); sc.camera = o
        sc.render.filepath = f"{OUT}/{n}.png"
        t0 = time.time(); bpy.ops.render.render(write_still=True); print(n, round(time.time() - t0))
    sys.exit()

# ------------------------------------------------------------------ bake
SIZE, SPP = int(sys.argv[4]), int(sys.argv[5])
M_RANGE = 16.0          # stored value = sqrt(irradiance / M_RANGE)
sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True
sc.render.bake.use_pass_color = False
sc.render.bake.margin = 6
c.samples = SPP; c.use_denoising = False


def select(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o


import pyoidn
from pyoidn import Device, Filter


def denoise(a):
    a = np.ascontiguousarray(a, np.float32)
    try:
        return pyoidn.denoise(a, hdr=True)
    except Exception as e:
        print("denoise fallback", e)
        return a


from PIL import Image
for a in ("shell", "furn", "soft"):
    o = obs[a]; select(o)
    uv = o.data.uv_layers.new(name="Light"); o.data.uv_layers.active = uv
    t = time.time()
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    size = SIZE if a != "soft" else SIZE // 2
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=2.5 / size, margin_method="FRACTION", rotate_method="AXIS_ALIGNED", area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(a, "unwrap", round(time.time() - t))
    if a in os.environ.get("REUSE", "").split(",") and os.path.exists(f"{OUT}/lm_{a}.png"):
        print(a, "reused"); continue
    img = bpy.data.images.new(f"lm_{a}", size, size, float_buffer=True)
    for m in o.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE", target="IMAGE_TEXTURES", use_clear=True)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)[::-1, :, :3].copy()
    np.save(f"{OUT}/lm_{a}.npy", px.astype(np.float16))
    print(a, "bake", round(time.time() - t), "p50/p99", np.percentile(px, (50, 99)))
    d = denoise(px)
    Image.fromarray((np.sqrt(np.clip(d / M_RANGE, 0, 1)) * 255 + .5).astype(np.uint8)).save(f"{OUT}/lm_{a}.png")
    for m in o.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes.active)

o = obs["veg"]; select(o)
col = o.data.color_attributes.new("Light", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = col
c.samples = max(SPP, 128)
bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS", use_clear=True)
v = np.empty(len(o.data.vertices) * 4, np.float32); col.data.foreach_get("color", v)
v = v.reshape(-1, 4); v[:, :3] = np.sqrt(np.clip(v[:, :3] / M_RANGE, 0, 1)); v[:, 3] = 1
col.data.foreach_set("color", v.ravel())
o.data.color_attributes.render_color_index = 0

for o in obs.values():
    for m in o.data.materials:      # textures travel separately, keep the glb to geometry
        for n in [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE"]:
            m.node_tree.nodes.remove(n)
    if o.data.uv_layers.get("Light") is None and o.name != "veg":
        pass
for o in list(sc.objects):
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=f"{OUT}/home_raw.glb", use_selection=True, export_format="GLB", export_yup=True, export_lights=False,
                          export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True, export_image_format="NONE", export_animations=False)
print("done")
