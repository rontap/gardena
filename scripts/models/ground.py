"""crop-weed-0 to crop-weed-2, crop-grass, crop-rotten: what else stands on a plot."""
import math

from kit import Model, plain, rnd
from plants import DRY, arch, drawn, tube

TAU = 2 * math.pi
WILD = 'gLG'


def around(a, r, z=0.):
    return 24 + r * math.cos(a), 24 + r * math.sin(a), z


def branched(w, h, shoots, tip):
    """A stalk of two pixels with side shoots that leave it level and end in a coloured tip.
    shoots: (height, side, reach); the stalk itself ends in a tip as well."""
    rows = [['.'] * w for _ in range(h)]
    c = w // 2
    for j in range(h):
        rows[j][c - 1:c + 1] = tip * 2 if j < 4 else 'LL' if j < 8 else 'gG'
    for z, s, reach in shoots:
        for n in range(1, reach + 1):
            i = c + n - 1 + (1 if s > 0 else 0) if s > 0 else c - 1 - n
            for t in range(2):
                rows[h - z - t][i] = 'L' if n > reach - 5 else 'gG'[1 - t]
        for t in range(6):
            for u in range(2):
                i = c + reach + u - 1 if s > 0 else c - reach - u
                rows[h - z - t][i] = tip if t > 2 else 'L'
    return [''.join(r) for r in rows]


