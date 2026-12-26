# Blender 5.3 Script v2: Sculpted Smooth-Spline 4-Frame Ancient Sky Dragon + Continuous Ribbon VFX Pack!
# Saves blender_src/sky_dragon.blend & blender_src/vfx_pack.blend + crisp RGBA PNGs in public/assets/vfx/

import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Euler

SCRIPT_DIR = r"c:\Users\ACER-FPT\.gemini\antigravity\scratch\strike-force-fantasy\blender_src"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from sfh_common import (
    BLENDER_SRC, VFX_OUT_DIR, ensure_dir, mcp_safe_reset,
    make_toon_mat, make_emissive_mat,
    add_ink_outline, add_box, add_cylinder, add_cone, add_sphere,
    setup_2d_lighting, setup_ortho_camera, setup_fog_glow_compositor, render_to_file,
)


def add_spline_tube(name, pts_xyzr, mat, res=14, bevel_res=6, cyclic=False, ink=0.032, col=None):
    """Create a smooth organic tapered 3D tube along (x, y, z, radius) control points (zero beaded sphere look!)."""
    curve_data = bpy.data.curves.new(name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = res
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new("POLY" if len(pts_xyzr) <= 2 else "NURBS")
    spline.points.add(len(pts_xyzr) - 1)
    for i, (x, y, z, r) in enumerate(pts_xyzr):
        spline.points[i].co = (x, y, z, 1.0)
        spline.points[i].radius = r
    if spline.type == "NURBS":
        spline.use_endpoint_u = not cyclic
        spline.use_cyclic_u = cyclic
        spline.order_u = min(4, len(pts_xyzr))

    obj = bpy.data.objects.new(name, curve_data)
    (col or bpy.context.scene.collection).objects.link(obj)
    # Convert smoothly to mesh so Solidify ink outline works cleanly!
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve_data, do_unlink=True)

    mobj = bpy.data.objects.new(name, mesh)
    (col or bpy.context.scene.collection).objects.link(mobj)
    for p in mobj.data.polygons:
        p.use_smooth = True
    mobj.data.materials.append(mat)
    if ink > 0:
        add_ink_outline(mobj, thickness=ink)
    return mobj


