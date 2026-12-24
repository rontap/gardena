"""prop-mill: an eight-sided tower of lapped boards on a stone wall, its grinding floor open between the posts.

Working, it is weight and wind: a gust fills the cloths and bends the sails before anything turns, the sails gather
speed, the shaft hands it on to a millstone that comes along a beat late and runs on when the wind drops. Flour
sifts from the chute into a sack that swells and slumps. The wind drops, the sails hang back, and it starts again.
"""
import math

import numpy as np

from joinery import burlap, sack
from kit import Swatch, noise, plain, rnd, vec
from machinery import cog, dark, edged, iron, placed, plank, steel
from moving import Machine, blob, bump, curve, late, shake, spring, turned

N = 200
C = 48
HUB = (C, 88, 160)
REACH = 71  # from the hub to the tip of a sail
CURB = 151  # where the cap sits on the tower
SILL, FLOOR = 25, 67  # top of the stone wall, foot of the boards
BED = (48, 47)  # the millstones
LIP = (48, 79, 31)  # where the flour leaves the chute
PITCH = math.radians(9)

timber = plank('mill-timber', body='D', lit='d', low='o')
lath = plank('mill-lath', body='d', lit='W', low='D')
canvas = Swatch(20, lambda i, j, w, h, p: 's' if noise((i, j, 0), 3.4, 'canvas') < .16 else 'h' if noise((i, j, 0), 2, 'weave') < .36 else 'H')
patch = Swatch(20, lambda i, j, w, h, p: 'd' if (i + j) % 7 == 0 else 'W')
flour = Swatch(14, lambda i, j, w, h, p: 'h' if noise((i, j, 0), 2, 'flour') < .36 else 'H')
grain = Swatch(24, lambda i, j, w, h, p: 'W' if rnd('mill-grain', i // 2, j) > .74 else 'd' if rnd('mill-grain', i, j, 'gap') < .16 else 'y')
sacking = burlap('mill-sack', body='h', lit='H', low='s')


def rubble(i, j, w, h, p):
    """Field stones of every size, fitted dry, with moss near the ground."""
    along, up = math.atan2(p[1] - C, p[0] - C) * 40 if h > 9 or p[2] > 4 else p[0], p[2] if h > 9 or p[2] > 4 else p[1]
    a, b = math.floor(along / 9), math.floor(up / 7)
    near = sorted((math.hypot(along - (x + .5 + (rnd('sx', x, y) - .5) * .8) * 9, (up - (y + .5 + (rnd('sy', x, y) - .5) * .7) * 7) * 1.25), x, y)
                  for x in range(a - 1, a + 2) for y in range(b - 1, b + 2))
    if near[1][0] - near[0][0] < 1.1:
        return 'x'
    if p[2] < 9 and noise(p, 3, 'moss') > .72:
        return 'g'
    v = noise(p, 2.2, 'field') * .45 + rnd('tone', *near[0][1:]) * .55
    return 'S' if v > .6 else 'N' if v < .34 else 'n'


def lapped(k):
    """One course of boards: weathered paint, dark under the lap, a butt joint here and there."""
    def paint(i, j, w, h, p):
        side = round(math.atan2(p[1] - C, p[0] - C) / (math.pi / 4))
        if j >= h - 1:
            return 'm'
        if i == int(w * (.2 + .6 * rnd('butt', k, side))) and rnd('butt?', k, side) > .45:
            return 'm'
        v = noise((i / 5, j, k * 7 + side), 1.6, 'lap') * .7 + rnd('board', k, side) * .3
        if noise((p[0], p[1], p[2]), 7, 'worn') > .8:
            return 'W' if v > .4 else 'S'
        return 'H' if v > .58 else 's' if v < .3 else 'h'
    return paint


def corner(k, r, z, mid=(C, C)):
    a = (k + .5) * math.pi / 4
    return vec(mid[0] + r / math.cos(math.pi / 8) * math.cos(a), mid[1] + r / math.cos(math.pi / 8) * math.sin(a), z)


def wide(z):
    """The tower from its boards up: broad at the foot, drawn in quickly, then almost straight."""
    t = (z - FLOOR) / (CURB - FLOOR)
    return 37 - 20 * t + 4.6 * t * t


def base(m):
    m.part('walls', rest='body')
    for k in (0, 1, 3, 4, 5, 7):  # the wall is open to the south, and has a door to the north
        a, b = k - 1, k
        out, ins = [corner(a, 42, -4.8), corner(b, 42, -4.8), corner(b, 40, SILL - 2), corner(a, 40, SILL - 2)], [corner(q, 33, z) for q, z in ((a, 0), (b, 0), (b, SILL - 2), (a, SILL - 2))]
        mid = (corner(a, 1, 0) + corner(b, 1, 0)) / 2 - vec(C, C, 0)
        m.poly(out, rubble, mid)
        m.poly(ins, rubble, -mid)
        lo, hi = [corner(a, 41.4, SILL - 2), corner(b, 41.4, SILL - 2), corner(b, 32, SILL - 2), corner(a, 32, SILL - 2)], None
        hi = [q + vec(0, 0, 2.4) for q in lo]
        m.poly(hi, lath, (0, 0, 1), up=(corner(b, 1, 0) - corner(a, 1, 0)) @ np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]]))
        m.poly([lo[0], lo[1], hi[1], hi[0]], timber, mid)
        m.poly([lo[2], lo[3], hi[3], hi[2]], timber, -mid)
    for k, s in ((1, 1), (2, -1), (5, -1), (6, 1)):  # the ends of the wall beside the openings
        m.poly([corner(k, 42, -4.8), corner(k, 33, -4.8), corner(k, 33, SILL), corner(k, 40, SILL)], rubble, (-s if k < 3 else s, 0, 0))
    m.poly([corner(k, 40, 1) for k in range(8)], lambda i, j, w, h, p: 'x' if int(p[0]) % 12 == 0 or (int(p[1]) + int(p[0]) // 12 * 5) % 14 == 0 else 'H' if math.hypot(p[0] - 48, (p[1] - 80) * 1.4) < 9 + 5 * noise(p, 3, 'spilt') else 'N' if noise(p, 4, 'flag') < .4 else 'n', (0, 0, 1))
    m.box(31, 84, -4.8, 65, 93, 1.6, rubble)
    m.box(36, 2, -4.8, 60, 10, 3, rubble)
    # posts, ring beam, boarded north side
    for k in range(8):
        d = corner(k, 1, 0) - vec(C, C, 0)
        m.beam(corner(k, 37.4, 0 if k in (1, 2, 5, 6) else SILL), corner(k, 35, FLOOR), 5.4, 4, timber, up=d, skip='ends')
    for k in range(8):
        a, b = corner(k - 1, 37.4, FLOOR - 6), corner(k, 37.4, FLOOR - 6)
        m.beam(a, b, 4, 6, timber, skip='ends')
    for k in (5, 7):
        a, b = k - 1, k
        mid = (corner(a, 1, 0) + corner(b, 1, 0)) / 2 - vec(C, C, 0)
        wall = [corner(a, 36, SILL), corner(b, 36, SILL), corner(b, 34.5, FLOOR), corner(a, 34.5, FLOOR)]
        m.poly(wall, plank('mill-north', 6), mid)
        m.poly([q - unit3(mid) * 1.5 for q in wall], timber, -mid)
    door(m)
    for x, s in ((34, 1), (62, -1)):  # knees over the opening
        m.beam((x, 83, FLOOR - 18), (x + s * 9, 83.6, FLOOR - 3), 3, 3, lath, up=(-s, 0, .6), skip='ends')
    # the stand that carries the stones
    x, y = BED
    for a in (-13, 13):
        for b in (-12, 12):
            m.box(x + a - 3, y + b - 3, 1, x + a + 3, y + b + 3, 27, timber, skip='TB')
        m.box(x + a - 2, y - 9, 8, x + a + 2, y + 9, 12, lath)
    m.box(x - 17, y - 16, 25, x + 17, y + 16, 29, lath, skip='')
    turned(m, (x, y, 29), (0, 0, 1), [(0, 19.6), (7, 19.6)], 12, millstone(0), None, plain('H'))
    turned(m, (x, y, 30.6), (0, 0, 1), [(0, 20), (2.4, 20)], 12, iron, dark, iron)
    # the chute: a floor and two cheeks
    a, b = vec(x, y + 17, 37.4), vec(*LIP)
    m.beam(a, b, 9, 1.2, plank('mill-chute', 4, 'W', 'h', 'd'), skip='')
    for s in (-1, 1):
        m.beam(a + vec(s * 5, 0, -.4), b + vec(s * 5, 0, -.4), 1.6, 4.6, lath, skip='')
    m.beam((x, y + 27, 26), (x, y + 27.6, 33), 5, 2, timber, up=(0, 1, 0), skip='ends')
    # the hopper, on two posts from the wall
    hx = 25
    lo, hi = [(hx + a * 3, y + b * 4, 51) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(hx + a * 8 - 1, y + b * 11, 64) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k, out in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], plank('mill-hopper', 5), out)
        m.poly([vec(*v) + (vec(hx, y, v[2]) - vec(*v)) * .12 for v in (lo[k], lo[q], hi[q], hi[k])], plain('o'), -vec(*out))
    m.poly([vec(*v) - vec(0, 0, 2.5) + (vec(hx, y, 64) - vec(*v)) * .1 for v in hi], grain, (0, 0, 1))
    for b in (-11.6, 9.6):
        m.box(hx - 10, y + b, 61.6, hx + 8, y + b + 2, 64.6, lath, skip='')
    for b in (-9, 7):
        m.box(17, y + b, SILL, 19.4, y + b + 2, 62, timber, skip='TB')
    # two full sacks outside
    placed(m, lambda: sack(m, 7, 6.4, 21, sacking), (83, 83, 0))
    placed(m, lambda: sack(m, 6.6, 6, 18, sacking), (13, 84, 0))


def unit3(v):
    return v / np.linalg.norm(v)


def millstone(k):
    """Pale stone with the furrows of its dressing, and one chipped corner so that it is seen to turn."""
    x, y = BED

    def paint(i, j, w, h, p):
        a = (math.atan2(p[1] - y, p[0] - x) / (2 * math.pi)) % 1
        if h <= 12 and p[2] < 46.5:  # the edge
            if (a * 9 + .2 * rnd('dress', int(a * 9))) % 1 < .16:
                return 'x'
            return 'H' if .3 < a < .42 else 'S' if noise(p, 3, 'edge') > .3 else 'n'
        far = math.hypot(p[0] - x, p[1] - y)
        if far < 5:
            return 'k'
        if .02 < a < .12 and far > 11:
            return 'x'
        if (a * 9 + far * .035) % 1 < .17:
            return 'N'
        return 'H' if noise(p, 2.4, 'dusty') > .55 or .3 < a < .42 else 'S'
    return paint


def door(m):
    """Planks on two iron straps between the posts of the north side."""
    leaf = plank('mill-door', 6)
    m.box(33.4, 11.4, 1, 62.6, 13.6, 60, leaf, skip='BT')
    for z in (12, 44):
        m.box(35, 10.2, z, 57, 11.4, z + 3, edged(iron, 'O'), skip='S')
    m.box(36, 9.8, 28, 38.4, 11.4, 35, steel, skip='S')


def smock(m):
    m.part('smock', (C, C, FLOOR), rest='body')
    z, k = FLOOR, 0
    ring = lambda r, high, base, paint, under=None: turned(m, (C, C, base), (0, 0, 1), [(0, r), (high, r - .5)], 8, paint, under, plain('o'))
    turned(m, (C, C, FLOOR - 1), (0, 0, 1), [(0, wide(z) + 2.4), (3.4, wide(z) + 2.2)], 8, timber, plank('mill-ceiling', 6, 'o', 'D', 'k'), timber)
    while z < CURB - 4:
        high = min(7.4, CURB - z)
        if k in (4, 8):  # the two belts the drawing has
            turned(m, (C, C, z - .4), (0, 0, 1), [(0, wide(z) + 2), (3.2, wide(z) + 1.8)], 8, timber, plain('o'), timber)
            z += 3
        turned(m, (C, C, z), (0, 0, 1), [(0, wide(z) + 1.3), (high, wide(z + high) + .1)], 8, lapped(k), plain('m'))
        z += high
        k += 1
    for q in range(8):
        for a, b in ((FLOOR, 97), (97, 124), (124, CURB)):
            m.beam(corner(q, wide(a) + .4, a), corner(q, wide(b) + .4, b), 3.4, 1.8, timber, up=corner(q, 1, 0) - vec(C, C, 0), skip='under ends')
    turned(m, (C, C, CURB - 2), (0, 0, 1), [(0, wide(CURB) + 2.6), (4, wide(CURB) + 3.2)], 8, timber, plain('o'), timber)
    hatch(m, 1)
    hatch(m, -1)
    m.part('shutter', (C + wide(114) + 3.6, 0, 118.5), 'smock', rest='body')
    leaf(m, 1)


def hatch(m, s):
    """A square hole with a frame on the east (s 1) and the west side."""
    x, z = C + s * (wide(107) + 1.4), 104
    m.poly([vec(x, 41.5, z), vec(x, 54.5, z), vec(x - s * 1.6, 54.5, z + 13), vec(x - s * 1.6, 41.5, z + 13)], plain('k'), (s, 0, 0))
    for y0, y1, z0, z1 in ((39, 41.8, 102, 119), (54.2, 57, 102, 119), (41.8, 54.2, 102, 104.4), (41.8, 54.2, 116.6, 119)):
        m.box(min(x - s * 4, x + s * 1.6), y0, z0, max(x - s * 4, x + s * 1.6), y1, z1, lath, skip='')
    if s < 0:
        leaf(m, s)


def leaf(m, s):
    """A shutter hung from its upper edge, held a little open."""
    x = C + s * (wide(114) + 3.6)
    m.beam((x, C, 118.5), (x + s * 5, C, 103), 13, 1.4, plank('mill-shutter', 5), up=(s, 0, .3), skip='')
    m.beam((x + s * 2.6, C, 115.4), (x + s * 3.2, C, 113), 13.4, 1, iron, up=(s, 0, .3), skip='under')


def cap(m):
    """A boat turned over: red boards from stem to stern over a dark curb."""
    m.part('cap', (C, C, CURB), 'smock', rest='body')
    shape = ((-1, 0), (-.95, .36), (-.66, .76), (0, 1), (.66, .76), (.95, .36), (1, 0))
    hull = [(77, 19, 28), (66, 22.6, 34), (46, 23.4, 36), (31, 19, 29), (21, 12, 19)]
    rows = [[vec(C + a * w, y, CURB + 1.6 + b * h) for a, b in shape] for y, w, h in hull]

    def boards(k):
        def paint(i, j, w, h, p):
            if j % 5 == 4:
                return 'q'
            board = j // 5 + k * 5
            if (int(p[1]) + board * 11) % 23 == 0:
                return 'q'
            v = noise((p[1] / 5, j, board), 1.7, 'cap') * .65 + rnd('capboard', board, (int(p[1]) + board * 11) // 23) * .35
            return 'T' if v > .62 else 'Q' if v < .32 else 'R'
        return paint
    for lo, hi in zip(rows, rows[1:]):
        for k in range(6):
            pts = [lo[k], lo[k + 1], hi[k + 1], hi[k]]
            out = sum(pts) / 4 - vec(C, sum(p[1] for p in pts) / 4, CURB + 6)
            for tri in (pts[:3], [pts[0], pts[2], pts[3]]):
                m.poly(tri, boards(k), out, up=(0, 0, 1) if k not in (2, 3) else (0, 0, 1))
    gable = lambda i, j, w, h, p: 'q' if int(p[0]) % 6 == 0 else 'o' if math.hypot(p[0] - C, p[2] - HUB[2]) < 7 else 'T' if noise((p[0], p[2] / 5, 0), 1.6, 'gable') > .66 else 'Q' if noise((p[0], p[2] / 5, 0), 1.6, 'gable') < .3 else 'R'
    m.poly([q - vec(0, 2, 0) for q in rows[0]], gable, (0, 1, 0))
    m.poly(rows[-1], timber, (0, -1, 0))
    for a, b in zip(rows[0], rows[0][1:]):  # the barge board of the front
        m.beam(a + vec(0, 1, 0), b + vec(0, 1, 0), 3, 2.4, lath, up=(a + b) / 2 - vec(C, 78, CURB + 6), skip='ends')
    for lo, hi in zip(rows, rows[1:]):
        m.beam(lo[3] - vec(0, 0, .6), hi[3] - vec(0, 0, .6), 3.4, 2.2, timber, skip='ends under')
        for s in (0, 6):
            m.beam(lo[s] - vec(0, 0, 1.6), hi[s] - vec(0, 0, 1.6), 3, 3, timber, skip='ends')
    m.poly([rows[k][s] + vec(0, 0, -.4) for k, s in ((0, 0), (1, 0), (2, 0), (3, 0), (4, 0), (4, 6), (3, 6), (2, 6), (1, 6), (0, 6))], plain('o'), (0, 0, -1))
    m.box(C - 7, 70, 152, C + 7, 81, 155.6, timber, skip='')  # the beam the axle lies on
    m.box(C - 6.4, 74, 155.4, C + 6.4, 79.6, 158, edged(iron, 'O'), skip='')
    # the frame of the small wheel behind
    for s in (-1, 1):
        m.beam((C + s * 6, 27, 168), (C + s * 5, 8, 185), 2.6, 2.6, timber, skip='')
        m.beam((C + s * 6, 24, 157), (C + s * 5, 9.6, 182), 2, 2, lath, skip='ends')


FAN = (C, 8, 186)


def fantail(m):
    """The small wheel that turns the cap into the wind."""
    m.part('fantail', FAN, 'cap', rest='body')
    turned(m, (C - 7, FAN[1], FAN[2]), (1, 0, 0), [(0, 1.4), (14, 1.4)], 6, steel, steel, steel)
    turned(m, (C - 2, FAN[1], FAN[2]), (1, 0, 0), [(0, 2.8), (4, 2.8)], 6, dark, dark, dark)
    for k in range(6):
        a = k * math.pi / 3
        d, t = vec(0, math.cos(a), math.sin(a)), vec(0, -math.sin(a), math.cos(a))
        c = vec(*FAN)
        m.beam(c + d * 2, c + d * 7, 1.4, 1.4, lath, up=(1, 0, 0), skip='ends')
        slant = t * 3.2 + vec(1.9, 0, 0)
        pts = [c + d * 5 - slant * .8, c + d * 5 + slant * .8, c + d * 16 + slant * 1.7, c + d * 16 - slant * 1.7]
        face = lambda i, j, w, h, p: 'R' if math.hypot(p[1] - c[1], p[2] - c[2]) > 12.6 else 'H' if noise(p, 3, 'vane') > .4 else 'h'
        n = np.cross(pts[1] - pts[0], pts[2] - pts[0])
        m.poly(pts, face, n)
        m.poly(pts, face, -n)


def spot(k, r, c, b=0):
    """A point of sail k: r from the hub, c towards its following edge, b to the front of it."""
    a = k * math.pi / 2
    d, t = vec(math.sin(a), 0, math.cos(a)), vec(math.cos(a), 0, -math.sin(a))
    chord, front = -t * math.cos(PITCH) - vec(0, math.sin(PITCH), 0), -t * math.sin(PITCH) + vec(0, math.cos(PITCH), 0)
    return vec(*HUB) + d * r + chord * c + front * b


def sails(m):
    m.part('rotor', HUB, 'cap', rest='sails')
    x, y, z = HUB
    turned(m, (x, 68, z), (0, 1, 0), [(0, 4.4), (16, 4.4)], 8, timber)
    turned(m, (x, 79.8, z), (0, 1, 0), [(0, 5), (2, 5)], 8, iron, iron, iron)
    m.box(x - 7, 83, z - 7, x + 7, 91, z + 7, edged(plank('hub', body='D', lit='d', low='o'), 'o'), skip='')
    m.box(x - 7.6, 84.4, z - 7.6, x + 7.6, 86.2, z + 7.6, iron, skip='')
    m.box(x - 3.4, 91, z - 3.4, x + 3.4, 93, z + 3.4, edged(dark, 'i'), skip='N')
    for k in range(4):
        m.part(f'sail-{k}', HUB, 'rotor', rest='sails')
        front = spot(k, 0, 0, 1) - vec(*HUB)
        m.beam(spot(k, 5, 0, -1.4), spot(k, REACH - 1, 0, -1.4), 3.8, 3, timber, up=front, skip='')
        m.beam(spot(k, 17, -4.4, -.2), spot(k, REACH, -4.4, -.2), 5, 1.2, plank(f'lead{k}', body='h', lit='H', low='s'), up=front, skip='')
        for q, r in enumerate(np.linspace(18, REACH - 1.4, 8)):
            m.beam(spot(k, r, 0, .2), spot(k, r, 15.4, .2), 1.8, 1.3, lath, up=front, skip='ends')
        for c in (7.6, 15.2):
            m.beam(spot(k, 17, c, .9), spot(k, REACH - .4, c, .9), 1.5, 1.3, lath, up=front, skip='')
        m.part(f'cloth-{k}', spot(k, 45, 8, -.4), f'sail-{k}', rest='sails')
        cs, rs = (1.2, 5.6, 10.4, 15), (24 + rnd('reef', k) * 4, 39, 54, REACH - 2)
        belly = ((0, 0, 0, 0), (0, -2.4, -2.2, 0), (0, -2.6, -2.4, 0), (0, -.6, -.6, 0))
        net = [[spot(k, r, c, -.4 + b) for c, b in zip(cs, row)] for r, row in zip(rs, belly)]
        for a in range(3):
            for b in range(3):
                paint = patch if (k, a, b) == (1, 1, 1) else canvas
                p, q, r, s = net[a][b], net[a][b + 1], net[a + 1][b + 1], net[a + 1][b]
                for tri in ((p, q, r), (p, r, s)):
                    for out in (front, -front):
                        m.poly(list(tri), paint, out)


def stones(m):
    x, y = BED
    m.part('shaft', (x, y, 50), rest='body')
    m.box(x - 2.6, y - 2.6, 44, x + 2.6, y + 2.6, FLOOR, edged(timber, 'o'), skip='TB')
    cog(m, (x, y, 60.4), (0, 0, 1), 12.4, 3.4, 12, lath, wheel, tooth=2.4)
    turned(m, (x, y, 56.6), (0, 0, 1), [(0, 4), (2.4, 4)], 8, iron, iron, iron)
    m.part('stone', (x, y, 37), rest='body')
    turned(m, (x, y, 37.2), (0, 0, 1), [(0, 18), (9.8, 18)], 14, millstone(1), plain('x'), millstone(1))
    turned(m, (x, y, 41), (0, 0, 1), [(0, 18.5), (2, 18.5)], 14, iron, iron, iron)
    for a in (.9, 2.6, 4.9):  # irons to lift it by, at uneven places
        c, s = math.cos(a), math.sin(a)
        m.beam((x + 11 * c, y + 11 * s, 46.8), (x + 15 * c, y + 15 * s, 46.8), 2.4, 2, dark, skip='under')
    m.box(x - 6.4, y - 1.4, 46.6, x + 6.4, y + 1.4, 48.4, steel)
    m.part('shoe', (25, y, 52), rest='body')
    a, b = vec(23, y, 51), vec(41.6, y, 49.6)
    m.beam(a, b, 7, 1, lath, skip='')
    for s in (-1, 1):
        m.beam(a + vec(0, s * 3.6, 0), b + vec(0, s * 3.6, 0), 1.2, 3.4, lath, skip='')
    m.poly([a + vec(1, -3, 2), a + vec(1, 3, 2), b + vec(-1, 3, 1.4), b + vec(-1, -3, 1.4)], grain, (0, 0, 1))


def wheel(i, j, w, h, p):
    x, y = p[0] - BED[0], p[1] - BED[1]
    far = math.hypot(x, y)
    if far > 9.4 or far < 4 or min(abs(x), abs(y)) < 1.4:
        return 'W' if noise(p, 3, 'spur') > .6 else 'd'
    return 'o'


def filling(m):
    x, y, _ = LIP
    y += 2
    m.part('sack', (x, y, 1.6), rest='body')
    turned(m, (x, y, 1.6), (0, 0, 1), [(0, 5.6), (2.4, 7.4), (8, 7.8), (13.4, 6.6), (15.6, 7.2)], 9, sacking)
    turned(m, (x, y, 16.6), (0, 0, 1), [(0, 7.4), (1.8, 7.6), (2, 6)], 9, sacking, sacking)
    turned(m, (x, y, 14.6), (0, 0, 1), [(0, 6.6), (2.4, 3.4), (3.6, 0)], 9, flour)
    m.part('flour', (x, y, LIP[2] + .6))
    turned(m, (x, y - .6, 15.6), (0, 0, 1), [(0, 1.8), (3.4, 1), (9, .8), (LIP[2] - 14.6, 1.3)], 5, flour, None, flour)
    for k in range(17):  # a screw of crumbs: turning, it seems to fall
        a, r = k * 1.15, 1.5 + 1.1 * rnd('crumb', k)
        cx, cy, cz, q = x + r * math.cos(a), y - .6 + r * math.sin(a), 16 + k * .92, .6 + .5 * rnd('crumb-size', k)
        m.box(cx - q, cy - q, cz - q, cx + q, cy + q, cz + q, plain('H' if k % 3 else 'h'), skip='')
    for k, (a, b) in enumerate(((-5, 3), (5, 3), (0, 5))):
        m.part(f'puff-{k}', (x + a * .6, y + b * .6, 19))
        blob(m, (x + a * .6, y + b * .6, 19), (3.6, 3.2, 2.8), flour, 6, turn=k * .3)
        blob(m, (x + a * .6 + 2.4, y + b * .6 + .6, 20.4), (2.2, 2.2, 2), flour, 5)


def motion(m):
    n = N
    f = np.arange(n)
    zero = lambda v: v - v[0]
    # the wind: a lull, a gust that hits at once and wears off, a smaller one, the lull again
    gust = curve(n, (0, .2, 's'), (18, .04, 's'), (28, 1.2, 'a'), (38, .85, 's'), (58, .95, 's'), (84, .5, 's'), (96, .42, 's'), (105, .95, 'a'), (118, .6, 's'), (150, .3, 's'))
    speed = curve(n, (0, 26, 's'), (24, 14, 's'), (36, 40, 'a'), (66, 158, 's'), (84, 162, 's'), (102, 130, 's'), (118, 156, 's'), (150, 96, 's'), (182, 40, 's'))
    speed *= 720 / FULL(speed)
    turn = np.concatenate([[0], np.cumsum((speed + np.roll(speed, -1)) / 2)[:-1]]) / 25
    even = f / n * 720
    swing = turn - even
    m.move('rotor', turn=(0, turn, 0))
    pull = np.gradient(np.tile(speed, 3))[n:2 * n]  # how hard the sails are driven
    for k in range(4):
        at = np.radians(90 * k + turn)
        high = .85 + .4 * np.cos(at)
        lee = np.exp(-(((np.degrees(at) % 360) - 180) / 24) ** 2)  # in front of the tower the wind is weak
        force = spring(gust * high * (1 - .7 * lee), 2.1, .16)
        back = 4.6 * force
        sag = 1.5 * np.sin(at) - .34 * pull + 1.1 * shake(n, 3, f'sail{k}', 1) * gust
        axis = (-1, 0), (0, 1), (1, 0), (0, -1)
        a, b = axis[k]
        m.move(f'sail-{k}', turn=(zero(back) * a, zero(spring(sag, 2.6, .3)), zero(back) * b))
        slack = np.clip(1 - 1.3 * gust, 0, 1)
        fill = .55 + 1.25 * spring(gust * high * (1 - .8 * lee), 3.4, .2) + .34 * shake(n, 7, f'cloth{k}') * slack + .1 * shake(n, 9, f'flap{k}')
        fill += 1 - fill[0]
        m.move(f'cloth-{k}', at=(0, 0, 0), size=(1, np.clip(fill, .25, 2.3), 1))
    lean = spring(gust, 1.2, .1)
    rock = spring(gust, 1.7, .12)
    groan = shake(n, 8, 'groan', .16) * bump(n, 34, 10, 26) + .05 * shake(n, 6, 'tower')
    m.move('smock', turn=(zero(-.95 * lean + groan), zero(.5 * rock * np.sin(np.radians(turn)) + groan), zero(.5 * rock)))
    veer = spring(curve(n, (0, 0, 's'), (26, 0, 's'), (40, 3, 's'), (92, 2.4, 's'), (110, -1, 's'), (170, 0, 's')), 1.1, .3)
    m.move('cap', turn=(zero(-.5 * rock), 0, zero(veer)))
    m.move('fantail', turn=(zero(np.cumsum(spring(np.abs(np.gradient(veer)) * 90 + 9 * gust, 1, .7) * FAN_TURNS(gust, veer))), 0, 0))
    m.move('shutter', turn=(0, zero(-14 * spring(gust, 1.5, .1) + 3 * shake(n, 5, 'shutter') * gust), 0))

    # the shaft follows the sails closely, the stone a beat later; it runs on when they slow down
    shaft = even + spring(swing, 2.2, .5)
    stone = even + spring(late(swing, 5), .62, .42)
    rough = np.clip(np.gradient(np.concatenate([stone[-1:] - 720, stone, stone[:1] + 720]))[1:-1] / 4, 0, 1.8)
    m.move('shaft', turn=(0, 0, -zero(shaft + 1.4 * shake(n, 9, 'shaft') * (rough + .2))))
    tilt = np.radians(stone)
    m.move('stone', at=(0, 0, zero(.5 * rough * np.abs(np.sin(tilt * 1.5)))), turn=(zero(1.1 * np.sin(tilt)), zero(1.1 * np.cos(tilt)), -zero(stone + 1.2 * shake(n, 9, 'grit') * rough)))
    knock = np.abs(np.sin(np.radians(shaft) * 2)) ** 3
    m.move('shoe', at=(zero(-1.6 * knock), zero(.9 * shake(n, 8, 'shoe') * rough), 0), turn=(0, zero(5 * knock), zero(2.4 * shake(n, 7, 'shoe-z') * rough)))

    flow = np.clip((late(rough, 4) - .75) / .5, 0, 1)
    flow = flow * (1 - .75 * bump(n, 92, 5, 9))
    sift = 1 + .16 * shake(n, 9, 'sift')
    m.move('flour', at=(.5 * shake(n, 6, 'fx') * flow, 0, 0), turn=(0, 0, f / n * 360 * 22), size=((.35 + .65 * flow) * sift, (.35 + .65 * flow) * (2 - sift), np.clip(flow * 3, 0, 1)), shown=flow > .02)
    # the sack swells, is jolted down twice, and swells again
    full = curve(n, (0, .1, 's'), (52, 0, 's'), (98, 1, 'l'), (102, .3, 'd'), (146, 1.25, 'l'), (151, .28, 'd'))
    down = bump(n, 102, 3, 12) + bump(n, 151, 3, 14)
    jolt = spring(down, 4, .2)
    m.move('sack', turn=(0, zero(2.4 * jolt), 0), size=(1 + zero(.05 * full + .11 * jolt), 1 + zero(.05 * full + .11 * jolt), 1 + zero(.17 * full - .1 * jolt)))
    for k, (start, dx, dy, up) in enumerate(((100, -8, 3, 9), (149, 8, 2, 11), (152, -3, 5, 8))):
        u = ((f - start) % n) / 26
        on = u < 1
        far = 1 - (1 - np.clip(u, 0, 1)) ** 2
        size = np.interp(u, (0, .2, .5, 1), (.2, .9, 1.1, .02))
        m.move(f'puff-{k}', at=(dx * far, dy * far, up * far), turn=(0, 0, 40 * u * on), size=(size, size, size * .8), shown=on)


def FULL(speed):
    """Degrees in one loop at this speed."""
    return speed.sum() / 25


def FAN_TURNS(gust, veer):
    """What makes the small wheel turn whole rounds in one loop."""
    raw = spring(np.abs(np.gradient(veer)) * 90 + 9 * gust, 1, .7).sum()
    return 360 * round(raw / 360) / raw


def prop_mill():
    m = Machine('prop-mill', (2, 2), 'work', N, still=70, rest={'body': (0, 0, 0), 'sails': HUB})
    m.away = 6
    base(m)
    smock(m)
    cap(m)
    fantail(m)
    sails(m)
    stones(m)
    filling(m)
    motion(m)
    m.mark('fx-dust', (LIP[0], LIP[1] + 2, 18))
    return m


MODELS = [prop_mill]
