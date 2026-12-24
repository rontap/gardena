"""prop-produce-warehouse: a painted board store with a sliding door, a price board and fruit out in crates.

The drawing's long wooden box on the red roof is the ridge vent, its steel bar the awning over the door, its
apple the sign on the awning, its two brown shutters the louvres. Heights are stretched for a door the
gardener fits through.
"""
import math

from joinery import APPLE, APRICOT, PEAR, boards, burlap, crate, heap, ladder, louvre, put, sack
from kit import Model, noise, plain, vec
from machinery import dark, edged, iron, mottled, plank, steel
from moving import turned

X0, X1, Y0, Y1 = 4, 92, 12, 74  # outer faces of the walls
SILL, WALL = 9, 118
MID = (Y0 + Y1) / 2
OUT = 7  # the eaves in front and behind
PITCH = 18 / 31  # rise of the roof per pixel towards the ridge
VENT = (13, 83, 10)  # the ridge vent: x0, x1, half its depth

timber = plank('sill', body='D', lit='d', low='o')
wall = {s: boards('wall' + s, 12, wear=.76) for s in 'NESW'}
stone = mottled('n', 'S', 'N', 'pad', scale=3)
rail_iron, bright = edged(iron, 'O'), edged(steel, 'i')


def sheet(i, j, w, h, p):
    """Red painted sheet metal, paler along the lower edge."""
    v = noise((i, j / 3, 0), 5, 'sheet') * .65 + noise((i, j, 0), 2, 'fine') * .35
    if v > .8 or j > h - 4 and v > .63:
        return 'T'
    return 'Q' if v < .3 else 'R'


def roof_z(y):
    return WALL + (31 - abs(y - MID)) * PITCH


def shell(m):
    for x0, x1 in ((X0 - 1, X0 + 13), (X1 - 13, X1 + 1), (30, 42), (56, 68)):
        for y0, y1 in ((Y0 - 1, Y0 + 11), (Y1 - 11, Y1 + 1)):
            m.box(x0, y0, -4.8, x1, y1, 3, stone)
    m.box(X0 - .5, Y0 - .5, 1, X1 + .5, Y1 + .5, SILL, timber, skip='B')
    m.box(X0, Y0, SILL, X1, Y1, WALL, wall, skip='TB')
    for x, side in ((X0, -1), (X1, 1)):  # the gables
        m.poly([vec(x, Y0, WALL), vec(x, Y1, WALL), vec(x, MID, WALL + 18)], wall['E'], (side, 0, 0))
    strip = plank('batten')
    for x in range(16, 90, 12):  # battens over the joints
        m.box(x - 1, Y0 - 1.5, SILL, x + 1, Y0, WALL, strip, skip='STB')
        m.box(x - 1, Y1, 96 if 26 < x < 72 else SILL, x + 1, Y1 + 1.5, WALL, strip, skip='NTB')
    for y in range(Y0 + 12, Y1 - 5, 12):
        for x0, x1, skip in ((X0 - 1.5, X0, 'ETB'), (X1, X1 + 1.5, 'WTB')):
            m.box(x0, y - 1, SILL, x1, y + 1, roof_z(y) - 1, strip, skip=skip)
    for x0, x1 in ((X0 - 1.8, X0 + 3), (X1 - 3, X1 + 1.8)):
        for y0, y1 in ((Y0 - 1.8, Y0 + 3), (Y1 - 3, Y1 + 1.8)):
            m.box(x0, y0, SILL, x1, y1, WALL, timber, skip='TB')


