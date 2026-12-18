"""
AURELIA RESIDENCES — Blender 4.4 Generation Script
Reference: src/assets/aurelia-intro.jpg (full tower), aurelia-crown.jpg (crown detail)

Design (from reference analysis):
  - ONE primary organic tower, 40 residential floors (design assumption)
  - Wide curved limestone FLOOR PLATE SLABS at every level (the defining facade rhythm)
  - 14 closely-spaced champagne-gold VERTICAL FINS on the front facade, full height
  - WAVY UNDULATING CROWN PARAPET (not individual pointing fins)
  - Organic elliptical plan shape with 0.12 rad cumulative twist over full height
  - Arch-glass curtain wall tapered cylinder recessed behind slab overhangs
  - Three-level landscaped podium with trees and reflective water feature

Run (from project root):
  "C:\\Program Files\\Blender Foundation\\Blender 4.4\\blender.exe" \\
      --background --python assets/3d/generate_aurelia.py
"""

import bpy
import bmesh
import math
import os
import sys

# ── Output paths ───────────────────────────────────────────────────────────────
_root     = os.getcwd()
GLB_OUT   = os.path.join(_root, 'public', 'models', 'aurelia-tower-v1.glb')
BLEND_OUT = os.path.join(_root, 'assets', '3d', 'aurelia-residences.blend')
os.makedirs(os.path.dirname(GLB_OUT),   exist_ok=True)
os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)

# ── Design constants ───────────────────────────────────────────────────────────
FLOORS       = 40       # floor count — design assumption, not confirmed spec
FLOOR_PITCH  = 0.265    # units/floor (design assumption ≈ 3.2 m at 1:12 scale)
BASE_Z       = 0.90     # Z of first slab (above podium)
GLASS_R_BOT  = 1.02     # glass-line radius at base
GLASS_R_TOP  = 0.78     # glass-line radius at crown (gentle inward taper)
OVERHANG     = 0.21     # slab edge projects this far beyond the glass line
SLAB_T       = 0.055    # floor slab thickness (extrusion depth)
PLAN_SEGS    = 48       # polygon segments per floor
TOTAL_TWIST  = 0.12     # cumulative twist (rad) base → crown
FIN_COUNT    = 14       # number of champagne vertical fins
FIN_HALF_ARC = 1.05     # half-arc of fin zone (rad, centred on front face)
FIN_W        = 0.062    # fin tangential width
FIN_D        = 0.036    # fin radial depth
CROWN_WAVES  = 3        # sinusoidal wave count in crown parapet silhouette
CROWN_MIN    = 0.11     # parapet min height above last slab top
CROWN_MAX    = 0.50     # parapet max height above last slab top

TOWER_TOP_Z  = BASE_Z + FLOORS * FLOOR_PITCH   # ≈ 11.50


# ── Organic plan radius ────────────────────────────────────────────────────────
def orr(angle, base_r):
    """Slightly elliptical + harmonic organic radius — matches the reference floor plan."""
    a = base_r * 1.10
    b = base_r * 0.92
    r = (a * b) / math.sqrt((b * math.cos(angle))**2 + (a * math.sin(angle))**2)
    h = (1.0
         + 0.040 * math.cos(angle * 2 - 0.40)
         + 0.018 * math.sin(angle * 3 + 0.25)
         + 0.010 * math.cos(angle * 5 + 1.00))
    return r * h


