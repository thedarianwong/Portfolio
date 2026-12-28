"""Ball: size 7 (radius 0.12 m), with real seams cut as geometry: an equator, a meridian and two side curves, each a
channel of even width with its own edge loops (the sphere is bisected by planes on the seam centre and both edges).

Origin on the floor, the ball resting on it (centre at y = 0.12). One part, one draw call.
Run: Blender --background --factory-startup --python ball.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import Model, finish, rgb  # noqa: E402

R = 0.12
LEATHER = rgb("#c4520e")
SEAM = rgb("#120d0a")
HALF = 0.0042  # half width of a seam (metres on the surface): a 8 mm channel
DEPTH = 0.0016
SIDE = math.radians(37)  # latitude of the two side curves, from the equator of the pole axis (x)

m = Model("ball")
m.material("vc", rough=0.72)
ball = m.part("ball", "vc")
ball.smooth_all = True
centre = Vector((0, R, 0))
ball.sphere(centre, R, LEATHER, segs=40, rings=24)


def cut(co, no):
    bm = ball.bm
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-6)


off = [0.0, HALF * 0.5, -HALF * 0.5, HALF, -HALF]
for o in off:
    s = R * math.sin(o / R)
    cut(centre + Vector((0, s, 0)), Vector((0, 1, 0)))  # equator channel
    cut(centre + Vector((0, 0, s)), Vector((0, 0, 1)))  # meridian channel
    for sign in (1, -1):  # side curves: rings around the x axis
        cut(centre + Vector((R * math.sin(sign * SIDE + o / R), 0, 0)), Vector((1, 0, 0)))
bmesh.ops.triangulate(ball.bm, faces=list(ball.bm.faces))


def seam_distance(n):
    eq = abs(math.asin(max(-1, min(1, n.y)))) * R
    mer = abs(math.asin(max(-1, min(1, n.z)))) * R
    ang = math.asin(max(-1, min(1, n.x)))
    side = min(abs(ang - SIDE), abs(ang + SIDE)) * R
    return min(eq, mer, side)


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


for v in ball.bm.verts:
    n = (v.co - centre).normalized()
    d = seam_distance(n)
    v.co = centre + n * (R - DEPTH * (1.0 - smoothstep(0.0, HALF, d)))
for f in ball.bm.faces:
    f.smooth = True
    for lp in f.loops:
        d = seam_distance((lp.vert.co - centre).normalized())
        k = 1.0 - smoothstep(HALF * 0.55, HALF * 0.95, d)
        lp[ball.col] = tuple(LEATHER[i] * (1 - k) + SEAM[i] * k for i in range(3)) + (1.0,)

m.bake_ao(dist=0.12, rays=24, floor_val=0.5)
finish(m)
