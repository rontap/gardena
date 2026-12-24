"""prop-seed-silo and prop-additive-store: the two stores that stand side by side in every farm.

The Seed silo is a round tower of staves held by wooden hoops. Seed goes up the wooden elevator behind it, through
a chute into the cap, and comes out into the bin at the front. The Additive store is a square bin up on legs with a
funnel under it that fills bags on a scale; bags go up to the hatch at the back on a hoist.
"""
import math

import numpy as np

from joinery import boards, burlap, put, sack
from kit import Model, Swatch, noise, plain, rnd, vec
from machinery import cog, dark, edged, iron, mottled, plank, steel
from moving import blob, ring, tube, turned

timber = plank('store-sill', body='D', lit='d', low='o')
lath = plank('store-lath')
pale = plank('store-pale', body='W', lit='h', low='d')
footing = mottled('n', 'S', 'N', 'footing', scale=3)
band = edged(iron, 'O')
seeds = lambda seed: Swatch(26, lambda i, j, w, h, p: 'W' if rnd(seed, i // 2, j) > .8 else 'd' if noise((i, j, 0), 1.3, seed) < .3 else 'H' if rnd(seed, i, j, 'l') > .93 else 'y')
SEED = seeds('seed')

# Seed silo

CX, CY, N = 24, 51, 12
FLOOR, EAVE = 7, 104


def wide(z):
    """The tower narrows a little on its way up; r to the flat of a side."""
    return 19.6 - 2 * (z - FLOOR) / (EAVE - FLOOR)


def shakes(i, j, w, h, p):
    """Split shingles, silvered by the weather."""
    v = rnd('shake', round(p[0] / 3), round(p[1] / 3), round(p[2] / 5))
    if j == h - 1 and v > .3:
        return 'N'
    if i % 4 == (j // 4 * 2) % 4 and j % 5 > 0:
        return 'm'
    return 'h' if v > .62 else 'S' if v < .2 else 's'


def tower(m):
    for x in (3, 34):
        for y in (31, 62):
            m.box(x, y, -4.8, x + 11, y + 9, 2, footing)
    for y in (32, 65):
        m.box(2, y, 1, 46, y + 5, 5, timber, skip='')
    m.box(4, 30.5, 4, 44, 71.5, FLOOR, plank('floor', 7), skip='')
    stave = boards('stave', 5, wear=.8)
    turned(m, (CX, CY, FLOOR), (0, 0, 1), [(z - FLOOR, wide(z)) for z in (FLOOR, 38, 70, EAVE)], N, stave)
    for k, z in enumerate((10, 33.5, 60, 86.5)):
        turned(m, (CX, CY, z), (0, 0, 1), [(0, wide(z) + 1.3), (4.4, wide(z) + 1.2)], N, lath, timber, lath)
        r = wide(z) + 1
        for az in (-60, 120):  # the iron clamp that closes each hoop
            a = math.radians(az)
            put(m, lambda: (m.box(-3, 0, .8, 3, 1.4, 3.6, band, skip='N'), m.box(-1, 1.4, 1.4, 1, 2.4, 3, plain('h'), skip='N')), (CX + r * math.sin(a), CY + r * math.cos(a), z), (0, 0, az))


def cap(m):
    """Three rows of shingles, each over the one below it, and a vent with its own lid."""
    at = lambda z: (CX, CY, z)
    for k, (z, r, high, r1) in enumerate(((103, 22.4, 8.4, 14.6), (110, 16, 8.2, 8.6), (117, 10, 6, 5))):
        turned(m, at(z), (0, 0, 1), [(-1.6, r - .8), (0, r), (high, r1)], N, By_z(z), timber if k == 0 else None)
    turned(m, at(122), (0, 0, 1), [(0, 4.6), (6, 4.6)], 8, lambda i, j, w, h, p: 'o' if j % 3 == 2 else 'd')
    turned(m, at(127.6), (0, 0, 1), [(0, 7), (1.2, 7), (5.6, 1.4)], 8, shakes, timber, plain('D'))
    turned(m, at(133), (0, 0, 1), [(0, .8), (4, .8)], 4, iron)
    blob(m, at(137.6), (1.8, 1.8, 1.8), plain('y'), 6)


def By_z(z):
    """Shingles on the slope, plain wood under its lower edge."""
    return lambda i, j, w, h, p: 'D' if p is not None and p[2] < z - .2 else shakes(i, j, w, h, p)


def elevator(m):
    """A wooden shaft with the bucket belt inside, a tray to pour seed into, a wheel to turn it, a chute at the top."""
    x0, x1, y0, y1 = 17.5, 30.5, 11, 22
    m.box(11, 5, -4.8, 37, 24, 2, footing)
    casing = plank('casing', 5)
    m.box(x0, y0, 2, x1, y1, 124, casing, skip='B')
    for z in (30, 58, 88, 112):
        m.box(x0 - 1, y0 - 1, z, x1 + 1, y1 + 1, z + 3, timber, skip='')
    for z in (40, 78):  # ties to the tower
        for x in (18.5, 27):
            m.box(x, y1, z, x + 2.5, CY - wide(z) + 1.2, z + 3, timber, skip='NS')
    m.box(x0 - 2, y0 - 2, 124, x1 + 2, y1 + 2, 138, plank('head', 5, body='D', lit='d', low='o'), skip='')
    m.box(x0 - 3.4, y0 - 3.4, 138, x1 + 3.4, y1 + 3.4, 140, pale, skip='')
    m.beam((24, y1 + 1, 128), (24, CY - 7, 114.5), 8, 7, lath, skip='ends')  # the chute
    for a, z in ((27, 125.6), (36, 119)):
        m.box(19.2, a, z - 1, 28.8, a + 2, z + 8, band, skip='')
    # the tray: a square funnel, open at the top
    lo = [vec(17, 11, 8), vec(31, 11, 8), vec(31, 4, 8), vec(17, 4, 8)]
    hi = [vec(12, 11, 25), vec(36, 11, 25), vec(36, 1.5, 25), vec(12, 1.5, 25)]
    for k, out in ((1, (1, 0, 0)), (2, (0, -1, 0)), (3, (-1, 0, 0))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], plank('tray', 6), out)
    m.poly(lo, timber, (0, 0, -1))
    m.poly([v - vec(0, 0, 4) for v in hi], SEED, (0, 0, 1))
    blob(m, (24, 6.4, 20), (8, 3.6, 5), SEED, 6, half=True)
    for a, b, c, d in ((11, 1, 37, 2.6), (11, 2.6, 12.8, 11), (35.2, 2.6, 37, 11)):
        m.box(a, b, 22.6, c, d, 25.6, lath, skip='')
    for x in (14, 31):
        m.box(x, 4.4, 2, x + 3, 7.4, 14, timber, skip='B')
    # the wheel on the west side
    hub = vec(14.6, 16.5, 48)
    turned(m, hub - vec(1.6, 0, 0), (1, 0, 0), [(0, 1.6), (4.6, 1.6)], 6, dark, dark)
    rim = ring(hub, (1, 0, 0), 8.6, 10)
    for a, b in zip(rim, rim[1:] + rim[:1]):
        m.beam(a, b, 1.8, 1.8, steel, up=hub - (a + b) / 2, skip='ends')
    for k in range(5):
        m.beam(hub, rim[k * 2], 1.4, 1.2, iron, up=(1, 0, 0), skip='ends')
    m.beam(rim[1] - vec(6.2, 0, 0), rim[1], 2.4, 2.4, pale, skip='')


def bin_(m):
    """The bin seed is taken from, at working height, under a barred window that shows how full the silo is."""
    y = CY + wide(40)
    x0, x1, y1 = 9, 39, 87
    m.poly([vec(13, y + .5, 40), vec(35, y + .5, 40), vec(35, y + .5, 56), vec(13, y + .5, 56)], lambda i, j, w, h, p: 'k' if j < 5 + 3 * noise((i, 0, 0), 3, 'mouth') else 'x', (0, 1, 0))
    m.poly([vec(12, y - 2, 52), vec(36, y - 2, 52), vec(36, y1 - 2, 40), vec(12, y1 - 2, 40)], SEED, (0, .4, 1))
    blob(m, (24, y + 6, 44.4), (9, 7, 5.6), SEED, 7, half=True)
    side = plank('bin', 6)
    back = y - 6
    for x, q, out in ((x0, x0 + 2.4, -1), (x1, x1 - 2.4, 1)):  # cheeks, lower towards the front
        shape = [(back, 31), (y1, 31), (y1, 44), (y + 2, 56), (back, 56)]
        m.poly([vec(x, a, b) for a, b in shape], side, (out, 0, 0))
        m.poly([vec(q, a, b) for a, b in shape], side, (-out, 0, 0))
        m.poly([vec(x, y1, 44), vec(q, y1, 44), vec(q, y + 2, 56), vec(x, y + 2, 56)], pale, (0, 1, 1))
        m.poly([vec(x, y + 2, 56), vec(q, y + 2, 56), vec(q, back, 56), vec(x, back, 56)], pale, (0, 0, 1))
    m.box(x0, y1 - 2.4, 31, x1, y1, 44, side, skip='TB')
    m.box(x0 - .8, y1 - 3, 43, x1 + .8, y1 + .8, 45, pale, skip='')
    m.box(x0, back, 30, x1, y1, 31.6, timber, skip='T')
    for x in (12, 32.5):  # brackets
        m.beam((x + 1.7, y - 1, 12), (x + 1.7, y1 - 4, 30), 3.4, 3.4, timber, skip='ends')
    scoop = lambda: (m.box(-2.6, -4, 0, 2.6, 4, 3, steel, skip='T'), m.poly([vec(-2.6, -4, 2.4), vec(2.6, -4, 2.4), vec(2.6, 4, 2.4), vec(-2.6, 4, 2.4)], SEED, (0, 0, 1)), m.beam((0, 4, 2), (0, 11, 4), 1.8, 1.8, pale, skip=''))
    put(m, scoop, (30, 76.5, 46), (-24, 0, 24))
    # the window
    y = CY + wide(72) - .2
    w, z0, z1 = 9, 66, 82
    m.box(CX - w, y - 1, z0, CX + w, y + 1, z1, {'*': timber, 'S': lambda i, j, a, b, p: 'x' if j < 5 + 2 * noise((i, 0, 0), 4, 'fill') else SEED.paint(i, j, a, b, p)}, skip='NTB')
    for a, b, c, d in ((-w - 2.4, z0 - 2.4, w + 2.4, z0), (-w - 2.4, z1, w + 2.4, z1 + 2.4), (-w - 2.4, z0, -w, z1), (w, z0, w + 2.4, z1)):
        m.box(CX + a, y - 2, b, CX + c, y + 3.4, d, lath, skip='N')
    for x in (-4.5, 0, 4.5):
        m.box(CX + x - .6, y + 1, z0, CX + x + .6, y + 2.2, z1, iron, skip='NTB')
    m.beam((CX, y - 1, z1 + 6), (CX, y + 7, z1 + 2.4), 26, 1.6, shakes, skip='')
    # the clean-out door
    y = CY + wide(16)
    m.box(CX - 9, y - 1, 9, CX + 9, y + 2, 29, timber, skip='NB')
    m.box(CX - 7, y + 2, 10, CX + 7, y + 3, 27, plank('hatch', 5), skip='NB')
    for z in (12.5, 21.5):
        m.box(CX - 8, y + 3, z, CX + 3, y + 3.8, z + 2.4, band, skip='N')
    m.box(CX + 3.4, y + 3, 16, CX + 5.4, y + 4.8, 21, dark, skip='N')


def rungs(m):
    """An iron ladder to the cap on the west side, and a strip of glass on the south-east side."""
    y0, y1 = CY - 5.5, CY + 5.5
    for y in (y0, y1 - 1.6):
        m.beam((2, y + .8, 14), (3.4, y + .8, 109), 1.6, 1.6, iron, up=(1, 0, 0), skip='')
    for k in range(12):
        z = 18 + 7.6 * k
        m.box(1.9 + 1.4 * (z - 14) / 95, y0 + 1.6, z, 3.3 + 1.4 * (z - 14) / 95, y1 - 1.6, z + 1.4, steel, skip='NS')
    for z in (28, 56, 82, 100):
        for y in (y0, y1 - 1.6):
            m.box(2.4, y, z, CX - wide(z) + .6, y + 1.6, z + 1.6, iron, skip='EW')
    a = math.radians(60)
    r = wide(56) + .3

    def glass(i, j, w, h, p):
        return 'B' if j < h * .3 else 'O' if j % 5 == 4 and i > 1 else SEED.paint(i, j % 26, w, h, p)
    for z in (40, 66):
        r = wide(z + 9) - .2
        put(m, lambda: (m.box(-2, 0, 0, 2, 1, 17, glass if z > 50 else lambda i, j, w, h, p: 'O' if j % 5 == 4 and i > 1 else SEED.paint(i, j, w, h, p), skip='NTB'),
                        *[m.box(*q, plain('i'), skip='N') for q in ((-3.4, 0, 0, -2, 1.8, 17), (2, 0, 0, 3.4, 1.8, 17), (-3.4, 0, -1.6, 3.4, 1.8, 0), (-3.4, 0, 17, 3.4, 1.8, 18.6))]),
            (CX + r * math.sin(a), CY + r * math.cos(a), z), (0, 0, 60))


def prop_seed_silo():
    m = Model('prop-seed-silo', (1, 2), sunk=.1).start('main')
    for part in (tower, cap, elevator, bin_, rungs):
        part(m)
    return m


# Additive store

X0, X1, Y0, Y1 = 6, 42, 33, 76  # outer faces of the bin
LOW, TOP = 60, 110
SPOUT = (24, 66)

green = mottled('g', 'L', 'G', 'paint-green', scale=3, high=.86, low=.36)


def lined(i, j, w, h, p):
    """Lying boards, limewashed, with the litre lines and name stencilled in gold on the front."""
    if p[1] > Y1 - .1:
        x, z = p[0], p[2]
        if 67 < z < 70 and (10 < x < 18 or 21 < x < 31) or 63 < z < 65.6 and 10 < x < 22:
            return 'y' if rnd('stencil', i, j) > .12 else 'W'
    return BOARD(i, j, w, h, p)


BOARD = boards('additive', 8, upright=False, wear=.82)


def frame(m):
    for x0 in (3, 35):
        for y0 in (30, 70):
            m.box(x0, y0, -4.8, x0 + 10, y0 + 9, 2, footing)
    for x in (4, 39):
        m.box(x, 28, 1.6, x + 5, 81, 6, timber, skip='')
    m.box(9, 32, 2, 39, 36, 5.4, timber, skip='EW')
    for x in (4.5, 38.5):  # legs run up past the bin to the lid
        for y in (31.5, 72.5):
            m.box(x, y, 6, x + 5, y + 5, TOP, timber, skip='TB')
    for x in (5, 39.4):
        for a, b in ((37, 72), (72, 37)):
            m.beam((x + 1.8, a, 8), (x + 1.8, b, 56), 3.2, 1.8 + (a > b) * .6, lath, up=(1, 0, 0), skip='ends')
    for a, b in ((10, 38), (38, 10)):
        m.beam((a, 33.4, 8), (b, 33.4, 56), 3.2, 1.6 + (a > b) * .6, lath, up=(0, -1, 0), skip='ends')
    for x, q in ((9, 17), (39, 31)):  # the front stays open; two short braces
        m.beam((x, 74.6, 44), (q, 74.6, 56), 3, 3, lath, up=(0, 0, 1), skip='ends')


def hopper(m):
    m.box(X0, Y0, LOW, X1, Y1, TOP, {'*': BOARD, 'S': lined}, skip='TB')
    for z in (LOW - 3, 82 - 30 + 34, TOP - 4):
        q = 1.4 if z != LOW - 3 else 2
        if z == 86:
            for a, b, c, d in ((X0 - q, 37, X0, 72.5), (X1, 37, X1 + q, 72.5)):
                m.box(a, b, z - 2, c, d, z + 1, lath, skip='')
            continue
        for a, b, c, d in ((X0 - q, Y0 - q, X1 + q, Y0), (X0 - q, Y1, X1 + q, Y1 + q), (X0 - q, Y0, X0, Y1), (X1, Y0, X1 + q, Y1)):
            m.box(a, b, z, c, d, z + 4, lath, skip='')
    x, y = SPOUT
    lo = [vec(x - 6, y + 5, 38), vec(x + 6, y + 5, 38), vec(x + 6, y - 5, 38), vec(x - 6, y - 5, 38)]
    hi = [vec(X0, Y1, LOW), vec(X1, Y1, LOW), vec(X1, Y0, LOW), vec(X0, Y0, LOW)]
    for k, out in enumerate(((0, 1, 0), (1, 0, 0), (0, -1, 0), (-1, 0, 0))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], plank('funnel', 6, body='D', lit='d', low='o'), vec(*out) - vec(0, 0, .5))
    m.box(x - 7, y - 6, 34, x + 7, y + 6, 39, band, skip='')  # the slide gate
    m.box(x - 5, y + 6, 35.4, x + 5, y + 10.4, 37, steel, skip='N')
    m.box(x - 3.6, y + 10.4, 34.6, x + 3.6, y + 12.2, 37.6, green, skip='')
    turned(m, (x, y, 34.2), (0, 0, -1), [(0, 5.4), (4, 5), (8.4, 5.8)], 8, burlap('sock', body='h', lit='H', low='s'))


def scale(m):
    """A bag being filled on a weighing platform."""
    x, y = SPOUT
    m.box(x - 11, y - 11, 1.4, x + 11, y + 13, 4.6, band)
    m.box(x - 10, y - 10, 4.6, x + 10, y + 12, 6, edged(steel, 'i'))
    sacking = burlap('fert', body='h', lit='H', low='s')
    label = lambda i, j, w, h, p: 'G' if p is not None and 12 < p[2] < 17 and p[1] > 2 and abs(p[0]) < 5 else sacking(i, j, w, h, p)
    put(m, lambda: sack(m, 8.6, 7, 21.4, label, plain('D')), (x, y, 6))


SIGN = ['......hhhh......', '.......dd.......', '.....hhhhhh.....', '....hhhhhhhh....', '...hhhhhhLLhh...', '...hhLLhLLLhh...',
        '...hhLLLLLhhh...', '...hhhLLLhhhh...', '...hhhhLhhhhh...', '...hhhhLhhhhh...', '...shhhLhhhhs...', '....ssssssss....']


def emblem(i, j, w, h, p):
    """A bag with a leaf on dark green."""
    x, y = i - (w - 16) // 2, j - (h - 12) // 2
    if 0 <= x < 16 and 0 <= y < 12 and SIGN[y][x] != '.':
        return SIGN[y][x]
    return 'g' if noise((i, j, 0), 3, 'sign') > .72 else 'G'


def plates(m):
    m.box(12, Y1, 73, 36, Y1 + 1.8, 93, {'*': timber, 'S': emblem}, skip='N')
    for a, b, c, d in ((10, 71, 38, 73.2), (10, 92.8, 38, 95), (10, 73.2, 12.2, 92.8), (35.8, 73.2, 38, 92.8)):
        m.box(a, Y1, b, c, Y1 + 3.2, d, timber, skip='N')
    # east: a float on a cord shows how full the bin is
    ticks = lambda i, j, w, h, p: 'H' if j % 5 == 2 and (i > 1 if j % 10 == 2 else i > 4) else 'G'
    m.box(X1, 50, 64, X1 + 1.2, 58, 104, {'*': timber, 'E': ticks}, skip='W')
    turned(m, (X1 + .6, 60, 105), (1, 0, 0), [(0, 2.8), (2.2, 2.8)], 8, dark, None, iron)
    m.box(X1 + 1.6, 62.2, 80, X1 + 2.2, 62.9, 105, plain('O'), skip='')
    m.hull([(X1 + u, 60 + a, 81 + b) for a, b in ((4.4, 3.4), (4.4, -3.4), (-3, 0)) for u in (1.4, 2.8)], plain('r'))
    m.box(X1 + 1.4, 59.8, 73, X1 + 3, 65, 77.6, iron, skip='')


def lid(m):
    """A low hipped lid of green boards with a cap piece."""
    a, b, c, d, z = 1.6, 46.4, 28.4, 80.6, TOP
    m.box(a + 1, c + 1, z - .6, b - 1, d - 1, z + 2.6, timber, skip='T')
    board = lambda i, j, w, h, p: 'k' if j % 6 == 5 and rnd('gap', i // 9, j) > .1 else 'G' if noise((i / 5, j, j // 6 * 7), 1.7, 'lid') < .4 else 'L' if noise((i / 4, j, j // 6), 1.5, 'lid2') > .84 else 'g'
    lo = [vec(a, d, z + 2.4), vec(b, d, z + 2.4), vec(b, c, z + 2.4), vec(a, c, z + 2.4)]
    hi = [vec(16, 66, z + 13), vec(32, 66, z + 13), vec(32, 43, z + 13), vec(16, 43, z + 13)]
    m.poly(lo, timber, (0, 0, -1))
    for k, out in enumerate(((0, 1, 1), (1, 0, 1), (0, -1, 1), (-1, 0, 1))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], board, out)
        m.beam(lo[k] * .97 + hi[k] * .03, hi[k], 2.4, 1.2, plank('hip', body='G', lit='g', low='G'), skip='under')
    m.box(14.6, 41.6, z + 12.4, 33.4, 67.4, z + 15, plank('capping', body='G', lit='g', low='G'), skip='')


def hoist(m):
    """A beam over the hatch in the back wall, with a pulley, and bags waiting on the ground."""
    z = TOP + 15
    m.beam((24, 64, z), (24, 6, z), 4, 4.4, timber, skip='')
    m.beam((24, 30.6, TOP - 4), (24, 15, z), 3, 3, lath, skip='ends')
    for x in (21, 25.4):
        m.box(x, 8, z - 7, x + 1.6, 11, z + 5, iron, skip='')
    turned(m, (22.6, 9.5, z - 4), (1, 0, 0), [(0, 3.6), (2.8, 3.6)], 8, pale, pale, pale)
    rope = plain('h')
    m.box(23.4, 5.6, 46, 24.4, 6.6, z - 4, rope, skip='TB')
    m.box(23.4, 12.4, 88, 24.4, 13.4, z - 4, rope, skip='TB')
    m.beam((23.9, 12.9, 88), (23.9, 30.4, 66), 1, 1, rope, skip='ends')
    m.box(21, 27.6, 63.6, 27, 31.6, 66, iron, skip='')
    tube(m, [(23.9, 6.1, 46), (23.9, 6.1, 42), (23.9, 8.4, 39.4), (23.9, 10, 42)], 1, 5, dark)
    y = Y0
    m.box(13, y - 1.4, 68, 35, y, 100, timber, skip='S')
    m.box(15, y - 2.6, 70, 33, y - 1.4, 98, plank('loft', 6), skip='S')
    for v in (74, 90):
        m.box(14, y - 3.4, v, 29, y - 2.6, v + 3, band, skip='S')
    m.box(29.6, y - 4.4, 82, 31.6, y - 2.6, 88, dark, skip='S')
    for x in (9, 22.5, 36):  # a pallet with bags
        m.box(x, 4, -2, x + 3, 25, 3, timber, skip='B')
    for k in range(4):
        m.box(7, 4 + k * 5.4, 3, 41, 8.4 + k * 5.4, 4.6, lath, skip='B')
    for x, y, q, k in ((15.4, 15, 7, 0), (32.2, 14.4, -5, 1)):
        put(m, lambda: sack(m, 7.4, 6, 21 - k * 2, burlap('bag%d' % k, lit='W')), (x, y, 4.6), (0, 0, q))


def carboys(m):
    """Two glass bottles of weed spray in baskets, under the bin."""
    weave = lambda i, j, w, h, p: ('W' if (i // 2 + j // 2) % 2 else 'd') if j % 2 else 'D'
    pane = Swatch(14, lambda i, j, w, h, p: 'H' if rnd('glint', i // 2, j // 3) > .93 else 'B' if noise((i, j, 0), 4, 'glass') < .4 else 'w')
    for x in (15.6, 32.4):
        turned(m, (x, 46, 5.4), (0, 0, 1), [(0, 5.8), (11, 7.4), (12.4, 7.4)], 8, weave, None, plain('o'))
        turned(m, (x, 46, 17.8), (0, 0, 1), [(0, 6.6), (4, 6.2), (8, 2.6), (12, 2.2)], 8, pane)
        turned(m, (x, 46, 29.6), (0, 0, 1), [(0, 2.8), (2.6, 2.8)], 6, pale, None, pale)


def prop_additive_store():
    m = Model('prop-additive-store', (1, 2), sunk=.1).start('main')
    for part in (frame, hopper, scale, plates, lid, hoist, carboys):
        part(m)
    return m


MODELS = [prop_seed_silo, prop_additive_store]
