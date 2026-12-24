"""prop-tractor and prop-quad, made to be seen from the driver's seat as well as from the farm.

Tractor: an old row-crop machine, short and tall. Red sheet metal over an open engine, ribbed rear wheels under
red fenders, a leather seat, the exhaust pipe beside the engine so that the view over the hood stays clear.
Quad: low and wide on four balloon tyres, steel sheet over a dark frame, a tube rack at each end.
"""
import math

from kit import noise, plain, vec
from machinery import dark, edged, iron, mottled, plank, riveted, steel
from moving import tube
from rig import HOOK, Rig, arch, blocks, hoop, lathe, loft, lugs, sided, slab, wheel

leather = mottled('D', 'd', 'o', 'leather', scale=4, low=.3, high=.68)
rust = mottled('Q', 'R', 'q', 'rust', scale=3)
black = mottled('k', 'O', 'k', 'black', low=.1, high=.62)


def lacquer(p, seed='lacquer'):
    """Red paint, dulled in places, bare where hands and boots wear it."""
    v = noise(p, 6, seed) * .7 + noise(p, 2.2, seed + 'f') * .3
    return 'T' if v > .72 else 'R' if v < .27 else 'r'


def red(i, j, w, h, p):
    return lacquer(p)


def trimmed(i, j, w, h, p):
    return 'R' if i in (0, w - 1) or j in (0, h - 1) else lacquer(p)


# Tractor

REAR, FRONT = (-10, 18.4, 14), (15.5, 19.4, 8.6)
SMOKE = (10.5, 11, 62)


def hood(i, j, w, h, p):
    """Louvres and a cream line on the sides, a dark ridge along the middle of the top."""
    x, y, z = p
    if abs(y) < 5 and z > 38:
        return 'i' if abs(y) < 1 else 'O' if abs(y) < 2 and int(x) % 5 == 0 else lacquer(p)
    if z < 36.5 and abs(y) > 6:
        if 35 < z:
            return 'H'
        if 9.5 < x < 16 and 28 < z < 34:
            return 'q' if int(x * 2) % 4 < 2 else 'r'
        if z < 26:
            return 'R'
    return lacquer(p)


def grille(i, j, w, h, p):
    if i in (0, w - 1) or j in (0, h - 1):
        return 'i'
    if j < 5:
        return 'r' if 3 < i < w - 4 and 1 < j < 4 else 'O'
    return 'e' if i % 2 == 0 else 'k'


def gauges(i, j, w, h, p):
    """Two round dials on the slanted board with their needles."""
    a, b = i - w / 2 + .5, j - h / 2 + .5
    s = 1 if a > 0 else -1
    a = a * s - 4
    d = math.hypot(a, b)
    if d < 3.2:
        return 'r' if a * s > 0 and abs(a * s + b) < .1 else 'k' if d < 1 and b > 0 else 'H'
    return 'O'


def engine(m):
    m.part('body')
    # gearbox, engine block and the casting that carries the front axle
    loft(m, [(-17, arch(6, 9, 20, 3, 2)), (-3, arch(6, 9, 20, 3, 2)), (0, arch(4.8, 10, 24, 1, 2)), (4, arch(4.8, 10, 24, 1, 2))], dark, edged(iron, 'O'))
    loft(m, [(3, arch(5.6, 11, 25.5, .5, 1.5)), (18, arch(5.6, 11, 25.5, .5, 1.5))], riveted(iron, 5), None, iron)
    m.box(4.5, -5, 8, 14, 5, 11.2, dark, skip='')
    loft(m, [(11, arch(4.6, 8.2, 13, .5, 1)), (20.4, arch(4.6, 9.2, 14.5, .5, 1))], dark, dark, edged(iron, 'O'))
    lathe(m, (REAR[0], -14, REAR[2]), (0, 1, 0), [(0, 0, iron), (0, 4.4, iron), (5, 5.2, iron), (23, 5.2, iron), (28, 4.4, iron), (28, 0, None)], 8)
    for s in (-1, 1):
        for k in range(4):  # cylinder ribs of the open engine
            m.box(5 + k * 3.2, s * 6.4 - .8, 14, 6.8 + k * 3.2, s * 6.4 + .8, 23, steel, skip='')
    # belt and pulleys behind the radiator, on the right
    for x, y, z, r in ((17, 6.4, 15, 2.8), (17, 6.6, 21.6, 2)):
        lathe(m, (x - 1, y - 2, z), (1, 0, 0), [(0, 0, iron), (0, r, black), (2, r, iron), (2, 0, None)], 7)
    # front axle and the rod that steers it
    m.box(14, -14, 7.2, 17, 14, 10, iron, skip='')
    m.box(18.6, -13.4, 7.4, 19.8, 13.4, 8.6, steel, skip='')


