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

# --- numbers from courtLayout.ts ---
LOWER = dict(r0=17.5, y0=1.0, rows=8, depth=0.75, rise=0.42)
UPPER = dict(r0=24.0, y0=6.5, rows=8, depth=0.8, rise=0.7)
OVAL_LONGER = 3.5
CUT = dict(below=3.9, halfW=3.4, front=3.0)
TUNNELS = [(9.6, -17.9, 25.8), (9.6, 17.9, 148.9)]  # the right half's mouths: x, z, heading from the standing spot
MARGIN = 0.2  # the portal's gap wall is 0.2 thick: the seats end inside it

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


def oval_at(r, deg):
    a = math.radians(deg)
    return (r * math.sin(a), -(r + OVAL_LONGER) * math.cos(a))


def normal_at(r, deg):
    """Outward normal of the ring of side radius r at the eccentric angle deg, as (x, z)."""
    x, z = oval_at(r, deg)
    nx, nz = x / (r * r), z / ((r + OVAL_LONGER) ** 2)
    ln = math.hypot(nx, nz)
    return nx / ln, nz / ln


def tread(p, i):
    return p["y0"] + (i + 1) * p["rise"]


def in_gap(x, z):
    for tx, tz, h in TUNNELS:
        a = math.radians(h)
        dx, dz = math.sin(a), -math.cos(a)
        ex, ez = x - tx, z - tz
        across = ex * -dz + ez * dx
        along = ex * dx + ez * dz
        if abs(across) < CUT["halfW"] + MARGIN and along > -CUT["front"] - MARGIN:
            return True
    return False


def bisect(r, lo, hi, want_inside_at_hi):
    for _ in range(30):
        mid = (lo + hi) / 2
        if in_gap(*oval_at(r, mid)) == want_inside_at_hi:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def intervals(r, cut):
    """(from, to, closed at from, closed at to) in degrees 0..180 where the row exists; ends sit exactly on the gap walls."""
    if not cut:
        return [(0.0, 180.0, False, False)]
    step = 0.25
    degs = [i * step for i in range(int(180 / step) + 1)]
    inside = [in_gap(*oval_at(r, d)) for d in degs]
    out, start = [], (0.0, False) if not inside[0] else None
    for k in range(1, len(degs)):
        if inside[k] and not inside[k - 1] and start is not None:
            out.append((start[0], bisect(r, degs[k - 1], degs[k], True), start[1], True))
            start = None
        elif not inside[k] and inside[k - 1]:
            start = (bisect(r, degs[k - 1], degs[k], False), True)
    if start is not None:
        out.append((start[0], 180.0, start[1], False))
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


def strip(r, a, b, top, seat_col, back_col):
    """A continuous cushion and back for the rows further from the court."""
    y0, yc = top + 0.40, top + 0.48
    fr, bk = r + 0.30, r + 0.72
    ina = tuple(-v for v in normal_at(r, (a + b) / 2))
    quad(seats, [P(fr, a, yc), P(fr, b, yc), P(bk, b, yc), P(bk, a, yc)], (0, 1, 0), seat_col)
    quad(seats, [P(fr, a, y0), P(fr, b, y0), P(fr, b, yc), P(fr, a, yc)], (ina[0], 0, ina[1]), seat_col)
    quad(seats, [P(bk - 0.05, a, yc), P(bk - 0.05, b, yc), P(bk - 0.02, b, yc + 0.44), P(bk - 0.02, a, yc + 0.44)], (ina[0], 0.3, ina[1]), back_col)
    quad(seats, [P(bk - 0.02, a, yc + 0.44), P(bk - 0.02, b, yc + 0.44), P(bk + 0.03, b, yc + 0.44), P(bk + 0.03, a, yc + 0.44)], (0, 1, 0), back_col)


def build_tier(p, tier, seg, shaped_rows, cut_rows, seat_col, back_col):
    for i in range(p["rows"]):
        r = p["r0"] + i * p["depth"]
        rm = r + p["depth"] / 2
        top = tread(p, i)
        below = 0.0 if (tier == "lower" and i == 0) else (tread(p, i - 1) if i else p["y0"])
        floor_y = 0.0 if tier == "lower" else p["y0"]
        cut = cut_rows and top < CUT["below"]
        for d0, d1, cap_a, cap_b in intervals(rm, cut):
            for a, b, aisle in pieces(rm, d0, d1, seg):
                inward = tuple(-v for v in normal_at(r, (a + b) / 2))
                quad(terrace, [P(r, a, below), P(r, b, below), P(r, b, top), P(r, a, top)], (inward[0], 0, inward[1]), AISLE_RISER if aisle else RISER)
                quad(terrace, [P(r, a, top), P(r, b, top), P(r + p["depth"], b, top), P(r + p["depth"], a, top)], (0, 1, 0), AISLE if aisle else CONCRETE)
                if aisle:  # a lighter nosing line on every step of an aisle
                    quad(terrace, [P(r, a, top), P(r, b, top), P(r + 0.1, b, top + 0.003), P(r + 0.1, a, top + 0.003)], (0, 1, 0), NOSING)
            for deg, cap, sign in ((d0, cap_a, -1), (d1, cap_b, 1)):  # closed ends at the gap walls: face away from the material
                if cap:
                    e = 0.01
                    t1 = P(r, deg + e, 0)
                    t0 = P(r, deg - e, 0)
                    tv = (t1[0] - t0[0], t1[2] - t0[2])
                    quad(terrace, [P(r, deg, floor_y), P(r + p["depth"], deg, floor_y), P(r + p["depth"], deg, top), P(r, deg, top)], (sign * tv[0], 0, sign * tv[1]), CAP)
            # seats: 0.52 m apart on the shaped rows, none in aisles, none within half a seat of a gap wall
            sx0 = d0 + (0.35 / max(arclen(r + 0.5, d0, d0 + 1, 4), 1e-6) if cap_a else 0.0)
            sx1 = d1 - (0.35 / max(arclen(r + 0.5, d1 - 1, d1, 4), 1e-6) if cap_b else 0.0)
            if sx1 <= sx0:
                continue
            if i in shaped_rows:
                n = int(arclen(r + 0.5, sx0, sx1) / 0.52)
                for s in range(n):
                    dd = sx0 + (sx1 - sx0) * (s + 0.5) / n
                    if in_aisle(r + 0.5, dd) or dd < 0.3 or dd > 179.7:
                        continue
                    seat(r, dd, top, seat_col, back_col)
            else:
                for a, b, aisle in pieces(r + 0.5, sx0, sx1, seg):
                    if not aisle:
                        strip(r, a, b, top, seat_col, back_col)


build_tier(LOWER, "lower", 2.4, {0}, True, SEAT_LOW, SEAT_BACK)
build_tier(UPPER, "upper", 4.0, set(), False, SEAT_FAR, SEAT_FAR_BACK)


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
for d0, d1, ca, cb in intervals(LOWER["r0"] + LOWER["depth"] / 2, True):
    d0, d1 = d0 + (0.4 if ca else 0.02), d1 - (0.4 if cb else 0.02)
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
