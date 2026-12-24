"""prop-rock, prop-rock-1, prop-rock-long: cleaved lumps of field stone."""
import math

import numpy as np

from kit import Model, noise, rnd, vec


def lump(seed, cx, cy, rx, ry, h, lean=0):
    """Rings of points for a hull: a foot, a belly, a shoulder and a flat top moved east by lean."""
    out = []
    for n, z, r in ((7, 0, .96), (7, .3, 1), (6, .76, .76), (5, 1, .46)):
        turn = rnd(seed, z)
        for k in range(n):
            a = (k + turn + .3 * rnd(seed, z, k)) / n * 2 * math.pi
            q = r * (.86 + .14 * rnd(seed, k, z, 'r'))
            out.append((cx + rx * q * math.cos(a) + lean * z, cy + ry * q * math.sin(a),
                        max(0, h * (z - (.09 * rnd(seed, k, z, 'z') if z else 0)))))
    return out


def stone(seed, cracks, flecks):
    """cracks: planes (point, normal); flecks: points of iron red."""
    def paint(i, j, w, h, p):
        for q in flecks:
            if max(abs(p - vec(*q))) < 1.6:
                return 'R'
        wave = (noise(p, 5, seed) - .5) * 5
        for q, n in cracks:
            d = np.dot(p - vec(*q), vec(*n)) + wave
            if abs(d) < .8:
                return 'x'
            if 0 < d < 2.2:
                return 'N'
        if p[2] < 1.2 + 2 * noise(p, 4, seed + 1):
            return 'x' if p[2] < 1 else 'N'
        body = noise(p, 8, seed + 2) * .7 + noise(p, 3, seed + 3) * .3
        if body > .62:
            return 'S'
        return 'N' if body < .36 else 'n'
    return paint


def rock(name, tiles, lumps, cracks, flecks, seed):
    m = Model(name, (tiles, 1)).start('main')
    paint = stone(seed, cracks, flecks)
    for k, l in enumerate(lumps):
        m.hull(lump(seed + k * 7, *l), paint)
    return m


def prop_rock():
    return rock('prop-rock', 1, [
        (22, 24, 17, 15, 28, 3), (34, 26, 10, 13, 20, 1), (11, 37, 5, 4, 5), (37, 11, 5, 4, 5),
    ], [((29, 24, 14), (.93, .1, .32))], [(36, 38, 9), (42, 24, 8), (14, 12, 10)], 11)


def prop_rock_1():
    return rock('prop-rock-1', 1, [
        (27, 24, 18, 13, 21, 7), (15, 27, 10, 9, 9, 3), (38, 36, 5, 4, 6),
    ], [((32, 24, 10), (.9, .1, .4))], [(15, 36, 4), (42, 20, 9), (24, 12, 8)], 41)


def prop_rock_long():
    return rock('prop-rock-long', 2, [
        (32, 24, 21, 14, 23, 5), (49, 25, 16, 12, 17), (67, 24, 20, 15, 28, 1), (53, 38, 6, 4, 6), (15, 34, 5, 4, 5),
    ], [((40, 24, 12), (.9, .1, .35)), ((72, 24, 12), (.92, -.1, .32))],
        [(42, 37, 8), (80, 35, 9), (30, 10, 9)], 73)


MODELS = [prop_rock, prop_rock_1, prop_rock_long]
