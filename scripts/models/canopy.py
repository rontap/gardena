"""Parts the trees share: leaves stamped as pixels, clumps of foliage, trunks with roots and limbs, hanging fruit."""
import math

import numpy as np

from kit import By, Swatch, flip, grid, noise, rnd, unit, vec

TAU = 2 * math.pi
X, Y = 24, 48  # the trunk stands in the middle of 1 x 2 tiles
HEAD = 87  # 1.8 tiles: below it a grown tree is its trunk only
ROOT = -4.8  # 0.1 tiles, so nothing floats on a slope
OVER = 21  # a crown may stand this far over its tiles


class Foliage:
    """The leaves of one species. A stamp is one leaf in digits, 1 its shaded edge to 3 its lit one; tones gives the
    colours of a shaded, a middle and a lit leaf for the digits 1 2 3. share: how many leaves are middle and lit on
    the underside, the flank and the top of a clump. fleck: (colour, share) of leaves whose digits 4 take that colour.
    """
    def __init__(self, name, stamps, tones, share=((.42, 0), (.62, .1), (.55, .38)), gap='G', fleck=None, step=(3, 2), card=24):
        self.name, self.stamps, self.tones, self.share, self.gap, self.fleck, self.step = name, stamps, tones, share, gap, fleck, step
        self.card = card
        self.mass = [Swatch(44, grid(self.leaves(44, 44, k, 'mass'))) for k in range(3)]
        self.sprays = [[self.leaves(card, card, k, ('spray', n), self.round) for n in range(3)] for k in range(3)]
        self.drops = [self.leaves(card, card, k, 'drop', self.hanging) for k in (0, 0, 1)]

    def round(self, x, y, key):
        c = self.card / 2
        return math.hypot(x - c, (y - c) * 1.1) < c * (.5 + .36 * rnd(self.name, key, round(math.atan2(y - c, x - c) * 1.6)))

    def hanging(self, x, y, key):
        """Full along the top, three uneven tails below it."""
        c = self.card
        tail = max(math.cos((x / c - q) * 9) * long for q, long in ((.2, .72), (.52, .9), (.82, .62)))
        return 2 < x < c - 2 and 1 < y < c * tail

    def leaves(self, w, h, level, key, keep=None):
        rows = [[None if keep else self.gap] * w for _ in range(h)]
        dx, dy = self.step
        for j in range(-4, h + 2, dy):
            for i in range(-4, w + 2, dx):
                q = (self.name, level, key, i, j)
                x, y = i + round(dx * rnd(*q, 'x')), j + round(dy * rnd(*q, 'y'))
                stamp = self.stamps[int(rnd(*q, 'stamp') * .999 * len(self.stamps))]
                if keep and not keep(x + len(stamp[0]) / 2, y + len(stamp) / 2, key):
                    continue
                mid, lit = self.share[level]
                light = .55 * rnd(*q, 'light') + .45 * min(1, max(0, 1.8 * noise((x, y, level), 9, (self.name, key)) - .4))
                tone = self.tones[2 if light > 1 - lit else 1 if light > 1 - lit - mid else 0]
                tip = self.fleck and rnd(*q, 'fleck') < self.fleck[1]
                for b, row in enumerate(stamp):
                    for a, c in enumerate(row):
                        if c != '.' and 0 <= x + a < w and 0 <= y + b < h:
                            rows[y + b][x + a] = (self.fleck[0] if tip else tone[1]) if c == '4' else tone[int(c) - 1]
        return [''.join(c or '.' for c in r) for r in rows]


def lump(seed, x, y, z, rx, ry, rz):
    """Points of an uneven ball for a hull. No two lie level, so no face does."""
    out = []
    for n, tilt in ((3, -.9), (6, -.45), (7, .1), (6, .6), (3, .93)):
        for k in range(n):
            a = (k + rnd(seed, tilt) + .4 * rnd(seed, tilt, k)) / n * TAU
            t = tilt + .16 * (rnd(seed, k, tilt, 't') - .5)
            q = math.sqrt(1 - min(.99, t * t)) * (.86 + .2 * rnd(seed, k, tilt, 'r'))
            out.append((x + rx * q * math.cos(a), y + ry * q * math.sin(a), z + rz * t))
    return out


