"""Mesh builders and the pixel texture of one model. Plain Python: Blender only turns the result into a file.

Every length is in texture pixels, 48 to a tile: x east, y south, z up, from the north-west corner of
the footprint. A Model holds nodes; a node is a list of faces; a face is a flat polygon with a
rectangle of the texture. Colours are the letters of PAL in scripts/art/gen.py.

A painter is paint(i, j, w, h, p) -> letter, or None for a hole: i from the left and j from the top of
the face's rectangle seen from outside, w x h its size, p the point (x, y, z) in the model.
"""
import math
import os
import struct
import sys
import zlib

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art'))
from gen import PAL  # noqa: E402

TILE = 48
GUTTER = 2  # each rectangle repeats its border this far, so the reduced copies do not mix neighbours
SIZES = [(32, 32), (64, 32), (64, 64), (128, 64), (128, 128), (256, 128), (256, 256), (512, 256), (512, 512)]
RGB = {k: tuple(int(v[n:n + 2], 16) for n in (1, 3, 5)) for k, v in PAL.items()}


def vec(*p):
    return np.array(p, dtype=float)


def unit(v):
    return v / np.linalg.norm(v)


def rim(name):
    """How far, in tiles, the sheet looks past the footprint: a tree's crown stands over it."""
    return .5 if name.endswith('-tree') else 0


def flip(p):
    """y south <-> Blender's y north."""
    return vec(p[0], -p[1], p[2])


def rnd(*key):
    """0..1, the same for the same key."""
    x = zlib.crc32(repr(key).encode())
    for _ in range(2):  # neighbouring keys give neighbouring checksums; this spreads them
        x = ((x ^ x >> 16) * 0x45d9f3b) & 0xffffffff
    return (x ^ x >> 16) / 0xffffffff


class By:
    """Chooses a painter for each face from the face's middle."""
    def __init__(self, choose):
        self.choose = choose

    def __call__(self, p):
        return self.choose(p)


def noise(p, scale, seed):
    """Smooth 0..1 noise at a point."""
    q = [c / scale for c in p]
    lo = [math.floor(c) for c in q]
    f = [(c - b) * (c - b) * (3 - 2 * (c - b)) for c, b in zip(q, lo)]
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                k = (f[0] if dx else 1 - f[0]) * (f[1] if dy else 1 - f[1]) * (f[2] if dz else 1 - f[2])
                out += k * rnd(seed, lo[0] + dx, lo[1] + dy, lo[2] + dz)
    return out


def plain(c):
    return lambda i, j, w, h, p: c


def grid(rows):
    """Paints rows of letters, '.' for a hole."""
    return lambda i, j, w, h, p: None if rows[j][i] == '.' else rows[j][i]


class Swatch:
    """A square of texture shared by many small faces, such as leaves, where no edge has to line up."""
    def __init__(self, size, paint):
        self.size = size
        rows = [[paint(i, j, size, size, None) for i in range(size)] for j in range(size)]
        self.paint = lambda i, j, w, h, p: rows[j][i]


