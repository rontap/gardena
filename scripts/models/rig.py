"""A vehicle: one node `main` whose moving parts are child nodes the game turns itself. No clip.

Origin at the vehicle's centre on the ground, front to +x; lengths are texture pixels from there, x forward,
y to the right, z up. A part is drawn in place and its node stands on its axle. A part with a lean is drawn
upright and its node is tilted, so that it still turns about its own upright axis.
"""
import math

import numpy as np

from kit import flip, noise, plain, unit, vec
from machinery import dark, edged, iron, steel
from moving import Machine, euler, ring

REACH = 3 / 48  # tiles a tow hitch may stand over the edge of the footprint
HOOK = 10  # height of the tow hitch above the ground


class Rig(Machine):
    def __init__(self, name, footprint=(1, 1)):
        super().__init__(name, footprint, 'main', 0, rest={})
        self.centre = True
        self.lean = {}

    def part(self, name, at=(0, 0, 0), under=None, lean=0):
        """lean: degrees the part's upright axis tips towards the front."""
        self.lean[name] = lean
        return super().part(name, at, under)

    def local(self, p, f):
        at, _, size = super().local(p, f)
        return at, euler((0, self.lean[p.name], 0)), size


def lathe(m, base, axis, profile, n, turn=.5):
    """A round body from a line [(how far along the axis, r, paint of the band up to the next point)].

    The outside is on the left of the line: out along the near end, along the axis, back in at the far end.
    A list in place of a paint goes round the sides.
    """
    base, axis = vec(*base), unit(vec(*axis))
    rings = [ring(base + axis * a, axis, r, n, turn) if r else [base + axis * a] * n for a, r, *_ in profile]
    for lo, hi, (a, ra, paint), (b, rb, *_) in zip(rings, rings[1:], profile, profile[1:]):
        for k in range(n):
            q = (k + 1) % n
            pts = [lo[k], lo[q], hi[q], hi[k]] if ra and rb else [lo[k], lo[q], hi[k]] if ra else [lo[k], hi[q], hi[k]]
            mid = sum(pts) / len(pts)
            spoke = unit(mid - base - axis * np.dot(mid - base, axis))
            m.poly(pts, paint[k % len(paint)] if isinstance(paint, list) else paint, spoke * (b - a) - axis * (rb - ra), up=axis if abs(b - a) > abs(rb - ra) else spoke)


def hoop(m, mid, axis, r, thick, n, paint, sides=4):
    """A closed ring of tube."""
    lathe(m, mid, axis, [(-thick * math.sin(t), r - thick * math.cos(t), paint) for t in (k * 2 * math.pi / sides for k in range(sides + 1))], n)


def loft(m, sections, paint, near=None, far=None):
    """Flat outlines [(x, [(y, z), ...])] joined along x. near and far paint the two ends."""
    at = [[vec(x, y, z) for y, z in line] for x, line in sections]
    for lo, hi in zip(at, at[1:]):
        mid = (sum(lo) + sum(hi)) / 2 / len(lo)
        for k in range(len(lo)):
            q = (k + 1) % len(lo)
            pts = [lo[k], lo[q], hi[q], hi[k]]
            m.poly(pts, paint, sum(pts) / 4 - mid, up=(0, 0, 1) if abs(lo[k][2] - lo[q][2]) > .1 else (0, 1, 0))
    if near:
        m.poly(at[0], near, at[0][0] - at[1][0])
    if far:
        m.poly(at[-1], far, at[-1][0] - at[-2][0])


def arch(half, z0, z1, cut, foot=0):
    """A cross-section for loft: a box with its upper corners cut, and its lower ones by foot."""
    low = [(-half, z0 + foot), (-half + foot, z0), (half - foot, z0), (half, z0 + foot)] if foot else [(-half, z0), (half, z0)]
    return low + [(half, z1 - cut), (half - cut, z1), (-half + cut, z1), (-half, z1 - cut)]


