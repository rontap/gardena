"""prop-apple-tree, prop-apricot-tree, prop-cherry-tree, prop-olive-tree: a trunk in the middle of 1 x 2 tiles and a
crown above the gardener's head. Each has a stump, a sapling and the grown tree without fruit, with Plain fruit and
with Named fruit.
"""
import math

from canopy import HEAD, ROOT, TAU, X, Y, Foliage, bole, crown, cut, hung, spots
from kit import Model, grid, noise, rnd, vec
from plants import tube


def bark(gap, dark, body, lit, seed, tall=7, wide=2.2):
    """Upright plates with dark gaps between them."""
    def skin(i, j, w, h, p):
        v = noise((p[0] * 1.4, p[1] * 1.4, p[2] / tall), wide, seed)
        return gap if v < .28 else dark if v < .5 else lit if v > .74 else body
    return skin


def limbs(m, paths, skin, thick=4.2, thin=1.5, n=4):
    for path in paths:
        q = len(path) - 1
        tube(m, path, [thick + (thin - thick) * k / q for k in range(q + 1)], n, skin, turn=.4)


def tree(name, leaves, stump, sapling, trunk, clumps, sprays, drops, plain, named, crown_low=HEAD):
    """stump, sapling, trunk: draw into the model; plain, named: hang the fruit."""
    m = Model(f'prop-{name}-tree', (1, 2), cut=True)
    stump(m.start('trunk'))
    sapling(m.start('grow'))
    for node, fruit in (('unripe', None), ('ripe', plain), ('ripe-named', named)):
        m.start(node)
        trunk(m)
        crown(m, clumps, leaves, name, sprays, drops, low=crown_low)
        if fruit:
            fruit(m)
    return m


# apple: a broad round dome on a stout trunk that leans a little, forks low and carries its limbs outwards

APPLE_LEAF = Foliage('apple', [['.33.', '3332', '2321', '.11.'], ['.332', '3322', '2221', '.11.'], ['233.', '2333', '1222', '.11.']],
                     ['GGg', 'Ggg', 'gLL'])
APPLE = [(3, 25, 113, 20, 23, 18), (43, 20, 117, 21, 22, 18), (49, 61, 112, 18, 24, 18), (28, 84, 116, 23, 18, 18), (-1, 64, 118, 18, 22, 18),
         (15, 38, 133, 24, 27, 18), (35, 61, 136, 23, 27, 18)]
APPLE_BARK = bark('o', 'D', 'd', 'W', 'apple')


def apple_trunk(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23.3, 47.6, 13), (22.6, 47.4, 44), (24.6, 48.2, 72), (25, 48, 95)], [11, 9, 6.9, 6.2, 6.1, 6.4],
         APPLE_BARK, lobes=4, deep=.13, twist=.7)
    limbs(m, [[(23, 46, 88), (13, 35, 99), (3, 25, 113)], [(27, 46, 89), (37, 33, 103), (42, 21, 118)], [(27, 50, 88), (39, 57, 98), (48, 62, 112)],
              [(24, 51, 89), (24, 67, 100), (28, 84, 115)], [(22, 49, 90), (9, 57, 106), (0, 65, 119)], [(25, 48, 93), (22, 45, 112), (16, 39, 131)]],
          APPLE_BARK)


def apple_stump(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23.5, 47.7, 12), (23, 47.5, 35)], [11, 9, 7, 6.6], APPLE_BARK, lobes=4, deep=.13, twist=.4, cap=cut('o', 23, 47.5, 6.6))


def apple_sapling(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23, 48, 20), (24.5, 48.5, 44)], [4.4, 3.2, 2.5, 2.2], APPLE_BARK, n=6)
    limbs(m, [[(23.5, 48, 26), (17, 43, 34), (14, 41, 42)], [(24, 48, 30), (31, 53, 38), (34, 55, 46)]], APPLE_BARK, 1.8, 1, 3)
    crown(m, [(15, 41, 46, 11, 12, 10), (32, 54, 50, 11, 12, 10), (24, 47, 61, 12, 12, 11)], APPLE_LEAF, 'apple-sapling', 22, 4, low=26, over=0)