def roof(m):
    a, b = .5, 95.5
    lo, hi, top = Y0 - OUT, Y1 + OUT, roof_z(MID)
    edge = roof_z(lo)
    for y, s in ((lo, -1), (hi, 1)):
        m.poly([vec(a, y, edge + 2), vec(b, y, edge + 2), vec(b, MID, top + 2), vec(a, MID, top + 2)], sheet, (0, s, 1))
        m.poly([vec(a, y, edge), vec(b, y, edge), vec(b, MID, top), vec(a, MID, top)], plank('soffit', 8, body='D', lit='d', low='o'), (0, -s, -1))
        m.poly([vec(a, y, edge), vec(b, y, edge), vec(b, y, edge + 2), vec(a, y, edge + 2)], plank('eave'), (0, s, 0))
        for k in range(9):  # standing seams
            x = a + 1.5 + k * 11.5
            m.beam((x, y, edge + 2), (x, MID + s * VENT[2], roof_z(MID + VENT[2]) + 2), 1.4, 1.8, plain('T'), skip='under')
        for x, out in ((a, -1), (b, 1)):  # barge boards
            m.poly([vec(x, y, edge - 3), vec(x, y, edge + 2.6), vec(x, MID, top + 2.6), vec(x, MID, top - 3)], plank('barge'), (out, 0, 0))
            m.poly([vec(x - out * 2, y, edge - 3), vec(x - out * 2, y, edge), vec(x - out * 2, MID, top), vec(x - out * 2, MID, top - 3)], plain('D'), (-out, 0, 0))
        m.box(a, min(y, y + 2.4 * s), edge - 3, b, max(y, y + 2.4 * s), edge, bright, skip='')  # gutter
        x, wy = (86, Y0 - 3) if s < 0 else (6, Y1 + 3)
        m.beam((x + 1.4, y + s, edge - 3), (x + 1.4, wy, edge - 11), 3, 2.4, steel, up=(1, 0, 0), skip='ends')
        m.box(x, wy - 1.5, 3, x + 3, wy + 1.5, edge - 9, steel, skip='B')
        for z in (30, 82):
            m.box(x - .8, wy - 2, z, x + 3.8, wy + 2, z + 2, iron, skip='')


def ridge(m):
    """The vent along the ridge: louvres on both long sides under its own small roof."""
    x0, x1, r = VENT
    z = roof_z(MID + r)
    top = z + 15
    slats = lambda i, j, w, h, p: 'o' if j % 4 == 3 else 'W' if j % 4 == 0 else 'd' if noise((i / 5, j, 0), 1.6, 'vent') > .3 else 'D'
    m.box(x0, MID - r, z, x1, MID + r, top, {'*': slats, 'E': plank('end', 5), 'W': plank('end', 5)}, skip='TB')
    for k in range(6):
        x = x0 + k * (x1 - x0 - 3) / 5
        for y0, y1 in ((MID - r - 1, MID - r), (MID + r, MID + r + 1)):
            m.box(x, y0, z, x + 3, y1, top, timber, skip='TB')
    a, b, q = x0 - 3.5, x1 + 3.5, r + 4
    for s in (-1, 1):
        y = MID + s * q
        m.poly([vec(a, y, top), vec(b, y, top), vec(b, MID, top + 6), vec(a, MID, top + 6)], plank('cap', 7), (0, s, 1))
        m.poly([vec(a, y, top - 2.4), vec(b, y, top - 2.4), vec(b, y, top), vec(a, y, top)], timber, (0, s, 0))
    m.poly([vec(a, MID - q, top - 2.4), vec(b, MID - q, top - 2.4), vec(b, MID + q, top - 2.4), vec(a, MID + q, top - 2.4)], plain('o'), (0, 0, -1))
    for x, out in ((a, -1), (b, 1)):
        m.poly([vec(x, MID - q, top - 2.4), vec(x, MID + q, top - 2.4), vec(x, MID + q, top), vec(x, MID, top + 6), vec(x, MID - q, top)], timber, (out, 0, 0))


