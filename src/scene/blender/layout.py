"""The court's numbers for the Blender scripts: the oval bowl, the four cuts in the stands and their tunnels.

Copied from src/scene/courtLayout.ts (LOWER, UPPER, OVAL_LONGER, CUT, FACE, SIGN, PORTAL, TUNNELS) and checked against it by
tests/scene/court-models.test.ts, so the bowl and the portal are built from the same numbers and meet at all four cuts.
Right half only (x >= 0): the left half is its mirror image, placed with scale.x = -1.
"""
import math

LOWER = dict(r0=17.5, y0=1.0, rows=8, depth=0.75, rise=0.42)
UPPER = dict(r0=24.0, y0=6.5, rows=8, depth=0.8, rise=0.7)
OVAL_LONGER = 3.5
CUT = dict(below=3.9, faceTop=4.2, halfW=2.4, wall=0.2, front=3.0, face=4.3)
FACE_H, FACE_THICK = 4.2, 0.3
SIGN = dict(w=4.6, h=0.85, y=3.7, bezel=0.05, proud=0.03)
OPEN_W, OPEN_H = 4.0, 3.2
CORRIDOR_END = 9.0
STEP_ABOVE = 0.2  # the wall stands this far above each tread
# the right half's mouths: name, x, z, heading from the standing spot (degrees clockwise from forward)
TUNNELS = [("work", 9.6, -17.9, 25.8, "front"), ("research", 9.6, 17.9, 148.9, "back")]
W_OUT = CUT["halfW"] + CUT["wall"]  # the seats end at the walls' outer face


def tread(p, i):
    return p["y0"] + (i + 1) * p["rise"]


def row_limit(p, i):
    """How far along a tunnel row i is cut: inf behind the face too, the face (row 6), or -inf (not cut). See rowCutLimit."""
    t = tread(p, i)
    return math.inf if t < CUT["below"] else CUT["face"] if t < CUT["faceTop"] else -math.inf


def oval_at(r, deg):
    a = math.radians(deg)
    return (r * math.sin(a), -(r + OVAL_LONGER) * math.cos(a))


def normal_at(r, deg):
    x, z = oval_at(r, deg)
    nx, nz = x / (r * r), z / ((r + OVAL_LONGER) ** 2)
    ln = math.hypot(nx, nz)
    return nx / ln, nz / ln


def oval_value(r, x, z):
    return math.hypot(x / r, z / (r + OVAL_LONGER)) - 1


def heading_vec(h):
    a = math.radians(h)
    return math.sin(a), -math.cos(a)


def in_tunnel(t, x, z):
    """(across, along): along is positive on the corridor's side, as inTunnel in courtLayout.ts."""
    dx, dz = heading_vec(t[3])
    ex, ez = x - t[1], z - t[2]
    return ex * -dz + ez * dx, ex * dx + ez * dz


def in_cut(x, z, limit, margin=0.0):
    for t in TUNNELS:
        across, along = in_tunnel(t, x, z)
        if abs(across) < W_OUT + margin and -CUT["front"] - margin < along < limit + margin:
            return True
    return False


def cross(t, r, across):
    """The `along` where the ring of side radius r crosses the line `across` (metres from the tunnel's axis)."""
    dx, dz = heading_vec(t[3])
    px, pz = -dz, dx
    lo, hi = -12.0, 14.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if oval_value(r, t[1] + px * across + dx * mid, t[2] + pz * across + dz * mid) < 0:
            lo = mid
        else:
            hi = mid
    return lo


def to_world(t, lx, y, lz):
    """A point in a tunnel's own frame (x across, z = minus along) to the world, like the arena's baked()."""
    th = -math.radians(t[3])
    c, s = math.cos(th), math.sin(th)
    return (t[1] + lx * c + lz * s, y, t[2] - lx * s + lz * c)


def yaw_deg(t):
    return -t[3]


AISLE_W, AISLE_TO = 1.2, 9.0  # the aisle beside each cut's walls, and how far back it runs (courtLayout.ts AISLE)
HOOP_SIGHT = dict(halfX=1.15, rows=8, minZ=15.0)


def in_lane(x, z, margin=0.0):
    """In a cut's aisle lane (or the cut itself): no seats there."""
    for t in TUNNELS:
        across, along = in_tunnel(t, x, z)
        if abs(across) < W_OUT + AISLE_W + margin and -CUT["front"] - margin < along < AISLE_TO:
            return True
    return False


def above_sign(x, z, row, margin=0.0):
    """Row 6, right above a sign: it stays empty."""
    if row != 6:
        return False
    for t in TUNNELS:
        across, along = in_tunnel(t, x, z)
        if abs(across) < W_OUT + margin and CUT["face"] - 0.4 <= along < CUT["face"] + 1.9 + margin:
            return True
    return False
