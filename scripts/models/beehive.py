"""prop-beehive: a yellow hive of two flared boxes on splayed legs, a red lid held down by a stone.

Working, it is busy: twelve bees, each on its own errand. Four carry in and out of the entrance, four rest on the
hive between flights, one dances on the landing board, one fans the entrance, two walk about. The hive hums.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, rnd, vec
from machinery import dark, iron, mottled, placed, plank, steel
from moving import Machine, blob, bump, curve, shake, turned

N = 150
C = (24, 20)
FLOOR, SEAM, EAVE = 15, 31, 47  # heights of the two boxes
FRONT = 33

leg = plank('hive-leg', body='D', lit='d', low='o')
bare = plank('hive-bare', body='W', lit='h', low='d')


def yellow(seed):
    """Yellow paint on boards, worn to the wood along the edges, with honey run out of the joints."""
    def paint(i, j, w, h, p):
        if j == h - 1 or i in (0, w - 1):
            return 'W'
        run = noise((p[0] + p[1], 0, seed), 2, 'honey')
        if run > .82 and j < 14 * (run - .74) * 6:
            return 'D' if noise(p, 2, 'dark') < .4 else 'W'
        if h > 9 and j == 8:
            return 'W'
        if noise(p, 3, 'worn') > .82:
            return 'h'
        return 'W' if noise((i / 5, j, seed), 1.6, 'grain') < .13 else 'y'
    return paint


def flared(m, z0, z1, over, k):
    """A box a little wider at its foot, so that it sheds the rain over the one below."""
    x, y = C
    a, b = (15.4 + over, 12.6 + over), (14, 11.2)
    lo, hi = ([vec(x + s * w, y + t * d, z) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for (w, d), z in ((a, z0), (b, z1)))
    for q, out in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        r = (q + 1) % 4
        m.poly([lo[q], lo[r], hi[r], hi[q]], yellow(k * 4 + q), out)
    m.poly(lo, plain('o'), (0, 0, -1))
    m.poly(hi, plain('D'), (0, 0, 1))


def stand(m):
    x, y = C
    m.part('stand', rest='main')
    for s in (-1, 1):
        for t in (-1, 1):
            m.beam((x + s * 15, y + t * 12.4, -3), (x + s * 11, y + t * 9, FLOOR - 2), 4, 4, leg, up=(0, t, .2), skip='')
        m.beam((x + s * 13.6, y - 11, 5), (x + s * 13.6, y + 11, 5), 2.4, 2.4, leg, skip='ends')
    m.box(x - 15, y - 12, FLOOR - 3, x + 15, y + 12.6, FLOOR, bare, skip='')
    # the landing board, sloping away from the entrance
    m.beam((x, FRONT - 2, FLOOR - 1.4), (x, 45, 11.4), 24, 1.6, bare, skip='')
    for s in (-1, 1):
        m.beam((x + s * 9, FRONT - 1, 6), (x + s * 9, 42, 11), 2, 2, leg, up=(0, -1, 1), skip='')
    # a comb leaning on the west side, taken out to look at
    a, b = vec(4.6, 21, 0), vec(8.4, 21, 21)
    up = b - a
    d = up / np.linalg.norm(up)
    face = np.cross(d, vec(0, 1, 0)) * -1

    def comb(i, j, w, h, p):
        cell = (i + (j // 2 % 2) * 1.5) % 3
        if cell < 1 or j % 2:
            return 'W' if noise(p, 3, 'cells') < .62 else 'D'
        return 'H' if noise(p, 4, 'capped') > .62 else 'y'
    for s in (-1, 1):
        corner = [a + vec(0, q * 8, 0) + d * t + face * s * .8 for q, t in ((-1, 2), (1, 2), (1, 18), (-1, 18))]
        m.poly(corner, comb, face * s, up=d)
    for q in (-1, 1):
        m.beam(a + vec(0, q * 8.6, 0), a + vec(0, q * 8.6, 0) + d * 19, 2, 2, bare, up=face, skip='')
    m.beam(a + vec(0, -8, 0) + d * 1.4, a + vec(0, 8, 0) + d * 1.4, 2, 2, bare, up=face, skip='ends')
    m.beam(a + vec(0, -11, 0) + d * 18, a + vec(0, 11, 0) + d * 18, 2.4, 2.4, bare, up=face, skip='')


def hive(m):
    x, y = C
    m.part('hive', (x, y, FLOOR), rest='main')
    flared(m, FLOOR, SEAM, 0, 0)
    flared(m, SEAM - 1, EAVE, .8, 1)
    # the entrance under its own little porch
    z = FLOOR
    m.poly([vec(x - 8, FRONT - .3, z), vec(x + 8, FRONT - .3, z), vec(x + 8, FRONT - .6, z + 4), vec(x - 8, FRONT - .6, z + 4)], lambda i, j, w, h, p: 'q' if j == 0 or i in (0, w - 1) else 'k', (0, 1, 0))
    m.beam((x, FRONT - 2.4, z + 6.4), (x, FRONT + 4, z + 4.4), 21, 1.4, bare, skip='')
    for s in (-1, 1):
        m.hull([(x + s * 9 + a, b, c) for a in (-.8, .8) for b, c in ((FRONT - 1.4, z), (FRONT - 1.6, z + 5.4), (FRONT + 2.6, z + 4.4))], leg)
    # grips cut from wood, on all four sides of both boxes
    for z, w, d in ((23, 14.8, 12), (39, 15.4, 12.6)):
        for t in (-1, 1):
            m.box(x - 6, y + t * d - .8, z, x + 6, y + t * d + 1.2, z + 3, leg, skip='')
            m.box(x + t * w - 1, y - 5, z, x + t * w + 1, y + 5, z + 3, leg, skip='')
    # iron clasps that hold the boxes together, and the smoker on its nail on the east side
    for s in (-1, 1):
        m.box(x + s * 14.6 - .8, y - 9.4, SEAM - 4, x + s * 14.6 + 2.2 * (s > 0) - 1.4 * (s < 0) + .8 * (s < 0), y - 7, SEAM + 4, iron, skip='')
    sx = x + 18.6
    turned(m, (sx, y + 4, 26), (0, 0, 1), [(0, 3), (7, 3)], 8, steel, dark, steel)
    turned(m, (sx, y + 4, 33), (0, 0, 1), [(0, 3.2), (2.4, 1.6), (4.4, 1)], 8, steel, None, plain('k'))
    m.hull([(sx + a, y + b, c) for a in (-2.6, 2.6) for b, c in ((8, 26), (8, 34), (11, 25.4), (12.4, 34))], plank('bellows', body='Q', lit='R', low='q'))
    m.beam((sx - 2, y + 4, 36.6), (x + 14, y + 4, 39.6), 1.2, 1, iron, skip='')
    m.part('lid', (x, y, EAVE), 'hive', rest='main')
    lo = [vec(x + s * 18.4, y + t * 15.6, EAVE - 3) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mid = [vec(v[0], v[1], EAVE + 2) for v in lo]
    top = [vec(x + s * 11, y, EAVE + 8.4) for s in (-1, 1)]

    def red(i, j, w, h, p):
        if noise(p, 3.4, 'flake') > .84:
            return 'W'
        if int(p[0] - x + 60) % 9 == 0:
            return 'Q'
        v = noise(p, 4, 'lid') * .6 + rnd('lid', int(p[0] - x + 60) // 9, p[1] > y) * .4
        return 'T' if v > .6 else 'Q' if v < .3 else 'R'
    for q, out in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        r = (q + 1) % 4
        m.poly([lo[q], lo[r], mid[r], mid[q]], lambda i, j, w, h, p: 's' if j == h - 1 else 'H' if noise((i / 4, j, q), 1.6, 'trim') > .4 else 'h', out)
    m.poly(lo, plain('o'), (0, 0, -1))
    m.poly([mid[0], mid[1], top[1], top[0]], red, (0, -1, 1))
    m.poly([mid[3], mid[2], top[1], top[0]], red, (0, 1, 1))
    m.poly([mid[0], mid[3], top[0]], red, (-1, 0, 1))
    m.poly([mid[1], mid[2], top[1]], red, (1, 0, 1))
    m.beam((x - 12, y, EAVE + 8), (x + 12, y, EAVE + 8), 3, 1.4, plank('ridge', body='h', lit='H', low='s'), skip='')
    m.part('weight', (x + 1, y, EAVE + 9), 'lid', rest='main')
    m.hull([(x + a, y + b, EAVE + c) for a, b, c in ((-5, -3, 9.2), (-4, 4, 9.2), (6, 4, 9.2), (7, -3.4, 9.2), (-4.4, -1, 13), (4, -2, 14.4), (5, 2.6, 13), (-2, 3, 13.6))], mottled('n', 'S', 'N', 'weight', scale=4))


WINGS = Swatch(8, lambda i, j, w, h, p: 'h' if (i + j) % 5 == 0 else 'H')


def bee(m, at):
    """Three parts: head, striped body, a pair of wings. It looks east."""
    x, y, z = at
    rings = [(0, .7), (1, 1.5), (3, 1.7), (4.4, 1.1)]
    turned(m, (x - 2.6, y, z), (1, 0, 0), rings, 6, lambda i, j, w, h, p: 'k' if (p[0] - x < -1.6 or .1 < p[0] - x < 1) else 'y', plain('k'))
    blob(m, (x + 2.3, y, z + .1), (1.2, 1.2, 1.2), plain('k'), 5)
    for s in (-1, 1):
        a, b = vec(x + .8, y + s * .4, z + 1.4), vec(x - .2, y + s * .4, z + 1.4)
        tip = [vec(x + .6, y + s * 3.8, z + 2.9), vec(x - 2.2, y + s * 3.4, z + 2.7)]
        for out in (1, -1):
            m.poly([a, tip[0], tip[1], b], WINGS, (0, 0, out))


def ground(y):
    """Height of a bee's middle on the landing board at y."""
    return FLOOR + 1.8 - (y - FRONT + 2) * 2.2 / 14