def within(p, b, grow=1.0):
    return sum(((p[k] - b[k]) / (b[k + 3] * grow)) ** 2 for k in range(3)) < 1


def leaf_card(m, p, out, turn, rows, normal, low, over):
    """A square of leaves around p, seen from both sides and lit as part of the round crown."""
    n = len(rows) / 2
    u = unit(np.cross(out, vec(math.sin(turn), .02, math.cos(turn))))
    v = np.cross(u, out)
    pts = [p - n * u - n * v, p + n * u - n * v, p + n * u + n * v, p - n * u + n * v]
    for c, lo, hi in ((0, -over, 48 + over), (1, -over, 96 + over), (2, low, 999)):  # moved in where it would stand out too far
        shift = max(0, lo - min(q[c] for q in pts)) - max(0, max(q[c] for q in pts) - hi)
        pts = [q + vec(*(shift if e == c else 0 for e in range(3))) for q in pts]
    s = 2 * n
    top_up = pts[2][2] + pts[3][2] >= pts[0][2] + pts[1][2]
    uv = [(0, s), (s, s), (s, 0), (0, 0)] if top_up else [(0, 0), (s, 0), (s, s), (0, s)]
    region = m.region(int(s), int(s), grid(rows))
    m.face(pts, region, uv, normal)
    m.face(pts[::-1], region, uv[::-1], normal)


def crown(m, clumps, leaves, seed, sprays, drops=0, low=HEAD, over=OVER, core=.86):
    """Clumps of foliage [(x, y, z, rx, ry, rz)], each a closed uneven ball under cut-out sprays, darker below.
    drops: sprays hanging upright under the clumps, seen from below."""
    lo, hi = min(b[2] - b[5] for b in clumps), max(b[2] + b[5] for b in clumps)
    mid = vec(X, Y, lo + .4 * (hi - lo))

    def level(p, b):
        q = .62 * ((p[2] - b[2]) / b[5] + 1) / 2 + .38 * (p[2] - lo) / (hi - lo)
        return 0 if q < .34 else 1 if q < .62 else 2
    for k, b in enumerate(clumps):
        others = [o for o in clumps if o is not b]
        m.hull(lump((seed, k), *b[:3], *(core * r for r in b[3:])), By(lambda p, b=b: leaves.mass[level(p, b)]),
               hidden=lambda p: any(within(p, o, core * .96) for o in others))

    def place(count, tilts, hang):
        n = k = 0
        while n < count:
            k += 1
            b = clumps[k % len(clumps)]
            a, t = k * 2.39996 + rnd(seed, hang, k, 'a'), tilts[0] + (tilts[1] - tilts[0]) * rnd(seed, hang, k, 't')
            d = vec(math.cos(a) * math.sqrt(1 - t * t), math.sin(a) * math.sqrt(1 - t * t), t)
            p = vec(*b[:3]) + d * vec(*b[3:]) * (.8 if hang else .93)
            if any(within(p, o, .9) for o in clumps if o is not b):
                continue
            n += 1
            wild = vec(*(rnd(seed, hang, k, c) - .5 for c in 'xyz'))
            lit = unit(unit(p - mid) + .7 * d + vec(0, 0, .25))
            if hang:
                out = unit(vec(math.cos(a), math.sin(a), 0) + .5 * wild)
                leaf_card(m, p - vec(0, 0, 5), out, 0, leaves.drops[k % 3], lit, low, over)
            else:
                out = unit(d + .4 * wild + vec(0, 0, .3))
                leaf_card(m, p, out, .9 * (rnd(seed, k, 'turn') - .5), leaves.sprays[level(p, b)][k % 3], lit, low, over)
    place(sprays, (-.55, .97), False)
    place(drops, (-.85, -.35), True)


