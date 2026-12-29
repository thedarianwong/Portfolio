"""Bowl, right half (x >= 0): terraces with closed ends at the tunnel gaps, seats, aisles and rails, lower and upper tier.
Mirror it with scale.x = -1 for the left half. The oval is symmetric about the hoop line, so the half holds one front gap
(work) and one back gap (research) at their true places; the other two are the mirror image.

World coordinates, origin the centre spot, y up, forward -z. Numbers copied from src/scene/courtLayout.ts (LOWER, UPPER,
OVAL_LONGER, CUT, TUNNELS).
Parts: bowl_terrace (treads, risers, closed ends, aisle steps), bowl_seats (cushions, backs, rails). No seats in the aisles;
seat backs stay under 0.5 m above the cushion so the live crowd's figures have room above them.
Run: Blender --background --factory-startup --python bowl.py -- <out dir>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from common import Model, finish, rgb  # noqa: E402

from layout import (  # noqa: E402
    AISLE_TO, AISLE_W, CUT, HOOP_SIGHT, LOWER, TUNNELS, UPPER, W_OUT, above_sign, in_cut, in_lane, in_tunnel, normal_at, oval_at, row_limit, tread,
)

CONCRETE = rgb("#2a2e37")
RISER = rgb("#21252d")
NOSING = rgb("#8a95ad")
AISLE = rgb("#566077")
AISLE_RISER = rgb("#3f4758")
BACKWALL = rgb("#1d2129")
CAP = rgb("#1b1e25")
SEAT_LOW = rgb("#2a55b8")
SEAT_BACK = rgb("#2f60c8")
SEAT_FAR = rgb("#2b3a63")
SEAT_FAR_BACK = rgb("#324472")
RAIL = rgb("#4c5260")


def intervals(r, excluded):
    """(from, to) in degrees 0..180 where a ring is not excluded; ends found by bisection. `excluded(x, z)` is a predicate."""
    step = 0.25
    degs = [i * step for i in range(int(180 / step) + 1)]
    inside = [excluded(*oval_at(r, d)) for d in degs]
    out, start = [], (0.0 if not inside[0] else None)
    for k in range(1, len(degs)):
        if inside[k] and not inside[k - 1] and start is not None:
            lo, hi = degs[k - 1], degs[k]
            for _ in range(30):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if not excluded(*oval_at(r, mid)) else (lo, mid)
            out.append((start, lo))
            start = None
        elif not inside[k] and inside[k - 1]:
            lo, hi = degs[k - 1], degs[k]
            for _ in range(30):
                mid = (lo + hi) / 2
                lo, hi = (lo, mid) if not excluded(*oval_at(r, mid)) else (mid, hi)
            start = hi
    if start is not None:
        out.append((start, 180.0))
    return [iv for iv in out if iv[1] - iv[0] > 0.05]


def arclen(r, d0, d1, n=60):
    s, prev = 0.0, oval_at(r, d0)
    for k in range(1, n + 1):
        cur = oval_at(r, d0 + (d1 - d0) * k / n)
        s += math.hypot(cur[0] - prev[0], cur[1] - prev[1])
        prev = cur
    return s


def split(r, d0, d1, seg):
    n = max(1, math.ceil(arclen(r, d0, d1) / seg))
    return [d0 + (d1 - d0) * k / n for k in range(n + 1)]


m = Model("bowl_half", floor=False)
m.material("vc", rough=0.7)
terrace = m.part("bowl_terrace", "vc", keep_winding=True)
seats = m.part("bowl_seats", "vc", keep_winding=True)


def quad(part, pts, want, color):
    """A quad whose winding is flipped so its normal points along `want`."""
    a, b, c = (Vector(p) for p in pts[:3])
    order = [0, 1, 2, 3] if (b - a).cross(c - a).dot(Vector(want)) >= 0 else [0, 3, 2, 1]
    part.mesh([pts[i] for i in order], [(0, 1, 2, 3)], color, smooth=False)


def P(r, d, y):
    x, z = oval_at(r, d)
    return (x, y, z)


AISLES = [62.0, 90.0, 118.0]  # degrees, between the two gaps (they are near 28 and 152)
AISLE_HALF = 0.55  # metres


def pieces(r, d0, d1, seg):
    """Split [d0, d1] at the aisles' edges and into pieces of at most `seg` metres: (from, to, is an aisle)."""
    h = AISLE_HALF / (arclen(r, 89.5, 90.5, 6))
    cuts = sorted({d0, d1, *[x for a in AISLES for x in (a - h, a + h) if d0 < x < d1]})
    out = []
    for lo, hi in zip(cuts, cuts[1:]):
        mid = (lo + hi) / 2
        aisle = any(abs(mid - a) < h for a in AISLES)
        b = [lo] if aisle else split(r, lo, hi, seg)
        pts = [lo, hi] if aisle else b
        out += [(x, y, aisle) for x, y in zip(pts, pts[1:])]
    return out


