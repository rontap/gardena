import math

from gen import Canvas

# ---------------------------------------------------------------- soybean

UP = [".LL.", "LLLL", "LLLL", "LLLg", ".gg."]
SIDE = [".LLL.", "LLLLL", "LLLgg", ".ggg."]
UP_Y = [".yy.", "yyyy", "yyyy", "yyyd", ".dd."]
SIDE_Y = [".yyy.", "yyyyy", "yyydd", ".ddd."]
POD = ["hy", "yd", "hy", "yd", "yd"]


def trifoliate(cv, nx, ny, yellow=False, sides=(True, True)):
    up, side = (UP_Y, SIDE_Y) if yellow else (UP, SIDE)
    if sides[0]:
        cv.blob(nx - 5, ny - 2, side)
    if sides[1]:
        cv.blob(nx + 2, ny - 2, side)
    cv.blob(nx - 1, ny - 6, up)
    cv.rect(nx, ny - 1, 2, 2, 'G')


SOY_SPROUT = [
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "......kkkk....kkkk......",
    ".....kLLLLk..kLLLLk.....",
    ".....kLLLgkkkkgLLLk.....",
    "......kkggkGGkggkk......",
    "........kkkGGkkk........",
    "...........GG...........",
    "...kkkkk...GG...kkkkk...",
    "..kLLLLLk..GG..kLLLLLk..",
    "..kLLLLLLkkGGkkLLLLLLk..",
    "..kgLLLLggkGGkggLLLLgk..",
    "...kggggkk.GG.kkggggk...",
    "....kkkk...GG...kkkk....",
    "...........kk...........",
    "........................",
    "........................",
    "........................",
    "........................",
]


def soy_sprout():
    return Canvas().grid(SOY_SPROUT)


def soy_frame(cv, yellow_top=False):
    cv.rect(11, 6, 2, 13, 'G').rect(11, 19, 2, 1, 'k')
    cv.rect(8, 14, 3, 2, 'G')
    cv.rect(13, 11, 3, 2, 'G')
    trifoliate(cv, 6, 15)
    trifoliate(cv, 16, 12)
    trifoliate(cv, 11, 7, yellow=yellow_top)
    cv.rect(11, 8, 2, 11, 'G')


def soy_grow():
    cv = Canvas()
    soy_frame(cv)
    return cv


def soy_ripe():
    cv = Canvas()
    soy_frame(cv, yellow_top=True)
    for x, y in ((9, 8), (13, 14), (8, 15), (19, 13), (3, 16), (14, 6)):
        cv.blob(x, y, POD)
    return cv


def soy_dead():
    cv = Canvas()
    cv.blob(11, 9, ["D"] * 10)
    cv.blob(6, 12, ["dd..", "dDD.", ".DDD"])
    cv.blob(14, 13, ["..dd", ".DDd", "DDD."])
    cv.blob(8, 7, ["d", "D"])
    cv.blob(3, 18, ["DDdd", ".DD."])
    cv.blob(16, 18, ["ddD.", ".DDD"])
    return cv