def bonnet(m):
    loft(m, [(6, arch(7.6, 24.6, 40.4, 3)), (20.4, arch(7.4, 25.6, 40, 3))], hood, trimmed)
    front = [(17.6, arch(7.2, 13.6, 27, .1)), (20.4, arch(7.4, 13.6, 27, .1))]
    loft(m, front, edged(dark, 'i'), edged(dark, 'i'))
    shell = [(20.4, arch(7.8, 13.6, 40.5, 3.2)), (22.8, arch(7.5, 14, 40.2, 3.4))]
    loft(m, shell, edged(steel, 'i'), edged(dark, 'i'), grille)
    lathe(m, (18.2, 0, 39.6), (0, 0, 1), [(0, 1.5, steel), (1.4, 1.5, steel), (1.4, 2.2, steel), (2.8, 2, steel), (2.8, 0, None)], 6)
    lathe(m, (9, 4, 40), (0, 0, 1), [(0, 1.8, dark), (1.2, 1.8, dark), (1.2, 0, None)], 6)
    for s in (-1, 1):  # headlamps
        m.beam((18.4, s * 7, 31.4), (18.4, s * 10.6, 33.4), 1.6, 1.4, iron, skip='')
        lathe(m, (15.4, s * 11.4, 35), (1, 0, 0), [(0, 0, dark), (0, 1.5, steel), (3, 3.1, steel), (5, 3.3, steel), (5, 2.5, plain('H')), (5, 0, None)], 8)


