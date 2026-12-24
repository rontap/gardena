"""prop-furnace: an iron furnace on a stone hearth, a fire mouth with a hinged door, a chimney with a damper.

Working, it is raw heat: the fire breathes in gusts. Each gust sucks the door in and rattles it, throws the
flames up over the lintel, lights the coals, swells the chimney from below and flings the damper open.
"""
import math

import numpy as np

from kit import noise, plain, vec
from machinery import ash, copper, dark, edged, embers, iron, riveted, steel, stone, tongue
from moving import Machine, blob, late, shake, spring, turned

N = 120
FRONT = 67  # the front plate, from the north
MOUTH = (13, 35, 13, 38)  # west, east, sill and lintel
X0, X1, Y0 = 5, 43, 24
TOP = 56


def plate(i, j, w, h, p):
    """Cast plates with soot rising from the mouth."""
    v = noise(p, 7, 'cast') * .7 + noise(p, 2.4, 'pit') * .3
    if p[1] > FRONT - 1 and p[2] > MOUTH[3]:
        v -= .5 * max(0, 1 - abs(p[0] - 24) / 13) * max(0, 1 - (p[2] - MOUTH[3]) / 14)
    return 'i' if v > .6 else 'k' if v < .22 else 'O'


def hot(i, j, w, h, p):
    """The inside of the fire box, glowing low down."""
    v = (p[2] - MOUTH[2]) / 26 + (noise(p, 4, 'glow') - .5) * .6
    return 'F' if v < .08 else 'R' if v < .34 else 'q' if v < .72 else 'k'


def cold(i, j, w, h, p):
    return 'k' if noise(p, 4, 'glow') < .55 else 'O'


def state(on):
    return {'rest': None} if on else {'rest': 'off', 'work': False}


def shell(m, on):
    m.part('ground', **state(on))
    m.box(2, Y0 - 4, 0, 46, FRONT + 6, 7, stone)
    m.box(4, Y0 - 2, 7, 44, FRONT + 3, 9, steel, skip='B')
    m.part('body', (24, 45, 9), **state(on))
    a, b, lo, hi = MOUTH
    for box in ((X0, 9, X1, lo), (X0, hi, X1, 46), (X0, lo, a, hi), (b, lo, X1, hi)):
        x0, z0, x1, z1 = box
        m.poly([vec(x0, FRONT, z0), vec(x1, FRONT, z0), vec(x1, FRONT, z1), vec(x0, FRONT, z1)], plate, (0, 1, 0))
    m.box(X0, Y0, 9, X1, FRONT, 46, plate, skip='SBT')
    for z0, z1, out, paint in ((9, 12, 1.4, riveted(copper, 6, 'T', 'Q')), (42, 47, 1.6, riveted(copper, 6, 'T', 'Q')), (47, 49, 2.2, plain('s'))):
        m.box(X0 - out, Y0 - out, z0, X1 + out, FRONT + out, z1, paint, skip='')
    for x in (X0, X1 - 3):  # corner straps
        for y in (Y0 - 1, FRONT - 2):
            m.box(x - 1 if x == X0 else x + 1, y, 12, x + 2 if x == X0 else x + 4, y + 3, 42, riveted(iron, 4), skip='BT')
    for k in range(3):  # cooling ribs on both sides and the back
        y = 30 + 13 * k
        m.box(X0 - 2, y, 14, X0, y + 3, 40, steel, skip='EBT')
        m.box(X1, y, 14, X1 + 2, y + 3, 40, steel, skip='WBT')
    for x in (13, 24, 35):
        m.box(x - 1.5, Y0 - 2, 14, x + 1.5, Y0, 40, steel, skip='SBT')
    for box in ((a - 2.5, lo - 2, a, hi + 2.5), (b, lo - 2, b + 2.5, hi + 2.5), (a, hi, b, hi + 2.5), (a, lo - 2, b, lo)):
        m.box(box[0], FRONT, box[1], box[2], FRONT + 2.4, box[3], steel, skip='N')
    inside = hot if on else cold
    deep = 44
    q = lambda x, y, z: vec(x, y, z)
    for pts, out in (([q(a, deep, lo), q(b, deep, lo), q(b, deep, hi), q(a, deep, hi)], (0, 1, 0)),
                     ([q(a, deep, lo), q(a, FRONT, lo), q(a, FRONT, hi), q(a, deep, hi)], (1, 0, 0)),
                     ([q(b, deep, lo), q(b, FRONT, lo), q(b, FRONT, hi), q(b, deep, hi)], (-1, 0, 0)),
                     ([q(a, deep, hi), q(b, deep, hi), q(b, FRONT, hi), q(a, FRONT, hi)], (0, 0, -1)),
                     ([q(a, deep, lo), q(b, deep, lo), q(b, FRONT, lo), q(a, FRONT, lo)], (0, 0, 1))):
        m.poly(pts, inside, out)
    # the shoulder under the chimney
    m.hull([(x, y, 49) for x in (8, 40) for y in (27, 64)] + [(x, y, TOP) for x in (12, 36) for y in (31, 59)], plate)
    m.box(11, 30, TOP - 1, 37, 60, TOP + 1.6, riveted(copper, 6, 'T', 'Q'), skip='')


