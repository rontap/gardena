"""fence-post, -stub, -i, -l, -t, -x: a post in the middle of the tile and rails to the tile's edges.

Origin at the tile's centre. A rail is the same from every side and lies on the middle line, so pieces turned by
quarters meet at the edge.
"""
import math

from kit import Model, noise, plain, rnd, vec
from machinery import mottled, plank

R = 5.4  # half the post
HIGH = 35
RAILS = ((11, 17.6), (25, 31.6))  # lower and upper edge
THICK = 1.9  # half the rail

ARMS = {'e': (1, 0), 's': (0, 1), 'w': (-1, 0), 'n': (0, -1)}

wood = plank('fence-post', body='d', lit='W', low='D')
rail = plank('fence-rail', body='D', lit='d', low='o')


def bark(i, j, w, h, p):
    """The post: grain, dark and damp at the foot, a split running down one side."""
    if p[2] < 2 + 4 * noise((i, w, 0), 2, 'damp'):
        return 'o' if noise((i, j, 0), 1.5, 'wet') < .5 else 'D'
    if i == 6 and 6 < j < 19 and p[1] > 5:
        return 'o'
    return wood(i, j, w, h, p)


def end_grain(i, j, w, h, p):
    return 'W' if max(abs(i + .5 - w / 2), abs(j + .5 - h / 2)) > 3 else 'D' if max(abs(i + .5 - w / 2), abs(j + .5 - h / 2)) < 1.2 else 'd'


def fence(name, arms):
    def make():
        m = Model(name, (1, 1), sunk=.1, centre=True).start('main')
        m.box(-R, -R, -4.8, R, R, HIGH, bark, skip='TB')
        lo = [vec(-R, R, HIGH), vec(R, R, HIGH), vec(R, -R, HIGH), vec(-R, -R, HIGH)]
        hi = [vec(v[0] * .62, v[1] * .62, HIGH + 3.4) for v in lo]
        for k in range(4):
            q = (k + 1) % 4
            m.poly([lo[k], lo[q], hi[q], hi[k]], plank('chamfer', body='W', lit='W', low='d'), (lo[k] + lo[q]) / 2 - vec(0, 0, HIGH - 4))
        m.poly(hi, end_grain, (0, 0, 1))
        for arm in arms:
            x, y = ARMS[arm]
            d, side = vec(x, y, 0), vec(-y, x, 0)
            for k, (z0, z1) in enumerate(RAILS):
                # six-sided: flat faces with the upper and lower corners taken off towards a ridge
                line = [(THICK, z0 + 1.4), (THICK, z1 - 1.4), (.7, z1), (-.7, z1), (-THICK, z1 - 1.4), (-THICK, z0 + 1.4), (0, z0)]
                near, far = d * (R - .4), d * 24
                for (a, za), (b, zb) in zip(line, line[1:] + line[:1]):
                    out = side * (a + b) / 2 + vec(0, 0, (za + zb) / 2 - (z0 + z1) / 2)
                    m.poly([near + side * a + vec(0, 0, za), far + side * a + vec(0, 0, za), far + side * b + vec(0, 0, zb), near + side * b + vec(0, 0, zb)],
                           rail if za != zb and abs(a - b) < .1 else plank('fence-top', body='d', lit='W', low='D') if za + zb > z0 + z1 else plain('o'), out)
                # the peg that holds the rail, on both faces of the post beside it
                for s in (1, -1):
                    out = side * s
                    if any((out[:2] == ARMS[q]).all() for q in arms):
                        continue  # a rail enters the post here
                    c = d * 2.6 + out * (R - .2) + vec(0, 0, (z0 + z1) / 2 - 1)
                    m.beam(c, c + out * 1.4, 2, 2, plain('o'), skip='')
        return m
    make.__name__ = name.replace('-', '_')
    return make


MODELS = [fence('fence-post', ''), fence('fence-stub', 'e'), fence('fence-i', 'ew'), fence('fence-l', 'es'), fence('fence-t', 'esw'), fence('fence-x', 'nesw')]
