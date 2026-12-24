"""prop-research-station: a bench with a recorder, a lens over a sample dish and a probe that visits three seedlings.

Working, it is curious and precise: the probe runs to a seedling, stops dead, lowers itself, hesitates, touches.
Only then the pen writes, the lamp counts and the green bars take a step. It waits, measures the second one twice,
goes on to the third and hurries back to the first.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, rnd, vec
from machinery import dark, edged, iron, plank, steel
from moving import Machine, blob, bump, curve, shake, spring, tube, turned

N = 150
BENCH = 41
DRUM = (20, 21, 55)
DISH = (49, 27)
POTS = (67, 77.4, 88)
ROW = 27  # the pots stand in one line, from the north
RAIL = 71

wood = plank('desk', 7, body='d', lit='W', low='D')
timber = plank('desk-leg', body='D', lit='d', low='o')
brass = lambda i, j, w, h, p: 'H' if noise(p, 2.6, 'shine') > .74 else 'W' if noise(p, 3, 'brass') < .34 else 'y'
soil = Swatch(12, lambda i, j, w, h, p: 'o' if noise((i, j, 0), 1.6, 'soil') < .45 else 'D')
leaf = lambda i, j, w, h, p: 'g' if i == w // 2 else 'L'


def case_paint(i, j, w, h, p):
    """Cream paint on a steel case, a seam round every side."""
    if min(i, w - 1 - i, j, h - 1 - j) == 1:
        return 'm'
    v = noise(p, 5, 'case')
    return 'H' if v > .58 else 's' if v < .24 else 'h'


def bench(m):
    m.part('bench', rest='off')
    m.box(2, 5, 0, 94, 43, 3, plank('platform', 7, body='D', lit='d', low='o'), skip='')
    for x in (37, 88):
        for y in (9, 35):
            m.box(x, y, 3, x + 4, y + 4, BENCH - 3, timber, skip='TB')
    m.box(34, 7, BENCH - 3, 94, 41, BENCH, wood, skip='')
    m.box(36, 36.4, BENCH - 8, 92, 38.6, BENCH - 3, timber, skip='T')
    m.box(37, 10, 13, 92, 38, 15, wood, skip='')
    for k in range(2):  # drawers
        x = 44 + k * 22
        m.box(x, 38.6, BENCH - 8, x + 18, 39.8, BENCH - 3.4, edged(plank(f'drawer{k}', body='W', lit='h', low='d'), 'D'), skip='N')
        m.box(x + 7.6, 39.8, BENCH - 6.6, x + 10.4, 41, BENCH - 5, brass, skip='N')
    # books, rolled drawings and a box of samples on the lower shelf
    at = 41
    for k, (w, h, c) in enumerate(((3, 11, 'R'), (2.4, 12.6, 'B'), (3.4, 10, 'G'), (2.6, 12, 'Q'), (3, 11, 'y'))):
        m.box(at, 24, 15, at + w, 35 - k % 2, 15 + h, {'*': (lambda c: lambda i, j, w, h, p: 'H' if j in (2, 3) and h > 6 else c)(c), 'T': plain('H')})
        at += w + .2
    for x, y, z in ((60, 28, 17.4), (64.6, 29, 17.4), (62.4, 28.4, 21.2)):
        turned(m, (x, 14 + y - 28, z), (0, 1, 0), [(0, 2.2), (21, 2.2)], 7, lambda i, j, w, h, p: 'R' if 25 < p[1] < 27.4 else 'H' if noise(p, 3, 'roll') > .4 else 'h', plain('s'), lambda i, j, w, h, p: 's' if (i + j) % 3 else 'm')
    m.box(72, 18, 15, 89, 35, 23, plank('samples', 4, body='W', lit='h', low='d'), skip='B')
    for k in range(6):
        blob(m, (75 + k % 3 * 5.4, 22.6 + k // 3 * 8, 23), (2.4, 2.4, 2.2), Swatch(8, plain(('r', 'y', 'L', 'p', 'r', 'y')[k])), 6, half=True, turn=k * .2)
    # sheets with pressed leaves, pinned to a board behind the pots
    m.box(63, 8.4, BENCH, 93, 10.4, BENCH + 17, timber, skip='B')
    for k, x in enumerate((65, 74.4, 83.8)):
        def sheet(i, j, w, h, p, k=k):
            u, v = abs(i + .5 - w / 2), j
            if j == 0 and i == w // 2:
                return 'r'
            if u < 1 and 3 < v < h - 2:
                return 'G'
            if u < (3.2 - abs(v - 6.5 - k) * .8) or (v in (9, 10) and u < 3 and k == 1):
                return 'g'
            return 'm' if v == h - 2 and i % 3 else 'H'
        m.box(x, 10.4, BENCH + 2 + k % 2, x + 8.4, 10.8, BENCH + 15, {'*': plain('h'), 'S': sheet}, skip='NB')
    pots(m)
    rail(m)
    column(m)
    lens_foot(m)


def case(m):
    """The recorder: a cream case with two green windows, a red top and the drum above it."""
    m.part('case', rest='off')
    x0, x1, y0, y1 = 5, 35, 9, 37
    m.box(x0, y0, 5, x1, y1, 42, case_paint, skip='')
    m.box(x0 + 1, y0 + 1, 3, x1 - 1, y1 - 1, 5, dark)
    m.box(x0 - 1, y0 - 1, 42, x1 + 1, y1 + 1, 46, lambda i, j, w, h, p: 'T' if noise(p, 4, 'cover') > .62 else 'Q' if noise(p, 4, 'cover') < .24 else 'R', skip='')
    for z in SLOT:
        m.box(x0 + 3, y1, z - 1.4, x1 - 3, y1 + 1, z + 5.4, edged(iron, 'O'), skip='N')
        m.poly([vec(x0 + 4.4, y1 + 1.1, z), vec(x1 - 4.4, y1 + 1.1, z), vec(x1 - 4.4, y1 + 1.1, z + 4), vec(x0 + 4.4, y1 + 1.1, z + 4)], lambda i, j, w, h, p: 'G' if i % 5 == 0 else 'k', (0, 1, 0))
    # switches and a jack with its lead below the windows
    for k in range(3):
        turned(m, (11 + k * 5, y1, 13), (0, 1, 0), [(0, 1.7), (1.6, 1.5)], 6, dark, None, plain('hyh'[k]))
    m.box(25, y1, 9.6, 31, y1 + .8, 16.4, brass, skip='N')
    m.box(26, y1 + .8, 11, 30, y1 + 1, 15, plain('k'), skip='N')
    # air slits west, pipes north
    for k in range(5):
        m.poly([vec(x0 - .1, 14, 14 + k * 4), vec(x0 - .1, 32, 14 + k * 4), vec(x0 - .1, 32, 16 + k * 4), vec(x0 - .1, 14, 16 + k * 4)], plain('k'), (-1, 0, 0))
    copper = lambda i, j, w, h, p: 'T' if noise(p, 3, 'coil') > .55 else 'R'
    for k in range(4):
        tube(m, [(10 + k * 2, y0 - .4, 12 + k * 6), (12, y0 - 3, 13 + k * 6), (28, y0 - 3, 15 + k * 6), (30 - k * 2 % 3, y0 - .4, 16 + k * 6)], 1.3, 5, copper, ends=False)
    # what the drum turns in
    x, y, z = DRUM
    for s in (-1, 1):
        m.hull([(x + s * 12.4 + a, y + b, c) for a in (-1, 1) for b, c in ((-5, 46), (5, 46), (-1.6, z + 2.4), (1.6, z + 2.4))], edged(iron, 'O'))
    m.box(x - 4, y + 13.4, 46, x + 4, y + 16.4, 48, iron, skip='B')
    m.box(27.6, 29.8, 46, 34, 36, 49, dark, skip='B')  # foot of the red lamp
    turned(m, (*LAMP, 49), (0, 0, 1), [(0, 2.4), (5, 2.4), (6.4, 1.2)], 8, plain('r'), None, plain('r'))
    m.part('drum', DRUM, rest='off')

    def paper(i, j, w, h, p):
        a = math.atan2(p[2] - z, p[1] - y) / (2 * math.pi) % 1
        if a < .05:
            return 'R'  # the clip that holds the sheet: the drum is seen to turn
        lines = [x + 6 * math.sin(a * 40) * math.exp(-((a - c) / .06) ** 2) for c in (.25, .5, .56, .82)]
        if any(abs(p[0] - q) < .7 for q in lines if abs(q - x) > .15) or abs(p[0] - x) < .5:
            return 'g'
        return 's' if int(p[0]) % 5 == 0 or int(a * 20) != int(a * 20 + .3) else 'H'
    turned(m, (x - 10, y, z), (1, 0, 0), [(0, 7.4), (20, 7.4)], 12, paper, brass, brass)
    turned(m, (x - 13.6, y, z), (1, 0, 0), [(0, 1.4), (27.2, 1.4)], 6, steel, steel, steel)
    m.part('pen', (x, y + 15, 48), rest='off')
    m.beam((x, y + 15, 47), (x, y + 8.6, z + 3), 1.4, 1, steel, up=(0, 1, .6), skip='')
    m.beam((x, y + 9.2, z + 2.2), (x, y + 7, z + 1.6), 1.8, 1.6, plain('r'), skip='')
    blob(m, (x, y + 15, 48), (1.8, 1.8, 1.8), brass, 6)


SLOT = (20, 31)
LAMP = (30.8, 32.9)


def pots(m):
    for k, x in enumerate(POTS):
        clay = lambda i, j, w, h, p, k=k: 'T' if noise(p, 3, f'clay{k}') > .56 else 'R'
        turned(m, (x, ROW, BENCH), (0, 0, 1), [(0, 3.2), (6, 4.2)], 8, clay)
        turned(m, (x, ROW, BENCH + 5), (0, 0, 1), [(0, 4.8), (2.4, 5)], 8, clay, plain('Q'), None)
        turned(m, (x, ROW, BENCH + 6.8), (0, 0, 1), [(0, 4.8), (.1, 4.8)], 8, clay, None, soil)
        m.box(x - 2, ROW + 4.4, BENCH + 1.4, x + 2, ROW + 5, BENCH + 4.4, plain('H'), skip='N')
        m.box(x - 1.2, ROW + 5, BENCH + 2.4, x + 1.2, ROW + 5.1, BENCH + 3.4, plain(('r', 'y', 'p')[k]), skip='N')


def seedling(m, k):
    x, z = POTS[k], BENCH + 6.8
    high = (8, 10, 7)[k]
    m.part(f'sprout-{k}', (x, ROW, z), rest='off')
    tube(m, [(x, ROW, z - 1), (x + .5, ROW + .3, z + high * .5), (x, ROW, z + high)], [.9, .8, .7], 5, plain('g'), ends=False)
    for q in range(2 + (k == 1) * 2):
        a = q * (math.pi if k != 1 else math.pi / 2) + .4 + k * .5
        d = vec(math.cos(a), math.sin(a), 0)
        s = vec(x, ROW, z + high - (1.6 if q > 1 else 0))
        m.strip([s, s + d * 2.6 + vec(0, 0, 1.8), s + d * 5.4 + vec(0, 0, 1.2), s + d * 7 - vec(0, 0, .4)], (-d[1], d[0], 0), m.region(4, 7, leaf), 4, [7, 4, 2, 0])


def rail(m):
    """Two posts and a rail over the pots, with a small lamp for each."""
    for x in (61.4, 94):
        m.box(x - 1.4, ROW - 6.6, BENCH, x + 1.4, ROW - 3.8, RAIL + 4, steel, skip='B')
        m.box(x - 2, ROW - 7.4, BENCH, x + 2, ROW - 3, BENCH + 2, iron, skip='B')
    m.box(61, ROW - 6.4, RAIL + 1, 94.4, ROW - 4, RAIL + 4, edged(steel, 'i'), skip='')
    for k in range(16):
        m.box(63 + k * 1.95, ROW - 4, RAIL + 1.6, 63.8 + k * 1.95, ROW - 3.4, RAIL + 3, dark, skip='NB')
    for x in POTS:
        m.box(x - 1.6, ROW - 6.6, RAIL + 4, x + 1.6, ROW - 3.4, RAIL + 5, dark, skip='B')
        blob(m, (x, ROW - 5, RAIL + 5), (1.5, 1.5, 2.2), Swatch(6, plain('B')), 6, half=True)


def probe(m):
    x = POTS[0]
    m.part('carriage', (x, ROW - 3, RAIL), rest='off')
    m.box(x - 3.4, ROW - 7.6, RAIL - 1, x + 3.4, ROW - 6.6, RAIL + 4.6, iron, skip='')
    m.box(x - 3.4, ROW - 3.2, RAIL - 1.6, x + 3.4, ROW + 2.4, RAIL + 4.6, edged(plank('carriage', body='y', lit='H', low='W'), 'W'), skip='')
    turned(m, (x, ROW + 2.4, RAIL + 1.6), (0, 1, 0), [(0, 1.8), (.6, 1.8)], 8, dark, None, lambda i, j, w, h, p: 'H' if math.hypot(i + .5 - w / 2, j + .5 - h / 2) < 1.4 else 'k')
    m.part('probe', (x, ROW, RAIL), 'carriage', rest='off')
    turned(m, (x, ROW, RAIL - 8), (0, 0, 1), [(0, .9), (17, .9)], 6, steel, None, plain('r'))
    turned(m, (x, ROW, RAIL - 9.4), (0, 0, 1), [(0, .5), (1.4, 1.6), (3.4, 1.6), (4, .9)], 6, brass, plain('w'))


COLUMN = (41, 14)


def column(m):
    """A tall glass in a brass foot; the bubbles are wider than the water, so they show."""
    x, y = COLUMN
    turned(m, (x, y, BENCH), (0, 0, 1), [(0, 4.6), (2, 4.6), (3.4, 3.2)], 8, brass, None, brass)
    turned(m, (x, y, BENCH + 3), (0, 0, 1), [(0, 2.2), (25, 2.2)], 8, lambda i, j, w, h, p: 'B' if p[2] < BENCH + 23 and noise(p, 3, 'water') < .4 else 'w' if p[2] < BENCH + 23 else 'h')
    turned(m, (x, y, BENCH + 27), (0, 0, 1), [(0, 3.4), (2.4, 3.4)], 8, brass, brass, plain('k'))
    for a in range(4):
        t = (a + .5) * math.pi / 2
        m.beam((x + 3.4 * math.cos(t), y + 3.4 * math.sin(t), BENCH + 3), (x + 3.4 * math.cos(t), y + 3.4 * math.sin(t), BENCH + 27), .8, .8, plain('H'), up=(math.cos(t), math.sin(t), 0), skip='ends')
    tube(m, [(x, y, BENCH + 28), (x + .4, y, BENCH + 32), (x + 4, y, BENCH + 33), (x + 7, y + 1, BENCH + 29), (x + 8, y + 5, BENCH + 12), (DISH[0], DISH[1] - 8, BENCH + 2.4)], 1, 5, lambda i, j, w, h, p: 'h' if noise(p, 3, 'hose') > .4 else 's', ends=False)


def dish(m):
    x, y = DISH
    m.part('dish', (x, y, BENCH), rest='off')
    turned(m, (x, y, BENCH), (0, 0, 1), [(0, 5), (1.4, 5)], 8, dark)

    def scale(i, j, w, h, p):
        a, far = math.atan2(p[1] - y, p[0] - x) / (2 * math.pi) % 1, math.hypot(p[0] - x, p[1] - y)
        return 'k' if far > 6.6 and (a * 12) % 1 < .2 else 'r' if far > 6.6 and a < .06 else 'h' if far > 6.4 else 'H'
    turned(m, (x, y, BENCH + 1.4), (0, 0, 1), [(0, 8.4), (1.4, 8.8)], 12, brass, dark, scale)
    # half a tomato, two seeds and a leaf
    c = vec(x - 1.4, y, BENCH + 2.8)

    def flesh(i, j, w, h, p):
        d, a = math.hypot(p[0] - c[0], p[1] - c[1]), math.atan2(p[1] - c[1], p[0] - c[0])
        return 'r' if d > 3.6 else 'b' if math.cos(a * 3) > .5 else 'y' if d > 1.8 and rnd('pip', i, j) > .5 else 'r'
    turned(m, c, (0, 0, 1), [(0, 2.4), (1.4, 4), (3.2, 4.5)], 10, plain('r'), None, flesh)
    m.box(x + 4.4, y - 2, BENCH + 2.8, x + 5.8, y - .6, BENCH + 3.6, plain('W'))
    m.box(x + 4, y + 2.2, BENCH + 2.8, x + 5.4, y + 3.4, BENCH + 3.6, plain('W'))


ARM = (57, 12)
ELBOW = (59, 13, 66)
EYE = (50, 25.6, 57)  # the middle of the lens


def lens_foot(m):
    x, y = ARM
    turned(m, (x, y, BENCH), (0, 0, 1), [(0, 4.4), (2, 4.2)], 8, dark, None, dark)
    turned(m, (x, y, BENCH + 2), (0, 0, 1), [(0, 1.4), (10, 1.4)], 6, brass)


def lens(m):
    x, y = ARM
    m.part('arm', (x, y, BENCH + 10), rest='off')
    blob(m, (x, y, BENCH + 11.4), (2.2, 2.2, 2.2), brass, 6)
    m.beam((x, y, BENCH + 11), ELBOW, 2, 1.8, steel, up=(0, 1, 0), skip='')
    m.part('lens', ELBOW, 'arm', rest='off')
    e, c = vec(*ELBOW), vec(*EYE)
    blob(m, e, (2, 2, 2), brass, 6)
    flat = vec(c[0] - e[0], c[1] - e[1], 0) / math.hypot(c[0] - e[0], c[1] - e[1])
    edge = c - flat * 8.4
    m.beam(e, edge, 1.8, 1.6, steel, skip='')
    tilt = vec(-.05, .34, 1)
    a = tilt / np.linalg.norm(tilt)
    side = np.cross(a, vec(1, 0, 0))
    side /= np.linalg.norm(side)
    up = np.cross(side, a)
    spot = lambda r, k, h=0.: c + (side * math.cos(k * math.pi / 6) + up * math.sin(k * math.pi / 6)) * r + a * h
    for k in range(12):
        lo, hi = k, k + 1
        ring = lambda r, h: (spot(r, lo, h), spot(r, hi, h))
        mid = spot(1, k + .5) - c
        for (r0, h0), (r1, h1), out in (((8.6, -1.2), (8.6, 1.2), mid), ((8.6, 1.2), (6.8, 1.2), a), ((6.8, 1.2), (6.8, -1.2), -mid), ((6.8, -1.2), (8.6, -1.2), -a)):
            p, q = ring(r0, h0), ring(r1, h1)
            m.poly([p[0], p[1], q[1], q[0]], brass, out)
    for r0, r1, k0, k1 in ((6.8, 4.6, 1.2, 2.2), (6.8, 4.6, 2.2, 3.2), (6.8, 5.6, 7.6, 8.6)):  # glints: the glass itself is left out
        for s in (1, -1):
            m.poly([spot(r0, k0), spot(r0, k1), spot(r1, k1), spot(r1, k0)], plain('H'), a * s)


def lights(m):
    for k, z in enumerate(SLOT):
        m.part(f'bar-{k}', (9.4, 38.3, z), glow=True)
        m.poly([vec(9.4, 38.3, z), vec(30.6, 38.3, z), vec(30.6, 38.3, z + 4), vec(9.4, 38.3, z + 4)], lambda i, j, w, h, p: 'g' if i % 5 == 4 else 'L', (0, 1, 0))
    m.part('lamp', (*LAMP, 49), glow=True)
    turned(m, (*LAMP, 48.8), (0, 0, 1), [(0, 2.8), (5.2, 2.8), (6.9, 1.4)], 8, lambda i, j, w, h, p: 'H' if noise(p, 2, 'bulb') > .7 else 'F', None, plain('H'))
    for k, x in enumerate(POTS):
        m.part(f'light-{k}', (x, ROW - 5, RAIL + 5), glow=True)
        blob(m, (x, ROW - 5, RAIL + 5), (2, 2, 2.8), Swatch(6, lambda i, j, w, h, p: 'H' if i + j < 3 else 'L'), 6, half=True)
    x, y = COLUMN
    for k in range(3):
        m.part(f'bubble-{k}', (x, y, BENCH + 5))
        r = (2.9, 2.6, 3)[k]
        blob(m, (x, y, BENCH + 5), (r, r, r * .8), Swatch(8, lambda i, j, w, h, p: 'H' if noise((i, j, 0), 2, 'air') > .4 else 'h'), 7)


# When the probe touches a seedling: frame, which one, how long it stays down
TOUCH = ((18, 0, 13), (58, 1, 7), (76, 1, 12), (116, 2, 11))


def motion(m):
    n = N
    f = np.arange(n)
    zero = lambda v: v - v[0]
    hold = lambda *keys, gain=0: curve(n, *keys, gain=gain)
    gap = [x - POTS[0] for x in POTS]
    # the carriage runs, brakes hard and settles; on the way it stops once to look back
    x = hold((0, 0, 's'), (38, 0, 'l'), (47, gap[1], 's'), (92, gap[1], 'l'), (97, gap[1] + 6, 's'), (102, gap[1] + 4.6, 's'), (107, gap[2], 's'), (133, gap[2], 'l'), (146, 0, 's'))
    ride = x + (spring(x, 5, .22) - x) * .6
    speed = np.gradient(np.concatenate([ride[-1:], ride, ride[:1]]))[1:-1]
    m.move('carriage', at=(zero(ride), 0, 0), turn=(0, zero(-2.2 * speed), 0))
    down, press = np.zeros(n), np.zeros((3, n))
    for at, k, long in TOUCH:
        reach = RAIL - 9.4 - (BENCH + 6.8 + (8, 10, 7)[k]) + 1.4
        shy = .72
        down += reach * np.interp(f, (at - 9, at - 6, at - 2, at, at + 1.5, at + 3, at + long, at + long + 4), (0, shy, shy - .06, 1, .94, 1, 1, 0))
        press[k] += np.interp(f, (at - .5, at + .6, at + long, at + long + 1.5), (0, 1, 1, 0))
    m.move('probe', at=(0, 0, -down), turn=(0, zero(1.6 * (spring(speed, 3, .12) - speed)), 0))
    for k in range(3):
        give = spring(press[k], 4.6, .13)
        idle = shake(n, .7, f'sway{k}', 1.6)
        m.move(f'sprout-{k}', turn=(zero(9 * give + idle), zero(((-14, 10, 16)[k]) * give), 0), size=(1 + zero(.07 * give), 1 + zero(.07 * give), 1 + zero(-.16 * give)))

    # after each touch: the pen writes, sharp first and dying away, then rests until the next
    ink = np.zeros(n)
    for at, k, long in TOUCH:
        u = f - at - 2
        ink += np.where((u >= 0) & (u < 20), np.exp(-np.clip(u, 0, 99) / 7) * np.cos(np.clip(u, 0, 99) * (1.75, 2.1, 1.5)[k]), 0) * (.9, 1, 1.1)[k]
    ink += .04 * shake(n, 3, 'pen')
    m.move('pen', turn=(0, zero(34 * np.clip(ink, -1, 1)), 0))
    even = hold((0, 0, 'l'), gain=360)
    drum = even + spring(3 * np.abs(ink), 3, .4)
    m.move('drum', turn=(-zero(drum), 0, 0))  # its front runs upwards, away from the pen

    # the bars climb one step for each reading and fall back at the end
    def steps(*marks):
        v = np.zeros(n)
        for at, value in marks:
            v = np.where(f >= at, value, v)
        return v
    first = steps((24, .25), (27, .45), (62, .55), (82, .75), (85, .9), (122, 1), (136, .6), (140, .25), (144, 0))
    second = steps((29, .2), (64, .3), (67, .5), (88, .6), (120, .8), (124, 1), (138, .5), (142, 0))
    for k, v in enumerate((first, second)):
        m.move(f'bar-{k}', size=(np.maximum(v, .001), 1, 1), shown=v > .01)
    blink = np.zeros(n)
    for start, times in ((20, 1), (60, 1), (63.9, 1), (78, 1), (82, 1), (118, 1), (122, 1), (126, 1)):
        blink += (f >= start) & (f < start + 2)
    m.move('lamp', shown=blink > .5)
    for k, (a, b) in enumerate(((10, 38), (49, 92), (108, 133))):
        on = (f >= a) & (f < b)
        ready = [at for at, q, _ in TOUCH if q == k]
        wait = on & (f < ready[0]) & (f // 3 % 2 == 1)  # flickers until the probe has touched
        m.move(f'light-{k}', shown=on & ~wait)

    # the dish turns on by a third while the probe travels, and the lens comes back to look again
    turn = hold((0, 0, 'l'), (34, 0, 'l'), (40, 120, 'a'), (70, 120, 'l'), (72, 132, 's'), (92, 132, 'l'), (99, 240, 'a'), (134, 240, 'l'), (143, 360, 'a'), gain=360)
    dev = turn - even
    m.move('dish', turn=(0, 0, -zero(even + spring(dev, 5.5, .2))))
    look = hold((0, 0, 's'), (12, 0, 's'), (18, 1, 's'), (30, 1, 's'), (36, -.5, 's'), (44, -.5, 's'), (52, .55, 's'), (60, .55, 's'), (64, 1.1, 's'), (84, 1.1, 's'), (92, -.6, 's'), (103, -.6, 's'), (110, .8, 's'), (117, .6, 's'), (121, 1, 's'), (131, 1, 's'), (140, 0, 's'))
    soft = spring(look, 3.2, .3)
    m.move('arm', turn=(zero(3 * soft), zero(-2 * soft), zero(10 * np.minimum(soft, 0))))
    m.move('lens', turn=(zero(-8 * soft), zero(3 * soft), zero(-13 * np.minimum(soft, 0))))

    # bubbles: single ones while it waits, a string of them with every reading
    rises = (((8, 22), (62, 17), (92, 26)), ((26, 16), (70, 20), (118, 15)), ((18, 15), (50, 24), (82, 15), (124, 18)))
    for k, rounds in enumerate(rises):
        z, size = np.zeros(n), np.zeros(n)
        for start, long in rounds:
            u = (f - start) / long
            on = (u >= 0) & (u < 1)
            z += on * 19 * np.clip(u, 0, 1) ** 1.35
            size += on * np.interp(u, (0, .15, .85, 1), (.3, .95, 1.12, .7))
        m.move(f'bubble-{k}', at=(0, 0, z), size=(size, size, size * (1 + .16 * np.sin(z * 1.1))), shown=size > .05)


def prop_research_station():
    m = Machine('prop-research-station', (2, 1), 'on', N, still=82, rest=('off',))
    bench(m)
    case(m)
    for k in range(3):
        seedling(m, k)
    probe(m)
    dish(m)
    lens(m)
    lights(m)
    motion(m)
    return m


MODELS = [prop_research_station]