def in_aisle(r, d):
    return any(arclen(r, d, a, 8) < AISLE_HALF for a in AISLES)


def seat(r, deg, top, seat_col, back_col):
    """Cushion and back facing the centre: only the faces the court can see (16 triangles)."""
    nx, nz = normal_at(r + 0.5, deg)
    tx, tz = -nz, nx
    cx, cz = oval_at(r + 0.5, deg)
    hw = 0.22
    y0 = top + 0.40

    def corner(u, v, y):  # u across (tangent), v along the normal (positive away from the court)
        return (cx + tx * u + nx * v, y, cz + tz * u + nz * v)

    f, bk = -0.20, 0.21
    yc = y0 + 0.08
    quad(seats, [corner(-hw, f, yc), corner(hw, f, yc), corner(hw, bk, yc), corner(-hw, bk, yc)], (0, 1, 0), seat_col)
    quad(seats, [corner(-hw, f, y0), corner(hw, f, y0), corner(hw, f, yc), corner(-hw, f, yc)], (-nx, 0, -nz), seat_col)
    for s in (-1, 1):
        quad(seats, [corner(s * hw, f, y0), corner(s * hw, bk, y0), corner(s * hw, bk, yc), corner(s * hw, f, yc)], (s * tx, 0, s * tz), seat_col)
    yb1 = yc + 0.44
    lean = 0.07
    fb = bk - 0.06
    quad(seats, [corner(-hw, fb, yc), corner(hw, fb, yc), corner(hw, fb + lean, yb1), corner(-hw, fb + lean, yb1)], (-nx, 0.3, -nz), back_col)
    quad(seats, [corner(-hw, fb + lean, yb1), corner(hw, fb + lean, yb1), corner(hw, bk + lean, yb1), corner(-hw, bk + lean, yb1)], (0, 1, 0), back_col)
    for s in (-1, 1):
        quad(seats, [corner(s * hw, fb, yc), corner(s * hw, bk, yc), corner(s * hw, bk + lean, yb1), corner(s * hw, fb + lean, yb1)], (s * tx, 0, s * tz), back_col)


def strip(r, a, b, top, seat_col, back_col, simple=False):
    """A continuous cushion and back for the rows further from the court. `simple` (the upper tier, far from every stop) keeps only the
    cushion's top and the back's face: half the triangles."""
    y0, yc = top + 0.40, top + 0.48
    fr, bk = r + 0.30, r + 0.72
    ina = tuple(-v for v in normal_at(r, (a + b) / 2))
    quad(seats, [P(fr, a, yc), P(fr, b, yc), P(bk, b, yc), P(bk, a, yc)], (0, 1, 0), seat_col)
    quad(seats, [P(bk - 0.05, a, yc), P(bk - 0.05, b, yc), P(bk - 0.02, b, yc + 0.44), P(bk - 0.02, a, yc + 0.44)], (ina[0], 0.3, ina[1]), back_col)
    if simple:
        return
    quad(seats, [P(fr, a, y0), P(fr, b, y0), P(fr, b, yc), P(fr, a, yc)], (ina[0], 0, ina[1]), seat_col)
    quad(seats, [P(bk - 0.02, a, yc + 0.44), P(bk - 0.02, b, yc + 0.44), P(bk + 0.03, b, yc + 0.44), P(bk + 0.03, a, yc + 0.44)], (0, 1, 0), back_col)


def clip(poly, f):
    """The part of a polygon (world points) where f >= 0, Sutherland-Hodgman; f is linear, so the cut is exact."""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        fa, fb = f(a), f(b)
        if fa >= 0:
            out.append(a)
        if (fa >= 0) != (fb >= 0):
            k = fa / (fa - fb)
            out.append(tuple(a[j] + (b[j] - a[j]) * k for j in range(3)))
    return out


