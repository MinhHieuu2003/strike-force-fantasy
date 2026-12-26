"""
Build & Render SFH 2023 Remastered Chibi 2D Spritesheets (7 Poses x 2 Teams) for:
  4. Cleric   (Nữ Tu Sĩ     - Tu six.jpg)
  5. Assassin (Sát Thủ      - Sát thủ.jpg -> unified SFH chibi proportions!)
  6. Summoner (Triệu Hồi Sư - Triệu hồi sư.jpg -> unified SFH chibi proportions!)
Saves .blend files to blender_src/heroes/{cls}.blend and 1792x256 RGBA spritesheets to public/assets/heroes/{cls}_{team}_sheet.png.
"""
import os
import math
import bpy
from mathutils import Vector, Euler
import sfh_common as S
from build_heroes_part1 import (
    POSES, CELL_SPACING, FOOT_Z,
    make_empty, build_chibi_limb_leg, build_chibi_arm, build_and_render_hero_class
)


# ==============================================================================
# 4. CLERIC (Nữ Tu Sĩ — Tu six.jpg, 100% 2-Team Faithful!)
# ==============================================================================
def build_cleric_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"CL_{team}_{pname}"

    # Reference-exact palette (Tu six.jpg)
    m_white = S.make_toon_mat(f"CL_White_{team}", "#f1f5f9" if is_blue else "#faf3e6", "#94a3b8" if is_blue else "#b8a993", "#ffffff")
    m_team = S.make_toon_mat(f"CL_Team_{team}", "#2563eb" if is_blue else "#b91c1c", "#1e3a8a" if is_blue else "#6e0f0f", "#60a5fa" if is_blue else "#ef4444")
    m_hair = S.make_toon_mat(f"CL_Hair_{team}", "#f5c542" if is_blue else "#7a1f32", "#b47814" if is_blue else "#450d1a", "#fef08a" if is_blue else "#b83b54")
    m_skin = S.make_toon_mat(f"CL_Skin_{team}", "#fde0c8", "#d9a282", "#fff5ec")
    m_eye = S.make_toon_mat(f"CL_Eye_{team}", "#0284c7" if is_blue else "#dc2626", "#0c4a6e" if is_blue else "#7f1d1d", "#7dd3fc" if is_blue else "#fca5a5")
    m_eye_w = S.make_emissive_mat(f"CL_EyeW_{team}", "#ffffff", strength=1.1)
    m_gold = S.make_toon_mat(f"CL_Gold_{team}", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_pack = S.make_toon_mat(f"CL_Pack_{team}", "#7c4e2a", "#4a2b12", "#a87042")
    m_scroll = S.make_toon_mat(f"CL_Scroll_{team}", "#f3e5c8", "#bfa984", "#fffaf0")
    m_boot = S.make_toon_mat(f"CL_Boot_{team}", "#5e3d28", "#331e11", "#8c6144")

    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.48), (0, 0, 0), parent=root, col=col)

    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.14, m_team, m_boot, m_white, hr, kr, col)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.14, m_team, m_boot, m_white, hl, kl, col)

    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch, 0), parent=pelvis, col=col)
    # Armored white-gold tunic + pleated battle skirt lined with Blue/Crimson!
    S.create_box(f"{pfx}_Chest", (0.0, 0.0, 0.25), (0.34, 0.38, 0.44), m_white, bevel=0.05, ink=0.022, col=col, parent=torso)
    # Pleated flared battle-skirt
    S.create_cyl(f"{pfx}_SkirtOut", (0.0, 0.0, -0.02), 0.31, 0.22, 0.24, m_white, segs=16, bevel=0.015, ink=0.020, col=col, parent=torso)
    S.create_cyl(f"{pfx}_SkirtIn", (0.0, 0.0, -0.06), 0.32, 0.24, 0.14, m_team, segs=16, ink=0.016, col=col, parent=torso)
    # Gold cross emblem on chest!
    S.create_box(f"{pfx}_CrossV", (0.18, 0.0, 0.27), (0.04, 0.045, 0.17), m_gold, bevel=0.006, ink=0.010, col=col, parent=torso)
    S.create_box(f"{pfx}_CrossH", (0.18, 0.0, 0.29), (0.04, 0.14, 0.045), m_gold, bevel=0.006, ink=0.010, col=col, parent=torso)
    S.create_box(f"{pfx}_Belt", (0.0, 0.0, 0.07), (0.37, 0.42, 0.08), m_pack, bevel=0.015, ink=0.015, col=col, parent=torso)
    S.create_box(f"{pfx}_Buckle", (0.19, 0.0, 0.07), (0.05, 0.09, 0.09), m_gold, bevel=0.01, ink=0.010, col=col, parent=torso)

    # Iconic Brown Leather Reliquary Backpack + White Pouch + Rolled Cream Parchment Scroll + Cross Badge + Fluttering Ribbon!
    bp = make_empty(f"{pfx}_Pack", (-0.28, 0.0, 0.24), (0, math.radians(-8), 0), parent=torso, col=col)
    S.create_box(f"{pfx}_PackBody", (0.0, 0.0, 0.0), (0.26, 0.36, 0.42), m_pack, bevel=0.045, ink=0.022, col=col, parent=bp)
    S.create_box(f"{pfx}_PackPouch", (-0.11, 0.0, -0.05), (0.10, 0.24, 0.22), m_white, bevel=0.025, ink=0.016, col=col, parent=bp)
    S.create_box(f"{pfx}_PackCrossV", (-0.16, 0.0, -0.05), (0.03, 0.04, 0.13), m_team, bevel=0.005, ink=0.0, col=col, parent=bp)
    S.create_box(f"{pfx}_PackCrossH", (-0.16, 0.0, -0.05), (0.03, 0.12, 0.04), m_team, bevel=0.005, ink=0.0, col=col, parent=bp)
    # Rolled cream parchment scroll resting horizontally across top of backpack!
    S.create_cyl(f"{pfx}_Scroll", (0.0, 0.0, 0.25), 0.085, 0.085, 0.42, m_scroll, rot=(math.radians(90), 0, 0), segs=14, bevel=0.012, ink=0.018, col=col, parent=bp)
    for dy_s in (-0.12, 0.12):
        S.create_torus(f"{pfx}_ScrollStrap_{dy_s:.1f}", (0.0, dy_s, 0.25), 0.088, 0.016, m_pack, rot=(math.radians(90), 0, 0), maj_seg=12, min_seg=6, ink=0.008, col=col, parent=bp)
    # Fluttering sculpted silk team ribbon trailing smoothly from pack!
    rib_poly = [
        (-0.08, 0.06),
        (-0.24 - sway * 0.25, 0.02),
        (-0.44 - sway * 0.65, -0.06),
        (-0.52 - sway * 0.78, -0.14),
        (-0.36 - sway * 0.55, -0.15),
        (-0.18 - sway * 0.22, -0.04),
        (-0.06, -0.02),
    ]
    S.create_extruded_poly(f"{pfx}_PackRibbon", rib_poly, 0.06, (0, -0.12, 0), m_team, bevel=0.008, ink=0.014, col=col, parent=bp)

    # Arms w/ white-gold holy pauldrons
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.23, m_white, m_skin, m_white, ab, col, pauldron_accent=m_gold)
    build_chibi_arm(f"{pfx}_ArmF", torso, -0.23, m_white, m_skin, m_white, af, col, pauldron_accent=m_gold)

    # Head: Open White-Gold Hood Lined Blue/Crimson + Expressive Anime-Chibi Eyes + Bangs & Swinging Ponytail!
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.54), (0, -t_pitch * 0.35, 0), parent=torso, col=col)
    # Cute Chibi Face cleanly forward inside open hood!
    S.create_sphere(f"{pfx}_Face", (0.09, 0.0, 0.21), (0.23, 0.23, 0.23), m_skin, segs=18, rings=12, ink=0.022, col=col, parent=head)
    # Big Expressive Chibi Eyes (Blue / Ruby) + crisp white glint!
    for sgn in (-1, 1):
        S.create_sphere(f"{pfx}_Eye_{sgn}", (0.28, sgn * 0.082, 0.20), (0.038, 0.050, 0.065), m_eye, segs=12, rings=8, ink=0.012, col=col, parent=head)
        S.create_sphere(f"{pfx}_EyeHi_{sgn}", (0.31, sgn * 0.070, 0.225), (0.016, 0.020, 0.022), m_eye_w, segs=8, rings=6, ink=0.0, col=col, parent=head)
    # Swept Hair Bangs nestled cleanly INSIDE hood front opening!
    S.create_sphere(f"{pfx}_BangsTop", (0.10, 0.0, 0.33), (0.22, 0.23, 0.12), m_hair, segs=16, rings=10, ink=0.016, col=col, parent=head)
    for idx, (bx, by, br) in enumerate([(0.24, -0.10, -24), (0.27, 0.0, 0), (0.24, 0.10, 24)]):
        S.create_cyl(f"{pfx}_Bang_{idx}", (bx, by, 0.29), 0.048, 0.008, 0.14, m_hair, rot=(math.radians(br), math.radians(18), 0), segs=8, ink=0.012, col=col, parent=head)

    # Open White-Gold Hood framing the face cleanly from behind!
    S.create_sphere(f"{pfx}_HoodIn", (-0.01, 0.0, 0.24), (0.28, 0.285, 0.28), m_team, segs=18, rings=12, ink=0.016, col=col, parent=head)
    S.create_sphere(f"{pfx}_HoodOut", (-0.07, 0.0, 0.25), (0.31, 0.31, 0.31), m_white, segs=18, rings=12, ink=0.024, col=col, parent=head)
    S.create_torus(f"{pfx}_HoodGoldRim", (0.06, 0.0, 0.24), 0.265, 0.024, m_gold, rot=(0, math.radians(78), 0), maj_seg=20, min_seg=8, ink=0.012, col=col, parent=head)

    # Swinging High Blonde / Burgundy Ponytail + Team Ribbon Tie emerging out the back of hood!
    S.create_sphere(f"{pfx}_PonyTie", (-0.29, 0.0, 0.42), (0.075, 0.09, 0.075), m_team, segs=10, rings=8, ink=0.014, col=col, parent=head)
    pony_pts = [
        (-0.28, 0.0, 0.44, 0.78),
        (-0.44 - sway * 0.25, 0.0, 0.50, 1.15),
        (-0.62 - sway * 0.65, 0.0, 0.40, 0.85),
        (-0.74 - sway * 0.90, 0.0, 0.28, 0.25),
    ]
    S.create_curve_tube(f"{pfx}_Ponytail", pony_pts, 0.105, m_hair, ink=0.020, col=col, parent=head)
    return root