def cockpit(m):
    # the board in front of the driver, open knees below it
    board = [(2.8, 26), (7, 24), (7, 40.8), (6, 40.8), (2.6, 33.4)]
    slab(m, board, -8, 8, trimmed, lambda i, j, w, h, p: gauges(i, j, w, h, p) if p[0] < 6 and p[2] > 33.4 else lacquer(p))
    tube(m, [(4, 0, 34), (-2, 0, 44)], 1, 6, iron, ends=False)
    m.box(.5, -5, 20, 4, 5, 28, dark, skip='')
    # footplates, pedals, gear lever
    tread = lambda i, j, w, h, p: 'e' if (i + j) % 4 == 0 and (i - j) % 4 == 0 else 'i'
    for s in (-1, 1):
        sided(m, s, (-7, 4.6), (5, 13.4), (13, 14.2), tread)
        sided(m, s, (-1.6, 3.4), (10.4, 12.6), (6, 7.2), tread)
        for x in (-1.2, 2.2):
            m.beam((x, s * 11.9, 7), (x, s * 11.9, 13), .9, .9, iron, up=(1, 0, 0), skip='ends')
    for y in (-10, 7.6, 11):
        m.beam((3.6, y, 15), (1.4, y, 19.4), 1, 1, iron, skip='ends')
        m.beam((.5, y, 18.8), (2.4, y, 20.8), 2.8, .9, steel, skip='')
    tube(m, [(-2, 3.4, 19), (-3, 4.4, 27), (-1.4, 5.6, 34)], .6, 4, steel)
    lathe(m, (-1.4, 5.6, 33.4), (0, 0, 1), [(0, .8, black), (1.2, 1.5, black), (2.6, 1, black), (2.6, 0, None)], 6)
    for y, x in ((9.4, -5), (11, -6.6)):  # hydraulic levers on the fender
        m.beam((x, y, 27), (x + 1.6, y, 34), .9, .9, steel, up=(0, 1, 0), skip='')
        m.box(x + .9, y - .9, 33.4, x + 2.7, y + .9, 36, plain('r' if y < 10 else 'y'), skip='')
    # red box over the gearbox, the seat on its spring
    loft(m, [(-18.6, arch(6.8, 18.6, 27, 1.5)), (-6, arch(6.8, 18.6, 27, 1.5))], trimmed, trimmed, trimmed)
    for y in (-3.4, 3.4):
        tube(m, [(-8, y, 27), (-10, y, 29.6), (-17, y, 29.4), (-17.4, y, 31.4)], .8, 4, steel)
    pan = [(-20.6, arch(5.6, 31, 33.4, .8)), (-19, arch(7, 31, 33.4, .8)), (-10.6, arch(7, 31, 33.4, .8)), (-8.6, arch(5, 30.6, 32.8, .8))]
    loft(m, pan, iron, iron, iron)
    loft(m, [(-19.6, arch(5, 33.2, 35.4, 1)), (-18.4, arch(6.4, 33.2, 35.8, 1)), (-11, arch(6.4, 33.2, 35.6, 1)), (-9, arch(4.4, 33, 34.6, 1))],
         lambda i, j, w, h, p: 'o' if int(p[0] + 30) % 4 == 0 else leather(i, j, w, h, p), leather, leather)
    back = [(-20, 33), (-18, 34), (-19.6, 41.6), (-22, 41.6)]
    slab(m, back, -5.6, 5.6, iron, lambda i, j, w, h, p: leather(i, j, w, h, p) if p[0] > -19.9 else iron(i, j, w, h, p))


def fender(m, s):
    """Six plates round the back wheel, a rolled edge outside, a web inside."""
    x, z = REAR[0], REAR[2]
    r, turns = 15.8, [math.radians(a) for a in (14, 40, 66, 92, 118, 146)]
    at = lambda a, q: (x + q * math.cos(a), z + q * math.sin(a))
    inn, out = s * 13.2, s * 23.6
    for a, b in zip(turns, turns[1:]):
        (xa, za), (xb, zb), (xc, zc), (xd, zd) = at(a, r), at(b, r), at(b, r + 1.2), at(a, r + 1.2)
        up = (math.cos((a + b) / 2), 0, math.sin((a + b) / 2))
        m.poly([vec(xd, inn, zd), vec(xd, out, zd), vec(xc, out, zc), vec(xc, inn, zc)], red, up, up=(0, 1, 0))
        m.poly([vec(xa, inn, za), vec(xa, out, za), vec(xb, out, zb), vec(xb, inn, zb)], plain('q'), [-c for c in up], up=(0, 1, 0))
        (xe, ze), (xf, zf) = at(a, r - 1.6), at(b, r - 1.6)
        for y, o in ((out, s), (out - s * .8, -s)):
            m.poly([vec(xe, y, ze), vec(xf, y, zf), vec(xc, y, zc), vec(xd, y, zd)], plain('R' if o == s else 'q'), (0, o, 0))
    for a, d in ((turns[0], -1), (turns[-1], 1)):
        (xa, za), (xd, zd) = at(a, r - 1.6), at(a, r + 1.2)
        m.poly([vec(xa, inn, za), vec(xa, out, za), vec(xd, out, zd), vec(xd, inn, zd)], plain('R'), (-math.sin(a) * d, 0, math.cos(a) * d), up=(0, 1, 0))
    web = [at(a, r + 1.2) for a in turns] + [(x - 11, 19), (x + 12, 14)]
    slab(m, web, *sorted((s * 12.6, s * 13.2)), trimmed, plain('R'))
    # tail lamp
    sided(m, s, (-23.4, -21.4), (17, 20.6), (25, 28.4), {'*': dark, 'W': edged(plain('r'), 'Q')})


