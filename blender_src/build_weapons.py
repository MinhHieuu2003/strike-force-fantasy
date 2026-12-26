"""
Build & Render ALL 18 SFH 2023 Remastered Cel-Shaded Weapons (+ Team Variants) from Blender!
Saves blender_src/heroes/weapons_pack.blend and crisp transparent RGBA PNGs into public/assets/heroes/weapons/.
All melee/ranged weapons are oriented horizontally pointing RIGHT (+X) with grip anchor near center-left
so Canvas 2D drawImage can rotate cleanly by aimAngle!
"""
import os
import math
import bpy
from mathutils import Vector, Euler
import sfh_common as S


def render_weapon_item(name, builder_fn, res_x=256, res_y=128, ortho_scale=2.4, cx=0.35, cz=0.0, bloom=False):
    S.reset_scene_keep_addons()
    S.configure_sfh_render(res_x, res_y, transparent=True, samples=12, bloom=bloom, bloom_threshold=1.2, bloom_mix=-0.35)
    S.setup_sfh_lighting()
    col = S.make_col(name)
    builder_fn(col)
    S.create_ortho_cam("WCam", cx, cz, ortho_scale, cy=-12.0)
    out_p = os.path.join(S.WEAPONS_OUT, f"{name}.png")
    S.render_to_file(out_p)
    return out_p


