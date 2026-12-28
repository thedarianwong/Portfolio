"""Courtside audience: one padded folding chair and four seated people, made to be instanced.

Files: courtside_chair.glb (part `chair`, under 60 triangles, dark with a sheen: roughness 0.35) and courtside_people.glb
(four variants x three parts: p0..p3 + `_skin`, `_hair`, `_clothes`; p0 upright, p1 leaning forward, p2 arms up cheering,
p3 turned to a neighbour on its -x side; mirror with scale.x = -1 for the other side).
Origin on the floor at the chair; everything faces -z (the court). A person sits exactly on the chair of courtside_chair.
Tint: every people part has a neutral light vertex colour times baked occlusion. Give each of the three meshes per variant its
own per-instance colour (InstancedMesh.setColorAt or a BatchedMesh instance colour) with material.color white: skin tone on
`_skin`, hair colour on `_hair`, outfit colour on `_clothes` (trousers and shoes are baked near black in the same part, so any
tint still leaves them dark and different from the top). No faces, logos or lettering.
Run: Blender --background --factory-startup --python audience.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, out_dir, rgb  # noqa: E402

DARK = rgb("#1c1f27")
PAD = rgb("#262d44")
FRAME = rgb("#3b404b")

SKIN = (0.92, 0.92, 0.92, 1.0)
HAIR = (0.75, 0.75, 0.75, 1.0)
SHIRT = (0.95, 0.95, 0.95, 1.0)
TROUSERS = (0.10, 0.10, 0.11, 1.0)  # fixed dark whatever the tint: the tint only colours it faintly
SHOES = (0.035, 0.035, 0.04, 1.0)


def quad(part, pts, color):
    part.mesh(pts, [(0, 1, 2, 3)], color, smooth=False)


def chair_geometry(part):
    """Seat and back as the faces a viewer can see, and four slim prism legs: about 50 triangles."""
    hw, f, b, ys, th = 0.225, -0.21, 0.21, 0.45, 0.06
    # seat: top, front, two sides, back
    quad(part, [(-hw, ys + th, f), (hw, ys + th, f), (hw, ys + th, b), (-hw, ys + th, b)], PAD)
    quad(part, [(-hw, ys, f), (hw, ys, f), (hw, ys + th, f), (-hw, ys + th, f)], PAD)
    quad(part, [(hw, ys, f), (hw, ys, b), (hw, ys + th, b), (hw, ys + th, f)], PAD)
    quad(part, [(-hw, ys, b), (-hw, ys, f), (-hw, ys + th, f), (-hw, ys + th, b)], PAD)
    quad(part, [(hw, ys, b), (-hw, ys, b), (-hw, ys + th, b), (hw, ys + th, b)], PAD)
    # back: leans away from the court, front, top, two sides
    y0, y1, lean, bt = ys + th + 0.04, ys + th + 0.42, 0.06, 0.05
    quad(part, [(hw, y0, b - bt), (-hw, y0, b - bt), (-hw, y1, b - bt + lean), (hw, y1, b - bt + lean)], PAD)
    quad(part, [(-hw, y1, b - bt + lean), (hw, y1, b - bt + lean), (hw, y1, b + lean), (-hw, y1, b + lean)], PAD)
    quad(part, [(hw, y0, b - bt), (hw, y1, b - bt + lean), (hw, y1, b + lean), (hw, y0, b)], PAD)
    quad(part, [(-hw, y0, b), (-hw, y1, b + lean), (-hw, y1, b - bt + lean), (-hw, y0, b - bt)], PAD)
    quad(part, [(-hw, y0, b), (hw, y0, b), (hw, y1, b + lean), (-hw, y1, b + lean)], PAD)
    # legs: three-sided prisms (open ends), the back pair a little longer and raked
    for sx in (-1, 1):
        for z, zt in ((f + 0.02, f + 0.03), (b - 0.02, b + 0.05)):
            x = sx * (hw - 0.03)
            r = 0.016
            ring0 = [(x + r * math.cos(a), 0.0, z + r * math.sin(a)) for a in (0, 2.094, 4.189)]
            ring1 = [(x + r * math.cos(a), ys, zt + r * math.sin(a)) for a in (0, 2.094, 4.189)]
            part.mesh(ring0 + ring1, [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], FRAME, smooth=False)


def limb(part, a, b, r0, r1, color, segs=7, cap=False):
    """A tapered limb from point a (radius r0) to b (radius r1), smooth shaded; open at both ends unless `cap`."""
    d = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
    ln = math.sqrt(sum(v * v for v in d))
    mid = tuple((a[i] + b[i]) / 2 for i in range(3))
    part.cyl(mid, r0, ln, color, axis="z", segs=segs, r2=r1, caps=cap, tilt=d)


def loft(part, rings, color, to_world):
    """A smooth tube through elliptical rings [(y, half width, half depth, z centre)], placed by to_world."""
    from mathutils import Vector

    n = 8
    verts = []
    for y, rx, rz, zc in rings:
        for k in range(n):
            a = 2 * math.pi * k / n
            verts.append(tuple(to_world @ Vector((rx * math.cos(a), y, zc + rz * math.sin(a)))))
    faces = []
    for r in range(len(rings) - 1):
        for k in range(n):
            k2 = (k + 1) % n
            faces.append((r * n + k, r * n + k2, (r + 1) * n + k2, (r + 1) * n + k))
    # wind the faces outward: check the first one against the axis
    f = faces[0]
    c = [Vector(verts[i]) for i in f]
    centre = sum(c, Vector()) / 4
    axis = Vector(verts[(len(rings) // 2) * n]) * 0  # placeholder to keep types simple
    nrm = (c[1] - c[0]).cross(c[3] - c[0])
    ring_c = sum((Vector(verts[i]) for i in range(n)), Vector()) / n
    if nrm.dot(centre - ring_c) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    part.mesh(verts, faces, color, smooth=True)
    # close the bottom (the seat of the trousers) so no thigh end shows
    low = list(range(n))
    if nrm.dot(centre - ring_c) < 0:
        pass
    part.mesh(verts[:n], [tuple(low)], color, smooth=True)


SHIRT_RINGS = [(0.46, 0.17, 0.115, 0.0), (0.80, 0.180, 0.112, -0.01), (0.99, 0.205, 0.100, 0.0), (1.06, 0.075, 0.065, 0.0)]


def person(m, tag, torso_lean, torso_yaw, head_off, head_yaw, arms, style="short"):
    from mathutils import Matrix, Vector

    skin = m.part(f"{tag}_skin", "vc")
    hair = m.part(f"{tag}_hair", "vc")
    cl = m.part(f"{tag}_clothes", "vc")
    for p in (skin, hair, cl):
        p.smooth_all = True
    occ = m.part(f"{tag}_chair", "vc")
    occ.export = False
    chair_geometry(occ)
    pivot = Vector((0, 0.55, 0))
    M = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(torso_yaw), 4, "Y") @ Matrix.Rotation(math.radians(-torso_lean), 4, "X") @ Matrix.Translation(-pivot)

    def w(x, y, z):
        return tuple(M @ Vector((x, y, z)))

    loft(cl, SHIRT_RINGS, SHIRT, M)
    # legs: thighs join the hips (inside the shirt's lower ring), shins join the knees; trousers a fixed dark tone, shoes darker
    for sx in (-1, 1):
        hip, knee, ankle = (sx * 0.085, 0.56, 0.04), (sx * 0.10, 0.52, -0.41), (sx * 0.10, 0.10, -0.45)
        limb(cl, hip, knee, 0.095, 0.07, TROUSERS, segs=5, cap=True)
        limb(cl, knee, ankle, 0.07, 0.05, TROUSERS, segs=5)
        cl.sphere((sx * 0.10, 0.055, -0.50), 0.06, SHOES, segs=4, rings=3, s=(1.0, 0.8, 2.0))
    # arms: shoulders sit on the torso's shoulder ring
    for sx, (el, ha) in zip((1, -1), arms):
        sh = w(sx * 0.19, 0.97, 0.0)
        limb(cl, sh, el, 0.058, 0.046, SHIRT, segs=5)
        limb(skin, el, ha, 0.044, 0.032, SKIN, segs=4, cap=True)
    # neck, head and hair cap
    base = M @ Vector((0, 1.07 - 0.0, 0.0))
    hx, hy, hz = base.x + head_off[0], base.y + 0.175 + head_off[1], base.z + head_off[2]
    limb(skin, tuple(base - Vector((0, 0.03, 0))), (hx, hy - 0.06, hz), 0.052, 0.046, SKIN, segs=4)
    skin.sphere((hx, hy, hz), 0.118, SKIN, segs=8, rings=4, s=(0.92, 1.08, 1.0))
    make_hair(hair, (hx, hy, hz), head_yaw, style)


def make_hair(part, head, head_yaw, style):
    """A thick cap from a sphere cut at a hairline on the forehead and down to the ears (short), over the ears and
    to the nape (long), or short plus a ponytail (tied). The cut is done in the head's own frame, so a turned head keeps it."""
    import bmesh

    hx, hy, hz = head
    ya = math.radians(head_yaw)
    cs, sn = math.cos(ya), math.sin(ya)
    new = part.sphere((hx, hy + 0.012, hz), 0.136, HAIR, segs=8, rings=5, s=(0.97, 1.0, 1.03))
    bad = []
    side_low, back_low = {"short": (-0.01, -0.07), "long": (-0.11, -0.17), "tied": (-0.01, -0.07)}[style]
    for f in new:
        for v in f.verts:
            rx, ry, rz = v.co.x - hx, v.co.y - hy, v.co.z - hz
            lx, lz = rx * cs - rz * sn, rx * sn + rz * cs  # head frame: lz < 0 is the face
            if lz < -0.03:
                keep = ry > 0.052 + (0.02 if abs(lx) > 0.07 else 0.0)  # hairline on the forehead, a little lower at the temples
            elif abs(lx) > 0.06:
                keep = ry > side_low
            else:
                keep = ry > back_low
            if not keep:
                bad.append(f)
                break
    bmesh.ops.delete(part.bm, geom=bad, context="FACES")
    part.bm.verts.ensure_lookup_table()
    loose = [v for v in part.bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(part.bm, geom=loose, context="VERTS")
    if style == "long":  # a curtain of hair down the back of the neck
        lc = (0.0, -0.1, 0.1)
        part.box((hx + lc[0] * cs + lc[2] * sn, hy + lc[1], hz - lc[0] * sn + lc[2] * cs), (0.22, 0.2, 0.06), HAIR, bevel=0, r=(0, head_yaw, 0))
    if style == "tied":
        a = (0.0, 0.03, 0.115)
        b = (0.0, -0.13, 0.17)
        wa = (hx + a[0] * cs + a[2] * sn, hy + a[1], hz - a[0] * sn + a[2] * cs)
        wb = (hx + b[0] * cs + b[2] * sn, hy + b[1], hz - b[0] * sn + b[2] * cs)
        limb(part, wa, wb, 0.045, 0.02, HAIR, segs=5, cap=True)


def build_people(folder):
    import bmesh

    m = Model("courtside_people")
    m.material("vc", rough=0.8)
    # (elbow, hand) for the person's +x arm first, then the -x arm
    person(m, "p0", 3, 0, (0, 0, -0.01), 0, [((0.25, 0.78, -0.06), (0.15, 0.64, -0.3)), ((-0.25, 0.78, -0.06), (-0.15, 0.64, -0.3))], "short")
    person(m, "p1", 26, 0, (0, -0.02, -0.07), 0, [((0.23, 0.80, -0.33), (0.08, 0.67, -0.45)), ((-0.23, 0.80, -0.33), (-0.08, 0.67, -0.45))], "tied")
    person(m, "p2", -6, 0, (0, 0.01, 0.03), 0, [((0.36, 1.22, -0.04), (0.34, 1.5, -0.1)), ((-0.36, 1.22, -0.04), (-0.34, 1.5, -0.1))], "long")
    person(m, "p3", 6, 35, (-0.03, 0, -0.03), 55, [((0.20, 0.78, -0.2), (0.14, 0.64, -0.32)), ((-0.33, 0.92, -0.08), (-0.46, 1.04, -0.28))], "short")
    # the four variants stand 4 m apart while the occlusion is baked, so they do not shade each other, then move back
    for k in range(4):
        for p in m.parts:
            if p.name.startswith(f"p{k}_"):
                bmesh.ops.translate(p.bm, verts=p.bm.verts, vec=(4.0 * k, 0, 0))
    m.bake_ao(dist=0.22, rays=24, floor_val=0.62, strength=0.7)
    for k in range(4):
        for p in m.parts:
            if p.name.startswith(f"p{k}_"):
                bmesh.ops.translate(p.bm, verts=p.bm.verts, vec=(-4.0 * k, 0, 0))
    m.export(folder)


def build_chair(folder):
    m = Model("courtside_chair")
    m.material("vc", rough=0.35)
    c = m.part("chair", "vc", keep_winding=True)
    chair_geometry(c)
    m.bake_ao(dist=0.4, rays=20, floor_val=0.5)
    m.export(folder)


folder = out_dir()
build_chair(folder)
build_people(folder)