def jagged(w, h):
    """A narrow leaf with teeth pointing back to the root."""
    rows = []
    for j in range(h):
        t = 1 - j / h
        n = max(1, round(w / 2 * math.sin(math.pi * min(1, .1 + .8 * (1 - t))) * (1 if j % 4 < 2 else .5)))
        rows.append('.' * (w // 2 - n) + 'g' * (n - 1) + 'G' + 'L' * n + '.' * (w // 2 - n))
    return rows


def crop_weed_0():
    """Upright: thin stalks with level side shoots and yellow tips over a flat star of jagged leaves."""
    m = Model('crop-weed-0', (1, 1), cut=True)
    m.start('sprout')
    arch(m, around(.4, 1), .4, .1, .1, branched(16, 14, [(6, 1, 5), (4, -1, 5)], 'L'))
    for k in range(4):
        arch(m, around(k * TAU / 4, 1), k * TAU / 4 + .8, 1.1, .3, jagged(6, 11), parts=1)
    m.start('grow')
    shoots = [(9, -1, 7), (14, 1, 9), (20, -1, 6)]
    for k in range(6):
        a = k * TAU / 6 + .3
        tall = 31 - 5 * (k % 3)
        arch(m, around(a, 3 + 2 * (k % 2)), a, .16 + .1 * (k % 3), .12,
             branched(24, tall, [(z, s * (1 if k % 2 else -1), r) for z, s, r in shoots if z < tall - 6], 'y'))
    for k in range(7):
        arch(m, around(k * TAU / 7, 2, 1), k * TAU / 7, 1.05, .45, jagged(8, 19 + k % 2 * 2))
    return m


def runner(h, tip):
    """A stem with a small leaf at every step, on both sides in turn."""
    rows = [['.'] * 10 for _ in range(h)]
    for j in range(h):
        rows[j][4:6] = tip * 2 if j < 5 else 'LL' if j < 10 else 'gG'
        if j > 9 and (h - j) % 7 in (3, 4, 5) and h - j > 5:
            n = (h - j) % 7 - 1
            side = (h - j) // 7 % 2
            for i in range(n):
                rows[j][6 + i if side else 3 - i] = 'L' if side else 'g'
    return [''.join(r) for r in rows]


def crop_weed_1():
    """Sprawling: stems that leave the root nearly level, then climb and end in pink spikes."""
    m = Model('crop-weed-1', (1, 1), cut=True)
    m.start('sprout')
    for k in range(3):
        a = k * TAU / 3 + .5
        arch(m, around(a, 0), a, 1.25, -.8, runner(16 - 2 * k, 'L'))
    m.start('grow')
    for k in range(7):
        a = k * TAU / 7 + .2
        long = 40 - 5 * (k % 3)
        s = arch(m, around(a, 0, 1), a, 1.3, -.42, runner(long, 'b'), parts=4)
        if k % 2 == 0:
            arch(m, s[2], a + 1.2, .3, 0, runner(15, 'b'), parts=1)
    arch(m, around(0, 0), 1, .1, .1, runner(24, 'b'))
    return m


def mat(h):
    """A creeping stem with round leaves in pairs, seen from above."""
    parts = [(0, y, s * 1.2, 7, 5, 'oval') for y in range(3, h - 6, 6) for s in (-1, 1)]
    return drawn(16, h, parts + [(0, h - 7, 0, 7, 5, 'oval')], WILD, h - 5, 'G')


def crop_weed_2():
    """Creeping: stems flat on the soil, short upright shoots with pale tips along them."""
    m = Model('crop-weed-2', (1, 1), cut=True)
    m.start('sprout')
    for k in range(3):
        arch(m, around(0, 0, 1), k * TAU / 3 + .3, 1.35, .12, mat(14), parts=1)
    arch(m, around(0, 0), 1, .1, 0, runner(10, 'L'), parts=1)
    m.start('grow')
    for k in range(7):
        a = k * TAU / 7
        arch(m, around(a, 0, 1), a, 1.32, .3, mat(22 - k % 2 * 3))
        for n, r in enumerate((8, 17)):
            b = a + .35 * (1 if n else -1)
            x, y, z = around(b, r)
            arch(m, (x, y, z), b * 3 + n, .2, 0, runner((13, 9)[n] + k % 3, 'h'), parts=1)
    return m


SPROUTS = [(8, 11), (22, 8), (36, 13), (14, 22), (30, 22), (42, 26), (6, 34), (20, 34), (34, 38), (26, 44), (44, 42)]
TUFTS = [(9, 13), (24, 9), (39, 15), (17, 25), (33, 27), (9, 38), (23, 40), (39, 39)]
BETWEEN = [(16, 6), (43, 6), (5, 25), (26, 18), (43, 27), (16, 33), (31, 34), (31, 43)]


def crop_grass():
    m = Model('crop-grass', (1, 1), cut=True)
    m.start('sprout')
    for k, (x, y) in enumerate(SPROUTS):
        h = 5 + round(3 * rnd('sprout', k))
        for t in range(2):
            arch(m, (x, y, 0), rnd('sprout', k, 'a') * 6 + t * 2.4, .2 + .15 * t, 0, ['LL'] * (h - t - 2) + ['gg'] * 2, parts=1)
    m.start('grow')
    tuft = ['....LL....', '....LL....', '.L..LL....', '.LL.LL..L.', '.LL.Lg.LL.', '..LLgg.LL.', '..LgggLg..', '..ggggLg..', '...gGgg...',
            '...GGGG...', '...GGGG...']
    for k, (x, y) in enumerate(TUFTS):
        rows = tuft[:5] + ['..LgLg.LL.'] * (k % 3) + tuft[5:]
        for t in range(3):
            a = rnd('tuft', k) * 3 + t * TAU / 3
            arch(m, (x + 1.5 * math.cos(a), y + 1.5 * math.sin(a), 0), a, .22, 0, rows, parts=1)
    for k, (x, y) in enumerate(BETWEEN):
        for t in range(2):
            a = rnd('between', k) * 3 + t * TAU / 4
            arch(m, (x, y, 0), a, .15, 0, tuft[2 + k % 2:3] + tuft[3:], parts=1)
    return m


def crop_rotten():
    """A sunken heap: three soft lumps that ran into each other, a stub of stem and slack leaves."""
    m = Model('crop-rotten', (1, 1), cut=True).start('main')

    def rot(seed):
        def skin(i, j, w, h, p):
            q = rnd(seed, i // 2, round(p[2]) // 2, round(p[0]) // 4)
            return 'o' if q < .2 or p[2] < 1.2 else 'd' if q > .72 else 'D'
        return skin
    for n, (x, y, r, tall) in enumerate(((26, 27, 11, 11), (13, 24, 7, 7), (35, 17, 7, 9), (24, 38, 6, 6))):
        m.prism([(x, y, 0, r * .95), (x, y, tall * .5, r), (x + 1, y - .5, tall, r * .5)], 6, rot(n), cap=rot((n, 'top')), turn=rnd('lump', n))
    tube(m, [(24, 26, 9), (21, 24, 17)], [1.7, 1.5], 4, lambda i, j, w, h, p: 'W' if i == 0 else 'd', top=plain('o'))
    limp = drawn(10, 17, [(0, 3, 0, 14, 10, 'egg')], DRY, 6, 'o')
    for k, (a, z) in enumerate(((.4, 9), (1.9, 8), (3.6, 9), (5.0, 8))):
        arch(m, around(a, 7, z), a, 1.25, .6, limp)
    return m


MODELS = [crop_weed_0, crop_weed_1, crop_weed_2, crop_grass, crop_rotten]
