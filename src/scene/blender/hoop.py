"""Hoop: padded stand and pole, arm and brace, board with glass and painted square, rim, net.

Origin on the floor under the pole; the board faces -z (the court). Matches src/scene/courtLayout.ts: the board
is 1.8 m from the pole, the rim centre 2.18 m, rim 3.05 m. Placed at the baseline, turned to face the court.
Run: Blender --background --factory-startup --python hoop.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, rgb  # noqa: E402

STEEL = rgb("#4a505c")
DARK = rgb("#262a32")
PAD = rgb("#2850a0")
PAD_TOP = rgb("#3d6fd0")
WHITE = rgb("#e8ecf2")
NET = rgb("#dfe4ec")

RIM_H = 3.05
BOARD_Z = -1.8
BOARD_Y = RIM_H + 0.3
RIM_Z = -2.18

m = Model("hoop")
m.material("vc", rough=0.55)
m.material("glow", rough=0.4, emit=(1.0, 0.36, 0.06, 1), emit_strength=1.4, vc=False, color=(1.0, 0.25, 0.03, 1))
m.material("glass", rough=0.05, alpha=0.28, color=(0.75, 0.85, 0.95, 1), vc=False, double=True)

body = m.part("hoop_body", "vc")
rim = m.part("rim", "glow", occluder=False, colored=False)
glass = m.part("board_glass", "glass", occluder=False, colored=False)

# Stand: padded base and padded pole foot
body.box((0, 0.6, 0), (0.8, 1.2, 0.5), PAD, bevel=0.07, segs=3)
body.box((0, 1.21, 0), (0.7, 0.04, 0.42), PAD_TOP, bevel=0.015)
body.box((0, 0.5, -0.255), (0.62, 0.08, 0.012), PAD_TOP, bevel=0.004, segs=1)  # a plain stripe, no lettering
body.box((0, 0.04, 0), (0.9, 0.08, 0.7), DARK, bevel=0.02)  # base plate
# Pole, collar, arm, brace
body.box((0, 2.4, 0), (0.2, 2.4, 0.2), STEEL, bevel=0.02)
body.box((0, 3.4, 0), (0.28, 0.3, 0.28), DARK, bevel=0.03)
body.box((0, 3.64, 0), (0.24, 0.1, 0.24), DARK, bevel=0.02)
body.box((0, 3.4, BOARD_Z / 2 - 0.1), (0.12, 0.12, abs(BOARD_Z) - 0.2), STEEL, bevel=0.015)
body.beam((0, 2.2, -0.08), (0, 3.3, -1.42), 0.08, 0.1, STEEL, bevel=0.01)
# Support plate behind the glass
body.box((0, BOARD_Y, BOARD_Z + 0.09), (0.55, 0.8, 0.06), DARK, bevel=0.01)
# Board frame: top, bottom (padded), sides
bw, bh = 1.8, 1.05
body.box((0, BOARD_Y + bh / 2 + 0.03, BOARD_Z), (bw + 0.12, 0.07, 0.1), DARK, bevel=0.012)
body.box((0, BOARD_Y - bh / 2 - 0.03, BOARD_Z), (bw + 0.12, 0.07, 0.1), DARK, bevel=0.012)
body.box((0, BOARD_Y - bh / 2 - 0.085, BOARD_Z - 0.01), (bw + 0.12, 0.05, 0.12), PAD, bevel=0.02, segs=2)  # padded lower edge
for sx in (-1, 1):
    body.box((sx * (bw / 2 + 0.03), BOARD_Y, BOARD_Z), (0.07, bh + 0.14, 0.1), DARK, bevel=0.012)
# Glass slab
glass.box((0, BOARD_Y, BOARD_Z), (bw, bh, 0.04), None, bevel=0.0)
# Painted square, 0.59 x 0.45 above the rim, on the court side of the glass
yc = RIM_H + 0.375
fz = BOARD_Z - 0.0215
lw = 0.03
body.box((0, yc - 0.225 + lw / 2, fz), (0.59, lw, 0.004), WHITE, bevel=0)
body.box((0, yc + 0.225 - lw / 2, fz), (0.59, lw, 0.004), WHITE, bevel=0)
for sx in (-1, 1):
    body.box((sx * (0.295 - lw / 2), yc, fz), (lw, 0.45, 0.004), WHITE, bevel=0)
# Rim bracket and rim
body.box((0, RIM_H - 0.01, BOARD_Z - 0.095), (0.2, 0.025, 0.15), DARK, bevel=0.006)
body.box((0, RIM_H - 0.01, BOARD_Z - 0.03), (0.08, 0.1, 0.05), DARK, bevel=0.006)
rim.torus((0, RIM_H, RIM_Z), 0.228, 0.0105, None, axis="y", u=32, v=8)

# Net: 12 strands each way, twisting a diamond, as thin three-sided tubes
R0, R1, DEPTH, STRANDS, SEGS, TUBE = 0.228, 0.13, 0.42, 12, 4, 0.0045


def pt(theta, t):
    r = R0 + (R1 - R0) * t
    return (r * math.sin(theta), RIM_H - 0.01 - DEPTH * t, RIM_Z + r * math.cos(theta))


def tube(a, b, rad):
    ax, ay, az = a
    bx, by, bz = b
    dx, dy, dz = bx - ax, by - ay, bz - az
    ln = math.sqrt(dx * dx + dy * dy + dz * dz)
    # any vector not parallel to the segment
    ux, uy, uz = (1, 0, 0) if abs(dx) < 0.9 * ln else (0, 0, 1)
    nx, ny, nz = dy * uz - dz * uy, dz * ux - dx * uz, dx * uy - dy * ux
    nl = math.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / nl, ny / nl, nz / nl
    mx, my, mz = dy * nz - dz * ny, dz * nx - dx * nz, dx * ny - dy * nx
    ml = math.sqrt(mx * mx + my * my + mz * mz)
    mx, my, mz = mx / ml, my / ml, mz / ml
    ring = []
    for k in range(3):
        ang = 2 * math.pi * k / 3
        ox = rad * (math.cos(ang) * nx + math.sin(ang) * mx)
        oy = rad * (math.cos(ang) * ny + math.sin(ang) * my)
        oz = rad * (math.cos(ang) * nz + math.sin(ang) * mz)
        ring.append((ox, oy, oz))
    verts = [(ax + o[0], ay + o[1], az + o[2]) for o in ring] + [(bx + o[0], by + o[1], bz + o[2]) for o in ring]
    body.mesh(verts, [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], NET, smooth=False)


for direction in (1, -1):
    for s in range(STRANDS):
        th0 = 2 * math.pi * s / STRANDS
        for k in range(SEGS):
            t0, t1 = k / SEGS, (k + 1) / SEGS
            a = pt(th0 + direction * t0 * 2 * math.pi / STRANDS * 1.0, t0)
            b = pt(th0 + direction * t1 * 2 * math.pi / STRANDS * 1.0, t1)
            tube(a, b, TUBE)
# Net's bottom ring and the loops where it hangs from the rim
body.torus((0, RIM_H - 0.01 - DEPTH, RIM_Z), R1, 0.006, NET, axis="y", u=16, v=4)

m.bake_ao(dist=0.8, rays=32, floor_val=0.35)
finish(m)
