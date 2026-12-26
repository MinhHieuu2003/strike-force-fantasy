"""
Build & Render SFH 2023 Remastered Chibi 2D Spritesheets (7 Poses x 2 Teams) for:
  1. Vanguard (Tiên Phong - Tiên phong.jpg)
  2. Mage     (Pháp Sư    - Pháp sư.jpg)
  3. Archer   (Cung Thủ   - Cung thủ.jpg)
Saves .blend files to blender_src/heroes/{cls}.blend and 1792x256 RGBA spritesheets to public/assets/heroes/{cls}_{team}_sheet.png.
"""
import os
import math
import bpy
from mathutils import Vector, Euler
import sfh_common as S

# 7 Standard SFH Poses (0..6): idle, run_a, run_b, jump, crouch, attack, cast
POSES = [
    # name, z_off, torso_pitch, hip_rot_l, hip_rot_r, knee_l, knee_r, arm_b_pitch, arm_f_pitch, cape_sway
    ("idle",   0.00,  0.05,  0.14, -0.14,  0.12,  0.10,  0.22, -0.25, 0.00),
    ("run_a",  0.05,  0.20,  0.62, -0.58,  0.35,  0.55, -0.55,  0.48, 0.38),
    ("run_b",  0.07,  0.22, -0.56,  0.64,  0.52,  0.32,  0.52, -0.50, 0.44),
    ("jump",   0.14,  0.12,  0.72, -0.35,  0.88,  0.28, -0.45, -0.65, 0.30),
    ("crouch",-0.10,  0.22,  0.58, -0.32,  0.62,  0.58,  0.35, -0.35, 0.12),
    ("attack", 0.01,  0.24,  0.34, -0.36,  0.22,  0.18, -0.35, -0.55, 0.26),
    ("cast",   0.12, -0.10,  0.16, -0.20,  0.18,  0.22, -0.95, -1.05, 0.42),
]

CELL_SPACING = 2.40  # Each of 7 frames is 2.40m x 2.40m -> 16.80m x 2.40m strip (1792 x 256 px!)
FOOT_Z = 0.28        # 11.7% bottom margin inside cell so boots/shadows never clip


def make_empty(name, loc, rot=(0, 0, 0), parent=None, col=None):
    e = bpy.data.objects.new(name, None)
    e.location = Vector(loc)
    e.rotation_euler = Euler(rot, 'XYZ')
    S.link_to_col(e, col)
    if parent:
        e.parent = parent
    return e


def build_chibi_limb_leg(prefix, hip_parent, side_y, upper_mat, boot_mat, knee_mat, hip_pitch, knee_bend, col, bare_foot=False, rune_mat=None):
    """Articulated Chibi SFH leg: thigh + knee pad + greave/boot!"""
    hip = make_empty(f"{prefix}_Hip", (0.0, side_y, 0.0), (0.0, hip_pitch, 0.0), parent=hip_parent, col=col)
    # Thigh
    S.create_cyl(f"{prefix}_Thigh", (0.0, 0.0, -0.13), 0.105, 0.12, 0.24, upper_mat, segs=14, ink=0.020, col=col, parent=hip)
    # Knee pivot
    knee = make_empty(f"{prefix}_Knee", (0.0, 0.0, -0.24), (0.0, knee_bend, 0.0), parent=hip, col=col)
    if knee_mat is not None:
        S.create_sphere(f"{prefix}_KneePad", (0.07, 0.0, 0.0), (0.085, 0.085, 0.085), knee_mat, segs=12, rings=10, ink=0.018, col=col, parent=knee)
    # Lower shin / boot
    S.create_cyl(f"{prefix}_Shin", (0.0, 0.0, -0.12), 0.095, 0.105, 0.22, boot_mat, segs=14, ink=0.020, col=col, parent=knee)
    if bare_foot:
        S.create_sphere(f"{prefix}_Foot", (0.05, 0.0, -0.23), (0.12, 0.08, 0.06), boot_mat, segs=12, rings=8, ink=0.016, col=col, parent=knee)
        if rune_mat:
            S.create_torus(f"{prefix}_Anklet", (0.0, 0.0, -0.18), 0.115, 0.014, rune_mat, maj_seg=16, min_seg=6, ink=0.0, col=col, parent=knee)
    else:
        S.create_box(f"{prefix}_Boot", (0.07, 0.0, -0.23), (0.26, 0.17, 0.13), boot_mat, bevel=0.035, ink=0.020, col=col, parent=knee)
    return hip