def round_apple(down, i, w):
    return 'g' if down < .8 else 'h' if i == 1 and 1.8 < down < 4.2 else 'R' if down > 6 else 'r'


def striped_apple(down, i, w):
    return 'g' if down < .8 else 'r' if 4 < down < 7.4 else 'b'


def apples(wide, tall, skin, foot):
    def hang(m):
        for x, y, z, a in spots(APPLE, 14, 'apples', 17, HEAD + tall + .5, out=.92):
            hung(m, x, y, z, wide, tall, skin, a, foot)
    return hang


def prop_apple_tree():
    return tree('apple', APPLE_LEAF, apple_stump, apple_sapling, apple_trunk, APPLE, 88, 16, apples(7.5, 7.5, round_apple, .62), apples(6, 11, striped_apple, .7))


# apricot: an open bowl, long limbs leaving the trunk at one height, each with its own flat clump and sky between them

APRICOT_LEAF = Foliage('apricot', [['.33..', '33332', '32221', '.224.', '..4..'], ['..33.', '23333', '12223', '.422.', '..4..']],
                       ['GGg', 'ggL', 'gLL'], share=((.5, .03), (.65, .15), (.5, .42)), fleck=('W', .5), step=(4, 2))
APRICOT = [(1, 20, 117, 20, 22, 11), (45, 10, 126, 20, 20, 12), (52, 53, 116, 16, 21, 11), (38, 92, 124, 22, 18, 12), (-1, 76, 127, 19, 22, 12),
           (23, 46, 138, 18, 21, 11)]
APRICOT_BARK = bark('R', 'd', 'W', 'T', 'apricot', tall=11)


def apricot_trunk(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (24.6, 48.5, 14), (25.4, 48.6, 50), (24, 48, 88)], [11.5, 9.5, 7.2, 6.4, 7], APRICOT_BARK, lobes=4, deep=.1, twist=-.5)
    limbs(m, [[(22, 45, 84), (11, 33, 97), (2, 21, 115)], [(26, 45, 85), (38, 28, 102), (45, 11, 124)], [(28, 49, 84), (42, 51, 97), (51, 53, 114)],
              [(26, 51, 85), (34, 71, 102), (38, 91, 122)], [(22, 51, 85), (9, 63, 103), (0, 75, 125)], [(24, 48, 86), (25, 45, 112), (23, 46, 136)]],
          APRICOT_BARK, 4.8)


def apricot_stump(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (24.4, 48.3, 12), (24.6, 48.4, 24)], [11.5, 9.5, 7.4, 7.4], APRICOT_BARK, lobes=4, deep=.1, twist=-.3, cap=cut('d', 24.6, 48.4, 7.4))
    for a, z in ((.5, 32), (3.5, 29)):  # two limbs, sawn off above the fork
        c, s = math.cos(a), math.sin(a)
        path = [(24.6 + 3 * c, 48.4 + 3 * s, 17), (24.6 + 8.5 * c, 48.4 + 8.5 * s, 23), (24.6 + 10 * c, 48.4 + 10 * s, z)]
        tube(m, path, [3.6, 3.4, 3.2], 5, APRICOT_BARK, turn=a, top=cut('d', path[2][0], path[2][1], 3.2))


def apricot_sapling(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (24.8, 48, 26)], [4.6, 3.4, 2.7], APRICOT_BARK, n=6)
    limbs(m, [[(24, 47, 23), (15, 40, 33), (11, 37, 45)], [(25, 47, 24), (34, 38, 36), (36, 35, 50)], [(25, 49, 24), (28, 60, 35), (28, 65, 47)]], APRICOT_BARK, 2.2, 1, 3)
    crown(m, [(12, 37, 48, 11, 11, 6), (35, 35, 54, 11, 11, 6), (28, 65, 50, 13, 11, 6)], APRICOT_LEAF, 'apricot-sapling', 24, 3, low=30, over=0)


