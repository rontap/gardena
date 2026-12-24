"""prop-compost-box: a crooked box of old boards, overfull, with a fork left in the heap.

Working, it is alive and slow: the heap swells for three seconds and pushes the boards out, holds, sighs and sinks
in on itself. Clods come loose and roll over the edge, a worm crosses the rim, a beetle runs, stops and looks.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, rnd, vec
from machinery import fall, iron, plank, steel
from moving import Machine, blob, bump, curve, late, shake, spring, tube, turned

N = 160
C = 24
X0, X1, Y0, Y1 = 8, 40, 8, 39  # the planes of the boards
TOP = 32  # upper edge of the boards

post = plank('compost-post', body='D', lit='d', low='o')
pick = lambda *steps: lambda v: next(c for at, c in steps if v <= at)


def speckled(size, seed, scale, *steps):
    tone = pick(*steps, (9, steps[-1][1]))
    return Swatch(size, lambda i, j, w, h, p: tone(noise((i, j, 0), scale, seed) * .55 + rnd(seed, i // 2, j) * .45))


rot = speckled(28, 'rot', 2.4, (.3, 'k'), (.46, 'q'), (.62, 'o'), (.74, 'D'), (.8, 'g'), (.84, 'd'))
cut = speckled(22, 'cut', 2, (.28, 'G'), (.66, 'g'), (.84, 'L'), (.9, 'W'))
leaves = speckled(22, 'leaves', 2.2, (.3, 'o'), (.5, 'D'), (.66, 'd'), (.78, 'W'), (.84, 'R'), (.88, 'y'))
weeds = speckled(22, 'weeds', 2, (.3, 'o'), (.44, 'G'), (.62, 'g'), (.76, 'D'), (.84, 'b'))
earth = speckled(30, 'earth', 2.2, (.36, 'k'), (.66, 'q'), (.84, 'o'), (.92, 'D'))
clod = speckled(10, 'clod', 1.8, (.3, 'k'), (.62, 'o'), (.8, 'D'), (.9, 'g'))
shell = Swatch(8, lambda i, j, w, h, p: 's' if noise((i, j, 0), 2, 'egg') < .35 else 'H')
pink = Swatch(8, lambda i, j, w, h, p: 'r' if noise((i, j, 0), 1.6, 'worm') < .32 else 'b')


def board(seed, tone):
    """Old wood: split, silvered, green at the foot, a nail at both ends."""
    body, lit, low = (('d', 'W', 'D'), ('D', 'd', 'o'), ('N', 'S', 'o'))[tone]

    def paint(i, j, w, h, p):
        if h > 4 and j == 2 and i in (2, w - 3):
            return 'k'
        if p[2] < 12 and noise(p, 2.6, seed + 'moss') > .68:
            return 'g'
        v = noise((i / 6, j, 0), 1.3, seed)
        if noise((i / 9, j * 1.4, 3), 1.2, seed + 'split') > .8:
            return 'k'
        return lit if v > .68 else low if v < .32 else body
    return paint


def side(m, name, face, rows):
    """One wall of loose boards, each a little bowed; growing the wall across its plane bows them more."""
    s, along = (1 if face in 'SE' else -1), face in 'SN'
    at = {'S': Y1, 'N': Y0, 'E': X1, 'W': X0}[face]
    lo, hi = (X0 - 1, X1 + 1) if along else (Y0 - 1, Y1 + 1)
    spot = (lambda a, out, z: vec(a, at + s * out, z)) if along else (lambda a, out, z: vec(at + s * out, a, z))
    m.part(name, tuple(spot(C, 0, 20)), rest='main')
    out = spot(0, 1, 0) - spot(0, 0, 0)
    for k, (z, high, slip, tilt) in enumerate(rows):
        bow = 1.2 + .5 * math.sin((z - 4) / 28 * math.pi)
        ends = (lo + slip, C + slip, hi + slip)
        mid = (0, bow, 0)
        paint = board(f'{name}{k}', int(rnd(name, k, 'tone') * 3))
        for a, b, p, q, za, zb in ((ends[0], ends[1], mid[0], mid[1], -tilt, 0), (ends[1], ends[2], mid[1], mid[2], 0, tilt)):
            low, up = [spot(a, 1.4 + p, z + za), spot(b, 1.4 + q, z + zb)], [spot(b, 1.4 + q, z + zb + high), spot(a, 1.4 + p, z + za + high)]
            m.poly(low + up, paint, out)
            back = [v - out * 1.6 for v in (*low, *up)]
            m.poly([up[1], up[0], back[2], back[3]], paint, (0, 0, 1))
            m.poly([low[0], low[1], back[1], back[0]], plain('o'), (0, 0, -1))
            m.poly(back, plain('o'), -out)
        for a, b, zz in ((ends[0], -1, z - tilt), (ends[2], 1, z + tilt)):
            d = spot(1, 0, 0) - spot(0, 0, 0)
            m.poly([spot(a, 1.4, zz), spot(a, -.2, zz), spot(a, -.2, zz + high), spot(a, 1.4, zz + high)], plain('W'), d * b)


def box(m):
    m.part('posts', rest='main')
    for k, (x, y, high, dx, dy) in enumerate(((9, 9, 37, -.6, .4), (39, 9, 34, .8, 0), (39, 38, 36, .5, .6), (9, 38, 33.5, -.9, 0))):
        m.beam((x, y, -3), (x + dx, y + dy, high), 5, 2.5, post, up=(0, 1, 0), skip='')
        m.beam((x, y, -3), (x + dx, y + dy, high), 5, 2.5, post, up=(0, -1, 0), skip='')
    m.box(X0 + 2, Y0 + 2, 0, X1 - 2, Y1 - 2, 27, rot_wall, skip='TB')
    # ripe compost runs out at the foot of the front, where the lowest board is gone
    m.hull([vec(x, y, z) for x, y, z in ((10, 38, 0), (37, 38, 0), (13, 47, 0), (33, 47.4, 0), (22, 47.8, 0), (12, 39, 8), (35, 39, 8.4), (17, 43.4, 5), (30, 43, 5.4))], earth)
    for k, (x, y, z, r) in enumerate(((12, 46, 0, 1.8), (36.6, 45.4, 0, 1.6), (26, 46.6, 1.6, 1.6), (19, 44, 4.4, 1.5))):
        blob(m, (x, y, z), (r, r, r), clod, 5, turn=k * .3)
    blob(m, (30, 45.6, 2.2), (1.8, 1.5, 1.2), shell, 6, half=True)
    side(m, 'front', 'S', ((9.6, 6.2, .5, .3), (17, 7, -1, -.5), (25, 7, .6, .4)))
    side(m, 'back', 'N', ((1.6, 6.6, 0, -.3), (9.4, 6.4, 1, .4), (17, 7.2, -.6, 0), (25.2, 6.8, .4, -.4)))
    side(m, 'east', 'E', ((1.4, 6.8, .4, .2), (9.6, 6, -.8, -.4), (16.8, 7.2, .5, .5), (25, 6.6, 0, -.2)))
    side(m, 'west', 'W', ((1.6, 6.4, -.5, 0), (9.2, 6.8, .6, .4), (17.2, 6.6, 0, -.5), (25, 7.2, -.7, .3)))
    m.part('caps', (6, 33, 14), rest='main')  # mushrooms on the wet corner post
    for x, y, z, r in ((6.2, 36, 17, 2.8), (5.6, 31.4, 13, 3.4), (6.4, 35.4, 10.4, 2.2)):
        turned(m, (x, y, z), (-.5, 0, 1), [(-2.6, .8), (0, .9), (0, r), (1.2, r * .8), (2, r * .3)], 7, lambda i, j, w, h, p: 'W' if noise(p, 1.6, 'cap') > .4 else 'h', None, plain('h'))


def rot_wall(i, j, w, h, p):
    """What shows between the boards."""
    q = noise(p, 2.2, 'rotwall') * .6 + rnd('rotwall', i // 2, j) * .4
    return 'k' if q < .42 else 'q' if q < .56 else 'o' if q < .7 else 'g' if q < .74 else 'y' if q > .86 else 'D'


def heap(m):
    m.part('heap', (C, C, 25), rest='main')
    rows = []
    for z, r, seed in ((25, 15.6, 0), (31, 15.6, 1), (35.4, 12.4, 2), (38.4, 7.4, 3)):
        rows.append([vec(C + r * soft(math.cos(a)) * (1 + .1 * (rnd('hx', seed, k) - .5)), C - .4 + r * .96 * soft(math.sin(a)) * (1 + .1 * (rnd('hy', seed, k) - .5)), z + 2 * (rnd('hz', seed, k) - .5) * (seed > 0))
                     for k, a in enumerate(k * math.pi / 6 for k in range(12))])
    for s, (lo, hi) in enumerate(zip(rows, rows[1:])):
        for k in range(12):
            q = (k + 1) % 12
            out = (lo[k] + hi[q]) / 2 - vec(C, C, 22)
            paint = (cut, leaves, weeds)[int(rnd('patch', s, k // 2) * 3)]
            m.poly([lo[k], lo[q], hi[q]], paint, out)
            m.poly([lo[k], hi[q], hi[k]], paint, out)
    tip = vec(C - 1, C, 39.4)
    for k in range(12):
        m.poly([rows[3][k], rows[3][(k + 1) % 12], tip], leaves, (0, 0, 1))
    # kitchen scraps
    blob(m, (13, 34, 35), (3.2, 3, 3), Swatch(10, lambda i, j, w, h, p: 'q' if noise((i, j, 0), 2, 'bad') < .36 else 'r'), 7)
    blob(m, (36, 25, 34), (2.6, 2.6, 2.2), shell, 7, half=True, turn=.2)
    tube(m, [(10, 20, 35), (12, 17, 37.4), (16, 16, 37), (18, 18, 36)], [.8, 1.5, 1.4, .6], 5, Swatch(10, lambda i, j, w, h, p: 'W' if noise((i, j, 0), 2, 'peel') < .3 else 'y'))
    for k, (x, y, z, a) in enumerate(((33, 38, 33.6, .5), (10, 27, 35, 2.4), (28, 9, 34.6, -1.2))):
        d = vec(math.cos(a), math.sin(a), 0)
        m.strip([vec(x, y, z), vec(x, y, z + 2) + d * 4, vec(x, y, z - .4) + d * 8], (-d[1], d[0], 0), m.region(5, 8, lambda i, j, w, h, p: 'G' if i == 2 else ('L', 'W', 'g')[k] if (i + j) % 5 else 'g'), 5, [8, 4, 0])
    m.part('lump-0', (17, 17, 33), rest='main')  # grass cuttings
    blob(m, (17, 17, 32), (10, 9, 9.4), cut, 8, half=True)
    for k in range(6):
        a = k * 1.05 + .3
        root = vec(17 + 6 * math.cos(a), 17 + 5.4 * math.sin(a), 38)
        m.strip([root, root + vec(2.4 * math.cos(a), 2.4 * math.sin(a), 3), root + vec(5 * math.cos(a), 5 * math.sin(a), 2.4)], (-math.sin(a), math.cos(a), 0), m.region(2, 6, plain('L' if k % 2 else 'g')), 1.6, [6, 3, 0])
    m.part('lump-1', (29, 30, 33), rest='main')  # leaves and earth
    blob(m, (29.6, 30, 32), (9.6, 9, 7.6), leaves, 8, half=True, turn=.2)
    blob(m, (33, 33.4, 35.4), (2.4, 2.2, 2), shell, 6, half=True)
    blob(m, (25, 35, 35), (2, 2, 2), Swatch(8, plain('p')), 6)
    blob(m, (27.4, 36.4, 34), (1.8, 1.8, 1.8), Swatch(8, lambda i, j, w, h, p: 'p' if i % 4 else 'b'), 6)
    m.part('lump-2', (33, 16, 33), rest='main')  # pulled weeds
    blob(m, (33, 16, 32), (8, 8, 8.6), weeds, 8, half=True, turn=.8)
    for k in range(5):
        a = k * 1.3
        root = vec(33 + 4 * math.cos(a), 16 + 4 * math.sin(a), 37.4)
        m.strip([root, root + vec(3 * math.cos(a), 3 * math.sin(a), 3), root + vec(6 * math.cos(a), 6 * math.sin(a), .6)], (-math.sin(a), math.cos(a), 0), m.region(3, 7, lambda i, j, w, h, p: 'G' if i == 1 else 'g'), 3, [7, 3, 0])
    m.part('sprout', (18, 29.6, 36), 'heap', rest='main')
    tube(m, [(18, 29.6, 33), (17.6, 30, 38), (18.4, 30.6, 42.4)], [.8, .7, .6], 4, plain('L'), ends=False)
    for s in (-1, 1):
        m.strip([(18.4, 30.6, 42), (18.4 + s * 2.8, 31, 44), (18.4 + s * 6, 31.4, 42.8)], (0, 1, .2), m.region(4, 7, lambda i, j, w, h, p: 'g' if i == 2 else 'L'), 4, [7, 4, 0])
    m.part('fork', (31, 20, 34), rest='main')
    a, b = vec(30, 22, 33), vec(37, 11.4, 78)
    d = (b - a) / np.linalg.norm(b - a)
    turned(m, a + d * 6, d, [(0, 1.2), (float(np.linalg.norm(b - a)) - 6, 1.1)], 6, plank('fork', body='d', lit='W', low='D'))
    m.box(b[0] - 5, b[1] - 1.4, b[2] - 1, b[0] + 5, b[1] + 1.4, b[2] + 1.6, plank('grip', body='D', lit='d', low='o'), skip='')
    turned(m, a + d * 5, d, [(0, 1.7), (7, 1.5)], 6, iron, None, iron)
    m.box(a[0] - 4.6, a[1] - 2, 37.6, a[0] + 6, a[1] - .2, 39.2, steel, skip='')
    for x in (-4.4, -.6, 3, 5.4):
        m.box(a[0] + x - .6, a[1] - 1.8, 32, a[0] + x + .6, a[1] - .6, 38, steel, skip='TB')


def soft(v):
    """A square with round corners."""
    return math.copysign(abs(v) ** .72, v)


WORM = ((13, 36, 31), (14, 37.6, 35), (17, 39.8, 35.8), (22, 41, 34.2), (27, 40.6, 35.4), (30, 38.6, 36), (31, 35.4, 32))
HOME = (35, 40, 33.4)  # where the beetle sits


def creatures(m):
    for k in range(5):
        m.part(f'worm-{k}', (16, 38, 35))
        r = (1.7, 2, 2.1, 2, 1.5)[k]
        blob(m, (16, 38, 35), (r * 1.25, r, r), pink, 6)
    m.part('beetle', HOME, rest='main')
    x, y, z = HOME
    blob(m, (x + .6, y, z), (3, 2.1, 2.2), lambda i, j, w, h, p: 'k' if abs(p[1] - y) < .5 else 'w' if noise(p, 1.6, 'wing') > .55 else 'B', 7, half=True)
    blob(m, (x - 2.6, y, z), (1.3, 1.4, 1.4), plain('k'), 6, half=True)
    for s in (-1, 1):
        for a in (-1.4, .6, 2.4):
            m.beam((x + a, y + s * 1.6, z + .8), (x + a * 1.3, y + s * 3.4, z), .7, .5, plain('k'), skip='ends')
        m.beam((x - 3.4, y + s * .6, z + 1), (x - 5.4, y + s * 1.6, z + 2.2), .6, .4, plain('k'), skip='ends')
    for k in range(3):
        m.part(f'clod-{k}', (C, 30, 38))
        r = (2.6, 2, 2.3)[k]
        blob(m, (C, 30, 38), (r, r * .9, r), clod, 6, turn=k * .4)
        blob(m, (C + r * .7, 30.4, 38 + r * .4), (r * .5, r * .5, r * .5), clod, 5)


SIGH = 78


def motion(m):
    n = N
    f = np.arange(n)
    zero = lambda v: v - v[0]
    # one breath: in, held full, out all at once, and a last small one
    breath = curve(n, (0, 0, 's'), (24, .3, 's'), (34, .33, 's'), (62, 1, 's'), (SIGH - 4, 1.07, 's'), (SIGH + 10, .3, 'a'), (SIGH + 16, .24, 's'), (112, .42, 's'), (132, .1, 's'))
    slump = spring(breath, 1.5, .28)
    mutter = shake(n, 1.4, 'mutter', .05)
    m.move('heap', at=(0, 0, zero(2.6 * slump)), turn=(zero(1.6 * mutter * 20 * .2), zero(2.2 * spring(breath, .8, .2)), 0), size=(1 + zero(.035 * slump), 1 + zero(.035 * slump), 1 + zero(.3 * slump + mutter)))
    parts = ((7, .5, 2.4, (3, -4)), (2, .42, 3, (-4, 3)), (12, .55, 1.8, (2, 5)))
    for k, (wait, up, rise, tip) in enumerate(parts):
        own = spring(late(breath, wait), 1.5, .22) + .12 * shake(n, 1.1, f'own{k}')
        gas = bump(n, (30, 58, 104)[k], 9, 7) * .28  # each lump also swells once on its own
        v = own + gas
        m.move(f'lump-{k}', at=(0, 0, zero(rise * v)), turn=(zero(tip[0] * v), zero(tip[1] * v), 0), size=(1 + zero(.09 * v), 1 + zero(.09 * v), 1 + zero(up * v)))
    for k, (name, wait, out) in enumerate((('front', 1, 1.5), ('back', 6, 1.2), ('east', 3, 1.35), ('west', 9, 1.4))):
        push = spring(late(breath, wait), 2.6, .2)
        size = 1 + zero(out * push)
        m.move(name, at=(0, 0, zero(.4 * push)), size=(size, 1, 1) if name in ('east', 'west') else (1, size, 1))
    lag = spring(breath, .9, .12)
    m.move('fork', at=(0, 0, zero(4.4 * slump)), turn=(zero(5 * lag), zero(-6.5 * lag + 1.2 * shake(n, 1, 'fork')), 0))
    perk = spring(late(breath, 10), 1.3, .15)
    m.move('sprout', turn=(zero(-9 * perk + 5 * shake(n, .8, 'sprout')), zero(24 * perk), zero(16 * perk)), size=(1, 1, 1 + zero(.2 * perk)))
    m.move('caps', size=(1 + zero(.2 * late(breath, 16)), 1 + zero(.2 * late(breath, 16)), 1 + zero(.12 * late(breath, 20))))

    # the worm stretches its head forward, then draws the rest after it
    way = curve(n, (0, -.36, 'l'), (14, -.3, 's'), (28, .02, 's'), (34, .05, 's'), (46, .28, 's'), (53, .3, 's'), (66, .54, 's'), (74, .57, 's'), (90, .86, 's'), (97, .9, 's'), (110, 1.2, 's'), (120, 1.42, 's'), (152, -.36, 'h'))
    along = np.linspace(0, 1, len(WORM))
    path = np.array(WORM)
    for k in range(5):
        s = late_from(way, 3 * k) - .075 * k
        spot = np.array([np.interp(s, along, path[:, a]) for a in range(3)])
        heave = 1.5 * np.sin(s * 34 - k * .9) ** 2
        ahead = np.array([np.interp(s + .03, along, path[:, a]) - spot[a] for a in range(2)])
        shown = np.clip(np.minimum(s, 1 - s) * 14, 0, 1)
        m.move(f'worm-{k}', at=(spot[0] - 16, spot[1] - 38, spot[2] - 35 + heave * shown + slump), turn=(0, 0, -np.degrees(np.unwrap(np.arctan2(ahead[1], ahead[0] + 1e-6)))), size=(shown,) * 3)

    # the beetle runs in bursts along the top board and comes back
    x = curve(n, (0, 0, 'l'), (12, 0, 'l'), (18, -7, 'l'), (30, -7, 'l'), (37, -15, 'l'), (54, -15, 'l'), (58, -19, 'l'), (92, -19, 'l'), (102, -8, 'l'), (118, -8, 'l'), (126, 0, 'l'))
    face = curve(n, (0, 0, 's'), (20, 0, 's'), (25, 24, 's'), (29, 0, 's'), (40, 0, 's'), (45, -30, 's'), (52, 0, 's'), (80, 0, 's'), (90, 180, 's'), (104, 180, 's'), (109, 205, 's'), (115, 170, 's'), (126, 180, 's'), (140, 360, 's'), gain=360)
    run = np.abs(np.gradient(x))
    m.move('beetle', at=(x, zero(1.2 * late(breath, 1) * np.sin(math.pi * np.clip(-x / 25 + .25, 0, 1))), zero(.3 * np.sin(f * 2.4) * np.clip(run, 0, 1)) + zero(.4 * breath)),
           turn=(zero(5 * np.sin(f * 2.1) * np.clip(run, 0, 1)), 0, zero(face) + zero(7 * np.sin(f * 2.6) * np.clip(run, 0, 1))))

    # clods: over the edge, one bounce, gone into the earth
    for k, (start, a, b, c) in enumerate(((SIGH, (26, 37, 38.6), (28.6, 41.6, 34), (30, 45.4, 2.2)), (SIGH + 9, (37, 30, 37), (41.4, 28.4, 34), (44.8, 27.6, 2)), (40, (12, 33, 37.4), (11, 41.6, 34), (9.6, 44.8, 2.2)))):
        u = (f - start) % n
        a, b, c = np.array(a), np.array(b), np.array(c)
        roll, drop, hop = 15 + 3 * k, 8, 7
        s = np.clip(u / roll, 0, 1) ** 1.7
        spot = a[:, None] + (b - a)[:, None] * s
        spot[2] += 1.2 * np.abs(np.sin(s * 9)) * (1 - s)
        fell = np.clip((u - roll) / drop, 0, 1)
        spot += np.array([(c - b)[0] * fell, (c - b)[1] * fell, (c - b)[2] * fell ** 2])
        t = np.clip((u - roll - drop) / hop, 0, 1)
        spot[2] += 4 * 4.4 * t * (1 - t)
        end = roll + drop + hop
        size = np.interp(u, (0, 5, end + 14, end + 26), (.1, 1, 1, .02))
        turn = 90 * s + 260 * fell + 80 * t
        d = (c - a)[:2] / np.linalg.norm((c - a)[:2])
        m.move(f'clod-{k}', at=(spot[0] - C, spot[1] - 30, spot[2] - 38 - np.interp(u, (end + 10, end + 26), (0, 1.8))), turn=(turn * d[1], turn * d[0], 0), size=(size,) * 3, shown=u < end + 26)


def late_from(x, frames):
    """Later by some frames, but held at the start and the end: the way of the worm does not close."""
    return np.interp(np.arange(len(x)) - frames, np.arange(len(x)), x)


def prop_compost_box():
    m = Machine('prop-compost-box', (1, 1), 'work', N, still=66)
    box(m)
    heap(m)
    creatures(m)
    motion(m)
    m.mark('fx-steam', (C, C, 42), 'heap')
    return m


MODELS = [prop_compost_box]
