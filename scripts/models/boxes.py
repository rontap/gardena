"""prop-chest, prop-freezer and prop-postbox: the things a gardener opens that stand on one tile.

Chests and freezers stand in long rows, so both leave a margin at the sides and look finished from every side.
"""
import math

from kit import Model, noise, plain, rnd, vec
from machinery import dark, edged, iron, mottled, plank, steel
from moving import tube, turned

timber = plank('box-sill', body='D', lit='d', low='o')
lath = plank('box-lath')
band = edged(iron, 'O')

# Chest

CHEST = (4, 44, 10, 38, 22)  # x0, x1, y0, y1 and the height of the box


def dome(n, y0, y1, z0, z1, rise):
    """The end of the lid from the front edge over the top to the back: (y, z)."""
    mid, half = (y0 + y1) / 2, (y1 - y0) / 2
    arc = [(mid + half * math.cos(k * math.pi / n), z1 + rise * math.sin(k * math.pi / n)) for k in range(n + 1)]
    return [(y1, z0), *arc, (y0, z0)]


def sweep(m, x0, x1, line, paint, ends=None):
    """A closed outline (y, z), seen from its end, drawn out from x0 to x1. ends paints both ends."""
    mid = sum(vec(0, *p) for p in line) / len(line)
    for a, b in zip(line, line[1:]):
        m.poly([vec(x0, *a), vec(x1, *a), vec(x1, *b), vec(x0, *b)], paint, (vec(0, *a) + vec(0, *b)) / 2 - mid)
    if ends:
        for x, s in ((x0, -1), (x1, 1)):
            m.poly([vec(x, *p) for p in line], ends, (s, 0, 0))