def outside_cuts(poly, limit):
    """What is left of a polygon with every cut taken out (the cut: |across| < W_OUT, from `front` before the mouth to `limit` behind it)."""
    pieces = [poly]
    for t in TUNNELS:
        def A(p):
            return in_tunnel(t, p[0], p[2])[0]

        def L(p):
            return in_tunnel(t, p[0], p[2])[1]

        nxt = []
        for q in pieces:
            parts = [
                clip(q, lambda p: -W_OUT - A(p)),
                clip(q, lambda p: A(p) - W_OUT),
                clip(clip(clip(q, lambda p: -CUT["front"] - L(p)), lambda p: A(p) + W_OUT), lambda p: W_OUT - A(p)),
            ]
            if limit != math.inf:
                parts.append(clip(clip(clip(q, lambda p: L(p) - limit), lambda p: A(p) + W_OUT), lambda p: W_OUT - A(p)))
            nxt += [x for x in parts if len(x) >= 3]
        pieces = nxt
    return pieces


def lane_pieces(poly):
    """A polygon split into what lies in a cut's aisle lane (True) and the rest (False), the lanes being AISLE_W wide beside the walls."""
    pieces = [(poly, False)]
    for t in TUNNELS:
        def A(p):
            return in_tunnel(t, p[0], p[2])[0]

        def L(p):
            return in_tunnel(t, p[0], p[2])[1]

        for side in (-1, 1):
            planes = [lambda p: side * A(p) - W_OUT, lambda p: W_OUT + AISLE_W - side * A(p), lambda p: L(p) + CUT["front"], lambda p: AISLE_TO - L(p)]
            nxt = []
            for q, flag in pieces:
                if flag:
                    nxt.append((q, True))
                    continue
                inner = q
                for f in planes:
                    inner = clip(inner, f)
                if len(inner) >= 3:
                    nxt.append((inner, True))
                # the rest: for each plane, what is on its wrong side while the earlier planes hold (a convex difference)
                held = q
                for f in planes:
                    out = clip(held, lambda p, f=f: -f(p))
                    if len(out) >= 3:
                        nxt.append((out, False))
                    held = clip(held, f)
                    if len(held) < 3:
                        break
            pieces = nxt
    return pieces


def face_poly(part, pts, want, color):
    """A convex polygon with its winding flipped so the normal points along `want`."""
    n = Vector()
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        n += Vector(a).cross(Vector(b))
    order = list(range(len(pts))) if n.dot(Vector(want)) >= 0 else list(reversed(range(len(pts))))
    part.mesh([pts[i] for i in order], [tuple(range(len(pts)))], color, smooth=False)


def build_tier(p, tier, seg, shaped_rows, cut_rows, seat_col, back_col):
    for i in range(p["rows"]):
        r = p["r0"] + i * p["depth"]
        rm = r + p["depth"] / 2
        top = tread(p, i)
        below = 0.0 if (tier == "lower" and i == 0) else (tread(p, i - 1) if i else p["y0"])
        limit = row_limit(p, i) if cut_rows else -math.inf
        for a, b, aisle in pieces(rm, 0.0, 180.0, seg):
            inward = tuple(-v for v in normal_at(r, (a + b) / 2))
            riser = [P(r, a, below), P(r, b, below), P(r, b, top), P(r, a, top)]
            tr = [P(r, a, top), P(r, b, top), P(r + p["depth"], b, top), P(r + p["depth"], a, top)]
            for poly, want, col in ((riser, (inward[0], 0, inward[1]), AISLE_RISER if aisle else RISER), (tr, (0, 1, 0), AISLE if aisle else CONCRETE)):
                for piece in (outside_cuts(poly, limit) if limit > -math.inf else [poly]):
                    if tier == "lower" and not aisle:
                        for sub, lane in lane_pieces(piece):  # the aisle lane beside each cut: steps coloured like the other aisles
                            face_poly(terrace, sub, want, (AISLE_RISER if want[1] == 0 else AISLE) if lane else col)
                    else:
                        face_poly(terrace, piece, want, col)
            if aisle:  # a lighter nosing line on every step of an aisle
                nose = [P(r, a, top), P(r, b, top), P(r + 0.1, b, top + 0.003), P(r + 0.1, a, top + 0.003)]
                for piece in (outside_cuts(nose, limit) if limit > -math.inf else [nose]):
                    face_poly(terrace, piece, (0, 1, 0), NOSING)
        # seats: only outside the cuts, half a seat clear of the wall; none in aisles
        def excluded(x, z, limit=limit, i=i):
            if tier != "lower":
                return False
            return in_cut(x, z, limit, 0.35) or in_lane(x, z, 0.3) or above_sign(x, z, i, 0.3)

        for d0, d1 in intervals(rm, excluded):
            if i in shaped_rows:
                n = int(arclen(r + 0.5, d0, d1) / 0.52)
                for s in range(n):
                    dd = d0 + (d1 - d0) * (s + 0.5) / n
                    x, z = oval_at(r + 0.5, dd)
                    if in_aisle(r + 0.5, dd) or dd < 0.3 or dd > 179.7:
                        continue
                    if tier == "lower" and i < HOOP_SIGHT["rows"] and abs(x) < HOOP_SIGHT["halfX"] and abs(z) > HOOP_SIGHT["minZ"]:
                        continue  # nobody sits right behind a hoop's stand: it would hide the court
                    seat(r, dd, top, seat_col, back_col)
            else:
                for a, b, aisle in pieces(r + 0.5, d0, d1, seg):
                    x, z = oval_at(r + 0.5, (a + b) / 2)
                    if tier == "lower" and i < HOOP_SIGHT["rows"] and abs(x) < HOOP_SIGHT["halfX"] and abs(z) > HOOP_SIGHT["minZ"]:
                        continue
                    if not aisle:
                        strip(r, a, b, top, seat_col, back_col, simple=tier == "upper")