# ── Collection helper ──────────────────────────────────────────────────────────
def gcol(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def to_col(obj, col_name):
    c = gcol(col_name)
    if obj.name not in c.objects:
        c.objects.link(obj)
    if obj.name in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.unlink(obj)


# ── Material factory ───────────────────────────────────────────────────────────
def mat(name, col3, rough, metal=0.0, trans=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col3, 1.0)
    b.inputs['Roughness'].default_value  = rough
    b.inputs['Metallic'].default_value   = metal
    if trans > 0:
        try:
            b.inputs['Transmission Weight'].default_value = trans
        except KeyError:
            try:
                b.inputs['Transmission'].default_value = trans
            except KeyError:
                pass
        try:
            b.inputs['IOR'].default_value = 1.45
        except KeyError:
            pass
        m.blend_method = 'BLEND'
    return m


# ── Bmesh disc builder (shared by slabs, podium, crown) ───────────────────────
def _disc_mesh(segs, outer_pts_fn, inner_pts_fn=None, z_bot=0.0, z_top=0.055):
    """
    Builds a solid extruded disc (or ring if inner_pts_fn given).
    outer_pts_fn(i) → (x, y) for segment i on outer edge.
    inner_pts_fn(i) → (x, y) for segment i on inner edge (optional).
    Returns a finished bpy.types.Mesh (not linked to any object yet).
    """
    bm = bmesh.new()
    ob, ot = [], []     # outer bottom/top
    for i in range(segs):
        x, y = outer_pts_fn(i)
        ob.append(bm.verts.new((x, y, z_bot)))
        ot.append(bm.verts.new((x, y, z_top)))

    bm.verts.ensure_lookup_table()

    # Outer side faces
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([ob[i], ob[j], ot[j], ot[i]])

    if inner_pts_fn is None:
        # Solid disc — cap top and bottom
        bm.faces.new(ob[::-1])
        bm.faces.new(ot)
    else:
        ib, it = [], []
        for i in range(segs):
            x, y = inner_pts_fn(i)
            ib.append(bm.verts.new((x, y, z_bot)))
            it.append(bm.verts.new((x, y, z_top)))
        bm.verts.ensure_lookup_table()
        # Inner side faces (reversed winding)
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new([ib[i], it[i], it[j], ib[j]])
        # Ring caps
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new([ob[i], ob[j], ib[j], ib[i]])            # bottom ring
            bm.faces.new([ot[i], it[i], it[j], ot[j]])            # top ring

    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bm_to_obj(bm, mesh_name, obj_name, material, col_name):
    mesh = bpy.data.meshes.new(mesh_name)
    bm.to_mesh(mesh)
    bm.free()
    if material:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(obj_name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    to_col(obj, col_name)
    return obj


# ── Floor slab ─────────────────────────────────────────────────────────────────
def mk_floor(idx, z, slab_r, twist, m_ivory):
    """
    One floor plate: solid organic disc, `slab_r` outer radius, with cumulative `twist`.
    Named Tower_A_Floor_NN for independent mesh selection in Three.js.
    """
    segs = PLAN_SEGS

    def outer(i):
        θ = (i / segs) * math.pi * 2 + twist
        r = orr(θ, slab_r)
        return math.cos(θ) * r, math.sin(θ) * r

    bm = _disc_mesh(segs, outer, z_bot=z, z_top=z + SLAB_T)
    name = f'Tower_A_Floor_{idx:02d}'
    return _bm_to_obj(bm, name + '_Mesh', name, m_ivory, 'Tower_A_Floors')


# ── Wavy crown parapet ─────────────────────────────────────────────────────────
def mk_crown(base_z, top_slab_r, twist, m_ivory):
    """
    Crown parapet whose top profile undulates sinusoidally (matches aurelia-crown.jpg).
    """
    bm = bmesh.new()
    segs = PLAN_SEGS
    pts_b, pts_t = [], []

    for i in range(segs):
        θ = (i / segs) * math.pi * 2 + twist
        r = orr(θ, top_slab_r)
        x, y = math.cos(θ) * r, math.sin(θ) * r
        h = CROWN_MIN + (CROWN_MAX - CROWN_MIN) * 0.5 * (1 + math.sin(θ * CROWN_WAVES + 0.3))
        pts_b.append(bm.verts.new((x, y, base_z)))
        pts_t.append(bm.verts.new((x, y, base_z + h)))

    bm.verts.ensure_lookup_table()
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([pts_b[i], pts_b[j], pts_t[j], pts_t[i]])
    bm.faces.new(pts_b[::-1])   # bottom cap only

    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _bm_to_obj(bm, 'Crown_Mesh', 'Crown', m_ivory, 'Crown')


# ── Organic podium level ───────────────────────────────────────────────────────
def mk_podium_level(name, z_bot, z_top, r_base, skew, mat_ref):
    segs = 48
    def outer(i):
        θ = (i / segs) * math.pi * 2
        return math.cos(θ) * orr(θ, r_base), math.sin(θ) * orr(θ, r_base)
    def inner(i):
        θ = (i / segs) * math.pi * 2
        r = orr(θ, r_base) - skew
        return math.cos(θ) * r, math.sin(θ) * r

    # Use solid disc for podium (not ring)
    bm = _disc_mesh(segs, outer, z_bot=z_bot, z_top=z_top)
    return _bm_to_obj(bm, name + '_Mesh', name, mat_ref, 'Podium')


# ── Primitive helpers ──────────────────────────────────────────────────────────
def _active():
    return bpy.context.view_layer.objects.active


def add_cyl(name, loc, r, depth, verts=32, rot=(0,0,0), mat_ref=None, col='Misc'):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    obj = _active()
    obj.name = name
    if mat_ref:
        obj.data.materials.clear()
        obj.data.materials.append(mat_ref)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    to_col(obj, col)
    return obj


def add_box(name, loc, sz, rot=(0,0,0), mat_ref=None, col='Misc'):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    obj = _active()
    obj.name = name
    obj.scale = (sz[0]/2, sz[1]/2, sz[2]/2)
    if mat_ref:
        obj.data.materials.clear()
        obj.data.materials.append(mat_ref)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    to_col(obj, col)
    return obj


def add_sph(name, loc, r, mat_ref=None, col='Misc'):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, location=loc, subdivisions=2)
    obj = _active()
    obj.name = name
    if mat_ref:
        obj.data.materials.clear()
        obj.data.materials.append(mat_ref)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    to_col(obj, col)
    return obj


# ── Main build ─────────────────────────────────────────────────────────────────
def build():
    print('── AURELIA RESIDENCES: building scene ──────────────────────────')

    # Wipe default scene
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)

    ivory  = mat('Ivory_Limestone', (0.957, 0.929, 0.882), 0.54, metal=0.04)
    champ  = mat('Champagne_Metal', (0.753, 0.600, 0.400), 0.22, metal=0.95)
    glass  = mat('Arch_Glass',      (0.878, 0.906, 0.902), 0.08, trans=0.52)
    stone  = mat('Warm_Stone',      (0.878, 0.839, 0.788), 0.72)
    land   = mat('Landscape',       (0.729, 0.761, 0.675), 0.90)
    water  = mat('Water_Feature',   (0.769, 0.820, 0.816), 0.10, metal=0.45)
    foliag = mat('Foliage',         (0.549, 0.643, 0.502), 0.82)

    # ── 40 floor slabs ──────────────────────────────────────────────────────
    print('  Creating 40 floor slabs...')
    for i in range(FLOORS):
        t       = i / max(FLOORS - 1, 1)
        glass_r = GLASS_R_BOT + (GLASS_R_TOP - GLASS_R_BOT) * t
        slab_r  = glass_r + OVERHANG
        twist   = TOTAL_TWIST * t
        z       = BASE_Z + i * FLOOR_PITCH
        mk_floor(i + 1, z, slab_r, twist, ivory)
        if (i + 1) % 10 == 0:
            print(f'    {i + 1}/{FLOORS} floors done')

    # ── Glass curtain wall (tapered cone, open ends) ─────────────────────────
    print('  Creating glass core...')
    gh = FLOORS * FLOOR_PITCH
    bpy.ops.mesh.primitive_cone_add(
        vertices=48,
        radius1=GLASS_R_BOT,
        radius2=GLASS_R_TOP,
        depth=gh,
        location=(0, 0, BASE_Z + gh * 0.5),
        end_fill_type='NOTHING')
    gc = _active()
    gc.name = 'Glass_Core'
    gc.data.materials.append(glass)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    to_col(gc, 'Tower_A')

    # ── Wavy crown parapet ───────────────────────────────────────────────────
    print('  Creating crown parapet...')
    top_t      = (FLOORS - 1) / max(FLOORS - 1, 1)
    top_glass  = GLASS_R_BOT + (GLASS_R_TOP - GLASS_R_BOT) * top_t
    top_slab   = top_glass + OVERHANG
    top_z      = BASE_Z + (FLOORS - 1) * FLOOR_PITCH + SLAB_T
    mk_crown(top_z, top_slab, TOTAL_TWIST, ivory)

    # ── 14 champagne-metal vertical fins ────────────────────────────────────
    print('  Creating vertical fins...')
    fin_h    = FLOORS * FLOOR_PITCH + CROWN_MAX
    fin_zmid = BASE_Z + fin_h * 0.5
    fin_r    = GLASS_R_BOT - 0.01

    for fi in range(FIN_COUNT):
        t_fi  = fi / max(FIN_COUNT - 1, 1)
        angle = -FIN_HALF_ARC + t_fi * 2 * FIN_HALF_ARC
        cx    = math.cos(angle) * fin_r
        cy    = math.sin(angle) * fin_r
        rz    = angle + math.pi / 2
        add_box(f'Fin_{fi + 1:02d}',
                loc=(cx, cy, fin_zmid),
                sz=(FIN_W, FIN_D, fin_h),
                rot=(0, 0, rz),
                mat_ref=champ, col='Structural_Fins')

    # ── Three-level podium ───────────────────────────────────────────────────
    print('  Creating podium...')
    mk_podium_level('Podium_Base', 0.00, 0.30, 3.40, 0.10, stone)
    mk_podium_level('Podium_Mid',  0.30, 0.60, 2.75, 0.08, ivory)
    mk_podium_level('Podium_Top',  0.60, 0.90, 2.10, 0.06, ivory)

    add_cyl('Landscape_Terrace', (0, 0, 0.90),
            r=1.95, depth=0.02, verts=36, mat_ref=land, col='Podium')
    add_cyl('Water_Feature', (1.6, 1.0, 0.31),
            r=0.85, depth=0.02, verts=32, mat_ref=water, col='Podium')
    add_box('Arrival_Canopy', (-2.1, 1.65, 0.86),
            sz=(1.42, 0.78, 0.028), rot=(0, 0, 0.42), mat_ref=champ, col='Podium')

    for ti, (tx, ty, tz) in enumerate([
        (-1.80,  0.90, 0.92), (-1.50, -0.60, 0.92),
        ( 1.65, -0.50, 0.92), (-0.40, -1.65, 0.92),
        ( 0.80,  1.45, 0.92), (-2.25,  0.00, 0.92),
    ]):
        add_cyl(f'Tree_Trunk_{ti+1:02d}', (tx, ty, tz - 0.14),
                r=0.027, depth=0.28, verts=8, mat_ref=stone, col='Podium')
        add_sph(f'Tree_Canopy_{ti+1:02d}', (tx, ty, tz),
                r=0.14, mat_ref=foliag, col='Podium')

    print('  Scene complete.')

    # ── Camera ───────────────────────────────────────────────────────────────
    bpy.ops.object.camera_add(
        location=(10.2, -14.2, 6.8),
        rotation=(math.radians(66), 0, math.radians(36)))
    cam = _active()
    cam.name = 'Arch_Camera'
    cam.data.lens = 50
    bpy.context.scene.camera = cam

    # ── Save .blend ───────────────────────────────────────────────────────────
    print(f'  Saving .blend → {BLEND_OUT}')
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # ── Export GLB ────────────────────────────────────────────────────────────
    print(f'  Exporting GLB → {GLB_OUT}')
    try:
        bpy.ops.export_scene.gltf(
            filepath          = GLB_OUT,
            export_format     = 'GLB',
            use_selection     = False,
            export_apply      = True,
            export_materials  = 'EXPORT',
            export_cameras    = False,
            export_lights     = False,
        )
        ok = True
    except Exception as exc:
        print(f'  GLB export error: {exc}')
        ok = False

    if ok and os.path.exists(GLB_OUT):
        mb  = os.path.getsize(GLB_OUT) / 1_048_576
        cnt = sum(1 for o in bpy.context.scene.objects if o.type == 'MESH')
        print('── EXPORT COMPLETE ─────────────────────────────────────────────')
        print(f'  GLB path   : {GLB_OUT}')
        print(f'  Size       : {mb:.2f} MB')
        print(f'  Mesh count : {cnt}')
        print(f'  Floors     : {FLOORS}  (Tower_A_Floor_01 … Tower_A_Floor_{FLOORS:02d})')
        print(f'  .blend     : {BLEND_OUT}')
        print('────────────────────────────────────────────────────────────────')
    else:
        print('  ERROR: GLB not written.')
        sys.exit(1)


build()