def build_chibi_arm(prefix, torso_parent, side_y, sleeve_mat, glove_mat, pauldron_mat, arm_pitch, col, pauldron_accent=None, wrap_mat=None):
    sh = make_empty(f"{prefix}_Shoulder", (0.02, side_y, 0.42), (0.0, arm_pitch, 0.0), parent=torso_parent, col=col)
    if pauldron_mat is not None:
        S.create_sphere(f"{prefix}_Pauldron", (0.0, side_y * 0.15, 0.02), (0.15, 0.16, 0.14), pauldron_mat, segs=14, rings=10, ink=0.020, col=col, parent=sh)
        if pauldron_accent is not None:
            S.create_box(f"{prefix}_PauldronTrim", (0.03, side_y * 0.48, 0.02), (0.09, 0.05, 0.09), pauldron_accent, rot=(0, math.radians(45), 0), bevel=0.01, ink=0.0, col=col, parent=sh)
    S.create_cyl(f"{prefix}_UpperArm", (0.02, 0.0, -0.12), 0.085, 0.095, 0.22, sleeve_mat, segs=12, ink=0.018, col=col, parent=sh)
    if wrap_mat is not None:
        S.create_cyl(f"{prefix}_Wrap", (0.06, 0.0, -0.22), 0.092, 0.092, 0.12, wrap_mat, rot=(0, math.radians(-22), 0), segs=12, ink=0.015, col=col, parent=sh)
    S.create_sphere(f"{prefix}_Hand", (0.11, 0.0, -0.28), (0.095, 0.09, 0.09), glove_mat, segs=12, rings=8, ink=0.018, col=col, parent=sh)
    return sh


