"""The cuts in the stands, right half: for the two tunnels at x > 0 (work in front, research behind), the concrete side walls
of the cut with their handrails, the face with its opening and the slim sign bed, and the corridor behind it. Mirror the model
with scale.x = -1 for the left half (projects, press); it is built from the same numbers as bowl_half (layout.py), so the seat
rows and the walls meet exactly at all four cuts.

World coordinates (origin the centre spot), like bowl_half. Each tunnel's own frame, for the scene's materials: x across, z minus
the distance behind the mouth; the mouth plane is z = 0, the cut runs to the face at z = -4.3, the corridor to z = -9.
Parts: front_body, front_strips (work), back_body, back_strips (research). `_body` is vertex colour `vc`; `_strips` are `glow`
(white; the scene tints them with the room's colour): thin lines on the opening's inner edge, the sign's rim and along the
corridor. The sign itself is not here: the scene paints it on a plane at the face, 0.02 in front of it, inside the bezel.
Run: Blender --background --factory-startup --python portal.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, rgb  # noqa: E402
from layout import (  # noqa: E402
    CORRIDOR_END, CUT, FACE_H, FACE_THICK, LOWER, OPEN_H, OPEN_W, SIGN, STEP_ABOVE, TUNNELS, cross, tread, to_world, yaw_deg,
)

WALL = rgb("#2a2e37")  # the same concrete as the bowl's treads
JOINT = rgb("#14171c")
PLINTH = rgb("#1b1e25")
COPING = rgb("#3a404c")
WALL_TOP = rgb("#343a47")
FACE = rgb("#23272f")
FRAME_DARK = rgb("#14171d")
FLOORC = rgb("#1b1e24")
CEIL = rgb("#15181e")
CORR_WALL = rgb("#20242c")
RIB = rgb("#2d323b")
STEEL = rgb("#454b56")
RAIL = rgb("#5a6170")

m = Model("portal", floor=False)
m.material("vc", rough=0.7)
m.material("glow", rough=0.4, emit=(1, 1, 1, 1), emit_strength=2.0, vc=False, color=(1, 1, 1, 1))
parts = {}
for tunnel in TUNNELS:
    kind = tunnel[4]
    parts[kind] = (m.part(f"{kind}_body", "vc"), m.part(f"{kind}_strips", "glow", occluder=False, colored=False))

FACE_Z = -CUT["face"]


def box(t, part, c, size, color, bevel=0.0, segs=1):
    """A box in a tunnel's frame (c: across, y, z = minus along; size the same axes)."""
    part.box(to_world(t, c[0], c[1], c[2]), size, color, bevel=bevel, segs=segs, r=(0, yaw_deg(t), 0))


def skew_prism(part, pin, pout, color):
    """A solid from two planar profiles (world points, equal counts): inner face, outer face and the strips between."""
    n = len(pin)
    verts = pin + pout
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    part.mesh(verts, faces, color, smooth=False)


def side_wall(t, part, side):
    """The wall along one side of the cut: a plain wall with one straight coping that follows the pitch of the rows (0.2 above the treads'
    front edges), panel joints on its inside face, and a continuous handrail on slim posts. The steps show only in the rows behind it."""
    rows = [i for i in range(LOWER["rows"]) if cross(t, LOWER["r0"] + i * LOWER["depth"], side * (CUT["halfW"] + CUT["wall"] / 2)) < CUT["face"]]
    face = CUT["face"]
    xm = side * (CUT["halfW"] + CUT["wall"] / 2)
    # the pitch line: least squares through the rows' front edges (where each riser meets its tread), lifted 0.2
    pts = [(cross(t, LOWER["r0"] + i * LOWER["depth"], xm), tread(LOWER, i) + STEP_ABOVE) for i in rows]
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    k = sum((p[0] - mx) * (p[1] - my) for p in pts) / sum((p[0] - mx) ** 2 for p in pts)
    top = lambda a: my + k * (a - mx)  # noqa: E731

    xin, xout = side * CUT["halfW"], side * (CUT["halfW"] + CUT["wall"])
    a_in, a_out = cross(t, LOWER["r0"], xin), cross(t, LOWER["r0"], xout)
    pin = [(a_in, 0.0), (a_in, top(a_in)), (face, top(face)), (face, 0.0)]
    pout = [(a_out, 0.0), (a_out, top(a_out)), (face, top(face)), (face, 0.0)]
    # the wall itself, in the joint colour: the panels below stand a hair proud of it, so the gaps between them read as joints
    skew_prism(part, [to_world(t, xin, y, -a) for a, y in pin], [to_world(t, xout, y, -a) for a, y in pout], JOINT)
    # panels on the inside face, about 1.2 m wide, each a little different
    length = face - a_in
    count = max(2, round(length / 1.2))
    for j in range(count):
        u0, u1 = a_in + length * j / count + 0.015, a_in + length * (j + 1) / count - 0.015
        tone = 0.94 + 0.12 * (((j * 7 + (3 if side > 0 else 0) + (5 if t[4] == "back" else 0)) % 5) / 4)
        col = tuple(c * tone for c in WALL[:3]) + (1.0,)
        h0, h1 = top(u0) - 0.03, top(u1) - 0.03
        hm = (h0 + h1) / 2
        # a box that follows the slope would be skewed: a flat box up to the lower top edge, and a wedge cap above it by two boxes is
        # overkill for panels this narrow, so each panel is a box to its own mean height
        box(t, part, (xin - side * 0.0075, hm / 2, -(u0 + u1) / 2), (0.015, hm, u1 - u0), col)
    # a darker plinth along the foot of the wall
    box(t, part, (xin - side * 0.012, 0.15, -(a_in + face) / 2), (0.024, 0.3, face - a_in), PLINTH)
    # the coping: one slab along the pitch line, a little wider than the wall; the rail above it, with slim posts
    ang = math.degrees(math.atan(k))
    ln = math.hypot(face - a_in, top(face) - top(a_in))
    mid_a = (a_in + face) / 2
    xc = side * (CUT["halfW"] + CUT["wall"] / 2)
    part.box(to_world(t, xc, top(mid_a) + 0.025, -mid_a), (0.32, 0.05, ln), COPING, bevel=0.012, segs=1, r=(ang, yaw_deg(t), 0))
    rail_h = 0.95
    part.box(to_world(t, xc, top(mid_a) + 0.05 + rail_h, -mid_a), (0.05, 0.05, ln), RAIL, bevel=0.01, segs=1, r=(ang, yaw_deg(t), 0))
    npost = max(3, round(ln / 1.5) + 1)
    for j in range(npost):
        a = a_in + 0.12 + (face - a_in - 0.24) * j / (npost - 1)
        part.box(to_world(t, xc, (top(a) + 0.05 + rail_h / 2), -a), (0.04, rail_h, 0.04), RAIL, bevel=0.006, segs=1, r=(0, yaw_deg(t), 0))