def door(m):
    y = Y1 + 1
    m.poly([vec(27, Y1 + .6, 3), vec(73, Y1 + .6, 3), vec(73, Y1 + .6, 93), vec(27, Y1 + .6, 93)], lambda i, j, w, h, p: 'k' if h - j > 14 + 5 * noise((i, 0, 0), 6, 'in') else 'x', (0, 1, 0))
    for x in (23, 73):
        m.box(x, Y1, 1, x + 4, Y1 + 2.4, 96, timber, skip='NB')
    m.box(24, Y1, 0, 76, Y1 + 5, 3, stone, skip='N')
    leaf, lit = plank('leaf', 5, body='D', lit='d', low='o'), plank('ledger')
    for x0, x1, turn in ((27, 47, 1), (53, 73, -1)):  # the right leaf stands a little open
        m.box(x0, y, 4, x1, y + 2, 91, leaf, skip='N')
        for z in (8, 44, 80):
            m.box(x0 + .5, y + 2, z, x1 - .5, y + 3.2, z + 6, lit, skip='N')
        for z in (14, 50):
            a, b = (x0 + 2, x1 - 3) if turn > 0 else (x1 - 2, x0 + 3)
            m.beam((a, y + 2, z), (b, y + 2, z + 30), 4, 1, lit, up=(0, 1, 0), skip='under')
        h = x1 - 4 if turn > 0 else x0 + 1
        m.box(h, y + 3, 40, h + 3, y + 5.5, 54, plain('h'), skip='')
        for x in (x0 + 4, x1 - 6):  # hangers and rollers on the track
            m.box(x - 1, y + 2, 82, x + 3, y + 3.6, 95, iron, skip='N')
            turned(m, (x + 1, y + 1.6, 96), (0, 1, 0), [(0, 3), (2.6, 3)], 8, dark, None, dark)
    m.box(23, y, 91.5, 77, y + 1.6, 94, bright, skip='')


def awning(m):
    """Corrugated steel on a frame, hung from the wall by two rods, with the sign on its front edge."""
    x0, x1, y0, y1, z0, z1 = 22, 78, Y1 + 1.6, 94, 103, 97
    zinc = lambda i, j, w, h, p: 'heei'[i % 4] if noise((i, j, 0), 4, 'zinc') > .25 else 'eeii'[i % 4]
    for lift, s in ((0, 1), (-.8, -1)):
        m.poly([vec(x0, y0, z0 + lift), vec(x1, y0, z0 + lift), vec(x1, y1, z1 + lift), vec(x0, y1, z1 + lift)], zinc, (0, .3 * s, s))
    m.box(x0, y1 - 2, z1 - 3, x1, y1, z1 + .4, bright, skip='')
    for x in (x0 + 2, x1 - 2.5):
        m.beam((x, y0, z0 - 4), (x, y1 - 2, z1 - 3.4), 2.4, 2.4, iron, skip='ends')
        m.beam((x, y1 - 1.4, z1), (x, y0 - .4, 112), 1.2, 1.2, iron, up=(1, 0, 0))
    a, b, z, y = 33, 67, z1 + .4, 90.4
    m.box(a, y, z, b, y + 2.2, z + 24, plank('sign', 8), skip='')
    for u0, v0, u1, v1 in ((a, z, b, z + 2), (a, z + 22, b, z + 24), (a, z + 2, a + 2, z + 22), (b - 2, z + 2, b, z + 22)):
        m.box(u0, y + 2.2, v0, u1, y + 3.4, v1, timber, skip='N')
    mid, up = (a + b) / 2, z + 10.6
    fruit = lambda i, j, w, h, p: 'y' if (p[0] - mid + 3.4) ** 2 + (p[2] - up - 3.2) ** 2 < 4.2 else 'R' if (p[0] - mid) - (p[2] - up) > 7 else 'r'
    turned(m, (mid, y + 2, up), (0, 1, 0), [(0, 7.6), (1.6, 7.6), (2.9, 5)], 12, fruit, None, fruit)
    m.box(mid - .8, y + 2.2, up + 5.6, mid + .8, y + 3.6, up + 10, plain('o'), skip='N')
    m.hull([(mid + u, v, up + w) for u, w in ((1, 7), (3, 9.4), (7, 9.6), (5, 7.2)) for v in (y + 2.2, y + 3.4)], plain('g'))
    for x in (a + 5, b - 5):
        m.beam((x, y, z + 18), (x, y - 9, z + 1), 1.6, 1.6, timber, up=(1, 0, 0))


def dial(i, j, w, h, p):
    x, z = i + .5 - w / 2, h / 2 - j - .5
    far, a = math.hypot(x, z), math.degrees(math.atan2(z, x))
    if far > 6.6:
        return 'i'
    if abs(x * .8 - z * .6) < .8 and -1 < x * .6 + z * .8 < 5.6:
        return 'r'
    return 'k' if far < 1.2 or far > 4.9 and a % 45 < 12 else 'H'


