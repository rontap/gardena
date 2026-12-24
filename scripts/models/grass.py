"""prop-grass-0 to prop-grass-5: tufts of bent blades, two of them in flower."""
import math

from kit import Model, grid, rnd, vec


def blade(w, h, tip='L', body='g', foot='G'):
    """Pixel rows of one blade: a pointed tip, a light upper part, a narrow dark foot."""
    rows = []
    for j in range(h):
        n = min(w, 2 + 2 * (j * 3 // h)) if j < h - 4 else max(2, w - 2)
        hole = '.' * ((w - n) // 2)
        if j >= h - 3:
            row = foot * n
        elif n == 2:
            row = (tip if j < h - 4 else body) * 2
        else:
            row = body + (tip if j < h * .5 else body) * (n - 2) + (foot if n > 4 else body)
        rows.append(hole + row + hole)
    return rows


def stem(m, x, y, h, turn, lean, region, w, bend=.45):
    """One bent strip: h pixels long, leaning outwards towards turn, more in its upper part."""
    d = vec(math.cos(turn), math.sin(turn), 0)
    low = round(h * .5)
    a = vec(x, y, 0)
    b = a + low * (d * math.sin(lean) + vec(0, 0, math.cos(lean)))
    c = b + (h - low) * (d * math.sin(lean + bend) + vec(0, 0, math.cos(lean + bend)))
    m.strip([a, b, c], (-d[1], d[0], 0), region, w, [h, h - low, 0])
    return c


def tuft(m, x, y, r, n, h, seed):
    """n blades round (x, y) within r: upright in the middle, leaning at the rim."""
    for k in range(n):
        out = math.sqrt((k + .5) / n)
        a = k * 2.4 + rnd(seed, k)
        long = round(h * (1.05 - .4 * out + .12 * rnd(seed, k, 'h')))
        w = 6 if k % 2 else 4
        stem(m, x + r * .6 * out * math.cos(a), y + r * .55 * out * math.sin(a), long, a, .1 + .3 * out,
             m.region(w, long, grid(blade(w, long))), w)


FLOWER = ['..bb..', '..bb..', 'bbyybb', 'bbyybb', '..bb..', '..bb..']


def flower(m, x, y, h, turn, petal):
    c = stem(m, x, y, h, turn, .06, m.region(2, h, grid(['gg'] * (h - 3) + ['GG'] * 3)), 2, .1)
    d = vec(math.cos(turn), math.sin(turn), 0)
    face = m.region(6, 6, grid([r.replace('b', petal) for r in FLOWER]))
    rise = d * math.sin(.9) * -1 + vec(0, 0, math.cos(.9))
    m.strip([c - rise * 3 + d * .6, c + rise * 3 + d * .6], (-d[1], d[0], 0), face, 6, [6, 0])


def grass(k, tufts, flowers=()):
    m = Model(f'prop-grass-{k}', (1, 1), cut=True).start('main')
    for n, t in enumerate(tufts):
        tuft(m, *t, seed=(k, n))
    for f in flowers:
        flower(m, *f)
    return m


def prop_grass_0():
    return grass(0, [(23, 29, 16, 17, 21)])


def prop_grass_1():
    return grass(1, [(18, 20, 12, 13, 24), (37, 37, 7, 7, 12)])


def prop_grass_2():
    return grass(2, [(13, 14, 8, 8, 16), (32, 33, 11, 12, 18)])


def prop_grass_3():
    return grass(3, [(25, 27, 14, 17, 28)])


def prop_grass_4():
    return grass(4, [(24, 31, 15, 14, 17)], [(19, 30, 31, 2.0, 'b'), (30, 33, 26, .9, 'b')])


def prop_grass_5():
    return grass(5, [(24, 30, 16, 14, 14)], [(15, 33, 17, 2.4, 'h'), (23, 27, 19, 4.4, 'h'), (33, 31, 22, .7, 'h')])


MODELS = [prop_grass_0, prop_grass_1, prop_grass_2, prop_grass_3, prop_grass_4, prop_grass_5]
