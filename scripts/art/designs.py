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
}
