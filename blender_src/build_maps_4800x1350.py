# Blender 5.3 Builder v2: AAA Hand-Inked Cel-Shaded Architecture for ALL 6 Double-Length (4800 x 1350) Asymmetric SFH Maps!
# - Sculpted organic floating cliff masses & floating debris pebbles (Farum Azula & Altus basalt islands — zero 'VVV' spikes!)
# - Curved stone archways, masonry brick relief, wooden plank logs, mossy roots & crenelated castle battlements matching E:\Games\Game Vibe Code\ảnh map\!
# - Rich molten orange-crimson volcanic lava with magma veins (Altus)
# - 100.000% 1:1 pixel parity between Blender 3-strip RGBA renders (tile_0..2.png) & auto-exported public/js/maps.js!

import os
import sys
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler

SCRIPT_DIR = r"c:\Users\ACER-FPT\.gemini\antigravity\scratch\strike-force-fantasy\blender_src"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from sfh_common import (
    PROJECT_ROOT, BLENDER_SRC, MAPS_OUT_DIR, ensure_dir, mcp_safe_reset,
    make_toon_mat, make_emissive_mat, add_ink_outline, add_bevel,
    add_box, add_cylinder, add_cone, add_sphere,
    setup_2d_lighting, setup_ortho_camera, render_to_file,
)
from map_layouts_4800x1350 import WORLD_W, WORLD_H, MAPS_DATA, export_maps_js

SCALE = 100.0  # 100px = 1.0m -> 4800x1350 px = 48.0m x 13.5m


def px_to_bx(px):
    return px / SCALE


def py_to_bz(py):
    return (WORLD_H - py) / SCALE


