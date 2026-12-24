"""crop-sugar-cane, crop-grape, crop-vanilla: the crops as high as the gardener's shoulder or higher."""
import math

from bushes import blossom
from kit import Model, grid, plain, rnd, vec
from plants import DRY, GREEN, UNDER, arch, drawn, tube

TAU = 2 * math.pi


# sugar cane: jointed canes side by side, each ending in a fountain of long narrow leaves

CANES = [(24, 24, 60, .3), (12, 13, 50, 1.4), (36, 14, 55, 2.6), (35, 36, 47, 4.1), (12, 35, 53, 5.3)]  # x, y, height, turn


def jointed(body, side, ring):
    def skin(i, j, w, h, p):
        q = round(p[2]) % 11
        return ring if q == 0 else side if i >= w - 2 or q == 1 else body
    return skin


def ribbon(m, at, turn, lean, bend, long, w, tone=GREEN, parts=3, over=0):
    """A long leaf, shortened until its tip stays over the tile."""
    while True:
        x, y, a = at[0], at[1], lean
        for _ in range(parts):
            x, y, a = x + long / parts * math.sin(a) * math.cos(turn), y + long / parts * math.sin(a) * math.sin(turn), a + bend
        if w / 2 - over < min(x, y) and max(x, y) < 48 - w / 2 + over:
            break
        long -= 1
    arch(m, at, turn, lean, bend, drawn(w, long, [(0, -long * .2, 0, long * 1.2, w, 'club')], tone), parts)


def stand(m, share, skin, cap):
    for n, (x, y, top, turn) in enumerate(CANES):
        z = round(top * share)
        tilt = .06 * vec(x - 24, y - 24, 0)
        end = vec(x, y, z) + tilt
        tube(m, [vec(x, y, UNDER) - tilt, end], [3.4, 3.4], 4, skin, turn, top=cap)
        for k in range(3):
            ribbon(m, end - vec(0, 0, 2), turn + k * TAU / 3, .3 + .12 * k, .72, 40, 6, over=3)
        arch(m, end - vec(0, 0, 1), turn + 1, .1, .2, drawn(4, 24, [(0, 0, 0, 24, 4, 'egg')]), parts=1)


def crop_sugar_cane():
    m = Model('crop-sugar-cane', (1, 1), cut=True)
    m.start('sprout')
    tube(m, [(24, 24, UNDER), (24, 24, 10)], [2.8, 2.6], 4, jointed('g', 'G', 'G'))
    for k in range(4):
        ribbon(m, (24, 24, 8), k * TAU / 4 + .5, .35, .7, 25, 4)
    arch(m, (24, 24, 8), 1.2, .05, .1, drawn(4, 22, [(0, 0, 0, 22, 4, 'egg')]), parts=1)
    m.start('grow')
    stand(m, .72, jointed('L', 'g', 'G'), plain('G'))
    m.start('ripe')
    stand(m, 1, jointed('y', 'd', 'D'), plain('d'))
    m.start('dead')
    husk = jointed('W', 'd', 'o')
    for k, (x, y, top, turn) in enumerate(CANES):
        z = (13, 7, 20, 10, 6)[k]
        tube(m, [(x, y, UNDER), (x + z * .1, y, z)], [3.2, 3.2], 4, husk, turn, top=plain('o'))
    tube(m, [(5, 20, 2.5), (42, 27, 4.5)], [3, 3], 4, husk, top=plain('o'), bottom=plain('o'))
    tube(m, [(28, 43, 2.5), (24, 7, 8)], [3, 3], 4, husk, top=plain('o'), bottom=plain('o'))
    for k in range(5):
        x, y = CANES[k][:2]
        ribbon(m, (x, y, (13, 7, 19, 10, 6)[k]), CANES[k][3] + 2, 1.1, .75, 22, 4, DRY, over=-1)
    return m


# grape: a post with an arm to each side of the tile, so the arms of neighbours meet whatever way they are turned

ARM = 54


def lobed(size, tone=GREEN, line='G'):
    """A leaf of five pointed lobes spread from its stalk."""
    n = size
    parts = [(0, n * .3, a, n * long, n * .42, 'egg') for a, long in ((2.1, .46), (-2.1, .46), (1.05, .54), (-1.05, .54), (0, .68))]
    return drawn(n, n, parts, tone, round(n * .5), line)