build_tier(LOWER, "lower", 2.4, {0}, True, SEAT_LOW, SEAT_BACK)
build_tier(UPPER, "upper", 5.5, set(), False, SEAT_FAR, SEAT_FAR_BACK)


def back_wall(p, height):
    """A wall behind the last row, so the aisles end against something and not the dark."""
    r = p["r0"] + p["rows"] * p["depth"]
    top = tread(p, p["rows"] - 1)
    b = split(r, 0.0, 180.0, 4.0)
    for k in range(len(b) - 1):
        inward = tuple(-v for v in normal_at(r, (b[k] + b[k + 1]) / 2))
        quad(terrace, [P(r, b[k], top), P(r, b[k + 1], top), P(r, b[k + 1], top + height), P(r, b[k], top + height)], (inward[0], 0, inward[1]), BACKWALL)


back_wall(LOWER, 1.2)
back_wall(UPPER, 1.6)


# --- rails: a low guard rail on top of the front wall, and handrails down each aisle side ---
def post(x, z, y0, y1, w=0.05):
    seats.box((x, (y0 + y1) / 2, z), (w, y1 - y0, w), RAIL, bevel=0)


rr = LOWER["r0"] - 0.04
top0 = tread(LOWER, 0)
for d0, d1 in intervals(LOWER["r0"] + LOWER["depth"] / 2, lambda x, z: in_cut(x, z, row_limit(LOWER, 0), 0.5)):
    d0, d1 = d0 + 0.02, d1 - 0.02
    if d1 - d0 < 1:
        continue
    pts = [P(rr, d, top0) for d in split(rr, d0, d1, 3.0)]
    for k, q in enumerate(pts):
        post(q[0], q[2], top0, top0 + 0.75)
        if k:
            p0 = pts[k - 1]
            seats.beam((p0[0], top0 + 0.75, p0[2]), (q[0], top0 + 0.75, q[2]), 0.05, 0.05, RAIL, bevel=0)
for a in AISLES:
    for side in (-1, 1):
        d = a + side * (AISLE_HALF + 0.08) / arclen(LOWER["r0"] + 3, a, a + 1, 4)
        xa, za = oval_at(LOWER["r0"] + 0.1, d)
        xb, zb = oval_at(LOWER["r0"] + 8 * LOWER["depth"] - 0.1, d)
        seats.beam((xa, tread(LOWER, 0) + 0.85, za), (xb, tread(LOWER, 7) + 0.85, zb), 0.04, 0.04, RAIL, bevel=0)
        for k in (0, 2, 4, 6):
            xk, zk = oval_at(LOWER["r0"] + 0.4 + k * LOWER["depth"], d)
            post(xk, zk, tread(LOWER, k), tread(LOWER, k) + 0.85, 0.04)

m.bake_ao(dist=1.1, rays=20, floor_val=0.45)
finish(m)
