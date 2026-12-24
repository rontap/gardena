"""prop-pump: a walking beam on a wooden frame, a well head and a riveted tank with a spout.

Working, every stroke is hard labour: the head of the beam is forced down in heaves while the counterweight
drags at the other end, it strains and shakes at the bottom, then flies up. The push travels through the
pipe as a bulge, jolts the tank and leaves the spout as a gush.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, vec
from machinery import dark, edged, fall, iron, plank, riveted, steel, stone
from moving import Machine, blob, curve, shake, spring, tube, turned

N = 125
PIVOT = (57, 24, 50)
HEAD = 31  # from the pivot to the rod
PIPE = 9  # height of the pipe
SPOUT = (19, 43.4, 19)

timber = plank('timber')
water = Swatch(14, lambda i, j, w, h, p: 'H' if noise((i * 2.4, j, 0), 3, 'glint') > .74 else 'B' if noise((i * 2, j, 0), 3, 'deep') < .3 else 'w')


def sheets(i, j, w, h, p):
    """Rolled steel plates: a seam with rivets every 14 pixels up, and one plate edge on every third side."""
    up = int(p[2] - 4)
    if up % 14 == 0:
        return 'i'
    if up % 14 in (2, 12) and i % 3 == 1:
        return 'O'
    v = noise(p, 5, 'plate') * .7 + noise(p, 2, 'wear') * .3
    return 'h' if v > .74 else 'i' if v < .24 else 'e'


def tank(m):
    m.part('ground', rest='body')
    turned(m, (17, 24, 0), (0, 0, 1), [(0, 16), (3, 16), (4, 15)], 12, stone, None, stone)
    m.box(10, 38, 0, 28, 47.6, 2, stone)
    m.poly([vec(12, 41, 2.1), vec(26, 41, 2.1), vec(26, 46, 2.1), vec(12, 46, 2.1)], lambda i, j, w, h, p: 'O' if i % 3 else 'i', (0, 0, 1))
    for y in (11, 33):
        m.box(38, y, 0, 78, y + 4, 4, plank('sill', body='D', lit='d', low='o'), skip='')
    m.box(79, 14, 0, 95, 34, 3, stone, skip='')
    for x in (33, 47, 61, 75):
        turned(m, (x - 1, 24, PIPE), (1, 0, 0), [(0, 3.6), (2, 3.6)], 8, iron, iron, iron)
        m.box(x - 1, 23, 0, x + 1, 25, PIPE - 3, iron, skip='')
    m.part('tank', (17, 24, 4), rest='body')
    turned(m, (17, 24, 4), (0, 0, 1), [(0, 13.2), (38, 13.2), (38.4, 14), (40.4, 14), (43.5, 9), (45, 3.4)], 12, sheets, None, steel)
    turned(m, (17, 24, 48.5), (0, 0, 1), [(0, 3), (3, 3), (3.4, 4), (4.6, 4)], 8, iron, None, dark)
    for x in (8, 13):
        m.box(x, 36.6 if x == 13 else 34.8, 5, x + 1.4, 39, 46, plank('ladder', body='o', lit='D', low='o'), skip='')
    for z in range(9, 45, 6):
        m.box(8, 37.6, z, 14.4, 39, z + 1.4, plank('rung', body='D', lit='d', low='o'), skip='')
    tube(m, [(19, 36, 22), (19, 40.6, 22), (19, 43, 21), (19, 43.4, SPOUT[2])], [2.6, 2.6, 2.6, 2.8], 6, steel)
    m.poly([vec(17, 41.4, SPOUT[2] - .1), vec(21, 41.4, SPOUT[2] - .1), vec(21, 45.4, SPOUT[2] - .1), vec(17, 45.4, SPOUT[2] - .1)], plain('k'), (0, 0, -1))
    turned(m, (19, 36.5, 22), (0, 1, 0), [(0, 4), (1.6, 4)], 8, iron, None, iron)
    turned(m, (24, 35, 34), (0, 1, 0), [(0, 4.6), (2.4, 4.6)], 8, iron, None, lambda i, j, w, h, p: 'i' if math.hypot(i + .5 - w / 2, j + .5 - h / 2) > 3.7 else 'r' if i > w / 2 + 1 and j > h / 2 - 2 else 'H')
    m.part('needle', (24, 37.6, 34), 'tank', rest='body')
    m.beam((24.8, 37.7, 32.8), (21.6, 37.7, 36.8), 1, .7, plain('k'), up=(0, 1, 0), skip='')


def pipes(m):
    for k in range(4):
        x0, x1 = (80, 76) if k == 0 else (75 - 14 * (k - 1), 61 - 14 * (k - 1))
        m.part(f'pipe-{k}', ((x0 + x1) / 2, 24, PIPE), rest='body')
        long = x0 - x1
        turned(m, (x1, 24, PIPE), (1, 0, 0), [(0, 2.3), (long * .25, 2.6), (long * .75, 2.6), (long, 2.3)], 8, steel)
    m.part('well', (88, 24, 3), rest='body')
    turned(m, (88, 24, 3), (0, 0, 1), [(0, 6.6), (2, 6.6), (2.4, 5), (13, 5), (13.4, 6.6), (15.4, 6.6), (15.8, 3.6), (19, 3.2)], 8, iron, None, dark)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        x, y = 88 + 5.4 * math.cos(a), 24 + 5.4 * math.sin(a)
        m.box(x - 1, y - 1, 18, x + 1, y + 1, 20, steel, skip='')
    turned(m, (79, 24, PIPE), (1, 0, 0), [(0, 3.4), (5, 3.4)], 8, iron, iron)


def frame(m):
    m.part('frame', (57, 24, 3), rest='body')
    for y, lean in ((13, 1), (35, -1)):
        top = y + 4 * lean
        for x in (43, 71):
            m.beam((x, y, 2), (57 + (x - 57) * .1, top, 51), 5, 4, timber, up=(57 - x, 0, 12), skip='')
        z = 21
        m.beam((47, y + lean, z), (67, y + lean, z), 3, 4, timber, skip='')
    for x in (49.5, 64.5):
        m.beam((x, 13, 24), (x, 35, 24), 3, 3.4, timber, skip='')
    m.box(52, 15, 46, 62, 19, 55, edged(iron, 'O'), skip='')
    m.box(52, 29, 46, 62, 33, 55, edged(iron, 'O'), skip='')
    turned(m, (57, 13, PIVOT[2]), (0, 1, 0), [(0, 2), (22, 2)], 8, steel, steel, steel)


def beam(m):
    x, y, z = PIVOT
    m.part('beam', PIVOT, 'frame', rest='arm')
    turned(m, (x, 20, z), (0, 1, 0), [(0, 5), (8, 5)], 8, steel, edged(iron, 'O'), edged(iron, 'O'))
    girder = riveted(iron, 7)
    m.box(x, 21.4, z - 3, 83, 26.6, z + 3, girder, skip='')
    for a in (z - 4.4, z + 3):
        m.box(x, 20, a, 83, 28, a + 1.4, steel, skip='')
    face = [(80, z + 9), (86, z + 9), (88.2, z + 5), (89, z), (88.2, z - 5), (86.4, z - 8), (80, z - 5)]
    m.hull([(a, b, c) for a, c in face for b in (19.6, 28.4)], edged(dark, 'i'))
    m.part('tail', PIVOT, 'frame', rest='arm')
    m.box(41, 21.6, z - 2.6, x, 26.4, z + 2.6, girder, skip='')
    for a in (z - 4, z + 2.6):
        m.box(41, 20.4, a, x, 27.6, a + 1.4, steel, skip='')
    m.hull([(a, b, c) for a, c in ((33.5, z - 6), (33.5, z + 6), (36, z + 9), (43, z + 9), (43, z - 9), (36, z - 9)) for b in (15, 33)], edged(dark, 'i'))
    m.box(35.5, 33, z - 4, 41, 34.4, z + 4, iron, skip='')
    m.part('rod', (88, 24, z - 6), rest='arm')
    turned(m, (88, 24, 11), (0, 0, 1), [(0, 1.5), (z - 21, 1.5)], 6, steel)
    m.box(85.6, 21.6, z - 12, 90.4, 26.4, z - 8, iron, skip='')
    for b in (20.4, 27.6):
        m.beam((88, b, z - 11), (88, b, z - 3), 1.2, 1.2, steel, up=(1, 0, 0), skip='')


def spray(m):
    x, y, z = SPOUT
    m.part('gush', SPOUT)
    turned(m, (x, y, 1), (0, 0, 1), [(0, 3.8), (4, 2.5), (9, 3), (14, 2.2), (z - 1.4, 2.5)], 6, water)
    m.part('splash', (x, y, 2))
    for k in range(6):
        a = k / 6 * 2 * math.pi
        blob(m, (x + 4.6 * math.cos(a), y + 1.8 * math.sin(a), 2), (2.2, 1.6, 2 + k % 2 * 1.4), water, 5, half=True)
    for k in range(3):
        m.part(f'drop-{k}', (x + (k - 1) * 3, y, 3))
        blob(m, (x + (k - 1) * 3, y, 3), (1.3, 1.3, 1.5), water, 5)


def motion(m):
    n = N
    push = curve(n, (0, -14, 's'), (8, -16.5, 's'), (24, .5, 's'), (30, -2.2, 's'), (44, 10.5, 's'), (52, 14, 'd'), (61, 15, 'l'), (67, -17, 'a'), (70, -11.5, 'd'), (73, -14.5, 's'),
                 (79, -16.5, 's'), (91, 3, 's'), (96, .2, 's'), (108, 13.5, 's'), (114, 15, 'l'), (119, -17.5, 'a'), (122, -11.5, 'd'))
    load = curve(n, (0, .05, 's'), (8, .3, 's'), (24, .75, 's'), (30, .6, 's'), (46, .95, 's'), (52, 1, 's'), (61, 1.1, 'l'), (64, 0, 'a'), (76, .1, 's'), (88, .75, 's'), (96, .65, 's'), (107, 1, 's'), (114, 1.15, 'l'), (117, 0, 'a'))
    strain = curve(n, (0, 0, 's'), (20, .1, 's'), (30, .3, 's'), (44, .35, 's'), (54, 1, 's'), (61, 1.3, 'l'), (62, 0, 'l'), (88, .1, 's'), (96, .35, 's'), (106, .8, 's'), (114, 1.4, 'l'), (115, 0, 'l'))
    angle = push + shake(n, 9, 'arm', 2.3) * strain
    lean = spring(2.3 * load, 3.2, .14) + shake(n, 9, 'frame', .8) * strain
    m.move('frame', turn=(0, lean, 0), size=(1 + .012 * load, 1 + .02 * load, 1 - .035 * load))
    m.move('beam', turn=(0, angle, 0))
    weight = spring(push, 2.6, .28)
    sag = np.clip(weight - push, -5, 5) - 3 * load  # the counterweight hangs back while it is lifted and bends the beam
    m.move('tail', turn=(0, angle + sag, 0))
    m.move('rod', at=(0, 0, -HEAD * np.sin(np.radians(angle + lean)) - .3 * load), turn=(shake(n, 8, 'rod', .5) * strain, 0, 0))
    m.move('well', at=(shake(n, 10, 'well', .7) * strain, 0, 0), size=(1 + .07 * load, 1 + .07 * load, 1 - .05 * load))

    gulp = np.zeros((6, n))
    for start in (58, 111):
        for k in range(6):
            u = ((np.arange(n) - start - 3.5 * k) % n) / 9
            gulp[k] += np.where(u < 1, np.sin(math.pi * np.minimum(u, 1)) ** 1.5, 0)
    for k in range(4):
        m.move(f'pipe-{k}', at=(0, 0, .6 * gulp[k]), size=(1, 1 + .8 * gulp[k], 1 + .8 * gulp[k]))
    jolt = gulp[4] + gulp[5] * .5
    ring = spring(jolt, 4.5, .12)
    m.move('tank', at=(.7 * (ring - jolt), 0, 0), turn=(0, -1.1 * (ring - jolt), 0), size=(1 + .05 * jolt, 1 + .05 * jolt, 1 + .03 * (ring - jolt)))
    m.move('needle', turn=(0, 20 + 75 * spring(.45 * load + .9 * jolt, 2.4, .2), 0))

    f = np.arange(n)
    pour, thick = np.zeros(n), np.zeros(n)
    fallen = np.zeros(n)
    wet = np.zeros(n)
    for start, long in ((79, 21), (7, 25)):  # after the second stroke the gush is the larger one
        u = (f - start) % n
        pour += np.where(u < long + 5, np.clip(u / 4, 0, 1) ** 1.6, 0)
        fallen += np.where(u < long + 5, np.clip((u - long) / 5, 0, 1) ** 1.7, 0)
        thick += np.where(u < long + 5, np.interp(u, (0, 5, long * .55, long), (.9, 1.2, .95, .35)), 0)
        wet += np.where((u > 3) & (u < long + 9), np.interp(u, (3, 6, long * .6, long + 9), (0, 1.15, .75, 0)), 0)
    beat = 1 + .1 * shake(n, 7, 'pour')
    m.move('gush', at=(0, 0, -(SPOUT[2] - 2) * fallen), size=(thick * beat, thick * (2 - beat) * .76, np.maximum(pour * (1 - fallen), 0)), shown=pour * (1 - fallen) > .02)
    m.move('splash', size=(.55 + .5 * wet, .7 + .3 * wet, wet * (1 + .35 * shake(n, 8, 'splash'))), shown=wet > .05)
    for k, (at, dx, up) in enumerate(((12, -6, 12), (85, 6, 11), (17, 5, 15))):
        long = 11 + k
        u = (f - at) % n
        m.move(f'drop-{k}', at=fall(n, at, long, (0, 0, 0), (dx, .6, -2), up), shown=(u < long) & (u > 0))


def prop_pump():
    m = Machine('prop-pump', (2, 1), 'work', N, still=58, rest={'body': (0, 0, 0), 'arm': PIVOT})
    tank(m)
    pipes(m)
    frame(m)
    beam(m)
    spray(m)
    motion(m)
    return m


MODELS = [prop_pump]
