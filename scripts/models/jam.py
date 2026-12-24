"""prop-jam: a wide copper pan on a cream enamel range, stirred from a wooden gallows with a flywheel.

Working, it is sticky and boiling: the paddle drags through the jam, sticks, bends the gallows after it and tears
loose with a jerk. Fruit turns over in the boil, bubbles burst and spit over the rim, drops creep down the copper.
"""
import math

import numpy as np

from kit import Swatch, noise, plain, rnd, vec
from machinery import dark, edged, embers, fall, iron, plank, steel
from moving import Machine, blob, bump, curve, late, shake, spring, tube, turned

N = 140
P = (24, 22)  # the middle of the pan
FOOT, RIM, JAM = 28, 42, 39.6
LEVEL = [(FOOT, 12), (31, 15), (36, 17), (RIM - 1.4, 18)]  # the outside of the pan
TOP = 68  # the arm of the gallows

wood = plank('jam-wood', body='D', lit='d', low='o')
pale = plank('jam-pale', body='W', lit='h', low='d')
thick = lambda i, j, w, h, p: 'b' if noise((i, j, 0), 2.1, 'jamglint') > .82 else 'Q' if noise((i, j, 0), 3.2, 'jamdeep') < .3 else 'R' if noise((i, j, 0), 2.4, 'jammid') < .34 else 'r'
JELLY = Swatch(16, thick)
film = Swatch(12, lambda i, j, w, h, p: 'b' if noise((i, j, 0), 2, 'film') > .7 else 'r')
skin = Swatch(14, lambda i, j, w, h, p: 'H' if noise((i, j, 0), 1.8, 'sheen') > .8 else 'b' if noise((i, j, 0), 2.6, 'skin') > .4 else 'r')
berry = Swatch(10, lambda i, j, w, h, p: 'q' if noise((i, j, 0), 2, 'berry') < .4 else 'p' if noise((i, j, 0), 2, 'skin') > .62 else 'Q')
apricot = Swatch(10, lambda i, j, w, h, p: 'W' if noise((i, j, 0), 2, 'fruit') < .3 else 'y')


def copper(i, j, w, h, p):
    """Copper scoured bright, duller in broad patches."""
    v = noise(p, 7, 'scoured') * .7 + noise(p, 2.2, 'hammered') * .3
    return 'h' if v > .8 else 'W' if v > .62 else 'R' if v < .3 else 'T'


def enamel(i, j, w, h, p):
    """Cream enamel on iron, chipped at the edges, with jam burnt on near the top."""
    if min(i, w - 1 - i) == 0 or j == h - 1:
        return 'm'
    if min(i, w - 1 - i, j, h - 1 - j) < 3 and noise(p, 2.4, 'chip') > .74:
        return 'i'
    if p[2] > 22 - 7 * noise((p[0] + p[1], 0, 0), 2.6, 'burnt') and noise((p[0] + p[1], 0, 0), 2.6, 'burnt') > .74:
        return 'R'
    v = noise(p, 6, 'enamel')
    return 'H' if v > .56 else 's' if v < .26 else 'h'


