"""Jumbotron: four screens, a ring screen under them, speakers, lights and the hanging frame.

Origin at the centre of the body (courtLayout JUMBO x, y, z), body 6.4 wide (x), 3.0 high, 2.4 deep (z); the hanging
frame rises another 1.2 m above the body. The front screen faces -z.
Screens are separate plain parts with clean 0..1 UVs, painted at run time: screen_n (-z), screen_s (+z), screen_e (+x),
screen_w (-x), screen_ring (u runs once round the ring, counter-clockwise seen from above; v 0 bottom, 1 top).
Run: Blender --background --factory-startup --python jumbotron.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, rgb  # noqa: E402

BODY = rgb("#3b424e")
DARK = rgb("#1a1d23")
STEEL = rgb("#5a616d")
GRILLE = rgb("#0d0f12")
CONE = rgb("#2a2e36")
BLACK = (0.02, 0.02, 0.025, 1)

m = Model("jumbotron", floor=False)
m.material("vc", rough=0.5)
m.material("glow", rough=0.4, emit=(1.0, 0.93, 0.8, 1), emit_strength=2.2, vc=False, color=(1.0, 0.93, 0.8, 1))
m.material("screen", rough=0.25, vc=False, color=(0.02, 0.02, 0.025, 1))

frame = m.part("jumbo_frame", "vc")
frame.default_segs = 1
bar = m.part("light_bar", "glow", occluder=False, colored=False)
scr = {k: m.part("screen_" + k, "screen", occluder=False, uv=True, colored=False, keep_winding=True) for k in ("n", "s", "e", "w", "ring")}

Y0, Y1 = -0.88, 1.28  # screens
SW, SD = 3.0, 1.0  # screen half widths: long faces, short faces
ZP, XP = 1.16, 3.16  # screen planes (recessed 0.04 behind the post faces)

# --- screens (viewer's bottom-left, bottom-right, top-right, top-left) ---
uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
scr["n"].poly([(SW, Y0, -ZP), (-SW, Y0, -ZP), (-SW, Y1, -ZP), (SW, Y1, -ZP)], None, uvs=uv)
scr["s"].poly([(-SW, Y0, ZP), (SW, Y0, ZP), (SW, Y1, ZP), (-SW, Y1, ZP)], None, uvs=uv)
scr["e"].poly([(XP, Y0, SD), (XP, Y0, -SD), (XP, Y1, -SD), (XP, Y1, SD)], None, uvs=uv)
scr["w"].poly([(-XP, Y0, -SD), (-XP, Y0, SD), (-XP, Y1, SD), (-XP, Y1, -SD)], None, uvs=uv)

# --- body ---
frame.box((0, 1.39, 0), (6.4, 0.22, 2.4), BODY, bevel=0.03, segs=2)  # top cap
frame.box((0, -0.94, 0), (6.4, 0.12, 2.4), BODY, bevel=0.025, segs=2)  # bottom bezel
for sx in (-1, 1):
    for sz in (-1, 1):
        frame.box((sx * 3.09, 0.2, sz * 1.09), (0.22, 2.16, 0.22), DARK, bevel=0.02)  # corner posts
# thin bezel lips round each screen
for sz in (-1, 1):
    frame.box((0, 1.25, sz * 1.19), (6.0, 0.05, 0.05), DARK, bevel=0.01, segs=1)
    frame.box((0, -0.85, sz * 1.19), (6.0, 0.05, 0.05), DARK, bevel=0.01, segs=1)
for sx in (-1, 1):
    frame.box((sx * 3.19, 1.25, 0), (0.05, 0.05, 1.96), DARK, bevel=0.01, segs=1)
    frame.box((sx * 3.19, -0.85, 0), (0.05, 0.05, 1.96), DARK, bevel=0.01, segs=1)
# a dark core behind the screens so nothing shows through the gaps
frame.box((0, 0.2, 0), (5.9, 2.16, 2.0), GRILLE, bevel=0)

# --- ring screen under the body: a rounded rectangle band, tilted in at the bottom ---
A, B, RC = 2.95, 0.95, 0.5
YT, YB = -1.0, -1.34
STEPS = 8


def ring_path(a, b, r):
    """Points round a rounded rectangle, counter-clockwise seen from above with x right and z down the page; with outward normals."""
    pts = []
    corners = [((a - r, b - r), 90, 0), ((a - r, -(b - r)), 0, -90), ((-(a - r), -(b - r)), -90, -180), ((-(a - r), b - r), 180, 90)]
    for (cx, cz), p0, p1 in corners:
        for i in range(STEPS + 1):
            ph = math.radians(p0 + (p1 - p0) * i / STEPS)
            pts.append((cx + r * math.cos(ph), cz + r * math.sin(ph)))
    return pts


top = ring_path(A, B, RC)
bot = ring_path(A - 0.14, B - 0.14, RC)
n = len(top)
# perimeter fraction
d = [0.0]
for i in range(n):
    x0, z0 = top[i]
    x1, z1 = top[(i + 1) % n]
    d.append(d[-1] + math.hypot(x1 - x0, z1 - z0))
for i in range(n):
    j = (i + 1) % n
    u0, u1 = d[i] / d[-1], d[i + 1] / d[-1]
    scr["ring"].poly(
        [(bot[i][0], YB, bot[i][1]), (bot[j][0], YB, bot[j][1]), (top[j][0], YT, top[j][1]), (top[i][0], YT, top[i][1])],
        None, uvs=[(u0, 0), (u1, 0), (u1, 1), (u0, 1)],
    )
# underside cover and the top ring (closing the band) in the frame part
frame.poly([(x, YB, z) for x, z in bot], DARK)
frame.poly([(x, YB - 0.04, z) for x, z in reversed(bot)], DARK)
frame.box((0, YB - 0.05, 0), (A * 1.7, 0.06, B * 1.5), STEEL, bevel=0.01, segs=1)

# --- speakers: four cabinets at the corners under the bezel, angled out, with grilles and cones ---
for sx in (-1, 1):
    for sz in (-1, 1):
        cx, cz = sx * 2.88, sz * 0.82
        frame.box((cx, -1.25, cz), (0.62, 0.5, 0.46), DARK, bevel=0.03, segs=2)
        for dz in (-1, 1):
            fz = sz * 0.41 * dz * 0 + (cz + sz * 0.24 if dz == 1 else cz)
        # grille on the outer long face and a woofer cone
        frame.box((cx, -1.25, cz + sz * 0.232), (0.5, 0.38, 0.02), GRILLE, bevel=0.005, segs=1)
        frame.cyl((cx, -1.3, cz + sz * 0.255), 0.12, 0.05, CONE, axis="z", segs=14, r2=0.07)
        frame.cyl((cx, -1.15, cz + sz * 0.245), 0.05, 0.03, CONE, axis="z", segs=10)
# a long line-array speaker bar under each long side, between the corner cabinets
for sz in (-1, 1):
    frame.box((0, -1.2, sz * 1.0), (3.4, 0.28, 0.3), DARK, bevel=0.025, segs=2)
    for i in range(7):
        frame.box((-1.5 + i * 0.5, -1.2, sz * 1.0 + sz * 0.152), (0.4, 0.2, 0.012), GRILLE, bevel=0.004, segs=1)

# --- lights: spotlight pods on top of the cap, a camera pod, and glowing strips on the cap and bezel ---
for sz in (-1, 1):
    for i in range(5):
        x = -2.4 + i * 1.2
        frame.box((x, 1.64, sz * 0.82), (0.34, 0.2, 0.3), DARK, bevel=0.02, segs=1, r=(sz * 28, 0, 0))
        bar.box((x, 1.665, sz * 0.82 + sz * 0.13), (0.26, 0.12, 0.012), None, bevel=0, r=(sz * 28, 0, 0))
    bar.box((0, 1.39, sz * 1.206), (5.6, 0.035, 0.01), None, bevel=0)
    bar.box((0, -0.94, sz * 1.206), (5.6, 0.03, 0.01), None, bevel=0)
for sx in (-1, 1):
    bar.box((sx * 3.206, 1.39, 0), (0.01, 0.035, 1.8), None, bevel=0)

# --- hanging frame: slings from the cap corners to a lifting frame, 1.2 m above the body ---
LY = 2.7
for sx in (-1, 1):
    for sz in (-1, 1):
        frame.beam((sx * 2.8, 1.5, sz * 0.85), (sx * 1.5, LY, sz * 0.4), 0.05, 0.05, STEEL, bevel=0.01, segs=1)
        frame.box((sx * 2.8, 1.53, sz * 0.85), (0.16, 0.08, 0.16), DARK, bevel=0.015, segs=1)  # lug
for sz in (-1, 1):
    frame.box((0, LY, sz * 0.4), (3.2, 0.12, 0.12), STEEL, bevel=0.015)
for sx in (-1, 1):
    frame.box((sx * 1.5, LY, 0), (0.12, 0.12, 0.92), STEEL, bevel=0.015)
frame.box((0, LY, 0), (3.0, 0.1, 0.1), STEEL, bevel=0.012)
frame.torus((0, LY + 0.2, 0), 0.09, 0.018, STEEL, axis="z", u=14, v=6)  # eye
frame.box((0, LY + 0.08, 0), (0.18, 0.1, 0.18), DARK, bevel=0.015, segs=1)

m.bake_ao(dist=0.7, rays=32, floor_val=0.4)
finish(m)