def bole(m, path, radii, skin, n=8, lobes=0, deep=0., twist=0., cap=None):
    """A trunk along path. lobes ridges, each deep of the radius high, winding round it by twist from foot to top."""
    rings = []
    for k, (p, r) in enumerate(zip(path, radii)):
        s = twist * k / (len(path) - 1)
        rings.append([vec(p[0] + q * math.cos(a + s), p[1] + q * math.sin(a + s), p[2]) for a, q in (
            (c * TAU / n + .2, r * (1 + deep * math.cos(lobes * c * TAU / n))) for c in range(n))])
    for a, b, p, q in zip(rings, rings[1:], path, path[1:]):
        for k in range(n):
            e = (k + 1) % n
            m.poly([a[k], a[e], b[e], b[k]], skin, (a[k] + a[e] + b[k] + b[e]) / 4 - (vec(*p) + vec(*q)) / 2)
    if cap:
        m.poly(rings[-1], cap, (0, 0, 1))


def cut(rim, x, y, r):
    """The rings of a sawn trunk."""
    def paint(i, j, w, h, p):
        q = math.hypot(p[0] - x, p[1] - y) + .8 * noise(p, 5, 'rings')
        return rim if q > r - .6 else 'D' if q < 1.4 else 'd' if int(q * .8) % 2 else 'W'
    return paint


def hung(m, x, y, z, wide, tall, skin, turn, foot=.6):
    """A fruit hanging from (x, y, z), closed on every side. 20 triangles, or 14 with foot 0, which ends in a point."""
    def ring(r, q):
        return [vec(x + r * math.cos(turn + k * TAU / 4), y + r * math.sin(turn + k * TAU / 4), q) for k in range(4)]
    r = wide / math.sqrt(2)
    lo, mid, hi = ring(r * foot, z - tall) if foot else [vec(x, y, z - tall)], ring(r, z - tall * .52), ring(r * .66, z)
    paint = lambda i, j, w, h, p: skin(z - p[2], i, w)
    c = vec(x, y, 0)
    for k in range(4):
        e = (k + 1) % 4
        out = (mid[k] + mid[e]) / 2 - c - vec(0, 0, mid[0][2])
        m.poly([lo[k], lo[e], mid[e], mid[k]] if foot else [lo[0], mid[e], mid[k]], paint, out)
        m.poly([mid[k], mid[e], hi[e], hi[k]], paint, out)
    m.poly(hi, lambda i, j, w, h, p: 'o' if math.hypot(p[0] - x, p[1] - y) < 1.1 else skin(0, 0, w), (0, 0, 1))
    if foot:
        m.poly(lo, lambda i, j, w, h, p: skin(tall, 0, w), (0, 0, -1))


def meets(p, q):
    """Whether fruit at p touches fruit at q of a neighbouring tree that stands the same way or turned by half."""
    return abs(p[2] - q[2]) < 10 and any(
        (dx or dy) and max(abs(x + 48 * dx - p[0]), abs(y + 48 * dy - p[1])) < 10
        for x, y in ((q[0], q[1]), (48 - q[0], 96 - q[1])) for dx in (-2, -1, 0, 1, 2) for dy in range(-4, 5))


def spots(clumps, count, seed, gap, low, tilts=(-.8, .35), out=1.0):
    """-> [(x, y, z, turn)] on the outside and the underside of the crown, no two level or nearer than gap,
    and none in the fruit of a neighbouring tree."""
    found, k = [], 0
    while len(found) < count:
        k += 1
        assert k < 4000, (seed, len(found))
        b = clumps[k % len(clumps)]
        a, t = rnd(seed, k, 'a') * TAU, tilts[0] + (tilts[1] - tilts[0]) * rnd(seed, k, 't')
        d = vec(math.cos(a) * math.sqrt(1 - t * t), math.sin(a) * math.sqrt(1 - t * t), t)
        p = vec(*b[:3]) + d * vec(*b[3:]) * out
        if (p[2] < low or not 4 - OVER < p[0] < 44 + OVER or not 4 - OVER < p[1] < 92 + OVER
                or any(within(p, o, 1.0) for o in clumps if o is not b)
                or any(math.dist(p, o[:3]) < gap or abs(p[2] - o[2]) < .35 or meets(p, o) for o in found) or meets(p, p)):
            continue
        found.append((*p, a))
    return found