def build(t):
    body, strips = parts[t[4]]
    for side in (-1, 1):
        side_wall(t, body, side)
    # the face: two jambs and the lintel (the opening OPEN_W x OPEN_H), from the floor to FACE_H, FACE_THICK deep
    zc = FACE_Z - FACE_THICK / 2
    jamb_w = (CUT["halfW"] + CUT["wall"]) - OPEN_W / 2
    for s in (-1, 1):
        box(t, body, (s * (OPEN_W / 2 + jamb_w / 2), FACE_H / 2, zc), (jamb_w, FACE_H, FACE_THICK), FACE)
    box(t, body, (0, (OPEN_H + FACE_H) / 2, zc), (OPEN_W, FACE_H - OPEN_H, FACE_THICK), FACE)
    box(t, body, (0, FACE_H + 0.02, zc), (CUT["halfW"] * 2 + CUT["wall"] * 2, 0.04, FACE_THICK + 0.04), WALL_TOP)  # cap
    # the sign's bed: a slim bezel set into the lintel, and a thin rim of the room's colour just inside it
    sy, sw, sh, bz = SIGN["y"], SIGN["w"], SIGN["h"], SIGN["bezel"]
    zf = FACE_Z + SIGN["proud"] / 2
    box(t, body, (0, sy + sh / 2 + bz / 2, zf), (sw + 2 * bz, bz, SIGN["proud"]), FRAME_DARK)
    box(t, body, (0, sy - sh / 2 - bz / 2, zf), (sw + 2 * bz, bz, SIGN["proud"]), FRAME_DARK)
    for s in (-1, 1):
        box(t, body, (s * (sw / 2 + bz / 2), sy, zf), (bz, sh, SIGN["proud"]), FRAME_DARK)
    for yy in (sy + sh / 2 - 0.006, sy - sh / 2 + 0.006):
        box(t, strips, (0, yy, FACE_Z + SIGN["proud"] + 0.001), (sw, 0.012, 0.004), None)
    for s in (-1, 1):
        box(t, strips, (s * (sw / 2 - 0.006), sy, FACE_Z + SIGN["proud"] + 0.001), (0.012, sh, 0.004), None)
    # a thin strip on the opening's inner edge
    for s in (-1, 1):
        box(t, strips, (s * (OPEN_W / 2 - 0.006), OPEN_H / 2, zc), (0.012, OPEN_H - 0.1, 0.16), None)
    box(t, strips, (0, OPEN_H - 0.006, zc), (OPEN_W - 0.1, 0.012, 0.16), None)
    # the corridor behind the face
    z0, z1 = FACE_Z - FACE_THICK, -CORRIDOR_END
    ln, zm = z0 - z1, (z0 + z1) / 2
    box(t, body, (0, -0.05, (FACE_Z + z1) / 2), (OPEN_W + 1.2, 0.1, FACE_Z - z1), FLOORC)
    for s in (-1, 1):
        box(t, body, (s * (OPEN_W / 2 + 0.3), 1.7, zm), (0.6, 3.4, ln), CORR_WALL)
        box(t, body, (s * (OPEN_W / 2 - 0.03), 0.1, zm), (0.06, 0.2, ln - 0.1), STEEL, bevel=0.01)  # skirting
        box(t, body, (s * (OPEN_W / 2 - 0.02), 1.05, zm), (0.04, 0.05, ln - 0.1), STEEL, bevel=0.008)  # rail
    box(t, body, (0, OPEN_H + 0.15, (FACE_Z + z1) / 2), (OPEN_W + 1.2, 0.3, FACE_Z - z1), CEIL)
    for z in (-5.5, -7.1, -8.7):
        box(t, body, (0, OPEN_H - 0.08, z), (OPEN_W, 0.18, 0.18), RIB, bevel=0.025)
        for s in (-1, 1):
            box(t, body, (s * (OPEN_W / 2 - 0.09), OPEN_H / 2, z), (0.18, OPEN_H, 0.18), RIB, bevel=0.025)
    for s in (-1, 1):
        box(t, strips, (s * 1.2, OPEN_H - 0.055, zm), (0.08, 0.04, ln - 0.2), None)
        box(t, strips, (s * (OPEN_W / 2 - 0.08), 0.04, zm), (0.08, 0.03, ln - 0.2), None)


for tunnel in TUNNELS:
    build(tunnel)

m.bake_ao(dist=1.0, rays=24, floor_val=0.45)
finish(m)