def prop_chest():
    m = Model('prop-chest', (1, 1), sunk=.1).start('main')
    x0, x1, y0, y1, high = CHEST

    def side(i, j, w, h, p):
        """Three boards, the middle one darker."""
        row = j * 3 // h
        if j in (h // 3, 2 * h // 3):
            return 'o'
        v = noise((i / 5, j, row * 7 + w), 1.6, 'chest')
        return ('d' if v > .7 else 'o' if v < .22 else 'D') if row == 1 else 'W' if v > .72 else 'D' if v < .26 else 'd'
    for x in (9, 34):
        m.box(x, y0 + 1, -4.8, x + 5, y1 - 1, 3, timber, skip='B')
    m.box(x0, y0, 2, x1, y1, high, side, skip='')
    for x in (x0 - .8, x1 - 3.2):  # corner posts
        for y in (y0 - .8, y1 - 3.2):
            m.box(x, y, 1, x + 4, y + 4, high, timber, skip='')
    m.box(x0 + 1, y0 + 1, high, x1 - 1, y1 - 1, high + 1, plain('k'), skip='TB')  # the gap under the lid
    lid = dome(6, y0 - 1.6, y1 + 1.6, high + 1, high + 4, 10)
    sweep(m, x0 - 1.6, x1 + 1.6, lid, plank('dome', 6), lambda i, j, w, h, p: 'o' if j % 6 == 5 else 'd' if noise((i / 5, j, j // 6), 1.6, 'end') > .3 else 'D')
    m.poly([vec(x0 - 1.6, y0 - 1.6, high + 1), vec(x1 + 1.6, y0 - 1.6, high + 1), vec(x1 + 1.6, y1 + 1.6, high + 1), vec(x0 - 1.6, y1 + 1.6, high + 1)], timber, (0, 0, -1))
    m.box(x0 - 2, y1 + 1, high + .6, x1 + 2, y1 + 2.4, high + 4.4, timber, skip='')  # the rim of the lid
    m.box(x0 - 2, y0 - 2.4, high + .6, x1 + 2, y0 - 1, high + 4.4, timber, skip='')
    hoop = dome(6, y0 - 2.7, y1 + 2.7, high + .4, high + 4.2, 11)
    for x in (10, 34.6):
        sweep(m, x, x + 3.4, hoop, band, plain('O'))
        m.box(x, y1, 5, x + 3.4, y1 + 1, high - 1, band, skip='NT')
        m.box(x, y0 - 1.4, 13, x + 3.4, y0, high + 1, band, skip='S')  # hinge
        turned(m, (x - .8, y0 - 2, high + .6), (1, 0, 0), [(0, 1.5), (5, 1.5)], 6, iron, dark, dark)
    m.box(20, y1, 12, 28, y1 + 1.4, high, band, skip='N')  # the lock and its hasp
    m.box(21, y1 + 2.4, 17, 27, y1 + 3.6, high + 5, lath, skip='')
    m.box(22.6, y1 + 1.4, 14, 25.4, y1 + 3.8, 17.4, dark, skip='N')
    m.box(23.2, y1 + 3.6, 18.6, 24.8, y1 + 4.4, 20.6, plain('y'), skip='N')
    for x, s in ((x0, -1), (x1, 1)):  # rope handles
        for y in (18, 30):
            m.box(min(x, x + s * 1.8), y - 1.4, 14, max(x, x + s * 1.8), y + 1.4, 17.4, dark, skip='')
        tube(m, [(x + s * 1.4, 18, 15), (x + s * 2, 20.4, 11.6), (x + s * 2, 27.6, 11.6), (x + s * 1.4, 30, 15)], .9, 4, plain('W'), ends=False)
    return m


# Freezer


def prop_freezer():
    m = Model('prop-freezer', (1, 1), sunk=.1).start('main')
    x0, x1, y0, y1 = 4.4, 43.6, 10, 39
    m.box(x0 + 2, y0 + 1, -4.8, x1 - 2, y1 - 2, 4, plain('O'), skip='B')
    shell = mottled('e', 'h', 'i', 'shell', scale=6, low=.16, high=.86)

    def case(i, j, w, h, p):
        """Sheet steel, white with frost under the lid, a pressed panel on each side."""
        if j < 1 + 3.4 * noise((i, w, 0), 2.4, 'frost'):
            return 'H'
        if i in (3, w - 4) and 4 < j < h - 5 or j in (5, h - 6) and 3 <= i <= w - 4:
            return 'i'
        return shell(i, j, w, h, p)
    m.box(x0, y0, 3, x1, y1, 23, case, skip='')
    for x in (x0 - .5, x1 - 1.5):  # corner strips
        for y in (y0 - .5, y1 - 1.5):
            m.box(x, y, 2.4, x + 2, y + 2, 22, iron, skip='T')
    m.box(x0 + .6, y0 + .6, 23, x1 - .6, y1 - .6, 24.4, plain('k'), skip='TB')  # the seal
    a, b, c, d = 2.4, 45.6, 8, 41.4
    rim = lambda i, j, w, h, p: 'H' if j == 0 else 'i' if j == h - 1 else 'h' if noise((i, j, w), 3, 'rim') > .74 else 'e'
    m.box(a, c, 24.2, b, d, 29.4, rim, skip='T')
    lo = [vec(a, d, 29.4), vec(b, d, 29.4), vec(b, c, 29.4), vec(a, c, 29.4)]
    hi = [vec(a + 3, d - 3, 32), vec(b - 3, d - 3, 32), vec(b - 3, c + 3, 32), vec(a + 3, c + 3, 32)]
    for k, out in enumerate(((0, 1, 1), (1, 0, 1), (0, -1, 1), (-1, 0, 1))):
        q = (k + 1) % 4
        m.poly([lo[k], lo[q], hi[q], hi[k]], mottled('h', 'H', 's', 'slope', scale=4), out)

    def top(i, j, w, h, p):
        """A steel panel in a pale rim, frost in the corners."""
        far = min(i, w - 1 - i) + min(j, h - 1 - j)
        if far < 5 * noise((i, j, 0), 2.5, 'rime') + 2:
            return 'H'
        if i in (4, w - 5) and 4 <= j <= h - 5 or j in (4, h - 5) and 4 <= i <= w - 5:
            return 'm'
        return shell(i, j, w, h, p) if 4 < i < w - 5 and 4 < j < h - 5 else 'h'
    m.poly(hi, top, (0, 0, 1))
    for x in (14, 31):  # the bar the lid is lifted by
        m.box(x, d, 25.6, x + 3, d + 3, 28.4, dark, skip='N')
    m.box(11, d + 1.6, 26, 37, d + 4, 28.2, edged(steel, 'i'), skip='')
    for x in (9, 34.6):  # two blue lamps with a pale top
        m.box(x, y1, 14.6, x + 4.4, y1 + 1.4, 19, lambda i, j, w, h, p: 'H' if j < 2 else 'w', skip='N')
        m.box(x - .8, y1, 19, x + 5.2, y1 + 2, 20, iron, skip='N')
    m.box(18.6, y1, 13.4, 29.4, y1 + .8, 18.6, lambda i, j, w, h, p: 'i' if i in (0, w - 1) or j in (0, h - 1) else 'H' if (i + j) % 4 == 1 and 0 < j < h - 1 else 'B', skip='N')  # maker's plate
    for k in range(3):  # air slots along the foot
        z = 5 + k * 2.4
        m.poly([vec(8, y1 + 1.4, z), vec(40, y1 + 1.4, z), vec(40, y1 + .1, z + 2), vec(8, y1 + .1, z + 2)], iron, (0, 1, .6))
        m.poly([vec(8, y1 + 1.4, z), vec(40, y1 + 1.4, z), vec(40, y1 + .1, z), vec(8, y1 + .1, z)], plain('k'), (0, 0, -1))
    # back: the cooling pipe in long bends, and the hinges
    rows = [6.4 + 3.4 * k for k in range(5)]
    for k, z in enumerate(rows):
        m.beam((9, y0 - 1.2, z), (39, y0 - 1.2, z), 1.4, 1.4, dark, skip='ends')
        if k:
            x = 38.4 if k % 2 else 9.6
            m.box(x - .7, y0 - 1.9, z - 3.4, x + .7, y0 - .5, z + 1.4, dark, skip='')
    for x in (14, 24, 34):
        m.box(x - .6, y0 - 2.2, 5, x + .6, y0, 22, iron, skip='S')
    for x in (10, 34):
        turned(m, (x, c - .4, 24.4), (1, 0, 0), [(0, 1.5), (4, 1.5)], 6, iron, dark, dark)
    return m


# Postbox

HUB = (36.6, 24, 57)  # where the flag turns
STALK = 27


def flag(m, up):
    x, y, z = HUB
    s = 1 if up else -1
    m.beam((x - .4, y, z - 2 * s), (x - .4, y, z + STALK * s), 2, 2.2, steel, up=(1, 0, 0), skip='')
    body, lit, low = ('w', 'H', 'B') if up else ('r', 'b', 'R')
    tin = lambda i, j, w, h, p: lit if j == 0 or i == 0 and j < h - 1 else low if j == h - 1 or i == w - 1 else body
    lo, hi = sorted((z + (STALK - 9.6) * s, z + STALK * s))
    m.box(x + .4, y - 1.6, lo, 47.4, y + 1.6, hi, tin, skip='')


def tuft(m, x, y, seed, n=7, r=8, high=8):
    """A few blades of grass round the foot of a post."""
    leaf = m.region(2, high, lambda i, j, w, h, p: 'L' if j < 2 else 'g' if j < 5 else 'G')
    for k in range(n):
        a = (k + rnd(seed, k) * .7) * 2 * math.pi / n
        q, tall = r * (.72 + .4 * rnd(seed, k, 'r')), high * (.55 + .45 * rnd(seed, k, 'h'))
        foot = vec(x + q * math.cos(a), y + q * math.sin(a), -.6)
        bend = vec(math.cos(a), math.sin(a), 0) * 2.4
        m.strip([foot, foot + bend * .3 + vec(0, 0, tall * .6), foot + bend + vec(0, 0, tall)], (-math.sin(a), math.cos(a), 0), leaf, 2, [high, high // 2, 0])


def postbox(m):
    post = plank('post', body='d', lit='W', low='D')
    m.box(15.4, 19.4, -4.8, 24.6, 28.6, 42, post, skip='TB')
    for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)):  # stones that hold the post
        q = rnd('stone', a, b)
        x, y = 20 + a * 6.4, 24 + b * 6.4
        m.hull([(x + u * (3.6 + q), y + v * (2.6 + q), z) for u, v, z in ((-1, -1, -2), (1, -1, -2), (1, 1, -2), (-1, 1, -2), (-.6, -.6, 2.6 + q), (.7, -.5, 2.2), (.5, .7, 2.8), (-.7, .5, 2.2))], mottled('n', 'S', 'N', 'cobble', scale=2))
    for a, b in (((20, 18.6, 28), (20, 11, 41)), ((20, 29.4, 28), (20, 37, 41)), ((14.6, 24, 30), (6.6, 24, 41)), ((25.4, 24, 30), (33.4, 24, 41))):
        m.beam(a, b, 3.4, 3.4, timber, up=(0, 0, 1), skip='ends')
    m.box(4, 10.4, 41, 36, 37.6, 44, lath, skip='')
    # the box
    x0, x1, y0, y1, z0, z1 = 5, 35, 12, 36, 44, 66
    sheet = mottled('e', 'h', 'i', 'tin', scale=4, low=.2, high=.8)
    front = lambda i, j, w, h, p: 'h' if i == 0 else 'i' if i == w - 1 or j == h - 1 else sheet(i, j, w, h, p)
    seam = lambda i, j, w, h, p: ('h' if (i + j) % 4 == 1 else 'i') if i in (1, w - 2) or j == h - 2 else sheet(i, j, w, h, p)
    m.box(x0, y0, z0, x1, y1, z1, {'*': seam, 'S': front}, skip='TB')
    arch = [(3.4, 64.6), (3.4, 66.6), (8, 70.4), (14.6, 72.6), (25.4, 72.6), (32, 70.4), (36.6, 66.6), (36.6, 64.6)]
    a, b = y0 - 1.6, y1 + 2
    for (u, v), (s, t) in zip(arch, arch[1:]):
        m.poly([vec(u, a, v), vec(u, b, v), vec(s, b, t), vec(s, a, t)], mottled('i', 'e', 'O', 'hood', low=.3, high=.7), ((u + s) / 2 - 20, 0, (v + t) / 2 - 62))
    for y, s in ((a, -1), (b, 1)):
        m.poly([vec(u, y, v) for u, v in arch], lambda i, j, w, h, p: 'e' if j < 2 else 'i', (0, s, 0))
    m.poly([vec(3.4, a, 64.6), vec(36.6, a, 64.6), vec(36.6, b, 64.6), vec(3.4, b, 64.6)], plain('O'), (0, 0, -1))
    # the door, hinged on the left, with a slot for letters
    m.box(8, y1, 46, 31, y1 + 1, 63, edged(steel, 'i'), skip='N')
    m.box(9.6, y1 + 1, 47.4, 29.4, y1 + 2, 61.6, lambda i, j, w, h, p: 'O' if j == h - 1 or i == w - 1 else 'e' if j == 0 or i == 0 else dark(i, j, w, h, p) if noise((i, j, 0), 2, 'leaf') > .8 else 'i', skip='N')
    m.box(12, y1 + 2, 56, 24, y1 + 2.6, 59.4, plain('k'), skip='N')
    m.box(11.4, y1 + 2, 58.4, 24.6, y1 + 3.6, 60, steel, skip='N')
    for z in (48.6, 57):
        turned(m, (8.6, y1 + 1.6, z), (0, 0, 1), [(0, 1.2), (3.4, 1.2)], 6, dark, dark, dark)
    turned(m, (26.4, y1 + 2, 52.4), (0, 1, 0), [(0, 1.4), (1.4, 1.4), (1.6, 2.4), (3.2, 1.8)], 6, plain('h'), None, plain('H'))
    turned(m, (x1, HUB[1], HUB[2]), (1, 0, 0), [(0, 2.8), (1.6, 2.8)], 8, iron, None, steel)
    tuft(m, 20, 24, 'postbox')


def prop_postbox():
    m = Model('prop-postbox', (1, 1), sunk=.1)
    for node in ('off', 'on'):
        m.start(node)
        postbox(m)
        flag(m, node == 'on')
    return m


MODELS = [prop_chest, prop_freezer, prop_postbox]
