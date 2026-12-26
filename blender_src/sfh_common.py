# Shared Blender 4.x / 5.x MCP-Safe Cel-Shaded 2D Game Art Toolkit for Strike Force: Realmbreakers
# NEVER calls bpy.ops.wm.read_factory_settings() (keeps Blender Lab MCP addon alive!).

import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

PROJECT_ROOT = r"c:\Users\ACER-FPT\.gemini\antigravity\scratch\strike-force-fantasy"
BLENDER_SRC  = os.path.join(PROJECT_ROOT, "blender_src")
VFX_OUT_DIR  = os.path.join(PROJECT_ROOT, "public", "assets", "vfx")
MAPS_OUT_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "maps")
INK_HEX      = "#111520"


def ensure_dir(path):
    os.makedirs(path, exist_ok=True)
    return path


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def scale_hex(hex_str, mult):
    h = hex_str.lstrip("#")
    r = max(0, min(255, int(int(h[0:2], 16) * mult)))
    g = max(0, min(255, int(int(h[2:4], 16) * mult)))
    b = max(0, min(255, int(int(h[4:6], 16) * mult)))
    return f"#{r:02x}{g:02x}{b:02x}"


def get_eevee_engine():
    prop = bpy.types.RenderSettings.bl_rna.properties["engine"]
    ids = [item.identifier for item in prop.enum_items]
    for cand in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        if cand in ids:
            return cand
    return ids[0]


def mcp_safe_reset():
    """Clear all objects & datablocks cleanly without calling read_factory_settings()."""
    scene = bpy.context.scene
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        try:
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass

    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col, do_unlink=True)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh, do_unlink=True)
    for curve in list(bpy.data.curves):
        bpy.data.curves.remove(curve, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam, do_unlink=True)
    for lgt in list(bpy.data.lights):
        bpy.data.lights.remove(lgt, do_unlink=True)
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img, do_unlink=True)

    # Clear world cleanly
    if scene.world is None:
        w = bpy.data.worlds.new("SFH_World")
        scene.world = w
    w = scene.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.04, 0.05, 0.08, 1.0)
    bg.inputs["Strength"].default_value = 0.25
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Disable compositor by default (enable explicitly for glowing VFX renders!)
    scene.use_nodes = False
    scene.render.engine = get_eevee_engine()
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    if hasattr(scene, "eevee"):
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = 16
        if hasattr(scene.eevee, "use_shadows"):
            scene.eevee.use_shadows = True
    return scene


def setup_fog_glow_compositor(scene, threshold=0.82, strength=0.48, size=7):
    """Blender 5.3-safe Fog Glow compositor (avoids Blender 5.x default 'Streaks' '+' artifacts!)."""
    scene.use_nodes = True
    nt = getattr(scene, "compositing_node_group", None)
    if nt is None:
        # Blender 5.x creates compositor via node_tree or compositing_node_group
        nt = getattr(scene, "node_tree", None)
    if nt is None:
        try:
            ng = bpy.data.node_groups.new("SFH_Comp", "CompositorNodeTree")
            scene.compositing_node_group = ng
            nt = ng
        except Exception:
            return
    nt.nodes.clear()
    rl = nt.nodes.new("CompositorNodeRLayers")
    glare = nt.nodes.new("CompositorNodeGlare")

    # Handle both Blender 4.x attribute API and Blender 5.3 socket API!
    if "Type" in glare.inputs:
        glare.inputs["Type"].default_value = "Fog Glow"
    elif hasattr(glare, "glare_type"):
        glare.glare_type = "FOG_GLOW"
    if "Quality" in glare.inputs:
        glare.inputs["Quality"].default_value = "High"
    elif hasattr(glare, "quality"):
        glare.quality = "HIGH"
    if "Threshold" in glare.inputs:
        glare.inputs["Threshold"].default_value = threshold
    elif hasattr(glare, "threshold"):
        glare.threshold = threshold
    if "Strength" in glare.inputs:
        glare.inputs["Strength"].default_value = strength
    if "Size" in glare.inputs:
        try:
            glare.inputs["Size"].default_value = size
        except Exception:
            pass

    nt.links.new(rl.outputs["Image"], glare.inputs["Image"])

    # Output node (Blender 5.x uses NodeGroupOutput or CompositorNodeComposite)
    out = None
    try:
        out = nt.nodes.new("CompositorNodeComposite")
        nt.links.new(glare.outputs["Image"], out.inputs["Image"])
    except Exception:
        out = nt.nodes.new("NodeGroupOutput")
        if hasattr(nt, "interface"):
            nt.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        nt.links.new(glare.outputs["Image"], out.inputs[0])