def bees(m):
    """In the working node every bee is built looking east and turned by the clip; the rest node has them as they sit."""
    for k in range(12):
        if k < 8:
            m.part(f'bee-{k}', work=False, rest='main')
            placed(m, lambda: bee(m, (0, 0, 0)), PLACE[k], (0, 0, LOOK[k]))
        m.part(f'bee-{k}', PLACE[k])
        bee(m, PLACE[k])


def slope(y):
    """Height of a bee's middle on the lid at y."""
    return EAVE + 2 + (1 - abs(y - C[1]) / 15.6) * 6.4 + 1.5


# Where each bee sits when the hive rests; the last four are behind the entrance.
PLACE = [(17, 41, ground(41)), (29, 40, ground(40)), (24, 36, ground(36)), (33, 38, ground(38)),
         (14, 31, slope(31)), (36, 27, slope(27)), (8, 9, slope(9) + .6), (30, 32, slope(32)),
         (24, 28, 17), (22, 28, 17), (26, 28, 17), (24, 26, 17)]

LOOK = (0, -70, 90, 150, 200, -40, 75, -110, -90, -90, -90, -90)


def path(n, keys):
    """A smooth closed way through (frame, x, y, z); it stands still between two equal points."""
    t = np.array([k[0] for k in keys], float)
    p = np.array([k[1:4] for k in keys], float)
    c = len(keys)
    slopes = np.zeros((c, 3))
    for k in range(c):
        a, b = (k - 1) % c, (k + 1) % c
        ta, tb = t[a] - (n if a > k else 0), t[b] + (n if b < k else 0)
        if np.allclose(p[a], p[k]) or np.allclose(p[b], p[k]):
            continue
        slopes[k] = (p[b] - p[a]) / (tb - ta)
    out = np.zeros((3, n))
    for f in range(n):
        k = max((i for i in range(c) if t[i] <= f), default=c - 1)
        b = (k + 1) % c
        t0, t1 = t[k] - (n if t[k] > f else 0), t[b] + (n if t[b] <= f else 0)
        u, d = (f - t0) / (t1 - t0), t1 - t0
        out[:, f] = ((2 * u ** 3 - 3 * u ** 2 + 1) * p[k] + (u ** 3 - 2 * u ** 2 + u) * d * slopes[k]
                     + (-2 * u ** 3 + 3 * u ** 2) * p[b] + (u ** 3 - u ** 2) * d * slopes[b])
    return out