def make_biome_materials(biome):
    """Rich hand-inked cel-shaded palettes matching E:\\Games\\Game Vibe Code\\ảnh map\\."""
    if biome == "village":
        return {
            "main":   make_toon_mat("Vil_Timber",  "#9c6638", "#573218", "#c99259", noise_scale=8.0, noise_amt=0.14),
            "top":    make_toon_mat("Vil_PlankHi", "#c78e52", "#7a4a23", "#ebd09e", noise_scale=10.0, noise_amt=0.10),
            "dark":   make_toon_mat("Vil_Post",    "#5e371c", "#331b0b", "#8a562f", noise_scale=7.0, noise_amt=0.14),
            "stone":  make_toon_mat("Vil_Stone",   "#8b959e", "#4d565e", "#c2ccd4", noise_scale=9.0, noise_amt=0.16),
            "accent": make_toon_mat("Vil_Thatch",  "#d4b353", "#8a6d24", "#f2dc8c", noise_scale=14.0, noise_amt=0.15),
            "moss":   make_toon_mat("Vil_Moss",    "#5f9e38", "#2f5e19", "#98d45f", noise_scale=12.0, noise_amt=0.12),
            "ground": make_toon_mat("Vil_Earth",   "#7a5533", "#472e18", "#a87e52", noise_scale=9.0, noise_amt=0.15),
            "metal":  make_toon_mat("Vil_Rope",    "#d6b26c", "#8f6f36", "#f5dfa8"),
            "glow":   make_emissive_mat("Vil_Glow", "#7dd3fc", strength=2.2),
        }
    elif biome == "liurnia":
        return {
            "main":   make_toon_mat("Liu_Stone",   "#74839c", "#394459", "#aebdd4", noise_scale=7.5, noise_amt=0.14),
            "top":    make_toon_mat("Liu_Slab",    "#94a4bd", "#505f78", "#d2ddeb", noise_scale=8.5, noise_amt=0.10),
            "dark":   make_toon_mat("Liu_Arch",    "#465269", "#222b3d", "#6d7d99", noise_scale=6.5, noise_amt=0.14),
            "stone":  make_toon_mat("Liu_Trim",    "#5c6a82", "#2d374a", "#92a2ba"),
            "accent": make_toon_mat("Liu_Gold",    "#94a3b8", "#475569", "#e2e8f0"),
            "moss":   make_toon_mat("Liu_Mist",    "#5eead4", "#0f766e", "#ccfbf1"),
            "ground": make_toon_mat("Liu_Floor",   "#465269", "#222b3d", "#6d7d99"),
            "metal":  make_toon_mat("Liu_Iron",    "#334155", "#172030", "#64748b"),
            "glow":   make_emissive_mat("Liu_Flame", "#38bdf8", strength=2.5),
        }
    elif biome == "erdtree":
        return {
            "main":   make_toon_mat("Erd_Marble",  "#e3d8be", "#9e8f70", "#fff9eb", noise_scale=7.0, noise_amt=0.10),
            "top":    make_toon_mat("Erd_GoldTop", "#f0d486", "#a88734", "#fff4c2", noise_scale=8.0, noise_amt=0.08),
            "dark":   make_toon_mat("Erd_Column",  "#c4b491", "#78694c", "#ebe0c3", noise_scale=6.0, noise_amt=0.12),
            "stone":  make_toon_mat("Erd_Root",    "#8c6239", "#4f3318", "#bd8f5e", noise_scale=9.0, noise_amt=0.16),
            "accent": make_toon_mat("Erd_Gold",    "#e6b437", "#996f14", "#fef08a"),
            "moss":   make_toon_mat("Erd_Vine",    "#5e943a", "#2e5418", "#94c965", noise_scale=11.0, noise_amt=0.12),
            "ground": make_toon_mat("Erd_Road",    "#d9c593", "#8c7747", "#f7e8bc", noise_scale=10.0, noise_amt=0.12),
            "metal":  make_toon_mat("Erd_Wood",    "#875930", "#4d2f15", "#b8824d"),
            "glow":   make_emissive_mat("Erd_Fire", "#fbbf24", strength=2.4),
        }
    elif biome == "altus":
        return {
            "main":   make_toon_mat("Alt_Stone",   "#b89968", "#6e5531", "#e6ca95", noise_scale=7.5, noise_amt=0.14),
            "top":    make_toon_mat("Alt_Wood",    "#8a5a32", "#4d2e15", "#bd8653", noise_scale=9.0, noise_amt=0.14),
            "dark":   make_toon_mat("Alt_Basalt",  "#4a403d", "#241d1b", "#756862", noise_scale=8.5, noise_amt=0.16),
            "stone":  make_toon_mat("Alt_Wall",    "#756e68", "#3d3834", "#a89f96", noise_scale=8.0, noise_amt=0.15),
            "accent": make_toon_mat("Alt_Gold",    "#d99b32", "#875914", "#fcd36a"),
            "moss":   make_toon_mat("Alt_Crust",   "#7c2d12", "#431407", "#c2410c"),
            "ground": make_toon_mat("Alt_Shore",   "#6b635e", "#383330", "#998f88", noise_scale=8.0, noise_amt=0.14),
            "metal":  make_toon_mat("Alt_Chain",   "#475569", "#1e293b", "#94a3b8"),
            "glow":   make_emissive_mat("Alt_Lava",  "#ea580c", strength=1.5),
            "glowHi": make_emissive_mat("Alt_Magma", "#fbbf24", strength=2.0),
        }
    elif biome == "mountaintop":
        return {
            "main":   make_toon_mat("Mnt_Steel",   "#5a7894", "#2a3f54", "#8db1cf", noise_scale=7.5, noise_amt=0.12),
            "top":    make_toon_mat("Mnt_Snow",    "#e6f2fa", "#9cb9cf", "#ffffff", noise_scale=10.0, noise_amt=0.06),
            "dark":   make_toon_mat("Mnt_Arch",    "#385069", "#1a2938", "#5f7f9e", noise_scale=7.0, noise_amt=0.12),
            "stone":  make_toon_mat("Mnt_Ice",     "#7dd3fc", "#0284c7", "#e0f2fe"),
            "accent": make_toon_mat("Mnt_Pine",    "#3d6b59", "#1d3b30", "#6da38c"),
            "moss":   make_toon_mat("Mnt_SnowHi",  "#f0f9ff", "#bae6fd", "#ffffff"),
            "ground": make_toon_mat("Mnt_Rock",    "#475c70", "#22303d", "#738da6"),
            "metal":  make_toon_mat("Mnt_Iron",    "#334155", "#141d29", "#64748b"),
            "glow":   make_emissive_mat("Mnt_Gold", "#fbbf24", strength=2.4),
            "glowBl": make_emissive_mat("Mnt_Frost","#38bdf8", strength=2.6),
        }
    else:  # farum
        return {
            "main":   make_toon_mat("Far_Marble",  "#bfa884", "#6e5c40", "#ebd7b2", noise_scale=8.0, noise_amt=0.15),
            "top":    make_toon_mat("Far_Tile",    "#d9c39a", "#8a7550", "#faeccd", noise_scale=9.0, noise_amt=0.12),
            "dark":   make_toon_mat("Far_Crag",    "#6e6150", "#383026", "#9c8d77", noise_scale=8.5, noise_amt=0.18),
            "stone":  make_toon_mat("Far_Trim",    "#9e8969", "#574832", "#cfba97"),
            "accent": make_toon_mat("Far_Gold",    "#d49c3b", "#7d5515", "#f7ce74"),
            "moss":   make_toon_mat("Far_Rock2",   "#87765e", "#4a3e2e", "#b8a58a"),
            "ground": make_toon_mat("Far_Rock",    "#6e6150", "#383026", "#9c8d77"),
            "metal":  make_toon_mat("Far_Bronze",  "#926230", "#4d2f14", "#c79052"),
            "glow":   make_emissive_mat("Far_Flame", "#f97316", strength=2.4),
        }