# ==============================================================================
# 5. ASSASSIN (Sát Thủ — Sát thủ.jpg -> Unified SFH Chibi Proportions!)
# ==============================================================================
def build_assassin_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"AS_{team}_{pname}"

    # Reference-exact palette (Sát thủ.jpg)
    m_suit = S.make_toon_mat(f"AS_Suit_{team}", "#1e293b" if is_blue else "#2b211e", "#0c121f" if is_blue else "#140e0c", "#3b4b66" if is_blue else "#4d3c37")
    m_scarf = S.make_toon_mat(f"AS_Scarf_{team}", "#2563eb" if is_blue else "#dc2626", "#14358c" if is_blue else "#7f1d1d", "#60a5fa" if is_blue else "#f87171")
    m_armor = S.make_toon_mat(f"AS_Armor_{team}", "#cbd5e1" if is_blue else "#1f2430", "#64748b" if is_blue else "#0d1017", "#f8fafc" if is_blue else "#475569", spec=True)
    m_trim = S.make_toon_mat(f"AS_Trim_{team}", "#94a3b8" if is_blue else "#eab308", "#475569" if is_blue else "#9a6700", "#e2e8f0" if is_blue else "#fef08a", spec=True)
    m_skin = S.make_toon_mat(f"AS_Skin_{team}", "#f6d2b8", "#c99272", "#ffeadb")
    m_hair = S.make_toon_mat(f"AS_Hair_{team}", "#1a202e" if is_blue else "#2b1d1c", "#0b0e17" if is_blue else "#140c0b", "#38445c" if is_blue else "#543b38")
    m_wrap = S.make_toon_mat(f"AS_Wrap_{team}", "#e2d9c8" if is_blue else "#4a2424", "#a89d88" if is_blue else "#261010", "#faf5eb" if is_blue else "#753b3b")
    m_eye = S.make_emissive_mat(f"AS_Eye_{team}", "#38bdf8" if is_blue else "#fb923c", strength=2.8)
    m_oni_red = S.make_toon_mat(f"AS_Oni_{team}", "#991b1b", "#450a0a", "#ef4444")
    m_gold = S.make_toon_mat(f"AS_Gold_{team}", "#eab308", "#9a6700", "#fef08a", spec=True)

    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.48), (0, 0, 0), parent=root, col=col)

    # Agile Shinobi Legs w/ wrapped team shin bindings!
    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.14, m_suit, m_suit, m_scarf, hr, kr, col)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.14, m_suit, m_suit, m_scarf, hl, kl, col)

    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch + 0.06, 0), parent=pelvis, col=col)
    # Cross-wrapped Shinobi Vest
    S.create_box(f"{pfx}_Chest", (0.0, 0.0, 0.24), (0.33, 0.38, 0.44), m_suit, bevel=0.05, ink=0.022, col=col, parent=torso)
    # Silk Waist Sash + Trailing Front Sash Tails + Holstered Kunai at Waist!
    S.create_box(f"{pfx}_Sash", (0.0, 0.0, 0.04), (0.37, 0.43, 0.11), m_scarf, bevel=0.025, ink=0.018, col=col, parent=torso)
    S.create_extruded_poly(f"{pfx}_SashTail", [(0.0, 0.0), (0.11, 0.0), (0.16, -0.26), (0.04, -0.32)], 0.10, (0.12, -0.06, 0.02), m_scarf, bevel=0.008, ink=0.014, col=col, parent=torso)
    # 2 Kunai hilts tucked at hip belt!
    for k_i, kx in enumerate((-0.02, 0.07)):
        S.create_cyl(f"{pfx}_HipKunai_{k_i}", (kx, -0.23, -0.06), 0.016, 0.042, 0.18, m_armor, rot=(0, math.radians(24), 0), segs=6, ink=0.010, col=col, parent=torso)
    # Katana Scabbard angled cleanly behind hip
    S.create_cyl(f"{pfx}_Scabbard", (-0.18, 0.10, -0.02), 0.036, 0.032, 0.78, m_suit, rot=(0, math.radians(74), 0), segs=10, ink=0.016, col=col, parent=torso)
    S.create_box(f"{pfx}_ScabTip", (-0.54, 0.10, -0.12), (0.06, 0.05, 0.05), m_trim, bevel=0.008, ink=0.010, col=col, parent=torso)

    # Iconic Flowing 2-Tail Silk Scarf around Neck!
    S.create_torus(f"{pfx}_NeckScarf", (0.0, 0.0, 0.45), 0.21, 0.072, m_scarf, maj_seg=18, min_seg=10, ink=0.018, col=col, parent=torso)
    sc1 = [(-0.15, 0.04, 0.45, 0.85), (-0.42 - sway * 0.45, 0.06, 0.56, 1.0), (-0.72 - sway * 0.95, 0.08, 0.48, 0.55), (-0.86 - sway * 1.15, 0.08, 0.55, 0.18)]
    sc2 = [(-0.15, -0.06, 0.42, 0.80), (-0.38 - sway * 0.35, -0.08, 0.32, 0.95), (-0.64 - sway * 0.80, -0.10, 0.24, 0.50), (-0.78 - sway * 1.00, -0.10, 0.16, 0.15)]
    S.create_curve_tube(f"{pfx}_ScarfTail1", sc1, 0.068, m_scarf, ink=0.016, col=col, parent=torso)
    S.create_curve_tube(f"{pfx}_ScarfTail2", sc2, 0.058, m_scarf, ink=0.016, col=col, parent=torso)

    # Arms w/ Layered Samurai/Shinobi Pauldrons (Silver Steel for Blue, Black-Gold for Red!) & Wrist Bandages!
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.23, m_suit, m_suit, m_armor, ab, col, wrap_mat=m_wrap)
    sh_f = build_chibi_arm(f"{pfx}_ArmF", torso, -0.23, m_suit, m_suit, m_armor, af, col, wrap_mat=m_wrap)
    # 3 tiered layered samurai shoulder plates!
    for tier in range(3):
        S.create_box(f"{pfx}_Plate_{tier}", (0.0, -0.09 - tier * 0.02, 0.06 - tier * 0.075), (0.24, 0.08, 0.055), m_armor, rot=(math.radians(22), 0, 0), bevel=0.012, ink=0.014, col=col, parent=sh_f)
        S.create_box(f"{pfx}_PlateTrim_{tier}", (0.0, -0.11 - tier * 0.02, 0.04 - tier * 0.075), (0.245, 0.04, 0.02), m_trim, rot=(math.radians(22), 0, 0), bevel=0.004, ink=0.0, col=col, parent=sh_f)

    # Chibi Head: Spiky High Ponytail + Metal Forehead Headband + Crescent Half-Mask (Blue) OR Fanged Oni Mask (Red)!
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.54), (0, -t_pitch * 0.4, 0), parent=torso, col=col)
    S.create_sphere(f"{pfx}_Face", (0.02, 0.0, 0.22), (0.25, 0.24, 0.24), m_skin, segs=18, rings=12, ink=0.022, col=col, parent=head)
    # Spiky Shinobi Hair Cap + Metal Forehead Protector!
    S.create_sphere(f"{pfx}_HairCap", (-0.02, 0.0, 0.28), (0.27, 0.265, 0.24), m_hair, segs=16, rings=12, ink=0.022, col=col, parent=head)
    S.create_box(f"{pfx}_Headband", (0.0, 0.0, 0.35), (0.50, 0.50, 0.085), m_suit, bevel=0.015, ink=0.014, col=col, parent=head)
    S.create_box(f"{pfx}_HeadPlate", (0.25, 0.0, 0.35), (0.05, 0.24, 0.09), m_armor, bevel=0.012, ink=0.014, col=col, parent=head)
    # Spiky High Shinobi Ponytail (3 sharp flared spikes!)
    for idx, (pz, pr) in enumerate([(0.64, -34), (0.58, -58), (0.50, -82)]):
        S.create_cyl(f"{pfx}_PonySpike_{idx}", (-0.28 - idx * 0.06, 0.0, pz), 0.085, 0.012, 0.36, m_hair, rot=(0, math.radians(pr - sway * 20), 0), segs=8, ink=0.018, col=col, parent=head)
    S.create_sphere(f"{pfx}_PonyBand", (-0.18, 0.0, 0.48), (0.065, 0.08, 0.065), m_scarf, segs=10, rings=8, ink=0.012, col=col, parent=head)

    if is_blue:
        # Blue Team: Sleek Half-Face Shinobi Mask inlaid with Glowing Cyan Crescent!
        S.create_sphere(f"{pfx}_HalfMask", (0.08, 0.0, 0.14), (0.23, 0.235, 0.15), m_suit, segs=16, rings=10, ink=0.018, col=col, parent=head)
        S.create_torus(f"{pfx}_Crescent", (0.265, -0.02, 0.14), 0.055, 0.014, m_eye, rot=(0, math.radians(82), 0), maj_seg=14, min_seg=6, ink=0.0, col=col, parent=head)
    else:
        # Red Team: Fierce Red-Gold Fanged Oni Demon Mask!
        S.create_sphere(f"{pfx}_OniMask", (0.08, 0.0, 0.17), (0.24, 0.24, 0.19), m_oni_red, segs=16, rings=10, ink=0.020, col=col, parent=head)
        S.create_box(f"{pfx}_OniBrow", (0.24, 0.0, 0.29), (0.06, 0.28, 0.05), m_gold, bevel=0.01, ink=0.012, col=col, parent=head)
        for sgn in (-1, 1):
            S.create_cyl(f"{pfx}_OniFang_{sgn}", (0.26, sgn * 0.08, 0.10), 0.024, 0.004, 0.10, m_gold, rot=(0, math.radians(16), 0), segs=6, ink=0.010, col=col, parent=head)
            S.create_cyl(f"{pfx}_OniHorn_{sgn}", (0.16, sgn * 0.14, 0.35), 0.032, 0.005, 0.12, m_gold, rot=(sgn * math.radians(24), math.radians(22), 0), segs=6, ink=0.012, col=col, parent=head)

    # Fierce Glowing Eyes (Cyan / Fiery Orange-Red)
    for sgn in (-1, 1):
        S.create_sphere(f"{pfx}_Eye_{sgn}", (0.245, sgn * 0.085, 0.25), (0.045, 0.06, 0.036), m_eye, rot=(0, 0, sgn * math.radians(14)), segs=10, rings=8, ink=0.0, col=col, parent=head)
    return root