def fly(m, k, keys, air=()):
    """Sends bee k along its keys. air: spans of frames in which it flies and buzzes; the rest it walks."""
    n = N
    f = np.arange(n)
    home = np.array(PLACE[k])
    start = LOOK[k]
    keys = [(0, *home)] + [(q[0], min(max(q[1], 6.6), 41.4), min(max(q[2], 6), 42.8), q[3]) for q in keys]
    p = path(n, keys)
    up = np.zeros(n)
    for a, b in air:
        up += np.interp(f, (a, a + 4, b - 4, b), (0, 1, 1, 0))
    v = np.gradient(np.concatenate([p, p, p], 1), axis=1)[:, n:2 * n]
    fast = np.hypot(v[0], v[1])
    # it looks where it goes, and keeps looking there when it stops
    want, last = np.zeros(n), start
    for q in range(n):
        if fast[q] > .12:
            a = math.degrees(math.atan2(-v[1][q], v[0][q]))
            last += (a - last + 180) % 360 - 180
        want[q] = last
    end = start + 360 * round((want[-1] - start) / 360)
    w = np.interp(f, (0, n - 12, n - 1), (0, 0, 1))
    want = np.where(f > n - 12, want + (end - want) * w, want)
    lap = np.concatenate([want - (end - start), want, want + (end - start)])
    soft = np.convolve(lap, np.ones(5) / 5, 'same')[n:2 * n]
    soft -= soft[0] - start
    buzz = shake(n, 9, f'bx{k}', .7), shake(n, 8, f'by{k}', .7), shake(n, 7, f'bz{k}', .9)
    beat = np.where(f % 2, 1, -1) * up
    step = np.sin(f * 2.2) * (1 - up) * np.clip(fast * 2, 0, 1)
    zero = lambda q: q - q[0]
    pitch = np.clip(-v[2] * 14, -38, 38) * np.clip(up + .2, 0, 1)
    m.move(f'bee-{k}', at=(p[0] - home[0] + buzz[0] * up, p[1] - home[1] + buzz[1] * up, p[2] - home[2] + buzz[2] * up),
           turn=(zero(13 * beat), zero(pitch), soft + 7 * step))


