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


FILES = {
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
}