def make_ink_material(name="SFH_Ink", hex_col=INK_HEX):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_to_linear(hex_col)
    em.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_toon_mat(name, base_hex, shadow_hex=None, hi_hex=None, noise_scale=0.0, noise_amt=0.0, metallic=0.0):
    """Crisp 3-band hand-inked Cel/Toon shader using Geometry Normal dot KeyLight (immune to Solidify outline self-shadow!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    sh_hex = shadow_hex or scale_hex(base_hex, 0.58)
    h_hex  = hi_hex or scale_hex(base_hex, 1.28)

    # Analytic 3-band cel-shading: dot(WorldNormal, KeyLightDir) -> bright top/front bevel highlights + vibrant base + crisp underside shadow!
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (-0.32, -0.56, 0.76)  # Shining from upper-front-left onto camera-facing -Y & top +Z!
    nt.links.new(geom.outputs["Normal"], dot.inputs[0])

    # Remap [-0.55 .. 0.95] -> [0.0 .. 1.0] so underside faces get shadow, front vertical faces get base, top & beveled rim edges get bright highlight!
    mrange = nt.nodes.new("ShaderNodeMapRange")
    mrange.inputs["From Min"].default_value = -0.35
    mrange.inputs["From Max"].default_value = 0.85
    mrange.inputs["To Min"].default_value = 0.0
    mrange.inputs["To Max"].default_value = 1.0
    mrange.clamp = True
    nt.links.new(dot.outputs["Value"], mrange.inputs["Value"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    elems = ramp.color_ramp.elements
    elems[0].position = 0.0
    elems[0].color = hex_to_linear(sh_hex)
    elems[1].position = 0.34
    elems[1].color = hex_to_linear(base_hex)
    e2 = ramp.color_ramp.elements.new(0.76)
    e2.color = hex_to_linear(h_hex)

    nt.links.new(mrange.outputs["Result"], ramp.inputs["Fac"])
    final_col = ramp.outputs["Color"]

    if noise_scale > 0.0 and noise_amt > 0.0:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 5.0
        noise.inputs["Roughness"].default_value = 0.65
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = noise_amt
        nt.links.new(final_col, mix.inputs["A"])
        nt.links.new(noise.outputs["Color"], mix.inputs["B"])
        final_col = mix.outputs["Result"]

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(final_col, em.inputs["Color"])

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_emissive_mat(name, hex_col, strength=3.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_to_linear(hex_col)
    em.inputs["Strength"].default_value = strength
    if alpha < 0.999:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = alpha
        nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
        nt.links.new(em.outputs["Emission"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    else:
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_ink_outline(obj, thickness=0.04, ink_mat=None):
    """Apply inverted-hull comic ink outline via Solidify modifier."""
    if ink_mat is None:
        ink_mat = make_ink_material()
    if len(obj.data.materials) == 0:
        obj.data.materials.append(make_toon_mat("Fallback", "#94a3b8"))
    if ink_mat.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink_mat)
    ink_idx = [m.name for m in obj.data.materials if m].index(ink_mat.name)
    mod = obj.modifiers.new(name="SFH_InkOutline", type="SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = ink_idx
    return mod


def add_bevel(obj, width=0.04, segments=2):
    mod = obj.modifiers.new(name="SFH_Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    return mod


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.04, ink=0.035, col=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    (col or bpy.context.scene.collection).objects.link(obj)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def add_cylinder(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=16, bevel=0.02, ink=0.03, col=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=radius, radius2=radius, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    (col or bpy.context.scene.collection).objects.link(obj)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=16, ink=0.03, col=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r1, radius2=r2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    (col or bpy.context.scene.collection).objects.link(obj)
    obj.data.materials.append(mat)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), segs=16, rings=10, ink=0.03, col=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    (col or bpy.context.scene.collection).objects.link(obj)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def setup_2d_lighting(key_rot=(1.08, -0.18, -0.32), key_energy=3.8, fill_energy=1.15, key_hex="#fff6e0"):
    scene = bpy.context.scene
    # Directional Key Sun shining FROM upper-front-left ONTO the -Y camera-facing surfaces so all 3 cel-shading bands POP!
    sun_data = bpy.data.lights.new("KeySun", type="SUN")
    sun_data.energy = key_energy
    sun_data.color = hex_to_linear(key_hex)[:3]
    sun_obj = bpy.data.objects.new("KeySun", sun_data)
    sun_obj.rotation_euler = Euler(key_rot, "XYZ")
    scene.collection.objects.link(sun_obj)

    # Soft cool rim/fill Sun from lower-front-right to lift deep shadows without washing out contrast
    fill_data = bpy.data.lights.new("FillSun", type="SUN")
    fill_data.energy = fill_energy
    fill_data.color = hex_to_linear("#bae6fd")[:3]
    fill_obj = bpy.data.objects.new("FillSun", fill_data)
    fill_obj.rotation_euler = Euler((1.42, 0.25, 0.55), "XYZ")
    scene.collection.objects.link(fill_obj)


def setup_ortho_camera(loc, ortho_scale, res_x, res_y):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("SFH_OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.1
    cam_data.clip_end = 200.0
    cam_obj = bpy.data.objects.new("SFH_OrthoCam", cam_data)
    cam_obj.location = Vector(loc)
    # Looking straight along +Y (front view: X right, Z up!)
    cam_obj.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0), "XYZ")
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    return cam_obj


def render_to_file(filepath):
    ensure_dir(os.path.dirname(filepath))
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    return filepath
