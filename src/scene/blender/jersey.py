"""Rafter jersey: a blank tank top with folds, an even band (BAND_W) all round (hem, sides, armholes, neck), and a hanger bar.

The band is not painted per face: every vertex carries its distance to the outline (UV u = distance / DIST_SCALE, metres), and the scene's
shader draws the trim colour where that distance is under BAND_W. So the band is one even width along the whole outline, hem, sides,
armholes and the neck's point, and its edge is smooth whatever the grid does.

Origin at the jersey's centre (where JERSEY_Y hangs it), 1.1 wide x 1.5 high like the coded one; the front faces -z.
One part, `jersey`: set the material colour to the team colour. Body vertex colour is near white, the bands are darker, so
a tint keeps its trim. No numbers, no lettering, no logo.
Run: Blender --background --factory-startup --python jersey.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402

from common import Model, finish, rgb  # noqa: E402

BAND_W = 0.055  # the one band width, metres of the 1.1 m jersey: hem, sides, armholes and the neck's lowest point (src/scene/jerseyShape.ts has the same number)
DIST_SCALE = 0.2  # u = min(distance, DIST_SCALE) / DIST_SCALE (src/scene/jerseyShape.ts DIST_SCALE)
BODY = (0.80, 0.80, 0.80, 1.0)
BAND = (0.30, 0.30, 0.30, 1.0)
BAR = rgb("#3a2c20")


def curve_x_of_y(p0, c, p1):
    """x as a function of y along a quadratic Bezier that is monotone in y."""
    pts = []
    for k in range(201):
        t = k / 200
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]
        pts.append((y, x))
    pts.sort()

    def f(y):
        for (y0, x0), (y1, x1) in zip(pts, pts[1:]):
            if y0 <= y <= y1:
                return x0 + (x1 - x0) * (y - y0) / max(y1 - y0, 1e-9)
        return pts[0][1] if y < pts[0][0] else pts[-1][1]

    return f


arm = curve_x_of_y((0.5, 0.05), (0.34, 0.2), (0.4, 0.75))  # armhole: outer edge for y 0.05..0.75
neck = curve_x_of_y((0.22, 0.75), (0.15, 0.3), (0.0, 0.3))  # neck: inner edge of a strap, y 0.3..0.75
Y0, Y1, YN = -0.75, 0.75, 0.30


def outer(y):
    return 0.5 if y <= 0.05 else arm(y)


def fold(x, y):
    """Depth of the cloth at a point: vertical folds that grow toward the hem, a chest bulge and a slight flare."""
    h = (YN - y) / 1.5  # 0 at the chest line, grows downward
    gather = 1 + 0.25 * (0.75 - y)
    amp = 0.010 + 0.030 * max(0.0, (0.45 - y) / 1.2)
    w = math.sin(2 * math.pi * x * gather / 0.23 + 0.6) * 0.65 + math.sin(2 * math.pi * x * gather / 0.14 + 2.1) * 0.35
    bulge = 0.05 * (1 - (x / 0.6) ** 2) * math.exp(-((y - 0.0) ** 2) / 0.5)
    drape = -0.03 * max(0.0, h) ** 1.5
    shoulder = 0.06 * max(0.0, (y - 0.55) / 0.2) ** 2  # straps curl back over the shoulders (toward +z)
    return -(amp * w + bulge) * 1.0 + drape + shoulder


m = Model("jersey", floor=False)
m.material("vc", rough=0.85, double=True)
jr = m.part("jersey", "vc", uv=True)
bm = jr.bm
col = jr.col

NR, NC = 18, 18  # body rows and columns
ROWS_S = 9
verts = {}


def vert(key, x, y):
    if key not in verts:
        from mathutils import Vector

        verts[key] = bm.verts.new(Vector((x, y, fold(x, y))))
    return verts[key]


def body_x(cc, y):
    """Column cc (0..NC) across the body at height y: the first and last columns are one band wide, the centre one is x = 0."""
    M2 = NC // 2
    k = abs(cc - M2)
    xr = outer(y)
    x = 0.0 if k == 0 else xr if k == M2 else BAND_W + (xr - 2 * BAND_W) * (k - 1) / (M2 - 2)
    return x if cc >= M2 else -x


# body rows: the hem row is one band high, the top row (under the neck's flat bottom) one band high, the rest even
inner = [Y0 + BAND_W + (YN - BAND_W - (Y0 + BAND_W)) * k / (NR - 2) for k in range(NR - 1)]
body_rows = [Y0] + inner + [YN]
NR, NC = 18, 18  # body rows and columns
ROWS_S = 9
verts = {}


def vert(key, x, y):
    if key not in verts:
        from mathutils import Vector

        verts[key] = bm.verts.new(Vector((x, y, fold(x, y))))
    return verts[key]


def body_x(cc, y):
    """Column cc (0..NC) across the body at height y: the first and last columns are one band wide, the centre one is x = 0."""
    M2 = NC // 2
    k = abs(cc - M2)
    xr = outer(y)
    x = 0.0 if k == 0 else xr if k == M2 else BAND_W + (xr - 2 * BAND_W) * (k - 1) / (M2 - 2)
    return x if cc >= M2 else -x


# body rows: the hem row is one band high, the top row (under the neck's flat bottom) one band high, the rest even
inner = [Y0 + BAND_W + (YN - BAND_W - (Y0 + BAND_W)) * k / (NR - 2) for k in range(NR - 1)]
body_rows = [Y0] + inner + [YN]
# The neck's opening edge: the flat point (0, YN) and the strap's inner curve on either side. A top-row cell whose centre is within
# 0.75 band of it is band, so the neck carries the same band at its lowest point as the straps' inner columns do higher up.
NECK_EDGE = [(0.0, YN)] + [(neck(YN + (Y1 - YN) * k / 40), YN + (Y1 - YN) * k / 40) for k in range(41)]


def near_neck(x, y):
    return min(math.hypot(abs(x) - ex, y - ey) for ex, ey in NECK_EDGE) <= 0.75 * BAND_W


faces, kinds = [], []
for r in range(NR):
    for c in range(NC):
        def v(rr, cc):
            y = body_rows[rr]
            return vert(("b", rr, cc), body_x(cc, y), y)

        f = bm.faces.new((v(r, c), v(r, c + 1), v(r + 1, c + 1), v(r + 1, c)))
        faces.append(f)
        kinds.append("body")
# straps, each from the chest line to the top, sharing the body's top row at the centre column and armhole
# the strap rows are close together at the neck's bottom (where the neckline is nearly flat) so the opening is a round U, not a V
strap_rows = [YN + (Y1 - BAND_W - YN) * (k / (ROWS_S - 1)) ** 1.8 for k in range(ROWS_S)] + [Y1]
M = NC // 2
for side in (1, -1):
    for r in range(ROWS_S):
        for c in range(M):
            def sv(rr, cc):
                y = strap_rows[rr]
                if rr == 0:  # the chest line: reuse the body's vertices
                    cb = M + cc if side > 0 else M - cc
                    return verts[("b", NR, cb)]
                xi, xo = neck(y), outer(y)
                x = xi if cc == 0 else xo if cc == M else xi + BAND_W + (xo - xi - 2 * BAND_W) * (cc - 1) / (M - 2)
                return vert(("s", side, rr, cc), side * x, y)

            quad = (sv(r, c), sv(r, c + 1), sv(r + 1, c + 1), sv(r + 1, c)) if side > 0 else (sv(r, c + 1), sv(r, c), sv(r + 1, c), sv(r + 1, c + 1))
            f = bm.faces.new(quad)
            faces.append(f)
            kinds.append("body")

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in faces:
    f.smooth = True
    for lp in f.loops:
        lp[col] = BODY
bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.022)
# The outline, the same as the coded jersey's (jerseyShape.ts): the distance of every point to it goes in the UV.
def quad(p0, c, p1, n=24):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in (k / n for k in range(1, n + 1))]


OUTLINE = [(-0.5, -0.75), (0.5, -0.75), (0.5, 0.05)]
OUTLINE += quad((0.5, 0.05), (0.34, 0.2), (0.4, 0.75)) + [(0.22, 0.75)]
OUTLINE += quad((0.22, 0.75), (0.15, 0.3), (0.0, 0.3)) + quad((0.0, 0.3), (-0.15, 0.3), (-0.22, 0.75)) + [(-0.4, 0.75)]
OUTLINE += quad((-0.4, 0.75), (-0.34, 0.2), (-0.5, 0.05)) + [(-0.5, -0.75)]
SEGS = list(zip(OUTLINE, OUTLINE[1:]))


def dist_to_outline(x, y):
    best = 9.0
    for (ax, ay), (bx, by) in SEGS:
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / max(dx * dx + dy * dy, 1e-12)))
        best = min(best, math.hypot(x - (ax + t * dx), y - (ay + t * dy)))
    return best


uvl = jr.uv
for f in bm.faces:  # every loop, front, back and edge walls: body colour and the distance
    f.smooth = True
    for lp in f.loops:
        lp[col] = BODY
        lp[uvl].uv = (min(dist_to_outline(lp.vert.co.x, lp.vert.co.y), DIST_SCALE) / DIST_SCALE, 0.5)
# hanger bar and a cord loop above it
jr.box((0, 0.775, -0.0), (0.92, 0.02, 0.02), BAR, bevel=0.004, segs=1)
jr.beam((-0.45, 0.78, 0), (0.0, 0.98, 0), 0.008, 0.008, BAR, bevel=0)
jr.beam((0.45, 0.78, 0), (0.0, 0.98, 0), 0.008, 0.008, BAR, bevel=0)

m.bake_ao(dist=0.18, rays=24, floor_val=0.5)
finish(m)