def display(m):
    """Crates of fruit left of the door, a scale right of it."""
    put(m, lambda: (crate(m, 18, 9, 17), heap(m, 15, 6, 14, 2.6, PEAR, 'low')), (13.6, 89.8, 0))
    put(m, lambda: crate(m, 18, 8, 28), (13.6, 81, 0))
    put(m, lambda: (crate(m, 19, 12, 10), heap(m, 16, 9.4, 7.8, 2.7, APPLE, 'high')), (13.6, 83.6, 30), (16, 0, 0))
    m.box(75, 78, -2, 92, 95, 4, rail_iron)
    m.box(76.5, 83.5, 4, 90.5, 94, 5.4, bright)
    m.box(81.5, 78.4, 4, 85.5, 81.6, 44, rail_iron, skip='B')
    turned(m, (83.5, 78, 50), (0, 1, 0), [(0, 7), (1, 8), (4.4, 8)], 12, iron, dark, dial)
    put(m, lambda: (crate(m, 13, 9.6, 11), heap(m, 10, 7.6, 8.6, 2.3, APRICOT, 'scale')), (83.5, 88.6, 5.4))


ICONS = (['..g.', 'rrrr', 'rbrr', '.rr.'], ['g...', 'yy..', '.yy.', '..yy'], ['.g..', 'pppp', 'pbpp', '.pp.'])


def chalk(i, j, w, h, p):
    """One line per fruit: its picture and its tally."""
    row, y = divmod(j - 6, 9)
    if 0 <= row < 3 and 3 <= i < 7 and y < 4 and ICONS[row][y][i - 3] != '.':
        return ICONS[row][y][i - 3]
    if j == 2 and 6 < i < w - 7 or 0 <= row < 3 and y < 5 and 11 <= i < 11 + (13, 5, 9)[row] and i % 2:
        return 'H'
    return 'i' if noise((i, j, 0), 4, 'dust') > .68 else 'O'


def prices(m):
    m.box(-14, 0, 0, 14, 1.4, 34, {'*': timber, 'S': chalk}, skip='N')
    for a, b, lo, hi in ((-15.5, -13.5, -1.5, 35.5), (13.5, 15.5, -1.5, 35.5), (-13.5, 13.5, -1.5, .5), (-13.5, 13.5, 33.5, 35.5)):
        m.box(a, 0, lo, b, 2.6, hi, plank('slate'), skip='N')


def pallet(m):
    for x in (-15, -1.5, 12):
        m.box(x, 0, 0, x + 3, 2.4, 36, timber, skip='')
    for k in range(5):
        m.box(-15.5, 2.4, 1 + k * 7.4, 15.5, 3.4, 6 + k * 7.4, plank('pallet', body='W', lit='h', low='d'), skip='')


def sides(m):
    vent = lambda: louvre(m, 13, 22, 5)
    for x in (13, 84):
        put(m, vent, (x, Y1 + 1, 70))
    for x in (28, 68):
        put(m, vent, (x, Y0 - 1, 76), (0, 0, 180))
    for x, turn in ((X1 + .6, 90), (X0 - .6, -90)):  # in the gables
        put(m, lambda: louvre(m, 16, 13, 3), (x, MID, WALL - 9), (0, 0, turn))
    put(m, lambda: prices(m), (X1 + .6, MID + 3, 50), (0, 0, 90))
    for y in (22, 58):  # a ladder on two hooks along the west wall
        m.box(X0 - 3.5, y, 52.4, X0, y + 2, 54.4, iron, skip='')
    put(m, lambda: ladder(m, 11, 50, 9), (X0 - 1, MID - 25, 60), (0, 90, -90))
    put(m, lambda: pallet(m), (28, 1.4 + 5, 0), (-6, 0, 180))
    for k, x in enumerate((57, 71)):
        put(m, lambda: sack(m, 6.6, 4.2, 21 - 2 * k, burlap('sack%d' % k)), (x, 5.6, 0), (0, 0, 6 - 12 * k))


def prop_produce_warehouse():
    m = Model('prop-produce-warehouse', (2, 2), sunk=.1).start('main')
    for part in (shell, roof, ridge, door, awning, display, sides):
        part(m)
    return m


MODELS = [prop_produce_warehouse]
