"""crop-tomato, crop-potato, crop-chilli, crop-raspberry: one node per stage, on one tile."""
import math

import numpy as np

from kit import Model, plain, rnd, vec
from plants import DRY, GREEN, UNDER, along, arch, drawn, fruit, heap, tube

TAU = 2 * math.pi


# tomato: tied to a stake, ragged drooping leaves in tiers, fruit hanging between them

def ragged(w, h, pairs, tone=GREEN, line='G'):
    """A leaf of pointed leaflets in pairs, the largest at the tip."""
    parts = []
    for k in range(pairs):
        y = h * (.3 + .32 * k / max(1, pairs - 1))
        parts += [(s * 1, y, s * 1.05, w * .56, h * .24, 'lance') for s in (-1, 1)]
    return drawn(w, h, parts + [(0, h * .56, 0, h * .44, w * .5, 'egg')], tone, round(h * .7), line)


def stake(m, top, tied):
    def wood(i, j, w, h, p):
        q = round(p[2])
        if q < tied and (q + round(math.atan2(p[1] - 24, p[0] - 24) * 2)) % 7 < 3:
            return 'g' if q % 2 else 'G'
        return ('W', 'd', 'd')[i % 3]
    m.box(22.5, 22.5, UNDER, 25.5, 25.5, top, {'*': wood, 'T': plain('W')})


def tomato_leaves(m, count):
    """Up the stake in a spiral, the lower ones longer and hanging lower."""
    for k in range(count):
        t = k / (count - 1)
        rows = ragged(16, 24, 2) if t < .5 else ragged(14, 19, 2)
        arch(m, (24, 24, 14 + 23 * t), k * 2.4 + .2, .95 - .2 * t, .75, rows)
    for k in range(2):
        arch(m, (24, 24, 39), k * math.pi / 2 + .5, .1, 0, ragged(10, 13, 1), parts=1)


def blossom(m, at, turn, petal, heart, size=6, lean=.5):
    """A small open flower on a tilted square."""
    n = size
    rows = [''.join('.' if (i in (0, n - 1)) and (j in (0, n - 1)) or abs(i - (n - 1) / 2) > 1 and abs(j - (n - 1) / 2) > 1
                    else heart if abs(i - (n - 1) / 2) < 1 and abs(j - (n - 1) / 2) < 1 else petal for i in range(n)) for j in range(n)]
    d = vec(math.cos(turn), math.sin(turn), 0)
    p = vec(*at) - d * math.sin(lean) * -n / 2 - vec(0, 0, math.cos(lean) * n / 2)
    arch(m, p, turn + math.pi, lean, 0, rows, parts=1)


def tomato_skin(z, tall):
    def skin(i, j, w, h, p):
        down = z - p[2]
        if down < 1.2:
            return 'g'
        if i in (1, 2) and tall * .25 < down < tall * (.45 if tall < 11 else .7) and i == 1 + (tall < 11 and j % 2):
            return 'h'
        return 'R' if down > tall * .8 else 'r'
    return skin


def calyx(i, j, w, h, p):
    x, y = abs(i - (w - 1) / 2), abs(j - (h - 1) / 2)
    return 'G' if x < 1 and y < 1 else 'r' if min(x, y) > 1 else 'g'


#        turn, distance, height of the top: a spiral between the leaves
TOMATOES = [(1.4, 14, 13), (3.0, 15, 15), (4.4, 14, 13), (5.9, 15, 16), (.7, 12, 26), (2.4, 11, 28), (4.9, 11, 30)]