def slab(m, outline, y0, y1, paint, edge):
    """A plate cut to an outline of (x, z) points, counter-clockwise seen from the right, from y0 to y1."""
    for y, out in ((y0, -1), (y1, 1)):
        m.poly([vec(x, y, z) for x, z in outline], paint, (0, out, 0))
    for (xa, za), (xb, zb) in zip(outline, outline[1:] + outline[:1]):
        m.poly([vec(xa, y0, za), vec(xa, y1, za), vec(xb, y1, zb), vec(xb, y0, zb)], edge, (zb - za, 0, xa - xb))


def sided(m, s, x, y, z, paint):
    """A box from pairs (from, to), its y counted from the middle towards the left (s -1) or the right (s 1)."""
    a, b = sorted(s * v for v in y)
    m.box(x[0], a, z[0], x[1], b, z[1], paint, skip='')


# Wheels

def rubber(i, j, w, h, p):
    return 'k' if noise((i, j, w), 2, 'rubber') < .52 else 'O'


def wall(i, j, w, h, p):
    """The side of a tyre, with a worn ring near its edge."""
    return 'i' if h > 3 and j == h // 2 and i % 3 else rubber(i, j, w, h, p)


def wheel(m, name, hub, r, wide, rim, n, lug, under=None, dish=iron, bolts=0, seat=.55, crown=rubber, tread=None):
    """A wheel on an axle across the vehicle, its dished side away from the middle; its node stands on the hub.

    rim: the radius of the metal. lug: how far the blocks stand out. seat: how deep the dish is, as a share of the width.
    crown paints the round of the tyre, tread puts blocks on it.
    """
    m.part(name, hub, under)
    side = 1 if hub[1] > 0 else -1
    base, axis = vec(*hub) - vec(0, side * wide / 2, 0), vec(0, side, 0)
    t = min(r - lug, r * math.cos(math.pi / n))
    belly = rim + (t - rim) * .55
    knob = rim * .36
    lathe(m, base, axis, [
        (wide * .25, 0, dark), (wide * .25, rim - .6, dark), (.5, rim, wall), (0, belly, rubber), (wide * .14, t, crown),
        (wide * .86, t, rubber), (wide, belly, wall), (wide - .5, rim, steel), (wide * seat + .8, rim - 1.2, dish),
        (wide * seat, knob, steel), (wide * .8, knob * .86, edged(steel, 'i')), (wide * .8, 0, None)], n)
    for k in range(bolts):
        a = 2 * math.pi * (k + .5) / bolts
        d = vec(math.cos(a), 0, math.sin(a))
        c = base + axis * (wide * seat) + d * (knob + rim) * .47
        m.beam(c, c + axis * 1.5, 1.5, 1.5, plain('h'), up=d, skip='ends')
        m.poly([c + axis * 1.5 + v for v in (d * 1.5 - vec(d[2], 0, -d[0]) * .75, d * 1.5 + vec(d[2], 0, -d[0]) * .75, vec(d[2], 0, -d[0]) * .75, -vec(d[2], 0, -d[0]) * .75)], plain('h'), axis)
    if tread:
        tread(m, base, axis, r, lug, wide)


def spot(base, axis, a, turn, far):
    return base + axis * a + vec(math.cos(turn), 0, math.sin(turn)) * far


def lugs(count, thick):
    """The ribs of a Tractor's wheel: two rows leaning towards each other, meeting ahead of their ends as the wheel rolls on."""
    def make(m, base, axis, r, lug, wide):
        for k in range(count * 2):
            a = math.pi * (k + .25) / count
            near, far = (wide * .56, wide * .1) if k % 2 else (wide * .44, wide * .9)
            p, q = spot(base, axis, near, a, r - lug - 1.4), spot(base, axis, far, a + 4.2 / r, r - lug - 1.6)
            m.beam(p, q, thick, lug + 1.3, rubber, up=vec(math.cos(a + 2 / r), 0, math.sin(a + 2 / r)), skip='under')
    return make


def blocks(m, base, axis, r, lug, wide, count=9):
    """Short knobs in two staggered rows."""
    for k in range(count * 2):
        a = math.pi * k / count
        lo, hi = (.4, wide * .46) if k % 2 else (wide * .54, wide - .4)
        m.beam(spot(base, axis, lo, a, r - lug - .4), spot(base, axis, hi, a, r - lug - .4), r * .25, lug + .3, rubber, up=(math.cos(a), 0, math.sin(a)), skip='under')