def pipes(m):
    x, y, top = SMOKE
    for k in range(3):
        m.beam((6 + k * 4, 5.8, 21), (6 + k * 4, 9, 21.6), 2, 2, rust, skip='ends')
    tube(m, [(5, 9.6, 22.6), (x, 9.8, 22.6), (x, y, 26), (x, y, 35)], 1.7, 6, rust)
    lathe(m, (x, y, 33), (0, 0, 1), [(0, 1.7, iron), (1.4, 2.9, iron), (13.6, 2.9, iron), (15, 1.5, None)], 8)
    for z in (36.4, 43):
        lathe(m, (x, y, z), (0, 0, 1), [(0, 2.9, steel), (0, 3.2, steel), (1.2, 3.2, steel), (1.2, 2.9, None)], 8)
    lathe(m, (x, y, 48), (0, 0, 1), [(0, 1.3, steel), (top - 49.6, 1.3, rust), (top - 49.6, 1.7, rust), (top - 48, 1.7, rust), (top - 48, 1.1, plain('k')), (top - 50, 0, None)], 6)
    m.beam((x, 7.4, 31), (x, y - 1, 31), 1.4, 1.2, iron, skip='')
    # air filter on the left
    lathe(m, (9, -10, 24), (0, 0, 1), [(0, 0, dark), (0, 2.6, dark), (1, 3, steel), (8, 3, dark), (9.6, 1.2, steel), (17, 1.2, dark), (17, 2.8, dark), (19.4, 2.6, dark), (20.4, 0, None)], 8)
    m.beam((9, -6, 27), (9, -9, 27), 2, 2, iron, skip='ends')


def drawbar(m):
    m.box(-22, -2.2, HOOK - 1.4, -8, 2.2, HOOK + 1.4, iron, skip='')
    for z in (HOOK - 2.6, HOOK + 1.4):
        loft(m, [(-26, [(-1.4, z), (1.4, z), (1.4, z + 1.2), (-1.4, z + 1.2)]), (-24.4, [(-2.6, z), (2.6, z), (2.6, z + 1.2), (-2.6, z + 1.2)]), (-19, [(-2.6, z), (2.6, z), (2.6, z + 1.2), (-2.6, z + 1.2)])], steel, steel, steel)
    lathe(m, (-24, 0, HOOK - 4), (0, 0, 1), [(0, 0, steel), (0, .9, steel), (8, .9, steel), (8, 1.7, plain('r')), (9.4, 1.5, plain('r')), (9.4, 0, None)], 6)
    lathe(m, (-19.4, 0, 16.4), (1, 0, 0), [(0, 0, steel), (0, 1.3, steel), (2.6, 1.3, iron), (2.6, 2.6, None)], 6)  # power take-off
    for s in (-1, 1):
        m.beam((-16, s * 6, 12), (-21.4, s * 9.4, 10), 1.6, 2, iron, skip='')


def helm(m, at, lean, r):
    """A steering wheel lying flat round `at`; its node tips it towards the driver."""
    m.part('steer', at, lean=lean)
    x, y, z = at
    hoop(m, at, (0, 0, 1), r, .8, 16, black)
    lathe(m, (x, y, z - 2.4), (0, 0, 1), [(0, 1.2, steel), (1.6, 1.6, iron), (2.6, 1.3, plain('r')), (2.6, 0, None)], 6)
    for a in (90, 210, 330):
        d = vec(math.cos(math.radians(a)), math.sin(math.radians(a)), 0)
        m.beam(vec(x, y, z - 1.4) + d * 1.4, vec(x, y, z - .5) + d * (r - .4), 1.5, .8, steel, skip='ends')
    a = math.radians(60)
    lathe(m, (x + r * math.cos(a), y + r * math.sin(a), z + .6), (0, 0, 1), [(0, .7, steel), (1, 1.3, black), (2.2, 1, black), (2.2, 0, None)], 6)


