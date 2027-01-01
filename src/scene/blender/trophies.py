"""Hall of Fame trophies (blank: no engraving, no lettering, no logo): a hero cup, a medal with its ribbon, a star trophy.

Smooth lathes with rounded profiles (Catmull-Rom through hand-set points), tube handles swept along arcs, a star with bevelled
edges. Neutral light vertex colour times baked occlusion; the scene tints them gold or silver and shades them as metal.
Origins: hero_cup and star_trophy on the floor under the middle (height 1.0 and 0.62), medal at the middle of its disc
(diameter 1.0, face towards -z, the loop at the top), ribbon from the loop upwards (1.9 long, two strips meeting at the loop).
Run: Blender --background --factory-startup --python trophies.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from common import Model, finish  # noqa: E402

LIGHT = (0.92, 0.92, 0.92, 1.0)
SEG = 16  # steps round a lathe

m = Model("trophies", floor=False)
m.material("vc", rough=0.4)


def smooth_profile(pts, per=4):
    """Catmull-Rom through (r, y) points, `per` samples between each pair."""
    out = []
    n = len(pts)
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]
        for k in range(per):
            t = k / per
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def lathe(part, prof, seg=SEG, yz=False):
    """Revolve (r, y) points round y. yz: turn the axis to z (a medal faces -z)."""
    verts, faces = [], []
    n = len(prof)
    for j in range(seg):
        a = 2 * math.pi * j / seg
        for r, y in prof:
            x, z = r * math.cos(a), r * math.sin(a)
            verts.append((x, z, y) if yz else (x, y, z))  # yz: axis along z, y of the profile becomes the depth (towards +z)
    for j in range(seg):
        j2 = (j + 1) % seg
        for i in range(n - 1):
            a, b, c, d = j * n + i, j * n + i + 1, j2 * n + i + 1, j2 * n + i
            faces.append((a, d, c, b))
    part.mesh(verts, faces, LIGHT)


def sweep(part, path, radius, seg=8):
    """A tube of constant radius along a polyline."""
    verts, faces = [], []
    n = len(path)
    for i, p in enumerate(path):
        p = Vector(p)
        t = (Vector(path[min(i + 1, n - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        side = t.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(t).normalized()
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(tuple(p + side * math.cos(a) * radius + up * math.sin(a) * radius))
    for i in range(n - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            faces.append((i * seg + k, i * seg + k2, (i + 1) * seg + k2, (i + 1) * seg + k))
    part.mesh(verts, faces, LIGHT)


# ---- Hero cup: height 1, foot to rim --------------------------------------------------------------------------------
cup = m.part("hero_cup", "vc")
cup.smooth_all = True
outer = [(0.001, 0.0), (0.26, 0.0), (0.30, 0.012), (0.30, 0.04), (0.25, 0.07), (0.15, 0.09), (0.09, 0.13), (0.075, 0.2), (0.07, 0.29),
         (0.115, 0.335), (0.125, 0.365), (0.085, 0.395), (0.07, 0.43), (0.08, 0.5), (0.15, 0.56), (0.24, 0.66), (0.30, 0.78), (0.325, 0.9),
         (0.33, 0.975), (0.32, 0.995)]
inner = [(0.295, 0.995), (0.285, 0.965), (0.27, 0.85), (0.22, 0.72), (0.12, 0.64), (0.001, 0.61)]
lathe(cup, smooth_profile(outer, 1) + inner)
for s in (-1, 1):
    # a handle: a half ellipse out from the bowl and back in lower down
    loop = []
    for k in range(13):
        a = -math.pi / 2 + math.pi * k / 12
        loop.append((s * (0.285 + 0.17 * math.cos(a)), 0.70 + 0.15 * math.sin(a), 0.0))
    sweep(cup, loop, 0.022, seg=6)

# ---- Star trophy: a bevelled star on a stem, on a round base ----------------------------------------------------
star = m.part("star_trophy", "vc")
star.smooth_all = False
lathe(star, smooth_profile([(0.001, 0.0), (0.2, 0.0), (0.22, 0.02), (0.2, 0.05), (0.12, 0.08), (0.05, 0.12), (0.035, 0.2), (0.045, 0.3), (0.03, 0.34)], 2), seg=SEG)
cy = 0.62 - 0.2
outline = []
for i in range(10):
    r = 0.2 if i % 2 == 0 else 0.085
    a = math.pi / 2 + i * math.pi / 5
    outline.append((math.cos(a) * r, math.sin(a) * r))
layers = [(-0.035, 0.84), (-0.02, 1.0), (0.02, 1.0), (0.035, 0.84)]  # (z, scale): chamfered edges front and back
rings = [[(x * s, cy + y * s, z) for x, y in outline] for z, s in layers]
verts = [p for ring in rings for p in ring]
faces = []
for li in range(3):
    for i in range(10):
        j = (i + 1) % 10
        faces.append((li * 10 + i, li * 10 + j, (li + 1) * 10 + j, (li + 1) * 10 + i))
# caps: fan to a centre vertex on each face
front_c, back_c = len(verts), len(verts) + 1
cverts = verts + [(0, cy, 0.035), (0, cy, -0.035)]
cfaces = []
for i in range(10):
    j = (i + 1) % 10
    cfaces.append((30 + j, 30 + i, front_c))
    cfaces.append((i, j, back_c))
star.mesh(cverts, faces + cfaces, LIGHT, smooth=False)

# ---- Medal: a disc with a raised rim and a plain recessed field, and a loop on top ----------------------------------
med = m.part("medal", "vc")
med.smooth_all = True
disc = [(0.001, 0.0), (0.2, 0.0), (0.38, 0.0), (0.47, 0.02), (0.5, 0.05), (0.5, 0.09), (0.47, 0.115), (0.43, 0.11), (0.41, 0.085), (0.38, 0.065), (0.2, 0.06), (0.1, 0.075), (0.001, 0.085)]
lathe(med, smooth_profile(disc, 1), seg=SEG, yz=True)
med.torus((0.0, 0.58, 0.04), 0.055, 0.016, LIGHT, axis="z", u=14, v=6)

# ---- Ribbon: two strips from the loop, meeting in a V -----------------------------------------------------------------
rib = m.part("ribbon", "vc")
rib.smooth_all = True
for s in (-1, 1):
    rib.beam((0.0, 0.64, 0.05), (s * 0.3, 0.64 + 1.7, 0.05), 0.012, 0.16, LIGHT, bevel=0.002, segs=1, roll=90)

m.bake_ao(dist=0.25, rays=20, floor_val=0.55)
finish(m)