def _dist_seg(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
    cx, cy = ax + t * vx, ay + t * vy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5, t, (px - cx) * vy - (py - cy) * vx


def soy_fruit():
    """An open pod lying on the diagonal, three beans showing."""
    ax, ay, bx, by = 6.0, 6.5, 17.5, 17.0
    rows = []
    for y in range(24):
        row = ''
        for x in range(24):
            d, t, side = _dist_seg(x + 0.5, y + 0.5, ax, ay, bx, by)
            if d > 4.6:
                row += '.'
                continue
            beans = [(ax + f * (bx - ax), ay + f * (by - ay)) for f in (0.12, 0.5, 0.88)]
            bd = min(((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) ** 0.5 for cx, cy in beans)
            if d <= 2.9 and bd <= 2.6:
                bcx, bcy = min(beans, key=lambda b: (x + 0.5 - b[0]) ** 2 + (y + 0.5 - b[1]) ** 2)
                dx, dy = x + 0.5 - bcx, y + 0.5 - bcy
                row += 'y' if dx + dy > 1.2 else 'h'
            elif d <= 2.9:
                row += 'D'
            else:
                row += 'd' if (side > 0 and d > 4.0) else 'y'
        rows.append(row)
    cv = Canvas()
    cv.blob(0, 0, rows)
    cv.blob(3, 2, ["GG", "GG"])
    return cv


# Tabletop dispenser: red cap with a spout; glass neck widening to a round-bottomed body, dark sauce
# inside, a glint down the left of the glass and the brown of the sauce where the glass is thin.
SOY_CAP = [
    "...rr...",
    "..rrrR..",
    ".rhrrrR.",
    "rhrrrrRR",
    "RRRRRRRR",
]
SOY_GLASS = [
    ".....wkkw.....",
    ".....whkw.....",
    "....whkkkw....",
    "..whkkkkkkDw..",
    ".whkkkkkkkkDw.",
    "whkkkkkkkkkkDw",
    "whkkkkkkkkkkDw",
    "wkkkkkkkkkkkDw",
    "wkkkkkkkkkkkDw",
    "wkkkkkkkkkkkDw",
    "wkkkkkkkkkkDDw",
    ".wDDDDDDDDDDw.",
    "..wwwwwwwwww..",
]


def soy_sauce():
    return Canvas().blob(5, 8, SOY_GLASS).blob(8, 2, SOY_CAP)


# ---------------------------------------------------------------- saffron

def blade(cv, x, y, n, lean=0, every=3, tip='LL', body='gL'):
    cols = [0 if lean == 0 else lean * (i // every) for i in range(n)]
    lo = min(cols)
    width = max(cols) - lo + 2
    rows = []
    for i in range(n):
        s = cols[i] - lo
        rows.append('.' * s + (tip if i == 0 else body) + '.' * (width - s - 2))
    cv.blob(x + lo, y, rows)


def saffron_sprout():
    cv = Canvas()
    blade(cv, 8, 14, 5, lean=-1, every=2)
    blade(cv, 14, 13, 6, lean=1, every=2)
    blade(cv, 11, 11, 8)
    return cv


CUP = [
    "b......b",
    "pb....bp",
    "ppbyybpp",
    "pppyyppp",
    ".pppppp.",
    "..pppp..",
]
THREADS = [
    "r...r...r",
    ".r..r..r.",
    "..r.r.r..",
    "...rrr...",
]
BUD = [".b.", "pbp", "pbp", "ppp", ".p."]


def flower(cv, x, y):
    cv.blob(x + 3, y + 6, ["h"] * (19 - (y + 6)))
    cv.blob(x, y, CUP)
    cv.blob(x - 1, y - 2, THREADS)


def saffron_grow():
    cv = Canvas()
    blade(cv, 3, 9, 11, lean=-1, every=4)
    blade(cv, 18, 8, 12, lean=1, every=4)
    blade(cv, 7, 6, 14, lean=-1, every=6)
    blade(cv, 14, 5, 15, lean=1, every=7)
    blade(cv, 11, 7, 13)
    cv.blob(11, 13, ["h"] * 6)
    cv.blob(10, 8, BUD)
    return cv


def saffron_ripe():
    cv = Canvas()
    blade(cv, 3, 11, 9, lean=-1, every=5)
    blade(cv, 18, 10, 10, lean=1, every=5)
    blade(cv, 10, 8, 12)
    flower(cv, 2, 10)
    flower(cv, 14, 8)
    return cv


def saffron_dead():
    cv = Canvas()
    cv.blob(5, 15, ["dD"] * 3)
    cv.blob(10, 13, ["dd", "Dd", "Dd", "Dd", "Dd"])
    cv.blob(15, 15, ["dD"] * 3)
    cv.blob(4, 19, ["DDDDddddDDDDdd"])
    return cv


SAFFRON_FRUIT_CUP = [
    "b..........b",
    "pb........bp",
    "ppb......bpp",
    "pppb.yy.bppp",
    "ppppbyybpppp",
    ".pppppppppp.",
    "..pppppppp..",
    "...pppppp...",
    "....pppp....",
]
SAFFRON_FAN = [
    "rr.....r.....rr",
    ".r.....r.....r.",
    "..r....r....r..",
    "...r...r...r...",
    "....r..r..r....",
    ".....r.r.r.....",
    "......rrr......",
]


def saffron_fruit():
    cv = Canvas()
    cv.blob(11, 17, ["hh"] * 6)
    cv.blob(6, 8, SAFFRON_FRUIT_CUP)
    cv.blob(4, 2, SAFFRON_FAN)
    return cv


# ---------------------------------------------------------------- lavender

MOUND = [
    "...gLg..gLg..gLg....",
    "..gLgGgLgGgLgGgLgg..",
    ".gLgGgLgGgLgGgLgGgg.",
    "gGgLgGgLgGgLgGgLgGgg",
    "GgGgGgGgGgGgGgGgGgGG",
    ".GGGGGGGGGGGGGGGGGG.",
]
SMALL_MOUND = [
    "..g..L..g..",
    "..gL.gL.gL.",
    ".gLgGgLgGg.",
    "gGgLgGgLgGg",
    ".GGGGGGGGG.",
]
HEAD = ["wp", "pw", "wp", "pp", "wp", "pp"]


def lavender_sprout():
    return Canvas().blob(6, 14, SMALL_MOUND)


def lavender_grow():
    cv = Canvas()
    for x, top in ((5, 8), (9, 6), (13, 5), (17, 7)):
        cv.blob(x, top, ["g"] + ["G"] * (14 - top))
    cv.blob(2, 13, MOUND)
    return cv


def lavender_ripe():
    cv = Canvas()
    for x, top in ((3, 11), (6, 9), (9, 8), (12, 7), (15, 8), (18, 10)):
        cv.blob(x, top, ["G"] * (14 - top))
        cv.blob(x, top - 6, HEAD)
    cv.blob(2, 13, MOUND)
    return cv


def lavender_dead():
    return Canvas().blob(3, 15, [
        "..d.D..d..D..d...",
        ".dDdDDdDdDDdDdDd.",
        "DDdDDdDDdDDdDDdDD",
        ".DDDDDDDDDDDDDDD.",
    ])


def lavender_fruit():
    cv = Canvas()
    for x, top in ((5, 4), (9, 2), (13, 2), (17, 4)):
        cv.blob(x, top, HEAD + ["G"] * (12 - top - 6))
    cv.blob(8, 12, ["GG.GG.GG", "GG.GG.GG", ".GGGGGG.", "..GGGG..", ".GG..GG.", "GG....GG", "G......G"])
    cv.blob(7, 13, ["RRRRRRRRRR", "dRdRdRdRdR"])
    return cv


# ---------------------------------------------------------------- coffee

# An upright shrub: opposite pairs of dark glossy leaves on side branches, each leaf its own
# oval with a light midrib; cherries cluster at the stem where the branches start.


def pair(left):
    return left, [r[::-1] for r in left]


def leaf(n):
    """Flat leaf pair, n wide, 3 tall."""
    return pair(['..' + 'g' * (n - 3) + '.', 'g' + 'L' * (n - 2) + 'g', '.' + 'G' * (n - 2) + '.'])


def droop(n):
    """Leaf pair whose tips hang lower than their base, n wide, 4 tall."""
    return pair(['...' + 'g' * (n - 4) + '.', '.g' + 'L' * (n - 3) + 'g', 'gL' + 'G' * (n - 3) + '.', 'GG' + '.' * (n - 2)])


# Pair, left x, top y; drawn from the bottom tier up so each tier sits in front of the one below.
TIERS = ((leaf(5), 5, 1), (droop(7), 3, 4), (droop(9), 1, 8), (droop(7), 3, 12))
CHERRIES = ["hrrr", "rRrR", ".rr.", ".rR."]
HANG = ["DDDD", "dD..", "dD..", "D..."]


def coffee_frame(cv):
    cv.blob(11, 1, ["LL"] + ["GG"] * 9 + ["dD"] * 8)
    for (left, right), x, y in reversed(TIERS):
        cv.blob(x, y, left).blob(24 - x - len(left[0]), y, right)
    return cv


def coffee_sprout():
    cv = Canvas()
    cv.blob(11, 10, ["gL"] * 9)
    cv.blob(5, 9, [".ggg.", "gLLLg", ".GGG."]).blob(14, 9, [".ggg.", "gLLLg", ".GGG."])
    cv.blob(11, 7, ["hh", "dh"])
    return cv


def coffee_grow():
    return coffee_frame(Canvas())


def coffee_ripe():
    cv = coffee_frame(Canvas())
    for x, y in ((7, 6), (13, 6), (7, 10), (13, 10), (7, 14), (13, 14)):
        cv.blob(x, y, CHERRIES)
    return cv


def coffee_dead():
    cv = Canvas()
    cv.blob(11, 5, ["dD"] * 14)
    for y in (7, 12):
        left, right = pair(HANG)
        cv.blob(6, y, left).blob(14, y, right)
    cv.blob(4, 18, ["ddDD"]).blob(16, 18, ["DDdd"])
    return cv


BEAN_A, BEAN_B = 10.0, 7.2  # half length, half width


def bean(paint):
    """One bean on the diagonal, flat face up, the S-shaped crease along it; lit from the top left.
    paint(lit, u, crease, inner) gives the colour of a pixel inside the bean outline."""
    rows = []
    for y in range(24):
        row = ''
        for x in range(24):
            dx, dy = x + 0.5 - 12, y + 0.5 - 12
            u, v = (dx - dy) / 2 ** 0.5, (dx + dy) / 2 ** 0.5  # along the bean, across it (+ to the bottom right)
            if (u / BEAN_A) ** 2 + (v / BEAN_B) ** 2 > 1:
                row += '.'
                continue
            vc = 1.4 * math.sin(math.pi * u / BEAN_A)
            inner = abs(u) < BEAN_A - 2.5
            if inner and abs(v - vc) < 0.75:
                row += 'k'
                continue
            row += paint(-v / BEAN_B, u, vc - v, inner)
        rows.append(row)
    return Canvas().blob(0, 0, rows)


def coffee_fruit():
    def paint(lit, u, crease, inner):
        if lit > 0.62 and -0.25 * BEAN_A < u < 0.1 * BEAN_A:
            return 'h'
        if lit > 0.45 or (inner and 0 < crease < 1.9):
            return 'd'
        return 'D'
    return bean(paint)


def roasted_coffee():
    """The coffee bean roasted darker: dark brown body, a thin lit rim and one small glint of oil."""
    def paint(lit, u, crease, inner):
        if lit > 0.72 and -0.12 * BEAN_A < u < 0.08 * BEAN_A:
            return 'h'
        if lit > 0.6:
            return 'd'
        return 'D'
    return bean(paint)


# A sealed bag of ground coffee: folded top seam, a pale label with a bean on it.
COFFEE_BAG = [
    ".DDDDDDDDDDDD.",
    ".DDDDDDDDDDDD.",
    "..RRRRRRRRRR..",
    ".RRRRRRRRRRRR.",
    "RRRRRRRRRRRRRR",
    "RRhhhhhhhhhhRR",
    "RRhhhhhhhhhhRR",
    "RRhhhDDDDhhhRR",
    "RRhhDDdDDDhhRR",
    "RRhhDdDkDDhhRR",
    "RRhhDDDDkDhhRR",
    "RRhhhDDDDhhhRR",
    "RRhhhhhhhhhhRR",
    "RRRRRRRRRRRRRR",
    "RRRRRRRRRRRRRR",
    "RRRRRRRRRRRRRR",
    ".RRRRRRRRRRRR.",
]


def ground_coffee():
    return Canvas().blob(5, 4, COFFEE_BAG)


# ---------------------------------------------------------------- shapes from lines and curves

def raster(f):
    """24 rows from f(x, y) -> letter, sampled at pixel centres; the border is left for the outline."""
    return [''.join(f(x + 0.5, y + 0.5) if 0 < x < 23 and 0 < y < 23 else '.' for x in range(24)) for y in range(24)]


def along(px, py, ax, ay, bx, by):
    """How far along a -> b (0 at a, 1 at b, not clamped) and the signed distance across it."""
    vx, vy = bx - ax, by - ay
    n = math.hypot(vx, vy)
    return ((px - ax) * vx + (py - ay) * vy) / (n * n), ((px - ax) * vy - (py - ay) * vx) / n


def lit_side(s, ax, ay, bx, by):
    """True on the side of a -> b that faces up; the left side of a vertical line."""
    vx, vy = bx - ax, by - ay
    return s * (vx if vx else -vy) > 0


def stick(ax, ay, bx, by, r, c):
    def f(x, y):
        t = max(0.0, min(1.0, along(x, y, ax, ay, bx, by)[0]))
        return c if math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) <= r else '.'
    return raster(f)


def bezier(p0, p1, p2, n=120):
    def at(t):
        u = 1 - t
        return (u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1])
    return [at(i / n) for i in range(n + 1)]


def on_curve(pts, x, y):
    """Index of the nearest sample, the distance to it, and the signed distance across the curve."""
    n = len(pts) - 1
    i = min(range(n + 1), key=lambda k: (x - pts[k][0]) ** 2 + (y - pts[k][1]) ** 2)
    cx, cy = pts[i]
    tx, ty = pts[min(i + 1, n)][0] - pts[max(i - 1, 0)][0], pts[min(i + 1, n)][1] - pts[max(i - 1, 0)][1]
    return i, math.hypot(x - cx, y - cy), ((x - cx) * ty - (y - cy) * tx) / math.hypot(tx, ty)


def ribbon(p0, p1, p2, w0, w1, top='L', under='g'):
    """A stroke along a curve, half width w0 at p0 tapering to w1 at p2; the side facing up takes top."""
    pts = bezier(p0, p1, p2)
    n = len(pts) - 1

    def f(x, y):
        i, d, s = on_curve(pts, x, y)
        if d > w0 + (w1 - w0) * i / n or (i in (0, n) and d > 0.6):
            return '.'
        tx = pts[min(i + 1, n)][0] - pts[max(i - 1, 0)][0]
        return top if (s > 0) == (tx < 0) or abs(s) < 0.3 else under
    return raster(f)


# The dead chilli and raspberry: the stage drawn by hand before these crops were generated, kept as it was.
BUSH_DEAD = [
    ".......kkk......",
    ".......DDD......",
    "kkk....DDD......",
    "DDD....DDD...kkk",
    "DDD....DDD...ddd",
    "DDD....DDD...ddd",
    "DDD....DDD...ddd",
    "DDkDDDDkDD...ddd",
    "DDkDDDDkDDkdddkd",
    "kkkkkkkkkkkdddkk",
    "..........kkkkk.",
]


# ---------------------------------------------------------------- chilli

# A bush that forks in two at each branch point, glossy pointed leaves; white flowers while it grows,
# then long red pods hanging below the leaves.

def leafy(ax, ay, bx, by, w):
    """A pointed leaf from its base a to its tip b, widest a third of the way out; the half facing up is lit,
    the other half has a dark rim."""
    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        half = w * math.sin(math.pi * t ** 0.75) if 0 <= t <= 1 else -1
        if abs(s) > half:
            return '.'
        if lit_side(s, ax, ay, bx, by) or abs(s) < 0.35:
            return 'L'
        return 'G' if abs(s) > half - 0.8 else 'g'
    return raster(f)


def chilli_sprout():
    """Two long narrow seed leaves in a V, the first pair of true leaves opening between them."""
    cv = Canvas()
    cv.blob(0, 0, stick(12, 19, 12, 12, 0.9, 'G'))
    cv.blob(0, 0, leafy(11.5, 14, 3.5, 11, 1.4))
    cv.blob(0, 0, leafy(12.5, 14, 20.5, 11, 1.4))
    cv.blob(0, 0, leafy(12, 12, 9.5, 6.5, 1.6))
    cv.blob(0, 0, leafy(12, 12, 15, 7, 1.6))
    return cv


# Leaf base x, y, tip x, y, half width; drawn bottom first so the upper leaves sit in front.
CHILLI_LEAVES = (
    (12, 14, 5, 16, 2.0), (12, 13, 19, 16, 2.0),
    (9, 9, 2, 10, 2.1), (16, 8, 22, 11, 2.1),
    (9, 8, 5, 2, 2.0), (15, 7, 21, 3, 2.0),
    (12, 8, 11, 1, 1.8),
)
BLOSSOM = [".h.", "hyh", ".h."]
PEPPER = [
    ".gL..",
    "gLLG.",
    "hrrR.",
    "hrrR.",
    "hrrR.",
    "rrrR.",
    ".rrRR",
    ".rrR.",
    "..rR.",
    "..rR.",
    "...R.",
]


def chilli_frame(cv):
    cv.blob(0, 0, stick(12, 19, 12, 12, 0.9, 'G'))
    cv.blob(0, 0, stick(12, 13, 8.5, 8.5, 0.8, 'G'))
    cv.blob(0, 0, stick(12, 13, 15.5, 7.5, 0.8, 'G'))
    for ax, ay, bx, by, w in CHILLI_LEAVES:
        cv.blob(0, 0, leafy(ax, ay, bx, by, w))
    return cv


def chilli_grow():
    return chilli_frame(Canvas()).blob(5, 12, BLOSSOM).blob(17, 12, BLOSSOM)


def chilli_ripe():
    cv = chilli_frame(Canvas())
    for x, y in ((5, 9), (11, 11), (16, 8)):
        cv.blob(x, y, PEPPER)
    return cv


def chilli_dead():
    return Canvas().blob(4, 10, BUSH_DEAD, outline=False)


def chilli_fruit():
    """One pod: green cap and stalk at the top right, the pod falling from the cap and curving to the left,
    tip at the bottom left; lit from the top left, a pale streak of gloss along the lit side."""
    pts = bezier((17.0, 6.0), (15.0, 18.0), (4.0, 19.0), 200)

    def f(x, y):
        i, d, s = on_curve(pts, x, y)
        t = i / 200
        cx, cy = pts[i]
        r = 3.7 * min(1.0, 0.62 + 4 * t) * (1 - t) ** 0.6
        if d > r or (i in (0, 200) and d > 0.5):
            return '.'
        lit = (cx - x + cy - y) / (2 ** 0.5 * max(r, 0.5))
        if t < 0.1 + 0.035 * math.cos(s * 2.4):
            return 'L' if lit > -0.2 else 'g'
        if 0.35 < lit < 0.75 and 0.15 < t < 0.6:
            return 'h'
        return 'R' if lit < -0.3 else 'r'

    cv = Canvas()
    cv.blob(0, 0, ribbon((17, 6), (17.5, 3), (20, 2), 1.0, 0.8, 'L', 'G'))
    return cv.blob(0, 0, raster(f))


# ---------------------------------------------------------------- raspberry

# Reddish canes arching out from the root; dark toothed leaves of three leaflets; berries hanging under them.
# Named is Black raspberry: the same berry in grape purple with black between the drupelets.

def serrated(ax, ay, bx, by, w):
    """A leaflet from base a to tip b with a toothed edge and a pale midrib, darker green than a chilli leaf."""
    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        half = w * math.sin(math.pi * t ** 0.65) * (0.62 + 0.38 * (t * 3 % 1)) if 0 <= t <= 1 else -1
        if abs(s) > half:
            return '.'
        if abs(s) < 0.45 and 0.1 < t < 0.75:
            return 'L'
        return 'g' if lit_side(s, ax, ay, bx, by) else 'G'
    return raster(f)


def compound(cv, x, y, dx, dy, size, spread):
    """A raspberry leaf from its stalk end at x, y: the end leaflet toward (dx, dy), a side leaflet
    turned spread radians to either side of it."""
    n = math.hypot(dx, dy)
    ux, uy = dx / n, dy / n
    for a in (spread, -spread):
        vx, vy = ux * math.cos(a) - uy * math.sin(a), ux * math.sin(a) + uy * math.cos(a)
        cv.blob(0, 0, serrated(x, y, x + vx * 5 * size, y + vy * 5 * size, 2.0 * size))
    cv.blob(0, 0, serrated(x, y, x + ux * 7 * size, y + uy * 7 * size, 2.5 * size))


CANES = (((11, 19), (9, 11), (5, 9)), ((13, 19), (15, 11), (19, 8)), ((12, 19), (12, 13), (12, 9)))
BERRY = [
    ".br.",
    "brbR",
    "rbrR",
    ".rR.",
]
BLACK_BERRY = [
    ".bp.",
    "bpkp",
    "pkpk",
    ".pk.",
]


def rasp_sprout():
    cv = Canvas()
    cv.blob(0, 0, ribbon((12, 19), (12, 15), (12, 11), 1.0, 0.8, 'R', 'D'))
    cv.blob(0, 0, serrated(12, 16, 5, 14, 2.0))
    compound(cv, 12, 11, 0, -1, 0.8, 0.95)
    return cv


def rasp_frame(cv):
    for p0, p1, p2 in CANES:
        cv.blob(0, 0, ribbon(p0, p1, p2, 1.0, 0.8, 'R', 'D'))
    cv.blob(0, 0, serrated(11, 15, 3, 16, 2.1))
    cv.blob(0, 0, serrated(13, 14, 21, 15, 2.1))
    compound(cv, 5, 9, -1, -0.5, 0.7, 0.8)
    compound(cv, 19, 8, 1, -0.6, 0.7, 0.8)
    compound(cv, 12, 9, 0, -1, 0.8, 0.85)
    return cv


def rasp_grow():
    return rasp_frame(Canvas())


def rasp_ripe(berry):
    cv = rasp_frame(Canvas())
    for x, y in ((2, 11), (7, 12), (15, 11), (19, 11), (8, 17), (13, 17)):
        cv.blob(x, y, berry)
    return cv


def rasp_dead():
    return Canvas().blob(4, 10, BUSH_DEAD, outline=False)


DRUPE = [".bb.", "brrr", "rrrR", ".rR."]
SEPALS = ["...GG...", "g.LGGL.g", ".gLLLLg.", "gLg..gLg"]
BLACK = {'r': 'p', 'b': 'b', 'R': 'k'}


def rasp_fruit(colours):
    """A raspberry from the side: drupelets in offset rows, each lit at its top left, the half away from the
    light darker; the sepals on top. colours maps the red letters to another berry's."""
    cells = {}
    for j in range(12):
        for i in range(-1, 7):
            for b, row in enumerate(DRUPE):
                for a, c in enumerate(row):
                    if c != '.':
                        cells.setdefault((1 + 5 * i + 2 * (j % 2) + a, 3 + 3 * j + b), c)

    def f(x, y):
        dy = y - 13.5
        if (abs(x - 12) / (6.2 * (1 - 0.025 * dy))) ** 2 + (dy / 8.4) ** 2 > 1 or y < 5:
            return '.'
        c = cells.get((int(x), int(y)), 'R')
        return {'b': 'r', 'r': 'R', 'R': 'R'}[c] if (x - 12) * 0.8 + dy * 0.6 > 4.0 else c

    rows = [''.join(colours.get(c, c) for c in r) for r in raster(f)]
    return Canvas().blob(0, 0, rows).blob(8, 2, SEPALS)


# ---------------------------------------------------------------- sugar cane

# Jointed stalks with a ring at every node; long leaves rising from the top and bending over.
# The tall middle stalk's leaves arch over the two shorter ones. Ripe stalks are gold.

SUGAR_DEAD = [
    "............kddddk",
    "kDDDDDk.....kddddk",
    "kDDDDDk.....kkkkkk",
    "kkkkkkkDDDDk......",
    "...kkkkDDDDk......",
    "...kkkkkkDDD......",
    "...kkk...DDD......",
]


def stalk(h, ripe=False, every=4, phase=0):
    lit, mid, dark, node = ('y', 'y', 'd', 'D') if ripe else ('L', 'g', 'G', 'G')
    return [(node * 3 if (i + phase) % every == every - 1 else lit + mid + dark) for i in range(h)]


def cane_leaf(x, y, side, ln):
    """A leaf rising steeply from x, y and bending over to the side, its tip just below its peak."""
    return ribbon((x, y), (x + side * 3 * ln, y - 10 * ln), (x + side * 9 * ln, y - ln), 1.2, 0.4)


def sugar_sprout():
    cv = Canvas()
    cv.blob(10, 15, stalk(4, every=3))
    cv.blob(0, 0, cane_leaf(11.5, 15, -1, 0.8))
    cv.blob(0, 0, cane_leaf(11.5, 14, 1, 0.9))
    cv.blob(0, 0, ribbon((11.5, 15), (10.5, 10), (12.5, 6), 1.3, 0.4))
    return cv


def sugar_frame(ripe):
    cv = Canvas()
    for x, top in ((3, 11), (17, 12), (10, 6)):
        cv.blob(x, top, stalk(19 - top, ripe, phase=top % 4))
    cv.blob(0, 0, ribbon((4.5, 11.5), (2.5, 6.5), (1, 12.5), 1.1, 0.4))
    cv.blob(0, 0, ribbon((18.5, 12.5), (20.5, 7.5), (22, 13.5), 1.1, 0.4))
    cv.blob(0, 0, ribbon((4.5, 11.5), (5, 8.5), (6, 6.5), 1.0, 0.4))
    cv.blob(0, 0, ribbon((18.5, 12.5), (18, 9.5), (17, 7.5), 1.0, 0.4))
    x, y = 11.5, 7.5
    for side in (-1, 1):
        cv.blob(0, 0, ribbon((x, y), (x + side * 3, y - 8), (x + side * 9.5, y + 1), 1.2, 0.4))
    cv.blob(0, 0, ribbon((x, y - 1), (x - 2, y - 5), (x - 5, y - 6), 1.1, 0.4))
    cv.blob(0, 0, ribbon((x, y - 1), (x + 2, y - 5), (x + 5, y - 5.5), 1.1, 0.4))
    cv.blob(0, 0, ribbon((x, y - 1), (x - 0.5, y - 4), (x + 0.5, y - 7), 1.1, 0.4))
    return cv


def sugar_dead():
    return Canvas().blob(3, 14, SUGAR_DEAD, outline=False)


def sugar_fruit():
    """Three cut gold stalks fanning out from the bottom left, a dark ring at every node, the pale cut face
    at the top end."""
    def piece(ax, ay, bx, by, phase):
        n = math.hypot(bx - ax, by - ay)

        def f(x, y):
            t, s = along(x, y, ax, ay, bx, by)
            if abs(s) > 2.0 or not 0 <= t <= 1:
                return '.'
            u = t * n
            if u > n - 1.4:
                return 'h' if abs(s) < 1.3 else 'y'
            if (u + phase) % 5.5 < 1.0:
                return 'D'
            return 'y' if lit_side(s, ax, ay, bx, by) or abs(s) < 0.7 else 'd'
        return raster(f)

    cv = Canvas()
    cv.blob(0, 0, piece(4, 18, 11, 2.5, 1.0))
    cv.blob(0, 0, piece(6, 20.5, 21, 13, 3.0))
    return cv.blob(0, 0, piece(4.5, 20, 18.5, 5, 0.0))


# ---------------------------------------------------------------- stages kept as drawn by hand

# Stages drawn by hand before these crops were generated, kept as they were.
# The dead wheat is SUGAR_DEAD: the sugar cane kept the wheat's. The dead vanilla is BUSH_DEAD.
CARROT_DEAD = [
    "............kkkkkk",
    "kkkkkkk.....kddddk",
    "kDDDDDkkkkkkkddddk",
    "kDDDDDkDDDDDkkkkkk",
    "kkkkkkkDDDDDk.....",
    "......kkDDDkk.....",
    "........DDD.......",
    "........kkk.......",
]
TOMATO_DEAD = [
    "...............kkkkk",
    "..kkkkkkkkkkkkkkdddk",
    "..kDDDDDDDDDDDDkdddk",
    "..kDDDDDDDDDDDDkdddk",
    "kkkkkDddddddddDkkkkk",
    "kDDDkDddddddddDDDk..",
    "kDDDkDDDDDDDDDDDDk..",
    "kDDDkkkkkkkkkkkkkk..",
    "kkkkk...............",
]
POTATO_RIPE = [
    "....kkkkkkkkkkkk...",
    "....kLLLLLLLLLLk...",
    "....kLLLLLLLLLLk...",
    ".kkkkLLLLLLLLLLkkkk",
    ".kLgkkkkkkkkkkkkLLk",
    ".kLgggLLLLLLLLLLLLk",
    ".kLgggGGGGGGGGgggLk",
    ".kLLLGGGGGGGGGgggLk",
    ".kLLLGGGGGGGGGgggLk",
    ".kLLLLLLLLLLLLLLLLk",
    "kkkkkkkkkkkkkkkkkkk",
    "kdddddkkDDDDkkddddk",
    "kdhdddkkDhDDkkdhddk",
    "kdddddkkDDDDkkddddk",
    "kdddkdkkDDDkkkdddkk",
    "kkkkkkkkkkkkkkkkkkk",
]
POTATO_RIPE_NAMED = POTATO_RIPE[:11] + [
    "kwwwwwkkwwwwkkwwwwk",
    "kwhwwwkkwhwwkkwhwwk",
    "kwwwwwkkwwwwkkwwwwk",
    "kwwwkwkkwwwkkkwwwkk",
    "kkkkkkkkkkkkkkkkkkk",
]
POTATO_DEAD = [
    "...............kkkkk",
    "..kkkkkkkkkkkkkkdddk",
    "..kDDDDDDDDDDDDkdddk",
    "..kDDDddddddDDDkkkkk",
    "kkkkkDddddddDDDDDk..",
    "kDDDkDDDDDDDDDDDDk..",
    "kDDDkkkkkkkkkkkkkk..",
    "kkkkk...............",
]
GRAPE_FRUIT = [
    "......kk.......",
    "......GGkLLk...",
    "......GGkkkk...",
    "......GG.......",
    "..kkkkkkkkkk...",
    "..kpppkkpppk...",
    "..kpppkkpppk...",
    "..kpppkkpppk...",
    "kkkkkkkkkkkkkkk",
    "kpppkkpppkkpppk",
    "kpppkkpppkkpppk",
    "kpppkkpppkkpppk",
    "kkkkkkkkkkkkkkk",
    "..kpppkkpppk...",
    "..kpppkkpppk...",
    "..kpppkkpppk...",
    "..kkkkkkkkkk...",
    ".....kpppk.....",
    ".....kpppk.....",
    ".....kpppk.....",
    ".....kkkkk.....",
]


def kept(x, y, rows):
    return Canvas().blob(x, y, rows, outline=False)


# ---------------------------------------------------------------- carrot

# Three leaves on long stalks fanning from the root, each cut into toothed tiers; when ripe the gold top of the
# root shows above the soil. The fruit is the root standing upright under its leaves.

def curve_frame(pts, x, y):
    """How far along the curve (0 to 1), the distance to it, the signed distance across it, and whether the point
    is on the side of the curve that faces up."""
    n = len(pts) - 1
    i, d, s = on_curve(pts, x, y)
    tx = pts[min(i + 1, n)][0] - pts[max(i - 1, 0)][0]
    return i / n, d, s, (s > 0) == (tx < 0)


def frond(p0, p1, p2, w, n=3, start=0.3, fill='split'):
    """A carrot leaf along a curve: a bare stalk, then a blade in n toothed tiers a side, each tier widest at its
    base end, the two sides offset by half a tier. fill 'split': the upper half light, the lower half dark;
    'light': light with a dark midrib and a dark lower edge."""
    pts = bezier(p0, p1, p2)

    def f(x, y):
        t, d, s, up = curve_frame(pts, x, y)
        if t < start:
            return 'g' if d <= 0.6 else '.'
        u = (t - start) / (1 - start)
        env = w * (1 - u) ** 0.5 * min(1.0, 0.5 + u * 3)
        tier = (n * u + (0.5 if up else 0)) % 1
        half = env * (0.2 + 0.8 * (1 - tier))
        if d > max(half, 0.65):
            return '.'
        if d <= 0.5:
            return 'g'
        if fill == 'split':
            return 'L' if up else 'g'
        return 'g' if (not up and d > half - 1.0) else 'L'
    return raster(f)


CARROT_LEAVES = (((8, 14), (3.5, 5)), ((16, 14), (20.5, 5)), ((12, 11), (12, 1.5)))


def carrot_sprout():
    """Two long narrow seed leaves, low to either side; the first toothed leaf standing between them."""
    cv = Canvas()
    cv.blob(0, 0, ribbon((11.5, 19.5), (8.5, 17), (5.5, 15.5), 1.0, 0.5, 'L', 'g'))
    cv.blob(0, 0, ribbon((12.5, 19.5), (15.5, 17), (18.5, 15.5), 1.0, 0.5, 'L', 'g'))
    return cv.blob(0, 0, frond((12, 20), (12, 15), (12, 9.5), 3.8, n=2, start=0.35))


def carrot_grow():
    cv = Canvas()
    for p1, p2 in CARROT_LEAVES:
        cv.blob(0, 0, frond((12, 20), p1, p2, 5.5))
    return cv


def carrot_ripe():
    """The top of the root: round, lit on the left with a pale glint, dark on the right, one groove across it;
    soil heaped at both sides."""
    def f(x, y):
        dx = x - 12
        if y < 14 or y > 20:
            return '.'
        half = 5.0 * min(1.0, ((y - 14) / 3.2) ** 0.5)
        if abs(dx) > half:
            return '.'
        if abs(y - 18.5) < 0.5 and -half + 1.5 < dx < half - 2.5:
            return 'd'
        if dx < -half + 1.4 and y < 18:
            return 'h' if y < 17 and dx > -half + 0.4 else 'y'
        return 'd' if dx > half - 1.6 else 'y'

    cv = carrot_grow().blob(0, 0, raster(f))
    return cv.blob(3, 19, ['.DD', 'DDD']).blob(18, 19, ['DD.', 'DDD'])


def carrot_root(ax, ay, bx, by, w):
    """The root from its crown a to its tip b: round at the crown, tapering to the tip; grooves run in from the dark
    side, one light strip down the lit side of the upper part."""
    sign = 1 if lit_side(1, ax, ay, bx, by) else -1

    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        if t < -0.06 or t > 1:
            return '.'
        half = w * (1 - max(t, 0)) ** 0.8 * min(1.0, ((t + 0.06) / 0.12) ** 0.5)
        if abs(s) > half:
            return '.'
        lit = sign * s / max(half, 0.5)
        if any(abs(t - r) < 0.028 for r in (0.24, 0.42, 0.6, 0.76)) and -0.85 < lit < 0.15:
            return 'd'
        if 0.45 < lit < 0.85 and 0.06 < t < 0.42:
            return 'h'
        return 'd' if lit < -0.45 else 'y'
    return raster(f)


def carrot_fruit():
    cv = Canvas()
    for p2 in ((6.5, 2), (12, 1), (17.5, 2)):
        cv.blob(0, 0, frond((12, 9), ((12 + p2[0]) / 2, 5), p2, 3.4, n=2, start=0.25, fill='light'))
    return cv.blob(0, 0, carrot_root(12, 8, 12, 22.5, 5.4))


# ---------------------------------------------------------------- tomato

# A bush of compound leaves, each drawn as its end leaflet and one side leaflet; yellow flowers while it grows,
# round tomatoes in clusters when ripe. Named is San Marzano: a long plum tomato.

def lobed(ax, ay, bx, by, w, lobes=2.5, cut=0.3):
    """A tomato leaflet from base a to tip b: a pointed oval whose edge has shallow round lobes; the half facing up
    is lit, the other half has a dark rim."""
    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        if not 0 <= t <= 1:
            return '.'
        half = w * math.sin(math.pi * t ** 0.8) * ((1 - cut) + cut * abs(math.cos(math.pi * lobes * t)))
        if abs(s) > half:
            return '.'
        if lit_side(s, ax, ay, bx, by) or abs(s) < 0.35:
            return 'L'
        return 'G' if abs(s) > half - 0.8 else 'g'
    return raster(f)


def tomato_leaf(cv, x, y, side, size, droop):
    """A compound leaf from the stem at x, y to one side (-1 left, 1 right): a side leaflet rising, then the end
    leaflet hanging lower than its base."""
    cv.blob(0, 0, lobed(x + side * 2.5 * size, y, x + side * 4.5 * size, y - 4 * size, 1.6 * size, lobes=1.5))
    cv.blob(0, 0, lobed(x, y, x + side * 8 * size, y + 3 * droop * size, 2.4 * size, lobes=2.0, cut=0.35))
    return cv


def tomato_bush():
    cv = Canvas().blob(0, 0, ribbon((12, 20), (12, 14), (12, 8), 0.8, 0.6, 'g', 'g'))
    for x, y, side, size, droop in ((11.5, 15, -1, 1.1, 0.7), (12.5, 15, 1, 1.1, 0.7),
                                    (11.5, 10, -1, 0.9, 0.8), (12.5, 10, 1, 0.9, 0.8)):
        tomato_leaf(cv, x, y, side, size, droop)
    return cv.blob(0, 0, lobed(12, 10, 12.5, 3, 2.3, lobes=1.5))


def tomato_sprout():
    """Two seed leaves to either side of the stem; the first lobed leaf above them."""
    cv = Canvas().blob(0, 0, stick(12, 19.5, 12, 11, 0.7, 'g'))
    cv.blob(0, 0, leafy(11.5, 15.5, 5, 14.5, 1.5)).blob(0, 0, leafy(12.5, 15.5, 19, 14.5, 1.5))
    return cv.blob(0, 0, lobed(12, 12, 13, 5, 2.4, lobes=1.5))


TOMATO_FLOWER = [".y.", "yhy", ".y."]
TOMATO = [
    "..g..",
    ".rgr.",
    "rhrrr",
    "rrrrR",
    ".rRR.",
]
PLUM = [
    ".gg.",
    "rggr",
    "hrrr",
    "hrrR",
    "hrrR",
    "rrrR",
    ".rR.",
]


def tomato_stage(parts, spots):
    cv = tomato_bush()
    for x, y in spots:
        cv.blob(x, y, parts)
    return cv


def tomato_calyx(cv, x, y):
    """Stalk curling up to the right and four sepals spread over the shoulder."""
    cv.blob(0, 0, ribbon((x, y), (x + 0.5, y - 2.5), (x + 2.5, y - 4), 0.8, 0.7, 'g', 'G'))
    for bx, by in ((x - 5, y + 0.5), (x + 5, y + 0.5), (x - 3, y + 3), (x + 3, y + 3)):
        cv.blob(0, 0, leafy(x, y, bx, by, 1.2))
    return cv


def tomato_fruit():
    """A round tomato a little wider than tall, a glint at the top left, dark at the bottom right."""
    def f(x, y):
        dx, dy = (x - 12) / 9.6, (y - 13.8) / 8.4
        if dx * dx + dy * dy > 1:
            return '.'
        if (dx + 0.42) ** 2 + (dy + 0.38) ** 2 < 0.045:
            return 'h'
        return 'R' if -(dx + dy) / 2 ** 0.5 < -0.38 else 'r'
    return tomato_calyx(Canvas().blob(0, 0, raster(f)), 12, 6.2)


def marzano_fruit():
    """San Marzano standing: about twice as long as wide, sides nearly straight, round shoulders, a small point at
    the bottom."""
    def f(x, y):
        t, s = along(x, y, 12, 4.8, 12, 22.8)
        if not 0 <= t <= 1:
            return '.'
        u = t / 0.92
        half = 6.4 * (1 - abs(2 * u - 1) ** 2.6) ** 0.5 * (1 - 0.12 * u) if u <= 1 else 0.9
        if abs(s) > half:
            return '.'
        lit = -s / max(half, 0.5)
        if lit > 0.3 and 0.12 < u < 0.45:
            return 'h' if lit < 0.75 else 'r'
        return 'R' if lit < -0.35 else 'r'
    return tomato_calyx(Canvas().blob(0, 0, raster(f)), 12, 5.3)


# ---------------------------------------------------------------- wheat

# One row of three straight stalks. A ripe ear is two rows of grains offset by one, so its edge zigzags; plain
# wheat has bristles at the top of each ear, Red Fife (Named) has none and is red-brown. Thin green ears while
# it grows.

EAR = ["..b..", ".lbs.", "lbbs.", ".lbbs", "lbbs.", ".lbbs", "lbbs.", ".lbbs", ".lbs.", "..b.."]
GREEN_EAR = ["..b..", ".lbs.", ".lbs.", ".lbs.", ".lbs.", ".lbs.", ".lbs.", "..b.."]
GOLD_EAR = {'l': 'h', 'b': 'y', 's': 'd'}
FIFE_EAR = {'l': 'y', 'b': 'R', 's': 'D'}
UNRIPE_EAR = {'l': 'L', 'b': 'L', 's': 'g'}
WHEAT_ROW = ((2, 7), (9, 4), (16, 6))  # each ear's left column and top row
WHEAT_LEAVES = (((11, 20), (6, 16), (2, 17.5)), ((13, 20), (18, 16), (22, 17)))


def tint(rows, colours):
    return [''.join(colours.get(c, c) for c in r) for r in rows]


def bristles(cv, x, y, colour):
    """Three bristles from the top of an ear at x, y: one straight up, one out to each side; no outline."""
    for j in (1, 2, 3):
        for px, py in ((x + 2, y - j), (x + 1 - j // 2, y - j + 1), (x + 3 + j // 2, y - j + 1)):
            if cv.px[py][px] is None:
                cv.px[py][px] = colour
    return cv


def wheat_leaves(top, under):
    cv = Canvas()
    for p0, p1, p2 in WHEAT_LEAVES:
        cv.blob(0, 0, ribbon(p0, p1, p2, 1.0, 0.4, top, under))
    return cv


def wheat_sprout():
    """Three short straight blades where the three stalks will stand, the middle one tallest."""
    cv = Canvas()
    for (x, _), top in zip(WHEAT_ROW, (14, 12, 13)):
        cv.blob(x + 2, top, ['L.'] + ['Lg'] * (19 - top))
    return cv


def wheat_grow():
    cv = wheat_leaves('L', 'g')
    for x, y in WHEAT_ROW:
        cv.blob(x + 2, y + 8, ['g'] * (12 - y))
    for x, y in WHEAT_ROW:
        cv.blob(x, y + 1, tint(GREEN_EAR, UNRIPE_EAR))
    return cv


def wheat_ripe(colours, beard):
    cv = wheat_leaves('y', 'd')
    for x, y in WHEAT_ROW:
        cv.blob(x + 2, y + 9, ['y'] * (11 - y))
    for x, y in WHEAT_ROW:
        cv.blob(x, y, tint(EAR, colours))
        if beard:
            bristles(cv, x, y, 'y')
    return cv


def wheat_fruit(colours, beard):
    """Four ears side by side, their stalks tied with twine; plain ears carry dark bristles, Red Fife none and
    stand higher."""
    cv = Canvas()
    tops = (5, 4, 4, 5) if beard else (3, 2, 2, 3)
    for x, t in zip((2, 7, 12, 17), tops):
        cv.blob(x + 2, t + 9, ['y'] * (13 - t))
    for x, t in zip((2, 7, 12, 17), tops):
        cv.blob(x, t, tint(EAR, colours))
        if beard:
            bristles(cv, x, t, 'd')
    return cv.blob(5, 16, ['RRRRRRRRRRRRR', 'DRDRDRDRDRDRD'])


# ---------------------------------------------------------------- potato

# Broad plain leaves, one outline each, rising from a low heap of soil.

def potato_leaf(ax, ay, bx, by, w):
    """A broad potato leaf from its stalk end a to its tip b: one oval, a dark midrib, lit on the side facing up."""
    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        if not 0 <= t <= 1:
            return '.'
        half = w * math.sin(math.pi * t ** 0.85) ** 0.7
        if abs(s) > half:
            return '.'
        if abs(s) < 0.45 and 0.15 < t < 0.85:
            return 'G'
        return 'L' if lit_side(s, ax, ay, bx, by) else 'g'
    return raster(f)


def soil_heap(cv, x0, x1):
    w = x1 - x0
    return cv.blob(x0, 19, ['.' + 'D' * (w - 2) + '.', 'D' * w])


def potato_sprout():
    """Two broad leaves and a rolled one between them, straight from the soil."""
    cv = Canvas().blob(0, 0, potato_leaf(11.5, 18.5, 5, 14, 2.4)).blob(0, 0, potato_leaf(12.5, 18.5, 19, 14, 2.4))
    return soil_heap(cv.blob(0, 0, potato_leaf(12, 18, 12, 10.5, 1.7)), 8, 17)


def potato_grow():
    """Five leaves: two low to the sides, two rising, one upright."""
    cv = Canvas()
    for ax, ay, bx, by, w in ((11, 18, 2, 16, 3.0), (13, 18, 22, 16, 3.0), (11.5, 16, 4.5, 6, 3.2),
                              (12.5, 16, 19.5, 6, 3.2), (12, 15, 12, 2.5, 3.2)):
        cv.blob(0, 0, potato_leaf(ax, ay, bx, by, w))
    return soil_heap(cv, 9, 16)


# ---------------------------------------------------------------- grape

# A wooden post with a crossbar along the top of the tile; in a row of plots the crossbars join. The woody
# trunk climbs to the bar, five-lobed leaves hang from it, bunches hang below.

def vine_leaf(cx, cy, r):
    """A grape leaf from the front: five pointed lobes, the stalk notch at the bottom; lit to the upper left,
    darker veins running out to the three upper lobe tips."""
    def f(x, y):
        dx, dy = x - cx, y - cy
        d = math.hypot(dx, dy)
        a = math.atan2(dx, -dy)
        if d > r * (0.6 + 0.4 * abs(math.cos(2.5 * a)) ** 1.5):
            return '.'
        if d > 0.8 and any(abs(math.sin(a - k)) * d < 0.45 and math.cos(a - k) > 0 for k in (0, 1.26, -1.26)):
            return 'g'
        return 'L' if dx + dy < 0.5 else 'g'
    return raster(f)


def grape_frame():
    """The post, and the crossbar across the full width of the tile with ink only above and below it, so the bars
    of plots side by side join into one."""
    cv = Canvas().blob(11, 3, ['dD'] * 17)
    return cv.rect(0, 2, 24, 1, 'k').rect(0, 3, 24, 1, 'd').rect(0, 4, 24, 1, 'D').rect(0, 5, 24, 1, 'k')


def grape_trunk():
    cv = grape_frame()
    cv.blob(0, 0, ribbon((12.5, 20), (15, 14), (13, 9), 1.0, 0.8, 'd', 'D'))
    return cv.blob(0, 0, ribbon((13, 9), (11, 6.5), (13, 4), 1.0, 0.8, 'd', 'D'))


def grape_vine():
    cv = grape_trunk()
    for cx, cy, r in ((4, 7, 3.6), (19.5, 7, 3.6), (8.5, 9, 3.3), (15.5, 9.5, 3.3)):
        cv.blob(0, 0, vine_leaf(cx, cy, r))
    return cv


def grape_dead():
    """The trellis and the bare trunk, three dry brown leaves still hanging from the bar."""
    cv = grape_trunk()
    for cx, cy, r in ((5, 7.5, 3.0), (18.5, 8, 3.0), (9, 10.5, 2.6)):
        cv.blob(0, 0, tint(vine_leaf(cx, cy, r), {'L': 'd', 'g': 'D'}))
    return cv


def grape_sprout():
    """The post and crossbar already standing; a woody cutting at its foot with two small leaves."""
    cv = grape_frame().blob(0, 0, ribbon((12.5, 20), (13, 17), (12.5, 14), 1.0, 0.8, 'd', 'D'))
    return cv.blob(0, 0, vine_leaf(10, 13, 2.8)).blob(0, 0, vine_leaf(15.5, 12, 2.8))


# Small berries, a glint at the top left and a dark lower edge; one outline round each bunch.
GRAPE_BUNCHES = (
    (2, 11, ['bpbp.bp.', 'ppppkppk', '.bpkbpk.', '.ppkppk.', '..bp.k..', '..ppk...', '...k....']),
    (13, 11, ['bp.bpbp.', 'ppkppppk', '.bp.bpk.', '.ppkppk.', '..kbpk..', '...ppk..', '....k...']),
)
# Kéknyelű (Named) is a white-wine grape: green berries with a gold glint; its fruit keeps the blue stalk its
# name means.
KEKNYELU = {'p': 'L', 'b': 'y'}


def grape_ripe(colours):
    cv = grape_vine()
    for x, y, rows in GRAPE_BUNCHES:
        cv.blob(x, y, tint(rows, colours))
    return cv


# ---------------------------------------------------------------- vanilla

# A climbing orchid on a pale pole: thick oval leaves on alternate sides of a green vine, pale flowers while it
# grows, bunches of yellow pods when ripe. The fruit is one cured pod: thin, dark, tapered at both ends.

def pole(top):
    """A pale weathered pole, lit on the left, cut flat at the top."""
    return Canvas().blob(11, top, ['hh'] + ['hd'] * (19 - top))


def climb(cv, pts):
    for a, b, c in pts:
        cv.blob(0, 0, ribbon(a, b, c, 0.8, 0.8, 'L', 'g'))
    return cv


def oval_leaf(ax, ay, bx, by, w):
    """A thick round-ended leaf from base a to tip b; the half facing up lit, the other half with a dark rim."""
    def f(x, y):
        t, s = along(x, y, ax, ay, bx, by)
        if not 0 <= t <= 1:
            return '.'
        half = w * math.sin(math.pi * t) ** 0.5
        if abs(s) > half:
            return '.'
        if lit_side(s, ax, ay, bx, by) or abs(s) < 0.35:
            return 'L'
        return 'G' if abs(s) > half - 0.8 else 'g'
    return raster(f)


def orchid_leaves(cv, spots, size=1.0):
    """Leaves on alternate sides (-1 left, 1 right), pointing up and out."""
    for x, y, side in spots:
        cv.blob(0, 0, oval_leaf(x, y, x + side * 5.5 * size, y - 2.5 * size, 1.9 * size))
    return cv


VANILLA_CLIMB = (((12.5, 20), (14, 17), (12.5, 14)), ((12.5, 14), (10.5, 11), (12.5, 8)))
VANILLA_LEAVES = ((13.5, 17, 1), (11.5, 13, -1), (13.5, 9, 1))
VANILLA_FLOWER = ["h.h", "hyh", ".h."]
VANILLA_PODS = ["dD..", "ydy.", "ydyd", "ydyd", "ydyd", "yDyD", ".D.D"]


def vanilla_sprout():
    """A short pole; a cutting at its foot with two leaves."""
    cv = climb(pole(10), (((12.5, 20), (14.5, 17.5), (13, 15)),))
    return orchid_leaves(cv, ((13.5, 18, 1), (12.5, 15.5, -1)), 0.8)


def vanilla_grow():
    cv = orchid_leaves(climb(pole(2), VANILLA_CLIMB), VANILLA_LEAVES)
    return cv.blob(16, 11, VANILLA_FLOWER).blob(5, 8, VANILLA_FLOWER)


def vanilla_ripe():
    cv = climb(pole(2), VANILLA_CLIMB + (((12.5, 8), (14, 6.5), (13, 5.5)),))
    cv = orchid_leaves(cv, VANILLA_LEAVES + ((12, 7.5, -1),))
    return cv.blob(16, 11, VANILLA_PODS).blob(4, 13, VANILLA_PODS)


def vanilla_fruit():
    """One cured pod along a gentle S from the top left: very dark, a lit edge and a red-brown line along it, a
    short stalk at the top."""
    p0, p1, p2, p3 = (4, 3.5), (12, 6), (11, 17), (20.5, 20.5)
    pts = []
    for k in range(201):
        t, u = k / 200, 1 - k / 200
        pts.append(tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)))

    def f(x, y):
        i = min(range(201), key=lambda k: (x - pts[k][0]) ** 2 + (y - pts[k][1]) ** 2)
        cx, cy = pts[i]
        tx, ty = pts[min(i + 1, 200)][0] - pts[max(i - 1, 0)][0], pts[min(i + 1, 200)][1] - pts[max(i - 1, 0)][1]
        s = ((x - cx) * ty - (y - cy) * tx) / math.hypot(tx, ty)
        d = math.hypot(x - cx, y - cy)
        half = 1.9 * math.sin(math.pi * i / 200) ** 0.45
        if d > half or (i in (0, 200) and d > 0.5):
            return '.'
        if (s > 0) == (tx < 0) and d > half - 1.0:
            return 'd'
        if abs(s) < 0.5 and 0.15 < i / 200 < 0.85:
            return 'R'
        return 'D'
    return Canvas().blob(0, 0, raster(f)).blob(2, 2, ['dd', 'd.'])


# ---------------------------------------------------------------- grass and weeds

def ink_round(cv):
    """Ink on every free side of every drawn unit."""
    on = {(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[y][x] is not None}
    for x, y in on:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) not in on:
                cv.put(x + dx, y + dy, 'k')
    return cv


# A clump is blades (x, height, lean) standing on row base. Bottom unit grass-dark; every other blade
# is a back blade, grass with a leaf tip, the rest are front blades, leaf above their lower third.
# A blade with lean shifts one column for its upper third.
def grass_blades(cv, base, spec):
    for n, (x, h, lean) in enumerate(spec):
        for i in range(h):
            if i == 0:
                c = 'G'
            elif n % 2:
                c = 'L' if i >= h - 2 else 'g'
            else:
                c = 'L' if i >= max(2, h // 3) else 'g'
            cv.put(x + (lean if i >= h - max(1, h // 3) else 0), base - i, c)
    return cv


def grass_stalk(cv, x, base, h):
    for i in range(h):
        cv.put(x, base - i, 'G' if i == 0 else 'g')


def grass_flower(cv, x, y, petal):
    for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)):
        cv.put(x + dx, y + dy, petal)
    cv.put(x, y, 'y')


def grass_pictures():
    """Grass on open ground: four clumps, then one with pink flowers and one with white; ink all round."""
    out = [
        grass_blades(Canvas(), 18, [(6, 3, -1), (7, 6, 0), (8, 4, 0), (9, 8, 0), (10, 5, 1), (12, 9, 0), (13, 6, 1), (15, 7, 0), (16, 4, 1)]),
        grass_blades(grass_blades(Canvas(), 14, [(4, 4, -1), (5, 7, 0), (7, 9, 0), (8, 6, 1), (10, 7, 1), (11, 3, 1)]),
                     20, [(15, 3, -1), (16, 5, 0), (18, 4, 1)]),
        grass_blades(grass_blades(Canvas(), 11, [(3, 3, -1), (4, 6, 0), (6, 5, 1), (7, 3, 1)]),
                     20, [(12, 4, -1), (13, 7, 0), (14, 5, 0), (16, 8, 1), (17, 5, 1), (19, 3, 1)]),
        grass_blades(Canvas(), 20, [(8, 6, 1), (9, 10, 1), (11, 12, 1), (12, 8, 1), (14, 11, 1), (15, 7, 1), (17, 5, 1)]),
    ]
    cv = Canvas()
    grass_stalk(cv, 9, 19, 10)
    grass_stalk(cv, 14, 19, 8)
    grass_blades(cv, 19, [(6, 4, -1), (7, 6, 0), (10, 5, 0), (11, 7, 1), (13, 4, 0), (16, 6, 1), (17, 3, 1)])
    grass_flower(cv, 9, 8, 'b')
    grass_flower(cv, 14, 10, 'b')
    out.append(cv)
    cv = grass_blades(Canvas(), 18, [(5, 3, -1), (6, 5, 0), (8, 4, 0), (12, 6, 0), (13, 4, 1), (17, 5, 1), (18, 3, 1)])
    for x, h, top in ((10, 5, 13), (15, 6, 12), (7, 4, 14)):
        grass_stalk(cv, x, 18, h)
        grass_flower(cv, x, top, 'h')
    out.append(cv)
    return [ink_round(cv) for cv in out]


# Grass - rooting: first single shoots scattered over the soil, then small clumps of three blades.
ROOTING_FIRST = [(4, 6, 2), (11, 4, 1), (18, 7, 2), (7, 11, 1), (15, 12, 2), (21, 13, 1), (3, 17, 1), (10, 18, 2), (17, 20, 2), (13, 22, 1)]
ROOTING_SECOND = [(4, 7), (12, 5), (19, 8), (8, 13), (16, 14), (4, 20), (11, 21), (19, 21)]


def rooting_first():
    cv = Canvas()
    for x, base, h in ROOTING_FIRST:
        for i in range(h):
            cv.put(x, base - i, 'g' if i == 0 and h > 1 else 'L')
    return cv


def rooting_second():
    cv = Canvas()
    for i, (x, base) in enumerate(ROOTING_SECOND):
        grass_blades(cv, base, [(x - 1, 2 + i % 2, -1), (x, 4 + (i % 3 == 0), 0), (x + 1, 3, 1)])
    return cv


def pulled_weed():
    """The weed held by its stem: two-unit runners with leaf tips and yellow buds, standing in a clod of
    soil, one pale root with two hairs below."""
    cv = Canvas()
    cv.rect(11, 3, 2, 11, 'g')
    cv.rect(6, 9, 5, 2, 'g')
    cv.rect(13, 5, 5, 2, 'g')
    for x, y in ((11, 3), (6, 9), (16, 5)):
        cv.rect(x, y, 2, 2, 'L')
    cv.blob(8, 14, ['.dDdddd.', 'dddDdDdd', 'dDdddddD', '.ddDdd..'], outline=False)
    ink_round(cv)
    cv.rect(3, 9, 2, 2, 'y')
    cv.rect(19, 5, 2, 2, 'y')
    for x, y in ((11, 19), (11, 20), (12, 21), (12, 22), (10, 20), (9, 21), (13, 20), (14, 21)):
        cv.put(x, y, 'h')
    return cv


def weed_runner(cv, pts):
    """Grass-green orthogonal runner through pts."""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                cv.put(x, y, 'g')


def weed_ink(cv):
    """Ink one unit up, left and up-left of every green unit: a weed lies flat with its edge showing."""
    on = {(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[y][x] is not None}
    for x, y in on:
        for dx, dy in ((-1, 0), (0, -1), (-1, -1)):
            p = (x + dx, y + dy)
            if p not in on and 0 <= p[0] < cv.w and 0 <= p[1] < cv.h and cv.px[p[1]][p[0]] is None:
                cv.put(p[0], p[1], 'k')


# A weed is runners lying flat on the soil that turn at right angles. Young: the first part of the
# runners. Grown: the whole runners and buds past some ends, one bud colour per kind.
# Each kind: (young runners, grown runners, buds (x, y, w, h), bud colour).
WEED_KINDS = (
    ([[(12, 20), (12, 14)], [(11, 17), (8, 17)], [(13, 15), (15, 15)]],
     [[(12, 20), (12, 7), (15, 7)], [(11, 17), (6, 17)], [(13, 12), (19, 12)], [(11, 10), (8, 10)]],
     [(4, 17, 2, 1), (20, 12, 2, 1), (16, 7, 2, 1)], 'y'),
    ([[(7, 19), (11, 19), (11, 16), (14, 16)], [(9, 18), (9, 17)]],
     [[(4, 19), (9, 19), (9, 15), (14, 15), (14, 11), (19, 11), (19, 7)], [(6, 18), (6, 16)], [(17, 12), (17, 14)]],
     [(19, 5, 1, 2), (6, 14, 1, 2), (17, 15, 1, 2)], 'b'),
    ([[(8, 15), (14, 15)], [(11, 14), (11, 12)]],
     [[(3, 16), (9, 16), (9, 14), (16, 14), (16, 15), (20, 15)], [(6, 15), (6, 13)],
      [(11, 13), (11, 10)], [(14, 15), (14, 18)], [(18, 14), (18, 12)]],
     [(21, 15, 2, 1), (11, 8, 1, 2), (18, 10, 1, 2)], 'h'),
)


def weed(kind, grown):
    young, full, buds, bud = WEED_KINDS[kind]
    runs = full if grown else young
    cv = Canvas()
    for r in runs:
        weed_runner(cv, r)
    for r in runs:
        (ax, ay), (bx, by) = r[-2], r[-1]
        cv.put(bx, by, 'L')
        cv.put(bx - (bx > ax) + (bx < ax), by - (by > ay) + (by < ay), 'L')
    weed_ink(cv)
    if grown:
        for x, y, w, h in buds:
            cv.rect(x, y, w, h, bud)
    return cv


# Cut grass: a tied bundle lying at 45 degrees, cut ends bottom left, tips top right. Drawn on pixel
# diagonals: s = x + y picks the stalk, t = x - y runs along the bundle toward the tips. Four stalks,
# each two diagonals wide (one-diagonal colour stripes read as a checkerboard). Past BUNDLE_SPLIT the
# outer stalks move outward one diagonal every BUNDLE_FAN_STEP. The twine pulls the outer stalks in.
BUNDLE_S0 = 19
BUNDLE_STALK = ['L', 'g', 'L', 'G']
BUNDLE_CUT, BUNDLE_SPLIT, BUNDLE_TWINE = -14, 2, -6
BUNDLE_TIP = [10, 15, 12, 9]
BUNDLE_FAN = [-2, -1, 1, 2]
BUNDLE_FAN_STEP = 5


def cut_grass():
    cv = Canvas()
    for y in range(24):
        for x in range(24):
            s, t = x + y, x - y
            if t < BUNDLE_CUT:
                continue
            for b in range(4):
                lo = BUNDLE_S0 + 2 * b
                if t > BUNDLE_SPLIT:
                    lo += BUNDLE_FAN[b] * ((t - BUNDLE_SPLIT) // BUNDLE_FAN_STEP)
                width = 1 if t >= BUNDLE_TIP[b] - 1 else 2
                if t > BUNDLE_TIP[b] or not (lo <= s < lo + width):
                    continue
                if BUNDLE_TWINE - 1 <= t <= BUNDLE_TWINE + 2 and s in (BUNDLE_S0, BUNDLE_S0 + 7):
                    continue
                if BUNDLE_TWINE <= t <= BUNDLE_TWINE + 1:
                    c = 'h'
                elif t in (BUNDLE_TWINE - 1, BUNDLE_TWINE + 2):
                    c = 'k'
                elif t <= BUNDLE_CUT + 1:
                    c = 'G' if b % 2 == 0 else 'g'
                else:
                    c = BUNDLE_STALK[b]
                cv.put(x, y, c)
    return ink_round(cv)


GRASS = grass_pictures()


# ---------------------------------------------------------------- chicken coop, egg, bones


def coop_part(cv, inside, colour, outline=True):
    cells = {(x, y) for y in range(cv.h) for x in range(cv.w) if inside(x, y)}
    if outline:
        for x, y in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n not in cells and 0 <= n[0] < cv.w and 0 <= n[1] < cv.h:
                    cv.put(n[0], n[1], 'k')
    for x, y in cells:
        cv.put(x, y, colour(x, y))


def coop_box(x0, y0, x1, y1):
    return lambda x, y: x0 <= x <= x1 and y0 <= y <= y1


def coop_ramp(cv, x0, w, y0, y1, step):
    def inside(x, y):
        g = (y - y0) // step
        return y0 <= y <= y1 and x0 - g <= x <= x0 + w - 1 + g

    coop_part(cv, inside, lambda x, y: 'D' if (y - y0) % 3 == 2 else 'd')


def coop_hole(cv, x0, y0, w, y1):
    coop_part(cv, lambda x, y: x0 <= x < x0 + w and y0 <= y <= y1 and not (y == y0 and x in (x0, x0 + w - 1)), lambda x, y: 'k', outline=False)


def shingle(x, y, top, h):
    row = (y - top) // h
    if (y - top) % h == h - 1:
        return 'D'
    return 'D' if (x + row * 2) % 5 == 0 else 'd'


VANE = ((24, 4), (24, 3), (22, 0), (21, 1), (22, 1), (23, 1), (22, 2), (23, 2), (24, 2), (25, 2), (26, 2), (26, 1), (26, 0))


def chicken_coop():
    cv = Canvas(48, 48)
    for x in (11, 33):
        coop_part(cv, coop_box(x, 32, x + 2, 44), lambda x, y: 'D')
    coop_part(cv, coop_box(36, 22, 44, 31), lambda x, y: 'D' if (y - 22) % 3 == 2 else 'd')
    coop_part(cv, lambda x, y: 35 <= x <= 45 and 19 + (x - 35) // 4 <= y <= 21 + (x - 35) // 4, lambda x, y: 'D')
    coop_part(cv, coop_box(9, 16, 36, 31), lambda x, y: 'D' if (x - 9) % 3 == 2 else 'd')
    coop_part(cv, coop_box(7, 31, 38, 32), lambda x, y: 'D')
    coop_part(cv, lambda x, y: 6 <= y <= 16 and 14 - (y - 6) * 9 // 10 <= x <= 33 + (y - 6) * 9 // 10, lambda x, y: shingle(x, y, 6, 3))
    coop_part(cv, coop_box(14, 5, 33, 5), lambda x, y: 'D')
    coop_part(cv, coop_box(12, 18, 33, 19), lambda x, y: 'h' if (x + y) % 2 == 0 else 'k', outline=False)
    for x, y in VANE:
        cv.put(x, y, 'k')
    coop_hole(cv, 20, 22, 8, 30)
    coop_part(cv, coop_box(19, 21, 19, 30), lambda x, y: 'D', outline=False)
    coop_part(cv, coop_box(28, 21, 28, 30), lambda x, y: 'D', outline=False)
    coop_ramp(cv, 20, 8, 31, 46, 4)
    return cv


def chicken_coop_face():
    cv = Canvas()
    for x in (4, 15):
        coop_part(cv, coop_box(x, 17, x + 1, 21), lambda x, y: 'D')
    coop_part(cv, coop_box(18, 11, 22, 16), lambda x, y: 'D' if y == 13 else 'd')
    coop_part(cv, lambda x, y: 17 <= x <= 23 and 9 + (x - 17) // 3 <= y <= 10 + (x - 17) // 3, lambda x, y: 'D')
    coop_part(cv, coop_box(3, 8, 17, 16), lambda x, y: 'D' if (x - 3) % 3 == 2 else 'd')
    coop_part(cv, coop_box(2, 16, 18, 16), lambda x, y: 'D')
    coop_part(cv, lambda x, y: 2 <= y <= 7 and 6 - (y - 2) <= x <= 14 + (y - 2), lambda x, y: shingle(x, y, 2, 2))
    coop_hole(cv, 8, 11, 5, 15)
    coop_ramp(cv, 8, 5, 17, 22, 3)
    return cv


EGG = [
    '........................',
    '........................',
    '........................',
    '........................',
    '..........kkkk..........',
    '.........khhhhk.........',
    '........khhhhhhk........',
    '........khhhhhhk........',
    '.......khhhhhhhhk.......',
    '.......khhhhhhhhk.......',
    '......khhhhhhhhhhk......',
    '......khhhhhhhhhhk......',
    '......khhhhhhhhhsk......',
    '......khhhhhhhhhsk......',
    '......khhhhhhhhssk......',
    '.......khhhhhhssk.......',
    '.......kshhhhsssk.......',
    '........kssssssk........',
    '.........kkkkkk.........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
]

BONE = [
    '........................',
    '........................',
    '........................',
    '................kkk.....',
    '...............khhhk....',
    '..............khhhhhkk..',
    '..............khhhhhhhk.',
    '...............khhhhhsk.',
    '..............khhhhhssk.',
    '.............khhhkkkkk..',
    '............khhhk.......',
    '...........khhhk........',
    '..........khhhk.........',
    '.........khhhk..........',
    '........khhsk...........',
    '..kkkkkkhhsk............',
    '.khhhhhhhssk............',
    'khhhhhhsssk.............',
    'khhhhhssk...............',
    '.kkhhhssk...............',
    '...khssk................',
    '....kkk.................',
    '........................',
    '........................',
]


def egg():
    return Canvas().grid(EGG)


def bones():
    return Canvas().grid(BONE)


FILES = {
    'prop-chicken-coop': {'size': (48, 48), 'groups': [(None, chicken_coop())]},
    'item-chicken-coop': {'groups': [(None, chicken_coop_face())]},
    'item-egg': {'groups': [(None, egg())]},
    'item-bones': {'groups': [(None, bones())]},
    'crop-soybean': {'groups': [('sprout', soy_sprout()), ('grow', soy_grow()), ('ripe', soy_ripe()), ('dead', soy_dead())]},
    'crop-saffron': {'groups': [('sprout', saffron_sprout()), ('grow', saffron_grow()), ('ripe', saffron_ripe()), ('dead', saffron_dead())]},
    'crop-lavender': {'groups': [('sprout', lavender_sprout()), ('grow', lavender_grow()), ('ripe', lavender_ripe()), ('dead', lavender_dead())]},
    'crop-coffee': {'groups': [('sprout', coffee_sprout()), ('grow', coffee_grow()), ('ripe', coffee_ripe()), ('dead', coffee_dead())]},
    'fruit-soybean': {'groups': [('base', soy_fruit())]},
    'fruit-saffron': {'groups': [('base', saffron_fruit())]},
    'fruit-lavender': {'groups': [('base', lavender_fruit())]},
    'fruit-coffee': {'groups': [('base', coffee_fruit())]},
    'item-soy-sauce': {'groups': [(None, soy_sauce())]},
    'item-roasted-coffee': {'groups': [(None, roasted_coffee())]},
    'item-ground-coffee': {'groups': [(None, ground_coffee())]},
    'crop-chilli': {'groups': [('sprout', chilli_sprout()), ('grow', chilli_grow()), ('ripe', chilli_ripe()), ('dead', chilli_dead())]},
    'crop-raspberry': {'groups': [('sprout', rasp_sprout()), ('grow', rasp_grow()), ('ripe', rasp_ripe(BERRY)), ('ripe-named', rasp_ripe(BLACK_BERRY)), ('dead', rasp_dead())]},
    'crop-sugar-cane': {'groups': [('sprout', sugar_sprout()), ('grow', sugar_frame(False)), ('ripe', sugar_frame(True)), ('dead', sugar_dead())]},
    'fruit-chilli': {'groups': [('base', chilli_fruit())]},
    'fruit-raspberry': {'groups': [('base', rasp_fruit({})), ('named', rasp_fruit(BLACK))]},
    'fruit-sugar-cane': {'groups': [('base', sugar_fruit())]},
    'crop-carrot': {'groups': [('sprout', carrot_sprout()), ('grow', carrot_grow()), ('ripe', carrot_ripe()), ('dead', kept(3, 13, CARROT_DEAD))]},
    'crop-tomato': {'groups': [('sprout', tomato_sprout()), ('grow', tomato_stage(TOMATO_FLOWER, ((3, 16), (18, 16), (6, 11)))), ('ripe', tomato_stage(TOMATO, ((3, 15), (6, 16), (14, 16), (17, 14), (7, 10), (14, 10)))), ('ripe-named', tomato_stage(PLUM, ((3, 14), (6, 15), (14, 15), (17, 13), (7, 9), (14, 9)))), ('dead', kept(2, 11, TOMATO_DEAD))]},
    'crop-wheat': {'groups': [('sprout', wheat_sprout()), ('grow', wheat_grow()), ('ripe', wheat_ripe(GOLD_EAR, True)), ('ripe-named', wheat_ripe(FIFE_EAR, False)), ('dead', sugar_dead())]},
    'fruit-carrot': {'groups': [('base', carrot_fruit())]},
    'fruit-tomato': {'groups': [('base', tomato_fruit()), ('named', marzano_fruit())]},
    'fruit-wheat': {'groups': [('base', wheat_fruit(GOLD_EAR, True)), ('named', wheat_fruit(FIFE_EAR, False))]},
    'crop-potato': {'groups': [('sprout', potato_sprout()), ('grow', potato_grow()), ('ripe', kept(2, 5, POTATO_RIPE)), ('ripe-named', kept(2, 5, POTATO_RIPE_NAMED)), ('dead', kept(2, 12, POTATO_DEAD))]},
    'crop-grape': {'groups': [('sprout', grape_sprout()), ('grow', grape_vine()), ('ripe', grape_ripe({})), ('ripe-named', grape_ripe(KEKNYELU)), ('dead', grape_dead())]},
    'fruit-grape': {'groups': [('base', kept(5, 1, GRAPE_FRUIT)), ('named', kept(5, 1, tint(GRAPE_FRUIT, {'p': 'L', 'G': 'w'})))]},
    'crop-vanilla': {'groups': [('sprout', vanilla_sprout()), ('grow', vanilla_grow()), ('ripe', vanilla_ripe()), ('dead', chilli_dead())]},
    'fruit-vanilla': {'groups': [('base', vanilla_fruit())]},
    **{f'prop-grass-{i}': {'groups': [(None, cv)]} for i, cv in enumerate(GRASS)},
    'crop-grass': {'groups': [('sprout', rooting_first()), ('grow', rooting_second())]},
    'item-weed': {'groups': [(None, pulled_weed())]},
    'item-grass': {'groups': [(None, cut_grass())]},
    **{f'crop-weed-{k}': {'groups': [('sprout', weed(k, False)), ('grow', weed(k, True))]} for k in range(3)},
}
