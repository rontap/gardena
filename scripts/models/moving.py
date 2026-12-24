"""A machine with a rest state and a working state whose parts move. Plain Python, like kit.py.

A Machine is a tree of parts. Each part has faces, drawn in place like any other model, and a pivot it
turns and grows about. The rest nodes (main, off, body, arm) are the parts at rest, merged; the working
node (work, on) holds every part as its own child node, and one clip of its name moves them.

A motion is one number per frame, FPS frames to a second. Frame n is frame 0 again, so whatever is
built from curve, spring, toss and shake here loops without a jump. Lengths are texture pixels: x east,
y south, z up. turn is in degrees about east, north and up: about east, positive lifts what lies to the
north; about north, positive is clockwise seen from the front; about up, positive is anticlockwise from above.
"""
import json
import math
import struct

import numpy as np

from kit import TILE, Model, flip, rnd, unit, vec

FPS = 25
GONE = .001  # the scale of a hidden node


class Part:
    def __init__(self, name, at, under, glow):
        self.name, self.at, self.under, self.glow = name, vec(*at), under, glow
        self.faces, self.motion = [], {}


class Machine(Model):
    away = 2  # how many tiles from the front edge the frames of the clip are drawn

    def __init__(self, name, footprint, clip, frames, still=0, rest=('main',)):
        """clip: name of the working node and its clip. still: the frame the sheet shows. rest: rest node -> pivot."""
        super().__init__(name, footprint)
        self.clip, self.frames, self.still = clip, frames, still
        self.rest = rest if isinstance(rest, dict) else {n: (0, 0, 0) for n in rest}
        self.nodes = {n: [] for n in (*self.rest, clip)}
        self.parts, self.fx = {}, {}

    def part(self, name, at=(0, 0, 0), under=None, rest=None, work=True, glow=False):
        """The faces that follow belong to this part. rest: the rest node that shows it, None for the working state only.
        work: False for what only the rest node shows.

        glow: drawn at full brightness whatever the light, for fire.
        """
        p = Part(name, at, self.parts[under] if under and work else None, glow)
        if work:
            self.parts[name] = p
        self.node = Both(p.faces if work else None, self.nodes[rest] if rest else None)
        return self

    def mark(self, name, at, under=None):
        self.fx[name] = (vec(*at), self.parts[under] if under else None)

    def move(self, name, at=(0, 0, 0), turn=(0, 0, 0), size=(1, 1, 1), shown=None):
        """at: offset from the place at rest. shown: 0 or 1 per frame."""
        full = lambda v: np.array([np.broadcast_to(np.asarray(c, float), self.frames) for c in v]).T
        size = np.maximum(full(size), GONE)
        if shown is not None:
            size = np.where(np.asarray(shown)[:, None] > .5, size, GONE)
        self.parts[name].motion = {'at': full(at), 'turn': full(turn), 'size': size}

    def local(self, p, f):
        """Position from the parent in pixels, rotation matrix and scale, in Blender's axes."""
        base = p.at - (p.under.at if p.under else 0)
        if not p.motion:
            return flip(base), np.eye(3), np.ones(3)
        k = f % self.frames
        s = p.motion['size'][k]
        return flip(base + p.motion['at'][k]), euler(p.motion['turn'][k]), vec(s[0], s[1], s[2])

    def world(self, p, f):
        at, r, s = self.local(p, f)
        m = np.eye(4)
        m[:3, :3], m[:3, 3] = r * s, at
        return self.world(p.under, f) @ m if p.under else m

    def tracks(self):
        """part -> (positions, quaternions, scales) for frames 0..n, only the channels that change; glTF's axes, tiles."""
        out = {}
        for name, p in self.parts.items():
            if not p.motion:
                continue
            at, turn, size = zip(*(self.local(p, f) for f in range(self.frames + 1)))
            rows = {
                'translation': [(a[0] / TILE, a[2] / TILE, -a[1] / TILE) for a in at],
                'rotation': steady([quaternion(r) for r in turn]),
                'scale': [(s[0], s[2], s[1]) for s in size],
            }
            out[name] = {k: v for k, v in rows.items() if np.ptp(np.array(v), axis=0).max() > 1e-6}
        return out

    def reach(self):
        """The bounds of everything that shows, over the whole clip: (min, max) in tiles, y south."""
        lo, hi = vec(9e9, 9e9, 9e9), vec(-9e9, -9e9, -9e9)
        for p in self.parts.values():
            if not p.faces:
                continue
            pts = np.array([q for face in p.faces for q in face[0]]) - flip(p.at)
            for f in range(self.frames):
                m = self.world(p, f)
                if abs(np.linalg.det(m[:3, :3])) < 1e-4:
                    continue
                q = pts @ m[:3, :3].T + m[:3, 3]
                lo, hi = np.minimum(lo, q.min(0)), np.maximum(hi, q.max(0))
        return [round(float(v) / TILE, 3) for v in (lo[0], -hi[1], lo[2])], [round(float(v) / TILE, 3) for v in (hi[0], -lo[1], hi[2])]