# ==============================================================================
# 1. VANGUARD (Tiên Phong — Tiên phong.jpg)
# ==============================================================================
def build_vanguard_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"VG_{team}_{pname}"

    # Reference-exact palette (Tiên phong.jpg)
    m_steel = S.make_toon_mat(f"VG_Steel_{team}", "#9aa7b8", "#515f73", "#dce6f2", spec=True)
    m_steel_dk = S.make_toon_mat(f"VG_SteelDk_{team}", "#596578", "#30394a", "#8593a8", spec=True)
    m_team = S.make_toon_mat(f"VG_Team_{team}", "#2563eb" if is_blue else "#dc2626", "#17378a" if is_blue else "#7f1d1d", "#60a5fa" if is_blue else "#f87171")
    m_cape = S.make_toon_mat(f"VG_Cape_{team}", "#1e40af" if is_blue else "#991b1b", "#112466" if is_blue else "#5c1111", "#3b82f6" if is_blue else "#dc2626")
    m_gold = S.make_toon_mat(f"VG_Gold_{team}", "#eab308", "#9a6700", "#fef08a", spec=True)
    m_leather = S.make_toon_mat(f"VG_Leather_{team}", "#6b4423", "#3d2410", "#9c6a3d")
    m_visor = S.make_toon_mat(f"VG_Visor_{team}", "#141926", "#090c14", "#283148")
    m_rune = S.make_emissive_mat(f"VG_Rune_{team}", "#38bdf8" if is_blue else "#fb923c", strength=2.3)

    # 3/4 side hero root facing +X, angled -34 deg toward camera (-Y) for crisp chest, face & pauldron read!
    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.50), (0, 0, 0), parent=root, col=col)

    # Legs (Steel greaves + round steel knee pads!)
    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.15, m_steel_dk, m_steel, m_steel, hr, kr, col)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.15, m_steel_dk, m_steel, m_steel, hl, kl, col)

    # Torso
    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch, 0), parent=pelvis, col=col)
    # Armored chestplate
    S.create_box(f"{pfx}_Chest", (0.0, 0.0, 0.25), (0.38, 0.44, 0.48), m_steel, bevel=0.06, ink=0.022, col=col, parent=torso)
    # Blue/Red chest tabard w/ gold trim hanging over front!
    S.create_box(f"{pfx}_TabardTop", (0.17, 0.0, 0.26), (0.10, 0.30, 0.42), m_team, bevel=0.02, ink=0.016, col=col, parent=torso)
    S.create_box(f"{pfx}_TabardTrimL", (0.19, -0.145, 0.26), (0.08, 0.035, 0.42), m_gold, bevel=0.008, ink=0.0, col=col, parent=torso)
    S.create_box(f"{pfx}_TabardTrimR", (0.19,  0.145, 0.26), (0.08, 0.035, 0.42), m_gold, bevel=0.008, ink=0.0, col=col, parent=torso)
    # Hanging lower front tabard flap
    S.create_extruded_poly(f"{pfx}_TabardFlap", [(0.0, 0.0), (0.14, 0.0), (0.18, -0.24), (0.06, -0.32), (-0.02, -0.24)], 0.22, (0.12, 0.0, 0.02), m_team, bevel=0.01, ink=0.016, col=col, parent=torso)
    # Leather belt + Gold rectangular buckle
    S.create_box(f"{pfx}_Belt", (0.0, 0.0, 0.04), (0.42, 0.48, 0.10), m_leather, bevel=0.02, ink=0.018, col=col, parent=torso)
    S.create_box(f"{pfx}_Buckle", (0.20, 0.0, 0.04), (0.08, 0.13, 0.12), m_gold, bevel=0.015, ink=0.014, col=col, parent=torso)
    # Armored hip faulds (side steel tassets)
    S.create_box(f"{pfx}_TassetF", (0.0, -0.23, -0.05), (0.28, 0.08, 0.20), m_steel, rot=(math.radians(15), 0, 0), bevel=0.02, ink=0.016, col=col, parent=torso)
    S.create_box(f"{pfx}_TassetB", (0.0,  0.23, -0.05), (0.28, 0.08, 0.20), m_steel, rot=(math.radians(-15), 0, 0), bevel=0.02, ink=0.016, col=col, parent=torso)

    # Sleek Sculpted Flowing Comic Cape behind torso (flat cloth silhouette, zero tube bulge!)
    cape_poly = [
        (-0.14, 0.44),
        (-0.24 - sway * 0.25, 0.34),
        (-0.44 - sway * 0.72, 0.02),
        (-0.52 - sway * 0.92, -0.22),
        (-0.34 - sway * 0.65, -0.24),
        (-0.22 - sway * 0.35, 0.06),
        (-0.10, 0.34),
    ]
    S.create_extruded_poly(f"{pfx}_Cape", cape_poly, 0.26, (0, 0.02, 0), m_cape, bevel=0.015, ink=0.020, col=col, parent=torso)

    # Back Arm & Front Arm (Rounded steel pauldrons w/ glowing cyan runes + gold rim!)
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.26, m_steel_dk, m_steel, m_steel, ab, col, pauldron_accent=m_rune)
    # Front shoulder pauldron stays on body; glowing cyan diamond rune clearly facing camera!
    sh_f = build_chibi_arm(f"{pfx}_ArmF", torso, -0.26, m_steel_dk, m_steel, m_steel, af, col, pauldron_accent=None)
    S.create_box(f"{pfx}_PauldronRuneF", (0.04, -0.175, 0.03), (0.09, 0.04, 0.11), m_rune, rot=(0, math.radians(45), 0), bevel=0.008, ink=0.0, col=col, parent=sh_f)
    # Gold pauldron rim band on front shoulder
    S.create_torus(f"{pfx}_PauldronGold", (0.0, -0.04, -0.03), 0.145, 0.022, m_gold, rot=(math.radians(15), 0, 0), maj_seg=18, min_seg=8, ink=0.012, col=col, parent=sh_f)

    # Greathelm Head (Exact match to Tiên phong.jpg!)
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.56), (0, -t_pitch * 0.45, 0), parent=torso, col=col)
    # Cylindrical flat-domed steel greathelm
    S.create_cyl(f"{pfx}_HelmBody", (0.0, 0.0, 0.24), 0.275, 0.265, 0.44, m_steel, segs=20, bevel=0.03, ink=0.024, col=col, parent=head)
    S.create_sphere(f"{pfx}_HelmDome", (0.0, 0.0, 0.44), (0.275, 0.275, 0.14), m_steel, segs=20, rings=10, ink=0.022, col=col, parent=head)
    # Center steel ridge crest
    S.create_box(f"{pfx}_HelmCrest", (0.02, 0.0, 0.52), (0.44, 0.07, 0.09), m_steel_dk, bevel=0.015, ink=0.016, col=col, parent=head)
    # T-Visor (horizontal eye slit + vertical center slit) + vertical breather slits
    S.create_box(f"{pfx}_VisorH", (0.25, 0.0, 0.28), (0.08, 0.34, 0.065), m_visor, bevel=0.008, ink=0.0, col=col, parent=head)
    S.create_box(f"{pfx}_VisorV", (0.26, 0.0, 0.16), (0.08, 0.06, 0.22), m_visor, bevel=0.008, ink=0.0, col=col, parent=head)
    for dy_s in (-0.11, -0.065, 0.065, 0.11):
        S.create_box(f"{pfx}_Breath_{dy_s:.2f}", (0.255, dy_s, 0.13), (0.06, 0.024, 0.12), m_visor, bevel=0.004, ink=0.0, col=col, parent=head)
    # Lower jaw gold trim rivets
    S.create_torus(f"{pfx}_HelmRim", (0.0, 0.0, 0.05), 0.28, 0.022, m_steel_dk, maj_seg=20, min_seg=8, ink=0.014, col=col, parent=head)

    # Iconic Swept Heroic Plume (Blue / Red) arched dynamically backward!
    plume_pts = [
        (0.05, 0.0, 0.56, 0.72),
        (-0.10, 0.0, 0.70, 1.15),
        (-0.30 - sway * 0.25, 0.0, 0.68, 1.25),
        (-0.48 - sway * 0.55, 0.0, 0.54, 0.90),
        (-0.56 - sway * 0.70, 0.0, 0.40, 0.35),
    ]
    S.create_curve_tube(f"{pfx}_Plume", plume_pts, 0.115, m_team, ink=0.022, col=col, parent=head)
    return root


