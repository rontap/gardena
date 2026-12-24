"""prop-house: the gardener's house on 4 x 3 tiles, after house() in scripts/art/designs.py.

Heights are not the drawing's: its door is 0.7 tiles tall and the gardener is 1.8, so the wall is twice
as high as drawn and the door, windows and shutters are stretched with it. Widths are the drawing's,
except the door, a little wider so the gardener fits.
"""
import math

from kit import Model, noise, plain, rnd, vec

W, D = 192, 144
IN = 6  # the walls stand this far inside the eaves
X0, X1, Y0, Y1 = IN, W - IN, IN, D - IN
FOOT = 18  # top of the stone foot
WALL = 108  # 2.25 tiles
EAVE = 113  # where the tiles start
RUN, RISE, SLOPE = 72, 65, 97  # one roof side, seen from its end; 72, 65, 97 is a right triangle
DOOR = (59, 89, 3, 94)  # x0, x1, z0, z1 of the opening
WINDOWS = [(18, 44, 47, 81), (148, 174, 47, 81)]


def wall(seed):
    """Limewash with faint worn patches."""
    def paint(i, j, w, h, p):
        v = noise(p, 13, seed) * .7 + noise(p, 4, seed + 'f') * .3
        return 'h' if v > .66 else 's' if v < .22 else 'H'
    return paint


BARE = [(110, 122, 52, 59), (106, 117, 44, 51), (118, 128, 44, 51)]


def front(i, j, w, h, p):
    """The south wall, with three stones where the limewash has fallen off."""
    for x0, x1, z0, z1 in BARE:
        x, z = p[0] - x0, p[2] - z0
        if -1 < x < x1 - x0 + 1 and -1 < z < z1 - z0 + 1:
            if x < 0 or z < 0 or x > x1 - x0 or z > z1 - z0:
                return 'm'
            return 's' if noise(p, 3, 'bare') < .4 else 'h'
    return wall('S')(i, j, w, h, p)


def fieldstone(i, j, w, h, p):
    """Two courses of field stone, joints staggered and at uneven distances."""
    course, up = divmod(h - 1 - j, 9)
    if up == 8:
        return 'x'
    k, x = 0, i + course * 9
    while x >= 14 + int(9 * rnd('foot', course, k)):
        x -= 14 + int(9 * rnd('foot', course, k))
        k += 1
    if x == 0:
        return 'x'
    body = 'nnSnN'[int(rnd('stone', course, k) * 5)]
    v = noise((i, j, course), 3, 'fs')
    return 'S' if v > .72 else 'N' if v < .27 else body


def dressed(i, j, w, h, p):
    """A cut stone with a joint round it."""
    if j == h - 1 or i == w - 1:
        return 'm'
    return 's' if noise((i, j, w * 3 + h), 3, 'dressed') < .33 else 'h'


def frame_stone(i, j, w, h, p):
    if int(p[2]) % 18 == 11 and h > 12:
        return 'm'
    return 's' if noise(p, 3, 'jamb') < .3 else 'h'