class Both:
    """Adds a face to a part and to the rest node that shows it."""
    def __init__(self, *lists):
        self.lists = [x for x in lists if x is not None]

    def append(self, face):
        for x in self.lists:
            x.append(face)


def euler(turn):
    (cx, cy, cz), (sx, sy, sz) = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    x = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return z @ y @ x


def quaternion(r):
    """x y z w in glTF's axes."""
    w = math.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2
    if w > .1:
        x, y, z = (r[2, 1] - r[1, 2]) / 4 / w, (r[0, 2] - r[2, 0]) / 4 / w, (r[1, 0] - r[0, 1]) / 4 / w
    else:
        a = int(np.argmax(np.diag(r)))
        b, c = (a + 1) % 3, (a + 2) % 3
        q = np.zeros(3)
        q[a] = math.sqrt(max(0, 1 + r[a, a] - r[b, b] - r[c, c])) / 2
        q[b], q[c] = (r[a, b] + r[b, a]) / 4 / q[a], (r[a, c] + r[c, a]) / 4 / q[a]
        w = (r[c, b] - r[b, c]) / 4 / q[a]
        x, y, z = q
    return vec(x, z, -y, w)


def steady(qs):
    """Each quaternion on the side of the one before; the last stays the first."""
    out = [qs[0]]
    for q in qs[1:-1]:
        out.append(-q if np.dot(q, out[-1]) < 0 else q)
    return out + [qs[0]]


def write_clip(path, name, tracks):
    """Adds one animation to a .glb and makes its glowing material unlit. Every channel has a key on every frame, joined by straight lines."""
    raw = open(path, 'rb').read()
    size = struct.unpack('<I', raw[12:16])[0]
    doc, data = json.loads(raw[20:20 + size]), bytearray(raw[28 + size:])
    ids = {n['name']: k for k, n in enumerate(doc['nodes'])}

    def accessor(rows, kind):
        a = np.array(rows, '<f4').reshape(len(rows), -1)
        while len(data) % 4:
            data.append(0)
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(data), 'byteLength': a.nbytes})
        data.extend(a.tobytes())
        doc['accessors'].append({'bufferView': len(doc['bufferViews']) - 1, 'componentType': 5126, 'count': len(a), 'type': kind,
                                 'min': [float(v) for v in a.min(0)], 'max': [float(v) for v in a.max(0)]})
        return len(doc['accessors']) - 1

    count = len(next(iter(next(iter(tracks.values())).values())))
    times = accessor([k / FPS for k in range(count)], 'SCALAR')
    samplers, channels = [], []
    for part, rows in tracks.items():
        for channel, values in rows.items():
            samplers.append({'input': times, 'output': accessor(values, 'VEC4' if channel == 'rotation' else 'VEC3'), 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': ids[part], 'path': channel}})
    for mat in doc['materials']:  # Blender writes a glowing surface as black with an emission map; the game reads the colour map
        if mat['name'].endswith('-glow'):
            mat.pop('emissiveFactor'), mat.pop('emissiveTexture')
            mat['pbrMetallicRoughness'] = doc['materials'][0]['pbrMetallicRoughness']
            mat['extensions'] = {'KHR_materials_unlit': {}}
            doc['extensionsUsed'] = ['KHR_materials_unlit']
            del doc['textures'][1:]
    doc['animations'] = [{'name': name, 'samplers': samplers, 'channels': channels}]
    while len(data) % 4:
        data.append(0)
    doc['buffers'][0]['byteLength'] = len(data)
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(data)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(data), b'BIN\0') + bytes(data))