class Model:
    pivots = {}  # node -> the point it turns about, for a rest node with its own origin

    def __init__(self, name, footprint, cut=False, sunk=0, centre=False):
        """sunk: how far, in tiles, feet reach below the ground. centre: the origin is the tile's centre, not its corner."""
        self.name, self.footprint, self.cut, self.sunk, self.centre = name, footprint, cut, sunk, centre
        self.nodes = {}
        self.regions = {}  # pixels -> index
        self.node = None

    def start(self, node):
        self.nodes[node] = []
        self.node = self.nodes[node]
        return self

    def region(self, w, h, paint, at=lambda i, j: None):
        rows = tuple(tuple(paint(i, j, w, h, at(i, j)) for i in range(w)) for j in range(h))
        return self.regions.setdefault(rows, len(self.regions))

    def face(self, pts, region, uv, normal=None):
        """pts counter-clockwise from outside, uv in pixels from the top left of the region."""
        b = [flip(p) for p in pts]
        n = unit(np.cross(b[1] - b[0], b[2] - b[0])) if normal is None else unit(flip(normal))
        self.node.append((b, region, uv, n))

    def poly(self, pts, paint, out, up=(0, 0, 1)):
        """A flat polygon with its own rectangle. out: roughly outwards, to order the corners.

        paint may be a Swatch instead: the polygon then takes a random piece of that shared rectangle.
        """
        b = [flip(p) for p in pts]
        n = unit(sum(np.cross(b[k] - b[0], b[k + 1] - b[0]) for k in range(1, len(b) - 1)))
        if np.dot(n, flip(out)) < 0:
            b, pts, n = b[::-1], pts[::-1], -n
        rise = flip(up)
        if abs(np.dot(rise, n)) > 0.99:
            rise = vec(0, 1, 0)
        v = unit(rise - n * np.dot(rise, n))
        u = np.cross(v, n)
        a = [np.dot(p, u) for p in b]
        c = [np.dot(p, v) for p in b]
        left, top = min(a), max(c)
        uv = [(round(x - left), round(top - y)) for x, y in zip(a, c)]
        w, h = max(1, max(x for x, _ in uv)), max(1, max(y for _, y in uv))
        if isinstance(paint, Swatch):
            s = paint.size
            assert w <= s and h <= s, (w, h)
            x, y = (int(rnd(k, *pts[0]) * (s - q + 1)) for k, q in (('x', w), ('y', h)))
            return self.face(pts, self.region(s, s, paint.paint), [(x + a, y + c) for a, c in uv])
        o = u * left + v * top + n * np.dot(b[0], n)
        self.face(pts, self.region(w, h, paint, lambda i, j: flip(o + u * (i + .5) - v * (j + .5))), uv)

    def box(self, x0, y0, z0, x1, y1, z1, paint, skip='B'):
        """paint: one painter, or a dict by side N E S W T B with '*' for the rest."""
        c = lambda x, y, z: vec((x0, x1)[x], (y0, y1)[y], (z0, z1)[z])
        sides = {
            'S': ([c(0, 1, 0), c(1, 1, 0), c(1, 1, 1), c(0, 1, 1)], (0, 1, 0)),
            'N': ([c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)], (0, -1, 0)),
            'E': ([c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)], (1, 0, 0)),
            'W': ([c(0, 0, 0), c(0, 1, 0), c(0, 1, 1), c(0, 0, 1)], (-1, 0, 0)),
            'T': ([c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)], (0, 0, 1)),
            'B': ([c(0, 0, 0), c(1, 0, 0), c(1, 1, 0), c(0, 1, 0)], (0, 0, -1)),
        }
        for k, (pts, out) in sides.items():
            if k not in skip:
                self.poly(pts, (paint.get(k) or paint['*']) if isinstance(paint, dict) else paint, out)

    def beam(self, a, b, w, h, paint, up=(0, 0, 1), skip=''):
        """A box along a -> b, w across, h thick towards up. skip: 'under', 'ends'."""
        a, b = vec(*a), vec(*b)
        d = unit(b - a)
        side = unit(np.cross(d, vec(*up)))
        top = np.cross(side, d)
        s, t = side * w / 2, top * h
        for x, y, out in ((a + s, b + s, side), (a - s, b - s, -side)):
            self.poly([x, y, y + t, x + t], paint, out, up=d)
        self.poly([a - s + t, a + s + t, b + s + t, b - s + t], paint, top, up=d)
        if 'under' not in skip:
            self.poly([a - s, a + s, b + s, b - s], paint, -top, up=d)
        if 'ends' not in skip:
            for p, out in ((a, -d), (b, d)):
                self.poly([p - s, p + s, p + s + t, p - s + t], paint, out, up=top)

    def prism(self, rings, n, paint, cap=None, turn=0.5):
        """Stacked n-sided rings [(x, y, z, r)], r to the flat of a side. cap paints the top."""
        def ring(x, y, z, r):
            r = r / math.cos(math.pi / n)
            return [vec(x + r * math.cos((k + turn) * 2 * math.pi / n), y + r * math.sin((k + turn) * 2 * math.pi / n), z)
                    for k in range(n)]
        rs = [ring(*r) for r in rings]
        for lo, hi, base in zip(rs, rs[1:], rings):
            for k in range(n):
                q = (k + 1) % n
                self.poly([lo[k], lo[q], hi[q], hi[k]], paint, (lo[k] + lo[q]) / 2 - vec(*base[:3]))
        if cap:
            self.poly(rs[-1], cap, (0, 0, 1))

    def hull(self, pts, paint, hidden=lambda p: False):
        """The convex hull of a few points, one face per flat side. Sides wholly hidden are left out."""
        pts = np.array(pts, dtype=float)
        mid, seen = pts.mean(0), set()
        for a in range(len(pts)):
            for b in range(a + 1, len(pts)):
                for c in range(b + 1, len(pts)):
                    n = np.cross(pts[b] - pts[a], pts[c] - pts[a])
                    if np.linalg.norm(n) < 1e-6:
                        continue
                    n = unit(n)
                    d = (pts - pts[a]) @ n
                    if d.max() > 1e-6 and d.min() < -1e-6:
                        continue
                    on = tuple(np.flatnonzero(abs(d) < 1e-6))
                    if on in seen:
                        continue
                    seen.add(on)
                    n = n if np.dot(n, pts[a] - mid) > 0 else -n
                    side = pts[list(on)]
                    c0 = side.mean(0)
                    e = unit(side[0] - c0)
                    f = np.cross(n, e)
                    side = side[np.argsort(np.arctan2((side - c0) @ f, (side - c0) @ e))]
                    if n[2] < -0.95 and c0[2] < 1:
                        continue  # lies on the ground
                    if all(hidden(p) for p in side) and hidden(c0):
                        continue
                    self.poly(list(side), paint(c0) if isinstance(paint, By) else paint, n)

    def strip(self, spine, across, region, w, rows, up=0.75):
        """A flat cut-out bent along spine, drawn from both sides and lit mostly from above.

        spine: points from the root to the tip; rows: for each point its row in the region, the root last.
        """
        across = unit(vec(*across)) * w / 2
        for a, b, ra, rb in zip(spine, spine[1:], rows, rows[1:]):
            a, b = vec(*a), vec(*b)
            n = unit(np.cross(across, b - a))
            pts = [a - across, a + across, b + across, b - across]
            uv = [(0, ra), (w, ra), (w, rb), (0, rb)]
            for s in (1, -1):
                lit = n * s * (1 - up) + vec(0, 0, up)
                front = np.dot(np.cross(flip(pts[1]) - flip(pts[0]), flip(pts[2]) - flip(pts[0])), flip(n * s)) > 0
                self.face(pts if front else pts[::-1], region, uv if front else uv[::-1], lit)

    def card(self, a, b, h, paint, lean=(0, 0), up=0.75):
        """An upright cut-out from a to b on the ground, h tall, its top moved by lean."""
        a, b = vec(*a), vec(*b)
        w = round(np.linalg.norm(b - a))
        m = (a + b) / 2
        self.strip([m, m + vec(lean[0], lean[1], h)], b - a, self.region(w, h, paint), w, [h, 0], up)

    def atlas(self):
        """-> (image height x width x 4, top left corner of each region)."""
        regions = list(self.regions)
        order = sorted(range(len(regions)), key=lambda k: (-len(regions[k]), -len(regions[k][0])))
        g = GUTTER
        for w, h in SIZES:
            at, x, y, row = {}, 0, 0, 0
            for k in order:
                rw, rh = len(regions[k][0]) + 2 * g, len(regions[k]) + 2 * g
                if x + rw > w:
                    x, y, row = 0, y + row, 0
                row = max(row, rh)
                if x + rw > w or y + rh > h:
                    break
                at[k] = (x + g, y + g)
                x += rw
            if len(at) == len(regions):
                break
        assert len(at) == len(regions), f'{self.name}: the texture does not fit'
        img = np.zeros((h, w, 4), np.uint8)
        for k, rows in enumerate(regions):
            flat = [c for r in rows for c in r if c]
            under = RGB[max(sorted(set(flat)), key=flat.count)]  # a hole keeps a colour for the reduced copies
            px = np.array([[(*RGB[c], 255) if c else (*under, 0) for c in r] for r in rows], np.uint8)
            x, y = at[k]
            img[y - g:y + len(rows) + g, x - g:x + len(rows[0]) + g] = np.pad(px, ((g, g), (g, g), (0, 0)), 'edge')
        return img, at


def write_png(path, img):
    h, w = img.shape[:2]
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    raw = b''.join(b'\0' + img[y].tobytes() for y in range(h))
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
