"""prop-barrel: an open oak barrel with a stirring paddle.

Working, it is thick and slow: the paddle is dragged round the rim in heaves, the brew piles up in front
of it and sinks behind it, fat bubbles swell, stand a moment and slump, froth creeps over the edge.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, rnd, vec
from machinery import iron, plank, steel
from moving import Machine, blob, bump, curve, late, spring, turned

N = 150
C = 24
STAVES = 14
SIDE = [(0, 13.6), (6, 15.2), (13, 16.4), (20, 16.8), (27, 16.4), (34, 15.2), (40, 13.6)]  # height, radius
IN = 11.8
TOP = 40
BREW = 37.5


def radius(z):
    return float(np.interp(z, *zip(*SIDE)))


def stave(i, j, w, h, p):
    """One stave to a side, each with its own tone, dark at the joint; the front one stained under the bung."""
    k = int((math.atan2(p[1] - C, p[0] - C) / (2 * math.pi) * STAVES) % STAVES)
    if i == 0:
        return 'o'
    if abs(p[0] - C) < 2.2 and p[1] > C and p[2] < 19 and p[2] > 9 + 5 * noise((p[0], 0, 0), 1.3, 'stain') * abs(p[0] - C):
        return 'p'
    old = rnd('stave', k)
    v = noise((i * 1.4, p[2] / 7, k * 9), 1.5, 'oak')
    if old < .3:
        return 'd' if v > .66 else 'o' if v < .2 else 'D'
    return 'W' if v > .74 else 'D' if v < .26 else 'd'


def brewed(i, j, w, h, p):
    v = noise((i, j, 0), 3.4, 'must') * .7 + noise((i, j, 0), 1.6, 'skin') * .3
    return 'b' if v > .77 else 'q' if v < .33 else 'p'


must = Swatch(18, brewed)
skin = Swatch(12, lambda i, j, w, h, p: 'b' if noise((i, j, 0), 2.2, 'film') > .68 else 'p')
foam = Swatch(12, lambda i, j, w, h, p: 'b' if noise((i, j, 0), 1.5, 'foam') < .2 else 'h' if noise((i, j, 0), 2.4, 'scum') < .4 else 'H')


def shell(m):
    m.part('staves', (C, C, 0), rest='main')
    turned(m, (C, C, 0), (0, 0, 1), SIDE, STAVES, stave, turn=0)
    spot = lambda k, r, z: vec(C + r * math.cos(k / STAVES * 2 * math.pi) / math.cos(math.pi / STAVES),
                               C + r * math.sin(k / STAVES * 2 * math.pi) / math.cos(math.pi / STAVES), z)
    for k in range(STAVES):
        a, b = k, k + 1
        m.poly([spot(a, IN, TOP), spot(b, IN, TOP), spot(b, 13.6, TOP), spot(a, 13.6, TOP)], plain('W' if k % 3 else 'd'), (0, 0, 1))
        inner = [spot(a, IN, TOP), spot(b, IN, TOP), spot(b, IN, 24), spot(a, IN, 24)]
        m.poly(inner, lambda i, j, w, h, p: 'o' if i == 0 or p[2] > 38 else 'q' if p[2] < 36 - 3 * noise(p, 3, 'line') else 'D', vec(C, C, 30) - sum(inner) / 4)
    m.poly([spot(k, IN, 25) for k in range(STAVES)], plain('q'), (0, 0, 1))
    m.part('hoops', (C, C, 0), rest='main')
    for z in (3, 11.5, 26, 34.5):
        a, b = radius(z), radius(z + 3)
        turned(m, (C, C, z), (0, 0, 1), [(0, a - .3), (.3, a + .9), (2.7, b + .9), (3, b - .3)], STAVES, iron, turn=0)
    for z in (12.5, 27):
        m.box(C + 1, C + radius(z), z - .2, C + 3, C + radius(z) + 1.4, z + 1.6, steel, skip='N')
    turned(m, (C, C + 15, 20.5), (0, 1, 0), [(0, 2.4), (3.4, 2)], 8, plank('bung', body='W', lit='h', low='d'), None, plain('W'))


def paddle(m):
    m.part('paddle', (C, C, 26), rest='main')
    foot, grip = vec(C + 3, C + .5, 25.2), vec(C + 18.5, C, 69)
    d = (grip - foot) / np.linalg.norm(grip - foot)
    turned(m, foot, d, [(0, 1.3), (39, 1.3), (39.5, 1.9), (45, 1.9), (46, 1.2)], 6, plank('shaft', body='W', lit='h', low='d'), plain('d'), plain('W'))
    m.beam(foot, foot + d * 15.5, 9, 1.6, plank('blade', 5), up=(1, 0, -.35), skip='')


def brew(m):
    m.part('brew', (C, C, BREW))
    ring = lambda r, z, n=12: [vec(C + r * math.cos(k / n * 2 * math.pi), C + r * math.sin(k / n * 2 * math.pi), z + .5 * math.sin(k * 2.4 + r)) for k in range(n)]
    rows = [ring(12, BREW - .8), ring(8, BREW + .4), ring(4, BREW + 1.1)]
    for lo, hi in zip(rows, rows[1:]):
        for k in range(12):
            q = (k + 1) % 12
            m.poly([lo[k], lo[q], hi[q]], must, (0, 0, 1))
            m.poly([lo[k], hi[q], hi[k]], must, (0, 0, 1))
    mid = vec(C, C, BREW + 1.2)
    for k in range(12):
        m.poly([rows[2][k], rows[2][(k + 1) % 12], mid], must, (0, 0, 1))
    m.part('wake', (C, C, BREW))
    blob(m, (C + 7.5, C - 3.5, BREW - 1), (4.2, 5.4, 4.2), must, 7, half=True)
    blob(m, (C + 4, C - 5, BREW - 1), (3.6, 3.4, 2.6), must, 6, half=True)
    for k, (x, y, r, h) in enumerate(((18, 29, 6, 5.4), (30, 29, 5.6, 5), (22, 17, 6, 5.6))):
        m.part(f'swell-{k}', (x, y, BREW - .5))
        blob(m, (x, y, BREW - .5), (r, r * .86, h), must, 7, half=True)
    for k, (x, y, r) in enumerate(BUBBLES):
        m.part(f'bubble-{k}', (x, y, BREW))
        blob(m, (x, y, BREW - .4), (r, r, r * 1.05), skin, 8, half=True)
        m.box(x - r * .5, y + r * .4, BREW + r * .72, x - r * .5 + 1.8, y + r * .4 + 1.8, BREW + r * .72 + .8, plain('H'), skip='')
    for k, (a, w) in enumerate(((2.1, 1), (4.6, .8))):
        m.part(f'froth-{k}', (C, C, BREW))
        for s, (r, q, up) in enumerate(((9.6, 2.6, 2.4), (9.3, 2.3, 1.9), (9.8, 2, 1.6), (7.2, 1.8, 1.4))):
            t = a + (s - 1.2) * .42 * w
            blob(m, (C + r * math.cos(t), C + r * math.sin(t), BREW - .2), (q, q, up), foam, 6, half=True)
    a = 1.95  # where the froth goes over the edge, front left
    out = vec(math.cos(a), math.sin(a), 0)
    m.part('spill', (C + 12.6 * out[0], C + 12.6 * out[1], TOP + 1.4))
    blob(m, vec(C, C, TOP - .4) + out * 12.6, (3.2, 3, 2.6), foam, 7, half=True)
    path = [vec(C, C, z) + out * (radius(min(z, 40)) + e) for z, e in ((41, .4), (37, 1.3), (31, 1.5), (25, 1.5), (21, 1.2))]
    for k, (a0, b0) in enumerate(zip(path, path[1:])):
        w = (5.4, 3.4, 4.2, 2.6)[k]
        m.beam(a0, b0, w, 1.3, foam, up=out, skip='under' if k < 3 else '')
    blob(m, path[2] + out + vec(1, 0, -1), (2.6, 1.6, 2.2), foam, 6)
    m.part('drip', tuple(path[-1]))
    blob(m, path[-1], (1.7, 1.7, 2.2), foam, 6)


BUBBLES = [(18.5, 26, 5.8), (28, 29, 6.8), (20.5, 31.5, 4), (29.5, 20, 5.2), (20.5, 19, 5)]


def motion(m):
    n = N
    # one round of the paddle in four heaves, each slower to start than the last came to rest
    turn = curve(n, (0, 0, 's'), (12, 6, 's'), (36, 88, 's'), (47, 97, 's'), (74, 190, 's'), (88, 198, 's'), (112, 292, 's'), (122, 298, 's'), (140, 352, 's'), gain=360)
    speed = np.gradient(np.concatenate([turn[-2:] - 360, turn, turn[:2] + 360]))[2:-2]
    push = spring(speed, 1.6, .5)
    m.move('paddle', at=(0, 0, .5 * push / 4), turn=(np.clip(push * 2.6, -3, 13), 1.2 * np.sin(np.radians(turn * 2)), -turn))
    carried = np.arange(n) / n * 360
    slow = carried + spring(turn - carried, .55, .7)
    heave = curve(n, (0, 0, 's'), (34, 1.3, 's'), (62, -.5, 's'), (98, 1.5, 's'), (128, -.7, 's'))
    m.move('brew', at=(0, 0, heave), turn=(2.4 * np.sin(np.radians(slow)), 2.4 * np.cos(np.radians(slow)), -slow))
    pile = np.clip(spring(speed, 1, .6) / 3.2, .12, 1.4)
    m.move('wake', at=(0, 0, heave * .8), turn=(0, 0, -(turn - 4 - 3 * push)), size=(1, .8 + .3 * pile, .25 + pile))
    for k, (at, up) in enumerate(((20, 1), (70, 1.15), (118, .9))):
        lump = bump(n, at + 14, 34, 44)
        m.move(f'swell-{k}', at=(2.5 * np.sin(2 * math.pi * (np.arange(n) - at) / n), 0, heave * .9), turn=(0, 0, -20 * lump), size=(.7 + .35 * lump, .7 + .35 * lump, .15 + up * lump))
    dent = np.zeros(n)
    for k, (start, grow, stand) in enumerate(((4, 34, 14), (44, 44, 16), (92, 24, 8), (110, 30, 12), (74, 26, 10))):
        f = (np.arange(n) - start) % n
        pop = grow + stand
        up = np.where(f < grow, (f / grow) ** .7 * .92, .92 + .1 * np.sin((f - grow) / stand * math.pi * 3) + .1 * (f - grow) / stand)
        sag = np.clip((f - pop) / 5, 0, 1)
        wide, high = up * (1 + .5 * sag), up * (1 - .93 * sag ** .6)
        wobble = 1 + .06 * np.sin(f / 25 * 2 * math.pi * 1.8)
        m.move(f'bubble-{k}', at=(0, 0, heave * .9 + 2.4 * up * (1 - sag)), size=(wide * wobble, wide / wobble, high * (2 - wobble)), shown=f < pop + 7)
        dent += np.where(f >= pop, np.exp(-(f - pop) / 9) * np.sin((f - pop) / 25 * 2 * math.pi * 1.5), 0) * BUBBLES[k][2] / 4
    m.move('froth-0', at=(0, 0, late(heave, 3)), turn=(0, 0, -(slow + 9 * np.sin(np.radians(slow * 2)))), size=(1, 1, .8 + .35 * bump(n, 60, 40, 40)))
    m.move('froth-1', at=(0, 0, late(heave, 5)), turn=(0, 0, -late(slow - carried, 14) - carried), size=(1, 1, .8 + .35 * bump(n, 120, 40, 40)))
    creep = curve(n, (0, .3, 's'), (30, .42, 's'), (44, .46, 's'), (70, .78, 's'), (84, .82, 's'), (106, 1, 'd'), (116, 1.02, 's'), (124, .9, 'l'), (134, .34, 's'))
    m.move('spill', size=(.85 + .2 * bump(n, 60, 50, 60), .85 + .2 * bump(n, 60, 50, 60), creep))
    f = (np.arange(n) - 100) % n
    hang = np.clip(f / 14, 0, 1)
    drop = np.where(f > 16, -.5 * 330 * ((f - 16) / 25) ** 2, 0)
    m.move('drip', at=(0, 0, np.maximum(drop, -20)), size=(hang, hang, hang * (1 + .5 * np.clip((f - 10) / 6, 0, 1)) * np.where(drop <= -20, .25, 1)), shown=(f < 30) & (f > 0))
    breath = spring(.5 * heave / 1.5, 1.2, .4)
    m.move('staves', size=(1 + .034 * breath + .004 * dent, 1 + .034 * breath + .004 * dent, 1 - .02 * breath + .012 * dent))
    m.move('hoops', size=(1 + .014 * breath, 1 + .014 * breath, 1 - .02 * breath + .012 * dent))


def prop_barrel():
    m = Machine('prop-barrel', (1, 1), 'work', N, still=54)
    shell(m)
    paddle(m)
    brew(m)
    motion(m)
    return m


MODELS = [prop_barrel]