def read_clip(path):
    """What the file says: (name, seconds, moving nodes, largest gap between the first and the last key)."""
    raw = open(path, 'rb').read()
    size = struct.unpack('<I', raw[12:16])[0]
    doc, data = json.loads(raw[20:20 + size]), raw[28 + size:]
    clip, = doc['animations']

    def rows(k):
        a = doc['accessors'][k]
        width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(data, '<f4', a['count'] * width, doc['bufferViews'][a['bufferView']]['byteOffset']).reshape(-1, width)

    gap = max(float(abs(v[0] - v[-1]).max()) for v in (rows(s['output']) for s in clip['samplers']))
    long = max(float(rows(s['input']).max()) for s in clip['samplers'])
    return clip['name'], round(long, 3), sorted({doc['nodes'][c['target']['node']]['name'] for c in clip['channels']}), gap


# Motions: arrays with one number per frame.

def curve(n, *keys, gain=0):
    """Keys (frame, value, how it gets there): s eases both ends, a speeds up, d slows down, l straight, h waits, then jumps.

    gain: how much more the value is after one loop, for turns.
    """
    keys = sorted(keys, key=lambda k: k[0])
    first = (keys[0][0] + n, keys[0][1] + gain, keys[0][2])
    keys = [(keys[-1][0] - n, keys[-1][1] - gain, 's')] + keys + [first]
    ease = {'s': lambda t: t * t * (3 - 2 * t), 'a': lambda t: t * t, 'd': lambda t: t * (2 - t), 'l': lambda t: t, 'h': lambda t: 0}
    out = np.zeros(n)
    for f in range(n):
        for a, b in zip(keys, keys[1:]):
            if a[0] <= f < b[0]:
                out[f] = a[1] + (b[1] - a[1]) * ease[b[2]]((f - a[0]) / (b[0] - a[0]))
    return out


def late(x, frames):
    """The same motion, frames later."""
    k = np.arange(len(x)) - frames
    return np.interp(k, np.arange(len(x)), x, period=len(x))


def spring(target, hz, damp, loops=6, fine=20):
    """A part hung on a spring from another: late, overshooting, settling. damp 1 does not overshoot."""
    n, w = len(target), 2 * math.pi * hz
    x, v, out = target[0], 0, np.zeros(n)
    for k in range(loops * n * fine):
        f = k / fine % n
        i = int(f)
        goal = target[i] + (target[(i + 1) % n] - target[i]) * (f - i)
        if k % fine == 0:
            out[i] = x
        v += (w * w * (goal - x) - 2 * damp * w * v) / FPS / fine
        x += v / FPS / fine
    return out


def toss(floor, pull=260, bounce=.35, loops=8, fine=20):
    """The height of a loose thing on a moving floor: thrown up when the floor drops away, it falls and bounces."""
    n = len(floor)
    z, v, was, out = floor[0], 0, floor[-1], np.zeros(n)
    for k in range(loops * n * fine):
        f = k / fine % n
        i = int(f)
        low = floor[i] + (floor[(i + 1) % n] - floor[i]) * (f - i)
        push = (low - was) * FPS * fine
        if k % fine == 0:
            out[i] = z
        v -= pull / FPS / fine
        z += v / FPS / fine
        if z <= low:
            z, v = low, max(push, push - bounce * (v - push))
        was = low
    return out


def shake(n, hz, seed, amount=1):
    """Uneven trembling, made of whole turns per loop near hz. amount may change over the loop."""
    t = np.arange(n) / n
    base = max(1, round(hz * n / FPS))
    total = sum(np.sin(2 * math.pi * (max(1, base + d) * t + rnd(seed, d))) * a for d, a in ((0, .5), (2, .3), (-3, .25), (5, .2)))
    return total * amount


def bump(n, at, rise, fall, power=1):
    """0 to 1 and back: rise frames up, fall frames down, peak at `at`."""
    k = (np.arange(n) - at + n / 2) % n - n / 2
    v = np.where(k < 0, np.clip(1 + k / rise, 0, 1), np.clip(1 - k / fall, 0, 1))
    return (v * v * (3 - 2 * v)) ** power


def span(n, a, b):
    """1 from frame a up to b, 0 elsewhere."""
    k = (np.arange(n) - a) % n
    return (k < (b - a)).astype(float)


