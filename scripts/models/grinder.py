"""prop-grinder: an iron drum on a wooden base, driven by a crank over two cog wheels, seeds from a hopper.

Working, it is rackety: the crank lurches, jams once a loop and breaks free, and every lurch throws the
whole machine off its feet. Hopper, seeds and lid follow a moment later.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, vec
from machinery import cog, dark, edged, fall, iron, plank, riveted, steel, stand, thump
from moving import Machine, blob, curve, shake, span, spring, toss, turned

N = 90
AXLE = 27  # height of the drum's axle
SHAFT = 43  # height of the crank's
RIM = 53  # top of the hopper
MID = 20  # middle of the drum and hopper, from the west

base = plank('base', 6, 'D', 'd', 'o')
board = plank('hopper', 7)
seeds = Swatch(16, lambda i, j, w, h, p: 'D' if noise((i, j, 0), 1.2, 'gap') < .24 else 'W' if noise((i, j, 0), 1.5, 's') > .7 else 'y')


def kernel(m, x, y, z, s=2.2):
    m.box(x - s / 2, y - s / 2 - .4, z, x + s / 2, y + s / 2 + .4, z + s, {'*': plain('y'), 'N': plain('W'), 'W': plain('W')}, skip='')


def body(m):
    m.part('ground', rest='main')
    for k, (x, y) in enumerate(((44, 20), (46, 24), (42.5, 29), (45.6, 28), (44, 33), (46, 17), (41.8, 24))):
        kernel(m, x, y, 0, 1.6 + k % 2 * .6)
    m.part('frame', (24, 24, 0), rest='main')
    for x in (5, 34):
        for y in (8, 33):
            m.box(x, y, 0, x + 7, y + 7, 4, iron, skip='')
    m.box(5, 9, 4, 41, 39, 12, base, skip='')
    m.box(3, 7, 11, 43, 41, 14, {'*': plank('rim'), 'T': base}, skip='')
    for x in (6, 30):  # the cheeks that carry the axle
        m.hull([(x + a, y, z) for a in (0, 3) for y, z in ((12, 14), (36, 14), (19, AXLE + 6), (29, AXLE + 6))], edged(iron, 'O'))
    turned(m, (3, 24, AXLE), (1, 0, 0), [(0, 4), (3, 5)], 6, steel, edged(steel, 'i'))
    m.box(31, 20, 32, 34, 28, SHAFT + 4, edged(iron, 'O'), skip='')
    m.hull([(x, y, z) for x, z in ((37, 13), (37, 7), (46.5, 9), (46.5, 5)) for y in (18, 30)], edged(steel, 'i'))
    m.poly([vec(46.6, 20, 6), vec(46.6, 28, 6), vec(46.6, 28, 8.6), vec(46.6, 20, 8.6)], plain('k'), (1, 0, 0))


def drum(m):
    m.part('drum', (MID, 24, AXLE), 'frame', rest='main')
    turned(m, (9, 24, AXLE), (1, 0, 0), [(0, 9), (1, 11), (20, 11), (21, 9)], 10, riveted(iron, 7), dark, dark)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        d = vec(0, math.cos(a), math.sin(a))
        m.beam(vec(10, 24, AXLE) + d * 10.6, vec(29, 24, AXLE) + d * 10.6, 3.4, 2, steel, up=d, skip='under')
    cog(m, (34.5, 24, AXLE), (1, 0, 0), 10, 2.6, 12, steel, wheel(10))


def wheel(r):
    """The face of a cog wheel: spokes between a hub and a rim."""
    def paint(i, j, w, h, p):
        x, y = i + .5 - w / 2, j + .5 - h / 2
        far = math.hypot(x, y)
        if far > r - 2.6 or far < 3:
            return 'i' if far < 1.4 else 'e'
        return 'e' if min(abs(x), abs(y)) < 1 else 'O'
    return paint


def crank(m):
    m.part('crank', (37, 24, SHAFT), 'frame', rest='main')
    cog(m, (34.5, 24, SHAFT), (1, 0, 0), 4, 2.6, 6, steel, wheel(4), turn=.5)
    turned(m, (35, 24, SHAFT), (1, 0, 0), [(0, 1.6), (5, 1.6)], 6, iron, None, iron)
    m.beam((38.5, 24, SHAFT - 6), (38.5, 24, SHAFT + 12), 2, 4, steel, up=(0, 1, 0), skip='')
    m.box(37.4, 21.4, SHAFT - 9, 39.6, 28.6, SHAFT - 4, iron, skip='')
    turned(m, (39.5, 26, SHAFT + 10), (1, 0, 0), [(0, 1.6), (1, 2.2), (4, 2.2), (4.8, 1.6)], 6, plank('grip', body='W', lit='h', low='d'), None, plain('d'))


def hopper(m):
    m.part('hopper', (MID, 24, 39), 'frame', rest='main')
    low, high = (13, 27, 17, 31, 37), (7, 33, 10, 38, RIM)
    corner = lambda b, x, y: vec(b[x], b[2 + y], b[4])
    for a, b, out in (((0, 1), (1, 1), (0, 1, 0)), ((0, 0), (1, 0), (0, -1, 0)), ((1, 0), (1, 1), (1, 0, 0)), ((0, 0), (0, 1), (-1, 0, 0))):
        pts = [corner(low, *a), corner(low, *b), corner(high, *b), corner(high, *a)]
        m.poly(pts, board, out)
        inner = [q + (vec(MID, 24, q[2]) - q) * .09 for q in pts[2:]] + [q + (vec(MID, 24, q[2]) - q) * .3 for q in pts[:2]]
        m.poly(inner, plain('o'), -vec(*out))
        m.poly([pts[3], pts[2], inner[0], inner[1]], plain('W'), (0, 0, 1))
    for x0, y0, x1, y1 in ((6, 9, 34, 11), (6, 37, 34, 39), (6, 11, 8, 37), (32, 11, 34, 37)):
        m.box(x0, y0, RIM - 3, x1, y1, RIM, edged(iron, 'O'), skip='')
    m.part('heap', (MID, 24, RIM - 3), 'hopper', rest='main')
    blob(m, (MID, 25, RIM - 4), (12, 13, 8), seeds, 8, half=True)
    m.part('lid', (MID, 10, RIM), 'hopper', rest='main')
    up = lambda y, z: vec(0, 10 + y * math.cos(LID) + z * math.sin(LID), RIM + y * math.sin(LID) + z * math.cos(LID))
    a, b = up(0, 0), up(27, 0)
    m.beam((MID, a[1], a[2]), (MID, b[1], b[2]), 27, 2, plank('lid', 7), skip='')
    for y in (4, 19):
        a, b = up(y, 2), up(y + 3, 2)
        m.beam((MID, a[1], a[2]), (MID, b[1], b[2]), 27.6, 1.2, edged(iron, 'O'), skip='under')
    a = up(25, 2)
    m.box(MID - 3, a[1] - 1, a[2], MID + 3, a[1] + 1, a[2] + 3, steel, skip='')
    m.box(MID - 9, 7.5, RIM - 2, MID + 9, 10, RIM + 1, iron, skip='')


LID = math.radians(27)  # the lid lies on the heap


def grains(m):
    spots = [(12, 31, 55), (19, 33, 56.4), (26, 30, 56), (29, 33, 54), (10, 34, 53)]
    for k, (x, y, z) in enumerate(spots):
        m.part(f'grain-{k}', (x, y, z), 'hopper')
        kernel(m, x, y, z, 2.2)
        kernel(m, x + 1.8, y - 2, z + .4, 1.9)
    for k in range(3):
        m.part(f'seed-{k}', (45, 22 + 2 * k, 7))
        kernel(m, 45, 22 + 2 * k, 6, 2.6)
    return spots


def motion(m, spots):
    n = N
    jam = span(n, 40, 52)
    turn = curve(n, (0, 0, 's'), (6, 140, 'a'), (10, 185, 'd'), (17, 360, 'a'), (20, 400, 'd'), (25, 530, 'a'), (29, 560, 'd'),
                 (36, 730, 'a'), (40, 812, 'l'), (52, 824, 'l'), (56, 1010, 'a'), (61, 1190, 'l'), (66, 1300, 'd'), (71, 1330, 's'), (81, 1425, 'a'),
                 gain=1440) + shake(n, 9, 'jam', 7) * jam
    m.move('crank', turn=(-turn, 0, 0))
    m.move('drum', at=(0, shake(n, 8, 'dy', .5), shake(n, 9, 'dz', .7)), turn=(turn / 2 + shake(n, 10, 'd', 1), 0, 0))

    # every lurch throws one side up; the jam holds the machine leaning, and it breaks free with the biggest jump
    west = sum(thump(n, *k) for k in ((6, 1.4, 6), (25, 1.5, 6), (64, 1.4, 6), (83, 1.2, 5))) + np.abs(shake(n, 9, 'feet', .5))
    east = sum(thump(n, *k) for k in ((16, 2.8, 6), (36, 2.6, 4), (52, 4.4, 9), (74, 2.4, 6))) + np.abs(shake(n, 8, 'feet2', .5))
    front = sum(thump(n, *k) for k in ((10, 2, 5), (30, 1.8, 5), (54, 3.4, 8), (70, 2.4, 5)))
    tilt = west - east + jam * (1 + shake(n, 10, 'strain', .7))  # west side up is clockwise from the front
    both = thump(n, 52, 3.2, 9) + thump(n, 16, 1.2, 6) + thump(n, 74, 1.2, 6)
    lift = stand([(x, y) for x in (5, 41) for y in (8, 40)], (-front, tilt, 0), (24, 24)) + both
    m.move('frame', at=(0, 0, lift), turn=(-front, tilt, 0))

    lag = spring(tilt, 5, .18)
    nod = spring(front, 5, .2)
    m.move('hopper', at=(0, 0, .4 * np.abs(shake(n, 9, 'h', 1))), turn=((front - nod) * .9, (lag - tilt) * .9, shake(n, 7, 'hz', .8)))
    floor = lift * 1.3 + np.abs(tilt) * .25
    air = lambda pull, bounce, by=1: np.maximum(0, toss(floor * by, pull, bounce) - floor * by)
    m.move('lid', turn=(-np.degrees(np.arcsin(np.clip(air(620, .5, 1.25) / 22, 0, .85))), 0, shake(n, 8, 'lz', .7)))
    m.move('heap', at=(0, 0, air(420, .1) * .5), size=(1, 1, 1 + .12 * spring(np.gradient(lift), 4, .3)))

    hops = [((6, 8, 13), (54, 11, 22)), ((17, 7, 9), (52, 13, 27)), ((25, 8, 14), (55, 10, 18)), ((36, 7, 12), (64, 9, 15)), ((10, 7, 9), (53, 12, 24))]
    for k, (there, back) in enumerate(hops):
        dx, dy = ((3, 2), (4, -3), (-4, 3), (-3, -4), (4, -2))[k]
        flight = np.array(fall(n, there[0], there[1], (0, 0, 0), (dx, dy, 0), there[2]))
        gone = ((np.arange(n) - there[0] - there[1]) % n) < ((back[0] - there[0] - there[1]) % n)
        flight[0] += gone * dx
        flight[1] += gone * dy
        ret = np.array(fall(n, back[0], back[1], (dx, dy, 0), (0, 0, 0), back[2]))
        on = ((np.arange(n) - back[0]) % n) < back[1]
        flight[0] += on * dx
        flight[1] += on * dy
        spin = (((np.arange(n) - back[0]) % n) / back[1]).clip(0, 1) * 360
        m.move(f'grain-{k}', at=flight + ret, turn=(spin * on, 0, 0))
    for k, (at, long) in enumerate(((8, 9), (57, 8), (27, 9))):
        u = ((np.arange(n) - at) % n)
        path = fall(n, at, long, (0, 0, 0), (.4 - k * .4, (k - 1) * 5, -6), 2)
        m.move(f'seed-{k}', at=path, turn=(u * 31, u * 17, 0), shown=u < long)


def prop_grinder():
    m = Machine('prop-grinder', (1, 1), 'work', N, still=57)
    body(m)
    drum(m)
    crank(m)
    hopper(m)
    motion(m, grains(m))
    m.mark('fx-dust', (MID, 26, RIM + 4), 'hopper')
    return m


MODELS = [prop_grinder]
