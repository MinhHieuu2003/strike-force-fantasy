"""
Rich Atmospheric Painterly Parallax Background Builders for Blender 5.3 (Zero flat boxes, zero harsh shadows!)
Provides atmospheric depth haze, detailed silhouettes (Gothic cathedrals, ruined castles, sunlit Golden Erdtree w/ god-rays,
layered rainforest & pagoda, swirling Farum tornado w/ storm clouds), and optional high-res painted backdrop plane.
"""
import math
import bpy
import bmesh
from mathutils import Vector, Euler
import sfh_common as S


def make_cloud_sky(name, top_hex, mid_hex, bot_hex, cloud_hex, col, y_depth=26.0, cloud_scale=3.5):
    """Painterly gradient sky with procedural drifting cloud wisps & horizon atmospheric bloom!"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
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
    cr.elements[0].position = 0.06
    cr.elements[0].color = S.hex_to_linear(bot_hex)
    cr.elements[1].position = 0.52
    cr.elements[1].color = S.hex_to_linear(mid_hex)
    el2 = cr.elements.new(0.95)
    el2.color = S.hex_to_linear(top_hex)

    # Procedural painterly wispy clouds in upper sky!
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (cloud_scale, 1.0, cloud_scale * 2.4)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.8
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.58
    c_ramp = nt.nodes.new("ShaderNodeValToRGB")
    c_ramp.color_ramp.elements[0].position = 0.52
    c_ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    c_ramp.color_ramp.elements[1].position = 0.78
    c_ramp.color_ramp.elements[1].color = (0.45, 0.45, 0.45, 1)

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs["B"].default_value = S.hex_to_linear(cloud_hex)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], c_ramp.inputs["Fac"])
    nt.links.new(c_ramp.outputs["Color"], mix.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    S.assign_mat(obj, mat)
    return obj


def make_unlit_silhouette_mat(name, top_hex, bot_hex, alpha=1.0):
    """Smooth atmospheric-perspective vertical gradient material for distant mountains/castles/trees (ZERO harsh shadows!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.05
    ramp.color_ramp.elements[0].color = S.hex_to_linear(bot_hex)
    ramp.color_ramp.elements[1].position = 0.92
    ramp.color_ramp.elements[1].color = S.hex_to_linear(top_hex)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    if alpha < 0.999:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mx = nt.nodes.new("ShaderNodeMixShader")
        mx.inputs["Fac"].default_value = alpha
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs[0])
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = 'BLENDED'
    else:
        nt.links.new(em.outputs[0], out.inputs[0])
    return mat