def motion(m):
    n = N
    f = np.arange(n)
    zero = lambda v: v - v[0]
    hum = .6 + .4 * np.sin(2 * math.pi * f / n * 3 + 1) + .5 * bump(n, 96, 20, 30)
    m.move('hive', at=(zero(.2 * shake(n, 11, 'hx') * hum), zero(.16 * shake(n, 10, 'hy') * hum), 0),
           turn=(zero(.3 * shake(n, 10, 'hrx') * hum), zero(.36 * shake(n, 11, 'hry') * hum), 0), size=(1 + zero(.006 * hum), 1 + zero(.006 * hum), 1 + zero(.008 * hum)))
    m.move('lid', at=(0, 0, zero(.3 * np.abs(shake(n, 11, 'lid')) * hum)), turn=(zero(.5 * shake(n, 9, 'lrx') * hum), zero(.45 * shake(n, 10, 'lry') * hum), 0))
    m.move('weight', at=(zero(.4 * shake(n, 2, 'wx')), 0, zero(.3 * np.abs(shake(n, 11, 'wz')) * hum)), turn=(0, zero(1.1 * shake(n, 10, 'w') * hum), zero(3 * shake(n, 1, 'wt'))))

    g = ground
    # 0: dances. Runs straight, shaking, circles back left, runs again, circles back right
    x0, y0 = 17, 41
    dance = [(0, x0, y0, 0)]
    for at, s in ((0, 1), (50, -1), (100, 1)):
        dance += [(at + 22, x0 + 9, y0 - 1, 0), (at + 30, x0 + 9.6, y0 - 1 - s * 2.2, 0), (at + 38, x0 + 5, y0 - .6 - s * 3.2, 0), (at + 45, x0 + .4, y0 - .4 - s * 2.2, 0)]
        dance += [(at + 50, x0, y0, 0)] if at < 100 else []
    p = path(n, dance)
    v = np.gradient(np.concatenate([p, p, p], 1), axis=1)[:, n:2 * n]
    head = np.unwrap(np.arctan2(-v[1], v[0]))
    head = np.degrees(head - head[0])
    run = sum(np.interp(f, (at, at + 4, at + 18, at + 22), (0, 1, 1, 0)) for at in (0, 50, 100))
    waggle = np.sin(f * 2.3) * run
    m.move('bee-0', at=(p[0] - x0, p[1] - y0 + .7 * waggle, g(p[1]) - g(y0)), turn=(0, 0, zero(head) + 24 * waggle))
    # 2: stands in the entrance and fans, tail up, shifting its feet
    lift = curve(n, (0, 0, 's'), (10, 15, 's'), (66, 15, 's'), (74, 4, 's'), (84, 17, 's'), (136, 14, 's'))
    m.move('bee-2', at=(zero(curve(n, (0, 0, 's'), (68, 0, 's'), (78, -3, 's'), (140, -3, 's'))), 0, lift * .05), turn=(zero(11 * np.where(f % 2, 1, -1) * np.clip(lift / 12, 0, 1)), lift, LOOK[2] + zero(curve(n, (0, 0, 's'), (66, 6, 's'), (80, -14, 's'), (138, -8, 's')))))
    # 1 and 3: wander over the board; 3 looks in at the entrance
    fly(m, 1, [(14, 29, 40, g(40)), (26, 32, 42.6, g(42.6)), (38, 32, 42.6, g(42.6)), (52, 27, 44, g(44)), (62, 23, 42.8, g(42.8)), (78, 23, 42.8, g(42.8)), (92, 28, 37.6, g(37.6)), (104, 31, 36.6, g(36.6)), (116, 31, 36.6, g(36.6)), (132, 32.4, 40, g(40))])
    fly(m, 3, [(8, 33, 38, g(38)), (22, 29.6, 35.4, g(35.4)), (46, 29.6, 35.4, g(35.4)), (60, 33.6, 36, g(36)), (70, 33.6, 36, g(36)), (84, 34.4, 41, g(41)), (110, 34.4, 41, g(41)), (128, 34, 40, g(40))])

    # 4 to 7: rest on the lid, fly a round, come back
    fly(m, 4, [(4, 14, 31, slope(31)), (12, 9, 38, 60), (22, 14, 43.4, 44), (30, 23, 43, 41), (40, 22, 43, 43), (50, 35, 42, 52), (62, 44, 30, 47), (74, 43.4, 10, 58), (86, 26, 4, 66), (100, 6, 8, 61), (112, 4.4, 26, 52), (124, 10, 38, 57), (133, 13.4, 34, 60), (141, 14, 31, slope(31))], air=((4, 141),))
    fly(m, 5, [(18, 36, 27, slope(27)), (25, 42, 34, 60), (34, 40, 43.6, 45), (43, 29, 44, 32), (54, 28.6, 43.6, 31), (62, 17, 44, 36), (72, 5, 38, 42), (82, 4.4, 20, 60), (92, 20, 12, 70), (102, 31, 18, 71), (109, 35, 25, 63), (115, 36, 27, slope(27))], air=((18, 115),))
    fly(m, 6, [(9, 8, 9, PLACE[6][2]), (18, 4.6, 16, 48), (27, 4.4, 33, 38), (36, 12, 43, 30), (47, 13, 42.6, 27), (56, 26, 44.4, 48), (64, 40, 42, 60), (76, 42, 20, 71), (88, 28, 6, 68), (97, 20, 7, 62), (108, 21, 7, 61), (118, 12, 7, 60), (125, 8, 9, PLACE[6][2])], air=((9, 125),))
    fly(m, 7, [(34, 30, 32, slope(32)), (42, 33, 41, 55), (50, 26, 44.4, 57), (58, 18, 42, 62), (70, 10, 30, 71), (80, 22, 20, 77), (90, 40, 24, 68), (98, 44.4, 36, 56), (106, 42, 43, 50), (118, 42.6, 42.6, 51), (128, 35, 41, 58), (138, 31, 35, 57), (145, 30, 32, slope(32))], air=((34, 145),))
    # 8 to 11: out of the entrance, off the board, away and home with a heavy landing
    door = lambda x: ((x, 30.6, 16.6), (x, 34.4, g(34.4)))
    trips = {
        8: (3, 21, [(20, 20, 43, g(43)), (25, 16, 45, 24), (34, 7, 42, 34), (44, 4.6, 28, 46), (56, 10, 10, 64), (70, 30, 6, 70), (82, 43.6, 18, 56), (94, 42, 38, 36), (102, 30, 45, 24), (108, 25, 43.4, g(43.4)), (116, 25, 43, g(43))], 124, ((20, 108),)),
        9: (12, 26, [(30, 28, 43.4, g(43.4)), (36, 33, 45, 25), (46, 43, 41, 30), (56, 44, 30, 44), (64, 43.8, 24, 45), (76, 38, 8, 62), (90, 14, 6, 66), (102, 4.4, 24, 48), (112, 8, 42, 30), (120, 16, 44.6, 22), (126, 20, 42.4, g(42.4)), (131, 20, 42, g(42))], 141, ((30, 126),)),
        10: (40, 24, [(54, 24, 44, g(44)), (60, 26, 45.4, 28), (70, 36, 44, 41), (80, 26, 44.6, 50), (90, 12, 43, 40), (98, 14, 44, 29), (106, 22, 45, 20), (112, 27, 42.4, g(42.4)), (119, 27, 41, g(41))], 133, ((54, 112),)),
        11: (70, 28, [(82, 34, 43, g(43)), (88, 38, 44.6, 24), (98, 44, 34, 34), (106, 43.8, 26, 38), (116, 42, 40, 32), (124, 34, 45, 20), (129, 30, 42, g(42)), (133, 29, 41, g(41))], 144, ((82, 129),)),
    }
    for k, (out, x, way, back, air) in trips.items():
        home = PLACE[k]
        inn, sill = door(x)
        ends = way[-1][1]
        keys = [(out, *home), (out + 4, *inn), (out + 7, *sill)] + way + [(back - 4, ends * .5 + 12, 34.6, g(34.6)), (back, 24, 30.6, 16.6), (back + 3, *home)]
        fly(m, k, keys, air)


def prop_beehive():
    m = Machine('prop-beehive', (1, 1), 'work', N, still=60)
    stand(m)
    hive(m)
    bees(m)
    motion(m)
    m.mark('fx-bees', (C[0], C[1], 50))
    return m


MODELS = [prop_beehive]