def trellis(m):
    grain = lambda i, j, w, h, p: 'D' if j == h - 1 or rnd('grain', j, i // 7, w > h) < .16 else 'W' if j == 0 else 'd'
    upright = lambda i, j, w, h, p: ('W', 'd', 'd', 'D')[i % 4]
    m.box(22, 22, UNDER, 26, 26, ARM + 5, {'*': upright, 'T': plain('W')})
    m.beam((0, 24, ARM), (48, 24, ARM), 3, 3, grain)
    m.beam((24, 0, ARM), (24, 22.5, ARM), 3, 3, grain)
    m.beam((24, 48, ARM), (24, 25.5, ARM), 3, 3, grain)


def trunk(m, top, skin):
    """The vine twisting up the post."""
    path = [(24 + r * math.cos(a), 24 + r * math.sin(a), z) for a, r, z in
            ((.6, 6, UNDER), (1.4, 5, 16), (3.0, 4.2, 34), (4.6, 3.5, 54)) if z <= top]
    tube(m, path, [2.6, 2.2, 1.8, 1.4][:len(path)], 3, skin)


def canopy(m, tone=GREEN):
    """Three leaves on each arm: one hanging to each side, one standing on it."""
    for k in range(4):
        a = k * TAU / 4
        for n, (r, side, lean, size) in enumerate(((8, 1, 2.0, 15), (13, 0, .75, 14), (19, -1, 2.1, 12))):
            turn = a + side * math.pi / 2 + .6 * rnd('leaf', k, n) - .3
            arch(m, (24 + r * math.cos(a), 24 + r * math.sin(a), ARM + 4), turn, lean + .2 * rnd('lean', k, n), 0, lobed(size, tone), parts=1)


BERRY = ['.22.', '3321', '3221', '.21.']
BUNCH = (2, 3, 2, 1)  # berries side by side, from the shoulder down


def berries(rows, tone):
    """A cut-out of round berries, rows[k] of them side by side in row k; tone is their shade, body and light."""
    w, h = 4 * max(rows), 4 * len(rows)
    out = [[None] * w for _ in range(h)]
    for k, n in enumerate(rows):
        left = (w - 4 * n) // 2
        for j in range(4):
            for i in range(4 * n):
                c = BERRY[j][i % 4]
                if c != '.':
                    out[4 * k + j][left + i] = tone[int(c) - 1]
                elif 0 < i < 4 * n - 1 and (k or j):
                    out[4 * k + j][left + i] = tone[0]
    return [''.join(c or '.' for c in r) for r in out]


def bunch(m, a, r, side, tone, drop):
    """A bunch beside the arm: four cut-outs of berries, wider than the bunch is deep, so its outline is berries from
    every side; upright at the shoulder, drawn in below. A fifth lies on top for a gardener looking over the row."""
    x, y = 24 + r * math.cos(a) - 8 * side * math.sin(a), 24 + r * math.sin(a) + 8 * side * math.cos(a)
    top = ARM + 6 - drop - (3 if r < 12 else 0)
    rows = berries(BUNCH, tone)
    w, h = len(rows[0]), len(rows)
    region = m.region(w, h, grid(rows))
    for k in range(4):
        t = a + k * TAU / 4 + .3
        d, across = vec(math.cos(t), math.sin(t), 0), vec(-math.sin(t), math.cos(t), 0) * w / 2
        spine = [vec(x, y, top) + 3 * d, vec(x, y, top - 8) + 4.4 * d, vec(x, y, top - h) + 1.2 * d]
        for p, q, u, v, lit in ((spine[0], spine[1], 0, 8, .5), (spine[1], spine[2], 8, h, 0)):
            m.face([q - across, q + across, p + across, p - across], region, [(0, v), (w, v), (w, u), (0, u)], d + vec(0, 0, lit))
    cap = berries((2, 2), tone)
    e, n = vec(math.cos(a + .3), math.sin(a + .3), 0) * 4, vec(-math.sin(a + .3), math.cos(a + .3), 0) * 4
    at = vec(x, y, top - 1)
    m.face([at - e + n, at + e + n, at + e - n, at - e - n], m.region(8, 8, grid(cap)), [(0, 8), (8, 8), (8, 0), (0, 0)], vec(0, 0, 1))


BUNCHES = [(k * TAU / 4, r, side) for k in range(4) for r, side in ((9, -1), (18, 1))]


def crop_grape():
    m = Model('crop-grape', (1, 1), cut=True)
    bark = lambda i, j, w, h, p: 'o' if rnd('bark', i, j // 4) < .4 else 'D'
    m.start('sprout')
    trellis(m)
    trunk(m, 16, plain('g'))
    for k in range(5):
        arch(m, (24, 24, 7 + 3 * k), k * 2.4 + .8, .9, .5, lobed(13 - k % 2 * 2))
    m.start('grow')
    trellis(m)
    trunk(m, 54, bark)
    canopy(m)
    for node, tone, drop in (('ripe', 'qpb', 0), ('ripe-named', 'yLH', 1)):
        m.start(node)
        trellis(m)
        trunk(m, 54, bark)
        canopy(m)
        for place in BUNCHES:
            bunch(m, *place, tone, drop)
    m.start('dead')
    trellis(m)
    trunk(m, 54, plain('o'))
    old = lobed(13, DRY, 'D')
    for n, (a, r, s) in enumerate(BUNCHES):
        x, y = 24 + r * math.cos(a), 24 + r * math.sin(a)
        if n % 3:
            arch(m, (x, y, ARM + 2), a + s * 1.57, 2.6, .3, old)
    for k in range(3):
        a = k * 2.1 + .8
        arch(m, (24 + 8 * math.cos(a), 24 + 8 * math.sin(a), 1), a, 1.45, 0, old, parts=1)
    return m


# vanilla: one vine winding round a pale post, thick smooth leaves in turn, long pods in bundles

def thick(w, h, tone=GREEN):
    rows = drawn(w, h, [(0, 1, 0, h - 1, w, 'oval')], tone, 3, tone[0])
    dark = tone[2]
    return [''.join(dark if c != '.' and i == w // 2 - 1 and 2 < j < h - 2 else c for i, c in enumerate(r)) for j, r in enumerate(rows)]


def pole(m, top):
    pale = lambda i, j, w, h, p: 'm' if i == w - 1 or rnd('pole', j // 5, i) < .1 else 's' if i == 0 else 'h'
    m.box(22.5, 22.5, UNDER, 25.5, 25.5, top, {'*': pale, 'T': plain('h')})


def vine(z, r=3.6):
    a = z * .15
    return vec(24 + r * math.cos(a), 24 + r * math.sin(a), z)


def winding(m, z0, z1, step, c):
    zs = [z0 + (z1 - z0) * k / step for k in range(step + 1)]
    tube(m, [vine(z) for z in zs], [1.5] * step + [1], 3, plain(c))


def vanilla_leaves(m, z0, z1, count, long):
    for k in range(count):
        t = k / max(1, count - 1)
        z = z0 + (z1 - z0) * t
        a = z * .15 + (0 if k % 2 else 2.6)
        arch(m, vine(z), a, .85, .6, thick(10, round(long * (1.05 - .25 * t))))


def pods(m, a, r, z):
    """Three long thin pods hanging from one point, bent outwards at the end."""
    skin = lambda i, j, w, h, p: 'D' if z - p[2] < 2 else 'd' if i == w - 1 else 'y'
    out, side = vec(math.cos(a), math.sin(a), 0), vec(-math.sin(a), math.cos(a), 0)
    top = vec(24, 24, z) + r * out
    for k in range(3):
        s = (k - 1) * side
        tube(m, [top + 3 * out + 4.8 * s - vec(0, 0, 26 - 3 * (k % 2)), top + 2 * out + 4 * s - vec(0, 0, 14), top + 2.6 * s], [0, 1.3, 1.1], 3, skin, a)


def crop_vanilla():
    m = Model('crop-vanilla', (1, 1), cut=True)
    m.start('sprout')
    pole(m, 32)
    winding(m, UNDER, 24, 4, 'g')
    vanilla_leaves(m, 7, 23, 4, 15)
    m.start('grow')
    pole(m, 64)
    winding(m, UNDER, 58, 7, 'g')
    vanilla_leaves(m, 8, 58, 11, 20)
    for k in range(5):
        a, z = k * TAU / 5 + .5, 26 + 8 * (k * 2 % 5)
        blossom(m, (24 + 11 * math.cos(a), 24 + 11 * math.sin(a), z), a, 'h', 'y', size=8)
    m.start('ripe')
    pole(m, 64)
    winding(m, UNDER, 58, 7, 'g')
    vanilla_leaves(m, 10, 58, 9, 19)
    for k in range(5):
        pods(m, k * TAU / 5 + .5, 8, 32 + 7 * (k * 2 % 5))
    m.start('dead')
    pole(m, 64)
    winding(m, UNDER, 42, 5, 'D')
    old = thick(8, 15, DRY)
    for k in range(4):
        arch(m, vine(16 + 8 * k), k * 1.8 + 1, 2.2, .5, old)
    for k in range(5):
        a = k * TAU / 5
        arch(m, (24 + 6 * math.cos(a), 24 + 6 * math.sin(a), 1), a + .4, 1.3, .2, old)
    return m


MODELS = [crop_sugar_cane, crop_grape, crop_vanilla]