# ==============================================================================
# 6. SUMMONER (Triệu Hồi Sư — Triệu hồi sư.jpg -> Unified SFH Chibi Proportions!)
#    Blue = Ice Saint (Thánh Nữ Băng) | Red = Gothic Doll (Búp Bê Gothic)
# ==============================================================================
def build_summoner_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"SM_{team}_{pname}"

    # Reference-exact dual-identity palette (Triệu hồi sư.jpg)
    m_dress = S.make_toon_mat(f"SM_Dress_{team}", "#eef6ff" if is_blue else "#1a1822", "#9ec0de" if is_blue else "#09080d", "#ffffff" if is_blue else "#373347")
    m_accent = S.make_toon_mat(f"SM_Accent_{team}", "#38bdf8" if is_blue else "#6b21a8", "#0369a1" if is_blue else "#3b0764", "#bae6fd" if is_blue else "#a855f7")
    m_veil = S.make_toon_mat(f"SM_Veil_{team}", "#e0f2fe" if is_blue else "#1e1b29", "#93c5fd" if is_blue else "#0a0910", "#ffffff" if is_blue else "#3b3452", alpha=0.66)
    m_hair = S.make_toon_mat(f"SM_Hair_{team}", "#e2e8f0", "#94a3b8", "#ffffff")
    m_skin = S.make_toon_mat(f"SM_Skin_{team}", "#fde7d8", "#d4a992", "#fff7f2")
    m_gold = S.make_toon_mat(f"SM_Gold_{team}", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_eye = S.make_emissive_mat(f"SM_Eye_{team}", "#38bdf8" if is_blue else "#ef4444", strength=2.2)
    m_halo = S.make_emissive_mat(f"SM_Halo_{team}", "#38bdf8" if is_blue else "#f43f5e", strength=2.4)
    m_pouch = S.make_toon_mat(f"SM_Pouch_{team}", "#2563eb", "#17378a", "#60a5fa")

    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.46), (0, 0, 0), parent=root, col=col)

    # Bare feet w/ glowing rune anklet!
    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.12, m_dress, m_skin, None, hr * 0.65, kr * 0.65, col, bare_foot=True, rune_mat=m_halo)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.12, m_dress, m_skin, None, hl * 0.65, kl * 0.65, col, bare_foot=True, rune_mat=m_halo)

    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch * 0.75, 0), parent=pelvis, col=col)
    # Victorian Tiered Chibi Gown (White-Blue Ice Saint vs Tiered Black w/ Purple Lace Trim!)
    S.create_cyl(f"{pfx}_Bodice", (0.0, 0.0, 0.25), 0.20, 0.17, 0.40, m_dress, segs=16, bevel=0.015, ink=0.022, col=col, parent=torso)
    S.create_cyl(f"{pfx}_SkirtTop", (0.0, 0.0, 0.02), 0.34, 0.20, 0.28, m_dress, segs=18, bevel=0.015, ink=0.020, col=col, parent=torso)
    S.create_cyl(f"{pfx}_SkirtHem", (0.0, 0.0, -0.18), 0.44, 0.34, 0.24, m_dress, segs=20, bevel=0.015, ink=0.022, col=col, parent=torso)
    # Colored hem lace trim (Cyan/Gold for Blue, Deep Purple Lace for Red!)
    S.create_torus(f"{pfx}_HemTrim", (0.0, 0.0, -0.29), 0.43, 0.036, m_accent, maj_seg=22, min_seg=8, ink=0.014, col=col, parent=torso)

    if is_blue:
        # Blue Ice Saint: Cluster of Golden Flower Medallions on chest + Chained Mini Gold-Trimmed Spellbook Pouch at Hip!
        for idx, (my, mz) in enumerate([(-0.07, 0.34), (0.07, 0.34), (0.0, 0.26), (-0.05, 0.19)]):
            S.create_sphere(f"{pfx}_FlowerMed_{idx}", (0.19, my, mz), (0.032, 0.045, 0.045), m_gold, segs=10, rings=8, ink=0.010, col=col, parent=torso)
        # Chained Mini Spellbook Pouch at side hip!
        S.create_box(f"{pfx}_HipBook", (0.12, -0.29, -0.02), (0.15, 0.07, 0.17), m_pouch, rot=(math.radians(12), 0, 0), bevel=0.014, ink=0.016, col=col, parent=torso)
        S.create_box(f"{pfx}_HipBookTrim", (0.13, -0.32, -0.02), (0.11, 0.03, 0.12), m_gold, rot=(math.radians(12), 0, 0), bevel=0.008, ink=0.0, col=col, parent=torso)
    else:
        # Red Gothic Doll: Black ruffled Victorian bodice lace + deep purple waist ruffle!
        S.create_torus(f"{pfx}_GothRuffle", (0.0, 0.0, 0.08), 0.26, 0.042, m_accent, maj_seg=18, min_seg=8, ink=0.014, col=col, parent=torso)
        S.create_box(f"{pfx}_GothLace", (0.18, 0.0, 0.26), (0.04, 0.12, 0.28), m_accent, bevel=0.008, ink=0.010, col=col, parent=torso)

    # Arms (graceful puffed sleeves + bare/wrapped hands)
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.22, m_dress, m_skin, m_dress, ab, col)
    build_chibi_arm(f"{pfx}_ArmF", torso, -0.22, m_dress, m_skin, m_dress, af, col)

    # Head: Long Silver Hair + 2 Front Chest Braids + Crystal Flower Crown (Blue) / Victorian Lace Bonnet (Red) + Translucent Veil!
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.50), (0, -t_pitch * 0.3, 0), parent=torso, col=col)
    S.create_sphere(f"{pfx}_Face", (0.08, 0.0, 0.21), (0.23, 0.23, 0.23), m_skin, segs=18, rings=12, ink=0.022, col=col, parent=head)
    # Expressive Glowing Eyes
    for sgn in (-1, 1):
        S.create_sphere(f"{pfx}_Eye_{sgn}", (0.28, sgn * 0.082, 0.21), (0.036, 0.048, 0.060), m_eye, segs=12, rings=8, ink=0.010, col=col, parent=head)

    # Long Flowing Silver Hair Cap + Sculpted Flowing Back Curtain + 2 Signature Front Braids draping over chest!
    S.create_sphere(f"{pfx}_HairCrown", (-0.01, 0.0, 0.29), (0.265, 0.265, 0.22), m_hair, segs=18, rings=12, ink=0.022, col=col, parent=head)
    hair_poly = [
        (-0.10, 0.32),
        (-0.24 - sway * 0.22, 0.14),
        (-0.42 - sway * 0.60, -0.24),
        (-0.46 - sway * 0.72, -0.44),
        (-0.26 - sway * 0.42, -0.40),
        (-0.14 - sway * 0.18, -0.08),
        (-0.04, 0.22),
    ]
    S.create_extruded_poly(f"{pfx}_SilverHairBack", hair_poly, 0.32, (0, 0.02, 0), m_hair, bevel=0.018, ink=0.020, col=col, parent=head)
    # 2 Iconic Front Silver Braids draping down front shoulders!
    for sgn in (-1, 1):
        br_pts = [
            (0.14, sgn * 0.16, 0.22, 0.9),
            (0.19, sgn * 0.18, 0.00, 0.85),
            (0.20, sgn * 0.16, -0.24, 0.72),
            (0.18, sgn * 0.15, -0.40, 0.38),
        ]
        S.create_curve_tube(f"{pfx}_FrontBraid_{sgn}", br_pts, 0.038, m_hair, ink=0.014, col=col, parent=head)

    if is_blue:
        # Blue: Icy Cyan Crystal Flower Crown!
        S.create_torus(f"{pfx}_CrownBase", (0.02, 0.0, 0.42), 0.25, 0.032, m_accent, maj_seg=20, min_seg=8, ink=0.012, col=col, parent=head)
        for ang_deg in range(-75, 90, 30):
            a = math.radians(ang_deg)
            S.create_cyl(f"{pfx}_CrownCrys_{ang_deg}", (0.02 + math.cos(a) * 0.25, math.sin(a) * 0.25, 0.49), 0.036, 0.004, 0.14, m_accent, segs=5, ink=0.010, col=col, parent=head)
    else:
        # Red: Black Victorian Lace Bonnet framing pale face cleanly!
        S.create_torus(f"{pfx}_BonnetFrill", (0.02, 0.0, 0.28), 0.285, 0.052, m_dress, rot=(0, math.radians(74), 0), maj_seg=22, min_seg=10, ink=0.018, col=col, parent=head)
        S.create_sphere(f"{pfx}_BonnetCap", (-0.09, 0.0, 0.31), (0.28, 0.285, 0.26), m_dress, segs=16, rings=10, ink=0.020, col=col, parent=head)

    # Translucent Flowing Sculpted Veil cascading cleanly behind head & shoulders!
    veil_poly = [
        (-0.08, 0.44),
        (-0.34 - sway * 0.35, 0.22),
        (-0.62 - sway * 0.80, -0.22),
        (-0.68 - sway * 0.95, -0.46),
        (-0.44 - sway * 0.62, -0.42),
        (-0.22 - sway * 0.25, -0.02),
        (-0.04, 0.32),
    ]
    S.create_extruded_poly(f"{pfx}_Veil", veil_poly, 0.38, (0, 0.05, 0), m_veil, bevel=0.015, ink=0.0, col=col, parent=head)

    # Subtle Rotating Rune Halo Ring behind head (paired with live rotating VFX ring in characters2d.js!)
    S.create_torus(f"{pfx}_HaloRing", (-0.18, 0.14, 0.32), 0.42, 0.020, m_halo, rot=(math.radians(90), 0, math.radians(-18)), maj_seg=28, min_seg=6, ink=0.0, col=col, parent=head)
    return root


def run_part2():
    S.ensure_dirs()
    res = []
    res.append(build_and_render_hero_class("cleric", build_cleric_pose))
    res.append(build_and_render_hero_class("assassin", build_assassin_pose))
    res.append(build_and_render_hero_class("summoner", build_summoner_pose))
    return res
