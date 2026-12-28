"""Tunnel portal and label housing, used four times (mouths in src/scene/courtLayout.ts TUNNELS).

Built in the arena's tunnel-local frame, so the scene only places and turns it like today's coded portal: the mouth plane
is z = 0, the corridor runs 8 m to -z, the frame and the label face the visitor (+z), x is across. Origin at the floor
centre of the mouth. Sizes: opening 4 x 3.2, frame 4.8 x 3.6 x 0.8 (PORTAL), label 3.8 x 0.75 centred 3.9 high (LABEL).
Parts: portal_body (frame, wall panel with its opening, label housing, corridor shell with ribs, floor strip, finished
side walls of the seat gap, stepping up with the lower rows to 3.9 m), light_strips (glow, white: tint per room with the
material's emissive), label_face (plain quad, UV 0..1, the room name is painted on it at run time).
Run: Blender --background --factory-startup --python portal.py -- <out dir>
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, rgb  # noqa: E402

FRAME = rgb("#1a1e26")
PANEL = rgb("#1c2028")
WALL = rgb("#252a33")
FLOORC = rgb("#1d2026")
CEIL = rgb("#171a20")
RIB = rgb("#323841")
STEEL = rgb("#454b56")
HOUSING = rgb("#12151a")

m = Model("portal", floor=False)
m.material("vc", rough=0.6)
m.material("glow", rough=0.4, emit=(1, 1, 1, 1), emit_strength=2.0, vc=False, color=(1, 1, 1, 1))
m.material("label", rough=0.45, vc=False, color=(0.03, 0.03, 0.035, 1))
body = m.part("portal_body", "vc")
strips = m.part("light_strips", "glow", occluder=False, colored=False)
label = m.part("label_face", "label", occluder=False, uv=True, colored=False, keep_winding=True)

D = 8.0  # corridor depth
# --- corridor shell (inner faces x +-2, y 0..3.2) ---
body.box((0, -0.05, -D / 2), (4.6, 0.1, D), FLOORC, bevel=0.0)
for s in (-1, 1):
    body.box((s * 2.15, 1.6, -D / 2), (0.3, 3.2, D), WALL, bevel=0.0)
    body.box((s * 1.97, 0.1, -D / 2), (0.06, 0.2, D - 0.2), STEEL, bevel=0.01, segs=1)  # skirting
    body.box((s * 1.98, 1.05, -D / 2), (0.04, 0.05, D - 0.2), STEEL, bevel=0.008, segs=1)  # rail
body.box((0, 3.35, -D / 2), (4.6, 0.3, D), CEIL, bevel=0.0)
for z in (-1.6, -3.6, -5.6, -7.6):
    body.box((0, 3.12, z), (4.0, 0.18, 0.18), RIB, bevel=0.025, segs=1)
    for s in (-1, 1):
        body.box((s * 1.91, 1.6, z), (0.18, 3.2, 0.18), RIB, bevel=0.025, segs=1)
# a shallow recessed ceiling panel between the ribs
for z in (-0.6, -2.6, -4.6, -6.6):
    body.box((0, 3.18, z), (3.2, 0.04, 1.2), STEEL, bevel=0.008, segs=1)

# --- frame: two posts and a lintel, 0.8 deep, on the visitor's side of the mouth plane ---
for s in (-1, 1):
    body.box((s * 2.2, 1.775, 0.4), (0.4, 3.55, 0.8), FRAME, bevel=0.03, segs=2)
body.box((0, 3.4, 0.4), (4.8, 0.4, 0.8), FRAME, bevel=0.03, segs=2)
for s in (-1, 1):  # plinths
    body.box((s * 2.2, 0.08, 0.42), (0.5, 0.16, 0.86), STEEL, bevel=0.02, segs=1)

# --- wall panel round the opening: 6.8 wide, 4.4 high, at the mouth plane ---
for s in (-1, 1):
    body.box((s * 2.7, 2.2, -0.08), (1.4, 4.4, 0.16), PANEL, bevel=0.0)
body.box((0, 3.8, -0.08), (4.0, 1.2, 0.16), PANEL, bevel=0.0)

# --- label housing on top of the lintel, label face on its front ---
body.box((0, 3.925, 0.46), (4.6, 0.85, 0.92), HOUSING, bevel=0.035, segs=2)
body.box((0, 4.37, 0.46), (4.7, 0.05, 1.0), STEEL, bevel=0.015, segs=1)  # cap
label.poly([(1.9, 3.525, 0.925), (-1.9, 3.525, 0.925), (-1.9, 4.275, 0.925), (1.9, 4.275, 0.925)], None, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
body.box((0, 3.525 - 0.025, 0.925), (3.96, 0.05, 0.03), STEEL, bevel=0.005, segs=1)  # label bezel
body.box((0, 4.275 + 0.025, 0.925), (3.96, 0.05, 0.03), STEEL, bevel=0.005, segs=1)
for s in (-1, 1):
    body.box((s * 1.955, 3.9, 0.925), (0.05, 0.8, 0.03), STEEL, bevel=0.005, segs=1)

# --- the seat gap: floor strip and finished side walls (halfW 3.4), stepping up with the lower rows (treads 1.42 + 0.42 i,
#     0.75 deep, from the mouth plane), the first 3 m beside the court a 1.0 m wall, to the 3.9 m cut line ---
body.box((0, -0.03, 1.5), (6.8, 0.04, 3.0), FLOORC, bevel=0.0)
steps = [(0.0, 3.0, 1.0)] + [(-0.75 * (i + 1), -0.75 * i, 1.42 + 0.42 * i) for i in range(6)] + [(-6.0, -4.5, 3.9)]
profile = [(3.0, 0.0)]
for z0, z1, h in steps:  # top edge from the court end back to the bowl, one riser per row
    profile += [(z1, h), (z0, h)]
profile += [(-6.0, 0.0)]
for s in (-1, 1):
    x0, x1 = (3.4, 3.6) if s > 0 else (-3.6, -3.4)
    body.prism(profile, x0, x1, WALL)
    strips.box((s * 3.386, 0.6, -1.0), (0.012, 0.05, 7.4), None, bevel=0)  # a strip along each wall, tinted per room
# --- light strips: ceiling, floor edges, the reveal of the opening ---
for s in (-1, 1):
    strips.box((s * 1.2, 3.145, -D / 2 - 0.2), (0.08, 0.04, D - 0.4), None, bevel=0)
    strips.box((s * 1.92, 0.04, -D / 2 - 0.2), (0.08, 0.03, D - 0.4), None, bevel=0)
    strips.box((s * 1.98, 1.6, 0.805), (0.05, 3.2, 0.012), None, bevel=0)
strips.box((0, 3.18, 0.805), (3.9, 0.05, 0.012), None, bevel=0)
strips.box((0, 4.34, 0.925), (4.2, 0.03, 0.012), None, bevel=0)

m.bake_ao(dist=1.0, rays=28, floor_val=0.4)
finish(m)
