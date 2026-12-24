"""Surfaces and parts the machines share: planks, iron, steel, copper, cog wheels, thumps."""
import math

import numpy as np

from kit import RGB, Swatch, flip, noise, rnd, unit, vec
from moving import euler, turned


def mottled(body, lit, dark, seed, scale=5, low=.3, high=.72):
    """One colour with worn and dull patches."""
    def paint(i, j, w, h, p):
        v = noise((i, j, w * 5 + h), scale, seed) * .65 + noise((i, j, w), 2.2, seed + 'f') * .35
        return lit if v > high else dark if v < low else body
    return paint


iron = mottled('i', 'e', 'O', 'iron', low=.36, high=.8)
steel = mottled('e', 'h', 'i', 'steel', low=.26, high=.78)
dark = mottled('O', 'i', 'k', 'dark', low=.2, high=.68)


def copper(i, j, w, h, p):
    """Beaten copper: broad bright and dull patches that run on from one side to the next."""
    v = noise(p, 9, 'copper') * .75 + noise(p, 2.6, 'beaten') * .25
    return 'T' if v > .6 else 'Q' if v < .33 else 'R'

stone = mottled('n', 'S', 'N', 'stone', scale=3)


def plank(seed, gap=0, body='d', lit='W', low='D', join='o'):
    """Grain along the longer side; gap: a joint every so many pixels across."""
    def paint(i, j, w, h, p):
        a, c = (i, j) if w >= h else (j, i)
        if gap and c % gap == gap - 1:
            return join
        v = noise((a / 5, c, c // gap if gap else w), 1.6, seed)
        return lit if v > .74 else low if v < .28 else body
    return paint


def edged(paint, edge):
    """The same surface with a one-pixel border."""
    return lambda i, j, w, h, p: edge if min(w, h) > 3 and (i in (0, w - 1) or j in (0, h - 1)) else paint(i, j, w, h, p)


def riveted(paint, step=6, head='h', seat='O'):
    """Rivets along the upper and lower edge."""
    def at(i, j, w, h, p):
        if h > 5 and j in (1, h - 2) and i % step == step // 2:
            return head
        if h > 5 and j in (2, h - 1) and i % step == step // 2:
            return seat
        return paint(i, j, w, h, p)
    return at


def cog(m, mid, axis, r, long, teeth, paint, face, tooth=2.5, turn=0):
    """A toothed wheel, thick along axis, its hub included."""
    mid, axis = vec(*mid), unit(vec(*axis))
    turned(m, mid - axis * long / 2, axis, [(0, r), (long, r)], max(8, teeth), paint, face, face)
    side = unit(np.cross(axis, vec(0, 0, 1) if abs(axis[2]) < .9 else vec(0, 1, 0)))
    up = np.cross(side, axis)
    for k in range(teeth):
        a = (k + turn) / teeth * 2 * math.pi
        d = side * math.cos(a) + up * math.sin(a)
        wide = math.pi * r / teeth * .9
        m.beam(mid + d * (r - .5) - axis * long / 2, mid + d * (r - .5) + axis * long / 2, wide, tooth + .5, paint, up=d, skip='under')


def thump(n, at, high, long, again=.3):
    """Thrown up at frame `at`, down after `long` frames, then one smaller bounce."""
    f = np.arange(n)
    out = np.zeros(n)
    for start, size, time in ((at, high, long), (at + long, high * again, long * again ** .5)):
        u = ((f - start) % n) / time
        out += np.where(u < 1, 4 * u * (1 - u) * size, 0)
    return out


def stand(feet, turn, mid):
    """How far a machine that leans has to rise so that its lowest foot is on the ground. feet: corners (x, y)."""
    out = []
    for t in np.array([np.broadcast_to(a, max(map(np.size, turn))) for a in turn]).T:
        r = euler(t)
        out.append(-min((r @ flip(vec(x - mid[0], y - mid[1], 0)))[2] for x, y in feet))
    return np.array(out)


def fall(n, at, long, a, b, up=0):
    """A thing thrown from a to b in `long` frames, `up` pixels over the straight line; at a before and after. -> x, y, z"""
    u = ((np.arange(n) - at) % n) / long
    u = np.where(u < 1, u, 0)
    return [(q - p) * u for p, q in zip(a[:2], b[:2])] + [(b[2] - a[2]) * u + 4 * up * u * (1 - u)]


def placed(m, make, at, turn=(0, 0, 0)):
    """`put` of joinery.py for a part of a Machine: builds at the origin, turns, moves to `at`."""
    since = [len(faces) for faces in m.node.lists]
    make()
    r, o = euler(turn), flip(at)
    for faces, k in zip(m.node.lists, since):
        faces[k:] = [([r @ p + o for p in b], region, uv, r @ q) for b, region, uv, q in faces[k:]]


RGB['F'] = (0xe0, 0x46, 0x10)  # fire of the palette, which gen.py has no letter for


def tongue(m, foot, r, high, bend=(0, 0), seed='', n=5):
    """A flame: pale at the foot, then gold, fire and red to a point that leans by bend."""
    foot = vec(*foot)

    def paint(i, j, w, h, p):
        up = (p[2] - foot[2]) / high + (noise(p, 2.4, 'lick' + seed) - .5) * .34
        return 'H' if up < .1 else 'y' if up < .36 else 'F' if up < .72 else 'r'
    levels = [(0, .55), (.2, 1), (.5, .74), (.78, .36), (1, 0)]
    rows = []
    for z, q in levels:
        c = foot + vec(bend[0] * z * z, bend[1] * z * z, high * z)
        rows.append([c + r * q * vec(math.cos((k + .5) * 2 * math.pi / n + z), math.sin((k + .5) * 2 * math.pi / n + z), 0) for k in range(n)])
    for lo, hi, (z, _) in zip(rows, rows[1:], levels):
        for k in range(n):
            q = (k + 1) % n
            mid = foot + vec(bend[0] * z * z, bend[1] * z * z, high * z)
            m.poly([lo[k], lo[q], hi[q]], paint, (lo[k] + lo[q]) / 2 - mid)
            if hi is not rows[-1]:
                m.poly([lo[k], hi[q], hi[k]], paint, (lo[k] + lo[q]) / 2 - mid)


embers = Swatch(12, lambda i, j, w, h, p: 'y' if noise((i, j, 0), 2, 'coal') > .7 else 'F' if noise((i, j, 0), 2, 'coal') > .45 else 'r' if noise((i, j, 0), 2, 'coal') > .3 else 'Q')
ash = Swatch(12, lambda i, j, w, h, p: 'O' if noise((i, j, 0), 2, 'ash') > .55 else 'k' if noise((i, j, 0), 2, 'ash') > .3 else 'x')
steam = Swatch(12, lambda i, j, w, h, p: 'h' if noise((i, j, 0), 3, 'steam') < .34 else 'H')