# ==============================================================================
# 2. MAGE (Pháp Sư — Pháp sư.jpg)
# ==============================================================================
def build_mage_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"MG_{team}_{pname}"

    # Reference-exact palette (Pháp sư.jpg)
    m_robe = S.make_toon_mat(f"MG_Robe_{team}", "#6d28d9" if is_blue else "#9f1239", "#3b117a" if is_blue else "#580820", "#a78bfa" if is_blue else "#fb7185")
    m_robe_dk = S.make_toon_mat(f"MG_RobeDk_{team}", "#3b235a" if is_blue else "#4a1728", "#1d1030" if is_blue else "#240a13", "#5b3b85" if is_blue else "#782843")
    m_cape = S.make_toon_mat(f"MG_Cape_{team}", "#7c3aed" if is_blue else "#be123c", "#4c1d95" if is_blue else "#6b0a24", "#c4b5fd" if is_blue else "#fda4af")
    m_mask = S.make_toon_mat(f"MG_Mask_{team}", "#1e293b", "#0f172a", "#334155")
    m_gold = S.make_toon_mat(f"MG_Gold_{team}", "#eab308", "#a16207", "#fef08a", spec=True)
    m_silver = S.make_toon_mat(f"MG_Silver_{team}", "#cbd5e1", "#64748b", "#f8fafc", spec=True)
    m_leather = S.make_toon_mat(f"MG_Leather_{team}", "#5c3820", "#301b0d", "#875736")
    m_cyan_glow = S.make_emissive_mat(f"MG_Cyan_{team}", "#38bdf8", strength=2.6)
    m_ice_crys = S.make_toon_mat(f"MG_IceCrys_{team}", "#38bdf8", "#0284c7", "#e0f2fe", spec=True)
    m_flask = S.make_emissive_mat(f"MG_Flask_{team}", "#60a5fa" if is_blue else "#fb7185", strength=2.0)

    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.48), (0, 0, 0), parent=root, col=col)

    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.14, m_mask, m_leather, m_gold, hr, kr, col)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.14, m_mask, m_leather, m_gold, hl, kl, col)

    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch, 0), parent=pelvis, col=col)
    # Layered Wizard Tunic + Gold trim edges!
    S.create_cyl(f"{pfx}_Tunic", (0.0, 0.0, 0.22), 0.25, 0.20, 0.48, m_robe, segs=16, bevel=0.02, ink=0.022, col=col, parent=torso)
    S.create_box(f"{pfx}_GoldStripe", (0.19, 0.0, 0.22), (0.06, 0.09, 0.44), m_gold, bevel=0.01, ink=0.012, col=col, parent=torso)
    # Purple Scarf wrapped around neck + flowing sculpted wizard cape!
    S.create_torus(f"{pfx}_ScarfCollar", (0.0, 0.0, 0.44), 0.22, 0.075, m_cape, maj_seg=20, min_seg=10, ink=0.018, col=col, parent=torso)
    cape_poly = [
        (-0.12, 0.44),
        (-0.30 - sway * 0.35, 0.34),
        (-0.56 - sway * 0.85, 0.06),
        (-0.68 - sway * 1.05, -0.14),
        (-0.46 - sway * 0.70, -0.18),
        (-0.24 - sway * 0.32, 0.12),
        (-0.08, 0.34),
    ]
    S.create_extruded_poly(f"{pfx}_Cape", cape_poly, 0.26, (0, 0.02, 0), m_cape, bevel=0.014, ink=0.020, col=col, parent=torso)

    # Belt + 2 Glowing Round Mana Flasks hanging at front-side hip!
    S.create_box(f"{pfx}_Belt", (0.0, 0.0, 0.06), (0.44, 0.46, 0.09), m_leather, bevel=0.02, ink=0.016, col=col, parent=torso)
    S.create_box(f"{pfx}_BeltGold", (0.21, 0.0, 0.06), (0.06, 0.11, 0.10), m_gold, bevel=0.01, ink=0.012, col=col, parent=torso)
    for idx, (fx, fy) in enumerate([(0.12, -0.22), (-0.01, -0.25)]):
        S.create_sphere(f"{pfx}_Flask_{idx}", (fx, fy, -0.02), (0.075, 0.075, 0.075), m_flask, segs=12, rings=8, ink=0.014, col=col, parent=torso)
        S.create_cyl(f"{pfx}_FlaskNeck_{idx}", (fx, fy, 0.06), 0.025, 0.032, 0.05, m_leather, segs=8, ink=0.010, col=col, parent=torso)

    # Arms + Shoulder Armor + Iconic Glowing Blue Ice Crystals mounted on Shoulder!
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.24, m_robe_dk, m_mask, m_robe, ab, col)
    sh_f = build_chibi_arm(f"{pfx}_ArmF", torso, -0.24, m_robe_dk, m_mask, m_robe, af, col)
    # 3 sharp glowing ice crystal shards protruding from shoulder pauldron!
    S.create_cyl(f"{pfx}_Crys1", (-0.02, -0.06, 0.16), 0.055, 0.005, 0.22, m_ice_crys, rot=(math.radians(15), math.radians(-18), 0), segs=5, ink=0.014, col=col, parent=sh_f)
    S.create_cyl(f"{pfx}_Crys2", ( 0.05, -0.09, 0.13), 0.042, 0.005, 0.16, m_ice_crys, rot=(math.radians(24), math.radians(12), 0), segs=5, ink=0.012, col=col, parent=sh_f)
    S.create_cyl(f"{pfx}_Crys3", (-0.08, -0.04, 0.11), 0.038, 0.005, 0.14, m_cyan_glow, rot=(math.radians(8), math.radians(-36), 0), segs=5, ink=0.010, col=col, parent=sh_f)

    # Head: Dark Cloth Mask + Bright Glowing Cyan Eyes + Iconic Curved Wizard Hat w/ Belt & Silver Buckle!
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.54), (0, -t_pitch * 0.4, 0), parent=torso, col=col)
    S.create_sphere(f"{pfx}_HeadBase", (0.0, 0.0, 0.20), (0.26, 0.25, 0.25), m_mask, segs=18, rings=12, ink=0.022, col=col, parent=head)
    # Shadowed upper face band + 2 sharp glowing cyan wizard eyes!
    S.create_sphere(f"{pfx}_EyeL", (0.22, -0.095, 0.24), (0.055, 0.065, 0.042), m_cyan_glow, rot=(0, 0, math.radians(-12)), segs=10, rings=8, ink=0.0, col=col, parent=head)
    S.create_sphere(f"{pfx}_EyeR", (0.22,  0.095, 0.24), (0.055, 0.065, 0.042), m_cyan_glow, rot=(0, 0, math.radians(12)), segs=10, rings=8, ink=0.0, col=col, parent=head)

    # Wide floppy brimmed Witch/Wizard Hat
    S.create_cyl(f"{pfx}_HatBrim", (0.0, 0.0, 0.36), 0.48, 0.46, 0.06, m_robe, rot=(0, math.radians(-8), 0), segs=22, bevel=0.018, ink=0.022, col=col, parent=head)
    # Dark leather hatband + Silver rectangular buckle facing forward!
    S.create_cyl(f"{pfx}_HatBand", (-0.01, 0.0, 0.43), 0.275, 0.255, 0.11, m_leather, rot=(0, math.radians(-8), 0), segs=18, ink=0.016, col=col, parent=head)
    S.create_box(f"{pfx}_HatBuckle", (0.25, 0.0, 0.44), (0.06, 0.15, 0.13), m_silver, rot=(0, math.radians(-8), 0), bevel=0.014, ink=0.014, col=col, parent=head)
    S.create_box(f"{pfx}_HatBuckleIn", (0.27, 0.0, 0.44), (0.04, 0.08, 0.065), m_mask, rot=(0, math.radians(-8), 0), bevel=0.004, ink=0.0, col=col, parent=head)
    # Curved iconic pointed wizard hat crown bending backward & dipping!
    hat_pts = [
        (0.00, 0.0, 0.44, 1.00),
        (-0.04, 0.0, 0.62, 0.72),
        (-0.16, 0.0, 0.79, 0.45),
        (-0.34, 0.0, 0.84, 0.24),
        (-0.46, 0.0, 0.74, 0.06),
    ]
    S.create_curve_tube(f"{pfx}_HatCone", hat_pts, 0.24, m_robe, ink=0.022, col=col, parent=head)
    return root


