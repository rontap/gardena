"""crop-carrot and crop-wheat: one node per stage, on one tile of tilled soil."""
import math

from grass import blade, stem
from kit import Model, grid, plain, rnd, vec

GREEN = 'gLG'
WITHERED = 'dWD'


def leaf(w, h, stalk, tone=GREEN):
    """Pixel rows of a broad leaf with a toothed edge on a bare stalk: dark half, light half, dark notches."""
    body, light, dark = tone
    rows = []
    blade_h = h - stalk
    for j in range(h):
        if j >= blade_h:
            n = 1
        else:
            t = (j + 1) / blade_h
            n = max(1, round(w / 2 * math.sin(math.pi * min(1, t ** .8 * .93 + .04))))
            if j % 5 == 4 and n > 2:
                n -= 2
        half = []
        for i in range(n):
            edge = i == n - 1 and n > 2
            half.append(dark if edge and j % 5 == 3 else light if i else body)
        left = [body if c == light else dark if c == dark else c for c in half]
        rows.append('.' * (w // 2 - n) + ''.join(reversed(left)) + ''.join(half) + '.' * (w // 2 - n))
    return rows


def frond(m, x, y, z, h, turn, lean, bend, w, stalk, tone=GREEN, parts=2):
    """A leaf as a strip that bends over: parts flat pieces, each leaning bend further than the last."""
    d = vec(math.cos(turn), math.sin(turn), 0)
    region = m.region(w, h, grid(leaf(w, h, stalk, tone)))
    spine, rows, at = [vec(x, y, z)], [h], lean
    for k in range(parts):
        step = h // parts if k < parts - 1 else h - (h // parts) * (parts - 1)
        spine.append(spine[-1] + step * (d * math.sin(at) + vec(0, 0, math.cos(at))))
        rows.append(rows[-1] - step)
        at += bend
    m.strip(spine, (-d[1], d[0], 0), region, w, rows, up=.65)


def carrot_top(m, x, y, z, r):
    """Three leaves standing in the middle, six arching out round them."""
    for k in range(3):
        a = k * 2.1 + .5
        frond(m, x + r * .3 * math.cos(a), y + r * .3 * math.sin(a), z, 40 - 3 * k - round(z * .6), a, .1, .2, 12, 8)
    for k in range(6):
        a = k * math.pi / 3 + .15
        frond(m, x + r * .6 * math.cos(a), y + r * .6 * math.sin(a), z, 30 - 3 * (k % 2), a, .3, .5, 12, 6, parts=3)


def withered(m, seed):
    """Brown leaves fallen over on the soil."""
    for k in range(6):
        a = k * 1.05 + rnd(seed, k)
        frond(m, 24 + 3 * math.cos(a), 25 + 3 * math.sin(a), 0, 20 + round(3 * rnd(seed, k, 'h')), a,
              .55 + .5 * rnd(seed, k, 'l'), .75, 10, 5, WITHERED)


def root(i, j, w, h, p):
    if p[2] < 1.6 + rnd(i, 'soil'):
        return 'D'
    if int(p[2]) in (4, 6, 9) and rnd(int(p[2]), math.floor(math.atan2(p[1] - 24, p[0] - 24) * 2)) < .4:
        return 'd'
    return 'y'


def clods(m, x, y, r, seed):
    """Loose soil pushed up in a low ring."""
    for k in range(5):
        a = k * 1.257 + .5 * rnd(seed, k)
        cx, cy, s = x + r * math.cos(a), y + r * math.sin(a), 2 + round(rnd(seed, k, 's'))
        m.box(cx - s, cy - s, 0, cx + s, cy + s, 1 + s, lambda i, j, w, h, p: 'd' if rnd(seed, i, j, round(p[0])) < .25 else 'D')


def crop_carrot():
    m = Model('crop-carrot', (1, 1), cut=True)
    m.start('sprout')
    for k, (h, lean, bend) in enumerate(((25, .05, .12), (20, .12, .2))):
        frond(m, 24, 24, 0, h, k * 1.6 + .4, lean, bend, 10, 7)
    for k in range(4):
        frond(m, 24, 24, 0, 17, k * math.pi / 2 + .9, .7, .45, 8, 5)
    m.start('grow')
    carrot_top(m, 24, 24, 0, 6)
    m.start('ripe')
    m.prism([(24, 24, 0, 10), (24, 24, 5, 10), (24, 24, 9, 8), (24, 24, 11, 5)], 8, root,
            cap=lambda i, j, w, h, p: 'G' if math.hypot(p[0] - 24, p[1] - 24) < 3 else 'y')
    clods(m, 24, 24, 13, 'carrot')
    carrot_top(m, 24, 24, 10, 6)
    m.start('dead')
    withered(m, 'carrot')
    return m


EARS = [(6, 12, 40), (20, 11, 43), (41, 13, 41), (9, 36, 42), (27, 37, 39), (42, 35, 43), (14, 24, 43), (15, 44, 38),
        (33, 5, 39), (34, 23, 42), (32, 44, 41), (24, 25, 40), (5, 25, 38), (43, 24, 39)]  # x, y, height of the tip
LINES = [((1, 12), (47, 12)), ((1, 36), (47, 36)), ((14, 1), (14, 47)), ((33, 1), (33, 47))]


def stalks(m, h, tone, thick):
    """Four upright cut-outs crossing on the tile, full of stalks and hanging leaves."""
    body, light, dark = tone
    for n, (a, b) in enumerate(LINES):
        def paint(i, j, w, hh, p, n=n):
            q = hh - 1 - j
            col = i // 2
            if rnd(n, col) < thick and q < hh * (.72 + .28 * rnd(n, col, 't')):
                return dark if q < 3 else light if i % 2 == 0 else body
            for k in range(5):  # a leaf leaving its stalk, up and then over
                x0, z0, s = 4 + k * 9 + 4 * rnd(n, k), 3 + 12 * rnd(n, k, 'z'), 1 if k % 2 else -1
                t = (i - x0) * s
                if 0 <= t < 9 and abs(q - (z0 + t * 1.3 - t * t * .11)) < 1.3:
                    return light if t > 4 else body
            return None
        m.card((*a, 0), (*b, 0), h, paint, up=.65)


def ears(m, tone, awns, h=17):
    """Four-sided ears with stepped edges. tone: glint, body, shade. The bristles stand above them as
    part of the same cut-out."""
    lit, body, shade = tone
    rows = [f'..{body}{body}..', f'.{body}{body}{shade}{body}.']
    for t in range(h - 4):
        rows.append((f'{body}{body}{shade}{shade}{body}{body}', f'{shade}{body}{body}{body}{body}{shade}',
                     f'.{lit}{body}{body}{shade}.' if t % 6 < 3 else f'.{shade}{body}{body}{lit}.')[t % 3])
    rows += [f'.{body}{shade}{body}{body}.', f'..{shade}{shade}..']
    if awns:
        rows = [f'..{body}...', f'{body}.{body}..{body}', f'{body}....{body}', f'{body}....{body}'] + rows
    cap = m.region(4, 4, plain(body))
    for x, y, top in EARS:
        z1 = top + (0 if awns else -4)
        z0 = z1 - len(rows)
        m.box(x - 3, y - 3, z0, x + 3, y + 3, z1, grid(rows), skip='TB')
        t = z0 + h - 1.5
        m.face([vec(x - 2, y + 2, t), vec(x + 2, y + 2, t), vec(x + 2, y - 2, t), vec(x - 2, y - 2, t)], cap,
               [(0, 4), (4, 4), (4, 0), (0, 0)])


def crop_wheat():
    m = Model('crop-wheat', (1, 1), cut=True)
    m.start('sprout')
    for k in range(20):
        x, y = 6 + 12 * (k % 4) + 3 * rnd(k), 5 + 9 * (k // 4) + 2 * rnd(k, 'y')
        h = 13 + round(6 * rnd(k, 'h'))
        stem(m, x, y, h, rnd(k, 'a') * 6.28, .1, m.region(4, h, grid(blade(4, h))), 4, .25)
    m.start('grow')
    stalks(m, 27, 'gLG', .42)
    ears(m, 'LLg', False)
    m.start('ripe')
    stalks(m, 27, 'ydD', .5)
    ears(m, 'hyd', True)
    m.start('ripe-named')
    stalks(m, 27, 'ydD', .5)
    ears(m, 'yRD', False)
    m.start('dead')
    for k in range(20):
        x, y = 8 + 10 * (k % 4) + 3 * rnd(k, 'dx'), 7 + 8 * (k // 4) + 3 * rnd(k, 'dy')
        h, a = (8, rnd(k, 'da') * 6.28) if k % 3 == 0 else (22, math.atan2(24 - y, 24 - x) + rnd(k, 'da') - .5)
        w = 2 if h == 8 else 4
        rows = ['dD'] * h if w == 2 else ['.WD.', 'dWdD', 'DdWD', 'dWdD', 'DdWD', '.dD.'] + ['.dD.'] * (h - 6)
        stem(m, x, y, h, a, .25 if w == 2 else .6, m.region(w, h, grid(rows)), w, .4 if w == 2 else .9)
    return m


MODELS = [crop_carrot, crop_wheat]