def crop_tomato():
    m = Model('crop-tomato', (1, 1), cut=True)
    m.start('sprout')
    tube(m, [(24, 24, UNDER), (24, 24, 14)], [1.6, 1.2], 3, plain('G'))
    for k in range(2):
        arch(m, (24, 24, 9), k * math.pi + .3, 1.15, .4, drawn(8, 15, [(0, 2, 0, 13, 8, 'egg')], GREEN, 4))
    for k in range(3):
        arch(m, (24, 24, 13), k * TAU / 3 + 1.4, .45, .5, ragged(10, 14, 1))
    m.start('grow')
    stake(m, 47, 42)
    tomato_leaves(m, 9)
    for a, r, z in TOMATOES:
        z += 3
        blossom(m, (24 + r * math.cos(a), 24 + r * math.sin(a), z), a, 'y', 'h')
    for node, wide, tall, foot in (('ripe', 10, 9, .6), ('ripe-named', 7, 14, .4)):
        m.start(node)
        stake(m, 47, 42)
        tomato_leaves(m, 7)
        for a, r, z in TOMATOES:
            z += tall - 9 if z > 20 else tall - 8
            fruit(m, 24 + r * math.cos(a), 24 + r * math.sin(a), z, wide, tall, tomato_skin(z, tall), calyx, a, foot)
    m.start('dead')
    tube(m, [(22, 24, UNDER), (27, 22, 38)], [2.1, 2.1], 4, lambda i, j, w, h, p: 'W' if i % 3 == 0 else 'd', top=plain('W'))
    old = ragged(14, 20, 2, DRY, 'D')
    for k in range(4):
        z = 28 - 5 * k
        arch(m, (22 + z / 8, 24 - z / 20, z), k * 1.9 + .4, 1.9, .65, old, parts=2)
    for k in range(4):
        arch(m, (24, 24, 1), k * TAU / 4 + .9, 1.25, .28, old, parts=2)
    return m


# potato: a low wide mound of rounded leaves; the tubers push out of the soil round it

def rounded(w, h, tone=GREEN, line='G'):
    """Round leaflets close together, one large at the tip."""
    parts = [(0, h * f, s * 1.35, w * .5, h * .25, 'oval') for f in (.2, .47) for s in (-1, 1)]
    return drawn(w, h, parts + [(0, h * .54, 0, h * .46, w * .56, 'oval')], tone, round(h * .6), line)


def potato_top(m, z, outer, inner, wide):
    for k in range(outer):
        arch(m, (24, 24, z), k * TAU / outer, .9, .6, rounded(18, wide))
    for k in range(inner):
        arch(m, (24, 24, z + 1), k * TAU / inner + .5, .5, .8, rounded(18, 20))
    for k in range(3):
        arch(m, (24, 24, z + 3), k * TAU / 3 + .2, .12, .95, rounded(14, 17))


def tuber(m, a, r, long, wide, tall, skin):
    x, y = 24 + r * math.cos(a), 24 + r * math.sin(a)
    t = a + math.pi / 2 + .5 * rnd(a, 'turn')
    ring = lambda s, z: [vec(x + s * (long * math.cos(q) * math.cos(t) - wide * math.cos(q + 1.57) * math.sin(t)),
                             y + s * (long * math.cos(q) * math.sin(t) + wide * math.cos(q + 1.57) * math.cos(t)), z)
                         for q in (n * TAU / 6 + .5 for n in range(6))]
    lo, hi = ring(1, -1), ring(.68, tall)
    for n in range(6):
        b = (n + 1) % 6
        m.poly([lo[n], lo[b], hi[b], hi[n]], skin, (lo[n] + lo[b]) / 2 - vec(x, y, 0))
    m.poly(hi, skin, (0, 0, 1))


def peel(body, shade, glint):
    def skin(i, j, w, h, p):
        q = rnd('peel', i, j, w, round(p[0]))
        return shade if p[2] < 1 or q < .1 else glint if q > .94 and p[2] > 4 else body
    return skin


def buff(i, j, w, h, p):
    """A pale skin, brown with soil where it comes out of the ground, so it stands out from the soil far away."""
    q = rnd('buff', i, j, round(p[0]), round(p[1]))
    return 'W' if p[2] < 1.4 + 2.2 * q else 'd' if q < .05 else 'H' if q > .9 else 'h' if q > .2 else 'W'


