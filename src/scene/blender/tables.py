"""Scorer's table (chairs, small screens, a lit front panel) and announcers' table (monitors, headsets).

Two files from one script: scorer_table.glb (5.3 m long) and announcer_table.glb (3.2 m long). Origin on the floor at the
centre of the table; the court side, and the lit front, face -z; the chairs stand behind at +z facing the court.
Parts per file: table_body (vc: carcass, top, chairs, items), table_glow (glow, white-blue: the lit panel and the screen
faces, which face the seats, so the court sees mostly the lit panel). No lettering, logos, scores or sponsors.
Run: Blender --background --factory-startup --python tables.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, out_dir, rgb  # noqa: E402

CARCASS = rgb("#202633")
TOP = rgb("#394253")
TRIM = rgb("#4b5568")
KICK = rgb("#14171e")
CHAIR = rgb("#22252d")
FABRIC = rgb("#2d4a8a")
STEEL = rgb("#555c69")
PAPER = rgb("#c9ccd2")
SCREEN_BODY = rgb("#15181e")
HEADSET = rgb("#1b1d23")
SOFT = rgb("#3a3f4a")


def chair(p, x, z, yaw, tilt=7):
    """Office chair facing -z (the court), turned by yaw degrees: five-star base, column, seat, back, arms."""
    c = math.cos(math.radians(yaw))
    s = math.sin(math.radians(yaw))

    def at(lx, ly, lz):  # a local point to the table frame
        return (x + lx * c + lz * s, ly, z - lx * s + lz * c)

    p.cyl(at(0, 0.28, 0), 0.025, 0.4, STEEL, axis="y", segs=8)
    for k in range(5):
        a = math.radians(72 * k + 18)
        lx, lz = 0.26 * math.sin(a), 0.26 * math.cos(a)
        p.beam(at(0, 0.075, 0), at(lx, 0.06, lz), 0.04, 0.03, CHAIR, bevel=0)
        p.cyl(at(lx, 0.025, lz), 0.025, 0.04, KICK, axis="y", segs=6)
    p.box(at(0, 0.49, 0), (0.48, 0.08, 0.46), FABRIC, bevel=0.025, segs=1, r=(0, yaw, 0))
    p.box(at(0, 0.76, 0.22), (0.46, 0.5, 0.07), CHAIR, bevel=0.025, segs=1, r=(-tilt, yaw, 0))
    for sx in (-1, 1):
        p.box(at(sx * 0.27, 0.66, 0.0), (0.04, 0.03, 0.3), CHAIR, bevel=0, r=(0, yaw, 0))
        p.box(at(sx * 0.27, 0.58, 0.0), (0.03, 0.17, 0.03), CHAIR, bevel=0, r=(0, yaw, 0))


def monitor(p, g, x, y, z, w, h, yaw=0, tilt=-12):
    """A screen on a stand facing +z (the seats). The glowing face is its own thin box on the seat side."""
    p.box((x, y + 0.05, z), (0.05, 0.1, 0.05), STEEL, bevel=0)
    p.box((x, y + 0.01, z), (0.22, 0.02, 0.16), STEEL, bevel=0.005, segs=1)
    p.box((x, y + 0.1 + h / 2, z), (w, h, 0.025), SCREEN_BODY, bevel=0.006, segs=1, r=(tilt, yaw, 0))
    g.box((x, y + 0.1 + h / 2, z + 0.015), (w - 0.03, h - 0.03, 0.004), None, bevel=0, r=(tilt, yaw, 0))


def laptop(p, g, x, y, z, yaw=0):
    p.box((x, y + 0.01, z), (0.32, 0.02, 0.22), STEEL, bevel=0.005, segs=1, r=(0, yaw, 0))
    p.box((x, y + 0.11, z - 0.1), (0.31, 0.2, 0.012), SCREEN_BODY, bevel=0.004, segs=1, r=(-100 + 90 - 0, yaw, 0))


def headset(p, x, y, z, yaw):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))

    def at(lx, lz):
        return (x + lx * c + lz * s, y, z - lx * s + lz * c)

    pts = [at(0.075 * math.cos(math.pi * k / 8), 0.075 * math.sin(math.pi * k / 8) * 1.1) for k in range(9)]
    for a, b in zip(pts, pts[1:]):
        p.beam(a, b, 0.012, 0.012, HEADSET, bevel=0)
    for sx in (-1, 1):
        p.cyl(at(sx * 0.082, 0.0), 0.035, 0.03, HEADSET, axis="x", segs=10)
    p.beam(at(-0.082, 0.0), at(-0.04, -0.09), 0.006, 0.006, HEADSET, bevel=0)  # mic boom
    p.sphere(at(-0.04, -0.09), 0.01, SOFT, segs=6, rings=4)


def table(name, length, depth, seats, seat_pitch, monitors, scorer):
    m = Model(name)
    m.material("vc", rough=0.55)
    m.material("glow", rough=0.4, emit=(0.6, 0.78, 1.0, 1), emit_strength=1.4, vc=False, color=(0.6, 0.78, 1.0, 1))
    p = m.part("table_body", "vc")
    g = m.part("table_glow", "glow", occluder=False, colored=False)
    h = 0.76
    # carcass, kick board, top with an overhang, front fascia that stands a little above the top
    p.box((0, h / 2 - 0.03, 0), (length - 0.1, h - 0.06, depth - 0.06), CARCASS, bevel=0.02, segs=1)
    p.box((0, 0.04, -0.01), (length - 0.2, 0.08, depth - 0.14), KICK, bevel=0.01, segs=1)
    p.box((0, h + 0.0, 0.0), (length, 0.05, depth), TOP, bevel=0.015, segs=2)
    p.box((0, h + 0.1, -depth / 2 + 0.03), (length - 0.02, 0.15, 0.05), TRIM, bevel=0.012, segs=1)  # raised front lip
    for sx in (-1, 1):
        p.box((sx * (length / 2 - 0.03), h / 2, 0), (0.06, h, depth - 0.02), TRIM, bevel=0.012, segs=1)  # end panels
    # lit panel in the front face, inset, with a slim frame
    pw, ph = length - 0.7, h - 0.32
    p.box((0, h / 2 - 0.02, -depth / 2 + 0.005), (pw + 0.1, ph + 0.1, 0.02), TRIM, bevel=0.01, segs=1)
    g.box((0, h / 2 - 0.02, -depth / 2 - 0.006), (pw, ph, 0.012), None, bevel=0)
    # seats behind the table
    x0 = -seat_pitch * (seats - 1) / 2
    for k in range(seats):
        yaw = ((k * 37) % 11 - 5) * (2.0 if scorer else 1.0)
        chair(p, x0 + k * seat_pitch + ((k * 53) % 7 - 3) * 0.02, depth / 2 + 0.72, yaw)
    # things on the table
    top_y = h + 0.025
    for k in range(monitors):
        mx = -length / 2 + 0.5 + k * (length - 1.0) / max(monitors - 1, 1)
        if scorer:
            monitor(p, g, mx, top_y, 0.05, 0.38, 0.24)
            p.box((mx + 0.3, top_y + 0.01, 0.2), (0.22, 0.02, 0.3), PAPER, bevel=0.003, segs=1, r=(0, 8 - 3 * k, 0))  # paper
        else:
            monitor(p, g, mx, top_y, 0.0, 0.52, 0.32, tilt=-10)
            headset(p, mx - 0.5, top_y + 0.015, 0.2, 10 * (k - 1) + 5)
            p.cyl((mx + 0.5, top_y + 0.17, 0.12), 0.012, 0.3, STEEL, axis="y", segs=8)  # mic on a stand
            p.sphere((mx + 0.5, top_y + 0.33, 0.1), 0.022, HEADSET, segs=8, rings=6)
            p.box((mx + 0.5, top_y + 0.01, 0.12), (0.12, 0.02, 0.12), STEEL, bevel=0.004, segs=1)
    if scorer:
        laptop(p, g, -length / 2 + 1.3, top_y, 0.15)
        laptop(p, g, length / 2 - 1.3, top_y, 0.15, yaw=-6)
        p.cyl((0.0, top_y + 0.035, 0.18), 0.07, 0.07, SOFT, axis="y", segs=12, r2=0.055)  # a horn, plain
        p.box((-0.5, top_y + 0.015, 0.22), (0.3, 0.03, 0.2), PAPER, bevel=0.004, segs=1, r=(0, 5, 0))
        p.box((0.7, top_y + 0.012, 0.2), (0.14, 0.024, 0.2), SOFT, bevel=0.004, segs=1, r=(0, -4, 0))
    m.bake_ao(dist=0.7, rays=28, floor_val=0.4)
    finish(m)


out = out_dir()
table("scorer_table", 5.3, 0.85, 6, 0.86, 5, True)
table("announcer_table", 3.2, 0.72, 3, 1.0, 3, False)
