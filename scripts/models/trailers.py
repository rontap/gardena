"""prop-trailer-seed, -spray, -harvest and -rake: what the Tractor pulls.

The three trailers share the frame, four wheels and the drawbar, whose ring stands half a tile ahead of the
middle, over the Tractor's pin. Seeder: a steel hopper with a green lid and a row of seed tubes. Sprayer: a
steel tank with two blue stripes and nozzles behind it. Harvester: an open bed of planks with a belt that lifts
the crop into it. The rake is a bar three tiles wide behind any of them; the game makes it a third as wide, so
its parts are plain lengths across the vehicle that only get narrower.
"""
import math

from joinery import boards
from kit import grid, noise, plain, vec
from machinery import dark, edged, iron, mottled, plank, riveted, steel
from moving import tube
from rig import HOOK, Rig, arch, lathe, loft, sided, slab, wheel

AXLES, R = (-15.6, 4.4), 7.8
hose = mottled('k', 'O', 'k', 'hose', low=.1, high=.6)
canvas = mottled('N', 'n', 'x', 'canvas', scale=6)
green_hose = mottled('g', 'L', 'G', 'hose', scale=3, low=.3, high=.8)


def running_gear(m, top):
    """Two rails at height top, an axle under each pair of wheels, the drawbar with its ring and a parking foot."""
    m.part('body')
    for s in (-1, 1):
        sided(m, s, (-22, 13), (7.4, 9.8), (top - 3, top), iron)
        m.beam((12, s * 8.6, top - 2.8), (20, s * 1, HOOK - .8), 2.2, 2, iron, skip='')
        for x in AXLES:  # leaf springs
            for k, long in enumerate((5.4, 3.6)):
                sided(m, s, (x - long, x + long), (11, 13.4), (R + 1 + k * 1.1, R + 2.1 + k * 1.1), steel)
            sided(m, s, (x - 1.4, x + 1.4), (9.4, 13.4), (R - 1.6, top - .4), dark)
    for x in AXLES:
        m.box(x - 1.2, -16, R - 1.2, x + 1.2, 16, R + 1.2, iron, skip='')
    for x in (-21, 11):
        m.box(x - 1, -7.4, top - 2.6, x + 1, 7.4, top - .2, iron, skip='')
    m.box(15.5, -1.4, HOOK - 1, 22, 1.4, HOOK + 1, iron, skip='')
    lathe(m, (24, 0, HOOK - .9), (0, 0, 1), [(0, 1.1, steel), (0, 2.8, steel), (1.8, 2.8, steel), (1.8, 1.1, plain('i')), (0, 1.1, None)], 8)
    lathe(m, (17.6, 3.4, 5), (0, 0, 1), [(0, 2, iron), (1, 2, steel), (1, 1, steel), (11, 1, dark), (11, 0, None)], 6)
    m.beam((17.6, 3.4, 14.8), (17.6, 6.4, 14.8), .9, .9, steel, skip='')


def wheels(m):
    for s, side in ((-1, 'l'), (1, 'r')):
        for x, end in zip(AXLES, 'rf'):
            wheel(m, f'wheel-{end}{side}', (x, s * 19.4, R), R, 6.4, 4.2, 14, 0, dish=[iron, steel], crown=grooved)


def grooved(i, j, w, h, p):
    """The round of a road tyre: smooth ribs with grooves between them."""
    return 'k' if j in (1, h - 2) else 'i' if noise((i, j, w), 1.6, 'worn') > .74 else 'O'


def lamps(m, x, z, y=11):
    for s in (-1, 1):
        sided(m, s, (x - 1, x), (y, y + 3), (z, z + 2.4), {'*': dark, 'W': plain('r')})


# Seeder

SPROUT = ['iiiiiiiiiiii', 'iHLLHHHHHHHi', 'iHgLLHHLLLHi', 'iHHgLLLLLgHi', 'iHHHHgLgHHHi', 'iHHHHHGHHHHi', 'iHHHDDGDDHHi', 'iHDDDDDDDDHi', 'iiiiiiiiiiii']


def green(i, j, w, h, p):
    if i in (0, w - 1) or j in (0, h - 1):
        return 'G'
    v = noise(p, 4, 'green')
    return 'e' if v > .8 else 'g' if v < .3 else 'L'


def bin_steel(i, j, w, h, p):
    """Rolled sheet, a rib with rivets between the four boxes, seed dust under the lid."""
    x = int(p[0] + 19.6)
    if x % 8 == 0 or x == 33:
        return 'i'
    if x % 8 in (1, 7) and int(p[2]) % 4 == 0:
        return 'O'
    v = noise(p, 5, 'bin') * .7 + noise(p, 2, 'binf') * .3
    return 'h' if v > .76 else 'i' if v < .22 else 'e'