def crop_potato():
    m = Model('crop-potato', (1, 1), cut=True)
    m.start('sprout')
    heap(m, 11, 3, 'potato')
    for k in range(4):
        arch(m, (24, 24, 2), k * TAU / 4 + .4, .7, .6, rounded(12, 14))
    arch(m, (24, 24, 2), 1.2, .1, .2, rounded(10, 14))
    m.start('grow')
    heap(m, 15, 4, 'potato')
    potato_top(m, 3, 7, 5, 23)
    for node, skin in (('ripe', buff), ('ripe-named', peel('w', 'B', 'h'))):
        m.start(node)
        heap(m, 15, 5, 'potato')
        for k in range(6):
            tuber(m, k * TAU / 6 + .3, 17 - k % 2, 6.5 - k % 2, 4.4, 5 + k % 2, skin)
        potato_top(m, 5, 5, 3, 17)
    m.start('dead')
    heap(m, 13, 3, 'potato')
    old = rounded(14, 18, DRY, 'D')
    for k in range(7):
        arch(m, (24, 24, 3), k * TAU / 7 + .3 * rnd(k, 'potato'), 1.2, .5, old if k % 2 else rounded(12, 15, DRY, 'D'))
    return m


# chilli: a forked bush, pointed leaves in a flat crown, pods hanging straight down below it

def pointed(w, h, tone=GREEN, line='G'):
    return drawn(w, h, [(0, 2, 0, h - 2, w, 'egg')], tone, 3, line)


def forks(m, count, reach, z0, z1, c):
    for k in range(count):
        a = k * TAU / count + .4
        arch(m, (24, 24, z0), a, math.atan2(reach, z1 - z0), 0, [c * 2] * round(math.hypot(reach, z1 - z0)), parts=1)


def chilli_crown(m, wide, up):
    for k in range(wide):
        a = k * TAU / wide
        r = 7 if k % 2 else 4
        arch(m, (24 + r * math.cos(a), 24 + r * math.sin(a), 25 + k % 2), a, .7 + .3 * rnd('crown', k), .7, pointed(9, 16 + round(3 * rnd('crown', k, 'h'))))
    for k in range(up):
        a = k * 2.4 + .3
        r = 1.5 + k % 3 * 2
        arch(m, (24 + r * math.cos(a), 24 + r * math.sin(a), 27), a, (.1, .5, .8)[k % 3], 0, pointed(8, 16 - k % 3), parts=1)


def arching(m, a, r, z, long):
    """A pod that leaves the crown over the leaves and then bends down, so its red back shows from above."""
    d = vec(math.cos(a), math.sin(a), 0)
    foot = vec(24, 24, z) + r * d
    bend, tip = foot + long * (.42 * d - vec(0, 0, .16)), foot + long * (.62 * d - vec(0, 0, .8))

    def skin(i, j, w, h, p):
        q = np.linalg.norm(p - foot)
        return 'g' if q < 3 else 'R' if q > long * .86 or i == w - 1 else 'h' if i == 1 and 4 < q < 8 else 'r'
    tube(m, [tip, bend, foot], [0, 3.1, 3.1], 3, skin, a, top=plain('g'))


def crop_chilli():
    m = Model('crop-chilli', (1, 1), cut=True)
    m.start('sprout')
    tube(m, [(24, 24, UNDER), (24, 24, 12)], [1.6, 1.3], 3, plain('G'))
    for k in range(2):
        arch(m, (24, 24, 11), k * math.pi, 1.25, .3, pointed(7, 13))
        arch(m, (24, 24, 12), k * math.pi + 1.57, .45, .2, pointed(6, 11), parts=1)
    for node in ('grow', 'ripe'):
        m.start(node)
        tube(m, [(24, 24, UNDER), (24, 24, 16)], [2.2, 1.7], 3, plain('G'))
        forks(m, 4, 7, 14, 26, 'G')
        chilli_crown(m, 8, 7 if node == 'grow' else 5)
        for k in range(8):
            a = k * TAU / 8 + .39
            if node == 'ripe':
                arching(m, a, 8 + 2 * (k % 2), 35 - 3 * (k % 2), 21 - 2 * (k % 3))
            elif k % 2:
                blossom(m, (24 + 17 * math.cos(a), 24 + 17 * math.sin(a), 25), a, 'h', 'y')
    m.start('dead')
    tube(m, [(24, 24, UNDER), (25, 23, 15)], [2.2, 1.6], 3, plain('D'))
    forks(m, 4, 9, 12, 25, 'd')
    for k in range(5):
        a = k * TAU / 5 + .4
        arch(m, (24 + 8 * math.cos(a), 24 + 8 * math.sin(a), 24), a, 2.5, .3, pointed(6, 12, DRY, 'D'))
        arch(m, (24 + 12 * math.cos(a + .6), 24 + 12 * math.sin(a + .6), 1), a, 1.4, .12, pointed(7, 11, DRY, 'D'), parts=1)
    return m