def gold(down, i, w):
    return 'T' if i >= w - 2 and 2 < down < 6 else 'H' if i == 1 and 1.8 < down < 4 else 'y'


def rosy(down, i, w):
    return 'h' if i == 1 and 1 < down < 3 else 'b'


def apricots(count, wide, tall, skin):
    def hang(m):
        for x, y, z, a in spots(APRICOT, count, 'apricots', 12, HEAD + tall + .5, (-.8, .3), .93):
            hung(m, x, y, z, wide, tall, skin, a, .6)
    return hang


def prop_apricot_tree():
    return tree('apricot', APRICOT_LEAF, apricot_stump, apricot_sapling, apricot_trunk, APRICOT, 84, 14, apricots(16, 8, 7.5, gold), apricots(18, 6, 6, rosy))


# cherry: a slender trunk that runs through to the top, foliage in level layers with gaps between them, ringed bark

CHERRY_LEAF = Foliage('cherry', [['.3.', '332', '322', '221', '.21', '.1.'], ['.3.', '233', '223', '122', '12.', '.1.'], ['33.', '3322', '.221', '..11']],
                      ['GGG', 'GGg', 'ggL'], share=((.5, 0), (.62, .16), (.5, .45)), step=(3, 2))
CHERRY = [(5, 28, 109, 23, 28, 13), (43, 68, 111, 23, 28, 13), (44, 29, 133, 21, 25, 13), (5, 64, 136, 21, 25, 13), (15, 36, 158, 20, 22, 13),
          (37, 58, 162, 18, 21, 13), (25, 46, 180, 15, 17, 12)]


def cherry_bark(i, j, w, h, p):
    """Smooth brown bark with short level bands, pale or dark, at uneven heights."""
    a = math.atan2(p[1] - Y, p[0] - X)
    k = int((p[2] + 40) // 3)
    if rnd('band', k) < .64 and (p[2] + 40) % 3 < 1.2 and noise((math.cos(a) * 3, math.sin(a) * 3, k * 5), 2, 'band') > .43:
        return 'W' if rnd('pale', k) < .62 else 'o'
    v = noise((math.cos(a) * 6, math.sin(a) * 6, p[2] / 5), 2.4, 'cherry-body')
    return 'Q' if v < .28 else 'd' if v > .66 else 'D'


def cherry_trunk(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (24, 48, 11), (25.2, 47.4, 48), (24, 48, 88), (22.8, 48.6, 122), (26, 47, 156), (26, 46, 184)],
         [9.5, 7.8, 6.3, 5.9, 5.6, 4.2, 2.8, 1.4], cherry_bark, n=7, lobes=3, deep=.05)
    limbs(m, [[(23, 47, 88), (16, 37, 96), (7, 28, 106)], [(25, 49, 88), (33, 58, 97), (42, 68, 108)], [(24, 47, 106), (35, 39, 118), (44, 32, 130)],
              [(22, 49, 110), (15, 56, 122), (8, 63, 133)], [(24, 47, 136), (21, 41, 146), (18, 36, 156)], [(26, 47, 142), (31, 52, 151), (35, 57, 160)]],
          cherry_bark, 3.1, 1.2)


def cherry_stump(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (24, 48, 11), (24.4, 47.8, 32)], [9.5, 7.8, 6.3, 6], cherry_bark, n=7, lobes=3, deep=.05, cap=cut('Q', 24.4, 47.8, 6))
    for a, z0, z1 in ((.4, 13, 25), (3.3, 8, 20)):  # shoots from the foot, sawn off
        c, s = math.cos(a), math.sin(a)
        path = [(24 + 4 * c, 48 + 4 * s, z0), (24 + 9 * c, 48 + 9 * s, z0 + 4), (24 + 10 * c, 48 + 10 * s, z1)]
        tube(m, path, [2.8, 2.6, 2.4], 5, cherry_bark, turn=a, top=cut('Q', path[2][0], path[2][1], 2.4))


