"""
Shared Blender 5.x (EEVEE) SFH 2023 Remastered 2D Cel-Shader, Ink Outline & Render Helpers.
SAFE FOR BLENDER LAB MCP: NEVER calls bpy.ops.wm.read_factory_settings()!
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

PROJECT_ROOT = r"C:\Users\ACER-FPT\.gemini\antigravity\scratch\strike-force-fantasy"
BLENDER_SRC = os.path.join(PROJECT_ROOT, "blender_src")
HEROES_OUT = os.path.join(PROJECT_ROOT, "public", "assets", "heroes")
WEAPONS_OUT = os.path.join(HEROES_OUT, "weapons")
VFX_OUT = os.path.join(PROJECT_ROOT, "public", "assets", "vfx")
MAPS_OUT = os.path.join(PROJECT_ROOT, "public", "assets", "maps")
INK_HEX = "#111520"


def ensure_dirs():
    for d in [
        BLENDER_SRC,
        os.path.join(BLENDER_SRC, "heroes"),
        os.path.join(BLENDER_SRC, "maps"),
        HEROES_OUT,
        WEAPONS_OUT,
        VFX_OUT,
        MAPS_OUT,
    ]:
        os.makedirs(d, exist_ok=True)
    for mid in ("village", "liurnia", "erdtree", "altus", "mountaintop", "farum"):
        os.makedirs(os.path.join(MAPS_OUT, mid), exist_ok=True)


def reset_scene_keep_addons():
    """MCP-safe full scene wipe without touching addons."""
    try:
        if bpy.context.object and bpy.context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
    except Exception:
        pass
    scene = bpy.context.scene
    # Clear compositor node group if any
    if hasattr(scene, "compositing_node_group") and scene.compositing_node_group is not None:
        ng = scene.compositing_node_group
        scene.compositing_node_group = None
        if ng.users == 0:
            bpy.data.node_groups.remove(ng)

    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for block in (
        bpy.data.meshes,
        bpy.data.curves,
        bpy.data.materials,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.images,
        bpy.data.node_groups,
        bpy.data.armatures,
        bpy.data.actions,
    ):
        for item in list(block):
            try:
                if item.users == 0:
                    block.remove(item)
            except Exception:
                pass
    scene.render.use_freestyle = False


def hex_to_linear(hex_str, alpha=1.0):
    h = hex_str.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        for c in srgb
    ]
    return (lin[0], lin[1], lin[2], alpha)


def scale_hex(hex_str, factor):
    h = hex_str.lstrip('#')
    rgb = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    out = [max(0, min(255, int(round(c * factor)))) for c in rgb]
    return "#{:02x}{:02x}{:02x}".format(*out)


def blend_hex(hex_a, hex_b, t):
    ha, hb = hex_a.lstrip('#'), hex_b.lstrip('#')
    ra = [int(ha[i:i + 2], 16) for i in (0, 2, 4)]
    rb = [int(hb[i:i + 2], 16) for i in (0, 2, 4)]
    out = [max(0, min(255, int(round(ra[k] + (rb[k] - ra[k]) * t)))) for k in range(3)]
    return "#{:02x}{:02x}{:02x}".format(*out)


def get_eevee_engine(scene):
    engines = {e.identifier for e in scene.render.bl_rna.properties['engine'].enum_items}
    if 'BLENDER_EEVEE' in engines:
        return 'BLENDER_EEVEE'
    if 'BLENDER_EEVEE_NEXT' in engines:
        return 'BLENDER_EEVEE_NEXT'
    return 'CYCLES'


def configure_sfh_render(res_x, res_y, transparent=True, samples=16, use_freestyle=False, freestyle_thickness=2.2, bloom=False, bloom_threshold=1.15, bloom_mix=-0.45):
    scene = bpy.context.scene
    scene.render.engine = get_eevee_engine(scene)
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = samples
    if hasattr(scene.eevee, "use_shadows"):
        scene.eevee.use_shadows = True

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 15

    # Crisp Standard Color Management (exact vibrant 2D hex fidelity!)
    vs = scene.view_settings
    try:
        vs.view_transform = 'Standard'
        vs.look = 'None'
    except Exception:
        pass
    vs.exposure = 0.0
    vs.gamma = 1.0

    # Optional Freestyle crisp interior + contour ink lines
    scene.render.use_freestyle = use_freestyle
    if use_freestyle:
        scene.render.line_thickness_mode = 'ABSOLUTE'
        scene.render.line_thickness = freestyle_thickness
        vl = scene.view_layers[0]
        vl.use_freestyle = True
        fs = vl.freestyle_settings
        fs.crease_angle = math.radians(125.0)
        while len(fs.linesets) > 0:
            fs.linesets.remove(fs.linesets[0])
        ls = fs.linesets.new("InkOutline")
        ls.select_silhouette = True
        ls.select_border = True
        ls.select_crease = True
        ls.select_external_contour = True
        ls.select_material_boundary = False
        ls.select_edge_mark = False
        style = ls.linestyle
        style.color = hex_to_linear(INK_HEX)[:3]
        style.thickness = freestyle_thickness
        style.caps = 'ROUND'

    # Optional Compositor Bloom (Blender 5.x compositing_node_group safe!)
    if bloom:
        setup_compositor_bloom(scene, threshold=bloom_threshold, mix=bloom_mix)
    else:
        if hasattr(scene, "compositing_node_group") and scene.compositing_node_group is not None:
            scene.compositing_node_group = None
        if hasattr(scene.render, "use_compositing"):
            scene.render.use_compositing = False


def setup_compositor_bloom(scene, threshold=1.1, mix=-0.4):
    if hasattr(scene, "compositing_node_group"):
        tree = scene.compositing_node_group
        if tree is None:
            tree = bpy.data.node_groups.new("SFH_Compositor", "CompositorNodeTree")
            scene.compositing_node_group = tree
        if hasattr(scene.render, "use_compositing"):
            scene.render.use_compositing = True
        tree.nodes.clear()
        tree.interface.clear()
        tree.interface.new_socket(name="Image", in_out='OUTPUT', socket_type='NodeSocketColor')
        rl = tree.nodes.new("CompositorNodeRLayers")
        glare = tree.nodes.new("CompositorNodeGlare")
        out = tree.nodes.new("NodeGroupOutput")
    else:
        scene.use_nodes = True
        tree = scene.node_tree
        tree.nodes.clear()
        rl = tree.nodes.new("CompositorNodeRLayers")
        glare = tree.nodes.new("CompositorNodeGlare")
        out = tree.nodes.new("CompositorNodeComposite")

    # Version-safe glare config (Blender 5.3 uses Menu inputs: Type='Bloom'/'Fog Glow', Quality='High')
    if "Type" in glare.inputs:
        for opt in ("Fog Glow", "Bloom", "FOG_GLOW", "BLOOM"):
            try:
                glare.inputs["Type"].default_value = opt
                break
            except Exception:
                pass
    elif hasattr(glare, "glare_type"):
        glare.glare_type = 'FOG_GLOW'
    if "Quality" in glare.inputs:
        for opt in ("High", "HIGH"):
            try:
                glare.inputs["Quality"].default_value = opt
                break
            except Exception:
                pass
    elif hasattr(glare, "quality"):
        glare.quality = 'HIGH'
    if "Threshold" in glare.inputs:
        glare.inputs["Threshold"].default_value = threshold
    elif hasattr(glare, "threshold"):
        glare.threshold = threshold
    if "Strength" in glare.inputs:
        glare.inputs["Strength"].default_value = max(0.2, 1.0 + mix)
    elif "Mix" in glare.inputs:
        glare.inputs["Mix"].default_value = mix
    elif hasattr(glare, "mix"):
        glare.mix = mix
    if "Size" in glare.inputs:
        try:
            glare.inputs["Size"].default_value = 0.62
        except Exception:
            pass
    elif hasattr(glare, "size"):
        glare.size = 7

    tree.links.new(rl.outputs[0], glare.inputs[0])
    tree.links.new(glare.outputs[0], out.inputs[0])


def get_ink_outline_material():
    name = "_SFH_InkOutline"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_to_linear(INK_HEX)
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], out.inputs[0])
    return mat


def make_toon_mat(name, base_hex, shadow_hex=None, highlight_hex=None, spec=False, alpha=1.0, shadow_stop=0.36, hi_stop=0.82):
    """Crisp 3-band SFH 2023 Remastered Toon/Cel material (Diffuse -> ShaderToRGB -> Constant ColorRamp)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    if shadow_hex is None:
        # Cool-shifted crisp comic shadow (never muddy grey!)
        shadow_hex = blend_hex(scale_hex(base_hex, 0.62), "#1b2440", 0.24)
    if highlight_hex is None:
        highlight_hex = blend_hex(base_hex, "#ffffff", 0.30 if spec else 0.16)

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0.0
    cr.elements[0].color = hex_to_linear(shadow_hex)
    cr.elements[1].position = shadow_stop
    cr.elements[1].color = hex_to_linear(base_hex)
    el2 = cr.elements.new(hi_stop)
    el2.color = hex_to_linear(highlight_hex)

    # Emission outputs exact pure cel color unaffected by secondary bounce muddiness
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0

    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])

    if alpha < 0.999:
        trans = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = alpha
        nt.links.new(trans.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = 'BLENDED'
    else:
        nt.links.new(em.outputs[0], out.inputs[0])

    return mat


def make_emissive_mat(name, color_hex, strength=2.6, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_to_linear(color_hex)
    em.inputs["Strength"].default_value = strength
    if alpha < 0.999:
        trans = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = alpha
        nt.links.new(trans.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = 'BLENDED'
    else:
        nt.links.new(em.outputs[0], out.inputs[0])
    return mat


def make_fresnel_energy_mat(name, core_hex, edge_hex, core_alpha=0.22, edge_alpha=0.92, power=2.2, strength=2.4):
    """Glowing translucent Fresnel energy material (Shield Wall, Magic Barriers, Veils)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED'
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42
    pow_n = nt.nodes.new("ShaderNodeMath")
    pow_n.operation = 'POWER'
    pow_n.inputs[1].default_value = power
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["A"].default_value = hex_to_linear(core_hex)
    mix_col.inputs["B"].default_value = hex_to_linear(edge_hex)

    map_a = nt.nodes.new("ShaderNodeMapRange")
    map_a.inputs["From Min"].default_value = 0.0
    map_a.inputs["From Max"].default_value = 1.0
    map_a.inputs["To Min"].default_value = core_alpha
    map_a.inputs["To Max"].default_value = edge_alpha

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix_s = nt.nodes.new("ShaderNodeMixShader")

    nt.links.new(lw.outputs["Facing"], pow_n.inputs[0])
    nt.links.new(pow_n.outputs[0], mix_col.inputs["Factor"])
    nt.links.new(pow_n.outputs[0], map_a.inputs["Value"])
    nt.links.new(mix_col.outputs["Result"], em.inputs["Color"])
    nt.links.new(map_a.outputs["Result"], mix_s.inputs["Fac"])
    nt.links.new(trans.outputs[0], mix_s.inputs[1])
    nt.links.new(em.outputs[0], mix_s.inputs[2])
    nt.links.new(mix_s.outputs[0], out.inputs[0])
    return mat


def make_textured_toon_mat(name, base_hex, dark_hex, light_hex, noise_scale=6.0, bump_strength=0.12):
    """Stylized cel-shaded stone/wood/grass material with subtle procedural hand-painted noise variation."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.65

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.08

    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")

    # Blend subtle grain into lighting factor before cel ramp for hand-inked painterly breakup!
    math_mul = nt.nodes.new("ShaderNodeMath")
    math_mul.operation = 'MULTIPLY'
    math_mul.inputs[1].default_value = 0.16
    math_add = nt.nodes.new("ShaderNodeMath")
    math_add.operation = 'ADD'

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0.0
    cr.elements[0].color = hex_to_linear(dark_hex)
    cr.elements[1].position = 0.36
    cr.elements[1].color = hex_to_linear(base_hex)
    el2 = cr.elements.new(0.80)
    el2.color = hex_to_linear(light_hex)

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0

    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], diff.inputs["Normal"])
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(noise.outputs["Fac"], math_mul.inputs[0])
    nt.links.new(s2r.outputs["Color"], math_add.inputs[0])
    nt.links.new(math_mul.outputs[0], math_add.inputs[1])
    nt.links.new(math_add.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    return mat


def add_ink_hull(obj, thickness=0.022):
    """Add crisp SFH #111520 Inverted-Hull outline using Solidify modifier (fast, clean, consistent weight!)."""
    if obj.type != 'MESH':
        return
    ink_mat = get_ink_outline_material()
    if ink_mat.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink_mat)
    mat_idx = [m.name for m in obj.data.materials if m].index(ink_mat.name)
    mod = obj.modifiers.new("InkHull", 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = mat_idx
    mod.use_rim = False
    return mod


def set_smooth(obj, smooth=True):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = smooth


def add_bevel(obj, width=0.014, segments=2):
    if obj.type != 'MESH':
        return
    mod = obj.modifiers.new("Bevel", 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(32.0)
    return mod


def link_to_col(obj, col=None):
    target = col or bpy.context.scene.collection
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    target.objects.link(obj)
    return obj


def make_col(name, parent=None):
    col = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(col)
    return col


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def create_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.015, ink=0.022, col=None, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    link_to_col(obj, col)
    if parent:
        obj.parent = parent
    assign_mat(obj, mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    set_smooth(obj, True)
    if ink > 0:
        add_ink_hull(obj, ink)
    return obj


def create_sphere(name, loc, scale, mat, rot=(0, 0, 0), segs=18, rings=12, ink=0.022, col=None, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    link_to_col(obj, col)
    if parent:
        obj.parent = parent
    assign_mat(obj, mat)
    set_smooth(obj, True)
    if ink > 0:
        add_ink_hull(obj, ink)
    return obj


def create_cyl(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), segs=16, bevel=0.0, ink=0.022, col=None, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    link_to_col(obj, col)
    if parent:
        obj.parent = parent
    assign_mat(obj, mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    set_smooth(obj, True)
    if ink > 0:
        add_ink_hull(obj, ink)
    return obj


def create_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), maj_seg=24, min_seg=10, ink=0.018, col=None, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ring_verts = []
    for i in range(maj_seg):
        a = (i / maj_seg) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_seg):
            b = (j / min_seg) * math.tau
            cb, sb = math.cos(b), math.sin(b)
            r = major_r + minor_r * cb
            v = bm.verts.new((r * ca, r * sa, minor_r * sb))
            ring.append(v)
        ring_verts.append(ring)
    for i in range(maj_seg):
        r0 = ring_verts[i]
        r1 = ring_verts[(i + 1) % maj_seg]
        for j in range(min_seg):
            j1 = (j + 1) % min_seg
            bm.faces.new((r0[j], r1[j], r1[j1], r0[j1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    link_to_col(obj, col)
    if parent:
        obj.parent = parent
    assign_mat(obj, mat)
    set_smooth(obj, True)
    if ink > 0:
        add_ink_hull(obj, ink)
    return obj


def create_extruded_poly(name, points_xz, depth_y, loc, mat, rot=(0, 0, 0), bevel=0.01, ink=0.022, col=None, parent=None):
    """Create a crisp 2.5D comic silhouette shape extruded along Y (depth), lying in the XZ side-view plane!"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    half = depth_y * 0.5
    front = [bm.verts.new((px, -half, pz)) for (px, pz) in points_xz]
    back = [bm.verts.new((px, half, pz)) for (px, pz) in points_xz]
    try:
        bm.faces.new(front)
        bm.faces.new(list(reversed(back)))
    except Exception:
        pass
    n = len(points_xz)
    for i in range(n):
        j = (i + 1) % n
        try:
            bm.faces.new((front[i], front[j], back[j], back[i]))
        except Exception:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    link_to_col(obj, col)
    if parent:
        obj.parent = parent
    assign_mat(obj, mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    set_smooth(obj, False)
    if ink > 0:
        add_ink_hull(obj, ink)
    return obj


def create_curve_tube(name, pts, radius, mat, loc=(0, 0, 0), ink=0.016, col=None, parent=None, taper_tip=False):
    """Smooth stylized curved plume, cape ribbon, hair ponytail, horn, chain, or bow limb!"""
    cd = bpy.data.curves.new(name + "_curve", 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = radius
    cd.bevel_resolution = 4
    cd.resolution_u = 8
    cd.use_fill_caps = True
    sp = cd.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for idx, p in enumerate(pts):
        if len(p) == 4:
            x, y, z, rad_mul = p
        else:
            x, y, z = p
            rad_mul = 1.0 - 0.72 * (idx / max(1, len(pts) - 1)) if taper_tip else 1.0
        sp.points[idx].co = (x, y, z, 1.0)
        sp.points[idx].radius = rad_mul
    sp.use_endpoint_u = True
    obj = bpy.data.objects.new(name, cd)
    obj.location = Vector(loc)
    link_to_col(obj, col)
    # Convert to mesh so ink hull works cleanly!
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = name + "_mesh"
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(cd)
    mobj = bpy.data.objects.new(name, mesh)
    mobj.location = Vector(loc)
    link_to_col(mobj, col)
    if parent:
        mobj.parent = parent
    assign_mat(mobj, mat)
    set_smooth(mobj, True)
    if ink > 0:
        add_ink_hull(mobj, ink)
    return mobj


def setup_sfh_lighting(key_rot=(math.radians(42), math.radians(-18), math.radians(-28)), key_energy=3.2, world_hex="#475569", world_strength=0.55):
    scene = bpy.context.scene
    # Directional crisp key Sun for uniform 2D cel bands
    sun_d = bpy.data.lights.new("KeySun", 'SUN')
    sun_d.energy = key_energy
    sun_d.angle = math.radians(1.5)
    sun = bpy.data.objects.new("KeySun", sun_d)
    sun.rotation_euler = Euler(key_rot, 'XYZ')
    link_to_col(sun)

    # Gentle front fill so shadows stay vibrant, not harsh black
    fill_d = bpy.data.lights.new("FillSun", 'SUN')
    fill_d.energy = 0.85
    fill = bpy.data.objects.new("FillSun", fill_d)
    fill.rotation_euler = Euler((math.radians(78), 0, math.radians(24)), 'XYZ')
    link_to_col(fill)

    # World ambient
    if scene.world is None:
        scene.world = bpy.data.worlds.new("SFH_World")
    scene.world.use_nodes = True
    nt = scene.world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = hex_to_linear(world_hex)
    bg.inputs["Strength"].default_value = world_strength
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs[0], out.inputs[0])


def create_ortho_cam(name, cx, cz, ortho_scale, cy=-18.0):
    cd = bpy.data.cameras.new(name)
    cd.type = 'ORTHO'
    cd.ortho_scale = ortho_scale
    cd.clip_start = 0.1
    cd.clip_end = 200.0
    cam = bpy.data.objects.new(name, cd)
    cam.location = Vector((cx, cy, cz))
    cam.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), 'XYZ')
    link_to_col(cam)
    bpy.context.scene.camera = cam
    return cam


def render_to_file(filepath):
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    return filepath