def make_ribbon_mesh(name, pts_xz_w, y_pos, mat, y_thick=0.04, ink=0.0):
    """Build a razor-smooth continuous tapered 2D ribbon mesh from [(x, z, half_width), ...] with zero gaps!"""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    left_v = []
    right_v = []
    n = len(pts_xz_w)
    for i in range(n):
        x, z, hw = pts_xz_w[i]
        if i == 0:
            dx, dz = pts_xz_w[1][0] - x, pts_xz_w[1][1] - z
        elif i == n - 1:
            dx, dz = x - pts_xz_w[i - 1][0], z - pts_xz_w[i - 1][1]
        else:
            dx, dz = pts_xz_w[i + 1][0] - pts_xz_w[i - 1][0], pts_xz_w[i + 1][1] - pts_xz_w[i - 1][1]
        L = math.hypot(dx, dz) or 1.0
        nx, nz = -dz / L, dx / L
        left_v.append(bm.verts.new((x + nx * hw, y_pos, z + nz * hw)))
        right_v.append(bm.verts.new((x - nx * hw, y_pos, z - nz * hw)))
    for i in range(n - 1):
        try:
            bm.faces.new([left_v[i], left_v[i + 1], right_v[i + 1], right_v[i]])
        except Exception:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def make_wing_mesh(name, pts_2d, thickness, mat, ink=0.03):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    front_v = [bm.verts.new((x, -thickness * 0.5, z)) for (x, z) in pts_2d]
    back_v  = [bm.verts.new((x,  thickness * 0.5, z)) for (x, z) in pts_2d]
    try:
        bm.faces.new(front_v)
        bm.faces.new(list(reversed(back_v)))
    except Exception:
        pass
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([front_v[i], front_v[j], back_v[j], back_v[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def build_and_render_sky_dragon():
    """Sculpted Smooth-Spine Golden-Crimson Ancient Sky Dragon (Matches Dragon ref art!) with walkable armored saddle!"""
    scene = mcp_safe_reset()
    setup_2d_lighting(key_rot=(1.05, -0.22, -0.35), key_energy=3.9, fill_energy=1.2)
    ensure_dir(VFX_OUT_DIR)
    ensure_dir(BLENDER_SRC)

    # Rich vibrant crimson-gold ancient dragon palette (illuminated cleanly on -Y camera face!)
    mat_scale  = make_toon_mat("Drg_Scale",  "#e07b24", "#8c3314", "#facc52", noise_scale=5.0, noise_amt=0.10)
    mat_belly  = make_toon_mat("Drg_Belly",  "#fde08d", "#d49a3a", "#fff7d6")
    mat_saddle = make_toon_mat("Drg_Saddle", "#94a3b8", "#475569", "#e2e8f0", noise_scale=7.0, noise_amt=0.10)
    mat_gold   = make_toon_mat("Drg_Gold",   "#f5b324", "#b45309", "#fef08a")
    mat_wing   = make_toon_mat("Drg_Wing",   "#dc3528", "#7f1d1d", "#fb7185")
    mat_wing_b = make_toon_mat("Drg_WingB",  "#991b1b", "#450a0a", "#dc2626")
    mat_horn   = make_toon_mat("Drg_Horn",   "#f5ebd6", "#a8987c", "#ffffff")
    mat_eye    = make_emissive_mat("Drg_Eye",  "#fef08a", strength=4.2)
    mat_rune   = make_emissive_mat("Drg_Rune", "#38bdf8", strength=3.8)

    # 1. Smooth Sinuous Tapered Dragon Spine + Tail + Arched Neck (Single Continuous Sculpted Spline!)
    spine_pts = [
        (-2.82, 0.0,  0.22, 0.04),
        (-2.45, 0.0,  0.04, 0.09),
        (-1.95, 0.0, -0.06, 0.16),
        (-1.35, 0.0, -0.02, 0.25),
        (-0.68, 0.0,  0.03, 0.36),
        ( 0.05, 0.0,  0.04, 0.42),
        ( 0.78, 0.0,  0.08, 0.44),
        ( 1.28, 0.0,  0.20, 0.30),
        ( 1.66, 0.0,  0.40, 0.23),
        ( 1.98, 0.0,  0.48, 0.24),
    ]
    add_spline_tube("Dragon_BodySpine", spine_pts, mat_scale, res=16, bevel_res=8, ink=0.036)

    # Golden segmented underbelly ridge curving cleanly along belly & throat!
    belly_pts = [
        (-1.45, -0.14, -0.18, 0.07),
        (-0.60, -0.18, -0.26, 0.17),
        ( 0.25, -0.20, -0.28, 0.20),
        ( 0.92, -0.18, -0.22, 0.18),
        ( 1.45, -0.14,  0.02, 0.14),
        ( 1.82, -0.12,  0.24, 0.10),
    ]
    add_spline_tube("Dragon_Belly", belly_pts, mat_belly, res=14, bevel_res=6, ink=0.022)

    # 2. Walkable Armored Stone-Gold Riding Saddle along the Dragon's Flat Back (Z = +0.36 -> 1:1 Player Foothold!)
    add_box("Back_Saddle_Base", (0.02, 0.0, 0.32), (1.92, 0.62, 0.13), mat_saddle, bevel=0.03, ink=0.032)
    add_box("Back_Saddle_Rim",  (0.02, 0.0, 0.39), (1.82, 0.66, 0.055), mat_gold, bevel=0.015, ink=0.022)
    for rx in (-0.64, 0.02, 0.68):
        add_box(f"Saddle_Rune_{rx}", (rx, -0.34, 0.33), (0.24, 0.04, 0.06), mat_rune, bevel=0.0, ink=0.0)

    # 3. Fierce Sculpted Ancient Dragon Head, Snout, Open Roaring Jaw, Swept Crown Horns & Dorsal Tail Spines!
    add_box("Head_Cranium", (2.06, 0.0, 0.50), (0.52, 0.42, 0.34), mat_scale, rot=(0, -0.06, 0), bevel=0.07, ink=0.032)
    add_box("Head_Snout",   (2.44, 0.0, 0.46), (0.48, 0.32, 0.19), mat_scale, rot=(0, 0.04, 0), bevel=0.05, ink=0.028)
    add_box("Head_Jaw",     (2.38, 0.0, 0.27), (0.42, 0.26, 0.12), mat_belly, rot=(0, 0.26, 0), bevel=0.035, ink=0.024)
    # Sharp ivory fangs & fierce glowing eye
    add_cone("Fang_1", (2.56, -0.10, 0.35), 0.036, 0.006, 0.11, mat_horn, rot=(0, math.pi, 0), ink=0.014)
    add_cone("Fang_2", (2.42, -0.10, 0.35), 0.030, 0.005, 0.09, mat_horn, rot=(0, math.pi, 0), ink=0.014)
    add_sphere("Eye_F", (2.18, -0.22, 0.55), 0.066, mat_eye, scale=(1.35, 0.55, 0.85), ink=0.0)
    # Twin swept ancient horns + cheek crest
    add_spline_tube("Horn_Top", [(1.98, -0.12, 0.62, 0.068), (1.72, -0.14, 0.82, 0.042), (1.44, -0.14, 0.94, 0.012)], mat_horn, res=8, ink=0.02)
    add_spline_tube("Horn_Mid", [(1.96,  0.12, 0.58, 0.060), (1.68,  0.14, 0.74, 0.035), (1.42,  0.14, 0.80, 0.010)], mat_horn, res=8, ink=0.02)
    # Tail spade fin + dorsal ridges
    for tx, tz, sc in [(-1.35, 0.25, 0.19), (-1.75, 0.15, 0.16), (-2.15, 0.10, 0.14), (-2.48, 0.16, 0.12)]:
        add_cone(f"Sp_{tx}", (tx, 0.0, tz), 0.055, 0.008, sc, mat_horn, rot=(0, -0.45, 0), ink=0.018)
    tail_fin = [(-2.72, 0.20), (-3.02, 0.38), (-3.22, 0.28), (-2.94, 0.08)]
    make_wing_mesh("Tail_Spade", tail_fin, 0.06, mat_gold, ink=0.026)

    # 4. Sculpted Muscular Tucked Legs & Curved Talons
    for tag, sx, sz in [("Fore", 0.78, -0.20), ("Hind", -0.68, -0.20)]:
        leg_pts = [(sx, -0.18, sz, 0.17), (sx - 0.12, -0.20, sz - 0.22, 0.12), (sx + 0.08, -0.22, sz - 0.38, 0.08)]
        add_spline_tube(f"Leg_{tag}", leg_pts, mat_scale, res=8, ink=0.024)
        for ci, coff in enumerate([-0.05, 0.02, 0.09]):
            add_cone(f"Claw_{tag}_{ci}", (sx + 0.16 + coff, -0.23, sz - 0.44), 0.036, 0.006, 0.14, mat_horn, rot=(0, 0.65, 0), ink=0.014)

    # 5. Sweeping Sculpted Bat-Dragon Wings w/ Bony Finger Struts (Pivoted cleanly from shoulder!)
    wing_pivot = bpy.data.objects.new("WingPivot", None)
    wing_pivot.location = Vector((0.36, 0.0, 0.20))
    scene.collection.objects.link(wing_pivot)

    wing_shape = [
        (0.0, 0.0), (0.58, 0.62), (0.18, 1.18), (-0.72, 1.44),
        (-1.78, 1.24), (-1.42, 0.76), (-1.86, 0.44), (-1.12, 0.26),
        (-1.28, -0.08), (-0.54, 0.08),
    ]
    wing_f = make_wing_mesh("Wing_Front", wing_shape, 0.055, mat_wing, ink=0.032)
    wing_f.location = Vector((0.0, -0.32, 0.0))
    wing_f.parent = wing_pivot

    wing_b = make_wing_mesh("Wing_Back", wing_shape, 0.055, mat_wing_b, ink=0.028)
    wing_b.location = Vector((0.22, 0.36, 0.08))
    wing_b.scale = Vector((0.90, 1.0, 0.90))
    wing_b.parent = wing_pivot

    # 3 Sculpted Golden Wing Bone Fingers radiating across front wing membrane!
    wing_bones = [
        [(0.0, -0.36, 0.0, 0.075), (0.54, -0.36, 0.62, 0.055), (0.18, -0.36, 1.16, 0.035), (-0.72, -0.36, 1.42, 0.02)],
        [(0.18, -0.36, 0.72, 0.042), (-0.78, -0.36, 1.02, 0.028), (-1.72, -0.36, 1.22, 0.014)],
        [(0.10, -0.36, 0.56, 0.038), (-0.86, -0.36, 0.54, 0.024), (-1.80, -0.36, 0.44, 0.012)],
    ]
    for bi, bpts in enumerate(wing_bones):
        bone = add_spline_tube(f"WingBone_{bi}", bpts, mat_gold, res=8, ink=0.018)
        bone.parent = wing_pivot

    setup_ortho_camera(loc=(-0.15, -14.0, 0.42), ortho_scale=6.9, res_x=512, res_y=256)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_SRC, "sky_dragon.blend"))

    flap_poses = [
        (0.14,  0.96),  # Frame 0: High Majestic Upstroke
        (-0.06, 0.66),  # Frame 1: Glide Mid
        (-0.26, -0.54), # Frame 2: Powerful Downstroke
        (-0.10, 0.42),  # Frame 3: Recovery Lift
    ]
    out_files = []
    for idx, (rot_y, scale_z) in enumerate(flap_poses):
        wing_pivot.rotation_euler = Euler((0.0, rot_y, 0.0), "XYZ")
        wing_pivot.scale = Vector((1.0, 1.0, scale_z))
        fpath = os.path.join(VFX_OUT_DIR, f"sky_dragon_{idx}.png")
        render_to_file(fpath)
        out_files.append(fpath)
    return out_files


def render_vfx_pack():
    """Render all 15 smooth continuous-ribbon Blender VFX sprites (zero blocky dashes!) into public/assets/vfx/."""
    rendered = []

    def new_vfx_scene(res_x=256, res_y=256, ortho=3.4, glow_str=0.58):
        scene = mcp_safe_reset()
        setup_2d_lighting(key_rot=(1.05, -0.2, -0.3), key_energy=3.2, fill_energy=1.1)
        setup_fog_glow_compositor(scene, threshold=0.72, strength=glow_str, size=7)
        setup_ortho_camera(loc=(0.0, -10.0, 0.0), ortho_scale=ortho, res_x=res_x, res_y=res_y)
        return scene

    # 1 & 2. Shield Wall Cyan & Red (Smooth Glowing Curved Barrier Ribbon + Diamond Rune!)
    for tag, col_main, col_hot in [("cyan", "#38bdf8", "#e0f2fe"), ("red", "#fb7185", "#ffe4e6")]:
        new_vfx_scene(256, 384, ortho=3.8, glow_str=0.62)
        m_fill = make_emissive_mat(f"SW_F_{tag}", col_main, strength=1.8, alpha=0.38)
        m_rim  = make_emissive_mat(f"SW_R_{tag}", col_main, strength=4.2, alpha=0.92)
        m_hot  = make_emissive_mat(f"SW_H_{tag}", col_hot,  strength=6.2, alpha=0.98)
        pts_outer = []
        pts_inner = []
        for i in range(25):
            t = (i / 24.0) * 2.0 - 1.0
            a = t * 1.15
            taper = 0.35 + 0.65 * math.cos(t * math.pi * 0.45)
            pts_outer.append((math.cos(a) * 1.1 - 0.55, math.sin(a) * 1.48, 0.14 * taper))
            pts_inner.append((math.cos(a) * 0.92 - 0.55, math.sin(a) * 1.38, 0.28 * taper))
        make_ribbon_mesh("SW_Glow", pts_inner, 0.06, m_fill)
        make_ribbon_mesh("SW_Rim",  pts_outer, 0.0,  m_rim)
        make_ribbon_mesh("SW_Core", [(x + 0.04, z, hw * 0.42) for (x, z, hw) in pts_outer], -0.06, m_hot)
        # Central diamond emblem
        diam = [(0.55, 0.42), (0.76, 0.0), (0.55, -0.42), (0.34, 0.0)]
        make_wing_mesh("SW_Diam", diam, 0.04, m_hot, ink=0.0)
        rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, f"shield_wall_{tag}.png")))

    # 3. Sword Spin Ring (Smooth Sweeping Tapered Double-Spiral Whirlwind Ribbons!)
    new_vfx_scene(384, 384, ortho=4.2, glow_str=0.62)
    m_c1 = make_emissive_mat("Spin_Cyan", "#38bdf8", strength=4.0, alpha=0.90)
    m_c2 = make_emissive_mat("Spin_Gold", "#fde047", strength=4.8, alpha=0.94)
    m_wh = make_emissive_mat("Spin_Hot",  "#ffffff", strength=6.2, alpha=0.98)
    for k in range(3):
        a0 = k * (math.pi * 2 / 3)
        pts_a, pts_h, pts_g = [], [], []
        for i in range(28):
            t = i / 27.0
            a = a0 + t * math.pi * 1.35
            taper = math.sin(t * math.pi)
            r1 = 1.62 - t * 0.14
            r2 = 1.18 - t * 0.10
            pts_a.append((math.cos(a) * r1, math.sin(a) * r1, 0.16 * taper + 0.015))
            pts_h.append((math.cos(a) * (r1 + 0.03), math.sin(a) * (r1 + 0.03), 0.06 * taper + 0.008))
            pts_g.append((math.cos(a + 0.35) * r2, math.sin(a + 0.35) * r2, 0.11 * taper + 0.012))
        make_ribbon_mesh(f"SpA_{k}", pts_a, 0.04, m_c1)
        make_ribbon_mesh(f"SpH_{k}", pts_h, -0.02, m_wh)
        make_ribbon_mesh(f"SpG_{k}", pts_g, 0.0, m_c2)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "sword_spin_ring.png")))

    # 4. Superman Shock Cone (Razor-Smooth Parabolic Golden Mach Cone!)
    new_vfx_scene(384, 256, ortho=4.2, glow_str=0.65)
    m_g0 = make_emissive_mat("Sup_Fill", "#f59e0b", strength=2.2, alpha=0.40)
    m_g1 = make_emissive_mat("Sup_Gold", "#fbbf24", strength=4.4, alpha=0.92)
    m_g2 = make_emissive_mat("Sup_Hot",  "#ffffff", strength=6.4, alpha=0.98)
    p_out, p_in, p_glow = [], [], []
    for i in range(33):
        t = (i / 32.0) * 2.0 - 1.0
        taper = 1.0 - abs(t) * 0.82
        x = 1.52 - (t * t) * 2.85
        z = t * 1.16
        p_glow.append((x - 0.12, z, 0.24 * taper + 0.02))
        p_out.append((x, z, 0.12 * taper + 0.015))
        p_in.append((x + 0.05, z * 0.94, 0.055 * taper + 0.008))
    make_ribbon_mesh("Sup_G", p_glow, 0.06, m_g0)
    make_ribbon_mesh("Sup_O", p_out,  0.0,  m_g1)
    make_ribbon_mesh("Sup_I", p_in,  -0.05, m_g2)
    # Trailing inner sonic ring!
    ring_pts = [(-0.28, t * 0.72, 0.05 * math.cos(t * 1.3) + 0.01) for t in [i / 16.0 * 2 - 1 for i in range(17)]]
    make_ribbon_mesh("Sup_Ring", ring_pts, 0.0, m_g1)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "superman_cone.png")))

    # 5 & 6. Smooth Tapered Crescent Slash Arcs (Cyan & Red!)
    for tag, c_main, c_hot in [("cyan", "#38bdf8", "#ffffff"), ("red", "#f43f5e", "#fef08a")]:
        new_vfx_scene(256, 384, ortho=3.8, glow_str=0.62)
        m_a = make_emissive_mat(f"Sl_{tag}", c_main, strength=4.2, alpha=0.90)
        m_h = make_emissive_mat(f"SlH_{tag}", c_hot, strength=6.4, alpha=0.98)
        p1, p2 = [], []
        for i in range(33):
            t = (i / 32.0) * 2.0 - 1.0
            a = t * 1.32
            taper = math.cos(t * math.pi * 0.48) ** 1.3
            p1.append((math.cos(a) * 1.25 - 0.35, math.sin(a) * 1.56, 0.24 * taper + 0.008))
            p2.append((math.cos(a) * 1.33 - 0.35, math.sin(a) * 1.60, 0.08 * taper + 0.004))
        make_ribbon_mesh(f"SlM_{tag}", p1, 0.02, m_a)
        make_ribbon_mesh(f"SlC_{tag}", p2, -0.04, m_h)
        rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, f"slash_arc_{tag}.png")))

    # 7. Graceful Sculpted Multi-Tiered Golden Angel Wings (Cleric R Ước Nguyện!)
    new_vfx_scene(384, 256, ortho=4.2, glow_str=0.58)
    m_w1 = make_emissive_mat("Wing_Gold", "#fbbf24", strength=3.4, alpha=0.88)
    m_w2 = make_emissive_mat("Wing_Hot",  "#fef9c3", strength=5.2, alpha=0.96)
    for side in (-1, 1):
        # Sweeping sculpted angel wing silhouette + layered feather tips!
        wing_poly = [
            (side * 0.14,  0.02),
            (side * 0.72,  0.76),
            (side * 1.48,  1.06),
            (side * 1.92,  0.86),
            (side * 1.52,  0.54),
            (side * 1.76,  0.34),
            (side * 1.30,  0.14),
            (side * 1.48, -0.08),
            (side * 0.98, -0.22),
            (side * 1.10, -0.44),
            (side * 0.56, -0.42),
            (side * 0.16, -0.22),
        ]
        make_wing_mesh(f"AngelW_{side}", wing_poly, 0.04, m_w1, ink=0.0)
        inner_poly = [(x * 0.78, z * 0.78 + 0.08) for (x, z) in wing_poly]
        w_in = make_wing_mesh(f"AngelWIn_{side}", inner_poly, 0.04, m_w2, ink=0.0)
        w_in.location = Vector((0, -0.06, 0))
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "angel_wings.png")))

    # 8. Cleric Holy Rune Circle (Smooth Continuous Rings + Starburst!)
    new_vfx_scene(384, 384, ortho=4.0, glow_str=0.55)
    m_em1 = make_emissive_mat("Cl_Em", "#34d399", strength=4.0, alpha=0.90)
    m_em2 = make_emissive_mat("Cl_Gd", "#fef08a", strength=5.4, alpha=0.96)
    for rad, hw, mat_r in [(1.68, 0.055, m_em1), (1.42, 0.03, m_em2), (0.98, 0.035, m_em1)]:
        cpts = [(math.cos(i / 48.0 * math.pi * 2) * rad, math.sin(i / 48.0 * math.pi * 2) * rad, hw) for i in range(49)]
        make_ribbon_mesh(f"ClRing_{rad}", cpts, 0.0, mat_r)
    for k in range(4):
        a = k * math.pi * 0.5
        make_ribbon_mesh(f"ClCross_{k}", [(0, 0, 0.06), (math.cos(a) * 0.85, math.sin(a) * 0.85, 0.01)], -0.04, m_em2)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "cleric_rune_circle.png")))

    # 9. Archer R Crimson Mark Eye Crosshair (Smooth Glowing Almond Eye + Target Reticle!)
    new_vfx_scene(256, 256, ortho=3.2, glow_str=0.60)
    m_r1 = make_emissive_mat("Mk_Red", "#f43f5e", strength=4.4, alpha=0.94)
    m_r2 = make_emissive_mat("Mk_Hot", "#ffe4e6", strength=6.2, alpha=0.98)
    for sign in (-1, 1):
        arc = []
        for i in range(25):
            t = (i / 24.0) * 2.0 - 1.0
            x = t * 1.18
            z = sign * (1.0 - t * t) * 0.66
            arc.append((x, z, 0.075 * (1.0 - abs(t) * 0.45)))
        make_ribbon_mesh(f"EyeLid_{sign}", arc, 0.0, m_r1)
    add_sphere("EyeIris",  (0, 0.04, 0), 0.34, m_r1, segs=24, rings=14, ink=0.0)
    add_sphere("EyePupil", (0, -0.06, 0), 0.16, m_r2, segs=20, rings=12, ink=0.0)
    for (x1, z1, x2, z2) in [(0, 0.82, 0, 1.24), (0, -0.82, 0, -1.24), (1.05, 0, 1.42, 0), (-1.05, 0, -1.42, 0)]:
        make_ribbon_mesh(f"MkT_{x1}_{z1}", [(x1, z1, 0.055), (x2, z2, 0.02)], -0.04, m_r2)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "mark_eye_red.png")))

    # 10 & 11. Summoner Ornate Rotating Rune Halos (Continuous Smooth Rings + Hexagram + Cardinal Spires!)
    for tag, c_main, c_hot in [("blue", "#38bdf8", "#e0f2fe"), ("red", "#f43f5e", "#fecdd3")]:
        new_vfx_scene(384, 384, ortho=4.2, glow_str=0.58)
        m1 = make_emissive_mat(f"SH1_{tag}", c_main, strength=4.2, alpha=0.92)
        m2 = make_emissive_mat(f"SH2_{tag}", c_hot,  strength=6.0, alpha=0.98)
        for rad, hw, mr in [(1.58, 0.055, m1), (1.32, 0.025, m2), (1.06, 0.04, m1)]:
            cpts = [(math.cos(i / 56.0 * math.pi * 2) * rad, math.sin(i / 56.0 * math.pi * 2) * rad, hw) for i in range(57)]
            make_ribbon_mesh(f"SHR_{tag}_{rad}", cpts, 0.0, mr)
        for k in range(6):
            a = (k / 6.0) * math.pi * 2
            b = ((k + 2) / 6.0) * math.pi * 2
            make_ribbon_mesh(f"SHS_{tag}_{k}", [(math.cos(a) * 1.06, math.sin(a) * 1.06, 0.032), (math.cos(b) * 1.06, math.sin(b) * 1.06, 0.032)], -0.02, m1)
        for k in range(4):
            a = k * math.pi * 0.5
            pts_sp = [
                (math.cos(a) * 1.56, math.sin(a) * 1.56, 0.14),
                (math.cos(a) * 1.98, math.sin(a) * 1.98, 0.01),
            ]
            make_ribbon_mesh(f"SHP_{tag}_{k}", pts_sp, -0.04, m2)
        rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, f"summoner_halo_{tag}.png")))

    # 12. Smooth Swirling Wind Updraft Stream Ribbon (Zero Dashes!)
    new_vfx_scene(256, 512, ortho=4.8, glow_str=0.52)
    m_w1 = make_emissive_mat("Wind_Main", "#5eead4", strength=3.4, alpha=0.78)
    m_w2 = make_emissive_mat("Wind_Hot",  "#f0fdfa", strength=5.0, alpha=0.92)
    for ribbon in range(3):
        phase = ribbon * 2.09
        rpts = []
        for i in range(41):
            t = (i / 40.0) * 2.0 - 1.0
            z = t * 2.15
            x = math.sin(t * 4.8 + phase) * (0.52 + ribbon * 0.11)
            taper = math.cos(t * math.pi * 0.48) ** 1.2
            rpts.append((x, z, (0.095 if ribbon == 1 else 0.065) * taper + 0.008))
        make_ribbon_mesh(f"WStream_{ribbon}", rpts, ribbon * 0.02, m_w2 if ribbon == 1 else m_w1)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "wind_stream.png")))

    # 13. Fire Meteor Projectile (High-res + smooth flame cone!)
    new_vfx_scene(256, 256, ortho=3.2, glow_str=0.60)
    m_rock = make_toon_mat("Met_Rock", "#9a3412", "#431407", "#fb923c")
    m_fl1  = make_emissive_mat("Met_Fl1", "#f97316", strength=4.4, alpha=0.90)
    m_fl2  = make_emissive_mat("Met_Fl2", "#fde047", strength=6.0, alpha=0.96)
    add_sphere("Met_Core", (0.28, 0, 0), 0.54, m_rock, segs=24, rings=16, ink=0.036)
    add_cone("Met_Tail1", (-0.52, 0.08, 0), 0.56, 0.02, 1.65, m_fl1, rot=(0, -math.pi * 0.5, 0), verts=24, ink=0.0)
    add_cone("Met_Tail2", (-0.32, -0.05, 0), 0.35, 0.01, 1.15, m_fl2, rot=(0, -math.pi * 0.5, 0), verts=20, ink=0.0)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "fire_meteor.png")))

    # 14. Faceted Ice Crystal Projectile
    new_vfx_scene(256, 256, ortho=3.0, glow_str=0.55)
    m_ic1 = make_toon_mat("Ice_Body", "#38bdf8", "#0369a1", "#e0f2fe")
    m_ic2 = make_emissive_mat("Ice_Core", "#e0f2fe", strength=4.8, alpha=0.96)
    for k in range(6):
        a = (k / 6.0) * math.pi * 2
        add_cone(f"Shard_{k}", (math.cos(a) * 0.52, 0, math.sin(a) * 0.52), 0.24, 0.01, 0.88, m_ic1, rot=(0, -a + math.pi * 0.5, 0), verts=6, ink=0.028)
    add_sphere("Ice_Core", (0, -0.1, 0), 0.32, m_ic2, segs=16, rings=10, ink=0.0)
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "ice_crystal.png")))

    # 15. Purple Cleric Glass Potion Flask (Smooth 32-seg Royal Purple Toon-Shaded Elixir!)
    new_vfx_scene(256, 256, ortho=2.8, glow_str=0.35)
    m_liq  = make_toon_mat("Pot_Liq",  "#9333ea", "#581c87", "#d8b4fe")
    m_hi   = make_emissive_mat("Pot_Hi", "#f5d0fe", strength=2.6, alpha=0.95)
    m_neck = make_toon_mat("Pot_Neck", "#cbd5e1", "#64748b", "#ffffff")
    m_cork = make_toon_mat("Pot_Cork", "#b45309", "#78350f", "#f59e0b")
    add_sphere("Flask_Bulb",  (0, 0, -0.22), 0.68, m_liq, segs=32, rings=20, ink=0.042)
    add_sphere("Flask_Shine", (-0.24, -0.58, -0.02), 0.14, m_hi, segs=16, rings=10, ink=0.0)
    add_cylinder("Flask_Neck", (0, 0, 0.56), 0.23, 0.42, m_neck, verts=24, bevel=0.02, ink=0.036)
    add_cylinder("Flask_Lip",  (0, 0, 0.76), 0.30, 0.12, m_neck, verts=24, bevel=0.02, ink=0.032)
    add_cylinder("Flask_Cork", (0, 0, 0.94), 0.19, 0.26, m_cork, verts=20, bevel=0.02, ink=0.032)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_SRC, "vfx_pack.blend"))
    rendered.append(render_to_file(os.path.join(VFX_OUT_DIR, "potion_purple.png")))

    return rendered


if __name__ == "__main__":
    build_and_render_sky_dragon()
    render_vfx_pack()
