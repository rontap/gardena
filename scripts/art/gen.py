"""Pixel grids -> Gardena-style rect SVGs, plus a preview page.

Usage: python scripts/art/gen.py <out_dir> src/assets
Writes <out_dir>/<name>.svg for every design and <out_dir>/preview.html; copy the files you keep
into their src/assets folder. Designs live in designs.py: FILES = {name: {'groups': [(id, canvas)]}},
id None for a file without groups; 'size' is the canvas in pixels (default 24 x 24) and 'px' the pixels
per viewBox unit (default 1; 2 draws in half units). Canvas.blob draws a part with its ink outline.
Contact sheet PNG: python scripts/art/sheet.py <out.png> src/assets <file.svg>... (needs Pillow).
"""
import os
import sys

PAL = {
    'k': '#1c1710',  # ink
    'L': '#6bc04a',  # leaf
    'g': '#4a7c3f',  # grass
    'G': '#3a6232',  # grass-dark
    'd': '#8a5a32',  # dirt
    'D': '#6b4423',  # dirt-dark
    'y': '#d4a017',  # ripe
    'r': '#c43c3c',  # fruit-red
    'p': '#6b1f8c',  # grape
    'b': '#d4788c',  # blush
    'h': '#cfc6b0',  # house
    's': '#b7ae99',  # slab
    'R': '#8b3a2a',  # roof
    'w': '#3d7ea6',  # water
    'T': '#b0553b',  # roof-lit
    'Q': '#6f2d21',  # roof-shade
    'q': '#4a1f18',  # roof-gap
    'H': '#e0d8c4',  # wall-lit
    'm': '#9c937e',  # mortar
    'W': '#a8703f',  # wood-lit
    'o': '#4f321a',  # wood-dark
    'B': '#2b5d7e',  # glass-dark
    'S': '#a79681',  # stone-lit
    'n': '#897861',  # stone
    'N': '#685b4b',  # stone-mid
    'x': '#463e34',  # stone-dark
    'e': '#8a9198',  # steel
    'i': '#4c4844',  # iron
    'O': '#2c322c',  # oil
}


class Canvas:
    def __init__(self, w=24, h=24):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def put(self, x, y, c):
        if c in '. ':
            return
        if not (0 <= x < self.w and 0 <= y < self.h):
            raise ValueError(f'pixel off canvas {x},{y}')
        self.px[y][x] = c

    def blob(self, x, y, rows, outline=True):
        cells = [(x + i, y + j, c) for j, row in enumerate(rows) for i, c in enumerate(row) if c not in '. ']
        if outline:
            fill = {(a, b) for a, b, _ in cells}
            for a, b, _ in cells:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if (a + dx, b + dy) not in fill:
                        self.put(a + dx, b + dy, 'k')
        for a, b, c in cells:
            self.put(a, b, c)
        return self

    def rect(self, x, y, w, h, c):
        for j in range(h):
            for i in range(w):
                self.put(x + i, y + j, c)
        return self

    def grid(self, rows):
        assert len(rows) == self.h, len(rows)
        for j, row in enumerate(rows):
            assert len(row) == self.w, (j, len(row), row)
            for i, c in enumerate(row):
                self.put(i, j, c)
        return self


def rects(cv):
    runs = []  # (x, y, w, c)
    for y in range(cv.h):
        x = 0
        while x < cv.w:
            c = cv.px[y][x]
            if c is None:
                x += 1
                continue
            s = x
            while x < cv.w and cv.px[y][x] == c:
                x += 1
            runs.append((s, y, x - s, c))
    out = []  # [x, y, w, h, c]
    open_ = {}
    for x, y, w, c in runs:
        key = (x, w, c)
        prev = open_.get(key)
        if prev is not None and prev[1] + prev[3] == y:
            prev[3] += 1
        else:
            r = [x, y, w, 1, c]
            out.append(r)
            open_[key] = r
    ink = [r for r in out if r[4] == 'k']
    rest = [r for r in out if r[4] != 'k']
    return ink + rest