def prop_trailer_seed():
    m = Rig('prop-trailer-seed')
    running_gear(m, 14)
    x0, x1 = -19.6, 14.4
    funnel = [(-4, 15), (4, 15), (12, 23), (12, 34), (-12, 34), (-12, 23)]
    loft(m, [(x0, funnel), (x1, funnel)], bin_steel, edged(steel, 'i'), edged(steel, 'i'))
    for x in (x0 - .3, x1 - .7):  # legs of the hopper
        for s in (-1, 1):
            m.beam((x + .5, s * 8.6, 13.6), (x + .5, s * 11.4, 25), 1.8, 1.6, iron, up=(1, 0, 0), skip='ends')
    m.box(x0 - .8, -12.8, 33.4, x1 + .6, 12.8, 35, edged(iron, 'O'), skip='')
    # four steel lids sloping to the right, the green one along the left
    for k in range(4):
        x = x0 + .2 + k * 8.5
        slab_across(m, x, x + 7.8, [(-6.4, 35), (12, 35), (12, 36), (-6.4, 39)], edged(steel, 'i'))
        m.box(x + 2.6, 11.6, 35.2, x + 5.2, 13.4, 36.6, iron, skip='')
    slab_across(m, x0 - .4, x1 + .2, [(-12.6, 35), (-6.4, 35), (-6.4, 39.4), (-12.6, 38)], green)
    for x in (-15, -3, 9):
        m.box(x - 1.2, -7.4, 38.6, x + 1.2, -5, 40, iron, skip='')
    for s in (-1, 1):  # painted plates
        sided(m, s, (-8.6, 3.4), (12, 12.7), (24, 33), {'*': plain('i'), 'S' if s > 0 else 'N': grid(SPROUT)})
    # the metering shaft under the hopper, its cog and chain guard
    lathe(m, (-17, -13.6, 14.6), (0, 1, 0), [(0, 0, steel), (0, 1.1, steel), (27.2, 1.1, steel), (27.2, 0, None)], 6)
    lathe(m, (-17, 13, 14.6), (0, 1, 0), [(0, 0, dark), (0, 3, iron), (1, 3, [steel, dark]), (1, 1, steel), (1.8, 1, steel), (1.8, 0, None)], 10)
    # a metering box and a tube to the ground for each of five rows
    m.box(-22.6, -13, 17.4, -19.6, 13, 19, iron, skip='')
    m.box(-22.8, -13.6, 7.6, -20.8, 13.6, 9.2, iron, skip='')
    for y in (-11, -5.5, 0, 5.5, 11):
        m.box(-23, y - 1.8, 19, -19.6, y + 1.8, 23.4, edged(steel, 'i'), skip='')
        tube(m, [(-21.4, y, 18), (-22.6, y, 13), (-21.6, y, 6), (-20.4, y, 2)], 1, 5, green_hose, ends=False)
        slab(m, [(-21.6, 4.4), (-19.6, 0), (-17.4, 1.4), (-18.4, 4.4)], y - 1.3, y + 1.3, steel, steel)
    lamps(m, -20.2, 27, 7)
    wheels(m)
    return m


def slab_across(m, x0, x1, line, paint):
    """A cross-section of (y, z) points drawn out along the vehicle."""
    loft(m, [(x0, line), (x1, line)], paint, paint, paint)


# Sprayer

TANK, FAT = 27, 13.6


def tank(i, j, w, h, p):
    """Steel plate with a blue stripe on each shoulder and a weld round it now and then."""
    x, y, z = p
    if 5.4 < abs(y) < 9.4 and z > TANK and -17 < x < 10:
        return 'B' if noise(p, 3, 'blue') < .26 else 'w'
    if int(x + 40) % 9 == 0:
        return 'i'
    v = noise(p, 6, 'tank') * .7 + noise(p, 2, 'tankf') * .3
    return 'h' if v > .8 else 'i' if v < .2 else 'e'