def after(n, a, long):
    """0 to 1 over `long` frames from frame a, then 0 again."""
    k = (np.arange(n) - a) % n
    return np.where(k < long, k / long, 0)


# Round shapes that kit.py's upright prism cannot make.

def ring(mid, axis, r, n, turn=.5, flat=1):
    """n points round an axis, r to the flat of a side."""
    axis = unit(vec(*axis))
    side = unit(np.cross(axis, vec(0, 0, 1) if abs(axis[2]) < .9 else vec(0, 1, 0)))
    up = np.cross(side, axis)
    r = r / math.cos(math.pi / n)
    return [vec(*mid) + side * r * math.cos((k + turn) * 2 * math.pi / n) + up * r * flat * math.sin((k + turn) * 2 * math.pi / n) for k in range(n)]


def turned(m, base, axis, rings, n, paint, start=None, end=None, turn=.5):
    """Rings [(how far along the axis, r)] joined into a round body. start and end paint the two flat ends. r 0 is a point."""
    base, axis = vec(*base), unit(vec(*axis))
    rs = [ring(base + axis * a, axis, r, n, turn) if r else [base + axis * a] * n for a, r in rings]
    up = axis if abs(axis[2]) > .5 else (0, 0, 1)
    for lo, hi, (a, ra), (b, rb) in zip(rs, rs[1:], rings, rings[1:]):
        for k in range(n):
            q = (k + 1) % n
            pts = [lo[k], lo[q], hi[q], hi[k]] if ra and rb else [lo[k], lo[q], hi[k]] if ra else [lo[k], hi[q], hi[k]]
            mid = sum(pts) / len(pts)
            core = base + axis * np.dot(mid - base, axis)
            out = mid - core if abs(ra - rb) < 4 * abs(a - b) else (mid - core) * .05 + axis * np.sign((ra - rb) * (b - a))
            m.poly(pts, paint, out, up=up)
    if start:
        m.poly(rs[0], start, -axis)
    if end:
        m.poly(rs[-1], end, axis)


def tube(m, pts, r, n, paint, ends=True, closed=False):
    """A pipe of n sides through a list of points."""
    pts = [vec(*p) for p in pts]
    rs, side = [], None
    for k, p in enumerate(pts):
        d = unit(pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)])
        if side is None:
            side = unit(np.cross(d, vec(0, 0, 1) if abs(d[2]) < .9 else vec(0, 1, 0)))
        side = unit(side - d * np.dot(side, d))
        up = np.cross(side, d)
        q = (r[k] if isinstance(r, (list, tuple)) else r) / math.cos(math.pi / n)
        rs.append([p + side * q * math.cos((j + .5) * 2 * math.pi / n) + up * q * math.sin((j + .5) * 2 * math.pi / n) for j in range(n)])
    for lo, hi, a, b in zip(rs, rs[1:], pts, pts[1:]):
        for k in range(n):
            q = (k + 1) % n
            m.poly([lo[k], lo[q], hi[q], hi[k]], paint, (lo[k] + lo[q] + hi[k] + hi[q]) / 4 - (a + b) / 2, up=b - a)
    if ends:
        m.poly(rs[0], paint, pts[0] - pts[1])
        m.poly(rs[-1], paint, pts[-1] - pts[-2])


def blob(m, mid, r, paint, n=6, half=False, turn=.5):
    """A low round lump, r in x, y and z; half: only the upper side."""
    mid, r = vec(*mid), vec(*r)
    levels = [0, .5, .87] if half else [-.87, -.3, .3, .87]
    rows = []
    for z in levels:
        q = math.sqrt(max(0, 1 - z * z)) if half or abs(z) < .8 else .5
        rows.append([mid + r * vec(q * math.cos((k + turn) * 2 * math.pi / n), q * math.sin((k + turn) * 2 * math.pi / n), z) for k in range(n)])
    for lo, hi in zip(rows, rows[1:]):
        for k in range(n):
            q = (k + 1) % n
            pts = [lo[k], lo[q], hi[q], hi[k]]
            m.poly(pts, paint, sum(pts) / 4 - mid + vec(0, 0, .01))
    m.poly(rows[-1], paint, (0, 0, 1))
    if not half:
        m.poly(rows[0], paint, (0, 0, -1))
