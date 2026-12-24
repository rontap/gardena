"""prop-tap and prop-well: the two places on one tile where a bucket is filled."""
import math

from boxes import tuft
from kit import Model, noise, plain, rnd, vec
from machinery import dark, edged, iron, mottled, plank, steel
from moving import ring, tube, turned

timber = plank('water-sill', body='D', lit='d', low='o')
lath = plank('water-lath')
band = edged(iron, 'O')

# Tap: a cast-iron standpipe on a stone slab

HUB = (31.4, 24, 45)  # the lever turns about it, round an axis from north to south
cast = mottled('G', 'g', 'O', 'cast', scale=4, low=.2, high=.6)
collar = mottled('g', 'L', 'G', 'collar', scale=3, low=.4, high=.86)
slab = mottled('n', 'S', 'N', 'slab', scale=4)


def prop_tap():
    m = Model('prop-tap', (1, 1), sunk=.1)
    m.pivots = {'lever': HUB}
    m.start('body')
    x0, x1, y0, y1 = 5, 41, 9, 39
    lo = [vec(x0, y1, 2.6), vec(x1, y1, 2.6), vec(x1, y0, 2.6), vec(x0, y0, 2.6)]
    hi = [vec(x0 + 2, y1 - 2, 4.6), vec(x1 - 2, y1 - 2, 4.6), vec(x1 - 2, y0 + 2, 4.6), vec(x0 + 2, y0 + 2, 4.6)]
    m.box(x0, y0, -4.8, x1, y1, 2.6, slab, skip='TB')
    for k, out in enumerate(((0, 1, 1), (1, 0, 1), (0, -1, 1), (-1, 0, 1))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], mottled('S', 'h', 'n', 'worn', scale=3), out)

    def floor(i, j, w, h, p):
        """The slab, wet and mossy round the drain."""
        far = math.hypot(p[0] - 13, (p[1] - 24) * .8)
        v = noise((i, j, 0), 3, 'moss')
        return 'G' if 7 < far < 11 and v > .62 else 'N' if far < 9 + 5 * v else slab(i, j, w, h, p)
    m.poly(hi, floor, (0, 0, 1))
    m.box(7.4, 18, 4.6, 18.6, 30, 5.4, edged(plain('k'), 'i'), skip='B')  # the drain and its bars
    for k in range(4):
        m.box(8.6 + k * 2.6, 19, 5.4, 9.8 + k * 2.6, 29, 6.2, steel, skip='B')
    at = (25, 24, 0)
    turned(m, at, (0, 0, 1), [(4.6, 9), (7, 9), (8, 7.4), (12, 6.8), (13, 5.4), (38, 4.9)], 8, cast)
    for k in range(4):  # bolts of the foot
        a = math.pi / 4 + k * math.pi / 2
        m.box(25 + 7.9 * math.cos(a) - 1, 24 + 7.9 * math.sin(a) - 1, 7, 25 + 7.9 * math.cos(a) + 1, 24 + 7.9 * math.sin(a) + 1, 8.6, steel, skip='B')
    for z, r, high in ((13, 6.4, 2.4), (28, 6, 2.2), (38, 6.6, 2.6)):
        turned(m, (25, 24, z), (0, 0, 1), [(0, r), (high, r)], 8, collar, plain('G'), collar)
    turned(m, at, (0, 0, 1), [(40.4, 5.6), (48, 5.6), (52, 4.4), (54.4, 2), (54.8, 1.2), (57, 1.2)], 8, cast, None, collar)
    # the spout, towards the drain, with a lug the bucket hangs from
    tube(m, [(20.4, 24, 34), (14.6, 24, 34.4), (12, 24, 33), (11.4, 24, 28.4)], [2.6, 2.4, 2.4, 2.3], 6, cast)
    turned(m, (11.4, 24, 29.6), (0, 0, -1), [(0, 3), (2.4, 3)], 6, collar, collar, plain('k'))
    turned(m, (19.6, 24, 34), (-1, 0, 0), [(0, 3.8), (1.6, 3.8)], 8, collar, None, collar)
    m.beam((14, 24, 37), (14, 24, 40), 1.6, 1.6, iron, up=(1, 0, 0), skip='')
    m.box(12.4, 22.4, 39.6, 15.6, 25.6, 41, iron, skip='')
    m.box(21.4, 29.2, 17.4, 28.6, 30.4, 25.4, lambda i, j, w, h, p: 'W' if i in (0, w - 1) or j in (0, h - 1) else 'd' if j in (2, 4) and 1 < i < w - 2 else 'y', skip='N')  # brass plate
    m.box(21.6, 17.6, 16, 28.4, 19.2, 26, band, skip='S')  # cover on the back
    # the bracket the lever turns in
    m.box(30, 21, 42, 32.8, 22.6, 48, dark, skip='')
    m.box(30, 25.4, 42, 32.8, 27, 48, dark, skip='')
    m.box(29.6, 21, 40.4, 33.6, 27, 42.2, dark, skip='')
    tuft(m, 8, 35, 'tap-a', 4, 4, 6)
    tuft(m, 41, 14, 'tap-b', 4, 4, 6)
    m.start('lever')
    x, y, z = HUB
    turned(m, (x, y - 4, z), (0, 1, 0), [(0, 1.7), (8, 1.7)], 6, iron, steel, steel)
    m.beam((x - 1.6, y, z - 1.8), (x + 11.6, y, z + 6.4), 2.6, 2.6, steel, skip='')
    m.beam((x + 9, y, z + 4.2), (x + 14, y, z + 7.4), 4, 4.2, plank('grip', body='i', lit='e', low='O'), skip='')
    return m