def prop_tractor():
    m = Rig('prop-tractor')
    engine(m)
    bonnet(m)
    cockpit(m)
    pipes(m)
    drawbar(m)
    for s in (-1, 1):
        fender(m, s)
    helm(m, (-2.6, 0, 45), -30, 6.2)
    for s, side in ((-1, 'l'), (1, 'r')):
        x, y, z = REAR
        wheel(m, f'wheel-r{side}', (x, s * y, z), 14, 9, 7.8, 16, 1.7, tread=lugs(11, 2.2), bolts=6, seat=.45)
        x, y, z = FRONT
        m.part(f'steer-f{side}', (x, s * 14.6, z))
        m.box(x - 1.3, s * 14.6 - 1.3, 5.4, x + 1.3, s * 14.6 + 1.3, 12.4, steel, skip='')
        m.beam((x, s * 14.8, z), (x, s * 18, z), 2, 2, iron, up=(1, 0, 0), skip='ends')
        m.beam((x, s * 14, 7.6), (19.2, s * 13, 7.6), 1.4, 1.2, iron, skip='')
        wheel(m, f'wheel-f{side}', (x, s * y, z), 8.6, 5.6, 4.6, 14, .8, f'steer-f{side}', dish=[steel, dark], tread=blocks)
    m.mark('fx-eye', (-17, 0, 64))
    m.mark('fx-smoke', SMOKE)
    return m


# Quad

AXLE = (12.6, 17, 9.4)  # both axles, the same distance from the middle


def shell(p, seed='shell'):
    v = noise(p, 6, seed) * .65 + noise(p, 2.2, seed + 'f') * .35
    return 'h' if v > .8 else 'i' if v < .2 else 'e'


def sheet(i, j, w, h, p):
    """Steel sheet with a dark border."""
    return 'i' if i in (0, w - 1) or j in (0, h - 1) else shell(p)


def cowl(i, j, w, h, p):
    x, y, z = p
    if abs(y) > 5 and 26 < z < 28 and 0 < x < 9:
        return 'y'  # a gold line along the tank
    return shell(p)


def rack(m, x0, x1, half, z, bars, posts):
    """A flat grid of tube with a raised rail at its outer end."""
    r = .8
    for y in (-half, half):
        m.box(x0, y - r, z - r, x1, y + r, z + r, iron, skip='')
    for k in range(bars):
        x = x0 + (x1 - x0) * k / (bars - 1)
        m.box(x - r, -half + r, z - r, x + r, half - r, z + r, iron, skip='NS')
    for y in (-half * .36, half * .36):
        m.box(x0 + r, y - .6, z - .4, x1 - r, y + .6, z + .6, steel, skip='EW')
    end = x1 if abs(x1) > abs(x0) else x0
    for y in (-half, half):
        m.box(end - r, y - r, z + r, end + r, y + r, z + 4, iron, skip='B')
    m.box(end - r, -half + r, z + 2.6, end + r, half - r, z + 4, iron, skip='NS')
    for a, b in posts:
        for s in (-1, 1):
            m.beam((a[0], s * a[1], a[2]), (b[0], s * b[1], b[2]), 1.4, 1.4, iron, skip='ends')


def guard(m, s, x, d):
    """A wheel guard: four plates bent over the tyre, held by the body. d: which way the vehicle's end lies."""
    line = [(x - d * 11.4, 16.4), (x - d * 7.4, 20.6), (x + d * 3, 21.4), (x + d * 8.6, 18.6)]
    inn, out = s * 5, s * 21.6
    mid = vec(x, 0, 6)
    for (xa, za), (xb, zb) in zip(line, line[1:]):
        n = vec((xa + xb) / 2, 0, (za + zb) / 2) - mid
        for lift, paint, o in ((1.2, sheet, 1), (0, plain('O'), -1)):
            m.poly([vec(xa, inn, za + lift), vec(xa, out, za + lift), vec(xb, out, zb + lift), vec(xb, inn, zb + lift)], paint, n * o, up=(0, 1, 0))
        m.poly([vec(xa, out, za - 1), vec(xb, out, zb - 1), vec(xb, out, zb + 1.2), vec(xa, out, za + 1.2)], plain('i'), (0, s, 0))
    for (xa, za), e in ((line[0], -d), (line[-1], d)):
        m.poly([vec(xa, inn, za - 1), vec(xa, out, za - 1), vec(xa, out, za + 1.2), vec(xa, inn, za + 1.2)], plain('i'), (e, 0, 0))


