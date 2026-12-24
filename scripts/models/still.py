"""prop-still: a copper pot over an open fire, a swan neck and a glass coil that ends over a jug.

Working, it is pressure and patience: the pot swells and trembles harder and harder, the valve cap chatters,
gives a small puff, then blows off; everything sinks back. Drops wind down the coil at their own pace and
fall into the jug one at a time.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, vec
from machinery import copper, dark, embers, iron, plank, riveted, steam, steel, stone, tongue
from moving import Machine, blob, bump, curve, shake, spring, tube, turned

N = 140
POT = (30, 24)
COIL = (71, 23)
WIND, LOW, HIGH = 9.5, 25, 50  # radius of the coil, height of its last and first turn
ROUNDS = 4
LIP = (75, 40.5, 20)  # where the drops form
JUG = 10

glass = Swatch(12, lambda i, j, w, h, p: 'B' if noise((i, j, 0), 3, 'glass') < .3 else 'w')
drop = Swatch(10, lambda i, j, w, h, p: 'w' if noise((i, j, 0), 2.4, 'drop') < .34 else 'H')


def hearth(m):
    m.part('ground', rest='main')
    x, y = POT
    turned(m, (x, y, 0), (0, 0, 1), [(0, 17), (4, 17), (5, 16)], 10, stone, None, lambda i, j, w, h, p: 'k' if math.hypot(p[0] - x, p[1] - y) < 12.5 else stone(i, j, w, h, p))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        d = vec(math.cos(a), math.sin(a), 0)
        m.beam(vec(x, y, 4) + d * 15, vec(x, y, 23) + d * 13.4, 3, 3, iron, up=d)
    for k, (a, b) in enumerate((((21, 28, 5), (39, 21, 6.5)), ((23, 18, 5), (37, 30, 6)), ((29, 15, 7), (31, 33, 7.5)))):
        m.beam(a, b, 3.6, 3.4, plank(f'log{k}', body='o', lit='D', low='k'), skip='')
    m.box(COIL[0] - 13, COIL[1] - 13, 0, COIL[0] + 13, 46.5, 3, plank('floor', 6, 'D', 'd', 'o'))
    for a in (-11, 9):
        for b in (-11, 9):
            m.box(COIL[0] + a, COIL[1] + b, 3, COIL[0] + a + 2, COIL[1] + b + 2, 55, iron, skip='')
    for z in (18, 53):
        for a in (-11, 9):
            m.box(COIL[0] - 9, COIL[1] + a, z, COIL[0] + 9, COIL[1] + a + 2, z + 2, iron, skip='')
            m.box(COIL[0] + a, COIL[1] - 9, z, COIL[0] + a + 2, COIL[1] + 9, z + 2, iron, skip='')
    clay = lambda i, j, w, h, p: 'R' if 6 < p[2] < 7.5 else 's' if noise(p, 4, 'jug') < .36 else 'h'
    turned(m, (LIP[0], LIP[1], 3), (0, 0, 1), [(0, 3.6), (2.5, 5), (5, 5), (6.4, 4.2), (7, 4.4)], 8, clay)
    m.poly([vec(LIP[0] + 4.7 * math.cos((k + .5) * math.pi / 4), LIP[1] + 4.7 * math.sin((k + .5) * math.pi / 4), JUG) for k in range(8)],
           lambda i, j, w, h, p: 'h' if math.hypot(p[0] - LIP[0], p[1] - LIP[1]) > 3.4 else 'B', (0, 0, 1))


def pot(m):
    x, y = POT
    m.part('pot', (x, y, 19), rest='main')
    belly = lambda i, j, w, h, p: 'Q' if p[2] < 24 + 3 * noise(p, 4, 'soot') else copper(i, j, w, h, p)
    turned(m, (x, y, 0), (0, 0, 1), [(18, 7), (21, 13), (27, 16.4), (32.5, 16.6)], 12, belly, dark)
    turned(m, (x, y, 0), (0, 0, 1), [(32.2, 16.4), (32.3, 17.4), (35.3, 17.4), (35.4, 16.4)], 12, riveted(steel, 5))
    turned(m, (x, y, 0), (0, 0, 1), [(35, 16.4), (40, 14), (43.6, 8.6), (45, 7)], 12, copper)
    turned(m, (x, y, 0), (0, 0, 1), [(44.6, 6), (45, 8), (47, 8), (47.4, 6)], 10, steel)
    turned(m, (x, y, 0), (0, 0, 1), [(47, 6), (51, 9.6), (55, 9.8), (59, 6.4), (61, 4)], 10, copper)
    turned(m, (x, y, 0), (0, 0, 1), [(60.4, 3), (60.8, 4.4), (62, 4.4)], 8, steel, None, plain('k'))
    turned(m, (x, 37.5, 28), (0, 1, 0), [(0, 5), (4, 5)], 8, iron, None,
           lambda i, j, w, h, p: 'i' if math.hypot(i + .5 - w / 2, j + .5 - h / 2) > 4 else 'r' if i > w / 2 + 1 and j > h / 2 - 2 else 'H')
    for s in (-1, 1):  # lugs on both sides
        m.box(x + s * 16 - 2, y - 3, 36, x + s * 16 + 2, y + 3, 38, iron, skip='')
    m.part('needle', (x, 41.7, 28), 'pot', rest='main')
    m.beam((x + .8, 41.8, 26.8), (x - 2.4, 41.8, 31), 1, .7, plain('k'), up=(0, 1, 0), skip='')
    m.part('cap', (x, y, 62), 'pot', rest='main')
    turned(m, (x, y, 0), (0, 0, 1), [(62, 5.4), (63.4, 5.4), (65.4, 3), (65.8, 1.4), (68, 1.8), (69, 1)], 8, lambda i, j, w, h, p: 'y' if p[2] > 65.6 else steel(i, j, w, h, p), dark, plain('y'))


def swirl(s):
    """The coil at s, 0 at the top and 1 at the bottom, where it points to the front."""
    a = math.pi / 2 - (1 - s) * ROUNDS * 2 * math.pi
    return vec(COIL[0] + WIND * math.cos(a), COIL[1] + WIND * math.sin(a), HIGH + (LOW - HIGH) * s)


def pipes(m):
    top = swirl(0)
    m.part('neck', (POT[0] + 8, POT[1], 54), rest='main')
    tube(m, [(37, 24, 54), (43, 24, 57.5), (50, 24, 61), (58, 24, 62), (65, 26, 61), (69.4, top[1] - 1, 57), (top[0], top[1], HIGH + 1)], [4, 3.4, 2.9, 2.6, 2.4, 2.3, 2.2], 7, copper)
    turned(m, (52.4, 24, 61.3), (1, 0, .1), [(0, 3.6), (2.4, 3.6)], 8, steel, steel, steel)
    m.part('coil', (COIL[0], COIL[1], 38), rest='main')
    tube(m, [swirl(k / (ROUNDS * 9)) for k in range(ROUNDS * 9 + 1)], 1.35, 5, glass)
    end = swirl(1)
    tube(m, [end, end + vec(1.6, 4, -.6), (LIP[0], LIP[1] - 1, LOW - 2), (LIP[0], LIP[1], LIP[2] + 1)], [1.35, 1.5, 1.6, 1.7], 6, steel)


def working(m):
    x, y = POT
    m.part('coals', glow=True)
    blob(m, (x, y, 5), (10.5, 10.5, 2.4), embers, 9, half=True)
    for k, (a, b, r, high, bend) in enumerate((((25, 30), 0, 5.4, 19, (-4, 5)), ((36, 28), 0, 5, 17, (6, 4)), ((29, 17), 0, 5.6, 20, (-3, -6)), ((31, 32), 0, 3.6, 12, (1, 3)))):
        m.part(f'flame-{k}', (*a, 5), glow=True)
        tongue(m, (*a, 5), r, high, bend, str(k))
    for k in range(3):
        m.part(f'slug-{k}', (COIL[0], COIL[1], HIGH))
        blob(m, (COIL[0] + WIND, COIL[1], HIGH), (2.7, 4.4, 2.7), drop, 6)
        blob(m, (COIL[0] + WIND * math.cos(.75), COIL[1] - WIND * math.sin(.75), HIGH + .8), (2.1, 2.1, 2), drop, 5)
    for k in range(2):
        m.part(f'drip-{k}', (LIP[0], LIP[1], LIP[2] + .4))
        blob(m, (LIP[0], LIP[1], LIP[2] - 1.4), (1.6, 1.6, 2), drop, 6)
    m.part('plip', (LIP[0], LIP[1], JUG))
    for k in range(5):
        a = k / 5 * 2 * math.pi
        blob(m, (LIP[0] + 2.2 * math.cos(a), LIP[1] + 2.2 * math.sin(a), JUG), (1.1, 1.1, 3), drop, 5, half=True)
    for k in range(4):
        m.part(f'puff-{k}', (x, y, 64))
        blob(m, (x, y, 64), (5.5, 5, 4.8), steam, 7, turn=k * .3)
        blob(m, (x + 3.6, y + 1.5, 66.5), (3.6, 3.6, 3.2), steam, 6, turn=k * .2)
        blob(m, (x - 3.4, y + 2, 62.5), (3.4, 3.2, 3), steam, 6, turn=k * .4)


BURST = 98
SIGH = 54


def motion(m):
    n = N
    f = np.arange(n)
    # pressure: climbs, a small puff takes off a little, climbs on to the burst, gone
    heat = curve(n, (0, .04, 's'), (14, .05, 's'), (SIGH, .62, 'a'), (SIGH + 7, .46, 'd'), (BURST, 1.08, 'a'), (BURST + 12, .12, 'd'), (124, .02, 's'))
    tremble = np.clip(heat, 0, 2) ** 2.2
    soft = spring(heat, 2.4, .18)
    m.move('pot', at=(shake(n, 9, 'x', 1.1) * tremble, shake(n, 10, 'y', .5) * tremble, .8 * np.abs(shake(n, 9, 'z', 1)) * tremble),
           turn=(shake(n, 8, 'rx', 1.3) * tremble, shake(n, 9, 'ry', 2) * tremble, 0),
           size=(1 + .06 * soft, 1 + .06 * soft, 1 + .035 * soft))
    m.move('needle', turn=(0, 12 + 92 * spring(heat, 3, .25) + 5 * shake(n, 9, 'n') * tremble, 0))
    blow = np.where((f >= BURST - 1) & (f < BURST + 17), np.interp(f, (BURST - 1, BURST + 1, BURST + 5, BURST + 17), (0, 1, .8, 0)), 0)
    puff = np.where((f >= SIGH - 1) & (f < SIGH + 7), np.interp(f, (SIGH - 1, SIGH + 1, SIGH + 7), (0, 1, 0)), 0)
    flutter = .5 + .5 * np.abs(shake(n, 8, 'cap', 1.3))
    chatter = np.clip(heat - .3, 0, 1) * 2 * np.abs(shake(n, 10, 'lid'))
    m.move('cap', at=(shake(n, 7, 'cx', 1) * blow, 0, 9 * blow * flutter + 3.4 * puff * flutter + chatter), turn=(14 * shake(n, 6, 'crx') * blow, 20 * shake(n, 7, 'cry') * blow + 7 * puff + 3 * shake(n, 9, 'c') * chatter, 0))
    follow = spring(shake(n, 9, 'ry', 1.1) * tremble + 3 * blow, 3.4, .2)
    m.move('neck', at=(0, 0, .5 * follow), turn=(0, -1.2 * follow, .6 * follow))
    m.move('coil', turn=(0, 0, 1.6 * spring(blow * 2 + puff, 4, .1)), size=(1, 1, 1 + .02 * spring(blow, 3, .12)))

    # the drops surge after each puff and nearly stand still between
    way = curve(n, (0, 0, 's'), (40, .16, 's'), (SIGH + 4, .2, 's'), (74, .38, 'd'), (BURST + 2, .46, 's'), (118, .9, 'd'), gain=1)
    for k in range(3):
        s = (way + k / 3) % 1
        turn = -((s - 1) * ROUNDS * 360 + 90)
        seen = np.clip(np.minimum(s, 1 - s) * 22, 0, 1)
        fat = 1 + .22 * np.sin(s * 40)
        m.move(f'slug-{k}', at=(0, 0, (LOW - HIGH) * s), turn=(0, 0, turn), size=(seen, seen * fat, seen))
    plip = np.zeros(n)
    for k, (falls, hang) in enumerate(((36, 26), (127, 17))):
        u = (f - falls + hang) % n
        grow = np.interp(u, (0, hang * .7, hang), (0, .9, 1.15))
        long = 1 + .7 * np.clip((u - hang * .75) / (hang * .25), 0, 1) * (u <= hang)
        z = np.where(u > hang, -.5 * 420 * ((u - hang) / 25) ** 2, 0)
        m.move(f'drip-{k}', at=(0, 0, np.maximum(z, -9.5)), size=(grow, grow, grow * long), shown=(u > 0) & (z > -9.5))
        plip += bump(n, falls + 7, 2, 6)
    m.move('plip', size=(.6 + .7 * plip, .6 + .7 * plip, plip), shown=plip > .02)
    for k, (start, long, dx, dy, up, big) in enumerate(((SIGH, 20, 4, 3, 17, .75), (BURST, 32, -4, 4, 30, 1.45), (BURST + 4, 30, 8, 0, 25, 1.25), (BURST + 9, 28, 1, -3, 21, 1.05))):
        u = ((f - start) % n) / long
        on = u < 1
        rise = 1 - (1 - np.clip(u, 0, 1)) ** 2.2
        size = big * np.interp(u, (0, .16, .5, 1), (.2, .85, 1.05, .02))
        m.move(f'puff-{k}', at=(dx * u * on, dy * u * on, up * rise + 2), turn=(0, 0, 50 * u * on), size=(size, size, size * .92), shown=on)

    roar = .85 + .2 * heat
    for k, (hz, high) in enumerate(((2.8, 1), (3.4, 1), (3.1, 1.05), (4.3, .95))):
        a, b = shake(n, hz, f'f{k}'), shake(n, hz * 1.7, f'g{k}')
        m.move(f'flame-{k}', turn=(7 * b, 8 * a, 14 * b), size=(roar * (1 - .14 * a), roar * (1 + .12 * b), roar * high * (1 + .3 * a + .12 * b)))


def prop_still():
    m = Machine('prop-still', (2, 1), 'work', N, still=BURST + 7)
    hearth(m)
    pot(m)
    pipes(m)
    working(m)
    motion(m)
    m.mark('fx-steam', (POT[0], POT[1], 66))
    m.mark('fx-drip', LIP)
    return m


MODELS = [prop_still]
