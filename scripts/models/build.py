"""Builds the 3D models: src/assets/models/<svg name>.glb, one node per SVG group.

Usage: python scripts/models/build.py [--sheet <dir>] [name...]
No name builds all of them. Prints bounds in tiles and triangles, read back from each file. --sheet also
writes <dir>/<name>.png: every node from the four sides, from above and from eye height, with the SVG
beside it at the same density and the parts of SHAPE outlined on the view from above (needs Pillow and node). For
a machine it also writes <name>-loop.gif, its clip at true speed, and <name>-strip.png, 16 moments of it.
Blender is started without its window; BLENDER names its path.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
BLENDER = os.environ.get('BLENDER', r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
VIEWS = ['south', 'east', 'north', 'west', 'above', 'eye', 'field']
RECT = re.compile(r'<rect fill="(#[0-9a-f]{6})" x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/>')

sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
from film import film  # noqa: E402
from kit import TILE, rim  # noqa: E402
from models import MODELS  # noqa: E402
from moving import Machine  # noqa: E402


def drawing(name, node, k):
    """One group of the SVG, k screen pixels per texture pixel."""
    from PIL import Image, ImageDraw
    folder = 'crops' if name.startswith('crop-') else 'joints' if name.startswith('fence-') else 'props'
    raw = open(os.path.join(ROOT, 'src', 'assets', folder, name + '.svg')).read()
    w, h = (int(v) for v in re.search(r'viewBox="0 0 (\d+) (\d+)"', raw).groups())
    if node not in ('main', 'work'):
        a = raw.index(f'id="{node}"')
        raw = raw[a:raw.index('</g>', a)]
    s = k * TILE / 24
    im = Image.new('RGB', (round(w * s), round(h * s)), '#8a5a32' if folder == 'crops' else '#4a7c3f')
    d = ImageDraw.Draw(im)
    for c, *r in RECT.findall(raw):
        x, y, rw, rh = (float(v) * s for v in r)
        d.rectangle([x, y, x + rw - 1, y + rh - 1], fill=c)
    return im


def shapes():
    """SHAPE of src/game/defs/shape.ts: the parts the game walks into and aims at."""
    file = os.path.abspath(os.path.join(ROOT, 'src', 'game', 'defs', 'shape.ts')).replace(os.sep, '/')
    code = f"import('file:///{file}').then(m => console.log(JSON.stringify(m.SHAPE)))"
    return json.loads(subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True).stdout)


def parts_of(shape, name, node):
    """SHAPE has no entry for the node work: it stands where the rest nodes stand."""
    return shape.get(f'{name}:{node}') or [p for k, v in shape.items() if k.startswith(name + ':') for p in v]


def outline(im, parts):
    """parts in screen pixels; red blocks walking below head height, pale is above it."""
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for p in parts:
        d.rectangle([p['x0'], p['y0'], p['x1'] - 1, p['y1'] - 1], outline='#e23b2e' if p['from'] < 1.8 else '#cfc6b0')


def sheet(name, facts, cells, out, shape):
    from PIL import Image, ImageDraw
    rows = []
    for node, n in facts['nodes'].items():
        row = []
        for v in VIEWS:
            p = os.path.join(cells, f'{name}.{node}.{v}.png')
            if os.path.exists(p):
                row.append((v, Image.open(p).convert('RGB')))
        m = MODELS[name]()
        wide = m.footprint[0] + 2 * rim(name)
        move = rim(name) + (m.footprint[0] / 2 if m.centre else 0)
        k = row[4][1].width / (wide * TILE)
        above = row[4][1].width / wide
        outline(row[4][1], [{c: (v + move) * above if c[0] in 'xy' else v for c, v in p.items()} for p in parts_of(shape, name, node)])
        size = ' x '.join(f'{b - a:.2f}' for a, b in zip(n['min'], n['max']))
        rows.append((f"{node}   {n['triangles']} triangles   {size} tiles", [('svg', drawing(name, node, k))] + row))
    pad = 8
    width = max(sum(im.width + pad for _, im in r) for _, r in rows) + pad
    height = sum(max(im.height for _, im in r) + 40 for _, r in rows) + pad
    img = Image.new('RGB', (width, height), '#e0d8c4')
    d = ImageDraw.Draw(img)
    y = pad
    for title, r in rows:
        d.text((pad, y), f'{name}  {title}', fill='#1c1710')
        x, tall = pad, max(im.height for _, im in r)
        for v, im in r:
            d.text((x, y + 13), v, fill='#6b4423')
            img.paste(im, (x, y + 28 + tall - im.height))
            x += im.width + pad
        y += tall + 40
    img.save(os.path.join(out, name + '.png'))


def main():
    args = sys.argv[1:]
    sheets = None
    if '--sheet' in args:
        at = args.index('--sheet')
        sheets = args[at + 1]
        del args[at:at + 2]
        os.makedirs(sheets, exist_ok=True)
    out = os.path.join(ROOT, 'src', 'assets', 'models')
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        report = os.path.join(tmp, 'report.json')
        run = subprocess.run([BLENDER, '--background', '--factory-startup', '--python-exit-code', '1', '--python',
                              os.path.join(HERE, 'blend.py'), '--', out, tmp if sheets else '-', report,
                              *(args or MODELS)], capture_output=True, text=True)
        if run.returncode:
            sys.exit(run.stdout[-4000:] + run.stderr[-4000:])
        for name, facts in json.load(open(report)).items():
            print(f"{name}  texture {facts['texture'][0]} x {facts['texture'][1]}, packed {facts['packed']}, {facts['bytes']} bytes")
            for node, n in facts['nodes'].items():
                print(f"  {node:12} {n['triangles']:5} triangles  {n['min']} to {n['max']}{'' if n['inside'] else '  OUTSIDE THE FOOTPRINT'}")
            if 'clip' in facts:
                c = facts['clip']
                print(f"  clip {c['name']}  {c['seconds']} s  {len(c['moving'])} moving nodes: {' '.join(c['moving'])}")
            if sheets:
                sheet(name, facts, tmp, sheets, shapes())
                m = MODELS[name]()
                if isinstance(m, Machine):
                    film(m, tmp, sheets)


if __name__ == '__main__':
    main()
