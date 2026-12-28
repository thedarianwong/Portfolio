"""Team bench: a row of eight chairs facing the court, towels over the backs and folded on seats, water bottles and a cooler
on the floor in front, and a ball rack with eight balls at the +x end. It is placed twice (one on each side of the scorer's
table); the second may use scale.x = -1.

Origin on the floor at the centre of the chairs; the court side faces -z, the chairs' backs are at +z. Length about 6.2 m
(chairs from x = -2.2 to 2.2, rack centred at x = 3.0). One part, bench_body, vertex colours only. No lettering or logos.
Run: Blender --background --factory-startup --python bench.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Model, finish, rgb  # noqa: E402

SHELL = rgb("#2b3550")
SHELL_BACK = rgb("#33406a")
LEG = rgb("#4a505c")
TOWEL = rgb("#d6d9e0")
TOWEL2 = rgb("#aeb4c2")
BOTTLE = rgb("#4a86d6")
CAP = rgb("#e8ecf2")
COOLER = rgb("#2b4f9e")
COOLER_LID = rgb("#c9ced8")
RACK = rgb("#4a505c")
BALL = rgb("#c4520e")
SEAM = rgb("#14100c")
WHEEL = rgb("#15171c")

m = Model("bench")
m.material("vc", rough=0.6)
p = m.part("bench_body", "vc")


def chair(x, z=0.0, yaw=0.0):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))

    def at(lx, y, lz):
        return (x + lx * c + lz * s, y, z - lx * s + lz * c)

    p.box(at(0, 0.45, 0), (0.46, 0.05, 0.44), SHELL, bevel=0.02, segs=1, r=(0, yaw, 0))
    p.box(at(0, 0.7, 0.21), (0.46, 0.42, 0.04), SHELL_BACK, bevel=0.02, segs=1, r=(-6, yaw, 0))
    for sx in (-1, 1):
        for sz in (-1, 1):  # four legs, splayed a little
            p.beam(at(sx * 0.2, 0.0, sz * 0.19), at(sx * 0.21, 0.43, sz * 0.19), 0.025, 0.025, LEG, bevel=0)
        p.beam(at(sx * 0.2, 0.2, -0.19), at(sx * 0.2, 0.2, 0.19), 0.02, 0.02, LEG, bevel=0)  # side rail
    p.beam(at(-0.2, 0.2, 0.0), at(0.2, 0.2, 0.0), 0.02, 0.02, LEG, bevel=0)


xs = [-2.2 + 0.63 * k for k in range(8)]
for k, x in enumerate(xs):
    chair(x, 0.0, ((k * 29) % 9 - 4) * 1.2)
# towels: draped over three backs, folded stacks on two seats
for k in (1, 4, 6):
    x = xs[k]
    p.box((x, 0.93, 0.19), (0.38, 0.05, 0.14), TOWEL, bevel=0.015, segs=1)  # over the top
    p.box((x, 0.76, 0.14), (0.36, 0.3, 0.012), TOWEL2 if k == 4 else TOWEL, bevel=0.004, segs=1, r=(-8, 0, 0))  # front hanging down
for k in (2, 7):
    x = xs[k]
    p.box((x, 0.5, -0.02), (0.3, 0.05, 0.24), TOWEL, bevel=0.012, segs=1)
    p.box((x, 0.55, -0.02), (0.28, 0.05, 0.22), TOWEL2, bevel=0.012, segs=1, r=(0, 4, 0))

# bottles in a row on the floor in front, and a cooler
for k in range(9):
    bx, bz = -2.5 + k * 0.17, -0.75 - ((k * 7) % 3) * 0.03
    p.cyl((bx, 0.11, bz), 0.033, 0.22, BOTTLE, axis="y", segs=8, r2=0.03)
    p.cyl((bx, 0.235, bz), 0.016, 0.03, CAP, axis="y", segs=6)
p.box((-2.95, 0.22, -0.9), (0.55, 0.42, 0.36), COOLER, bevel=0.03, segs=1)
p.box((-2.95, 0.44, -0.9), (0.58, 0.05, 0.4), COOLER_LID, bevel=0.02, segs=1)
p.beam((-2.7, 0.46, -0.9), (-3.2, 0.46, -0.9), 0.03, 0.03, LEG, bevel=0)  # a carrying handle bar

# ball rack at +x: a wheeled frame with two cradles of four balls
RX, RZ = 3.1, 0.0
p.box((RX, 0.28, RZ), (0.95, 0.04, 0.55), RACK, bevel=0.01, segs=1)  # lower shelf
for sx in (-1, 1):
    for sz in (-1, 1):
        p.beam((RX + sx * 0.46, 0.06, RZ + sz * 0.26), (RX + sx * 0.46, 0.9, RZ + sz * 0.26), 0.03, 0.03, RACK, bevel=0)
        p.cyl((RX + sx * 0.46, 0.04, RZ + sz * 0.26), 0.04, 0.03, WHEEL, axis="z", segs=8)
for y in (0.6, 0.9):  # top rails
    for sz in (-1, 1):
        p.beam((RX - 0.46, y, RZ + sz * 0.26), (RX + 0.46, y, RZ + sz * 0.26), 0.025, 0.025, RACK, bevel=0)
    for sx in (-1, 1):
        p.beam((RX + sx * 0.46, y, RZ - 0.26), (RX + sx * 0.46, y, RZ + 0.26), 0.025, 0.025, RACK, bevel=0)
for k in range(4):
    for lv, y in ((0, 0.72), (1, 0.34)):
        bx = RX - 0.33 + k * 0.22
        p.sphere((bx, y + 0.12 * (1 - lv) + 0.0 * lv, RZ - 0.0), 0.12, BALL, segs=12, rings=8)
for k in range(4):  # a dark band round each top ball, as a seam hint, without drawing the whole pattern
    p.torus((RX - 0.33 + k * 0.22, 0.72, RZ), 0.12, 0.003, SEAM, axis="z", u=14, v=3)

m.bake_ao(dist=0.8, rays=24, floor_val=0.4)
finish(m)