def chassis(m):
    m.part('body')
    loft(m, [(-13, arch(4.6, 8, 18, 1, 1)), (13, arch(4.6, 8, 18, 1, 1))], dark, dark, dark)
    for s in (-1, 1):
        tube(m, [(-20, s * 5.4, 17), (-14, s * 6, 8), (12, s * 6, 8), (20.6, s * 5.4, 16)], .9, 4, iron)
        # footwell
        sided(m, s, (-3.4, 5), (5.6, 14.6), (9, 10.2), lambda i, j, w, h, p: 'e' if i % 3 == 1 and j % 2 else 'i')
        # wishbones and springs to each axle
        for d in (-1, 1):
            x, y, z = AXLE
            m.beam((d * x - 3, s * 5, z), (d * x, s * 12, z), 1.4, 1.4, iron, skip='ends')
            m.beam((d * x + 3, s * 5, z), (d * x, s * 12, z), 1.4, 1.4, iron, skip='ends')
            tube(m, [(d * x, s * 10, z + .6), (d * (x - 1.4), s * 6, 19)], 1.5, 6, lambda i, j, w, h, p: 'r' if j % 2 else 'k', ends=False)
    # the engine, cooling fins on both sides
    for k in range(4):
        m.box(-6, -7, 11 + k * 2.4, 5, 7, 12.4 + k * 2.4, steel, skip='')
    # exhaust along the right, out at the back
    tube(m, [(5, 7, 15), (6.4, 8.4, 13), (0, 8.8, 12), (-8, 8.6, 16)], 1, 5, rust)
    lathe(m, (-9, 8.4, 17), (-1, 0, .06), [(-2, 0, steel), (-2, 1.4, steel), (0, 2.6, steel), (10.6, 2.6, steel), (12, 1.5, iron), (13.4, 1.5, iron), (13.4, 1, plain('k')), (12, 0, None)], 8)
    # front: bumper hoops and a headlamp in the middle, a lamp on each guard
    for y in (-3, 3):
        tube(m, [(17, y, 9), (22.6, y, 10.6), (23, y, 19.4), (18, y, 22)], .9, 4, iron)
    m.box(21.8, -7.4, 13, 23.4, 7.4, 15, iron, skip='')
    lathe(m, (16, 0, 24.6), (1, 0, 0), [(0, 0, dark), (0, 2.4, steel), (4, 3, steel), (4, 2.3, plain('H')), (4, 0, None)], 8)
    for s in (-1, 1):
        lathe(m, (18, s * 9, 23.4), (1, 0, 0), [(0, 0, dark), (0, 1.6, steel), (2.4, 2, steel), (2.4, 1.5, plain('H')), (2.4, 0, None)], 6)
        m.box(-22, s * 9.4 - 1.6, 21, -20.6, s * 9.4 + 1.6, 23.4, {'*': dark, 'W': plain('r')}, skip='')


def saddle(m):
    # tank, nose and tail of steel sheet
    loft(m, [(-1, arch(4.6, 18, 29, 2, 1)), (4, arch(6.6, 18, 33, 3, 1)), (9, arch(6.6, 18, 32, 3, 1)), (18, arch(4.4, 19, 25.6, 2, 1))], cowl, sheet, sheet)
    loft(m, [(-21, arch(5, 20, 25.6, 1.4, 1)), (-12, arch(6, 17, 28, 1.6, 1)), (1, arch(5, 17, 28, 1.6, 1))], cowl, sheet)
    seat = [(-15.4, arch(4, 27.4, 32, 1.4)), (-13.6, arch(5.6, 27.4, 32.6, 1.8)), (-6, arch(5.4, 27.4, 31, 1.6)), (1.6, arch(3.8, 27.4, 31.6, 1.6)), (3, arch(3, 28, 32.4, 1))]
    loft(m, seat, lambda i, j, w, h, p: 'i' if int(p[0] + 40) % 5 == 0 and p[2] > 30 else black(i, j, w, h, p), black, black)
    lathe(m, (5.4, 3.4, 32), (0, 0, 1), [(0, 1.9, dark), (1.6, 1.7, dark), (1.6, 0, None)], 6)


