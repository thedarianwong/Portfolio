"""Courtside audience: one padded folding chair and four seated people, made to be instanced.

Files: courtside_chair.glb (part `chair`, under 60 triangles, dark with a sheen: roughness 0.35) and courtside_people.glb
(four variants x three parts: p0..p3 + `_skin`, `_hair`, `_clothes`; p0 upright, p1 leaning forward, p2 arms up cheering,
p3 turned to a neighbour on its -x side; mirror with scale.x = -1 for the other side).
Origin on the floor at the chair; everything faces -z (the court). A person sits exactly on the chair of courtside_chair.
Tint: every people part has a neutral light vertex colour times baked occlusion. Give each of the three meshes per variant its
own per-instance colour (InstancedMesh.setColorAt or a BatchedMesh instance colour) with material.color white: skin tone on
`_skin`, hair colour on `_hair`, outfit colour on `_clothes` (trousers and shoes are baked darker in the same part, so a
tint gives a darker bottom half, like a two-piece outfit). No faces, logos or lettering.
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
TROUSERS = (0.5, 0.5, 0.5, 1.0)
SHOES = (0.18, 0.18, 0.18, 1.0)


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


def limb(part, a, b, r0, r1, color, segs=5, cap=False):
    """A tapered five-sided limb from point a (radius r0) to b (radius r1); open at the joint end, capped at the free end if `cap`."""
    d = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
    ln = math.sqrt(sum(v * v for v in d))
    mid = tuple((a[i] + b[i]) / 2 for i in range(3))
    # cyl: radius1 at -axis end, radius2 at +axis end, along the tilt direction
    part.cyl(mid, r0, ln, color, axis="z", segs=segs, r2=r1, caps=False, tilt=d)
    if cap:
        end = [(b[0] + r1 * math.cos(2 * math.pi * k / segs), b[1], b[2] + r1 * math.sin(2 * math.pi * k / segs)) for k in range(segs)]
        part.mesh(end, [tuple(range(segs))], color, smooth=False)


def person(m, tag, torso_lean, torso_yaw, head_at, head_yaw, arms, hair_back=0.04):
    skin = m.part(f"{tag}_skin", "vc")
    hair = m.part(f"{tag}_hair", "vc")
    cl = m.part(f"{tag}_clothes", "vc")
    occ = m.part(f"{tag}_chair", "vc")
    occ.export = False
    chair_geometry(occ)
    lean = math.radians(torso_lean)
    top = (0.0, 0.6 + 0.48 * math.cos(lean), -0.48 * math.sin(lean))
    # torso (shirt) and hips
    cl.box((top[0] * 0.5, 0.6 + 0.24 * math.cos(lean) + 0.0, top[2] * 0.5), (0.40, 0.5, 0.23), SHIRT, bevel=0, r=(-torso_lean, torso_yaw, 0))
    for sx in (-1, 1):
        hip = (sx * 0.09, 0.55, 0.0)
        knee = (sx * 0.10, 0.53, -0.40)
        ankle = (sx * 0.10, 0.09, -0.43)
        limb(cl, hip, knee, 0.075, 0.06, TROUSERS)
        limb(cl, knee, ankle, 0.06, 0.045, TROUSERS)
        cl.box((sx * 0.10, 0.04, -0.50), (0.1, 0.07, 0.25), SHOES, bevel=0)
    # arms: (left shoulder, elbow, hand, right shoulder, elbow, hand) in the chair frame
    for sh, el, ha in arms:
        limb(cl, sh, el, 0.055, 0.045, SHIRT)
        limb(skin, el, ha, 0.04, 0.032, SKIN, cap=True)
    # head, and hair as a cap on the back and top of it
    hx, hy, hz = head_at
    hy -= 0.05  # seats the head on the shoulders without a neck part
    skin.sphere((hx, hy, hz), 0.122, SKIN, segs=6, rings=4, s=(0.88, 1.1, 1.0))
    ya = math.radians(head_yaw)
    bx, bz = math.sin(ya) * hair_back, math.cos(ya) * hair_back
    hair.sphere((hx + bx, hy + 0.03, hz + bz), 0.133, HAIR, segs=6, rings=3, s=(0.95, 0.9, 1.0))


def build_people(folder):
    m = Model("courtside_people")
    m.material("vc", rough=0.8)
    # p0 upright, hands on thighs
    sh = (0.2, 1.0, 0.0)
    person(m, "p0", 4, 0, (0.0, 1.26, -0.02), 0, [((0.2, 1.0, 0.0), (0.25, 0.78, -0.08), (0.15, 0.62, -0.3)), ((-0.2, 1.0, 0.0), (-0.25, 0.78, -0.08), (-0.15, 0.62, -0.3))])
    # p1 leaning forward, elbows on knees
    person(m, "p1", 26, 0, (0.0, 1.2, -0.33), 0, [((0.2, 1.0, -0.2), (0.22, 0.78, -0.33), (0.07, 0.66, -0.44)), ((-0.2, 1.0, -0.2), (-0.22, 0.78, -0.33), (-0.07, 0.66, -0.44))])
    # p2 cheering, both arms up, head back a little
    person(m, "p2", -6, 0, (0.0, 1.28, 0.02), 0, [((0.2, 1.0, 0.0), (0.36, 1.22, -0.04), (0.34, 1.5, -0.1)), ((-0.2, 1.0, 0.0), (-0.36, 1.22, -0.04), (-0.34, 1.5, -0.1))])
    # p3 turned to the neighbour on its -x side: body 35 degrees, head 55, one hand out
    person(m, "p3", 6, 35, (-0.05, 1.25, -0.04), 55, [((0.164, 1.0, -0.115), (0.2, 0.78, -0.2), (0.14, 0.62, -0.32)), ((-0.164, 1.0, 0.115), (-0.33, 0.92, -0.08), (-0.46, 1.04, -0.28))])
    # the four variants stand 4 m apart while the occlusion is baked, so they do not shade each other, then move back
    import bmesh

    for k in range(4):
        for p in m.parts:
            if p.name.startswith(f"p{k}_"):
                bmesh.ops.translate(p.bm, verts=p.bm.verts, vec=(4.0 * k, 0, 0))
    m.bake_ao(dist=0.45, rays=24, floor_val=0.45)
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