def door(m, on):
    """Hinged on the west side of the mouth; shut at rest, thrown back while the fire burns."""
    a, b, lo, hi = MOUTH
    m.part('door', (a - 1.5, FRONT + 3, (lo + hi) / 2), 'body', **state(on))
    turn = math.radians(-100 if on else 0)
    c, s = math.cos(turn), math.sin(turn)

    def slab(u0, u1, v0, v1, z0, z1, paint):
        pts = [(a - 1.5 + u * c + v * s, FRONT + 3 - u * s + v * c, z) for u in (u0, u1) for v in (v0, v1) for z in (z0, z1)]
        m.hull(pts, paint)
    slab(0, 25, 0, 2, lo - 1.4, hi + 1.4, edged(dark, 'i'))
    for z in (lo + 3, hi - 6):
        slab(-1, 21, 2, 3, z, z + 3, steel)
    for k in range(3):  # draught slits
        slab(7 + 5 * k, 9 + 5 * k, 2, 2.6, lo + 9, hi - 9, plain('F' if on else 'k'))
    slab(20.5, 22.5, 2, 4.6, 24, 30, steel)


def chimney(m, on):
    x, y = 24, 45
    m.part('throat', (x, y, TOP + 1), 'body', **state(on))
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 1, 9.5), (TOP + 4, 7.6), (TOP + 14, 7)], 10, steel)
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 13, 7), (TOP + 13.4, 8.4), (TOP + 16, 8.4), (TOP + 16.4, 6.6)], 10, riveted(copper, 5, 'T', 'Q'), dark, dark)
    m.part('stack', (x, y, TOP + 15), 'throat', **state(on))
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 15, 6.6), (TOP + 28, 6.2)], 10, steel)
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 27, 6.4), (TOP + 28, 10), (TOP + 32, 10), (TOP + 32.4, 8)], 10, iron, dark)
    m.poly([vec(x + 8.6 * math.cos((k + .5) * math.pi / 5), y + 8.6 * math.sin((k + .5) * math.pi / 5), TOP + 32.4) for k in range(10)],
           lambda i, j, w, h, p: 'k' if math.hypot(p[0] - x, p[1] - y) < 6 else 'i', (0, 0, 1))
    m.part('damper', (x, y - 9, TOP + 33), 'stack', **state(on))
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 32.8, 8.8), (TOP + 34, 8.8), (TOP + 36, 3)], 10, steel, dark, steel)
    m.box(x - 2.5, y - 11, TOP + 31, x + 2.5, y - 8, TOP + 35, iron, skip='')
    turned(m, (x, y, 0), (0, 0, 1), [(TOP + 36, 1.4), (TOP + 38.4, 1.8)], 6, iron, None, iron)


def fire(m):
    a, b, lo, hi = MOUTH
    lumps = [(17, 60, 3.6, 3.4), (24, 62, 4.2, 3.6), (31, 60, 3.6, 3.2), (20, 53, 4, 4.6), (28, 53, 4.2, 4.8), (24, 47.5, 3.4, 5)]
    m.part('crust')
    for k, (x, y, r, h) in enumerate(lumps):
        blob(m, (x, y, lo), (r, r, h), ash, 6, half=True, turn=k * .3)
    for k, group in enumerate(((0, 4), (1, 5), (2, 3))):
        mid = lumps[group[0]]
        m.part(f'coals-{k}', (24, 55, lo), glow=True)
        for g in group:
            x, y, r, h = lumps[g]
            blob(m, (x, y, lo), (r * 1.05, r * 1.05, h * 1.08), embers, 6, half=True, turn=g * .3 + .5)
    for k, (x, y, r, h, bend) in enumerate(FLAMES):
        m.part(f'flame-{k}', (x, y, lo + 1), glow=True)
        tongue(m, (x, y, lo + 1), r, h, bend, f'fire{k}')
    m.part('blaze', (24, 45, TOP + 31), 'stack', glow=True)
    tongue(m, (22.6, 47, TOP + 30), 4.4, 17, (-2, 6), 'top')
    tongue(m, (26.4, 48, TOP + 30), 3.4, 12, (4, 5), 'side')
    for k in range(4):
        m.part(f'ember-{k}', (24, 64, 30), glow=True)
        s = 1.1 - .12 * k
        m.box(24 - s, 64 - s, 30 - s, 24 + s, 64 + s, 30 + s, plain('y' if k % 2 else 'F'), skip='')