# ==============================================================================
# 3. ARCHER (Cung Thủ — Cung thủ.jpg)
# ==============================================================================
def build_archer_pose(root_x, pose, team, col):
    pname, z_off, t_pitch, hl, hr, kl, kr, ab, af, sway = pose
    is_blue = (team == "blue")
    pfx = f"AR_{team}_{pname}"

    # Reference-exact palette (Cung thủ.jpg)
    m_hood = S.make_toon_mat(f"AR_Hood_{team}", "#3d7a47" if is_blue else "#9a3b26", "#1f4726" if is_blue else "#591d10", "#6bb377" if is_blue else "#d46a4e")
    m_tunic = S.make_toon_mat(f"AR_Tunic_{team}", "#2f5e39" if is_blue else "#782b1c", "#1a3821" if is_blue else "#45150c", "#4d8a5a" if is_blue else "#a84531")
    m_leather = S.make_toon_mat(f"AR_Leather_{team}", "#6e4728", "#3d2513", "#9c6d44")
    m_mask = S.make_toon_mat(f"AR_Mask_{team}", "#232a38", "#101520", "#3b4559")
    m_steel = S.make_toon_mat(f"AR_Steel_{team}", "#7b8796", "#424b57", "#b7c3d1", spec=True)
    m_bronze = S.make_toon_mat(f"AR_Bronze_{team}", "#b88a44", "#6e4e1e", "#e6c17a", spec=True)
    m_goggle = S.make_emissive_mat(f"AR_Goggle_{team}", "#fbbf24" if is_blue else "#f97316", strength=2.6)
    m_fletch = S.make_toon_mat(f"AR_Fletch_{team}", "#facc15", "#b45309", "#fef08a")

    root = make_empty(f"{pfx}_Root", (root_x, 0.0, FOOT_Z + z_off), (0, 0, math.radians(-34)), col=col)
    pelvis = make_empty(f"{pfx}_Pelvis", (0, 0, 0.48), (0, 0, 0), parent=root, col=col)

    build_chibi_limb_leg(f"{pfx}_LegB", pelvis,  0.14, m_tunic, m_leather, m_steel, hr, kr, col)
    build_chibi_limb_leg(f"{pfx}_LegF", pelvis, -0.14, m_tunic, m_leather, m_steel, hl, kl, col)

    torso = make_empty(f"{pfx}_Torso", (0, 0, 0.02), (0, t_pitch, 0), parent=pelvis, col=col)
    # Quilted ranger leather tunic
    S.create_box(f"{pfx}_Chest", (0.0, 0.0, 0.24), (0.34, 0.40, 0.46), m_tunic, bevel=0.055, ink=0.022, col=col, parent=torso)
    # Diagonal leather bandolier cross-strap + bronze buckle!
    S.create_box(f"{pfx}_Bandolier", (0.15, 0.0, 0.25), (0.08, 0.44, 0.09), m_leather, rot=(math.radians(38), 0, 0), bevel=0.015, ink=0.014, col=col, parent=torso)
    S.create_box(f"{pfx}_Belt", (0.0, 0.0, 0.04), (0.38, 0.44, 0.09), m_leather, bevel=0.018, ink=0.016, col=col, parent=torso)
    S.create_box(f"{pfx}_BeltBuckle", (0.18, 0.0, 0.04), (0.06, 0.10, 0.10), m_bronze, bevel=0.012, ink=0.012, col=col, parent=torso)
    # Ranger mantle / shoulder capelet
    S.create_cyl(f"{pfx}_Mantle", (0.0, 0.0, 0.43), 0.29, 0.22, 0.14, m_hood, segs=16, bevel=0.02, ink=0.018, col=col, parent=torso)

    # Full Back Quiver packed with 5 Yellow-Fletched Arrows!
    quiv = make_empty(f"{pfx}_Quiver", (-0.24, 0.08, 0.30), (math.radians(-12), math.radians(-30), 0), parent=torso, col=col)
    S.create_cyl(f"{pfx}_QuivBody", (0.0, 0.0, 0.0), 0.095, 0.115, 0.42, m_leather, segs=12, bevel=0.012, ink=0.020, col=col, parent=quiv)
    S.create_torus(f"{pfx}_QuivRim", (0.0, 0.0, 0.20), 0.115, 0.022, m_bronze, maj_seg=14, min_seg=6, ink=0.012, col=col, parent=quiv)
    for idx, (ax, ay) in enumerate([(-0.04, -0.03), (0.04, -0.03), (0.0, 0.04), (-0.04, 0.03), (0.04, 0.03)]):
        S.create_cyl(f"{pfx}_QArr_{idx}", (ax, ay, 0.30), 0.014, 0.014, 0.24, m_leather, segs=6, ink=0.008, col=col, parent=quiv)
        S.create_box(f"{pfx}_QFletch_{idx}", (ax, ay, 0.40), (0.065, 0.016, 0.09), m_fletch, bevel=0.004, ink=0.010, col=col, parent=quiv)

    # Arms (leather bracers w/ iron forearm guards!)
    build_chibi_arm(f"{pfx}_ArmB", torso,  0.23, m_tunic, m_leather, m_hood, ab, col, wrap_mat=m_steel)
    build_chibi_arm(f"{pfx}_ArmF", torso, -0.23, m_tunic, m_leather, m_hood, af, col, wrap_mat=m_steel)

    # Head: Pointed Ranger Hood + Dark Mask + Glowing Round Amber Goggles!
    head = make_empty(f"{pfx}_Head", (0.02, 0.0, 0.54), (0, -t_pitch * 0.4, 0), parent=torso, col=col)
    # Inner dark masked face pulled cleanly forward under hood shadow!
    S.create_sphere(f"{pfx}_FaceMask", (0.10, 0.0, 0.21), (0.22, 0.22, 0.22), m_mask, segs=16, rings=12, ink=0.020, col=col, parent=head)
    # Glowing Round Ranger Goggles w/ bronze rims!
    for sgn in (-1, 1):
        S.create_torus(f"{pfx}_GogRim_{sgn}", (0.28, sgn * 0.088, 0.24), 0.062, 0.018, m_bronze, rot=(0, math.radians(90), 0), maj_seg=14, min_seg=6, ink=0.012, col=col, parent=head)
        S.create_sphere(f"{pfx}_GogLens_{sgn}", (0.29, sgn * 0.088, 0.24), (0.032, 0.052, 0.052), m_goggle, segs=12, rings=8, ink=0.0, col=col, parent=head)
    # Outer pointed ranger hood shell framing the mask & goggles cleanly!
    S.create_sphere(f"{pfx}_HoodShell", (-0.04, 0.0, 0.26), (0.31, 0.30, 0.30), m_hood, segs=18, rings=12, ink=0.024, col=col, parent=head)
    hood_tip = [(-0.08, 0.48), (-0.42 - sway * 0.22, 0.32), (-0.54 - sway * 0.35, 0.20), (-0.24, 0.14)]
    S.create_extruded_poly(f"{pfx}_HoodTail", hood_tip, 0.22, (0, 0, 0), m_hood, bevel=0.025, ink=0.022, col=col, parent=head)
    return root


