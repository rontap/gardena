"""Rasterize rect-only SVGs into a contact sheet PNG.

Usage: python sheet.py <out.png> <assets_dir> <file.svg>...
Each file: every group at map scale (2 px/unit) on a dirt or grass tile, then at 6 px/unit.
Also a 4-tile field row at map scale for crop files.
"""
import re
import sys
from PIL import Image, ImageDraw

RECT = re.compile(r'<rect fill="(#[0-9a-f]{6})" x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/>')


def groups(raw):
    ids = re.findall(r'<g id="([^"]+)"', raw)
    if not ids:
        return [(None, RECT.findall(raw))]
    out = []
    for gid in ids:
        at = raw.index(f'id="{gid}"')
        end = raw.index('</g>', at)
        out.append((gid, RECT.findall(raw[at:end])))
    return out


def draw(img, rects, ox, oy, s):
    d = ImageDraw.Draw(img)
    for c, x, y, w, h in rects:
        x, y, w, h = int(x), int(y), int(w), int(h)
        d.rectangle([ox + x * s, oy + y * s, ox + (x + w) * s - 1, oy + (y + h) * s - 1], fill=c)


def main():
    out, assets, files = sys.argv[1], sys.argv[2], sys.argv[3:]
    dirt = RECT.findall(open(f'{assets}/tiles/tile-dirt-0.svg').read())
    grass = RECT.findall(open(f'{assets}/tiles/tile-grass-0.svg').read())
    rows = []
    for f in files:
        raw = open(f).read()
        rows.append((f.replace('\\', '/').rsplit('/', 1)[-1], groups(raw)))
    big = 6
    pad = 8
    width = max(len(g) for _, g in rows) * (24 * big + 48 + pad * 3) + pad
    width = max(width, 4 * 48 * 4 + pad * 5)
    row_h = 24 * big + pad * 2 + 14
    height = len(rows) * row_h + pad
    img = Image.new('RGB', (width, height), '#cfc6b0')
    d = ImageDraw.Draw(img)
    y = pad
    for name, gs in rows:
        d.text((pad, y), name, fill='#1c1710')
        x = pad
        bg = dirt if name.startswith('crop-') else grass
        for gid, rects in gs:
            draw(img, bg, x, y + 14, 2)
            draw(img, rects, x, y + 14, 2)
            draw(img, [('#8a5a32', 0, 0, 24, 24)], x + 48 + pad, y + 14, big)
            draw(img, rects, x + 48 + pad, y + 14, big)
            d.text((x, y + 14 + 50), gid or '', fill='#1c1710')
            x += 24 * big + 48 + pad * 3
        y += row_h
    img.save(out)
    # field strip at map scale: 4 x 4 tiles of each crop group
    crops = [(n, g) for n, g in rows if n.startswith('crop-')]
    if crops:
        cols = max(len(g) for _, g in crops)
        fw = cols * (48 * 3 + pad) + pad
        fh = len(crops) * (48 * 2 + pad) + pad
        field = Image.new('RGB', (fw, fh), '#cfc6b0')
        fy = pad
        for _, gs in crops:
            fx = pad
            for gid, rects in gs:
                for i in range(3):
                    for j in range(2):
                        draw(field, dirt, fx + i * 48, fy + j * 48, 2)
                        draw(field, rects, fx + i * 48, fy + j * 48, 2)
                fx += 48 * 3 + pad
            fy += 48 * 2 + pad
        field.save(out.replace('.png', '-field.png'))


if __name__ == '__main__':
    main()