# --- 1. VANGUARD WEAPONS ---
def build_vg_sword(col):
    m_steel = S.make_toon_mat("W_Steel", "#cbd5e1", "#64748b", "#ffffff", spec=True)
    m_gold = S.make_toon_mat("W_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_grip = S.make_toon_mat("W_Grip", "#4a2c17", "#261408", "#784929")
    m_cyan = S.make_emissive_mat("W_Cyan", "#38bdf8", strength=2.6)
    # Pommel & grip (origin = hand grip at x=0)
    S.create_sphere("Pommel", (-0.34, 0, 0), (0.09, 0.08, 0.09), m_gold, ink=0.018, col=col)
    S.create_cyl("Grip", (-0.12, 0, 0), 0.055, 0.055, 0.36, m_grip, rot=(0, math.radians(90), 0), ink=0.018, col=col)
    # Swept gold crossguard
    S.create_box("Guard", (0.09, 0, 0), (0.12, 0.14, 0.44), m_gold, bevel=0.025, ink=0.020, col=col)
    S.create_sphere("GuardGem", (0.09, -0.07, 0), (0.06, 0.04, 0.06), m_cyan, ink=0.010, col=col)
    # Beveled wide knight broadsword blade w/ glowing cyan center fuller!
    pts = [(0.14, 0.14), (1.18, 0.11), (1.46, 0.0), (1.18, -0.11), (0.14, -0.14)]
    S.create_extruded_poly("Blade", pts, 0.07, (0, 0, 0), m_steel, bevel=0.018, ink=0.022, col=col)
    S.create_box("Fuller", (0.68, -0.038, 0), (0.86, 0.025, 0.048), m_cyan, bevel=0.006, ink=0.0, col=col)


def build_vg_shield(team):
    def _fn(col):
        is_b = (team == "blue")
        m_main = S.make_toon_mat("Sh_Main", "#2563eb" if is_b else "#dc2626", "#163585" if is_b else "#7f1d1d", "#60a5fa" if is_b else "#f87171")
        m_gold = S.make_toon_mat("Sh_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
        m_rune = S.make_emissive_mat("Sh_Rune", "#38bdf8" if is_b else "#fb923c", strength=2.6)
        pts_out = [(-0.46, 0.66), (0.46, 0.66), (0.42, -0.44), (0.0, -0.78), (-0.42, -0.44)]
        pts_in  = [(-0.36, 0.56), (0.36, 0.56), (0.33, -0.38), (0.0, -0.66), (-0.33, -0.38)]
        S.create_extruded_poly("ShieldRim", pts_out, 0.14, (0, 0.03, 0), m_gold, bevel=0.025, ink=0.025, col=col)
        S.create_extruded_poly("ShieldFace", pts_in, 0.12, (0, -0.02, 0), m_main, bevel=0.018, ink=0.018, col=col)
        # Glowing Diamond Emblem in center!
        dia = [(0.0, 0.28), (0.17, 0.0), (0.0, -0.28), (-0.17, 0.0)]
        S.create_extruded_poly("ShieldDiaOut", dia, 0.06, (0, -0.08, 0.04), m_gold, bevel=0.01, ink=0.014, col=col)
        dia2 = [(0.0, 0.20), (0.11, 0.0), (0.0, -0.20), (-0.11, 0.0)]
        S.create_extruded_poly("ShieldDiaGlow", dia2, 0.05, (0, -0.11, 0.04), m_rune, bevel=0.008, ink=0.0, col=col)
        # Gold corner rivets
        for rx, rz in [(-0.38, 0.57), (0.38, 0.57), (-0.35, -0.38), (0.35, -0.38)]:
            S.create_sphere(f"Riv_{rx}_{rz}", (rx, -0.09, rz), (0.04, 0.03, 0.04), m_gold, ink=0.010, col=col)
    return _fn


def build_vg_spear(col):
    m_steel = S.make_toon_mat("Sp_Steel", "#cbd5e1", "#64748b", "#ffffff", spec=True)
    m_shaft = S.make_toon_mat("Sp_Shaft", "#526075", "#293342", "#8798b0")
    m_gold = S.make_toon_mat("Sp_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_cyan = S.make_emissive_mat("Sp_Cyan", "#38bdf8", strength=2.6)
    S.create_cyl("Shaft", (0.15, 0, 0), 0.045, 0.045, 2.05, m_shaft, rot=(0, math.radians(90), 0), ink=0.018, col=col)
    S.create_cyl("ButtCap", (-0.90, 0, 0), 0.065, 0.015, 0.22, m_steel, rot=(0, math.radians(-90), 0), ink=0.016, col=col)
    S.create_box("Collar", (1.14, 0, 0), (0.14, 0.14, 0.22), m_gold, bevel=0.02, ink=0.018, col=col)
    pts = [(1.20, 0.07), (1.42, 0.16), (1.92, 0.0), (1.42, -0.16), (1.20, -0.07)]
    S.create_extruded_poly("SpearHead", pts, 0.065, (0, 0, 0), m_steel, bevel=0.015, ink=0.020, col=col)
    S.create_box("SpearRune", (1.48, -0.038, 0), (0.34, 0.025, 0.045), m_cyan, bevel=0.005, ink=0.0, col=col)


def build_vg_hammer(col):
    m_steel = S.make_toon_mat("Hm_Steel", "#94a3b8", "#475569", "#e2e8f0", spec=True)
    m_shaft = S.make_toon_mat("Hm_Shaft", "#6b4423", "#3b220e", "#9c6a3d")
    m_gold = S.make_toon_mat("Hm_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_cyan = S.make_emissive_mat("Hm_Cyan", "#38bdf8", strength=2.6)
    S.create_cyl("Shaft", (0.12, 0, 0), 0.055, 0.055, 1.55, m_shaft, rot=(0, math.radians(90), 0), ink=0.018, col=col)
    S.create_sphere("Pommel", (-0.68, 0, 0), (0.09, 0.09, 0.09), m_gold, ink=0.016, col=col)
    # Chunky square beveled steel-gold War Hammer head inlaid w/ glowing cyan rune!
    S.create_box("HeadCore", (0.86, 0, 0), (0.48, 0.42, 0.72), m_steel, bevel=0.045, ink=0.024, col=col)
    S.create_box("HeadGoldTop", (0.86, 0, 0.34), (0.52, 0.46, 0.12), m_gold, bevel=0.02, ink=0.018, col=col)
    S.create_box("HeadGoldBot", (0.86, 0, -0.34), (0.52, 0.46, 0.12), m_gold, bevel=0.02, ink=0.018, col=col)
    S.create_box("HeadRune", (0.86, -0.22, 0), (0.20, 0.04, 0.24), m_cyan, rot=(0, math.radians(45), 0), bevel=0.01, ink=0.0, col=col)


# --- 2. MAGE 3 STAVES ---
def build_mage_staff(elem):
    def _fn(col):
        m_shaft = S.make_toon_mat("St_Shaft", "#52465e", "#261f2e", "#7e6e8f")
        m_prong = S.make_toon_mat("St_Prong", "#eab308" if elem != "ice" else "#93c5fd", "#9a6700" if elem != "ice" else "#0284c7", "#fef08a" if elem != "ice" else "#f0f9ff", spec=True)
        gem_col = {"fire": "#f97316", "ice": "#38bdf8", "lightning": "#fde047"}[elem]
        m_gem = S.make_emissive_mat(f"St_Gem_{elem}", gem_col, strength=3.0)
        S.create_cyl("Shaft", (0.05, 0, 0), 0.048, 0.055, 1.65, m_shaft, rot=(0, math.radians(90), 0), ink=0.018, col=col)
        S.create_sphere("ButtGem", (-0.80, 0, 0), (0.085, 0.08, 0.085), m_prong, ink=0.016, col=col)
        # Crescent claw prongs gripping elemental gem!
        for sgn in (-1, 1):
            pts = [(0.82, 0, 0, 0.9), (1.02, 0, sgn * 0.22, 1.0), (1.28, 0, sgn * 0.16, 0.7), (1.42, 0, sgn * 0.06, 0.25)]
            S.create_curve_tube(f"Prong_{sgn}", pts, 0.055, m_prong, ink=0.016, col=col)
        # Elemental crystal core
        S.create_sphere("CoreGem", (1.16, 0, 0), (0.18, 0.14, 0.15), m_gem, segs=10, rings=8, ink=0.014, col=col)
        if elem == "fire":
            S.create_cyl("FlameTip", (1.34, 0, 0.04), 0.10, 0.01, 0.26, m_gem, rot=(0, math.radians(82), 0), segs=8, ink=0.0, col=col)
        elif elem == "ice":
            for ang in (-32, 0, 32):
                S.create_cyl(f"IceSp_{ang}", (1.38, 0, math.sin(math.radians(ang)) * 0.16), 0.045, 0.005, 0.26, m_gem, rot=(0, math.radians(90 - ang), 0), segs=5, ink=0.010, col=col)
        else:
            S.create_torus("VoltRing", (1.16, 0, 0), 0.22, 0.022, S.make_emissive_mat("VoltC", "#38bdf8", 3.0), rot=(0, math.radians(45), 0), ink=0.0, col=col)
    return _fn


# --- 3. ARCHER 3 WEAPONS ---
def build_archer_bow(kind):
    def _fn(col):
        m_wood = S.make_toon_mat("Bw_Wood", "#784925", "#42240d", "#ab6e3d")
        m_bronze = S.make_toon_mat("Bw_Bronze", "#d4a14a", "#7a571c", "#fce09d", spec=True)
        m_steel = S.make_toon_mat("Bw_Steel", "#94a3b8", "#475569", "#e2e8f0", spec=True)
        if kind == "crossbow":
            S.create_box("Stock", (0.18, 0, 0), (1.05, 0.12, 0.16), m_wood, bevel=0.025, ink=0.018, col=col)
            S.create_box("Rail", (0.36, 0, 0.08), (0.76, 0.08, 0.07), m_steel, bevel=0.015, ink=0.016, col=col)
            # Steel bow prod curved crosswise (visible angled cleanly in 2D!)
            prod = [(0.62, 0, 0.42, 0.5), (0.76, 0, 0.0, 1.0), (0.62, 0, -0.42, 0.5)]
            S.create_curve_tube("Prod", prod, 0.06, m_steel, ink=0.016, col=col)
            S.create_box("Stirrup", (0.82, 0, 0), (0.14, 0.08, 0.14), m_bronze, bevel=0.015, ink=0.014, col=col)
        else:
            h_lim = 0.88 if kind == "longbow" else 0.62
            r_bow = 0.058 if kind == "longbow" else 0.048
            pts = [
                (-0.08, 0,  h_lim, 0.42),
                ( 0.24, 0,  h_lim * 0.68, 0.85),
                ( 0.36, 0,  0.0, 1.05),
                ( 0.24, 0, -h_lim * 0.68, 0.85),
                (-0.08, 0, -h_lim, 0.42),
            ]
            S.create_curve_tube("BowLimb", pts, r_bow, m_wood, ink=0.020, col=col)
            S.create_box("BowGrip", (0.35, 0, 0), (0.14, 0.13, 0.24), m_bronze, bevel=0.02, ink=0.016, col=col)
            for sgn in (-1, 1):
                S.create_sphere(f"Tip_{sgn}", (-0.08, 0, sgn * h_lim), (0.06, 0.05, 0.06), m_bronze, ink=0.014, col=col)
    return _fn


# --- 4. CLERIC HOLY TOME ---
def build_cleric_tome(col):
    m_cov = S.make_toon_mat("Tm_Cov", "#8c5a2b", "#4f2e10", "#c2874c")
    m_gold = S.make_toon_mat("Tm_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_page = S.make_toon_mat("Tm_Page", "#fef3c7", "#d9c293", "#ffffff")
    m_glow = S.make_emissive_mat("Tm_Glow", "#fef08a", strength=2.6)
    # Open sacred book tilted nicely toward viewer!
    S.create_box("CoverL", (-0.22, 0.05, -0.04), (0.48, 0.56, 0.06), m_cov, rot=(0, math.radians(-22), 0), bevel=0.015, ink=0.020, col=col)
    S.create_box("CoverR", ( 0.22, 0.05, -0.04), (0.48, 0.56, 0.06), m_cov, rot=(0, math.radians( 22), 0), bevel=0.015, ink=0.020, col=col)
    S.create_box("PageL", (-0.20, 0.02, 0.03), (0.42, 0.48, 0.07), m_page, rot=(0, math.radians(-22), 0), bevel=0.012, ink=0.014, col=col)
    S.create_box("PageR", ( 0.20, 0.02, 0.03), (0.42, 0.48, 0.07), m_page, rot=(0, math.radians( 22), 0), bevel=0.012, ink=0.014, col=col)
    S.create_box("Spine", (0.0, 0.06, -0.11), (0.12, 0.56, 0.08), m_gold, bevel=0.015, ink=0.016, col=col)
    S.create_sphere("HolyGlow", (0.0, -0.04, 0.20), (0.16, 0.12, 0.14), m_glow, ink=0.0, col=col)


# --- 5. ASSASSIN 3 WEAPONS (Blue & Red Team Glow Variants!) ---
def build_as_dagger(team):
    def _fn(col):
        is_b = (team == "blue")
        m_steel = S.make_toon_mat("Dg_Steel", "#cbd5e1", "#475569", "#ffffff", spec=True)
        m_edge = S.make_emissive_mat("Dg_Edge", "#38bdf8" if is_b else "#f43f5e", strength=2.6)
        m_wrap = S.make_toon_mat("Dg_Wrap", "#1e293b", "#090d16", "#475569")
        S.create_cyl("Grip", (-0.18, 0, 0), 0.05, 0.05, 0.34, m_wrap, rot=(0, math.radians(90), 0), ink=0.016, col=col)
        S.create_torus("RingPom", (-0.40, 0, 0), 0.075, 0.022, m_steel, rot=(math.radians(90), 0, 0), ink=0.014, col=col)
        # Curved ninja tanto/dagger blade w/ glowing chakra edge!
        pts = [(0.0, 0.09), (0.58, 0.14), (1.02, 0.04), (0.64, -0.07), (0.0, -0.08)]
        S.create_extruded_poly("DaggerBlade", pts, 0.05, (0, 0, 0), m_steel, bevel=0.012, ink=0.020, col=col)
        pts_e = [(0.04, 0.11), (0.58, 0.16), (1.04, 0.05), (0.60, 0.08)]
        S.create_extruded_poly("DaggerGlow", pts_e, 0.056, (0, -0.01, 0), m_edge, bevel=0.004, ink=0.0, col=col)
    return _fn


def build_as_shuriken(team):
    def _fn(col):
        is_b = (team == "blue")
        m_steel = S.make_toon_mat("Shr_Steel", "#94a3b8", "#334155", "#f8fafc", spec=True)
        m_glow = S.make_emissive_mat("Shr_Glow", "#38bdf8" if is_b else "#f43f5e", strength=2.8)
        S.create_torus("Center", (0, 0, 0), 0.16, 0.055, m_steel, rot=(math.radians(90), 0, 0), ink=0.016, col=col)
        S.create_torus("CoreGlow", (0, -0.02, 0), 0.12, 0.028, m_glow, rot=(math.radians(90), 0, 0), ink=0.0, col=col)
        for k in range(4):
            ang = k * (math.pi * 0.5)
            pts = [(0.14, 0.08), (0.62, 0.16), (0.78, -0.04), (0.28, -0.10)]
            S.create_extruded_poly(f"Blade_{k}", pts, 0.05, (0, 0, 0), m_steel, rot=(0, ang, 0), bevel=0.01, ink=0.018, col=col)
    return _fn


def build_as_katana(team):
    def _fn(col):
        is_b = (team == "blue")
        m_steel = S.make_toon_mat("Kt_Steel", "#e2e8f0", "#475569", "#ffffff", spec=True)
        m_edge = S.make_emissive_mat("Kt_Edge", "#38bdf8" if is_b else "#f43f5e", strength=2.8)
        m_gold = S.make_toon_mat("Kt_Gold", "#eab308", "#9a6700", "#fef08a", spec=True)
        m_wrap = S.make_toon_mat("Kt_Wrap", "#1e293b" if is_b else "#7f1d1d", "#090d16", "#475569")
        S.create_cyl("Tsuka", (-0.28, 0, 0), 0.046, 0.046, 0.52, m_wrap, rot=(0, math.radians(90), 0), ink=0.016, col=col)
        S.create_cyl("Tsuba", (0.02, 0, 0), 0.13, 0.13, 0.05, m_gold, rot=(0, math.radians(90), 0), ink=0.016, col=col)
        # Sleek gently curved Katana blade w/ razor glowing neon edge!
        pts = [(0.05, 0.06), (0.85, 0.09), (1.68, 0.18), (1.84, 0.12), (1.62, 0.04), (0.85, -0.02), (0.05, -0.04)]
        S.create_extruded_poly("KatanaBlade", pts, 0.042, (0, 0, 0), m_steel, bevel=0.008, ink=0.018, col=col)
        pts_e = [(0.06, 0.065), (0.85, 0.105), (1.69, 0.195), (1.85, 0.13), (1.68, 0.12), (0.85, 0.05), (0.06, 0.03)]
        S.create_extruded_poly("KatanaEdge", pts_e, 0.048, (0, -0.01, 0), m_edge, bevel=0.003, ink=0.0, col=col)
    return _fn


# --- 6. SUMMONER 3 WEAPONS ---
def build_sm_runestone(col):
    m_ice = S.make_toon_mat("Rs_Ice", "#38bdf8", "#0369a1", "#e0f2fe", spec=True)
    m_core = S.make_emissive_mat("Rs_Core", "#7dd3fc", strength=3.0)
    # Floating faceted cyan crystal octahedron + orbiting crystal shards!
    S.create_cyl("TopPyr", (0, 0, 0.24), 0.30, 0.01, 0.48, m_ice, segs=6, ink=0.022, col=col)
    S.create_cyl("BotPyr", (0, 0, -0.24), 0.01, 0.30, 0.48, m_ice, segs=6, ink=0.022, col=col)
    S.create_sphere("Core", (0, -0.14, 0), (0.14, 0.10, 0.22), m_core, ink=0.0, col=col)
    for ang in (30, 150, 225, 320):
        a = math.radians(ang)
        S.create_cyl(f"Shard_{ang}", (math.cos(a) * 0.48, 0, math.sin(a) * 0.48), 0.06, 0.005, 0.22, m_core, rot=(0, a, 0), segs=5, ink=0.012, col=col)


def build_sm_necrobook(col):
    m_cov = S.make_toon_mat("Nb_Cov", "#3b2330", "#1a0c14", "#663e54")
    m_bone = S.make_toon_mat("Nb_Bone", "#e2d9c8", "#948872", "#ffffff")
    m_page = S.make_toon_mat("Nb_Page", "#d4c3a3", "#8a7a5c", "#f5ebd6")
    m_smoke = S.make_emissive_mat("Nb_Smoke", "#e879f9", strength=2.6)
    S.create_box("Cover", (0, 0.04, 0), (0.64, 0.22, 0.78), m_cov, rot=(0, math.radians(-10), 0), bevel=0.03, ink=0.022, col=col)
    S.create_box("Pages", (0.04, -0.02, 0.04), (0.54, 0.18, 0.68), m_page, rot=(0, math.radians(-10), 0), bevel=0.015, ink=0.014, col=col)
    # Iconic Skull Clasp on cover!
    S.create_sphere("Skull", (0.02, -0.13, 0.04), (0.16, 0.11, 0.17), m_bone, ink=0.018, col=col)
    S.create_box("Jaw", (0.02, -0.12, -0.11), (0.14, 0.09, 0.10), m_bone, bevel=0.02, ink=0.014, col=col)
    for sx in (-0.06, 0.06):
        S.create_sphere(f"SkEye_{sx}", (0.02 + sx, -0.22, 0.04), (0.038, 0.03, 0.042), S.make_toon_mat("SkDark", "#111520"), ink=0.0, col=col)
    # Pink-purple spectral wisps rising from top!
    wisp = [(0.0, -0.04, 0.34, 0.9), (0.12, -0.04, 0.56, 0.75), (-0.04, -0.04, 0.76, 0.35)]
    S.create_curve_tube("SpectralWisp", wisp, 0.08, m_smoke, ink=0.0, col=col)


def build_sm_beaststaff(col):
    m_wood = S.make_toon_mat("Bs_Wood", "#3d282e", "#1c1014", "#6b4752")
    m_claw = S.make_toon_mat("Bs_Claw", "#2b1d24", "#120a0e", "#543a47")
    m_fire = S.make_emissive_mat("Bs_Fire", "#f97316", strength=3.0)
    m_core = S.make_emissive_mat("Bs_Core", "#fef08a", strength=3.2)
    # Twisted gnarled dark staff shaft
    shaft = [(-0.85, 0, -0.02, 0.8), (-0.20, 0, 0.04, 0.95), (0.45, 0, -0.03, 1.0), (0.95, 0, 0.0, 1.15)]
    S.create_curve_tube("GnarlShaft", shaft, 0.055, m_wood, ink=0.018, col=col)
    # Dragon-claw talons cradling blazing red-orange orb!
    for sgn in (-1, 1):
        claw = [(0.92, 0, 0, 0.9), (1.16, 0, sgn * 0.24, 0.85), (1.42, 0, sgn * 0.20, 0.55), (1.50, 0, sgn * 0.08, 0.18)]
        S.create_curve_tube(f"DragonClaw_{sgn}", claw, 0.06, m_claw, ink=0.018, col=col)
    S.create_sphere("FireOrbOut", (1.22, 0, 0), (0.20, 0.18, 0.20), m_fire, ink=0.0, col=col)
    S.create_sphere("FireOrbCore", (1.20, -0.06, 0), (0.11, 0.10, 0.11), m_core, ink=0.0, col=col)


def run_weapons():
    S.ensure_dirs()
    out = {}
    out["vg_sword"] = render_weapon_item("vg_sword", build_vg_sword, 256, 128, 2.35, 0.55, 0.0)
    out["vg_shield_blue"] = render_weapon_item("vg_shield_blue", build_vg_shield("blue"), 192, 224, 1.85, 0.0, -0.05)
    out["vg_shield_red"]  = render_weapon_item("vg_shield_red",  build_vg_shield("red"),  192, 224, 1.85, 0.0, -0.05)
    out["vg_spear"] = render_weapon_item("vg_spear", build_vg_spear, 320, 96, 3.10, 0.52, 0.0)
    out["vg_hammer"] = render_weapon_item("vg_hammer", build_vg_hammer, 256, 160, 2.30, 0.25, 0.0)

    out["mg_fire"] = render_weapon_item("mg_fire", build_mage_staff("fire"), 288, 128, 2.65, 0.35, 0.0, bloom=True)
    out["mg_ice"] = render_weapon_item("mg_ice", build_mage_staff("ice"), 288, 128, 2.65, 0.35, 0.0, bloom=True)
    out["mg_lightning"] = render_weapon_item("mg_lightning", build_mage_staff("lightning"), 288, 128, 2.65, 0.35, 0.0, bloom=True)

    out["ar_longbow"] = render_weapon_item("ar_longbow", build_archer_bow("longbow"), 160, 256, 2.10, 0.14, 0.0)
    out["ar_shortbow"] = render_weapon_item("ar_shortbow", build_archer_bow("shortbow"), 160, 224, 1.70, 0.14, 0.0)
    out["ar_crossbow"] = render_weapon_item("ar_crossbow", build_archer_bow("crossbow"), 224, 160, 1.75, 0.28, 0.0)

    out["cl_tome"] = render_weapon_item("cl_tome", build_cleric_tome, 192, 160, 1.45, 0.0, 0.06, bloom=True)

    out["as_dagger_blue"] = render_weapon_item("as_dagger_blue", build_as_dagger("blue"), 224, 112, 1.85, 0.32, 0.02, bloom=True)
    out["as_dagger_red"]  = render_weapon_item("as_dagger_red",  build_as_dagger("red"),  224, 112, 1.85, 0.32, 0.02, bloom=True)
    out["as_shuriken_blue"] = render_weapon_item("as_shuriken_blue", build_as_shuriken("blue"), 160, 160, 1.90, 0.0, 0.0, bloom=True)
    out["as_shuriken_red"]  = render_weapon_item("as_shuriken_red",  build_as_shuriken("red"),  160, 160, 1.90, 0.0, 0.0, bloom=True)
    out["as_katana_blue"] = render_weapon_item("as_katana_blue", build_as_katana("blue"), 320, 112, 2.75, 0.65, 0.08, bloom=True)
    out["as_katana_red"]  = render_weapon_item("as_katana_red",  build_as_katana("red"),  320, 112, 2.75, 0.65, 0.08, bloom=True)

    out["sm_runestone"] = render_weapon_item("sm_runestone", build_sm_runestone, 192, 192, 1.55, 0.0, 0.0, bloom=True)
    out["sm_necrobook"] = render_weapon_item("sm_necrobook", build_sm_necrobook, 192, 224, 1.65, 0.0, 0.16, bloom=True)
    out["sm_beaststaff"] = render_weapon_item("sm_beaststaff", build_sm_beaststaff, 288, 128, 2.75, 0.32, 0.0, bloom=True)

    blend_p = os.path.join(S.BLENDER_SRC, "heroes", "weapons_pack.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)
    return {"blend": blend_p, "count": len(out), "weapons": list(out.keys())}