def wood(seed, lines=0):
    """Planks along the longer side; lines: a gap every so many pixels across."""
    def paint(i, j, w, h, p):
        a, c = (i, j) if w >= h else (j, i)
        if lines and c % lines == lines - 1:
            return 'D'
        v = noise((a / 5, c, c // lines if lines else 0), 1.6, seed)
        return 'W' if v > .74 else 'D' if v < .25 else 'd'
    return paint


def leaf_door(i, j, w, h, p):
    if i % 5 == 4:
        return 'D'
    v = noise((i // 5 * 9, i, j / 6), 1.7, 'door')
    return 'W' if v > .76 else 'D' if v < .2 else 'd'


def shutter(i, j, w, h, p):
    if w < 4 or h < 4:
        return 'G'
    return 'G' if i in (0, w - 1) or j in (0, h - 1) else 'G' if i % 3 == 0 else 'L' if i % 3 == 1 and noise((i, j / 4, 0), 1.5, 'sh') > .6 else 'g'


def glass(i, j, w, h, p):
    """Panes with a glint and a pair of curtains drawn to the sides."""
    e = min(i, w - 1 - i)
    fold = 6 - (2 if j < 8 else 0) - (2 if j > 24 else 0) + (1 if 10 < j < 20 else 0)
    if e < fold:
        return 'r' if e == fold - 1 or e == 2 and j % 9 > 2 else 'b'
    if j < 5:
        return 'B'
    if (i + j) in (19, 20) and 7 < j < 13 or (i + j) == 40 and 20 < j < 25:
        return 'H'
    return 'B' if noise((i, j, 0), 6, 'pane') < .3 else 'w'


MOSS = [(30, 16, 8, 4), (76, 24, 6, 3), (128, 14, 9, 5), (160, 10, 7, 4), (104, 40, 5, 3)]


def roof_tile(side):
    """Rounded clay tiles, 8 wide and 8 to a course, a few older or newer than the rest."""
    def paint(i, j, w, h, p):
        course = h // 8 - 1 - j // 8 if h % 8 == 0 else (h - j) // 8
        y = 7 - j % 8  # from the lower edge of the course
        along = i + (course % 2) * 4 + 96 * side
        k, x = divmod(along, 8)
        up = course * 8 + y
        for mx, mz, rx, rz in MOSS if side % 2 == 0 else [(40, 12, 7, 4), (96, 20, 6, 3)]:
            d = ((i - mx) / rx) ** 2 + ((up - mz) / rz) ** 2 + noise((i, up, side), 2, 'moss') - .5
            if d < .8 and y:
                return 'g' if noise((i, up, side), 2.5, 'moss2') > .55 else 'G'
        if x == 0 or y == 0 and x in (1, 7):
            return 'q'
        if y == 7:
            return 'Q'
        age = rnd('tile', side, course, k)
        body = 'Q' if age < .17 else 'T' if age > .93 else 'R'
        if y == 0:
            return 'T' if body != 'Q' else 'R'  # the worn lower edge
        v = noise((i, up, side), 2.2, 'clay')
        return {'R': 'T' if v > .77 else 'Q' if v < .2 else 'R', 'Q': 'R' if v > .75 else 'Q', 'T': 'R' if v < .3 else 'T'}[body]
    return paint


def brick(i, j, w, h, p):
    course, up = divmod(int(p[2]), 5)
    x = (i + (course % 2) * 4) % 8
    if up == 0 or x == 0:
        return 's' if noise(p, 3, 'pointing') > .4 else 'm'
    age = rnd('brick', course, (i + (course % 2) * 4) // 8, w)
    return 'Q' if age < .3 else 'T' if age > .85 else 'R'


def cap_tile(i, j, w, h, p):
    if j == h - 1 or w < 4 or h < 4:
        return 'q' if h > 3 else 'Q'
    return 'T' if j == h - 2 else 'Q' if i in (0, w - 1) else 'R'


def flowers(seed):
    """A row of leaves with red and pink flowers standing in it."""
    heads = [(3 + 6 * k + int(3 * rnd(seed, k)), 2 + int(4 * rnd(seed, k, 'z')), 'rb'[(k + seed) % 2]) for k in range(5)]

    def paint(i, j, w, h, p):
        for x, z, c in heads:
            dx, dz = abs(i - x), abs(j - z)
            if dx + dz < 3 and max(dx, dz) < 2:
                return 'y' if dx + dz == 0 else c
            if dx == 0 and j > z:
                return 'g'
        top = 5 + 4 * noise((i, seed, 0), 2.5, 'box')
        if j < top or noise((i, j, seed), 1.6, 'gap') > .82:
            return None
        v = noise((i, j, seed), 1.8, 'leafy')
        return 'L' if v > .66 else 'G' if v < .4 else 'g'
    return paint


def vine(seed, bare):
    """A stem climbing beside the door, then both ways under the eave. bare: leaves only."""
    def paint(i, j, w, h, p):
        x, z = p[0], p[2]
        stem = 100 + 3 * math.sin(z / 11)
        top = 104 + 1.2 * math.sin(x / 5)
        on = abs(x - stem) < 1 and z < 104 or abs(z - top) < 1
        cx, cz = math.floor(x / 5), math.floor(z / 5)
        near = abs(cx * 5 + 2.5 - stem) < 5.5 or cz * 5 + 2.5 > 97
        if near and rnd(seed, cx, cz) < (.34 if bare else .5):
            u, v = int(x - cx * 5), int(z - cz * 5)
            if (u, v) not in ((0, 0), (4, 0), (0, 4), (4, 4), (4, 3), (0, 3)):
                return 'G' if v == 0 else 'L' if u + v > 4 and rnd(seed, cx, cz, 'l') < .6 else 'g'
        return 'G' if on and not bare else None
    return paint


def holed(m, y, x0, x1, z0, z1, holes, paint):
    """A south-facing wall with openings (x0, x1, z0, z1), cut into upright rectangles."""
    xs = sorted({x0, x1, *(x for h in holes for x in h[:2])})
    for a, b in zip(xs, xs[1:]):
        z = z0
        for lo, hi in sorted(h[2:] for h in holes if h[0] <= a < h[1]) + [(z1, z1)]:
            if lo > z:
                m.poly([vec(a, y, z), vec(b, y, z), vec(b, y, lo), vec(a, y, lo)], paint, (0, 1, 0))
            z = hi


def reveal(m, hole, y0, y1, paint):
    """The four inner sides of an opening."""
    a, b, lo, hi = hole
    m.poly([vec(a, y0, lo), vec(a, y1, lo), vec(a, y1, hi), vec(a, y0, hi)], paint, (1, 0, 0))
    m.poly([vec(b, y0, lo), vec(b, y1, lo), vec(b, y1, hi), vec(b, y0, hi)], paint, (-1, 0, 0))
    m.poly([vec(a, y0, hi), vec(b, y0, hi), vec(b, y1, hi), vec(a, y1, hi)], paint, (0, 0, -1))
    m.poly([vec(a, y0, lo), vec(b, y0, lo), vec(b, y1, lo), vec(a, y1, lo)], paint, (0, 0, 1))


def pane(m, x0, x1, z0, z1, y, paint):
    m.poly([vec(x0, y, z0), vec(x1, y, z0), vec(x1, y, z1), vec(x0, y, z1)], paint, (0, 1, 0))


def walls(m):
    f = 2  # the stone foot stands out this far
    gap = (DOOR[0], DOOR[1], 0, FOOT)
    holed(m, Y1 + f, X0 - f, X1 + f, 0, FOOT, [gap], fieldstone)
    m.box(X0 - f, Y0 - f, 0, X1 + f, Y1 + f, FOOT, fieldstone, skip='STB')
    for x0, x1, y0, y1 in ((X0 - f, X1 + f, Y0 - f, Y0), (X0 - f, DOOR[0], Y1, Y1 + f), (DOOR[1], X1 + f, Y1, Y1 + f),
                           (X0 - f, X0, Y0, Y1), (X1, X1 + f, Y0, Y1)):
        m.poly([vec(x0, y0, FOOT), vec(x1, y0, FOOT), vec(x1, y1, FOOT), vec(x0, y1, FOOT)], plain('S'), (0, 0, 1))
    holed(m, Y1, X0, X1, FOOT, WALL, [(DOOR[0], DOOR[1], FOOT, DOOR[3]), *WINDOWS], front)
    side = m.region(X1 - X0, WALL - FOOT, wall('N'), lambda i, j: (i, j, 0))  # shared by the three plain walls
    for a, b in (((X1, Y0), (X0, Y0)), ((X0, Y0), (X0, Y1)), ((X1, Y1), (X1, Y0))):
        long, at = abs(a[0] - b[0]) + abs(a[1] - b[1]), 40 if a[0] == X1 == b[0] else 0
        m.face([vec(*a, FOOT), vec(*b, FOOT), vec(*b, WALL), vec(*a, WALL)], side,
               [(at, WALL - FOOT), (at + long, WALL - FOOT), (at + long, 0), (at, 0)])
    for k in range(9):  # corner stones, long and short in turn
        a, b = (14, 9) if k % 2 else (9, 14)
        z = FOOT + 10 * k
        for x0, x1 in ((X0 - 1, X0 + a), (X1 - a, X1 + 1)):
            for y0, y1 in ((Y0 - 1, Y0 + b), (Y1 - b, Y1 + 1)):
                m.box(x0, y0, z, x1, y1, z + 10, dressed, skip='B')


def door(m):
    x0, x1, z0, z1 = DOOR
    mid, y = (x0 + x1) // 2, Y1 - 4
    m.box(x0 - 7, Y1 + 2, 0, x1 + 7, D, z0, dressed)
    m.poly([vec(x0, y, z0), vec(x1, y, z0), vec(x1, Y1 + 2, z0), vec(x0, Y1 + 2, z0)], dressed, (0, 0, 1))
    for a, b in ((x0 - 5, x0), (x1, x1 + 5)):
        m.box(a, y, 0, b, Y1 + 3, z1, frame_stone, skip='BT')
    m.box(x0 - 7, y, z1, x1 + 7, Y1 + 4, z1 + 9, dressed, skip='')
    for a, b in ((x0, mid), (mid, x1)):
        pane(m, a, b, z0, z1, y, leaf_door)
        for z in (15, 71):
            m.box(a + 1, y, z, b - 1, y + 1, z + 6, wood('ledger'))
    m.box(mid - 1, y, z0, mid + 1, y + 1, z1, plain('o'))
    m.box(mid + 3, y, 42, mid + 5, y + 3, 47, plain('y'), skip='')


def window(m, hole, seed):
    x0, x1, z0, z1 = hole
    y, mid, bar = Y1 - 4, (x0 + x1) // 2, (z0 + z1) // 2
    frame = wood('frame')
    reveal(m, hole, y, Y1, dressed)
    pane(m, x0, x1, z0, z1, y, glass)
    for a, b, lo, hi, t in ((x0, x0 + 2, z0, z1, 3), (x1 - 2, x1, z0, z1, 3), (x0 + 2, x1 - 2, z0, z0 + 2, 3),
                            (x0 + 2, x1 - 2, z1 - 2, z1, 3), (mid - 1, mid + 1, z0 + 2, z1 - 2, 2),
                            (x0 + 2, x1 - 2, bar - 1, bar + 1, 2)):
        m.box(a, y, lo, b, y + t, hi, frame, skip='')
    m.box(x0 - 3, Y1 - 1, z1, x1 + 3, Y1 + 3, z1 + 7, dressed, skip='')
    for a in (x0 - 9, x1 + 1):
        m.box(a, Y1, z0 - 1, a + 8, Y1 + 2, z1 + 1, shutter, skip='')
        for z in (z0 + 4, z1 - 8):
            m.box(a, Y1 + 2, z, a + 8, Y1 + 3, z + 3, plain('G'), skip='')
    lo, hi = z0 - 11, z0 - 3
    m.box(x0 - 3, Y1, lo, x1 + 3, D, hi, {'*': wood('box', 4), 'T': plain('o')}, skip='')
    for k, (at, lean) in enumerate(((Y1 + 2, -1), (Y1 + 4, 1.5))):
        m.card((x0 - 3, at, hi), (x1 + 3, at, hi), 13, flowers(seed + k), lean=(0, lean), up=.5)


def eaves(m):
    m.box(0, 0, WALL - 1, W, D, EAVE, wood('fascia', 3), skip='TB')
    for x0, x1, y0, y1 in ((0, W, 0, Y0), (0, W, Y1, D), (0, X0, Y0, Y1), (X1, W, Y0, Y1)):
        z = WALL - 1
        m.poly([vec(x0, y0, z), vec(x1, y0, z), vec(x1, y1, z), vec(x0, y1, z)], wood('soffit', 3), (0, 0, -1))


def roof(m):
    """Twelve courses on each of the four sides, every course lifted at its lower edge."""
    courses, c = 12, 8
    # origin of the lower edge, along it, inwards, its length
    sides = [((0, D), (1, 0), (0, -1), W, 0), ((W, D), (0, -1), (-1, 0), D, 1),
             ((W, 0), (-1, 0), (0, 1), W, 0), ((0, 0), (0, 1), (1, 0), D, 1)]
    for o, u, v, long, kind in sides:
        region = m.region(long, courses * c, roof_tile(kind))
        for k in range(courses):
            s0, s1 = k * c, min(SLOPE, (k + 1) * c)
            t0, t1 = s0 * RUN / SLOPE, s1 * RUN / SLOPE

            def at(along, t, lift):
                p = vec(o[0] + u[0] * along + v[0] * t, o[1] + u[1] * along + v[1] * t, EAVE + t * RISE / RUN)
                return p + vec(0, 0, lift)
            low, high = (at(t0, t0, 1.8), at(long - t0, t0, 1.8)), (at(long - t1, t1, .2), at(t1, t1, .2))
            y0, y1 = courses * c - s0, courses * c - s1
            pts = [low[0], low[1], high[0], high[1]]
            m.face(pts, region, [(round(t0), y0), (round(long - t0), y0), (round(long - t1), y1), (round(t1), y1)])
            m.poly([at(t0, t0, 0), at(long - t0, t0, 0), low[1], low[0]], plain('q'), (-v[0], -v[1], 0))
    top = EAVE + RISE
    for x, y, rx in ((0, 0, RUN), (W, 0, W - RUN), (0, D, RUN), (W, D, W - RUN)):
        a, b = vec(x, y, EAVE), vec(rx, D / 2, top)
        n = 15
        for k in range(n):  # sunk so far that their sides reach the tiles
            m.beam(a + (b - a) * (max(k, .9) / n) - vec(0, 0, 1), a + (b - a) * ((k + 1) / n) - vec(0, 0, 2), 6, 5, cap_tile, skip='under')
    for k in range(6):
        m.beam((RUN + 8 * k, D / 2, top - 3), (RUN + 8 * k + 8, D / 2, top - 3 - .6 * (k % 2)), 6, 6, cap_tile, skip='under')


def chimney(m):
    x0, x1, y0, y1, z = 26, 46, 98, 118, 170
    m.box(x0, y0, 130, x1, y1, z, brick, skip='BT')
    a, b, c, d = x0 - 2, x1 + 2, y0 - 2, y1 + 2
    for box in ((a, c, b, c + 6), (a, d - 6, b, d), (a, c + 6, a + 6, d - 6), (b - 6, c + 6, b, d - 6)):
        m.box(box[0], box[1], z, box[2], box[3], z + 6, dressed, skip='')
    m.poly([vec(a + 6, c + 6, z + 1), vec(b - 6, c + 6, z + 1), vec(b - 6, d - 6, z + 1), vec(a + 6, d - 6, z + 1)], plain('k'), (0, 0, 1))


def prop_house():
    m = Model('prop-house', (4, 3), cut=True).start('main')
    walls(m)
    door(m)
    for k, hole in enumerate(WINDOWS):
        window(m, hole, k * 2)
    for k, y in enumerate((Y1 + 1, Y1 + 2.4)):
        pane(m, 80, 132, 3, 107, y, vine('vine%d' % k, bool(k)))
    eaves(m)
    roof(m)
    chimney(m)
    return m


MODELS = [prop_house]