def make_extruded_poly(name, pts_xz, y_center, y_depth, mat, ink=0.032):
    """Create a crisp beveled hand-inked 2.5D polygon extrusion in XZ (ideal for stone arches & organic rocky islands!)."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    f_verts = [bm.verts.new((x, y_center - y_depth * 0.5, z)) for (x, z) in pts_xz]
    b_verts = [bm.verts.new((x, y_center + y_depth * 0.5, z)) for (x, z) in pts_xz]
    try:
        bm.faces.new(f_verts)
        bm.faces.new(list(reversed(b_verts)))
    except Exception:
        pass
    n = len(pts_xz)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([f_verts[i], f_verts[j], b_verts[j], b_verts[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if ink > 0:
        add_ink_outline(obj, thickness=ink)
    return obj


def add_curved_arch_spandrel(name, x1, x2, z_top, arch_drop, y_pos, mat, pointed=False, ink=0.028):
    """Build a classic arched masonry bridge underside (pointed Gothic for Liurnia, round Romanesque for Altus/Erdtree/Mountaintop!)."""
    span = x2 - x1
    if span < 0.8:
        return
    segs = 10
    pts = [(x1, z_top), (x2, z_top), (x2, z_top - arch_drop)]
    for i in range(segs + 1):
        t = 1.0 - (i / float(segs))  # right -> left
        ax = x1 + span * t
        if pointed:
            # Pointed Gothic lancet arch rising crisply to apex!
            u = 1.0 - abs(t * 2.0 - 1.0)
            curve = (u ** 0.72) * (arch_drop * 0.82)
        else:
            curve = math.sin(t * math.pi) * (arch_drop * 0.78)
        az = (z_top - arch_drop) + curve
        pts.append((ax, az))
    pts.append((x1, z_top - arch_drop))
    make_extruded_poly(name, pts, y_pos, 0.42, mat, ink=ink)


def add_organic_rock_island(name, bx1, bx2, bz_bot, depth, mat_main, mat_dark, mat_accent, seed=1):
    """Sculpt a unified jagged rocky floating cliff underside (like farum.jpg & cao nguyên.jpg — zero 'VVV' spike look!)."""
    w = bx2 - bx1
    mid = (bx1 + bx2) * 0.5
    # Sculpted irregular tapering cliff profile polygon (flat top at bz_bot, organic stepped rock crags tapering to deep point!)
    pts = [
        (bx1 + 0.08, bz_bot),
        (bx2 - 0.08, bz_bot),
        (bx2 - w * 0.08, bz_bot - depth * 0.28),
        (bx2 - w * 0.20, bz_bot - depth * 0.48),
        (bx2 - w * 0.26, bz_bot - depth * 0.72),
        (mid + w * 0.08, bz_bot - depth * 0.84),
        (mid - w * 0.04, bz_bot - depth * 1.02),
        (mid - w * 0.16, bz_bot - depth * 0.78),
        (bx1 + w * 0.22, bz_bot - depth * 0.64),
        (bx1 + w * 0.14, bz_bot - depth * 0.36),
    ]
    make_extruded_poly(name + "_Cliff", pts, 0.14, 0.68, mat_dark, ink=0.036)

    # Secondary foreground rocky facet chunks for rich 3D layered depth!
    pts2 = [
        (bx1 + w * 0.16, bz_bot - 0.02),
        (bx2 - w * 0.18, bz_bot - 0.02),
        (bx2 - w * 0.28, bz_bot - depth * 0.52),
        (mid + w * 0.02, bz_bot - depth * 0.74),
        (bx1 + w * 0.30, bz_bot - depth * 0.46),
    ]
    make_extruded_poly(name + "_Facet", pts2, -0.02, 0.56, mat_main, ink=0.028)

    # Carved ancient temple stone brickwork masonry directly under the lip!
    n_bricks = max(3, int(w / 0.88))
    bw = (w - 0.32) / n_bricks
    for b in range(n_bricks):
        fx = bx1 + 0.16 + (b + 0.5) * bw
        bh = 0.28 + ((b + seed) % 2) * 0.10
        add_box(f"{name}_Brick_{b}", (fx, -0.04, bz_bot - bh * 0.5), (bw * 0.90, 0.74, bh), mat_accent if b % 3 == 1 else mat_main, bevel=0.02, ink=0.022)

    # 3 Tiny Detached Floating Debris Rocks hovering gracefully beneath the island!
    for di, (fx_off, fz_off, rad) in enumerate([(-0.34, 0.68, 0.14), (0.36, 0.60, 0.12), (0.06, 1.12, 0.11)]):
        px = mid + w * fx_off
        pz = bz_bot - depth * fz_off
        add_box(f"{name}_Debris_{di}", (px, 0.10, pz), (rad * 2.1, rad * 1.4, rad * 1.6), mat_dark, rot=(0.3, 0.4 + di, 0.2), bevel=0.025, ink=0.022)


def build_platform_exact(idx, p, mats, biome):
    """Build 100.000% 1:1 pixel-aligned 3D cel-shaded platform / ramp / roof / curved viaduct / floating island!"""
    x1, y1, x2, y2 = p["x1"], p["y1"], p["x2"], p["y2"]
    th = p.get("thickness", 28)
    style = p.get("style", "")
    is_roof = bool(p.get("roof", False))
    is_oneway = bool(p.get("oneWay", False))

    bx1, bz1 = px_to_bx(x1), py_to_bz(y1)
    bx2, bz2 = px_to_bx(x2), py_to_bz(y2)
    bth = th / SCALE

    dx = bx2 - bx1
    dz = bz2 - bz1
    length = math.hypot(dx, dz)
    if length < 0.05:
        return
    ang = math.atan2(dz, dx)
    mid_x = (bx1 + bx2) * 0.5
    mid_z = (bz1 + bz2) * 0.5

    cx = mid_x + math.sin(ang) * (bth * 0.5)
    cz = mid_z - math.cos(ang) * (bth * 0.5)
    rot_y = -ang

    body_mat = mats["main"]
    cap_mat  = mats["top"]
    if style == "thatch" or is_roof:
        body_mat = mats["accent"]
        cap_mat  = mats["moss"]
    elif style == "basalt":
        body_mat = mats["dark"]
        cap_mat  = mats["stone"]
    elif style in ("root", "timber_pillar"):
        body_mat = mats["dark"]
        cap_mat  = mats["main"]
    elif style == "fortress_wood":
        body_mat = mats["top"]
        cap_mat  = mats["accent"]
    elif style in ("sky_island", "sky_slab"):
        body_mat = mats["main"]
        cap_mat  = mats["top"]

    # Main Walkable Structural Deck Slab (Exact 1:1 hitbox!)
    add_box(f"Plat_{idx}", (cx, 0.0, cz), (length, 0.85, bth), body_mat, rot=(0, rot_y, 0), bevel=0.028, ink=0.032)

    # Flush Top Trim Cap (100% flush with walkable surface — zero protrusion above hitbox!)
    cap_h = min(0.085, bth * 0.34)
    cap_cx = mid_x + math.sin(ang) * (cap_h * 0.5)
    cap_cz = mid_z - math.cos(ang) * (cap_h * 0.5)
    add_box(f"PlatCap_{idx}", (cap_cx, -0.04, cap_cz), (length + 0.04, 0.90, cap_h), cap_mat, rot=(0, rot_y, 0), bevel=0.016, ink=0.022)

    # Subtle Masonry Brick Seams / Wooden Log Rounds along foreground deck edge!
    if not is_roof and length >= 1.8:
        step = 0.72 if biome == "village" else 1.05
        n_dec = max(2, int(length / step))
        for k in range(n_dec):
            frac = (k + 0.5) / n_dec
            lx = bx1 + dx * frac + math.sin(ang) * (bth * 0.55)
            lz = bz1 + dz * frac - math.cos(ang) * (bth * 0.55)
            if biome == "village":
                # Hand-inked round timber log end-caps along Village bridges (Matches village.jpg!)
                add_cylinder(f"Log_{idx}_{k}", (lx, -0.42, lz), bth * 0.44, 0.14, mats["top"] if k % 2 else mats["main"], rot=(math.pi * 0.5, 0, 0), verts=8, bevel=0.01, ink=0.016)
            else:
                add_box(f"Seam_{idx}_{k}", (lx, -0.44, lz), (0.04, 0.04, bth * 0.65), mats["dark"], rot=(0, rot_y, 0), bevel=0.0, ink=0.0)

    if is_roof:
        if biome == "village":
            add_box(f"MossRoof_{idx}", (mid_x, -0.10, mid_z - 0.14), (length * 0.55, 0.74, 0.14), mats["moss"], rot=(0, rot_y, 0), bevel=0.04, ink=0.022)
        return

    # 1. ORGANIC SCULPTED FLOATING ISLANDS (Farum Azula & Altus Basalt Islands!)
    if style in ("sky_island", "sky_slab", "basalt"):
        depth = 1.85 if style == "sky_island" else (0.95 if style == "sky_slab" else 1.25)
        add_organic_rock_island(f"Isl_{idx}", bx1, bx2, bz1 - bth, depth, mats["stone"], mats["dark"], mats["accent"], seed=idx)
        return

    # 2. Decorative Background Balustrade Railings / Castle Battlements (Recessed at y = +0.58 behind hero lane!)
    if abs(dz) < 0.05 and length >= 3.2 and biome in ("liurnia", "erdtree", "altus", "mountaintop"):
        if biome == "altus":
            # Castle Crenelated Stone Battlements (Matches cao nguyên.jpg!)
            n_merl = max(3, int(length / 0.82))
            for k in range(n_merl):
                mx = bx1 + 0.35 + (k / max(1, n_merl - 1)) * (length - 0.7)
                add_box(f"Merl_{idx}_{k}", (mx, 0.58, bz1 + 0.22), (0.44, 0.18, 0.42), mats["main"], bevel=0.02, ink=0.022)
        else:
            rail_h = 0.46
            add_box(f"RailTop_{idx}", (mid_x, 0.58, bz1 + rail_h), (length - 0.24, 0.14, 0.09), mats["top"], bevel=0.015, ink=0.022)
            n_posts = max(3, int(length / 0.88))
            for k in range(n_posts + 1):
                px_p = bx1 + 0.18 + (k / n_posts) * (length - 0.36)
                add_box(f"RailP_{idx}_{k}", (px_p, 0.58, bz1 + rail_h * 0.5), (0.11, 0.12, rail_h), mats["dark"], bevel=0.01, ink=0.018)

    # 3. CURVED STONE ARCHWAYS, COLUMNS & STILTS UNDER BRIDGES (Recessed at y = +0.44..+0.55!)
    if abs(dz) < 0.05 and length >= 2.8:
        if biome == "village" and not is_oneway:
            n_st = max(2, int(length / 2.2))
            for k in range(n_st):
                sx = bx1 + 0.45 + (k / max(1, n_st - 1)) * (length - 0.9)
                sh = min(4.2, bz1 - bth - 0.72)
                if sh > 0.6:
                    add_cylinder(f"Stilt_{idx}_{k}", (sx, 0.46, bz1 - bth - sh * 0.5), 0.13, sh, mats["dark"], verts=8, bevel=0.01, ink=0.024)
                    # Diagonal timber cross-brace!
                    if k < n_st - 1:
                        sx_n = bx1 + 0.45 + ((k + 1) / max(1, n_st - 1)) * (length - 0.9)
                        add_box(f"Brace_{idx}_{k}", ((sx + sx_n) * 0.5, 0.52, bz1 - bth - 0.72), (min(2.2, sx_n - sx), 0.10, 0.11), mats["dark"], rot=(0, 0.38 if k % 2 else -0.38, 0), bevel=0.01, ink=0.018)
        elif biome == "liurnia":
            # Classic Pointed Gothic Arches & Corbel Pendants (Matches học viện.jpg!)
            n_bay = max(2, int(length / 2.8))
            bay_w = (length - 0.8) / n_bay
            for k in range(n_bay + 1):
                sx = bx1 + 0.40 + k * bay_w
                add_cone(f"Corbel_{idx}_{k}", (sx, 0.30, bz1 - bth - 0.76), 0.06, 0.42, 1.52, mats["dark"], verts=6, ink=0.028)
            for k in range(n_bay):
                ax1 = bx1 + 0.40 + k * bay_w
                ax2 = ax1 + bay_w
                add_curved_arch_spandrel(f"GArch_{idx}_{k}", ax1, ax2, bz1 - bth, 0.92, 0.40, mats["stone"], pointed=True, ink=0.024)
        elif biome == "erdtree":
            # Grand Fluted Greek Marble Arches & Columns (Matches Thủ đô.jpg!)
            n_bay = max(2, int(length / 3.0))
            bay_w = (length - 0.8) / n_bay
            col_drop = min(3.8, bz1 - bth - 0.95)
            for k in range(n_bay + 1):
                sx = bx1 + 0.40 + k * bay_w
                if col_drop > 0.7:
                    add_cylinder(f"Col_{idx}_{k}", (sx, 0.50, bz1 - bth - col_drop * 0.5), 0.22, col_drop, mats["dark"], verts=12, bevel=0.02, ink=0.026)
                    add_box(f"Cap_{idx}_{k}", (sx, 0.46, bz1 - bth - 0.14), (0.62, 0.56, 0.24), mats["accent"], bevel=0.02, ink=0.022)
                    add_box(f"Vine_{idx}_{k}", (sx, 0.30, bz1 - bth - 0.58), (0.34, 0.14, 0.75), mats["moss"], rot=(0, 0.22, 0), bevel=0.03, ink=0.018)
            for k in range(n_bay):
                ax1 = bx1 + 0.40 + k * bay_w
                ax2 = ax1 + bay_w
                add_curved_arch_spandrel(f"EArch_{idx}_{k}", ax1, ax2, bz1 - bth, 0.78, 0.52, mats["main"], pointed=False, ink=0.024)
        elif biome == "altus":
            # Heavy Medieval Sandstone Fortress Arches & Stone Buttresses (Matches cao nguyên.jpg!)
            n_bay = max(2, int(length / 3.0))
            bay_w = (length - 0.8) / n_bay
            but_drop = min(3.1, bz1 - bth - 1.35)
            for k in range(n_bay + 1):
                sx = bx1 + 0.40 + k * bay_w
                if not is_oneway and but_drop > 0.7:
                    add_box(f"But_{idx}_{k}", (sx, 0.50, bz1 - bth - but_drop * 0.5), (0.56, 0.52, but_drop), mats["stone"], bevel=0.03, ink=0.026)
                elif is_oneway:
                    add_cone(f"ACorb_{idx}_{k}", (sx, 0.42, bz1 - bth - 0.58), 0.12, 0.38, 1.16, mats["stone"], verts=6, ink=0.024)
            for k in range(n_bay):
                ax1 = bx1 + 0.40 + k * bay_w
                ax2 = ax1 + bay_w
                add_curved_arch_spandrel(f"AArch_{idx}_{k}", ax1, ax2, bz1 - bth, 0.86, 0.48, mats["main"], pointed=False, ink=0.026)
        elif biome == "mountaintop":
            # Blue-Steel Ice Viaduct Arches + Icicles!
            n_bay = max(2, int(length / 2.8))
            bay_w = (length - 0.8) / n_bay
            for k in range(n_bay + 1):
                sx = bx1 + 0.40 + k * bay_w
                if not is_oneway:
                    add_box(f"IcePier_{idx}_{k}", (sx, 0.50, bz1 - bth - 1.3), (0.48, 0.48, 2.6), mats["dark"], bevel=0.03, ink=0.026)
                else:
                    add_cone(f"ICorb_{idx}_{k}", (sx, 0.42, bz1 - bth - 0.52), 0.10, 0.34, 1.04, mats["dark"], verts=6, ink=0.024)
            for k in range(n_bay):
                ax1 = bx1 + 0.40 + k * bay_w
                ax2 = ax1 + bay_w
                add_curved_arch_spandrel(f"MArch_{idx}_{k}", ax1, ax2, bz1 - bth, 0.82, 0.48, mats["dark"], pointed=False, ink=0.024)
            n_ic = max(3, int(length / 0.78))
            for k in range(n_ic):
                ix = bx1 + 0.25 + (k + 0.5) * ((length - 0.5) / n_ic)
                ih = 0.28 + (k % 3) * 0.14
                add_cone(f"Icicle_{idx}_{k}", (ix, -0.14, bz1 - bth - ih * 0.5), 0.015, 0.08, ih, mats["stone"], verts=5, ink=0.015)


def build_map_scene(map_id):
    """Build complete 4800 x 1350 Blender 3D-to-2D foreground scene for map_id and render 3 GPU-safe strips!"""
    m = MAPS_DATA[map_id]
    biome = m["biome"]
    mcp_safe_reset()
    setup_2d_lighting()
    mats = make_biome_materials(biome)

    # 1. SOLID GROUND FLOOR (Non-Void Maps: Village, Erdtree, Altus with Molten Lava Calderas!)
    if not m.get("hasBottomVoid", False):
        gy = m["groundY"]
        gz_top = py_to_bz(gy)
        gh = gz_top + 0.15
        lava_pits = m.get("lavaPits", [])
        cuts = sorted([(lp["x1"], lp["x2"]) for lp in lava_pits])
        segs = []
        cur_x = 0.0
        for (lx1, lx2) in cuts:
            if lx1 > cur_x:
                segs.append((cur_x, lx1))
            cur_x = max(cur_x, lx2)
        if cur_x < WORLD_W:
            segs.append((cur_x, WORLD_W))

        for si, (sx1, sx2) in enumerate(segs):
            w_m = px_to_bx(sx2 - sx1)
            cx_m = px_to_bx((sx1 + sx2) * 0.5)
            add_box(f"Ground_{si}", (cx_m, 0.0, gz_top - gh * 0.5), (w_m, 1.2, gh), mats["ground"], bevel=0.03, ink=0.035)
            add_box(f"GroundCap_{si}", (cx_m, -0.06, gz_top - 0.05), (w_m + 0.04, 1.24, 0.10), mats["top"], bevel=0.015, ink=0.022)
            # Ground brick/stone block texture relief
            n_g = max(3, int(w_m / 1.15))
            for gk in range(n_g):
                gx = px_to_bx(sx1) + (gk + 0.5) * (w_m / n_g)
                add_box(f"GBlock_{si}_{gk}", (gx, -0.60, gz_top - 0.42 - (gk % 2) * 0.25), (0.85, 0.08, 0.26), mats["dark"], bevel=0.015, ink=0.016)
            if biome == "village":
                for gx in range(int(sx1) + 120, int(sx2) - 100, 310):
                    add_sphere(f"Grass_{gx}", (px_to_bx(gx), 0.52, gz_top + 0.08), 0.24, mats["moss"], scale=(1.5, 0.6, 0.7), segs=10, rings=6, ink=0.02)

        # Rich Molten Volcanic Orange-Red Lava Pools w/ Cooled Crust & Golden Magma Veins!
        for li, lp in enumerate(lava_pits):
            lw = px_to_bx(lp["x2"] - lp["x1"]) + 0.4
            lcx = px_to_bx((lp["x1"] + lp["x2"]) * 0.5)
            lz = py_to_bz(lp["deathY"])
            add_box(f"LavaBase_{li}", (lcx, 0.25, lz - 0.42), (lw, 1.1, 0.84), mats["glow"], bevel=0.02, ink=0.0)
            # Swirling glowing golden magma ribbons + dark cooled lava rock veins!
            n_vein = max(4, int(lw / 1.4))
            for vk in range(n_vein):
                vx = px_to_bx(lp["x1"]) + (vk + 0.5) * (lw / n_vein)
                add_box(f"LavaVein_{li}_{vk}", (vx, 0.14, lz - 0.06 - (vk % 2) * 0.16), (0.82, 0.25, 0.08), mats.get("glowHi", mats["accent"]), bevel=0.015, ink=0.0)
                add_box(f"LavaCrust_{li}_{vk}", (vx + 0.25, 0.10, lz - 0.24), (0.56, 0.22, 0.12), mats["moss"], bevel=0.02, ink=0.014)

    # 2. ALL WALKABLE PLATFORMS, RAMPS, ROOFS & FLOATING ISLANDS (100% 1:1!)
    for idx, p in enumerate(m["platforms"]):
        build_platform_exact(idx, p, mats, biome)

    # 3. SOLID WALLS / HANGING PILLARS (Village Crouch-S Pillar!)
    for wi, w in enumerate(m.get("walls", [])):
        cx = px_to_bx(w["x"] + w["w"] * 0.5)
        cz = py_to_bz(w["y"] + w["h"] * 0.5)
        bw, bh = w["w"] / SCALE, w["h"] / SCALE
        add_box(f"Wall_{wi}", (cx, -0.02, cz), (bw, 0.88, bh), mats["dark"], bevel=0.035, ink=0.035)
        add_box(f"WallRopeTop_{wi}", (cx, -0.08, py_to_bz(w["y"] + 28)), (bw + 0.08, 0.92, 0.14), mats["metal"], bevel=0.015, ink=0.02)
        add_box(f"WallRopeBot_{wi}", (cx, -0.08, py_to_bz(w["y"] + w["h"] - 22)), (bw + 0.08, 0.92, 0.14), mats["metal"], bevel=0.015, ink=0.02)

    # 4. WAIST-HIGH TACTICAL COVERS (100% 1:1!)
    for ci, c in enumerate(m.get("covers", [])):
        cx = px_to_bx(c["x"] + c["w"] * 0.5)
        cz = py_to_bz(c["y"] + c["h"] * 0.5)
        bw, bh = c["w"] / SCALE, c["h"] / SCALE
        cmat = mats["top"] if biome == "village" else mats["stone"]
        add_box(f"Cover_{ci}", (cx, -0.04, cz), (bw, 0.62, bh), cmat, bevel=0.028, ink=0.030)
        add_box(f"CoverCap_{ci}", (cx, -0.06, py_to_bz(c["y"]) - 0.03), (bw + 0.06, 0.66, 0.07), mats["accent"], bevel=0.012, ink=0.02)

    # 5. VERTICAL LADDERS (0..1 per map — 100% 1:1!)
    for li, lad in enumerate(m.get("ladders", [])):
        lx = px_to_bx(lad["x"])
        lw = (lad["w"] * 0.72) / SCALE
        top_z, bot_z = py_to_bz(lad["topY"]), py_to_bz(lad["botY"])
        lh = top_z - bot_z
        mid_z = (top_z + bot_z) * 0.5
        lmat = mats["metal"]
        add_box(f"LadL_{li}", (lx - lw * 0.5, 0.18, mid_z), (0.07, 0.08, lh), lmat, bevel=0.01, ink=0.018)
        add_box(f"LadR_{li}", (lx + lw * 0.5, 0.18, mid_z), (0.07, 0.08, lh), lmat, bevel=0.01, ink=0.018)
        n_rungs = max(3, int(lh / 0.34))
        for r in range(n_rungs):
            rz = bot_z + 0.20 + (r / max(1, n_rungs - 1)) * (lh - 0.38)
            add_box(f"Rung_{li}_{r}", (lx, 0.18, rz), (lw, 0.06, 0.055), lmat, bevel=0.008, ink=0.014)

    # 6. BACKGROUND ARCHITECTURAL DRESSING (Recessed at y = +0.75..+1.05!)
    for hi, hut in enumerate(m.get("huts", [])):
        hx = px_to_bx(hut["x"])
        hw = (hut["w"] * 0.72) / SCALE
        fz, rz = py_to_bz(hut["floorY"]), py_to_bz(hut["roofY"])
        hh = rz - fz
        for sx in (-hw * 0.45, -hw * 0.15, hw * 0.15, hw * 0.45):
            add_box(f"HutPost_{hi}_{sx:.2f}", (hx + sx, 0.72, fz + hh * 0.5), (0.14, 0.14, hh), mats["dark"], bevel=0.015, ink=0.022)
        add_box(f"HutBack_{hi}", (hx, 0.92, fz + hh * 0.32), (hw * 0.9, 0.12, hh * 0.56), mats["main"], bevel=0.02, ink=0.022)

    for chi, ch in enumerate(m.get("chains", [])):
        x1, z1 = px_to_bx(ch["x1"]), py_to_bz(ch["y1"])
        x2, z2 = px_to_bx(ch["x2"]), py_to_bz(ch["y2"])
        for k in range(13):
            t = (k + 0.5) / 13.0
            sag = math.sin(t * math.pi) * 0.48
            lx = x1 + (x2 - x1) * t
            lz = z1 + (z2 - z1) * t - sag
            add_box(f"Chain_{chi}_{k}", (lx, 0.78, lz), (0.26, 0.08, 0.12), mats["metal"], rot=(0, 0.35 if k % 2 else -0.35, 0), bevel=0.02, ink=0.018)

    if biome == "mountaintop":
        for pi, (px_t, py_t, sc) in enumerate([(220, 1080, 1.15), (420, 1080, 0.95), (620, 750, 1.05), (1240, 965, 1.0), (1460, 965, 0.88)]):
            tx, tz = px_to_bx(px_t), py_to_bz(py_t)
            add_cylinder(f"Trunk_{pi}", (tx, 0.98, tz + 0.55 * sc), 0.14 * sc, 1.1 * sc, mats["metal"], verts=8, bevel=0.01, ink=0.02)
            for tier in range(3):
                add_cone(f"Pine_{pi}_{tier}", (tx, 0.92, tz + (1.1 + tier * 0.68) * sc), (0.85 - tier * 0.2) * sc, 0.05, 0.95 * sc, mats["accent"], verts=7, ink=0.024)
                add_cone(f"PineSn_{pi}_{tier}", (tx, 0.88, tz + (1.28 + tier * 0.68) * sc), (0.64 - tier * 0.16) * sc, 0.04, 0.55 * sc, mats["top"], verts=7, ink=0.018)

    # 7. BRAZIERS & LANTERNS PINNED 1:1 TO MAP LIGHTS!
    for li, lgt in enumerate(m.get("lights", [])):
        lx, lz = px_to_bx(lgt["x"]), py_to_bz(lgt["y"])
        gmat = mats["glowBl"] if (biome == "mountaintop" and lgt.get("color") == "#38bdf8") else mats["glow"]
        if lgt.get("kind") == "brazier":
            add_cylinder(f"BrzStem_{li}", (lx, 0.42, lz - 0.34), 0.14, 0.52, mats["dark"], verts=10, bevel=0.015, ink=0.024)
            add_cone(f"BrzBowl_{li}", (lx, 0.40, lz - 0.04), 0.18, 0.36, 0.26, mats["accent"], verts=10, ink=0.024)
            add_sphere(f"BrzCore_{li}", (lx, 0.38, lz + 0.12), 0.18, gmat, scale=(1.0, 0.6, 1.3), segs=10, rings=6, ink=0.0)
        else:
            add_box(f"LntPost_{li}", (lx, 0.55, lz - 0.28), (0.08, 0.08, 0.58), mats["metal"], bevel=0.01, ink=0.016)
            add_box(f"LntCage_{li}", (lx, 0.48, lz + 0.04), (0.24, 0.22, 0.30), gmat, bevel=0.03, ink=0.022)

    # Save source .blend & render 3 strips!
    ensure_dir(BLENDER_SRC)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_SRC, f"map_{map_id}.blend"))

    out_dir = ensure_dir(os.path.join(MAPS_OUT_DIR, map_id))
    tiles = []
    cam = setup_ortho_camera(loc=(8.0, -18.0, 6.75), ortho_scale=16.0, res_x=1600, res_y=1350)
    for k in range(3):
        cam.location = Vector((k * 16.0 + 8.0, -18.0, 6.75))
        tpath = os.path.join(out_dir, f"tile_{k}.png")
        render_to_file(tpath)
        tiles.append(tpath)
    return tiles


def compose_map_bg_and_preview(map_id, bg_source_path):
    """Prepare clean panoramic bg.jpg (2240x1080) & composited preview.jpg (1600x450)!"""
    out_dir = ensure_dir(os.path.join(MAPS_OUT_DIR, map_id))
    bg_out = os.path.join(out_dir, "bg.jpg")
    prev_out = os.path.join(out_dir, "preview.jpg")

    img_bg = bpy.data.images.load(bg_source_path, check_existing=False)
    bw, bh = img_bg.size[0], img_bg.size[1]
    bg_arr = np.array(img_bg.pixels[:], dtype=np.float32).reshape((bh, bw, 4))
    bpy.data.images.remove(img_bg)

    def resize_bilinear(arr, out_h, out_w):
        ih, iw, _ = arr.shape
        ys = np.linspace(0, ih - 1, out_h)
        xs = np.linspace(0, iw - 1, out_w)
        y0 = np.floor(ys).astype(np.int32)
        x0 = np.floor(xs).astype(np.int32)
        y1 = np.minimum(y0 + 1, ih - 1)
        x1 = np.minimum(x0 + 1, iw - 1)
        wy = (ys - y0)[:, None, None]
        wx = (xs - x0)[None, :, None]
        top = arr[y0][:, x0] * (1 - wx) + arr[y0][:, x1] * wx
        bot = arr[y1][:, x0] * (1 - wx) + arr[y1][:, x1] * wx
        return (top * (1 - wy) + bot * wy).astype(np.float32)

    bg_clean = np.ascontiguousarray(resize_bilinear(bg_arr, 1080, 2240), dtype=np.float32)
    bg_img_out = bpy.data.images.new(f"BG_{map_id}", width=2240, height=1080, alpha=False)
    bg_img_out.pixels.foreach_set(bg_clean.ravel())
    bg_img_out.filepath_raw = bg_out
    bg_img_out.file_format = "JPEG"
    bg_img_out.save()
    bpy.data.images.remove(bg_img_out)

    prev_h, prev_w = 450, 1600
    comp = resize_bilinear(bg_arr, prev_h, prev_w).copy()
    tile_w = prev_w // 3
    for k in range(3):
        tpath = os.path.join(out_dir, f"tile_{k}.png")
        if not os.path.exists(tpath):
            continue
        ti = bpy.data.images.load(tpath, check_existing=False)
        tw, th = ti.size[0], ti.size[1]
        tarr = np.array(ti.pixels[:], dtype=np.float32).reshape((th, tw, 4))
        bpy.data.images.remove(ti)
        x0 = k * tile_w
        x1 = prev_w if k == 2 else (k + 1) * tile_w
        tr = resize_bilinear(tarr, prev_h, x1 - x0)
        a = tr[:, :, 3:4]
        comp[:, x0:x1, :3] = tr[:, :, :3] * a + comp[:, x0:x1, :3] * (1.0 - a)
        comp[:, x0:x1, 3] = 1.0

    pimg = bpy.data.images.new(f"Prev_{map_id}", width=prev_w, height=prev_h, alpha=False)
    pimg.pixels.foreach_set(np.ascontiguousarray(np.clip(comp, 0.0, 1.0), dtype=np.float32).ravel())
    pimg.filepath_raw = prev_out
    pimg.file_format = "JPEG"
    pimg.save()
    bpy.data.images.remove(pimg)
    return {"bg": bg_out, "preview": prev_out}
