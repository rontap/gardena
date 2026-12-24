"""crop-lavender, crop-soybean, crop-coffee: one node per stage, on one tile."""
import math

from kit import Model, Swatch, grid, plain, rnd, vec
from plants import DRY, GREEN, UNDER, arch, drawn, tube

TAU = 2 * math.pi


# lavender: a low cushion of fine leaves with thin stalks fanning out of it, a flower spike on each

def needles(tone, seed):
    body, light, dark = tone

    def paint(i, j, w, h, p):
        k = j + 3 * (i % 2) + i // 2  # upright strokes of five pixels, no two beside each other level
        q = rnd(seed, i, k // 5)
        return dark if k % 5 == 4 or q > .75 else light if q < .3 and k % 5 < 3 else body
    return Swatch(40, paint)


CUSHION, CUSHION_DEAD = needles('gLG', 'cushion'), needles('dWD', 'cushion')


def cushion(m, r, tall, paint):
    n = 8
    m.prism([(24, 24, 0, r * .8), (24, 24, tall * .4, r), (24, 24, tall, r * .6)], n, paint, cap=paint)


def fringe(m, count, r, z, h, lean, tone=GREEN):
    """Fine upright leaves standing round the cushion, so its edge is not smooth."""
    body, light, dark = tone
    rows = [''.join((light if j < h // 2 else body if (i // 2) % 2 else dark) if rnd('fringe', i // 2) * h * .6 < j else '.'
                    for i in range(14)) for j in range(h)]
    for k in range(count):
        a = k * TAU / count
        arch(m, (24 + r * math.cos(a), 24 + r * math.sin(a), z), a, lean, 0, rows, parts=1)


def spike(m, a, lean, h, flower, tone, stalk):
    """Two crossed cut-outs: a stalk of two pixels and a spike of six."""
    body, spot = tone
    rows = []
    for j in range(h):
        q = j % 4
        if j < flower:
            c = lambda i: spot if (i + j // 2) % 3 == 0 and q < 2 else body
            rows.append('..' + c(2) + c(3) + '..' if j < 2 or q == 3 else ''.join(c(i) for i in range(6)))
        else:
            rows.append('..' + stalk * 2 + '..')
    d = vec(math.cos(a), math.sin(a), 0)
    foot = vec(24, 24, 7) + d * 11 * math.sin(lean)
    tip = foot + h * (d * math.sin(lean) + vec(0, 0, math.cos(lean)))
    region = m.region(6, h, lambda i, j, w, hh, p: None if rows[j][i] == '.' else rows[j][i])
    side = vec(-d[1], d[0], 0)
    for across in (side, d * math.cos(lean) - vec(0, 0, math.sin(lean))):
        m.strip([foot, tip], across, region, 6, [h, 0], .6)


def spikes(m, h, flower, tone, stalk='G'):
    for n, count, lean in ((0, 1, 0), (1, 6, .27), (2, 10, .56)):
        for k in range(count):
            a = (k + .5 * n) * TAU / count
            spike(m, a, lean + .08 * rnd('spike', n, k), round(h * (1 - .06 * n + .1 * rnd('tall', n, k))), flower, tone, stalk)


def crop_lavender():
    m = Model('crop-lavender', (1, 1), cut=True)
    m.start('sprout')
    fringe(m, 5, 5, 0, 11, .5)
    fringe(m, 4, 1, 0, 13, .12)
    m.start('grow')
    cushion(m, 17, 11, CUSHION)
    spikes(m, 26, 5, 'gL')
    m.start('ripe')
    cushion(m, 17, 11, CUSHION)
    spikes(m, 34, 15, 'pw')
    m.start('dead')
    cushion(m, 15, 5, CUSHION_DEAD)
    fringe(m, 8, 13, 2, 9, 1.0, 'dWD')
    for k in range(9):
        spike(m, k * 2.4, .5 + .4 * rnd('dry', k), 11 + round(8 * rnd('dry', k, 'h')), 5 if k % 3 else 0, 'Do', 'W')
    return m


# soybean: stiff stems in a row across the tile, leaves of three broad ovals held flat, short pods close to the stems

STEMS = [(24, 24, 43, .2), (12, 14, 34, 3.6), (35, 13, 36, 5.2), (36, 34, 33, .7), (13, 35, 37, 2.2)]  # x, y, height, turn


def threes(size, tone=GREEN, line='g'):
    """Three broad ovals on one stalk."""
    n = size
    return drawn(n, n, [(-.5, n * .4, -1.45, n * .5, n * .4, 'oval'), (.5, n * .4, 1.45, n * .5, n * .4, 'oval'),
                        (0, n * .42, 0, n * .58, n * .46, 'oval')], tone, round(n * .5), line)


def bean(m, x, y, z, a):
    """A pod of three beans, standing off its stem."""
    def skin(i, j, w, h, p):
        return 'D' if j % 5 == 4 else 'd' if i == w - 1 else 'h' if i == 0 and j % 5 in (1, 2) else 'y'
    d = vec(math.cos(a), math.sin(a), 0)
    tube(m, [vec(x, y, z - 15) + 6 * d, vec(x, y, z - 10) + 6 * d, vec(x, y, z) + 3 * d], [0, 2.2, 2.3], 3, skin, a, top=plain('d'))


def stalk(m, x, y, z):
    tube(m, [(x, y, UNDER), (x, y, z)], [1.4, 1.1], 3, plain('G'))


def beans(m, share):
    for n, (x, y, top, turn) in enumerate(STEMS):
        z = top * share
        stalk(m, x, y, z)
        for k, (drop, lean, size) in enumerate(((2, 1.15, 15), (4, 1.2, 15), (z * .4, 1.25, 16))):
            arch(m, (x, y, z - drop), turn + (0, 2.4, 4.4)[k], lean, 0, threes(size), parts=1)
        if n == 0:
            arch(m, (x, y, z - 1), turn + 4.2, .9, 0, threes(15), parts=1)


def crop_soybean():
    m = Model('crop-soybean', (1, 1), cut=True)
    m.start('sprout')
    for x, y, top, turn in STEMS:
        z = top * .3
        tube(m, [(x, y, UNDER), (x, y, z)], [1.3, 1], 3, plain('G'))
        for k in range(2):
            arch(m, (x, y, z - 1), turn + k * math.pi, 1.15, 0, drawn(7, 9, [(0, 1, 0, 8, 7, 'oval')], GREEN, 2), parts=1)
    m.start('grow')
    beans(m, .9)
    m.start('ripe')  # most leaves have dropped, the last ones turn gold
    for n, (x, y, top, turn) in enumerate(STEMS):
        stalk(m, x, y, top)
        for k, tone in enumerate(('ydW', GREEN)):
            arch(m, (x, y, top - 2 - 3 * k), turn + 2.8 * k, 1.0, 0, threes(15, tone), parts=1)
        for k in range(2 if n % 3 == 1 else 3):
            bean(m, x, y, top * (.88 - .19 * k), turn + 2.1 * k + 1.1)
    m.start('dead')
    for n, (x, y, top, turn) in enumerate(STEMS):
        z = top * (.8 if n % 2 == 0 else .35)
        tube(m, [(x, y, UNDER), (x + 2, y - 1, z)], [1.5, .9], 3, plain('D' if n % 2 else 'o'))
        arch(m, (x + 1, y, z * .8), turn, 1.9, .6, threes(12, DRY, 'D'))
        arch(m, (24 + (x - 24) * .8, 24 + (y - 24) * .8, 1), turn + 2, 1.42, 0, threes(12, DRY, 'D'), parts=1)
    return m


# coffee: one straight trunk, level branches in crossed pairs, long dark leaves along them, berries packed at the branch

def bough(w, h, tone, bark='D'):
    """A branch with pairs of long smooth leaves, and one at its end."""
    parts = [(s, y, s * 1.05, w * .62, 7, 'egg') for y in range(4, h - 11, 8) for s in (-1, 1)]
    return drawn(w, h, parts + [(0, h - 13, 0, 13, 8, 'egg')], tone, h - 9, bark, rib='L' if tone == SHINE else None)


SHINE = 'GgG'  # darker than the other crops
TIERS = [(12, 24, 1.2), (23, 27, 1.15), (34, 25, 1.0), (41, 15, .75)]  # height, length, lean


def boughs(m, share, tone=SHINE):
    for n, (z, long, lean) in enumerate(TIERS):
        for k in range(4):
            a = k * TAU / 4 + (n % 2) * TAU / 8 + .1
            droop = 2 if n in (1, 2) else 1
            arch(m, (24, 24, round(z * share)), a, lean, .55, bough(20, round(long * (share + 1) / 2), tone), parts=droop)


KNOT = ['.rr..rr.', 'hrrRhrrR', 'rrrRrrrR', '.RR..RR.', '.rr..rr.', 'hrrRhrrR', 'rrrRrrrR', '.RR..RR.']


def cherries(m, z, r, a):
    """Berries packed round the branch: a block whose edges follow the berries."""
    x, y = 24 + r * math.cos(a), 24 + r * math.sin(a)
    c, s = math.cos(a), math.sin(a)
    p = lambda u, v, q: vec(x + u * c - v * s, y + u * s + v * c, z + q)
    skin = grid(KNOT)
    for lo, hi in (((-4, -4), (4, -4)), ((4, -4), (4, 4)), ((4, 4), (-4, 4))):
        m.poly([p(*lo, -4), p(*hi, -4), p(*hi, 4), p(*lo, 4)], skin, p((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0) - p(0, 0, 0))
    m.face([p(-4, -4, 3), p(-4, 4, 3), p(4, 4, 3), p(4, -4, 3)], m.region(8, 8, skin), [(0, 8), (8, 8), (8, 0), (0, 0)], vec(0, 0, 1))


def coffee_trunk(m, top, green):
    skin = lambda i, j, w, h, p: ('G' if p[2] > green else 'd') if i % 3 else ('g' if p[2] > green else 'W')
    m.box(22.5, 22.5, UNDER, 25.5, 25.5, top, skin, skip='TB')


def crop_coffee():
    m = Model('crop-coffee', (1, 1), cut=True)
    m.start('sprout')
    m.box(23, 23, UNDER, 25, 25, 18, plain('g'), skip='B')
    for k in range(4):
        arch(m, (24, 24, 11 if k % 2 else 17), k * TAU / 4 + .3, 1.2, .2, drawn(8, 13, [(0, 1, 0, 12, 8, 'lance')], SHINE, 4, 'g'), parts=1)
    m.start('grow')
    coffee_trunk(m, 46, 24)
    boughs(m, .92)
    m.start('ripe')
    coffee_trunk(m, 48, 24)
    boughs(m, 1)
    for n, (z, long, lean) in enumerate(TIERS[:3]):
        for k in range(4):
            cherries(m, z + (3, 4, 5)[n], (15, 14, 12)[n], k * TAU / 4 + (n % 2) * TAU / 8 + .1)
    m.start('dead')
    coffee_trunk(m, 42, 99)
    twig = lambda h: ['.DD.'] * h
    for n, (z, long, lean) in enumerate(TIERS[:3]):
        for k in range(4):
            a = k * TAU / 4 + (n % 2) * TAU / 8 + .1
            s = arch(m, (24, 24, z), a, 1.35, 0, twig(long - 9), parts=1)
            arch(m, s[-1], a + .3, 2.9, 0, drawn(7, 11, [(0, 0, 0, 11, 7, 'lance')], DRY, 3, 'D'), parts=1)
    return m


MODELS = [crop_lavender, crop_soybean, crop_coffee]
