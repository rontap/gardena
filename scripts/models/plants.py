"""Parts the crop scripts share: leaves drawn as pixels from a list of leaflets, bent leaf strips, tubes, fruit."""
import math

import numpy as np

from kit import grid, rnd, unit, vec

GREEN = 'gLG'  # body, light, dark
DARK = 'GgG'
DRY = 'dWD'
UNDER = -4  # stems and posts start here, so they reach the soil on a slope

PROFILE = {
    'oval': lambda t: math.sqrt(max(0, 1 - (2 * t - 1) ** 2)),
    'egg': lambda t: math.sin(math.pi * min(1, .02 + t ** .75)) ** .7,  # widest nearer the root
    'lance': lambda t: math.sin(math.pi * t ** .7) ** 1.3,
    'club': lambda t: math.sin(math.pi * t ** 1.5) ** .7,  # widest nearer the tip
}


def drawn(w, h, leaflets, tone=GREEN, stalk=None, line='G', thick=2, rib=None):
    """Pixel rows, the root at the bottom middle. leaflets: (x, y above the root, angle from upright, length, width,
    profile), each half light and half dark; later ones lie on top. stalk: the height the middle
    line reaches; rib: a colour for the middle of each leaflet."""
    body, light, dark = tone
    rows = [[None] * w for _ in range(h)]
    if stalk:
        for j in range(h - stalk, h):
            for i in range(thick):
                rows[j][w // 2 - thick // 2 + i] = line
    for x, y, a, long, wide, shape in leaflets:
        for j in range(h):
            for i in range(w):
                px, py = i + .5 - w / 2 - x, h - j - .5 - y
                t = (px * math.sin(a) + py * math.cos(a)) / long
                s = px * math.cos(a) - py * math.sin(a)
                if not 0 <= t <= 1:
                    continue
                half = wide / 2 * PROFILE[shape](t)
                if abs(s) <= half:
                    low = s * (1 if a <= 0 else -1) < 0  # the side turned to the ground
                    rows[j][i] = rib if rib and abs(s) < .5 and .12 < t < .8 else dark if low and abs(s) > half - 1 else body if low else light
    return [''.join(c or '.' for c in r) for r in rows]


def arch(m, at, turn, lean, bend, rows, parts=2, up=.65, roll=0.):
    """A cut-out as a strip that bends over: each part leans bend further than the last. -> the points of its spine.

    lean is measured from upright; roll turns the leaf about its own length.
    """
    w, h = len(rows[0]), len(rows)
    d = vec(math.cos(turn), math.sin(turn), 0)
    spine, at_row = [vec(*at)], [h]
    for k in range(parts):
        step = h // parts if k < parts - 1 else h - (h // parts) * (parts - 1)
        spine.append(spine[-1] + step * (d * math.sin(lean) + vec(0, 0, math.cos(lean))))
        at_row.append(at_row[-1] - step)
        lean += bend
    across = vec(-d[1], d[0], 0) * math.cos(roll) + vec(0, 0, math.sin(roll))
    m.strip(spine, across, m.region(w, h, grid(rows)), w, at_row, up)
    return spine


def along(spine, t):
    """The point at 0..1 of a spine."""
    q = min(len(spine) - 1.001, t * (len(spine) - 1))
    a, b = spine[int(q)], spine[int(q) + 1]
    return a + (b - a) * (q - int(q))


def tube(m, path, radii, n, paint, turn=0., top=None, bottom=None, squash=1.):
    """n-sided rings along a path; a radius of 0 closes it to a point. squash flattens it across its turn."""
    path = [vec(*p) for p in path]
    rings = []
    for k, (p, r) in enumerate(zip(path, radii)):
        d = unit(path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)])
        ref = vec(1, 0, 0) if abs(d[0]) < .8 else vec(0, 1, 0)
        v = unit(np.cross(d, ref))
        u = np.cross(v, d)
        c = [(q + .5) * 2 * math.pi / n for q in range(n)]
        e = [(r * math.cos(a), r * squash * math.sin(a)) for a in c]
        ct, st = math.cos(turn), math.sin(turn)
        rings.append([p + u * (a * ct - b * st) + v * (a * st + b * ct) for a, b in e] if r else [p])
    for a, b, p, q in zip(rings, rings[1:], path, path[1:]):
        for k in range(n):
            pts = [a[k % len(a)], a[(k + 1) % n % len(a)], b[(k + 1) % n % len(b)], b[k % len(b)]]
            pts = [c for i, c in enumerate(pts) if not any(c is o for o in pts[:i])]
            m.poly(pts, paint, sum(pts) / len(pts) - (p + q) / 2, up=unit(q - p))
    if top:
        m.poly(rings[-1], top, path[-1] - path[-2])
    if bottom:
        m.poly(rings[0], bottom, path[0] - path[1])


def fruit(m, x, y, z, wide, tall, skin, cap, turn=0., foot=.6, low=.45, top=.7):
    """A square fruit with cut corners hanging from (x, y, z), widest low above its foot; foot 0 ends in a point.
    18 triangles, or 14 with a point. foot and top are shares of the width."""
    r = wide / math.sqrt(2)
    tube(m, [(x, y, z - tall), (x, y, z - tall * (1 - low)), (x, y, z)], [r * foot, r, r * top], 4, skin, turn, top=cap)


def heap(m, r, tall, seed, n=6):
    """A low heap of tilled soil."""
    soil = lambda i, j, w, h, p: 'd' if rnd(seed, i, j, round(p[0])) < .28 else 'D'
    m.prism([(24, 24, 0, r), (24, 24, tall, r * .6)], n, soil, cap=soil)