FLAMES = [(18.6, 50, 5, 25, (2, 4)), (29.6, 50, 5, 27, (-2, 5)), (24, 54, 6, 24, (0, 6)), (18.5, 59, 3.8, 18, (-1, 5)), (29.5, 59, 4, 19, (1, 5)), (24, 62, 3, 12, (0, 3))]


def motion(m):
    n = N
    f = np.arange(n)
    # three gusts of unlike strength; each is a short drawing-in and then the roar
    gust = sum(np.where((f - s) % n < long, np.interp((f - s) % n, (0, 5, 10, long * .55, long), (0, -.3, 1, .7, 0)), 0) * big for s, long, big in ((4, 38, .8), (40, 30, .55), (68, 52, 1.2)))
    roar = spring(gust, 3, .3)
    for k, (x, y, r, h, bend) in enumerate(FLAMES):
        a, b, c = shake(n, 3 + k * .45, f'a{k}'), shake(n, 5.5 + k * .3, f'b{k}'), shake(n, 4 + k * .4, f'c{k}')
        lick = late(roar, k * .7)
        out = np.clip(lick, 0, 2)
        m.move(f'flame-{k}', at=(.8 * a, .5 * b, 0), turn=((4 + 25 * out * (y > 57) + 7 * out + 6 * b), 9 * a, 25 * c),
               size=(1 - .13 * a + .08 * out, 1 + .12 * b + .08 * out, np.maximum(.68 + .42 * lick + .22 * a + .16 * b, .3)))
    for k in range(3):
        beat = np.clip(.92 + .16 * late(roar, 2 + 3 * k) + .1 * shake(n, 1.6, f'coal{k}'), .8, 1.25)
        m.move(f'coals-{k}', size=(.96 + .06 * beat, .96 + .06 * beat, beat))
    # the draught pulls the door towards the mouth, then the roar throws it back; it rattles on its hinges all the while
    pull = spring(np.where(gust < 0, -gust * 42, -gust * 7), 2, .2)
    rattle = shake(n, 9, 'door', 3.4) * np.clip(np.abs(roar), .15, 1.2)
    m.move('door', turn=(shake(n, 9, 'hang', .8) * np.abs(roar), 0, np.clip(pull + rattle, -6, 11)))
    buzz = np.clip(np.abs(roar), 0, 1.3)
    m.move('body', at=(shake(n, 10, 'bx', .35) * buzz, 0, 0), size=(1 + .014 * roar, 1 + .014 * roar, 1 + .02 * roar))
    m.move('throat', size=(1 + .2 * late(roar, 3), 1 + .2 * late(roar, 3), 1 + .05 * late(roar, 3)))
    m.move('stack', at=(shake(n, 9, 'sx', .8) * late(buzz, 5), 0, 0), turn=(0, shake(n, 7, 'st', 2) * late(buzz, 5), 0),
           size=(1 + .04 * late(roar, 6), 1 + .04 * late(roar, 6), 1 + .05 * late(roar, 6)))
    lift = np.clip(late(gust, 7), 0, 2) * 34 * (1 + .25 * shake(n, 6, 'flap'))
    flap = np.maximum(0, spring(lift, 3, .3)) + 2 * np.abs(shake(n, 8, 'tick'))
    m.move('damper', turn=(-np.minimum(flap, 60), 0, 0))
    up = np.clip((late(roar, 8) - .55) * 2.2, 0, 1.25) * (1 + .3 * shake(n, 6, 'blaze'))
    m.move('blaze', turn=(8 * shake(n, 5, 'by'), 12 * shake(n, 4, 'bx2'), 0), size=(.55 + .45 * up, .55 + .45 * up, up), shown=up > .06)
    for k, (start, long, x, side) in enumerate(((10, 34, -5, -5), (73, 44, 3, 6), (79, 40, -3, -9), (46, 32, 5, 4))):
        u = ((f - start) % n) / long
        on = u < 1
        wind = np.sin(u * 9 + k) * 2.4 * u
        m.move(f'ember-{k}', at=((x + side * u + wind) * on, (3 + 20 * u - 6 * u * u) * on, (-6 + 62 * u ** .8) * on), turn=(u * 500 * on, u * 300 * on, 0), size=[(1.25 - u) * on + .001] * 3, shown=on & (f != start))


def prop_furnace():
    m = Machine('prop-furnace', (1, 2), 'on', N, still=82, rest=('off',))
    for on in (False, True):
        shell(m, on)
        door(m, on)
        chimney(m, on)
    fire(m)
    motion(m)
    m.mark('fx-smoke', (24, 45, TOP + 36), 'stack')
    return m


MODELS = [prop_furnace]