def stove(m):
    x, y = P
    m.part('range', rest='main')
    for a in (6, 36):
        for b in (10, 31):
            m.box(a, b, 0, a + 6, b + 5, 5, dark, skip='')
    m.box(5, 9, 4, 43, 37, 24, enamel, skip='')
    m.box(4, 8, 23, 44, 38, 26, edged(iron, 'O'), skip='')
    m.box(4.4, 8.4, 4, 43.6, 37.6, 6.4, iron, skip='')
    for s, a in ((-1, 5), (1, 43)):  # a fire door on both short sides
        lo, hi = sorted((a, a + s * 1.4))
        m.box(lo, 13, 8, hi, 30, 21, edged(iron, 'O'), skip='')
        lo, hi = sorted((a + s * 1.4, a + s * 1.8))
        for k in range(3):
            m.box(lo, 15.5, 10 + 3.4 * k, hi, 27.5, 11.8 + 3.4 * k, plain('k'), skip='')
        lo, hi = sorted((a + s * 1.4, a + s * 3))
        m.box(lo, 28, 13, hi, 29.4, 17, steel, skip='')
    turned(m, (x, y, 26), (0, 0, 1), [(0, 14), (1.2, 14), (1.2, 11)], 12, dark, None, plain('k'))
    for k in range(4):
        a = (k + .5) * math.pi / 2
        m.box(x + 12.4 * math.cos(a) - 1.6, y + 12.4 * math.sin(a) - 1.6, 26, x + 12.4 * math.cos(a) + 1.6, y + 12.4 * math.sin(a) + 1.6, 30, iron, skip='')
    # the shelf in front, with a jar set under the drip
    m.box(3, 38, 10, 45, 47, 12, pale, skip='')
    for a in (7, 37):
        m.beam((a + 1.5, 37.4, 2.6), (a + 1.5, 45, 10), 3, 2.4, wood, up=(0, 1, 1), skip='')
    m.poly([vec(16, 40, 12.1), vec(27, 40, 12.1), vec(27, 46.6, 12.1), vec(16, 46.6, 12.1)],
           lambda i, j, w, h, p: 'R' if noise(p, 2.4, 'pool') > .5 + abs(p[0] - 21.5) * .04 else 'h' if noise(p, 2, 'w') > .7 else 'W', (0, 0, 1))
    # a basket of fruit on the back
    m.box(7, 3.4, 13, 20, 9, 20, lambda i, j, w, h, p: 'o' if (i // 2 + j // 2) % 4 == 0 else 'd' if (i // 2 + j // 2) % 2 else 'W', skip='')
    for k, (a, b, c) in enumerate(((9.4, 6, 20), (13, 6.4, 20.6), (16.8, 5.6, 20), (11.4, 6, 22), (15, 6, 22.4))):
        blob(m, (a, b, c), (2.2, 2.2, 2.2), apricot if k % 2 else berry, 6, turn=k * .3)


def pan(m):
    x, y = P
    m.part('pan', (x, y, FOOT), rest='main')
    r = lambda z: float(np.interp(z, *zip(*LEVEL)))

    def side(i, j, w, h, p):
        a = math.atan2(p[1] - y, p[0] - x)
        run = noise((a * 9, 0, 0), 1.5, 'dribble')
        if run > .62 and p[2] > RIM - 2 - 26 * (run - .58):
            return 'R' if noise(p, 2, 'dr') < .6 else 'r'
        return 'Q' if p[2] < 30 + 2 * noise(p, 3, 'soot') else copper(i, j, w, h, p)
    turned(m, (x, y, 0), (0, 0, 1), LEVEL, 14, side, dark, turn=0)
    turned(m, (x, y, 0), (0, 0, 1), [(RIM - 1.8, 17.6), (RIM - 1.4, 19.2), (RIM + .4, 19.2), (RIM + .6, 18.4)], 14, lambda i, j, w, h, p: 'T' if noise(p, 4, 'lip') > .4 else 'R', turn=0)
    ring = lambda q, z: [vec(x + q / math.cos(math.pi / 14) * math.cos(k * math.pi / 7), y + q / math.cos(math.pi / 14) * math.sin(k * math.pi / 7), z) for k in range(14)]
    a, b, c = ring(18.5, RIM + .6), ring(16.6, RIM - .2), ring(15.6, 34)
    for k in range(14):
        q = (k + 1) % 14
        m.poly([a[k], a[q], b[q], b[k]], plain('T'), (0, 0, 1))
        mid = (b[k] + b[q]) / 2 - vec(x, y, RIM)
        m.poly([b[k], b[q], c[q], c[k]], lambda i, j, w, h, p: 'R' if p[2] < 40.4 + noise(p, 2, 'tide') else 'Q', -mid)
    for s in (-1, 1):  # ears to lift it by, wound with cord
        tube(m, [(x + s * 18, y - 6, 39), (x + s * 21.4, y - 4.6, 41), (x + s * 22, y, 41.6), (x + s * 21.4, y + 4.6, 41), (x + s * 18, y + 6, 39)], 1.3, 5, pale)
    m.part('jam', (x, y, JAM), 'pan', rest='main')
    rows = [(16.4, -.6), (12.6, .9), (8.6, -.3), (4.4, 1.3)]  # a furrow where the paddle runs
    pts = [[vec(x + q * math.cos(k * math.pi / 7), y + q * math.sin(k * math.pi / 7), JAM + z + .5 * math.sin(k * 1.9 + q)) for k in range(14)] for q, z in rows]

    def swirl(i, j, w, h, p):
        far, a = math.hypot(p[0] - x, p[1] - y), math.atan2(p[1] - y, p[0] - x) / (2 * math.pi)
        fold = (a * 3 - far * .13) % 1
        v = noise(p, 2.6, 'fold')
        if fold < .13 and v > .4:
            return 'H' if v > .66 else 'b'
        if .5 < fold < .78:
            return 'Q' if v < .62 else 'R'
        return 'R' if v < .3 else 'r'
    for lo, hi in zip(pts, pts[1:]):
        for k in range(14):
            q = (k + 1) % 14
            m.poly([lo[k], lo[q], hi[q]], swirl, (0, 0, 1))
            m.poly([lo[k], hi[q], hi[k]], swirl, (0, 0, 1))
    for k in range(14):
        m.poly([pts[3][k], pts[3][(k + 1) % 14], vec(x, y, JAM + 1.4)], swirl, (0, 0, 1))


def gallows(m):
    x, y = P
    m.part('gallows', (x, 6, 4), rest='main')
    m.box(x - 3, 3, 0, x + 3, 8.4, TOP + 5, wood, skip='')
    m.box(x - 3.6, 2.4, 14, x + 3.6, 9, 17, edged(iron, 'O'), skip='')
    m.beam((x, 3.4, TOP - 1.6), (x, y + 6, TOP - 1.6), 5, 5, wood, skip='')
    m.beam((x, 7.4, TOP - 14), (x, 16, TOP - 1), 3, 3, pale, up=(0, -1, 1), skip='ends')
    m.box(x - 4.4, y - 4.4, TOP - 5, x + 4.4, y + 4.4, TOP - 1, edged(iron, 'O'), skip='')
    m.box(x - 3.6, y - 3.6, TOP + 3, x + 3.6, y + 3.6, TOP + 5, edged(iron, 'O'), skip='')
    turned(m, (x - 9.6, y, TOP - 3), (1, 0, 0), [(0, 1.4), (6, 1.4)], 6, steel, steel)
    # a skimmer on a hook
    m.beam((x - 2, 9.4, TOP - 6), (x - 2, 9.4, TOP - 20), 1.2, 1, steel, up=(0, 1, 0), skip='')
    turned(m, (x - 2, 9, TOP - 22.4), (0, 1, 0), [(0, 3), (1, 3.4)], 8, copper, copper, lambda i, j, w, h, p: 'q' if i % 2 and j % 2 else 'T')
    m.part('flywheel', (x - 10.6, y, TOP - 3), 'gallows', rest='main')
    c = vec(x - 10.6, y, TOP - 3)
    rim = [c + 9 * vec(0, math.cos(k * math.pi / 6), math.sin(k * math.pi / 6)) for k in range(12)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        m.beam(a, b, 2, 2, iron, up=c - (a + b) / 2, skip='ends')
    for k in range(0, 12, 3):
        m.beam(c, rim[k], 1.6, 1.4, steel, up=(1, 0, 0), skip='ends')
    turned(m, c - vec(1.4, 0, 0), (1, 0, 0), [(0, 2.4), (2.8, 2.4)], 6, dark, dark, dark)
    turned(m, rim[1] - vec(6, 0, 0), (1, 0, 0), [(0, 1.7), (5, 1.4)], 6, pale, plain('W'))


def stirrer(m):
    x, y = P
    m.part('stirrer', (x, y, TOP - 5), 'gallows', rest='main')
    turned(m, (x, y, 49), (0, 0, 1), [(0, 1.7), (TOP - 54, 1.7)], 6, steel, steel)
    m.box(x - 3, y - 2, 49.4, x + 13, y + 2, 52, edged(iron, 'O'), skip='')
    m.box(x - 7, y - 2.6, 49, x - 3, y + 2.6, 53, dark, skip='')
    m.part('paddle', (x + 10, y, 50.6), 'stirrer', rest='main')
    m.beam((x + 10, y, 55), (x + 10, y, 38), 2.6, 2.4, pale, up=(0, 1, 0), skip='')
    m.box(x + 5, y - .4, 32.4, x + 15, y + 1.6, 42.4, lambda i, j, w, h, p: 'R' if p[2] < 40 + noise(p, 2, 'dipped') * 2 else pale(i, j, w, h, p), skip='')


def boiling(m):
    x, y = P
    m.part('fire', glow=True)
    turned(m, (x, y, 27.2), (0, 0, 1), [(0, 11.4), (1.4, 10.6)], 12, embers)
    for s, a in ((-1, 3.1), (1, 44.9)):
        for k in range(3):
            m.poly([vec(a, 15.5, 10 + 3.4 * k), vec(a, 27.5, 10 + 3.4 * k), vec(a, 27.5, 11.8 + 3.4 * k), vec(a, 15.5, 11.8 + 3.4 * k)], embers, (s, 0, 0))
    m.part('wake', (x, y, JAM), 'pan')  # heaped up in front of the paddle, which moves clockwise from above
    blob(m, (x + 9.4, y + 4.6, JAM - .6), (5.4, 3.8, 4.4), JELLY, 7, half=True)
    blob(m, (x + 12, y + 1.6, JAM - .6), (3, 3.4, 2.8), JELLY, 6, half=True)
    for k, (a, b) in enumerate(ROLL):
        m.part(f'roll-{k}', (x + a, y + b, JAM), 'pan')
        c = vec(x + a, y + b, JAM)
        blob(m, c, (4.6, 4.2, 4), JELLY, 7)
        for q, d in enumerate(((3, 1, 2), (-2.6, -1.4, 2.4), (1, 2.4, -2.6), (-3, 1.6, -1.6))):
            blob(m, c + vec(*d), (2, 2, 2), berry if (k + q) % 2 else apricot, 5)
    for k, (a, b, r) in enumerate(BUBBLE):
        m.part(f'bubble-{k}', (x + a, y + b, JAM + .4), 'pan')
        blob(m, (x + a, y + b, JAM), (r, r, r * 1.15), skin, 8, half=True)
        m.box(x + a - r * .6, y + b + r * .2, JAM + r * .76, x + a - r * .6 + 1.7, y + b + r * .2 + 2.2, JAM + r * .76 + .9, plain('H'), skip='')
    for k in range(3):
        m.part(f'spit-{k}', (x, y, JAM + 2))
        blob(m, (x, y, JAM + 2), (1.6, 1.6, 1.8), film, 5)
    for k, a in enumerate(RUN):
        d = vec(math.cos(a), math.sin(a), 0)
        s = vec(x, y, RIM - .4) + d * 19.4
        m.part(f'run-{k}', s)
        blob(m, s, (2, 2, 2.4), film, 6)
        turned(m, s, (0, 0, 1), [(0, 1.5), (3.4, .9), (6, 0)], 5, film)


ROLL = ((-9, 6), (3, 10), (-3, -9))
BUBBLE = ((-4, 9.6, 5.4), (8, 7, 4.6), (-9.6, 0, 5))
RUN = (1.72, 1.05)
JARS = ((9.4, 42.6, 'R', 'H'), (32, 42.4, 'p', 'y'), (39.6, 42.8, 'y', 'r'))


def jar(m, x, y, z, jam, cloth):
    """A jar under a cloth tied with string; cloth None: open and part full."""
    glass = lambda i, j, w, h, p: 'H' if 1.4 < p[2] - z < 5.6 and i == 1 and 0 < p[0] - x + 2 < 2 and p[1] > y else ('q' if jam == 'p' else 'W' if jam == 'y' else 'Q') if noise(p, 2, 'pips') < .3 else jam if p[2] - z < 7.6 else 'w'
    turned(m, (x, y, z), (0, 0, 1), [(0, 3), (.8, 3.4), (7, 3.4), (8.6, 2.7)], 8, glass)
    if cloth:
        spot = lambda i, j, w, h, p: 'H' if cloth != 'H' and (i + j) % 3 == 0 else 'r' if cloth == 'H' and (i % 3 == 0 or j % 3 == 0) else cloth
        turned(m, (x, y, z + 7.8), (0, 0, 1), [(0, 3.9), (1.6, 3), (3, 2.6)], 8, spot, None, spot)


def shelf(m):
    m.part('open-jar', rest='main')
    turned(m, (21.6, 42.6, 12), (0, 0, 1), [(0, 3), (.8, 3.6), (6.4, 3.6), (7.4, 3.2)], 8, lambda i, j, w, h, p: 'R' if p[2] < 16.6 else 'H' if i < 2 else 'w', None, lambda i, j, w, h, p: 'r')
    for k, (x, y, jam, cloth) in enumerate(JARS):
        m.part(f'jar-{k}', (x, y, 12), rest='main')
        jar(m, x, y, 12, jam, cloth)


def motion(m):
    n = N
    f = np.arange(n)
    zero = lambda v: v - v[0]
    x, y = P
    # one round: the paddle drags, sticks fast twice and tears loose
    turn = curve(n, (0, 0, 's'), (16, 32, 's'), (30, 74, 's'), (40, 82, 'l'), (50, 85, 'l'), (56, 172, 'd'), (64, 186, 's'), (84, 236, 's'), (96, 246, 'l'), (107, 249, 'l'), (113, 330, 'd'), (124, 348, 's'), gain=360)
    # what holds it: builds up while it sticks, gone in a moment
    strain = curve(n, (0, .16, 's'), (24, .3, 's'), (34, .5, 's'), (50, 1.15, 'l'), (52, 0, 'l'), (70, .2, 's'), (88, .5, 's'), (107, 1.3, 'l'), (109, 0, 'l'), (124, .1, 's'))
    tremble = np.clip(strain - .4, 0, 1) ** 1.3
    m.move('stirrer', turn=(0, 0, -(turn + zero(1.6 * shake(n, 9, 'stuck') * tremble))))
    held = spring(strain, 3.6, .16)
    m.move('paddle', turn=(zero(-19 * held), zero(3 * shake(n, 5, 'paddle') * (.3 + strain)), 0), at=(0, 0, zero(1.2 * np.clip(-held, 0, 1))))
    # the gallows is pulled the way the paddle hangs back
    at = np.radians(turn)
    pull = spring(strain, 2.7, .12)
    lean = 2 * pull
    m.move('gallows', turn=(zero(lean * -np.sin(at - .5) + 1 * shake(n, 9, 'gx') * tremble), zero(lean * np.cos(at - .5) + 1 * shake(n, 8, 'gy') * tremble), zero(2 * pull)))
    wheel = turn / 360 * 3 * 360
    m.move('flywheel', turn=(wheel + zero(spring(3 * tremble * shake(n, 6, 'fly'), 4, .4)), 0, 0))

    boil = 1 + .4 * shake(n, 1.2, 'boil')
    heave = shake(n, 2.3, 'heave', .55) * boil
    even = f / n * 360
    slow = even + spring(late(turn - even, 3), .9, .5)
    m.move('jam', at=(0, 0, zero(heave)), turn=(zero(2 * np.sin(np.radians(slow)) + shake(n, 3, 'jx', .8)), zero(2 * np.cos(np.radians(slow)) + shake(n, 3.4, 'jy', .8)), -zero(slow)))
    m.move('pan', at=(zero(.3 * shake(n, 9, 'px')), zero(.3 * shake(n, 8, 'py')), zero(.24 * np.abs(shake(n, 9, 'pz')))),
           turn=(zero(.9 * pull * -np.sin(at) + .3 * shake(n, 7, 'prx')), zero(.9 * pull * np.cos(at) + .3 * shake(n, 8, 'pry')), zero(-2.2 * pull)))
    pile = np.clip(spring(strain, 1.8, .5), 0, 1.4)
    grow = np.clip(np.minimum(f / 8, (n - f) / 8), 0, 1)
    m.move('wake', at=(0, 0, heave * .6), turn=(0, 0, -(turn - 3)), size=(grow, grow, grow * (.3 + .95 * pile)))

    for k, rounds in enumerate((((4, 28), (46, 26), (92, 32)), ((22, 30), (64, 24), (106, 30)), ((12, 26), (54, 30), (98, 28)))):
        up, spin, seen = np.full(n, -4.6), np.zeros(n), np.zeros(n)
        for start, long in rounds:
            u = ((f - start) % n) / long
            on = u < 1
            up = np.where(on, -4.6 + 5.8 * np.sin(math.pi * np.clip(u, 0, 1)) ** .7, up)
            spin = np.where(on, 40 + 300 * u ** .9, spin)
            seen += on
        big = np.clip(.45 + .11 * (up + 4.6), 0, 1)
        out = math.degrees(math.atan2(ROLL[k][1], ROLL[k][0]))
        m.move(f'roll-{k}', at=(ROLL[k][0] * .02 * up, ROLL[k][1] * .02 * up, up + heave * .5), turn=(spin * math.cos(math.radians(out)), spin * .7, 0),
               size=(big, big, big), shown=seen)

    for k, rounds in enumerate((((3, 18), (40, 12), (70, 12), (100, 18)), ((14, 11), (47, 12), (80, 18), (120, 11)), ((8, 12), (28, 15), (62, 20), (110, 16)))):
        wide, high = np.zeros(n), np.zeros(n)
        for start, long in rounds:
            u = (f - start) % n
            swell = np.where(u < long, np.clip(u / long, 0, 1) ** .8, 0)
            burst = np.clip((u - long) / 3, 0, 1)
            here = u < long + 3
            wide += here * np.where(u < long, swell, 1 + .4 * burst)
            high += here * np.where(u < long, swell * (1 + .08 * np.sin(u * 1.4)), 1 - .94 * burst)
        m.move(f'bubble-{k}', at=(0, 0, heave * .7), size=(wide, wide, high), shown=wide > .03)
    # each spit leaves with a burst; two of them clear the rim and land on the shelf
    spits = ((21, 11, (-4, 9, 0), (-9, 14, -2), 15), (59, 13, (8, 7, 0), (3, 4, -1), 20), (98, 15, (8, 7, 0), (12, 21.6, -28.2), 17))
    for k, (start, long, a, b, up) in enumerate(spits):
        u = (f - start) % n
        go = fall(n, start, long, a, b, up)
        flat = np.clip((u - long) / 3, 0, 1)
        off = u < long + 12
        gone = 1 - np.clip((u - long - 4) / 8, 0, 1)
        place = [np.where(u < long, a[q] + go[q], b[q]) for q in (0, 1)] + [np.where(u < long, go[2], b[2])]
        m.move(f'spit-{k}', at=place, turn=(0, 0, 0), size=((1 + .7 * flat) * gone, (1 + .7 * flat) * gone, (1.25 - 1.05 * flat) * gone), shown=off)

    # drops creep down the copper, hang from its edge and let go
    for k, (start, keys) in enumerate(((8, ((0, 0), (16, .1), (30, .5), (44, .56), (62, 1))), (62, ((0, 0), (12, .16), (24, .22), (44, .8), (56, 1))))):
        u = (f - start) % n
        hang = keys[-1][0]
        s = np.interp(u, *zip(*keys))
        z = RIM - .4 - s * 13
        r = np.interp(z, *zip(*LEVEL)) + 1.3
        d = vec(math.cos(RUN[k]), math.sin(RUN[k]))
        let = np.clip(u - hang - 14, 0, None)
        drop = np.where(let > 0, -.5 * 380 * (let / 25) ** 2, 0)
        floor = 13 - (RIM - .4 - 13)
        size = np.interp(u, (0, 10, hang, hang + 13), (0, .8, 1, 1.15))
        long = np.interp(u, (0, 14, 30, hang, hang + 6, hang + 13, hang + 15), (.4, 1.5, 1.1, 1.4, .9, 1.35, 1.1))
        out = r - 19.4 + 1.6 * (let > 0)
        m.move(f'run-{k}', at=(out * d[0], out * d[1], z - (RIM - .4) + np.maximum(drop, floor)), size=(size, size, size * long), shown=(u > 0) & (drop > floor))

    quake = .35 + .5 * boil * .5 + 1.4 * tremble + sum(bump(n, at, 2, 9) for at in (53, 110))
    for k in range(3):
        a, b = shake(n, 9, f'jar{k}'), shake(n, 8, f'jarb{k}')
        m.move(f'jar-{k}', at=(zero(.35 * a * quake), 0, zero(.5 * np.abs(b) * quake)), turn=(zero(2 * a * quake), zero(2.4 * b * quake), zero(5 * spring(shake(n, 3, f'jarz{k}') * quake, 3, .4))))


def prop_jam():
    m = Machine('prop-jam', (1, 1), 'work', N, still=57)
    stove(m)
    pan(m)
    gallows(m)
    stirrer(m)
    shelf(m)
    boiling(m)
    motion(m)
    m.mark('fx-steam', (P[0], P[1], JAM + 4))
    return m


MODELS = [prop_jam]