# Well

MID, SIDES = (24, 24), 12
RIM, INNER, WALL, WATER = 20.6, 14.6, 28, 19


def rocks(i, j, w, h, p):
    """Laid stones, pale with some brown ones, moss near the ground."""
    side = round(math.atan2(p[1] - 24, p[0] - 24) / (math.pi / 6))
    row = int((p[2] + 4.8) // 8)
    joint = 3 if (row + side) % 2 else 8
    if int(p[2] + 4.8) % 8 == 0 or i == joint:
        return 'x' if noise((i, j, side), 2, 'joint') > .3 else 'N'
    pick = rnd('well', row, side, i > joint)
    if p[2] < 5 and noise((i, j, side * 5), 2, 'moss') > .56:
        return 'g'
    v = noise((i, j, side * 7 + row), 2.4, 'face')
    if pick > .84:
        return 'W' if v > .7 else 'd'
    if pick < .3:
        return 'h' if v > .74 else 's'
    return 'H' if v > .7 else 's' if v < .25 else 'h'


def prop_well():
    m = Model('prop-well', (1, 1), sunk=.1).start('main')
    at = lambda z, r: ring((*MID, z), (0, 0, 1), r, SIDES)
    turned(m, (*MID, -4.8), (0, 0, 1), [(0, RIM + .6), (WALL + 4.8, RIM)], SIDES, rocks)
    top = lambda i, j, w, h, p: 'n' if i in (0, w - 1) else 'S' if noise(p, 3, 'coping') > .34 else 's'
    lo, out, inn, low = at(WALL, RIM + 1.7), at(WALL + 4, RIM + 1.7), at(WALL + 4, INNER), at(8, INNER)
    for k in range(SIDES):
        q = (k + 1) % SIDES
        d = (lo[k] + lo[q]) / 2 - vec(*MID, WALL)
        m.poly([lo[k], lo[q], out[q], out[k]], top, d)
        m.poly([out[k], out[q], inn[q], inn[k]], top, (0, 0, 1))
        m.poly([inn[k], inn[q], low[q], low[k]], lambda i, j, w, h, p: 'G' if p[2] < WATER + 4 and noise(p, 2, 'slime') > .5 else 'x' if (j + 1) % 6 == 0 or (i + j // 6 * 3) % 7 == 0 else 'N' if j > 3 else 'n', -d)
    m.poly(at(WALL, RIM + 1.7), plain('N'), (0, 0, -1))
    m.poly(at(WATER, INNER + .4), lambda i, j, w, h, p: 'H' if noise((i, j * 2.6, 0), 3, 'glint') > .8 else 'B' if noise((i, j * 2, 0), 5, 'depth') < .42 else 'w', (0, 0, 1))
    # two posts, the windlass and its crank
    for x in (4.6, 39):
        m.box(x, 21.6, WALL + 3.4, x + 4.4, 26.4, 92, lath, skip='TB')
        for s in (-1, 1):
            m.beam((x + 2.2, 24 + s * 2, 70), (x + 2.2, 24 + s * 13, 82), 2.6, 2.6, timber, skip='ends')
    z = 60
    turned(m, (9, 24, z), (1, 0, 0), [(0, 3.4), (30, 3.4)], 8, plank('drum'))
    turned(m, (18, 24, z), (1, 0, 0), [(0, 4.4), (12, 4.4)], 8, lambda i, j, w, h, p: 'm' if int(p[0]) % 2 else 'h', plain('m'), plain('m'))
    turned(m, (43.4, 24, z), (1, 0, 0), [(0, 1.3), (1.4, 1.3)], 6, iron, None, iron)
    m.beam((44.2, 24, z + 1.4), (44.2, 24, z - 11), 2.2, 1.6, iron, up=(1, 0, 0), skip='')
    m.beam((44.4, 24, z - 10.4), (47.8, 24, z - 10.4), 2.4, 2.4, lath, skip='')
    # the bucket on its rope
    m.box(23.4, 27, 47, 24.4, 28, z, plain('h'), skip='TB')
    tube(m, [(19, 27.5, 41), (20.4, 27.5, 45.6), (24, 27.5, 47.4), (27.6, 27.5, 45.6), (29, 27.5, 41)], .7, 4, dark, ends=False)
    turned(m, (24, 27.5, 32), (0, 0, 1), [(0, 4), (10, 5.2)], 8, plank('pail', 4), timber, plain('x'))
    for q, r in ((1.4, 4.6), (7, 5.2)):
        turned(m, (24, 27.5, 32 + q), (0, 0, 1), [(0, r), (1.4, r + .1)], 8, iron)
    # a roof of red painted boards, each lying over the one below it
    red = plank('red', body='R', lit='T', low='Q')
    worn = lambda i, j, w, h, p: 'd' if noise((i / 2.6, j, w), 1.8, 'bare') > .78 else red(i, j, w, h, p)
    foot, ridge = vec(0, 21.4, 79), vec(0, 0, 97)
    for s in (-1, 1):
        for k in range(4):
            a, b = (foot + (ridge - foot) * f for f in (k / 4, (k + 1) / 4 + .06))
            shut = lambda v, up: vec(0, 24 + s * v[1], v[2] + up)
            p0, p1 = shut(a, 1.6 + .0), shut(b, .4)
            x0, x1 = 1.4, 46.6
            under = vec(0, 0, 1.8)
            m.poly([p0 + vec(x0, 0, 0), p0 + vec(x1, 0, 0), p1 + vec(x1, 0, 0), p1 + vec(x0, 0, 0)], worn, (0, s, 1))
            m.poly([p0 + vec(x0, 0, 0) - under, p0 + vec(x1, 0, 0) - under, p0 + vec(x1, 0, 0), p0 + vec(x0, 0, 0)], plain('Q'), (0, s, 0))
            for x, o in ((x0, -1), (x1, 1)):
                m.poly([p0 + vec(x, 0, 0) - under, p1 + vec(x, 0, 0) - under, p1 + vec(x, 0, 0), p0 + vec(x, 0, 0)], timber, (o, 0, 0))
        a, b = vec(0, 24 + s * 21, 78.4), vec(0, 24, 96)
        m.poly([a + vec(1.8, 0, 0), a + vec(46.2, 0, 0), b + vec(46.2, 0, 0), b + vec(1.8, 0, 0)], plank('under', 7, body='D', lit='d', low='o'), (0, -s, -1))
        for x in (5.4, 39.8):  # rafters
            m.beam((x + 1.4, 24 + s * 20, 76.6), (x + 1.4, 24, 93.4), 2.8, 2.6, timber, skip='')
        for x in (.4, 45.8):  # barge boards
            m.beam((x + .9, 24 + s * 20.8, 76.4), (x + .9, 24, 94.4), 1.8, 4.6, plank('barge', body='Q', lit='R', low='q'), skip='')
    m.box(.8, 21.6, 95.4, 47.2, 26.4, 98.4, plank('ridge', body='R', lit='T', low='Q'), skip='')
    return m


MODELS = [prop_tap, prop_well]