def prop_trailer_spray():
    m = Rig('prop-trailer-spray')
    running_gear(m, 13)
    lathe(m, (-20.6, 0, TANK), (1, 0, 0), [(0, 0, iron), (0, 5, edged(steel, 'i')), (1.4, 10.6, steel), (3.6, FAT, tank), (29.4, FAT, steel), (31.6, 10.6, edged(steel, 'i')), (33, 5, iron), (33, 0, None)], 12)
    for x in (-16, 7):  # saddles and straps
        slab_across(m, x - 1.2, x + 1.2, [(-9.8, 12.6), (9.8, 12.6), (12.4, 21), (-12.4, 21)], iron)
        lathe(m, (x - .9, 0, TANK), (1, 0, 0), [(0, FAT - .4, dark), (0, FAT + .6, dark), (1.8, FAT + .6, dark), (1.8, FAT - .4, None)], 12)
    # the walkway along the top, the filler and its lid
    m.box(-17, -2, TANK + FAT - .4, 8, 2, TANK + FAT + 1.2, lambda i, j, w, h, p: 'O' if int(p[0] + 40) % 3 == 0 else 'i', skip='B')
    lathe(m, (-5, 0, TANK + FAT), (0, 0, 1), [(0, 4.6, steel), (2.4, 4.6, steel), (2.4, 5.4, iron), (3.6, 5.2, edged(steel, 'i')), (4.4, 2, iron), (4.4, 0, None)], 8)
    m.box(-6, -3.4, TANK + FAT + 4.2, -4, 3.4, TANK + FAT + 5.4, iron, skip='')
    # level glass in front, for the driver looking back
    m.box(12.4, -5.6, 19, 13.6, -3, 35, lambda i, j, w, h, p: 'i' if i in (0, w - 1) or j in (0, h - 1) else 'H' if p[2] > 30 else 'w', skip='W')
    # pump on the drawbar, its red wheel and the hose to the boom
    m.box(13, -4, HOOK + 1, 18, 1.6, HOOK + 7, riveted(iron, 4), skip='')
    lathe(m, (15.6, -4, HOOK + 4), (0, -1, 0), [(0, .8, steel), (1.4, .8, steel), (1.4, 2.6, plain('r')), (2.4, 2.6, [plain('r'), dark]), (2.4, .8, steel), (2.4, 0, None)], 8)
    tube(m, [(14.6, 2, 14), (14, 9, 13), (10, 13, 15), (-12, 13.4, 15), (-19, 13, 16), (-21.4, 11, 17.4)], 1, 5, hose, ends=False)
    # valve and spray pipe behind
    lathe(m, (-19.6, 0, 22), (-1, 0, 0), [(0, 0, iron), (0, 2.4, iron), (1.4, 2.4, iron), (1.4, 1.4, steel), (3, 1.4, steel), (3, 0, None)], 8)
    tube(m, [(-22, 0, 22), (-22, 0, 18)], 1.1, 6, hose, ends=False)
    m.box(-23, -14, 16.4, -21, 14, 18.4, edged(steel, 'i'), skip='')
    for s in (-1, 1):
        m.beam((-21, s * 8.6, 12), (-22, s * 8.6, 17), 1.8, 1.8, iron, up=(1, 0, 0), skip='ends')
    for y in (-12.6, -6.3, 0, 6.3, 12.6):
        lathe(m, (-22, y, 16.4), (0, 0, -1), [(0, .9, dark), (1.6, .9, plain('w')), (1.6, 1.5, plain('w')), (3, 1.5, plain('y')), (5, .6, plain('y')), (5, 0, None)], 6)
    lamps(m, -21, 20, 9)
    wheels(m)
    return m


# Harvester

side_board = boards('trailer-side', wide=5, body='d', lit='W', low='D', join='o', bare='D', upright=False, wear=.86)
floor = boards('trailer-floor', wide=5, body='D', lit='d', low='o', join='o', bare='d', upright=False, wear=.7)