def cherry_sapling(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23.4, 48.2, 30), (24.4, 47.8, 70)], [3.8, 2.8, 2.3, 1.2], cherry_bark, n=6)
    limbs(m, [[(24, 48, 28), (18, 44, 34), (14, 41, 38)], [(24, 48, 40), (30, 53, 46), (34, 56, 51)]], cherry_bark, 1.6, .9, 3)
    crown(m, [(15, 42, 40, 12, 12, 6), (33, 55, 54, 11, 12, 6), (24, 47, 70, 9, 9, 7)], CHERRY_LEAF, 'cherry-sapling', 24, 3, low=24, over=0)


def red_cherry(down, i, w):
    return 'h' if i == 1 and .8 < down < 2.4 else 'r'


def dark_cherry(down, i, w):
    return 'b' if i == 1 and 1 < down < 3 else 'R'


STALKS = ['...GG...', '..GGGG..', '..G..G..', '.GG..GG.', '.G....G.', '.G....G.', 'GG....GG', 'G......G']


def cherries(count, wide, tall, skin):
    """Pairs on a forked stalk."""
    def hang(m):
        region = m.region(8, 8, grid(STALKS))
        for x, y, z, a in spots(CHERRY, count, 'cherries', 15, HEAD + tall + 9, (-.85, .2), .88):
            side = vec(-math.sin(a), math.cos(a), 0)
            p = vec(x, y, z)
            corners = [p - 4 * side - vec(0, 0, 8), p + 4 * side - vec(0, 0, 8), p + 4 * side, p - 4 * side]
            uv = [(0, 8), (8, 8), (8, 0), (0, 0)]
            m.face(corners, region, uv, vec(math.cos(a), math.sin(a), 1))
            m.face(corners[::-1], region, uv[::-1], vec(math.cos(a), math.sin(a), 1))
            for s, drop in ((-1, 7), (1, 7.6)):
                q = p + (.35 * wide + 2) * s * side
                hung(m, q[0], q[1], z - drop, wide, tall, skin, a + .3 * s, 0)
    return hang


def prop_cherry_tree():
    return tree('cherry', CHERRY_LEAF, cherry_stump, cherry_sapling, cherry_trunk, CHERRY, 80, 10, cherries(10, 5.5, 5.5, red_cherry), cherries(9, 7.5, 7.5, dark_cherry))


# olive: a twisted, ridged trunk with a hollow, thick crooked limbs, a low wide crown of small grey-green clumps

OLIVE_LEAF = Foliage('olive', [['3...', '.32.', '..21', '...1'], ['...3', '.23.', '12..', '1...'], ['3.', '32', '21', '.1', '.1'], ['.3', '23', '12', '1.', '1.'],
                               ['332..', '..221']],
                     ['GGg', 'ggm', 'gmh'], share=((.45, .04), (.55, .16), (.5, .32)), step=(3, 2))
OLIVE = [(-1, 24, 107, 18, 20, 13), (34, 9, 113, 20, 18, 13), (52, 41, 106, 16, 20, 12), (45, 80, 112, 19, 19, 13), (11, 88, 107, 20, 17, 12),
         (-4, 58, 113, 15, 18, 12), (15, 41, 124, 20, 20, 13), (35, 57, 126, 19, 20, 13)]