def layered(cv):
    """Paint-order rect cover: ink first, then colours by pixel count. A rect of colour c may
    cover pixels whose colour is painted after c, since those are painted over later."""
    count = {}
    for row in cv.px:
        for c in row:
            if c is not None:
                count[c] = count.get(c, 0) + 1
    order = (['k'] if 'k' in count else []) + sorted((c for c in count if c != 'k'), key=lambda c: -count[c])
    rank = {c: i for i, c in enumerate(order)}
    out = []
    for c in order:
        left = {(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[y][x] == c}

        def ok(x, y):
            p = cv.px[y][x]
            return p is not None and rank[p] >= rank[c]

        while left:
            x0, y0 = min(left, key=lambda p: (p[1], p[0]))
            # for one width the tallest rect covers the most cells, so only it is scored
            best = None
            cols = []  # per column: cells of `left` above each row, counted from y0
            h = cv.h - y0
            got = 0
            x = x0
            while x < cv.w and ok(x, y0):
                run = 0
                cum = [0]
                while y0 + run < cv.h and ok(x, y0 + run):
                    cum.append(cum[-1] + ((x, y0 + run) in left))
                    run += 1
                cols.append(cum)
                if run < h:
                    h = run
                    got = sum(col[h] for col in cols)
                else:
                    got += cum[h]
                score = (got, len(cols) * h)
                if best is None or score > best[0]:
                    best = (score, len(cols), h)
                x += 1
            _, w, h = best
            out.append((x0, y0, w, h, c))
            left -= {(x0 + i, y0 + j) for i in range(w) for j in range(h)}
    return out


def rect_lines(cv, indent, px):
    u = lambda v: f'{v / px:g}'
    return [
        f'{indent}<rect fill="{PAL[c]}" x="{u(x)}" y="{u(y)}" width="{u(w)}" height="{u(h)}"/>'
        for x, y, w, h, c in layered(cv)
    ]


def svg_text(entry):
    w, h = entry.get('size', (24, 24))
    px = entry.get('px', 1)
    lines = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w // px} {h // px}" fill="none" shape-rendering="crispEdges">']
    groups = entry['groups']
    if len(groups) == 1 and groups[0][0] is None:
        lines += rect_lines(groups[0][1], '  ', px)
    else:
        for gid, cv in groups:
            lines.append(f'  <g id="{gid}">')
            lines += rect_lines(cv, '    ', px)
            lines.append('  </g>')
    lines.append('</svg>')
    return '\n'.join(lines) + '\n'


def group_svg(raw, gid, px):
    """Standalone svg of one group of an existing file, for the preview."""
    vb = raw.split('viewBox="')[1].split('"')[0]
    if gid is None:
        inner = raw.split('>', 1)[1].rsplit('</svg>', 1)[0]
    else:
        at = raw.index(f'id="{gid}"')
        open_ = raw.rindex('<g', 0, at)
        end = raw.index('</g>', at) + 4
        inner = raw[open_:end]
    w, h = map(int, vb.split()[2:])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{px * w // 24}" height="{px * h // 24}" '
            f'shape-rendering="crispEdges">{inner}</svg>')


def groups_of(raw):
    import re
    ids = re.findall(r'<g id="([^"]+)"', raw)
    return ids if ids else [None]


def main():
    out_dir, assets = sys.argv[1], sys.argv[2]
    sys.path.insert(0, os.path.dirname(__file__))
    import designs
    os.makedirs(out_dir, exist_ok=True)
    made = {}
    for name, entry in designs.FILES.items():
        text = svg_text(entry)
        path = os.path.join(out_dir, f'{name}.svg')
        with open(path, 'w', newline='\n') as f:
            f.write(text)
        made[name] = text
    dirt = open(os.path.join(assets, 'tiles', 'tile-dirt-0.svg')).read()
    plain = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect fill="#e8e0cc" width="24" height="24"/></svg>'
    import base64
    dirt_url = 'data:image/svg+xml;base64,' + base64.b64encode(dirt.encode()).decode()
    plain_url = 'data:image/svg+xml;base64,' + base64.b64encode(plain.encode()).decode()
    rows = []
    compare = getattr(designs, 'COMPARE', [])
    sets = [('new', n, made[n]) for n in made] + [
        ('old', n, open(os.path.join(assets, f)).read()) for n, f in compare
    ]
    for tag, name, raw in sets:
        cells = []
        for gid in groups_of(raw):
            bg = dirt_url if name.startswith('crop-') else plain_url
            cells.append(
                f'<div class="cell"><div class="tile" style="background-image:url({bg})">{group_svg(raw, gid, 48)}</div>'
                f'<div class="big">{group_svg(raw, gid, 144)}</div><div class="cap">{gid or ""}</div></div>'
            )
        rows.append(f'<h3>{tag}: {name}</h3><div class="row">{"".join(cells)}</div>')
    field = []
    for name in made:
        if name.startswith('crop-'):
            for gid in groups_of(made[name]):
                tiles = ''.join(
                    f'<div class="tile" style="background-image:url({dirt_url})">{group_svg(made[name], gid, 48)}</div>'
                    for _ in range(4)
                )
                field.append(f'<div class="field"><div class="frow">{tiles}</div><div class="cap">{name} {gid}</div></div>')
    html = f'''<!doctype html><meta charset="utf-8"><title>art preview</title>
<style>
body{{background:#cfc6b0;font:12px sans-serif;margin:12px}}
.row{{display:flex;gap:10px;flex-wrap:wrap}}
.cell{{display:flex;flex-direction:column;align-items:center;gap:4px}}
.tile{{width:48px;height:48px;background-size:48px 48px;image-rendering:pixelated}}
.tile svg{{display:block}}
.big{{background:#8a5a32;padding:4px;image-rendering:pixelated}}
.big svg{{display:block}}
.field{{display:inline-block;margin:6px}}
.frow{{display:flex}}
h3{{margin:10px 0 4px}}
</style>
<h2>field at map scale</h2>{"".join(field)}
{"".join(rows)}
'''
    with open(os.path.join(out_dir, 'preview.html'), 'w', newline='\n', encoding='utf-8') as f:
        f.write(html)
    print('wrote', len(made), 'files')


if __name__ == '__main__':
    main()