def prop_trailer_harvest():
    m = Rig('prop-trailer-harvest')
    running_gear(m, 14)
    x0, x1, half, z0, z1 = -17, 14, 13.6, 14, 28
    m.box(x0, -half, z0, x1, half, z0 + 1.6, {'T': floor, '*': edged(iron, 'O')}, skip='')
    for s in (-1, 1):
        sided(m, s, (x0, x1), (half - 1.4, half), (z0 + 1.6, z1), side_board)
        sided(m, s, (x0 - .6, x1 + .6), (half - 1.9, half + .5), (z1 - .6, z1 + 1), edged(iron, 'O'))
        for x in (x0 + .4, -7, 3.4, x1 - 2.2):  # posts outside
            sided(m, s, (x, x + 1.8), (half, half + 1.2), (z0, z1), riveted(iron, 4))
        # gold emblem plate: an ear of wheat
        plate = grid(['iiiiiii', 'iHyHyHi', 'iHyyyHi', 'iHyHyHi', 'iHyyyHi', 'iHHyHHi', 'iiiiiii'])
        sided(m, s, (-4.4, 2.6), (half, half + .7), (18, 25), {'*': plain('i'), 'S' if s > 0 else 'N': plate})
    m.box(x1 - 1.4, -half + 1.4, z0 + 1.6, x1, half - 1.4, z1 + 4, side_board, skip='')  # head board, higher
    for s in (-1, 1):
        sided(m, s, (x1 - .2, x1 + 1), (half - 3.4, half - 1), (z0, z1 + 4.6), iron)
    m.box(x1 - 1.9, -half + 1, z1 + 3.4, x1 + .5, half - 1, z1 + 5, edged(iron, 'O'), skip='')
    # the belt: from the ground behind the wheels up over the tail of the bed
    a, b = vec(-22.6, 0, 3.4), vec(-17, 0, 31)
    up = vec(-(b - a)[2], 0, (b - a)[0])
    up = up / math.hypot(*up)
    long = b - a
    m.beam(a - up * .8, b - up * .8, 19, 1.8, canvas, up=up, skip='')
    for k in range(7):
        c = a + long * (k + .4) / 7
        m.beam(c + up * 1 - vec(0, 9, 0), c + up * 1 + vec(0, 9, 0), 1.2, 1.4, steel, up=up, skip='')
    for s in (-1, 1):
        m.beam(a + vec(0, s * 10.4, 0) - up * 1.2, b + vec(0, s * 10.4, 0) - up * 1.2, 1.6, 4, plank('elevator', body='R', lit='T', low='Q', join='q'), up=up, skip='')
        lathe(m, a + vec(0, s * 11.2, 0) + up * .4, (0, s, 0), [(0, 0, dark), (0, 1.9, iron), (1, 1.9, [steel, dark]), (1, .9, steel), (2, .9, steel), (2, 0, None)], 8)
        lathe(m, b + vec(0, s * 11.2, 0) + up * .4, (0, s, 0), [(0, 0, dark), (0, 1.9, iron), (1, 1.9, [steel, dark]), (1, .9, steel), (2, .9, steel), (2, 0, None)], 8)
    for s in (-1, 1):  # what is left of the tail, beside the belt
        sided(m, s, (x0, x0 + 1.4), (11.2, half - 1.4), (z0 + 1.6, z1), side_board)
    wheels(m)
    return m


# Rake

def bar(i, j, w, h, p):
    """Steel, dark below, paint worn the same all along, so that it may be drawn at any width."""
    return 'i' if j == h - 1 else 'h' if noise((0, j, i / 4), 1.6, 'bar') > .86 else 'i' if noise((0, j, i / 3), 1.6, 'dent') < .16 else 'e'


def prop_trailer_rake():
    m = Rig('prop-trailer-rake', (1, 3))
    m.part('body')
    m.box(-5.6, -72, 9.4, -2.4, 72, 12.6, {'T': bar, 'W': bar, 'E': bar, 'B': plain('O'), '*': edged(iron, 'O')}, skip='')
    m.box(-9.4, -71, 6.4, -7.4, 71, 8.2, iron, skip='')
    for y in (-71.2, 71.2):  # reflectors at the ends
        m.box(-6.2, y - .8, 8.8, -1.8, y + .8, 13.2, plain('r'), skip='')
    # the mounting: two arms from the trailer's frame, a plate between them
    for s in (-1, 1):
        sided(m, s, (-3, 0), (6, 11), (8, 14), dark)
        sided(m, s, (-8.8, -5), (6.8, 10.2), (7.4, 10.6), dark)
    m.box(-6.4, -5, 8.6, -1.6, 5, 13.4, edged(iron, 'O'), skip='')
    for k in range(17):
        y = (k - 8) * 8.4
        spine = [(-8.4, 8), (-15, 5), (-12.8, .3)]
        for (xa, za), (xb, zb) in zip(spine, spine[1:]):
            m.beam((xa, y, za), (xb, y, zb), 3.4, 1.1, tine, up=(-(zb - za), 0, xb - xa), skip='ends')
        m.box(-10, y - 2.2, 5.8, -7, y + 2.2, 8.8, dark, skip='BE')
    return m


def tine(i, j, w, h, p):
    return 'e' if p[2] < 2.2 else 'i' if noise((0, j, 0), 2, 'tine') > .4 else 'O'


MODELS = [prop_trailer_seed, prop_trailer_spray, prop_trailer_harvest, prop_trailer_rake]