def add_mist_band(name, y_depth, z_bot, z_top, color_hex, max_alpha, col):
    """Soft bottom-up atmospheric mist / haze curtain for true multi-layer 2.5D depth!"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    v0 = bm.verts.new((-4.0, y_depth, z_bot))
    v1 = bm.verts.new((52.0, y_depth, z_bot))
    v2 = bm.verts.new((52.0, y_depth, z_top))
    v3 = bm.verts.new((-4.0, y_depth, z_top))
    bm.faces.new((v0, v1, v2, v3))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    S.link_to_col(obj, col)

    mat = bpy.data.materials.new(name + "_Mat")
    mat.use_nodes = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED'
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (max_alpha, max_alpha, max_alpha, 1.0)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = S.hex_to_linear(color_hex)
    em.inputs["Strength"].default_value = 1.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mx.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    S.assign_mat(obj, mat)
    return obj


def add_sunbeam_shaft(name, x_top, x_bot, width_top, width_bot, y_depth, color_hex, alpha, col):
    pts = [
        (x_top - width_top * 0.5, 28.0),
        (x_top + width_top * 0.5, 28.0),
        (x_bot + width_bot * 0.5, 0.0),
        (x_bot - width_bot * 0.5, 0.0),
    ]
    mat = make_unlit_silhouette_mat(f"{name}_Mat", color_hex, color_hex, alpha=alpha)
    S.create_extruded_poly(name, pts, 0.05, (0, y_depth, 0), mat, bevel=0.0, ink=0.0, col=col)


def build_ruined_castle_silhouette(prefix, bx, base_z, scale, y_depth, mat, mat_win, col):
    """Detailed castellated medieval castle silhouette with battlements, keep spire & warm windows."""
    # Main keep
    S.create_box(f"{prefix}_Keep", (bx, y_depth, base_z + 3.6 * scale), (2.8 * scale, 0.4, 7.2 * scale), mat, bevel=0.04, ink=0.0, col=col)
    # Left & right flanking turrets + crenellations
    S.create_box(f"{prefix}_TurL", (bx - 2.2 * scale, y_depth, base_z + 2.6 * scale), (1.7 * scale, 0.4, 5.2 * scale), mat, bevel=0.04, ink=0.0, col=col)
    S.create_box(f"{prefix}_TurR", (bx + 2.1 * scale, y_depth, base_z + 3.1 * scale), (1.9 * scale, 0.4, 6.2 * scale), mat, bevel=0.04, ink=0.0, col=col)
    S.create_cyl(f"{prefix}_Spire", (bx + 0.3 * scale, y_depth, base_z + 8.3 * scale), 0.9 * scale, 0.08, 2.4 * scale, mat, segs=6, ink=0.0, col=col)
    for k in range(5):
        mx = bx - 2.8 * scale + k * 1.4 * scale
        S.create_box(f"{prefix}_Mer_{k}", (mx, y_depth, base_z + 5.5 * scale + (k % 2) * 1.8 * scale), (0.55 * scale, 0.4, 0.7 * scale), mat, bevel=0.02, ink=0.0, col=col)
    if mat_win:
        for wx_o, wz_o in [(-0.5, 4.8), (0.5, 4.8), (0.0, 6.0), (2.1, 4.4), (-2.2, 3.6)]:
            S.create_box(f"{prefix}_W_{wx_o}_{wz_o}", (bx + wx_o * scale, y_depth - 0.25, base_z + wz_o * scale), (0.32 * scale, 0.1, 0.72 * scale), mat_win, bevel=0.01, ink=0.0, col=col)


def build_gothic_cathedral_silhouette(prefix, bx, base_z, scale, y_depth, mat, mat_win, col):
    """Multi-spire Raya Lucaria Gothic Cathedral silhouette with flying buttresses & glowing lancet windows!"""
    # Central nave + high central spire
    S.create_box(f"{prefix}_Nave", (bx, y_depth, base_z + 3.4 * scale), (4.4 * scale, 0.4, 6.8 * scale), mat, bevel=0.04, ink=0.0, col=col)
    S.create_cyl(f"{prefix}_MainSpire", (bx, y_depth, base_z + 9.4 * scale), 1.35 * scale, 0.05, 5.6 * scale, mat, segs=4, ink=0.0, col=col)
    # Twin flanking slender bell-tower spires
    for sgn in (-1, 1):
        tx = bx + sgn * 2.5 * scale
        S.create_box(f"{prefix}_Tw_{sgn}", (tx, y_depth, base_z + 4.0 * scale), (1.3 * scale, 0.4, 8.0 * scale), mat, bevel=0.04, ink=0.0, col=col)
        S.create_cyl(f"{prefix}_Sp_{sgn}", (tx, y_depth, base_z + 10.2 * scale), 0.78 * scale, 0.04, 4.6 * scale, mat, segs=4, ink=0.0, col=col)
        # Steep gable roof
        S.create_cyl(f"{prefix}_Sub_{sgn}", (bx + sgn * 1.3 * scale, y_depth, base_z + 7.6 * scale), 0.6 * scale, 0.04, 2.2 * scale, mat, segs=4, ink=0.0, col=col)
    # Glowing cyan-blue stained glass Gothic lancet windows!
    if mat_win:
        for wx_o, wz_o, h_m in [(-1.0, 4.4, 1.4), (0.0, 4.8, 1.8), (1.0, 4.4, 1.4), (-2.5, 5.8, 1.1), (2.5, 5.8, 1.1)]:
            S.create_box(f"{prefix}_GW_{wx_o}", (bx + wx_o * scale, y_depth - 0.25, base_z + wz_o * scale), (0.34 * scale, 0.1, h_m * scale), mat_win, bevel=0.01, ink=0.0, col=col)


def build_altus_bg(bg_col):
    make_cloud_sky("AltSky", "#8f6232", "#d9a252", "#f5ce7d", "#fce2a6", bg_col, cloud_scale=2.4)
    m_far = make_unlit_silhouette_mat("AltBg_Far", "#b88a4d", "#e3b56b")
    m_mid = make_unlit_silhouette_mat("AltBg_Mid", "#8c5c30", "#c48445")
    m_near = make_unlit_silhouette_mat("AltBg_Near", "#5e3920", "#9e5326")
    m_win = S.make_emissive_mat("AltBg_Win", "#fde047", strength=1.5)
    # Jagged volcanic mountain layers
    far_pts = [(-4, 0), (-4, 11), (4, 17), (10, 13), (17, 19), (24, 12), (32, 18), (40, 14), (47, 19), (52, 13), (52, 0)]
    S.create_extruded_poly("AltMtFar", far_pts, 0.3, (0, 21.0, 0), m_far, bevel=0.0, ink=0.0, col=bg_col)
    add_mist_band("AltMist1", 19.5, 0.0, 17.0, "#f2c172", 0.45, bg_col)
    mid_pts = [(-4, 0), (-4, 8), (6, 13), (14, 9), (21, 11), (29, 8), (37, 13), (46, 10), (52, 12), (52, 0)]
    S.create_extruded_poly("AltMtMid", mid_pts, 0.3, (0, 17.0, 0), m_mid, bevel=0.0, ink=0.0, col=bg_col)
    # Detailed ruined hilltop fortresses
    build_ruined_castle_silhouette("CastL", 7.8, 11.2, 1.35, 16.0, m_mid, m_win, bg_col)
    build_ruined_castle_silhouette("CastC", 22.4, 9.2, 0.85, 18.0, m_far, None, bg_col)
    build_ruined_castle_silhouette("CastR", 41.2, 10.6, 1.25, 16.0, m_near, m_win, bg_col)
    # Warm golden sunbeams + volcanic molten haze at bottom
    add_sunbeam_shaft("AltRay1", 16.0, 24.0, 5.5, 11.0, 14.5, "#fef08a", 0.14, bg_col)
    add_sunbeam_shaft("AltRay2", 31.0, 38.0, 4.5, 9.0, 14.5, "#fde68a", 0.11, bg_col)
    add_mist_band("AltLavaMist", 13.5, 0.0, 7.5, "#f97316", 0.58, bg_col)


def build_liurnia_bg(bg_col):
    make_cloud_sky("LiurSky", "#161936", "#313b66", "#5e869c", "#6f7eb0", bg_col, cloud_scale=2.2)
    m_moon_h = S.make_emissive_mat("LiurMoonHalo", "#bae6fd", strength=1.2, alpha=0.22)
    m_moon = make_unlit_silhouette_mat("LiurMoonSurf", "#f0f9ff", "#bae6fd")
    m_far = make_unlit_silhouette_mat("Liur_Far", "#39446e", "#5b7999")
    m_mid = make_unlit_silhouette_mat("Liur_Mid", "#273052", "#476985")
    m_win = S.make_emissive_mat("Liur_Win", "#7dd3fc", strength=1.8)
    # Luminous Full Moon + Soft Halo left-of-center!
    S.create_sphere("MoonHalo", (16.2, 23.0, 22.0), (5.6, 0.1, 5.6), m_moon_h, segs=32, rings=14, ink=0.0, col=bg_col)
    S.create_sphere("FullMoon", (16.2, 22.5, 22.0), (3.3, 0.1, 3.3), m_moon, segs=32, rings=14, ink=0.0, col=bg_col)
    # Misty craggy Liurnia cliffs
    cliff_pts = [(-4, 0), (-4, 15), (5, 14), (11, 12), (16, 6), (25, 7), (31, 11), (37, 15), (46, 14), (52, 16), (52, 0)]
    S.create_extruded_poly("LiurCliffs", cliff_pts, 0.3, (0, 19.0, 0), m_far, bevel=0.0, ink=0.0, col=bg_col)
    add_mist_band("LiurMistMid", 17.5, 0.0, 16.0, "#7dd3fc", 0.28, bg_col)
    # Majestic Asymmetric Raya Lucaria Cathedrals on Left & Right Cliffs!
    build_gothic_cathedral_silhouette("CathL", 6.8, 12.2, 1.35, 16.0, m_mid, m_win, bg_col)
    build_gothic_cathedral_silhouette("CathMid", 24.5, 7.2, 0.78, 18.2, m_far, m_win, bg_col)
    build_gothic_cathedral_silhouette("CathR", 40.5, 13.0, 1.48, 16.0, m_mid, m_win, bg_col)
    add_sunbeam_shaft("MoonBeam", 16.2, 23.5, 4.8, 13.0, 14.5, "#bae6fd", 0.10, bg_col)
    add_mist_band("LiurAbyssFog", 13.0, 0.0, 9.5, "#5eead4", 0.56, bg_col)


def build_erdtree_bg(bg_col):
    make_cloud_sky("ErdSky", "#f2cb68", "#faecc0", "#d4e6a8", "#fff9db", bg_col, cloud_scale=2.6)
    m_trunk = make_unlit_silhouette_mat("Erd_Tr", "#f0c854", "#c48d29")
    m_bough = make_unlit_silhouette_mat("Erd_Bough", "#fce383", "#d9a434")
    m_leaf1 = make_unlit_silhouette_mat("Erd_Lf1", "#fff4b0", "#e6b840", alpha=0.92)
    m_leaf2 = make_unlit_silhouette_mat("Erd_Lf2", "#ffe885", "#c99228", alpha=0.88)
    m_hill_far = make_unlit_silhouette_mat("Erd_HFar", "#8ab068", "#bfd48e")
    m_hill_near = make_unlit_silhouette_mat("Erd_HNear", "#578042", "#88ad62")
    m_temple = make_unlit_silhouette_mat("Erd_Tmp", "#f5ebd3", "#c7ba97")

    # Majestic Sculpted Colossal Golden Erdtree with Flared Roots, Sweeping Branches & Painterly Leaf Clusters!
    tr_pts = [
        (17.5, 0.0), (19.6, 5.5), (20.4, 12.0), (19.8, 17.5), (16.5, 22.0),
        (19.0, 22.5), (22.0, 19.0), (24.0, 23.0), (26.5, 19.2), (30.5, 22.5),
        (32.5, 21.5), (27.8, 17.2), (27.2, 11.5), (28.4, 5.0), (30.8, 0.0),
    ]
    S.create_extruded_poly("ErdGiantTrunk", tr_pts, 0.4, (0, 20.5, 0), m_trunk, bevel=0.05, ink=0.0, col=bg_col)
    # Lush layered golden canopy cloud puffs!
    for i, (cx, cz, rx, rz) in enumerate([
        (24.0, 25.8, 16.5, 5.5), (14.5, 24.0, 9.5, 4.4), (33.5, 24.4, 10.2, 4.6),
        (19.0, 22.2, 7.5, 3.8), (29.0, 22.6, 7.8, 3.8), (9.5, 25.5, 6.8, 3.4), (38.8, 25.6, 7.2, 3.5),
    ]):
        S.create_sphere(f"ErdCanopy_{i}", (cx, 19.8 - (i % 2) * 0.4, cz), (rx, 0.3, rz), m_leaf1 if i % 2 == 0 else m_leaf2, segs=20, rings=10, ink=0.0, col=bg_col)

    # Diagonal Divine Sunbeam God-Rays streaming from the Erdtree!
    for idx, (xt, xb, wt, wb) in enumerate([(18, 7, 3.5, 9.5), (23, 18, 4.2, 10.0), (26, 33, 4.2, 10.5), (30, 43, 3.2, 9.0)]):
        add_sunbeam_shaft(f"ErdRay_{idx}", xt, xb, wt, wb, 18.2, "#fffbeb", 0.22, bg_col)

    # Rolling sunlit hills + Classical Greek Marble Parthenon Temples on Left & Right hills!
    h1 = [(-4, 0), (-4, 11), (6, 15.5), (15, 10), (24, 11.5), (34, 10.5), (42, 15.8), (52, 11), (52, 0)]
    S.create_extruded_poly("ErdHillFar", h1, 0.3, (0, 17.0, 0), m_hill_far, bevel=0.0, ink=0.0, col=bg_col)
    for tname, tx, tz, sc in [("ParthenonL", 7.2, 14.5, 1.05), ("ParthenonR", 41.8, 14.8, 1.15)]:
        S.create_box(f"{tname}_Base", (tx, 16.4, tz), (6.4 * sc, 0.3, 0.7 * sc), m_temple, bevel=0.02, ink=0.0, col=bg_col)
        for ci in range(5):
            S.create_box(f"{tname}_Col_{ci}", (tx - 2.4 * sc + ci * 1.2 * sc, 16.4, tz + 1.5 * sc), (0.36 * sc, 0.3, 2.5 * sc), m_temple, bevel=0.01, ink=0.0, col=bg_col)
        ped = [(tx - 3.3 * sc, tz + 2.7 * sc), (tx + 3.3 * sc, tz + 2.7 * sc), (tx, tz + 4.0 * sc)]
        S.create_extruded_poly(f"{tname}_Ped", ped, 0.3, (0, 16.4, 0), m_temple, bevel=0.02, ink=0.0, col=bg_col)

    # Lush foreground-distant emerald tree canopies
    for i in range(14):
        bx = i * 3.8 - 1.5
        r = 2.6 + (i % 3) * 1.0
        S.create_sphere(f"ErdBush_{i}", (bx, 14.8, 7.5 + (i % 4) * 1.4), (r * 1.2, 0.3, r), m_hill_near, segs=16, rings=8, ink=0.0, col=bg_col)
    add_mist_band("ErdWarmMist", 13.8, 0.0, 11.0, "#fef3c7", 0.34, bg_col)


def build_village_bg(bg_col):
    make_cloud_sky("VilSky", "#35bed6", "#7be3d6", "#a8f0d8", "#d2faf4", bg_col, cloud_scale=2.8)
    m_far = make_unlit_silhouette_mat("Vil_Far", "#61b3a3", "#98decb")
    m_mid = make_unlit_silhouette_mat("Vil_Mid", "#3b8775", "#6bb8a4")
    m_near = make_unlit_silhouette_mat("Vil_Near", "#275e4d", "#458770")
    # Ancient stepped jungle pagoda temple rising in far mist!
    for tier in range(5):
        w = 4.6 - tier * 0.78
        S.create_box(f"PagTier_{tier}", (31.5, 20.5, 12.0 + tier * 1.6), (w, 0.3, 1.5), m_far, bevel=0.03, ink=0.0, col=bg_col)
    S.create_cyl("PagSpire", (31.5, 20.5, 20.6), 0.55, 0.05, 2.8, m_far, segs=6, ink=0.0, col=bg_col)
    # Soft layered rainforest canopy horizons (smooth silhouette ridges, zero bulbous eggs!)
    far_can = [(-4, 0), (-4, 16), (3, 19), (9, 15), (16, 18), (23, 14), (29, 17), (37, 19), (44, 16), (52, 19), (52, 0)]
    S.create_extruded_poly("VilFarCan", far_can, 0.3, (0, 19.0, 0), m_far, bevel=0.0, ink=0.0, col=bg_col)
    add_sunbeam_shaft("VilRay1", 11.0, 20.0, 3.8, 9.0, 17.5, "#fef9c3", 0.16, bg_col)
    add_sunbeam_shaft("VilRay2", 26.0, 35.0, 4.2, 9.5, 17.5, "#fef9c3", 0.14, bg_col)
    mid_can = [(-4, 0), (-4, 13), (5, 15), (13, 11), (20, 14), (27, 10), (35, 14), (43, 12), (52, 15), (52, 0)]
    S.create_extruded_poly("VilMidCan", mid_can, 0.3, (0, 16.0, 0), m_mid, bevel=0.0, ink=0.0, col=bg_col)
    near_can = [(-4, 0), (-4, 8), (7, 10), (16, 7), (26, 9), (38, 7), (47, 10), (52, 8), (52, 0)]
    S.create_extruded_poly("VilNearCan", near_can, 0.3, (0, 14.5, 0), m_near, bevel=0.0, ink=0.0, col=bg_col)
    add_mist_band("VilMist", 13.5, 0.0, 12.5, "#a7f3d0", 0.42, bg_col)


def build_farum_bg(bg_col):
    make_cloud_sky("FarSky", "#5e4c3d", "#b5966c", "#e6d2a8", "#fae8c0", bg_col, cloud_scale=2.0)
    m_t_out = make_unlit_silhouette_mat("Far_TOut", "#cca870", "#f5dfa8", alpha=0.78)
    m_t_mid = make_unlit_silhouette_mat("Far_TMid", "#f2d288", "#fff3c4", alpha=0.84)
    m_t_core = S.make_emissive_mat("Far_TCore", "#fef08a", strength=1.45, alpha=0.70)
    m_ruin = make_unlit_silhouette_mat("Far_BgR", "#9c8566", "#cfba95")
    m_bolt = S.make_emissive_mat("Far_Bolt", "#fffbeb", strength=2.4)

    # Sculpted Swirling Multi-Band Eternal Golden Tornado Funnel!
    t_pts = [
        (24.0, 19.5, 1.0, 0.40),
        (24.8, 19.5, 8.0, 0.72),
        (23.5, 19.5, 15.0, 1.30),
        (24.4, 19.5, 22.0, 2.35),
        (24.0, 19.5, 28.5, 4.10),
    ]
    S.create_curve_tube("TornadoOuter", t_pts, 2.6, m_t_out, ink=0.0, col=bg_col)
    S.create_curve_tube("TornadoMid", [(x, y - 0.5, z, r * 0.65) for (x, y, z, r) in t_pts], 2.4, m_t_mid, ink=0.0, col=bg_col)
    S.create_curve_tube("TornadoCore", [(x, y - 1.0, z, r * 0.34) for (x, y, z, r) in t_pts], 2.1, m_t_core, ink=0.0, col=bg_col)
    # Swirling horizontal storm rings orbiting tornado!
    for ri, (rz, rx) in enumerate([(7.5, 3.2), (12.5, 4.6), (17.5, 6.8), (22.5, 10.5)]):
        S.create_torus(f"TornRing_{ri}", (24.0 + (ri % 2 - 0.5) * 0.8, 18.0, rz), rx, 0.34, m_t_mid, rot=(math.radians(14), math.radians(-5 + ri * 3), 0), maj_seg=28, min_seg=8, ink=0.0, col=bg_col)

    # Distant floating ruined sky temples
    for name, bx, bz, sc in [("SkyDomeL", 8.5, 16.5, 1.1), ("SkyArchR", 40.5, 16.0, 1.2)]:
        S.create_box(f"{name}_Base", (bx, 17.5, bz), (4.6 * sc, 0.4, 0.9 * sc), m_ruin, bevel=0.04, ink=0.0, col=bg_col)
        for ci in range(4):
            S.create_box(f"{name}_Col_{ci}", (bx - 1.5 * sc + ci * 1.0 * sc, 17.5, bz + 1.5 * sc), (0.36 * sc, 0.4, 2.4 * sc), m_ruin, bevel=0.01, ink=0.0, col=bg_col)
        S.create_sphere(f"{name}_Dome", (bx, 17.5, bz + 2.9 * sc), (2.2 * sc, 0.4, 1.8 * sc), m_ruin, segs=16, rings=8, ink=0.0, col=bg_col)

    # Jagged distant storm lightning bolts
    for bi, pts in enumerate([
        [(13.5, 18.2, 26.5, 1.0), (14.8, 18.2, 23.0, 0.8), (13.2, 18.2, 20.5, 0.6), (14.5, 18.2, 17.0, 0.2)],
        [(35.5, 18.2, 26.5, 1.0), (34.0, 18.2, 22.8, 0.8), (35.8, 18.2, 20.0, 0.6), (34.2, 18.2, 16.5, 0.2)],
    ]):
        S.create_curve_tube(f"FarBolt_{bi}", pts, 0.14, m_bolt, ink=0.0, col=bg_col)
    add_mist_band("FarCloudAbyss", 13.5, 0.0, 11.5, "#f5e3be", 0.56, bg_col)


def build_image_plane_bg(name, img_path, bg_col, y_depth=22.0):
    """Map a crisp high-res painted backdrop image directly onto the Parallax BG plane inside Blender!"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((0.0, y_depth, 0.0))
    v1 = bm.verts.new((48.0, y_depth, 0.0))
    v2 = bm.verts.new((48.0, y_depth, 27.0))
    v3 = bm.verts.new((0.0, y_depth, 27.0))
    f = bm.faces.new((v0, v1, v2, v3))
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    S.link_to_col(obj, bg_col)

    mat = bpy.data.materials.new(name + "_Mat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(img_path, check_existing=True)
    tex.image = img
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    S.assign_mat(obj, mat)
    return obj