def bars(m):
    """The handlebar, standing upright on its stem; the node tips it back."""
    x, z = 8.4, 31
    m.part('steer', (x, 0, z), lean=-24)
    lathe(m, (x, 0, z - .6), (0, 0, 1), [(0, 1.8, iron), (1.6, 1.2, iron), (8.4, 1.2, None)], 6)
    m.box(x - 1.6, -3, z + 7.4, x + 1.6, 3, z + 9.6, iron, skip='')
    for s in (-1, 1):
        tube(m, [(x, s * 2.6, z + 8.6), (x + .4, s * 6, z + 11), (x - 1.4, s * 9.4, z + 11.6)], .9, 6, steel, ends=False)
        a, b = vec(x - 1.4, s * 9.2, z + 11.6), vec(x - 3.4, s * 14.6, z + 11.2)
        tube(m, [a, b], 1.4, 6, black)
        tube(m, [(x + .2, s * 7.6, z + 11.4), (x + 1.2, s * 10, z + 11.4), (x - .8, s * 14, z + 11)], .5, 4, steel)  # brake lever
        sided(m, s, (x - 1.8, x + 1), (7, 9), (z + 11, z + 13), dark)
    m.box(x + .6, -2, z + 9.6, x + 1.8, 2, z + 9.8, iron, skip='')
    # the dial, facing the rider
    dial = lambda i, j, w, h, p: 'i' if i in (0, w - 1) or j in (0, h - 1) else 'r' if i - w // 2 == h // 2 - j >= 0 else 'H'
    board = [(x - 2.4, z + 9.6), (x + 2.2, z + 9.6), (x + 2.2, z + 13.4), (x + 1, z + 13.4)]
    slab(m, board, -3, 3, iron, lambda i, j, w, h, p: dial(i, j, w, h, p) if p[0] < x + 1 and p[2] > z + 9.7 else dark(i, j, w, h, p))


def prop_quad():
    m = Rig('prop-quad')
    chassis(m)
    saddle(m)
    for s in (-1, 1):
        guard(m, s, AXLE[0], 1)
        guard(m, s, -AXLE[0], -1)
    rack(m, 11.4, 22.8, 12, 28.6, 4, [((14, 5, 22), (13, 11, 28)), ((20, 5, 20), (21, 11, 28))])
    rack(m, -22.8, -14.6, 13, 29.4, 3, [((-15, 5, 22), (-16, 12, 28.8)), ((-20, 5, 21), (-22, 12, 28.8))])
    bars(m)
    x, y, z = AXLE
    for s, side in ((-1, 'l'), (1, 'r')):
        wheel(m, f'wheel-r{side}', (-x, s * y, z), 9.4, 9.6, 4.4, 14, 1.1, dish=[steel, dark], tread=blocks)
        m.part(f'steer-f{side}', (x, s * 11.6, z))
        m.box(x - 1.1, s * 11.6 - 1.1, z - 3, x + 1.1, s * 11.6 + 1.1, z + 3, steel, skip='')
        wheel(m, f'wheel-f{side}', (x, s * y, z), 9.4, 9.6, 4.4, 14, 1.1, f'steer-f{side}', dish=[steel, dark], tread=blocks)
    m.mark('fx-eye', (-11, 0, 54))
    m.mark('fx-smoke', (-23, 8.4, 18))
    return m


MODELS = [prop_tractor, prop_quad]
