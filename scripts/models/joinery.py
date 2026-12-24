"""Surfaces and parts the farm's buildings share: painted boards, crates, sacks, louvres, ladders, fruit.

A part is built at the origin facing south, then put in its place with `put`.
"""
import math

from kit import Swatch, flip, noise, plain, rnd, vec
from machinery import plank
from moving import blob, euler, turned


def boards(seed, wide=9, body='h', lit='H', low='s', join='m', bare='W', upright=True, wear=.8):
    """Painted boards with grain, a joint every `wide` pixels and spots where the paint has gone."""
    def paint(i, j, w, h, p):
        a, c = (j, i) if upright else (i, j)
        k = c // wide
        if c % wide == wide - 1:
            return join
        worn = noise((a / 2.2, c, k * 9), 2, seed + 'bare') * .6 + noise((i, j, 0), 9, seed + 'area') * .4
        if worn > wear:
            return bare
        v = noise((a / 5, c, k * 7), 1.6, seed) * .7 + rnd(seed, k) * .3
        return lit if v > .66 else low if v < .3 else body
    return paint


def put(m, make, at, turn=(0, 0, 0)):
    """Builds a part at the origin, turns it about east, then north, then up, and moves it.

    About east, positive lifts what lies to the north; about north, positive is clockwise seen from the front;
    about up, 90 takes a part from the south side to the east side.
    """
    since = len(m.node)
    make()
    r, o = euler(turn), flip(at)
    m.node[since:] = [([r @ p + o for p in b], region, uv, r @ n) for b, region, uv, n in m.node[since:]]


def louvre(m, wide, high, slats, frame=plank('louvre-frame', body='D', lit='d', low='o'), slat=plank('slat')):
    """A frame with slats that shed the rain; its foot at the origin, back on the wall."""
    x = wide / 2
    m.poly([vec(-x, .3, 0), vec(x, .3, 0), vec(x, .3, high), vec(-x, .3, high)], plain('x'), (0, 1, 0))
    for a, b, lo, hi in ((-x - 2, -x, -2, high + 2), (x, x + 2, -2, high + 2), (-x, x, -2, 0), (-x, x, high, high + 2)):
        m.box(a, 0, lo, b, 2.6, hi, frame, skip='N')
    step = high / slats
    for k in range(slats):
        z = step * k
        m.poly([vec(-x, 2, z + .4), vec(x, 2, z + .4), vec(x, .4, z + step * .8), vec(-x, .4, z + step * .8)], slat, (0, 1, .6))
        m.poly([vec(-x, 2, z + .4), vec(x, 2, z + .4), vec(x, .4, z), vec(-x, .4, z)], plain('o'), (0, 0, -1))


def crate(m, wide, deep, high, wood=plank('crate', 5), rim=plank('crate-rim', body='W', lit='h', low='d')):
    """An open crate of boards with corner posts, standing on the origin, middle of its foot."""
    x, y = wide / 2, deep / 2

    def side(i, j, w, h, p):
        return 'o' if j % 6 == 5 else wood(i, j, w, h, p)
    m.box(-x, -y, 0, x, y, high, side, skip='TB')
    m.poly([vec(-x, -y, high - 3), vec(x, -y, high - 3), vec(x, y, high - 3), vec(-x, y, high - 3)], plain('o'), (0, 0, 1))
    for a, b, c, d in ((-x, -y, x, -y + 1.6), (-x, y - 1.6, x, y), (-x, -y + 1.6, -x + 1.6, y - 1.6), (x - 1.6, -y + 1.6, x, y - 1.6)):
        m.box(a, b, high - 4, c, d, high + .2, rim, skip='B')
    for a in (-x - .5, x - 2):
        m.box(a, y, 0, a + 2.5, y + .8, high, rim, skip='N')


def skin(body, lit, low, seed):
    return Swatch(10, lambda i, j, w, h, p: lit if noise((i, j, 0), 2.6, seed) > .7 else low if noise((i, j, 0), 2.6, seed) < .27 else body)


APPLE = skin('r', 'b', 'R', 'apple')
PEAR = skin('L', 'y', 'g', 'pear')
APRICOT = skin('y', 'H', 'W', 'apricot')


def heap(m, wide, deep, z, r, fruit, seed):
    """Rows of round fruit filling a crate, z the height of their middles."""
    nx, ny = int(wide // (2 * r)), int(deep // (1.8 * r))
    for a in range(nx):
        for b in range(ny):
            x = (a + .5) * wide / nx - wide / 2 + (rnd(seed, a, b, 'x') - .5) * 1.2
            y = (b + .5) * deep / ny - deep / 2 + (rnd(seed, a, b, 'y') - .5) * 1.2
            blob(m, (x, y, z + rnd(seed, a, b, 'z') * 1.6), (r, r, r * 1.05), fruit, 6, half=True, turn=rnd(seed, a, b, 't'))


def sack(m, rx, ry, high, paint, tie=plain('d'), n=8):
    """A full sack standing on the origin, its neck tied."""
    def ring(z, q):
        soft = lambda v: math.copysign(abs(v) ** .7, v)
        return [vec(q * rx * soft(math.cos(t)), q * ry * soft(math.sin(t)), z * high) for t in ((k + .5) * 2 * math.pi / n for k in range(n))]
    rows = [ring(*v) for v in ((0, .84), (.12, .98), (.45, 1), (.74, .93), (.88, .6))]
    for lo, hi in zip(rows, rows[1:]):
        for k in range(n):
            q = (k + 1) % n
            mid = (lo[k] + lo[q]) / 2
            m.poly([lo[k], lo[q], hi[q], hi[k]], paint, vec(mid[0], mid[1], 0))
    turned(m, (0, 0, high * .87), (0, 0, 1), [(0, rx * .5), (high * .04, rx * .34)], 6, tie)
    turned(m, (0, 0, high * .9), (0, 0, 1), [(0, rx * .32), (high * .12, rx * .62)], 6, paint, None, tie)


def burlap(seed, body='W', lit='h', low='d'):
    def paint(i, j, w, h, p):
        v = noise(p, 3.2, seed) * .6 + rnd(seed, i % 2, j, i) * .4
        return lit if v > .68 else low if v < .3 else body
    return paint


def ladder(m, wide, high, step=8, wood=plank('ladder')):
    """Two rails and rungs, standing on the origin, its back at y = 0."""
    x = wide / 2
    for a in (-x, x - 2):
        m.box(a, 0, 0, a + 2, 2.4, high, wood, skip='')
    for k in range(int((high - 4) // step) + 1):
        m.box(-x + 2, .5, 4 + k * step, x - 2, 2, 5.6 + k * step, wood, skip='EW')
