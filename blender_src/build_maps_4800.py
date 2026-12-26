"""
Build & Render ALL 6 DOUBLE-SIZE (4800 x 2700) ASYMMETRIC SFH 2.5D Maps in Blender!
1 Blender meter = 100 world px -> [0..48.0m] x [0..27.0m], EXACT 1:1 pixel sync with map_layouts_4800.py!

Outputs per map id:
  - blender_src/maps/{id}_4800.blend
  - public/assets/maps/{id}/bg.jpg          (1920x1080 Parallax Background Layer)
  - public/assets/maps/{id}/tile_0_0.png    (1600x900 Top-Left Transparent Terrain RGBA)
  - public/assets/maps/{id}/tile_1_0.png    (1600x900 Top-Right Transparent Terrain RGBA)
  - public/assets/maps/{id}/tile_0_1.png    (1600x900 Bottom-Left Transparent Terrain RGBA)
  - public/assets/maps/{id}/tile_1_1.png    (1600x900 Bottom-Right Transparent Terrain RGBA)
  - public/assets/maps/{id}/preview.jpg     (960x540 Full Combined Map Card & Inspection Preview)
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler
import sfh_common as S
import bg_builders as BG
from map_layouts_4800 import WORLD_W, WORLD_H, MAPS_4800

MOUNTAINTOP_BG_IMG = r"C:\Users\ACER-FPT\.gemini\antigravity\brain\d463b0ae-f8be-44bc-8c10-0bbea85f9332\giants_frozen_peak_bg_1798258257260.jpg"

SCALE = 0.01  # 100px = 1.0 Blender meter (4800x2700 -> 48.0m x 27.0m)


def wx(x):
    return x * SCALE


def wz(y):
    return (WORLD_H - y) * SCALE


def make_gradient_sky(name, top_hex, mid_hex, bot_hex, col, y_depth=24.0):
    """Full-backdrop smooth 3-stop painterly sky gradient plane behind everything in BG collection."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    # Oversized slightly to accommodate parallax smoothly
    v0 = bm.verts.new((-4.0, y_depth, -2.0))
    v1 = bm.verts.new((52.0, y_depth, -2.0))
    v2 = bm.verts.new((52.0, y_depth, 29.0))
    v3 = bm.verts.new((-4.0, y_depth, 29.0))
    bm.faces.new((v0, v1, v2, v3))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    S.link_to_col(obj, col)

    mat = bpy.data.materials.new(name + "_Mat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = 'LINEAR'
    cr.elements[0].position = 0.05
    cr.elements[0].color = S.hex_to_linear(bot_hex)
    cr.elements[1].position = 0.50
    cr.elements[1].color = S.hex_to_linear(mid_hex)
    el2 = cr.elements.new(0.95)
    el2.color = S.hex_to_linear(top_hex)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    S.assign_mat(obj, mat)
    return obj


def create_exact_slab(name, x1, y1, x2, y2, thickness, mat_top, mat_side, col, depth_y=1.8, y_off=0.0, ink=0.045):
    """Exact 1:1 platform/ramp slab whose TOP surface runs mathematically from (x1, y1) to (x2, y2)!"""
    bx1, bz1 = wx(x1), wz(y1)
    bx2, bz2 = wx(x2), wz(y2)
    th = thickness * SCALE
    cap_h = min(th * 0.34, 0.16)

    # Top cap exact quad extruded along Y
    pts_cap = [(bx1, bz1), (bx2, bz2), (bx2, bz2 - cap_h), (bx1, bz1 - cap_h)]
    cap = S.create_extruded_poly(f"{name}_Cap", pts_cap, depth_y + 0.14, (0, y_off, 0), mat_top, bevel=0.025, ink=ink, col=col)

    # Structural stone/timber body beneath top cap
    pts_body = [(bx1 + 0.04, bz1 - cap_h), (bx2 - 0.04, bz2 - cap_h), (bx2 - 0.08, bz2 - th), (bx1 + 0.08, bz1 - th)]
    body = S.create_extruded_poly(f"{name}_Body", pts_body, depth_y, (0, y_off + 0.04, 0), mat_side, bevel=0.02, ink=ink, col=col)
    return cap, body


def create_under_arch(name, x1, y1, x2, y2, arch_h, mat_stone, col, y_off=0.55, pointed=False, ink=0.042):
    """Decorative Gothic or Romanesque masonry arch + corbel legs beneath an elevated bridge!"""
    span = wx(x2) - wx(x1)
    if span < 2.2:
        return
    cx = (wx(x1) + wx(x2)) * 0.5
    top_z = (wz(y1) + wz(y2)) * 0.5 - 0.36
    hw = span * 0.44
    ah = min(arch_h, span * 0.32)
    # Build arch spandrel polygon (outer top corners + inner arched cutout!)
    pts = [(cx - hw, top_z), (cx + hw, top_z), (cx + hw, top_z - ah), (cx + hw * 0.78, top_z - ah)]
    segs = 8
    for i in range(segs + 1):
        t = i / segs  # 0 (right) -> 1 (left)
        ang = t * math.pi
        ax = cx + math.cos(ang) * (hw * 0.78)
        curve = (math.sin(ang) ** (0.65 if pointed else 1.0))
        az = (top_z - ah) + curve * (ah * 0.82)
        pts.append((ax, az))
    pts.append((cx - hw, top_z - ah))
    S.create_extruded_poly(name, pts, 0.9, (0, y_off, 0), mat_stone, bevel=0.025, ink=ink, col=col)


def create_railing_behind(name, x1, y1, x2, y2, height, mat, col, style="balustrade"):
    """Background low balustrade/battlement behind a platform (depth y=+0.85, zero clutter!)."""
    bx1, bz1 = wx(x1) + 0.3, wz(y1)
    bx2, bz2 = wx(x2) - 0.3, wz(y2)
    if bx2 - bx1 < 1.2:
        return
    if style == "crenellation":
        n_merlons = max(2, int((bx2 - bx1) / 1.15))
        step = (bx2 - bx1) / n_merlons
        for i in range(n_merlons):
            mx = bx1 + (i + 0.5) * step
            t = (mx - bx1) / max(0.01, bx2 - bx1)
            mz = bz1 + (bz2 - bz1) * t
            S.create_box(f"{name}_Mer_{i}", (mx, 0.82, mz + height * 0.5), (step * 0.58, 0.35, height), mat, bevel=0.025, ink=0.036, col=col)
    else:
        # Top rail + spaced posts
        pts = [(bx1, bz1 + height), (bx2, bz2 + height), (bx2, bz2 + height - 0.14), (bx1, bz1 + height - 0.14)]
        S.create_extruded_poly(f"{name}_Rail", pts, 0.24, (0, 0.85, 0), mat, bevel=0.015, ink=0.032, col=col)
        n_posts = max(3, int((bx2 - bx1) / 0.95))
        for i in range(n_posts + 1):
            t = i / n_posts
            px = bx1 + (bx2 - bx1) * t
            pz = bz1 + (bz2 - bz1) * t
            S.create_box(f"{name}_Post_{i}", (px, 0.85, pz + height * 0.45), (0.14, 0.20, height * 0.9), mat, bevel=0.015, ink=0.026, col=col)


def create_ladder_3d(name, lad, mat_rail, mat_rung, col):
    lx = wx(lad["x"])
    z_top = wz(lad["topY"])
    z_bot = wz(lad["botY"])
    h = z_top - z_bot
    cz = (z_top + z_bot) * 0.5
    hw = lad["w"] * SCALE * 0.44
    for sgn in (-1, 1):
        S.create_box(f"{name}_Rail_{sgn}", (lx + sgn * hw, -0.15, cz), (0.09, 0.12, h + 0.12), mat_rail, bevel=0.015, ink=0.028, col=col)
    n_rungs = max(3, int(h / 0.38))
    for i in range(n_rungs):
        rz = z_bot + 0.24 + i * ((h - 0.40) / max(1, n_rungs - 1))
        S.create_box(f"{name}_Rung_{i}", (lx, -0.15, rz), (hw * 2.0, 0.08, 0.065), mat_rung, bevel=0.01, ink=0.022, col=col)


def create_brazier_prop(name, lx_px, ly_px, bowl_mat, flame_hex, col):
    bx, bz = wx(lx_px), wz(ly_px)
    m_flame = S.make_emissive_mat(f"{name}_FlameMat", flame_hex, strength=3.0)
    m_core = S.make_emissive_mat(f"{name}_CoreMat", "#ffffff", strength=3.4)
    S.create_cyl(f"{name}_Ped", (bx, 0.25, bz - 0.55), 0.26, 0.18, 0.55, bowl_mat, segs=10, bevel=0.02, ink=0.032, col=col)
    S.create_cyl(f"{name}_Bowl", (bx, 0.25, bz - 0.20), 0.18, 0.36, 0.24, bowl_mat, segs=12, bevel=0.02, ink=0.032, col=col)
    S.create_cyl(f"{name}_Flame", (bx, 0.22, bz + 0.12), 0.24, 0.02, 0.52, m_flame, segs=8, ink=0.0, col=col)
    S.create_sphere(f"{name}_Core", (bx, 0.18, bz - 0.02), (0.14, 0.12, 0.18), m_core, ink=0.0, col=col)


def create_chain_catenary(name, p1_px, p2_px, sag_m, mat_iron, col):
    x1, z1 = wx(p1_px[0]), wz(p1_px[1])
    x2, z2 = wx(p2_px[0]), wz(p2_px[1])
    pts = []
    segs = 8
    for i in range(segs + 1):
        t = i / segs
        px = x1 + (x2 - x1) * t
        pz = z1 + (z2 - z1) * t - math.sin(t * math.pi) * sag_m
        pts.append((px, 0.55, pz, 1.0))
    S.create_curve_tube(name, pts, 0.075, mat_iron, ink=0.026, col=col)


def create_pine_tree(name, bx, bz, height, m_trunk, m_leaf, m_snow, col, y_depth=2.2):
    S.create_cyl(f"{name}_Tr", (bx, y_depth, bz + height * 0.28), 0.22, 0.12, height * 0.56, m_trunk, segs=8, ink=0.035, col=col)
    for tier in range(4):
        frac = tier / 3.0
        r = height * (0.34 - frac * 0.19)
        th = height * 0.34
        tz = bz + height * (0.34 + frac * 0.20)
        S.create_cyl(f"{name}_Lf_{tier}", (bx, y_depth, tz), r, 0.04, th, m_leaf, segs=10, ink=0.035, col=col)
        if m_snow:
            S.create_cyl(f"{name}_Sn_{tier}", (bx, y_depth - 0.05, tz + th * 0.16), r * 0.82, 0.03, th * 0.55, m_snow, segs=10, ink=0.024, col=col)


def create_thatched_hut(name, cx_px, floor_y_px, width_px, height_px, m_wood, m_thatch, m_moss, col):
    """Iconic Village stilt hut sitting behind a walkable deck (y_depth = +1.15m so heroes walk in front!)."""
    bx, bz = wx(cx_px), wz(floor_y_px)
    w, h = width_px * SCALE, height_px * SCALE
    # Posts & woven bamboo cabin wall
    S.create_box(f"{name}_Cabin", (bx, 1.25, bz + h * 0.34), (w * 0.78, 0.9, h * 0.68), m_wood, bevel=0.03, ink=0.042, col=col)
    # Dark cozy doorway cutout
    m_dk = S.make_toon_mat(f"{name}_Door", "#1e1610", "#0c0805", "#36271d")
    S.create_box(f"{name}_Door", (bx, 0.76, bz + h * 0.24), (w * 0.28, 0.12, h * 0.46), m_dk, bevel=0.01, ink=0.024, col=col)
    # Peaked flared straw thatched roof + mossy clumps!
    r_pts = [(bx - w * 0.62, bz + h * 0.58), (bx - w * 0.08, bz + h * 1.18), (bx + w * 0.08, bz + h * 1.18), (bx + w * 0.62, bz + h * 0.58)]
    S.create_extruded_poly(f"{name}_Roof", r_pts, 1.35, (0, 1.15, 0), m_thatch, bevel=0.04, ink=0.048, col=col)
    S.create_sphere(f"{name}_Moss1", (bx - w * 0.24, 0.48, bz + h * 0.80), (w * 0.20, 0.18, h * 0.14), m_moss, ink=0.030, col=col)
    S.create_sphere(f"{name}_Moss2", (bx + w * 0.22, 0.48, bz + h * 0.74), (w * 0.16, 0.16, h * 0.12), m_moss, ink=0.030, col=col)


# ==============================================================================
# BIOME-SPECIFIC BACKGROUND & FOREGROUND BUILDERS (1:1 WITH MAPS_4800!)
# ==============================================================================
def build_altus_scene(cfg, bg_col, fg_col):
    # Painterly Atmospheric Sunset Volcanic Fortress Background (BG Layer -> scrolls 0.35x, ZERO foreground shadow!)
    BG.build_altus_bg(bg_col)

    # Foreground Materials (matching cao nguyên.jpg!)
    m_stone_top = S.make_textured_toon_mat("Alt_Top", "#d4b47c", "#8f6f40", "#f2dca8", noise_scale=2.2)
    m_stone_side = S.make_textured_toon_mat("Alt_Side", "#947449", "#543d22", "#c4a06c", noise_scale=2.6)
    m_basalt_top = S.make_textured_toon_mat("Alt_BasTop", "#6c707a", "#3d4047", "#969ba8", noise_scale=3.0)
    m_basalt_side = S.make_textured_toon_mat("Alt_BasSide", "#464952", "#22242b", "#6b707d", noise_scale=3.0)
    m_wood = S.make_textured_toon_mat("Alt_Wood", "#7d5331", "#472c16", "#ad784b", noise_scale=3.8)
    m_iron = S.make_toon_mat("Alt_Iron", "#4b5261", "#20242e", "#7d8699", spec=True)
    m_lava = S.make_emissive_mat("Alt_Lava", "#fb923c", strength=2.6)
    m_lava_hot = S.make_emissive_mat("Alt_LavaHot", "#fef08a", strength=3.0)
    m_crate = S.make_textured_toon_mat("Alt_Crate", "#bfa06a", "#785d34", "#ebd19d", noise_scale=4.0)

    # Basalt fortress ground shores flanking the 2 lava pits!
    gy = cfg["groundY"]
    shores = [(0, 1680), (3240, 3820), (4080, 4800)]
    for idx, (sx1, sx2) in enumerate(shores):
        create_exact_slab(f"BasaltShore_{idx}", sx1, gy, sx2, gy, 420, m_basalt_top, m_basalt_side, fg_col, depth_y=2.4)
        create_railing_behind(f"ShoreWall_{idx}", sx1 + 40, gy, sx2 - 40, gy, 0.72, m_basalt_side, fg_col, style="crenellation")

    # Molten Lava Surfaces inside both pits!
    for pi, pit in enumerate(cfg["lavaPits"]):
        lx1, lx2, dy = wx(pit["x1"]), wx(pit["x2"]), wz(pit["deathY"])
        S.create_box(f"LavaSea_{pi}", ((lx1 + lx2) * 0.5, 0.9, dy - 0.8), (lx2 - lx1 + 0.4, 2.2, 2.0), m_lava, bevel=0.0, ink=0.0, col=fg_col)
        S.create_box(f"LavaStreak_{pi}", ((lx1 + lx2) * 0.5, 0.1, dy + 0.05), ((lx2 - lx1) * 0.72, 0.5, 0.22), m_lava_hot, bevel=0.02, ink=0.0, col=fg_col)

    # All exact asymmetric platforms + architecture!
    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "stone_bridge")
        if arch == "obsidian_island":
            create_exact_slab(f"ObsIsl_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_basalt_top, m_basalt_side, fg_col, depth_y=2.2)
            # Jagged floating volcanic rock underside!
            bx1, bx2, bz = wx(p["x1"]), wx(p["x2"]), wz(p["y1"]) - p["thickness"] * SCALE
            cx = (bx1 + bx2) * 0.5
            pts = [(bx1 + 0.1, bz), (bx2 - 0.1, bz), (bx2 - 0.5, bz - 1.3), (cx + 0.2, bz - 2.3), (cx - 0.6, bz - 1.9), (bx1 + 0.4, bz - 1.1)]
            S.create_extruded_poly(f"ObsUnder_{i}", pts, 1.8, (0, 0.1, 0), m_basalt_side, bevel=0.05, ink=0.048, col=fg_col)
        elif arch in ("wood_deck", "wood_ramp"):
            create_exact_slab(f"WoodPlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_wood, m_stone_side, fg_col)
            create_railing_behind(f"WoodRail_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.68, m_stone_side, fg_col, style="crenellation")
            # Support columns down to shore
            for cx_p in (p["x1"] + 90, p["x2"] - 90):
                t = (cx_p - p["x1"]) / max(1, p["x2"] - p["x1"])
                py_p = p["y1"] + (p["y2"] - p["y1"]) * t
                col_h = (gy - py_p) * SCALE
                if 0.6 < col_h < 6.0:
                    S.create_box(f"SupCol_{i}_{cx_p}", (wx(cx_p), 0.78, wz(py_p) - col_h * 0.5 - 0.35), (0.65, 0.75, col_h), m_stone_side, bevel=0.03, ink=0.04, col=fg_col)
        else:
            create_exact_slab(f"StonePlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_stone_top, m_stone_side, fg_col)
            create_under_arch(f"Arch_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 2.4 if arch == "crown_arch" else 1.7, m_stone_side, fg_col)
            create_railing_behind(f"Cren_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.72, m_stone_top, fg_col, style="crenellation")

    # Iconic heavy iron suspension chains linking high Crown Arch to asymmetric wings!
    create_chain_catenary("ChainL1", (1880, 1120), (1160, 1180), 0.9, m_iron, fg_col)
    create_chain_catenary("ChainL2", (1880, 1200), (1560, 1780), 0.7, m_iron, fg_col)
    create_chain_catenary("ChainR1", (3040, 1120), (3580, 1160), 0.9, m_iron, fg_col)
    create_chain_catenary("ChainR2", (3020, 1240), (3320, 1450), 0.7, m_iron, fg_col)

    for i, l in enumerate(cfg["ladders"]):
        create_ladder_3d(f"AltLad_{i}", l, m_wood, m_stone_top, fg_col)
    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"AltCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.05, c["h"] * SCALE), m_crate, bevel=0.04, ink=0.036, col=fg_col)
    for i, lt in enumerate(cfg["lights"]):
        if lt["kind"] == "brazier":
            create_brazier_prop(f"AltBraz_{i}", lt["x"], lt["y"], m_stone_side, lt["color"], fg_col)


def build_liurnia_scene(cfg, bg_col, fg_col):
    BG.build_liurnia_bg(bg_col)

    m_top = S.make_textured_toon_mat("Li_Top", "#9aa6ba", "#5d687a", "#d0dbeb", noise_scale=2.6)
    m_side = S.make_textured_toon_mat("Li_Side", "#6c768a", "#3c4352", "#9aa5ba", noise_scale=2.8)
    m_iron = S.make_toon_mat("Li_Iron", "#364052", "#161b26", "#64728a", spec=True)
    m_parapet = S.make_textured_toon_mat("Li_Para", "#838fa3", "#4c5566", "#b8c4d6", noise_scale=3.2)

    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "gothic_deck")
        create_exact_slab(f"GothPlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_top, m_side, fg_col)
        create_under_arch(f"GothArch_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 2.3 if arch in ("gothic_hall", "gothic_observatory") else 1.6, m_side, fg_col, pointed=True)
        create_railing_behind(f"GothBal_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.72, m_top, fg_col, style="balustrade")
        # Hanging gothic spire corbels under ends
        for ex in (wx(p["x1"]) + 0.6, wx(p["x2"]) - 0.6):
            S.create_cyl(f"Corbel_{i}_{ex:.1f}", (ex, 0.35, wz(p["y1"]) - 1.3), 0.35, 0.04, 1.2, m_side, rot=(math.radians(180), 0, 0), segs=6, ink=0.036, col=fg_col)

    for i, l in enumerate(cfg["ladders"]):
        create_ladder_3d(f"LiLad_{i}", l, m_iron, m_top, fg_col)
    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"LiCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.0, c["h"] * SCALE), m_parapet, bevel=0.04, ink=0.036, col=fg_col)
    for i, lt in enumerate(cfg["lights"]):
        if lt["kind"] == "brazier":
            create_brazier_prop(f"LiBraz_{i}", lt["x"], lt["y"], m_side, lt["color"], fg_col)


def build_erdtree_scene(cfg, bg_col, fg_col):
    BG.build_erdtree_bg(bg_col)

    m_marb_top = S.make_textured_toon_mat("Erd_MTop", "#f5ebd6", "#bfb090", "#ffffff", noise_scale=2.5)
    m_marb_side = S.make_textured_toon_mat("Erd_MSide", "#d9c8a3", "#94805c", "#f5ebd6", noise_scale=2.8)
    m_gold = S.make_toon_mat("Erd_Gold", "#e0b043", "#946b1a", "#fff09c", spec=True)
    m_root = S.make_textured_toon_mat("Erd_Root", "#7a5833", "#473018", "#ab804f", noise_scale=3.6)
    m_vine = S.make_toon_mat("Erd_Vine", "#4e7a3b", "#2a471e", "#7eb565")

    # Continuous Golden Marble Courtyard Floor across all 4800px!
    gy = cfg["groundY"]
    create_exact_slab("ErdCourtyard", 0, gy, WORLD_W, gy, 280, m_marb_top, m_marb_side, fg_col, depth_y=2.4)
    create_railing_behind("ErdCourtRail", 80, gy, 1600, gy, 0.68, m_marb_top, fg_col, style="balustrade")
    create_railing_behind("ErdCourtRailR", 3200, gy, 4720, gy, 0.68, m_marb_top, fg_col, style="balustrade")

    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "marble_deck")
        create_exact_slab(f"ErdPlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_marb_top, m_gold if arch == "golden_altar" else m_marb_side, fg_col)
        create_railing_behind(f"ErdBal_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.66, m_marb_top, fg_col, style="balustrade")
        # Left Wing: Twisting Giant Erdtree Roots wrapping underneath!
        if arch in ("root_ramp", "root_terrace"):
            bx1, bx2 = wx(p["x1"]), wx(p["x2"])
            bz1, bz2 = wz(p["y1"]), wz(p["y2"])
            r_pts = [(bx1 + 0.4, 0.55, bz1 - 0.3, 1.2), ((bx1 + bx2) * 0.5, 0.45, (bz1 + bz2) * 0.5 - 1.1, 1.5), (bx2 - 0.5, 0.55, wz(gy), 1.8)]
            S.create_curve_tube(f"ErdGiantRoot_{i}", r_pts, 0.36, m_root, ink=0.042, col=fg_col)
        # Right Wing & Center: Tall Fluted Greek Marble Columns + Gold Capitals!
        elif arch in ("colonnade_deck", "colonnade_top", "golden_altar", "marble_deck"):
            create_under_arch(f"ErdArch_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 1.9, m_marb_side, fg_col)
            for cx_p in (p["x1"] + 120, p["x2"] - 120):
                col_top = wz(p["y1"]) - 0.45
                col_bot = wz(gy)
                ch = min(5.5, col_top - col_bot)
                if ch > 0.8:
                    S.create_cyl(f"GreekCol_{i}_{cx_p}", (wx(cx_p), 0.78, col_top - ch * 0.5), 0.32, 0.28, ch, m_marb_top, segs=12, ink=0.036, col=fg_col)
                    S.create_box(f"GreekCap_{i}_{cx_p}", (wx(cx_p), 0.78, col_top - 0.14), (0.88, 0.88, 0.28), m_gold, bevel=0.03, ink=0.032, col=fg_col)
            # Draping green sanctuary vines on right colonnade
            if arch == "colonnade_deck":
                vx = wx((p["x1"] + p["x2"]) * 0.5)
                vz = wz(p["y1"]) - 0.2
                S.create_curve_tube(f"Vine_{i}", [(vx, -0.5, vz, 1.0), (vx + 0.3, -0.5, vz - 0.9, 0.7), (vx - 0.1, -0.5, vz - 1.7, 0.3)], 0.08, m_vine, ink=0.02, col=fg_col)

    for i, l in enumerate(cfg["ladders"]):
        create_ladder_3d(f"ErdLad_{i}", l, m_root, m_gold, fg_col)
    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"ErdCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.05, c["h"] * SCALE), m_marb_top, bevel=0.04, ink=0.038, col=fg_col)
    for i, lt in enumerate(cfg["lights"]):
        if lt["kind"] == "brazier":
            create_brazier_prop(f"ErdBraz_{i}", lt["x"], lt["y"], m_gold, lt["color"], fg_col)


def build_village_scene(cfg, bg_col, fg_col):
    BG.build_village_bg(bg_col)

    m_earth_top = S.make_textured_toon_mat("Vil_Grass", "#6b9944", "#3d5e22", "#96c767", noise_scale=3.2)
    m_earth_side = S.make_textured_toon_mat("Vil_Dirt", "#755234", "#452d19", "#a37852", noise_scale=3.0)
    m_log = S.make_textured_toon_mat("Vil_Log", "#9c6b3b", "#593819", "#cf9961", noise_scale=3.5)
    m_stilt = S.make_textured_toon_mat("Vil_Stilt", "#694626", "#38220f", "#96693e", noise_scale=3.8)
    m_thatch = S.make_textured_toon_mat("Vil_Thatch", "#d9b657", "#947328", "#fae08c", noise_scale=4.2)
    m_moss = S.make_toon_mat("Vil_Moss", "#5e9c38", "#35611b", "#8fd15e")
    m_rock = S.make_textured_toon_mat("Vil_Rock", "#7b8a82", "#47544d", "#a8bab0", noise_scale=3.5)

    gy = cfg["groundY"]
    create_exact_slab("VilGround", 0, gy, WORLD_W, gy, 240, m_earth_top, m_earth_side, fg_col, depth_y=2.4)

    # Framing Ancient Giant Jungle Trees on Far Left & Far Right edges!
    for tx in (0.6, 47.4):
        S.create_cyl(f"EdgeTrunk_{tx}", (tx, 1.4, 14.0), 2.0, 1.3, 24.0, m_stilt, segs=12, ink=0.055, col=fg_col)
        S.create_sphere(f"EdgeCanopy_{tx}", (tx + (3.5 if tx < 10 else -3.5), 1.2, 25.5), (8.5, 1.5, 4.2), m_moss, segs=14, rings=8, ink=0.048, col=fg_col)

    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "log_bridge")
        if arch == "jungle_rock":
            # Solid grounded mossy carved jungle boulder reaching cleanly down to groundY!
            bx1, bz1 = wx(p["x1"]), wz(p["y1"])
            bx2, bz2 = wx(p["x2"]), wz(p["y2"])
            gz = wz(gy)
            r_pts = [(bx1 - 0.35, gz), (bx1, bz1), (bx2, bz2), (bx2 + 0.35, gz)]
            S.create_extruded_poly(f"VilRock_{i}", r_pts, 2.0, (0, 0.05, 0), m_rock, bevel=0.06, ink=0.048, col=fg_col)
            S.create_extruded_poly(f"VilRockMoss_{i}", [(bx1, bz1), (bx2, bz2), (bx2, bz2 - 0.16), (bx1, bz1 - 0.16)], 2.1, (0, 0.02, 0), m_moss, bevel=0.025, ink=0.036, col=fg_col)
        else:
            create_exact_slab(f"VilLog_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_log, m_stilt, fg_col)
            # Support wooden stilts running down to jungle floor!
            for sx in (p["x1"] + 90, p["x2"] - 90):
                t = (sx - p["x1"]) / max(1, p["x2"] - p["x1"])
                sy = p["y1"] + (p["y2"] - p["y1"]) * t
                sh = (gy - sy) * SCALE
                if sh > 0.6:
                    S.create_cyl(f"Stilt_{i}_{sx}", (wx(sx), 0.72, wz(sy) - sh * 0.5 - 0.3), 0.16, 0.22, sh, m_stilt, segs=8, ink=0.032, col=fg_col)
        # Signature asymmetric Thatched Huts sitting on hut_deck & watchtower!
        if arch == "hut_deck":
            cx_h = (p["x1"] + p["x2"]) * 0.5
            create_thatched_hut(f"HutA_{i}", cx_h - 150, p["y1"], 340, 290, m_stilt, m_thatch, m_moss, fg_col)
            create_thatched_hut(f"HutB_{i}", cx_h + 170, p["y1"], 310, 260, m_stilt, m_thatch, m_moss, fg_col)
        elif arch == "watchtower":
            create_railing_behind(f"WatchFence_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.85, m_log, fg_col, style="crenellation")

    # Signature Solid Vertical Hanging Wooden Pillar (Crouch-S Crawl Gap underneath Center Watchtower!)
    for i, w in enumerate(cfg.get("walls", [])):
        S.create_box(f"CrouchPillar_{i}", (wx(w["x"] + w["w"] * 0.5), 0.0, wz(w["y"] + w["h"] * 0.5)), (w["w"] * SCALE, 1.35, w["h"] * SCALE), m_stilt, bevel=0.04, ink=0.048, col=fg_col)
        # Rope lashing bands near top & bottom of pillar so crouch gap reads unmistakably!
        S.create_box(f"PillarLashTop_{i}", (wx(w["x"] + w["w"] * 0.5), -0.05, wz(w["y"] + 45)), (w["w"] * SCALE * 1.12, 1.42, 0.30), m_thatch, bevel=0.03, ink=0.032, col=fg_col)
        S.create_box(f"PillarLashBot_{i}", (wx(w["x"] + w["w"] * 0.5), -0.05, wz(w["y"] + w["h"] - 28)), (w["w"] * SCALE * 1.12, 1.42, 0.24), m_thatch, bevel=0.03, ink=0.032, col=fg_col)

    for i, l in enumerate(cfg["ladders"]):
        create_ladder_3d(f"VilLad_{i}", l, m_stilt, m_log, fg_col)
    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"VilCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.0, c["h"] * SCALE), m_log, bevel=0.035, ink=0.036, col=fg_col)


def build_mountaintop_scene(cfg, bg_col, fg_col):
    if os.path.exists(MOUNTAINTOP_BG_IMG):
        BG.build_image_plane_bg("MntPaintedBg", MOUNTAINTOP_BG_IMG, bg_col)
    else:
        BG.make_cloud_sky("MntSky", "#476078", "#8aa9bf", "#c5dce8", "#e2f1fa", bg_col)

    m_snow = S.make_textured_toon_mat("Mnt_Snow", "#e4f2fa", "#9ec1d6", "#ffffff", noise_scale=2.6)
    m_ice_stone = S.make_textured_toon_mat("Mnt_Stone", "#5b7d96", "#31495c", "#8eb4cf", noise_scale=2.8)
    m_steel = S.make_textured_toon_mat("Mnt_Steel", "#3e5c78", "#1d3145", "#6e94b5", noise_scale=3.0)
    m_icicle = S.make_toon_mat("Mnt_Icicle", "#7dd3fc", "#0284c7", "#f0f9ff", spec=True)
    m_pine = S.make_toon_mat("Mnt_Pine", "#2d524c", "#16302c", "#4b7d75")
    m_trunk = S.make_toon_mat("Mnt_Trunk", "#4a3324", "#26180f", "#73533d")
    m_gear = S.make_emissive_mat("Mnt_Gear", "#bae6fd", strength=1.8)
    m_iron = S.make_toon_mat("Mnt_Iron", "#2b3747", "#121821", "#556880", spec=True)

    # Left Snowy Ridge Pine Forest!
    for idx, (px, py, ph) in enumerate([(2.2, 2180, 4.2), (5.0, 2180, 4.8), (8.2, 2180, 3.8), (3.8, 1820, 3.5), (10.2, 1740, 3.4)]):
        create_pine_tree(f"SnowPine_{idx}", px, wz(py), ph, m_trunk, m_pine, m_snow, fg_col, y_depth=1.45)

    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "ice_bridge")
        top_m = m_snow
        side_m = m_steel if arch in ("steel_fort", "steel_top") else m_ice_stone
        create_exact_slab(f"MntPlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], top_m, side_m, fg_col)
        create_under_arch(f"MntArch_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 2.2, side_m, fg_col)
        # Hanging icicles along bottom lip!
        span_px = p["x2"] - p["x1"]
        n_ic = max(2, int(span_px / 220))
        for k in range(n_ic):
            ix = wx(p["x1"] + 90 + k * ((span_px - 180) / max(1, n_ic - 1)))
            t = (ix - wx(p["x1"])) / max(0.01, wx(p["x2"]) - wx(p["x1"]))
            iz = wz(p["y1"]) + (wz(p["y2"]) - wz(p["y1"])) * t - p["thickness"] * SCALE - 0.24
            S.create_cyl(f"Icicle_{i}_{k}", (ix, -0.35, iz), 0.11, 0.01, 0.52 + (k % 2) * 0.25, m_icicle, rot=(math.radians(180), 0, 0), segs=5, ink=0.022, col=fg_col)

        # Giant Glowing Frost-Gear Rose Window on Center Viaduct & Right Steel Fortress!
        if arch in ("gear_viaduct", "steel_fort") and i in (4, 10):
            gx = wx((p["x1"] + p["x2"]) * 0.5)
            gz = wz(p["y1"]) - 1.35
            S.create_torus(f"GearRing_{i}", (gx, 0.35, gz), 1.15, 0.14, m_steel, rot=(math.radians(90), 0, 0), maj_seg=24, min_seg=8, ink=0.036, col=fg_col)
            S.create_torus(f"GearGlow_{i}", (gx, 0.25, gz), 0.85, 0.08, m_gear, rot=(math.radians(90), 0, 0), maj_seg=20, min_seg=6, ink=0.0, col=fg_col)
            for sp in range(8):
                a = sp * (math.tau / 8)
                S.create_box(f"GearSpoke_{i}_{sp}", (gx + math.cos(a) * 0.55, 0.28, gz + math.sin(a) * 0.55), (0.95, 0.12, 0.12), m_gear, rot=(0, a, 0), bevel=0.01, ink=0.0, col=fg_col)

    # Suspended Iron Chain Bridges connecting right steel fortress & summit!
    create_chain_catenary("MntChain1", (3020, 1180), (3640, 980), 0.8, m_iron, fg_col)
    create_chain_catenary("MntChain2", (1220, 1440), (1960, 1200), 1.0, m_iron, fg_col)

    for i, l in enumerate(cfg["ladders"]):
        create_ladder_3d(f"MntLad_{i}", l, m_iron, m_snow, fg_col)
    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"MntCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.0, c["h"] * SCALE), m_snow, bevel=0.04, ink=0.036, col=fg_col)
    for i, lt in enumerate(cfg["lights"]):
        if lt["kind"] == "brazier":
            create_brazier_prop(f"MntBraz_{i}", lt["x"], lt["y"], m_steel, lt["color"], fg_col)


def build_farum_scene(cfg, bg_col, fg_col):
    BG.build_farum_bg(bg_col)

    m_sand_top = S.make_textured_toon_mat("Far_Top", "#e3cfa3", "#a68e60", "#fff3d6", noise_scale=2.5)
    m_sand_side = S.make_textured_toon_mat("Far_Side", "#b09970", "#6e5c3e", "#d9c298", noise_scale=2.8)
    m_rock = S.make_textured_toon_mat("Far_Rock", "#736859", "#3d362d", "#9e907e", noise_scale=3.2)
    m_gold = S.make_toon_mat("Far_Gold", "#d99e32", "#875a12", "#fce08b", spec=True)

    rng = random.Random(42)
    for i, p in enumerate(cfg["platforms"]):
        arch = p.get("arch", "sky_island")
        create_exact_slab(f"FarPlat_{i}", p["x1"], p["y1"], p["x2"], p["y2"], p["thickness"], m_sand_top, m_sand_side, fg_col, depth_y=2.2)
        # Jagged multi-crag floating stone island roots beneath every platform!
        bx1, bx2, bz = wx(p["x1"]), wx(p["x2"]), wz(p["y1"]) - p["thickness"] * SCALE
        w_m = bx2 - bx1
        depth_d = min(3.4, w_m * 0.36)
        pts = [
            (bx1 + 0.08, bz), (bx2 - 0.08, bz),
            (bx2 - w_m * 0.10, bz - depth_d * 0.42),
            (bx2 - w_m * 0.22, bz - depth_d * 0.36),
            (bx2 - w_m * 0.30, bz - depth_d * 0.88),
            (bx1 + w_m * 0.56, bz - depth_d * 0.72),
            (bx1 + w_m * 0.44, bz - depth_d * 1.05),
            (bx1 + w_m * 0.28, bz - depth_d * 0.62),
            (bx1 + w_m * 0.16, bz - depth_d * 0.76),
            (bx1 + w_m * 0.08, bz - depth_d * 0.38),
        ]
        S.create_extruded_poly(f"FarUnder_{i}", pts, 1.9, (0, 0.12, 0), m_rock, bevel=0.05, ink=0.048, col=fg_col)

        # Orbiting tiny floating rock debris shards near island undersides!
        for sh in range(2):
            sx = bx1 + (bx2 - bx1) * (0.2 + sh * 0.6)
            sz = bz - depth_d * 0.85 - rng.uniform(0.3, 0.9)
            S.create_box(f"Debris_{i}_{sh}", (sx, 0.4, sz), (0.36, 0.36, 0.28), m_rock, rot=(0.4, rng.uniform(0, 3), 0.3), bevel=0.05, ink=0.032, col=fg_col)

        # Shattered temple columns on Left Temple Island & Ornate Dragon Shrine Arch!
        if arch == "sky_temple":
            for cx_c, ch in [(wx(p["x1"]) + 1.4, 3.0), (wx(p["x1"]) + 3.4, 2.2), (wx(p["x2"]) - 1.5, 2.6)]:
                S.create_cyl(f"FarCol_{i}_{cx_c:.1f}", (cx_c, 0.95, wz(p["y1"]) + ch * 0.5), 0.28, 0.24, ch, m_sand_side, segs=10, ink=0.038, col=fg_col)
        elif arch == "dragon_shrine":
            create_under_arch(f"DragonArch_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 2.3, m_sand_side, fg_col)
            create_railing_behind(f"DragonRail_{i}", p["x1"], p["y1"], p["x2"], p["y2"], 0.65, m_sand_top, fg_col, style="balustrade")

    for i, c in enumerate(cfg["covers"]):
        S.create_box(f"FarCov_{i}", (wx(c["x"] + c["w"] * 0.5), 0.0, wz(c["y"] + c["h"] * 0.5)), (c["w"] * SCALE, 1.0, c["h"] * SCALE), m_sand_top, bevel=0.04, ink=0.036, col=fg_col)
    for i, lt in enumerate(cfg["lights"]):
        if lt["kind"] == "brazier":
            create_brazier_prop(f"FarBraz_{i}", lt["x"], lt["y"], m_gold, lt["color"], fg_col)


BIOME_BUILDERS = {
    "altus": build_altus_scene,
    "liurnia": build_liurnia_scene,
    "erdtree": build_erdtree_scene,
    "village": build_village_scene,
    "mountaintop": build_mountaintop_scene,
    "farum": build_farum_scene,
}


def build_and_render_map(map_id):
    S.ensure_dirs()
    S.reset_scene_keep_addons()
    cfg = MAPS_4800[map_id]
    out_dir = os.path.join(S.MAPS_OUT, map_id)
    os.makedirs(out_dir, exist_ok=True)

    bg_col = S.make_col(f"{map_id}_BG")
    fg_col = S.make_col(f"{map_id}_FG")

    S.setup_sfh_lighting(key_rot=(math.radians(46), math.radians(-16), math.radians(-26)), key_energy=3.1, world_strength=0.6)
    BIOME_BUILDERS[map_id](cfg, bg_col, fg_col)

    # Save complete .blend source before rendering!
    blend_p = os.path.join(S.BLENDER_SRC, "maps", f"{map_id}_4800.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)

    cam = S.create_ortho_cam("MapCam", 24.0, 13.5, 48.0, cy=-24.0)
    scene = bpy.context.scene

    # 1. Combined Full-Map Preview (960x540 JPEG -> lobby card & visual inspection!)
    bg_col.hide_render = False
    fg_col.hide_render = False
    S.configure_sfh_render(960, 540, transparent=False, samples=10, bloom=False)
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 88
    cam.location = Vector((24.0, -24.0, 13.5))
    cam.data.ortho_scale = 48.0
    prev_p = os.path.join(out_dir, "preview.jpg")
    S.render_to_file(prev_p)

    # 2. Parallax Background Layer ONLY (1920x1080 JPEG -> scrolls at 0.35x!)
    bg_col.hide_render = False
    fg_col.hide_render = True
    S.configure_sfh_render(1920, 1080, transparent=False, samples=8, bloom=False)
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 85
    cam.location = Vector((24.0, -24.0, 13.5))
    cam.data.ortho_scale = 48.0
    bg_p = os.path.join(out_dir, "bg.jpg")
    S.render_to_file(bg_p)

    # 3. Foreground/Terrain 2x2 Transparent RGBA Tiles (4 x 1600x900 = 3200x1800 crisp tiles, <2048px GPU safe!)
    bg_col.hide_render = True
    fg_col.hide_render = False
    S.configure_sfh_render(1600, 900, transparent=True, samples=12, bloom=False)
    cam.data.ortho_scale = 24.0  # Exactly half of 48.0m width -> 24.0m x 13.5m per quadrant!
    tiles = []
    # (tx, ty) where tx=0 left (cx=12), tx=1 right (cx=36); ty=0 top (cz=20.25), ty=1 bottom (cz=6.75)
    for ty, cz in ((0, 20.25), (1, 6.75)):
        for tx, cx in ((0, 12.0), (1, 36.0)):
            cam.location = Vector((cx, -24.0, cz))
            tp = os.path.join(out_dir, f"tile_{tx}_{ty}.png")
            S.render_to_file(tp)
            tiles.append(tp)

    # Restore full visibility & camera in .blend
    bg_col.hide_render = False
    fg_col.hide_render = False
    cam.location = Vector((24.0, -24.0, 13.5))
    cam.data.ortho_scale = 48.0
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)
    return {"id": map_id, "blend": blend_p, "preview": prev_p, "bg": bg_p, "tiles": len(tiles)}


def run_maps(ids=None):
    target_ids = ids or ["altus", "liurnia", "erdtree", "village", "mountaintop", "farum"]
    out = []
    for mid in target_ids:
        out.append(build_and_render_map(mid))
    return {"maps": out}