def build_and_render_hero_class(cls_name, builder_fn):
    S.reset_scene_keep_addons()
    S.configure_sfh_render(1792, 256, transparent=True, samples=12, bloom=False)
    S.setup_sfh_lighting()

    # Center ortho camera over all 7 cells (x = 0 .. 6 * 2.4 = 14.4 -> center = 7.2, ortho_scale = 7 * 2.4 = 16.8!)
    cx = 3.0 * CELL_SPACING
    cz = CELL_SPACING * 0.5
    S.create_ortho_cam("HeroSheetCam", cx, cz, 7.0 * CELL_SPACING, cy=-16.0)

    out_paths = {}
    cols = {}
    for team in ("blue", "red"):
        col = S.make_col(f"{cls_name}_{team}")
        cols[team] = col
        for i, pose in enumerate(POSES):
            builder_fn(i * CELL_SPACING, pose, team, col)

    # Render Blue sheet (hide Red), then Red sheet (hide Blue)
    for team in ("blue", "red"):
        for t2, c2 in cols.items():
            c2.hide_render = (t2 != team)
            c2.hide_viewport = (t2 != team)
        out_p = os.path.join(S.HEROES_OUT, f"{cls_name}_{team}_sheet.png")
        S.render_to_file(out_p)
        out_paths[team] = out_p

    # Unhide Blue for neat viewport preview & save .blend source!
    cols["blue"].hide_render = False
    cols["blue"].hide_viewport = False
    blend_p = os.path.join(S.BLENDER_SRC, "heroes", f"{cls_name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)
    return {"cls": cls_name, "blend": blend_p, "sheets": out_paths}


def run_part1():
    S.ensure_dirs()
    res = []
    res.append(build_and_render_hero_class("vanguard", build_vanguard_pose))
    res.append(build_and_render_hero_class("mage", build_mage_pose))
    res.append(build_and_render_hero_class("archer", build_archer_pose))
    return res
