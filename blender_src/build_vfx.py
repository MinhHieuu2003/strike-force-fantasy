"""
Build & Render ALL SFH 2023 Remastered Transparent 2D VFX Sprites from Blender!
Uses Emission + Fresnel + Procedural Noise + Blender 5.3 Fog Glow Compositor.
Saves blender_src/vfx_pack.blend and transparent RGBA PNGs into public/assets/vfx/.
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler
import sfh_common as S


def render_vfx(name, builder_fn, res_x=256, res_y=256, ortho_scale=2.6, cx=0.0, cz=0.0, bloom=True, threshold=0.95):
    S.reset_scene_keep_addons()
    S.configure_sfh_render(res_x, res_y, transparent=True, samples=16, bloom=bloom, bloom_threshold=threshold, bloom_mix=-0.25)
    S.setup_sfh_lighting()
    col = S.make_col(name)
    builder_fn(col)
    S.create_ortho_cam("VfxCam", cx, cz, ortho_scale, cy=-12.0)
    out_p = os.path.join(S.VFX_OUT, f"{name}.png")
    S.render_to_file(out_p)
    return out_p


# 1. Vanguard Shield Wall Q Curved Energy Barrier (Cyan / Red)
def build_shield_wall(team):
    def _fn(col):
        is_b = (team == "blue")
        m_wall = S.make_fresnel_energy_mat("SW_Wall", "#38bdf8" if is_b else "#f43f5e", "#e0f2fe" if is_b else "#fecdd3", 0.25, 0.92, 1.8, 2.2)
        m_rim = S.make_emissive_mat("SW_Rim", "#7dd3fc" if is_b else "#fb7185", strength=3.0)
        m_gold = S.make_emissive_mat("SW_Gold", "#fde047", strength=2.6)
        # Curved forward-arcing hexagonal energy wall
        pts = [
            (-0.18,  0.96), ( 0.14,  0.86), ( 0.34,  0.42),
            ( 0.40,  0.00), ( 0.34, -0.42), ( 0.14, -0.86),
            (-0.18, -0.96), (-0.02, -0.78), ( 0.14, -0.38),
            ( 0.20,  0.00), ( 0.14,  0.38), (-0.02,  0.78),
        ]
        S.create_extruded_poly("WallBody", pts, 0.22, (0, 0, 0), m_wall, bevel=0.02, ink=0.0, col=col)
        # Outer radiant border curve
        arc = [(-0.14, 0, 0.94, 0.6), (0.18, 0, 0.78, 0.9), (0.38, 0, 0.0, 1.1), (0.18, 0, -0.78, 0.9), (-0.14, 0, -0.94, 0.6)]
        S.create_curve_tube("WallRim", arc, 0.042, m_rim, ink=0.0, col=col)
        # Glowing diamond rune sigil floating in barrier center!
        dia = [(0.24, 0.28), (0.38, 0.0), (0.24, -0.28), (0.10, 0.0)]
        S.create_extruded_poly("WallSigil", dia, 0.06, (0, -0.14, 0), m_gold, bevel=0.01, ink=0.0, col=col)
    return _fn


# 2. Shockwave Ring
def build_shockwave(col):
    m_out = S.make_fresnel_energy_mat("Sw_Out", "#38bdf8", "#ffffff", 0.18, 0.95, 1.4, 2.8)
    m_in = S.make_emissive_mat("Sw_In", "#e0f2fe", strength=3.2)
    S.create_torus("SwMain", (0, 0, 0), 0.82, 0.12, m_out, rot=(math.radians(90), 0, 0), maj_seg=36, min_seg=12, ink=0.0, col=col)
    S.create_torus("SwCore", (0, -0.05, 0), 0.84, 0.036, m_in, rot=(math.radians(90), 0, 0), maj_seg=36, min_seg=8, ink=0.0, col=col)


# 3. Branched Lightning Bolt (Vertical Electric Pillar)
def build_lightning_bolt(col):
    m_core = S.make_emissive_mat("Lt_Core", "#ffffff", strength=4.2)
    m_edge = S.make_emissive_mat("Lt_Edge", "#38bdf8", strength=3.0)
    m_gold = S.make_emissive_mat("Lt_Gold", "#fde047", strength=2.8)
    main_pts = [
        (-0.08, 0,  1.12, 1.1), ( 0.22, 0,  0.72, 1.0),
        (-0.18, 0,  0.34, 1.05),( 0.24, 0, -0.08, 0.95),
        (-0.14, 0, -0.52, 0.85),( 0.10, 0, -0.92, 0.65),
        (-0.02, 0, -1.18, 0.25),
    ]
    S.create_curve_tube("BoltOuter", main_pts, 0.082, m_edge, ink=0.0, col=col)
    S.create_curve_tube("BoltCore", [(x, -0.04, z, r) for (x, y, z, r) in main_pts], 0.040, m_core, ink=0.0, col=col)
    # 3 crisp electric branches
    for bi, bpts in enumerate([
        [(0.18, 0, 0.64, 0.7), (0.54, 0, 0.36, 0.4), (0.72, 0, 0.10, 0.12)],
        [(-0.16, 0, 0.30, 0.7), (-0.52, 0, 0.02, 0.4), (-0.68, 0, -0.26, 0.12)],
        [(0.20, 0, -0.10, 0.6), (0.50, 0, -0.44, 0.3), (0.64, 0, -0.74, 0.10)],
    ]):
        S.create_curve_tube(f"Branch_{bi}", bpts, 0.045, m_gold if bi == 1 else m_edge, ink=0.0, col=col)


# 4. Ice Shard Cluster
def build_ice_shards(col):
    m_ice = S.make_toon_mat("Ic_Main", "#38bdf8", "#0369a1", "#e0f2fe", spec=True)
    m_core = S.make_emissive_mat("Ic_Glow", "#bae6fd", strength=2.6)
    # Forward-pointing sharp crystal cluster!
    S.create_cyl("IceMain", (0.18, 0, 0.0), 0.22, 0.01, 1.38, m_ice, rot=(0, math.radians(90), 0), segs=5, ink=0.020, col=col)
    S.create_cyl("IceUp",   (-0.04, -0.04, 0.28), 0.14, 0.008, 0.88, m_ice, rot=(0, math.radians(74), 0), segs=5, ink=0.016, col=col)
    S.create_cyl("IceDn",   (-0.04, -0.04,-0.28), 0.14, 0.008, 0.88, m_ice, rot=(0, math.radians(106), 0), segs=5, ink=0.016, col=col)
    S.create_sphere("IceCore", (-0.18, -0.08, 0), (0.22, 0.14, 0.22), m_core, ink=0.0, col=col)


# 5. Fiery Meteor w/ Plasma Flame Tail
def build_fire_meteor(col):
    m_rock = S.make_toon_mat("Mt_Rock", "#451a03", "#1c0a00", "#9a3412")
    m_fire = S.make_emissive_mat("Mt_Fire", "#f97316", strength=3.0)
    m_hot = S.make_emissive_mat("Mt_Hot", "#fef08a", strength=3.6)
    # Molten rocky core on right (+X) with sweeping flaming comet tail behind (-X)!
    S.create_sphere("MeteorRock", (0.42, -0.04, 0), (0.36, 0.34, 0.35), m_rock, segs=12, rings=8, ink=0.024, col=col)
    S.create_sphere("MeteorGlow", (0.38, 0.06, 0), (0.46, 0.38, 0.46), m_fire, segs=14, rings=10, ink=0.0, col=col)
    # Blazing tapered flame tongues trailing backward
    for idx, (z0, z1, r0) in enumerate([(0.0, 0.0, 0.36), (0.22, 0.36, 0.20), (-0.22, -0.36, 0.20)]):
        t_pts = [(0.34, 0.08, z0, 1.0), (-0.18, 0.08, z0 * 0.7 + z1 * 0.3, 0.72), (-0.78, 0.08, z1, 0.32), (-1.12, 0.08, z1 * 1.1, 0.05)]
        S.create_curve_tube(f"Tail_{idx}", t_pts, r0, m_hot if idx == 0 else m_fire, ink=0.0, col=col)


# 6. Multi-Layer Stylized Smoke Cloud Puff (Assassin Bom Khói Q)
def build_smoke_cloud(col):
    m_dk = S.make_toon_mat("Smk_Dk", "#334155", "#0f172a", "#64748b", alpha=0.82)
    m_md = S.make_toon_mat("Smk_Md", "#475569", "#1e293b", "#94a3b8", alpha=0.78)
    m_hi = S.make_toon_mat("Smk_Hi", "#64748b", "#334155", "#cbd5e1", alpha=0.72)
    puffs = [
        (0.0, 0.1, 0.0, 0.56, m_dk),
        (-0.46, 0.05, -0.14, 0.44, m_md),
        (0.46, 0.05, -0.12, 0.44, m_md),
        (-0.24, -0.02, 0.30, 0.40, m_hi),
        (0.28, -0.02, 0.26, 0.38, m_hi),
        (0.0, -0.06, -0.26, 0.36, m_md),
    ]
    for i, (px, py, pz, r, m) in enumerate(puffs):
        S.create_sphere(f"Puff_{i}", (px, py, pz), (r, r * 0.65, r), m, segs=16, rings=10, ink=0.018, col=col)


# 7. Cleric Sacred Rune Circle (Q — 220px!)
def build_cleric_rune_circle(col):
    m_em = S.make_emissive_mat("Cl_Em", "#34d399", strength=2.6)
    m_gd = S.make_emissive_mat("Cl_Gd", "#fef08a", strength=2.8)
    m_in = S.make_fresnel_energy_mat("Cl_Fill", "#10b981", "#6ee7b7", 0.14, 0.55, 1.5, 1.8)
    S.create_cyl("FloorFill", (0, 0.04, 0), 0.96, 0.96, 0.04, m_in, rot=(math.radians(90), 0, 0), segs=36, ink=0.0, col=col)
    S.create_torus("RingOut", (0, 0, 0), 0.96, 0.036, m_em, rot=(math.radians(90), 0, 0), maj_seg=40, min_seg=8, ink=0.0, col=col)
    S.create_torus("RingMid", (0, 0, 0), 0.74, 0.024, m_gd, rot=(math.radians(90), 0, 0), maj_seg=36, min_seg=8, ink=0.0, col=col)
    # 8 Sacred Cross / Rune Marks around ring!
    for k in range(8):
        a = k * (math.tau / 8)
        cx, cz = math.cos(a) * 0.85, math.sin(a) * 0.85
        S.create_box(f"CrV_{k}", (cx, -0.02, cz), (0.04, 0.03, 0.14), m_gd, rot=(0, a, 0), bevel=0.005, ink=0.0, col=col)
        S.create_box(f"CrH_{k}", (cx, -0.02, cz), (0.12, 0.03, 0.04), m_gd, rot=(0, a, 0), bevel=0.005, ink=0.0, col=col)
    # Center sacred cross
    S.create_box("CenterV", (0, -0.02, 0), (0.09, 0.04, 0.54), m_gd, bevel=0.01, ink=0.0, col=col)
    S.create_box("CenterH", (0, -0.02, 0), (0.54, 0.04, 0.09), m_gd, bevel=0.01, ink=0.0, col=col)


# 8. Radiant Golden Angel Wings (Cleric Ultimate R — Tu six.jpg!)
def build_angel_wings(col):
    m_wing = S.make_toon_mat("Aw_Main", "#fde047", "#eab308", "#fef9c3")
    m_tip = S.make_emissive_mat("Aw_Tip", "#fef08a", strength=1.85)
    for sgn in (-1, 1):
        # 5 sweeping fanned angel feathers per wing with warm gold outlines!
        for fi in range(5):
            ang = math.radians(52 - fi * 24)
            length = 1.05 - fi * 0.14
            pts = [
                (sgn * 0.14, 0.06 - fi * 0.08),
                (sgn * (0.14 + math.cos(ang) * length * 0.55), 0.16 + math.sin(ang) * length * 0.55 - fi * 0.08),
                (sgn * (0.14 + math.cos(ang) * length), 0.06 + math.sin(ang) * length - fi * 0.08),
                (sgn * (0.14 + math.cos(ang) * length * 0.55), -0.06 + math.sin(ang) * length * 0.55 - fi * 0.08),
            ]
            S.create_extruded_poly(f"Wing_{sgn}_{fi}", pts, 0.05, (0, fi * 0.01, 0), m_tip if fi == 0 else m_wing, bevel=0.01, ink=0.016, col=col)


# 9. Golden Holy Feather Particle
def build_holy_feather(col):
    m_gd = S.make_emissive_mat("Ft_Gd", "#fde047", strength=2.8)
    m_w = S.make_emissive_mat("Ft_W", "#ffffff", strength=3.4)
    pts = [(-0.85, 0.0), (-0.30, 0.24), (0.35, 0.22), (0.90, 0.0), (0.35, -0.22), (-0.30, -0.24)]
    S.create_extruded_poly("Feather", pts, 0.04, (0, 0, 0), m_gd, bevel=0.01, ink=0.0, col=col)
    S.create_box("Quill", (0, -0.03, 0), (1.75, 0.03, 0.05), m_w, bevel=0.006, ink=0.0, col=col)


# 10. Archer Mark Arrow Target Eye Icon (Red / Blue — Cung thủ.jpg!)
def build_mark_eye(team):
    def _fn(col):
        is_r = (team == "red")
        m_main = S.make_emissive_mat("Mk_Main", "#f43f5e" if is_r else "#38bdf8", strength=3.0)
        m_core = S.make_emissive_mat("Mk_Core", "#ffffff", strength=3.6)
        # Outer sniper crosshair ring + 4 ticks
        S.create_torus("CrossRing", (0, 0, 0), 0.76, 0.055, m_main, rot=(math.radians(90), 0, 0), maj_seg=36, min_seg=8, ink=0.0, col=col)
        for k in range(4):
            a = k * (math.pi * 0.5)
            S.create_box(f"Tick_{k}", (math.cos(a) * 0.88, -0.02, math.sin(a) * 0.88), (0.28, 0.05, 0.08), m_main, rot=(0, a, 0), bevel=0.01, ink=0.0, col=col)
        # Almond eye silhouette + glowing iris & pupil!
        eye_top = [(-0.56, 0, 0, 0.5), (0.0, 0, 0.34, 1.0), (0.56, 0, 0, 0.5)]
        eye_bot = [(-0.56, 0, 0, 0.5), (0.0, 0, -0.34, 1.0), (0.56, 0, 0, 0.5)]
        S.create_curve_tube("EyeTop", eye_top, 0.065, m_main, ink=0.014, col=col)
        S.create_curve_tube("EyeBot", eye_bot, 0.065, m_main, ink=0.014, col=col)
        S.create_torus("Iris", (0, -0.02, 0), 0.20, 0.055, m_main, rot=(math.radians(90), 0, 0), maj_seg=24, min_seg=8, ink=0.010, col=col)
        S.create_sphere("Pupil", (0, -0.03, 0), (0.10, 0.06, 0.10), m_core, ink=0.010, col=col)
    return _fn


# 11. Crescent Slash Arc (Sword / Hammer / Katana — Cyan & Red!)
def build_slash_arc(team):
    def _fn(col):
        is_b = (team == "blue")
        m_main = S.make_emissive_mat("Sl_Main", "#38bdf8" if is_b else "#f43f5e", strength=3.0)
        m_core = S.make_emissive_mat("Sl_Core", "#ffffff", strength=3.8)
        # Sweeping crescent moon slash pointing RIGHT (+X)!
        pts = [
            (-0.48,  0.96), ( 0.18,  0.86), ( 0.70,  0.46), ( 0.90,  0.00),
            ( 0.70, -0.46), ( 0.18, -0.86), (-0.48, -0.96), ( 0.04, -0.68),
            ( 0.38, -0.34), ( 0.50,  0.00), ( 0.38,  0.34), ( 0.04,  0.68),
        ]
        S.create_extruded_poly("SlashOut", pts, 0.06, (0, 0.02, 0), m_main, bevel=0.015, ink=0.0, col=col)
        pts_c = [
            (-0.18,  0.82), ( 0.34,  0.66), ( 0.74,  0.28), ( 0.84,  0.00),
            ( 0.74, -0.28), ( 0.34, -0.66), (-0.18, -0.82), ( 0.24, -0.52),
            ( 0.54, -0.22), ( 0.62,  0.00), ( 0.54,  0.22), ( 0.24,  0.52),
        ]
        S.create_extruded_poly("SlashCore", pts_c, 0.06, (0, -0.02, 0), m_core, bevel=0.008, ink=0.0, col=col)
    return _fn


# 12. Summoner Intricate Rotating Magic Rune Halo (Blue & Red — Triệu hồi sư.jpg!)
def build_summoner_halo(team):
    def _fn(col):
        is_b = (team == "blue")
        m_main = S.make_emissive_mat("Hl_Main", "#38bdf8" if is_b else "#f43f5e", strength=2.8)
        m_hi = S.make_emissive_mat("Hl_Hi", "#e0f2fe" if is_b else "#fecdd3", strength=3.4)
        S.create_torus("OuterRing", (0, 0, 0), 0.96, 0.036, m_main, rot=(math.radians(90), 0, 0), maj_seg=40, min_seg=8, ink=0.0, col=col)
        S.create_torus("InnerRing", (0, 0, 0), 0.72, 0.026, m_hi, rot=(math.radians(90), 0, 0), maj_seg=36, min_seg=8, ink=0.0, col=col)
        # 4 Cardinal Ornate Diamond Nodes + 12 Arcane Rune Glyphs between the rings!
        for k in range(4):
            a = k * (math.pi * 0.5)
            cx, cz = math.cos(a) * 0.84, math.sin(a) * 0.84
            S.create_torus(f"Node_{k}", (cx, -0.02, cz), 0.16, 0.032, m_hi, rot=(math.radians(90), 0, 0), maj_seg=18, min_seg=6, ink=0.0, col=col)
            S.create_box(f"Dia_{k}", (cx, -0.03, cz), (0.12, 0.04, 0.12), m_main, rot=(0, math.radians(45), 0), bevel=0.01, ink=0.0, col=col)
        for k in range(12):
            if k % 3 == 0:
                continue
            a = k * (math.tau / 12)
            cx, cz = math.cos(a) * 0.84, math.sin(a) * 0.84
            S.create_box(f"Glyph_{k}", (cx, -0.02, cz), (0.04, 0.03, 0.12), m_hi, rot=(0, a, 0), bevel=0.005, ink=0.0, col=col)
    return _fn


# 13. Cleric Potion / Heal Orbs (Green Heal Orb & Purple Poison Bottle)
def build_potion(kind):
    def _fn(col):
        if kind == "green":
            m_em = S.make_emissive_mat("Pot_G", "#34d399", strength=2.8)
            m_c = S.make_emissive_mat("Pot_GC", "#ffffff", strength=3.6)
            S.create_sphere("OrbOut", (0, 0, 0), (0.62, 0.52, 0.62), m_em, ink=0.024, col=col)
            S.create_sphere("OrbCore", (0, -0.14, 0.12), (0.28, 0.20, 0.28), m_c, ink=0.0, col=col)
        else:
            m_glass = S.make_toon_mat("Pot_P", "#a855f7", "#581c87", "#e9d5ff", spec=True)
            m_glow = S.make_emissive_mat("Pot_PG", "#d946ef", strength=2.8)
            m_cork = S.make_toon_mat("Pot_Ck", "#92400e", "#451a03", "#d97706")
            S.create_sphere("Flask", (0, 0, -0.12), (0.56, 0.52, 0.56), m_glass, ink=0.028, col=col)
            S.create_sphere("Liquid", (0, -0.12, -0.16), (0.42, 0.34, 0.40), m_glow, ink=0.0, col=col)
            S.create_cyl("Neck", (0, 0, 0.44), 0.18, 0.22, 0.32, m_glass, ink=0.022, col=col)
            S.create_cyl("Cork", (0, 0, 0.66), 0.14, 0.17, 0.20, m_cork, ink=0.018, col=col)
    return _fn


def run_vfx_pack():
    S.ensure_dirs()
    out = {}
    out["shield_wall_cyan"]   = render_vfx("shield_wall_cyan",   build_shield_wall("blue"), 256, 320, 2.35, 0.12, 0.0)
    out["shield_wall_red"]    = render_vfx("shield_wall_red",    build_shield_wall("red"),  256, 320, 2.35, 0.12, 0.0)
    out["shockwave_ring"]     = render_vfx("shockwave_ring",     build_shockwave,           256, 256, 2.30)
    out["lightning_bolt"]     = render_vfx("lightning_bolt",     build_lightning_bolt,      256, 384, 2.55)
    out["ice_shards"]         = render_vfx("ice_shards",         build_ice_shards,          256, 192, 2.10, 0.10, 0.0)
    out["fire_meteor"]        = render_vfx("fire_meteor",        build_fire_meteor,         320, 192, 2.50, -0.10, 0.0)
    out["smoke_cloud"]        = render_vfx("smoke_cloud",        build_smoke_cloud,         256, 256, 2.35, bloom=False)
    out["cleric_rune_circle"] = render_vfx("cleric_rune_circle", build_cleric_rune_circle,  320, 320, 2.40)
    out["angel_wings"]        = render_vfx("angel_wings",        build_angel_wings,         384, 256, 2.75, 0.0, 0.15)
    out["holy_feather"]       = render_vfx("holy_feather",       build_holy_feather,        192, 128, 2.25)
    out["mark_eye_red"]       = render_vfx("mark_eye_red",       build_mark_eye("red"),     256, 256, 2.45)
    out["mark_eye_blue"]      = render_vfx("mark_eye_blue",      build_mark_eye("blue"),    256, 256, 2.45)
    out["slash_arc_cyan"]     = render_vfx("slash_arc_cyan",     build_slash_arc("blue"),   256, 256, 2.40, 0.15, 0.0)
    out["slash_arc_red"]      = render_vfx("slash_arc_red",      build_slash_arc("red"),    256, 256, 2.40, 0.15, 0.0)
    out["summoner_halo_blue"] = render_vfx("summoner_halo_blue", build_summoner_halo("blue"), 320, 320, 2.55)
    out["summoner_halo_red"]  = render_vfx("summoner_halo_red",  build_summoner_halo("red"),  320, 320, 2.55)
    out["potion_green"]       = render_vfx("potion_green",       build_potion("green"),     160, 160, 1.90)
    out["potion_purple"]      = render_vfx("potion_purple",      build_potion("purple"),    160, 192, 2.05, 0.0, 0.06)

    blend_p = os.path.join(S.BLENDER_SRC, "vfx_pack.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)
    return {"blend": blend_p, "count": len(out), "assets": list(out.keys())}