def olive_bark(i, j, w, h, p):
    a = math.atan2(p[1] - Y, p[0] - X)
    if math.hypot((p[2] - 52) / 9, (abs(a + p[2] * .012 - 1.1) if a > -2 else 9) / .42) < 1 and p[2] < 70:
        return 'k' if math.hypot((p[2] - 52) / 6, (a + p[2] * .012 - 1.1) / .28) < 1 else 'o'
    s = a + p[2] * .022  # the grain winds round the trunk
    v = noise((math.cos(s) * 9, math.sin(s) * 9, p[2] / 16), 1.9, 'olive')
    return 'o' if v < .33 else 'D' if v < .62 else 'n' if v > .87 else 'd'


def olive_trunk(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23.4, 48.4, 13), (25.6, 47.2, 34), (23, 48.8, 58), (24.8, 47.6, 78), (24, 48, 93)], [12, 10, 7, 6.3, 6.4, 6.2, 6.8],
         olive_bark, n=10, lobes=5, deep=.13, twist=1.5)
    limbs(m, [[(22, 45, 89), (15, 39, 92), (9, 28, 96), (0, 24, 106)], [(26, 45, 89), (25, 32, 95), (35, 21, 100), (34, 10, 112)],
              [(28, 47, 89), (38, 50, 92), (44, 42, 98), (52, 41, 105)], [(26, 51, 89), (33, 60, 97), (35, 72, 99), (45, 80, 111)],
              [(22, 51, 89), (20, 64, 92), (10, 74, 99), (11, 87, 106)], [(23, 48, 90), (14, 54, 99), (18, 44, 110), (15, 41, 122)],
              [(25, 48, 90), (32, 47, 103), (30, 56, 112), (35, 57, 124)]], olive_bark, 4.4, 1.6)


def olive_stump(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (23.4, 48.4, 13), (25, 47.6, 30)], [12, 10, 7.6, 7.4], olive_bark, n=10, lobes=5, deep=.13, twist=.9, cap=cut('o', 25, 47.6, 7.6))
    for a, z in ((.9, 12), (3.9, 16)):  # new shoots from the foot, two crossed cut-outs each
        x, y = 24 + 8.5 * math.cos(a), 48 + 8.5 * math.sin(a)
        rows = [r[4:16] for r in OLIVE_LEAF.sprays[1][1][4:4 + z]]
        for t in (a, a + 1.6):
            c, s = 6 * math.cos(t), 6 * math.sin(t)
            m.card((x - c, y - s, 0), (x + c, y + s, 0), z, grid(rows))


def olive_sapling(m):
    bole(m, [(24, 48, ROOT), (24, 48, 3), (22.6, 48.6, 14), (25.2, 47.4, 28), (23.6, 48, 40)], [4.8, 3.6, 2.8, 2.6, 2.2], olive_bark, n=6)
    limbs(m, [[(24, 48, 28), (16, 45, 32), (13, 41, 40)], [(25, 48, 28), (33, 52, 34), (34, 56, 42)]], olive_bark, 1.9, 1, 3)
    crown(m, [(14, 41, 42, 10, 11, 9), (34, 56, 45, 11, 11, 9), (23, 47, 54, 12, 11, 9)], OLIVE_LEAF, 'olive-sapling', 24, 3, low=26, over=0)


def brown_olive(down, i, w):
    return 'W' if i == 1 and 1 < down < 3.4 else 'o' if down > 5.4 else 'D'


def golden_olive(down, i, w):
    return 'H' if i == 1 and 1 < down < 2.6 else 'y'


def olives(count, wide, tall, skin):
    def hang(m):
        for x, y, z, a in spots(OLIVE, count, 'olives', 12, HEAD + tall + .5, (-.8, .4), .94):
            hung(m, x, y, z, wide, tall, skin, a, 0)
    return hang


def prop_olive_tree():
    return tree('olive', OLIVE_LEAF, olive_stump, olive_sapling, olive_trunk, OLIVE, 70, 12, olives(15, 6, 8, brown_olive), olives(15, 5, 6.5, golden_olive))


MODELS = [prop_apple_tree, prop_apricot_tree, prop_cherry_tree, prop_olive_tree]
