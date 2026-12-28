"""Rafter jersey: a blank tank top with folds, a thicker hem, neck and armhole bands, and a hanger bar.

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
jr = m.part("jersey", "vc")
bm = jr.bm
col = jr.col

NR, NC = 18, 18  # body rows and columns
ROWS_S = 6
verts = {}


def vert(key, x, y):
    if key not in verts:
        from mathutils import Vector

        verts[key] = bm.verts.new(Vector((x, y, fold(x, y))))
    return verts[key]


# body: rows from the hem to the chest line, columns across (NC even, so the centre column lines up with the straps)
faces, kinds = [], []
body_rows = [Y0 + (YN - Y0) * k / NR for k in range(NR + 1)]
for r in range(NR):
    ya, yb = body_rows[r], body_rows[r + 1]
    for c in range(NC):
        def v(rr, cc):
            y = body_rows[rr]
            xl, xr = -outer(y), outer(y)
            return vert(("b", rr, cc), xl + (xr - xl) * cc / NC, y)

        f = bm.faces.new((v(r, c), v(r, c + 1), v(r + 1, c + 1), v(r + 1, c)))
        faces.append(f)
        kinds.append("band" if (r == 0 or r == 1 or c == 0 or c == NC - 1) else "body")
# straps, each from the chest line to the top, sharing the body's top row at the centre column and armhole
strap_rows = [YN + (Y1 - YN) * k / ROWS_S for k in range(ROWS_S + 1)]
M = NC // 2
for side in (1, -1):
    for r in range(ROWS_S):
        for c in range(M):
            def sv(rr, cc):
                y = strap_rows[rr]
                xi, xo = neck(y), outer(y)
                x = xi + (xo - xi) * cc / M
                if rr == 0:  # the chest line: reuse the body's vertices
                    cb = M + cc if side > 0 else M - cc
                    return verts[("b", NR, cb)]
                return vert(("s", side, rr, cc), side * x, y)

            quad = (sv(r, c), sv(r, c + 1), sv(r + 1, c + 1), sv(r + 1, c)) if side > 0 else (sv(r, c + 1), sv(r, c), sv(r + 1, c), sv(r + 1, c + 1))
            f = bm.faces.new(quad)
            faces.append(f)
            kinds.append("band" if (c == 0 or c == M - 1 or r == ROWS_S - 1) else "body")

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f, k in zip(faces, kinds):
    f.smooth = True
    for lp in f.loops:
        lp[col] = BAND if k == "band" else BODY
bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.022)
for f in bm.faces:  # the solid's back and edge walls: take a band colour next to a band, else the body colour
    f.smooth = True
    for lp in f.loops:
        if lp[col][3] == 0:
            lp[col] = BAND if any(g.loops[0][col][3] > 0 and g.loops[0][col][0] < 0.5 for g in lp.vert.link_faces) else BODY
# hanger bar and a cord loop above it
jr.box((0, 0.775, -0.0), (0.92, 0.02, 0.02), BAR, bevel=0.004, segs=1)
jr.beam((-0.45, 0.78, 0), (0.0, 0.98, 0), 0.008, 0.008, BAR, bevel=0)
jr.beam((0.45, 0.78, 0), (0.0, 0.98, 0), 0.008, 0.008, BAR, bevel=0)

m.bake_ao(dist=0.18, rays=24, floor_val=0.5)
finish(m)