# raspberry: reddish canes that rise from one root and arch over, leaves in threes along them, berries at the arch

def cane(w, h, first, tone=GREEN, bark=('D', 'R'), gap=11):
    """A cane with leaves of three leaflets on both sides in turn, and one at the tip."""
    parts, s, y = [], 1, first
    while y < h - 12:
        parts += [(s * 1, y, s * (1.25 + t), 8.5, 5.5, 'egg') for t in (.75, -.75, 0)]
        s, y = -s, y + gap
    parts += [(s, h - 9, s * 1.1, 8, 5.5, 'egg') for s in (-1, 1)] + [(0, h - 10, 0, 10, 7, 'egg')]
    rows = drawn(w, h, parts, tone)
    c = w // 2
    out = []
    for j, r in enumerate(rows):
        mid = ''.join(b if j > 8 and (o == '.' or (j // 3) % 3) else o for b, o in zip(bark, r[c - 1:c + 1]))
        out.append(r[:c - 1] + mid + r[c + 1:])
    return out


def berry(lit, body, shade):
    def skin(i, j, w, h, p):
        return lit if (i + j // 2 * 2) % 4 < 2 and j % 2 == 0 else shade if (i + j // 2 * 2) % 4 == 3 else body
    return skin


def raspberry_canes(m, count, tall):
    long = cane(18, 43, 15)
    spines = [arch(m, (24 + 2 * math.cos(k * TAU / count), 24 + 2 * math.sin(k * TAU / count), 0), k * TAU / count, .12, .5, long, parts=3)
              for k in range(count)]
    for k in range(tall):
        arch(m, (24, 24, 0), k * math.pi + .6, .16, 0, cane(18, 44, 14), parts=1)
    return spines


def crop_raspberry():
    m = Model('crop-raspberry', (1, 1), cut=True)
    m.start('sprout')
    arch(m, (24, 24, 0), .5, .1, .3, cane(18, 27, 9))
    arch(m, (24, 24, 0), 3.4, .5, .5, cane(18, 20, 7))
    arch(m, (24, 24, 0), 1.9, .45, .5, cane(18, 18, 6))
    m.start('grow')
    raspberry_canes(m, 6, 2)
    for node, tone in (('ripe', 'brR'), ('ripe-named', 'bpq')):
        m.start(node)
        spines = raspberry_canes(m, 5, 2)
        for k, s in enumerate(spines):
            a = k * TAU / 5
            sway = vec(-math.sin(a), math.cos(a), 0)
            for t, side, drop in ((.62, 7, 1), (.9, -5, 1))[:2 if k else 1]:
                x, y, z = along(s, t) + side * sway
                fruit(m, x, y, z - drop, 7.5, 9, berry(*tone), berry(*tone), a, foot=0, low=.55, top=.6)
    m.start('dead')
    twig = ['..dW..', '..dW..', 'd.dW..', '.ddW.d', '..dWd.', '..dW..', '..DW..', '..Dd..'] * 5
    for k in range(5):
        arch(m, (24, 24, 0), k * TAU / 5 + .3, .15 + .1 * (k % 2), .5 if k % 2 else .95, twig[:36 - 4 * (k % 3)], parts=3)
        a = k * TAU / 5 + .9
        arch(m, (24 + 9 * math.cos(a), 24 + 9 * math.sin(a), 1), a + 2 * rnd(k, 'fallen'), 1.45, 0,
             drawn(12, 12, [(0, 3, t, 7, 5, 'egg') for t in (-1.2, 1.2, 0)], DRY, 6, 'D'), parts=1)
    return m


MODELS = [crop_tomato, crop_potato, crop_chilli, crop_raspberry]
