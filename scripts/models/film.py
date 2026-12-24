"""Puts the drawn frames of a machine's clip together: <name>-loop.gif at true speed, <name>-strip.png. Used by build.py."""
import os

from moving import FPS


def film(m, cells, out):
    from PIL import Image, ImageDraw
    at = lambda kind, f: Image.open(os.path.join(cells, f'{m.name}.{kind}.{f:03}.png')).convert('RGB')
    loop = [at('loop', f) for f in range(m.frames)]
    wide = Image.new('RGB', (loop[0].width * 4, loop[0].height))
    for k in range(4):  # one set of colours for every frame, or the still parts flicker
        wide.paste(loop[k * m.frames // 4], (loop[0].width * k, 0))
    colours = wide.quantize(255, dither=Image.Dither.NONE)
    gif = [f.quantize(palette=colours, dither=Image.Dither.NONE) for f in loop]
    gif[0].save(os.path.join(out, m.name + '-loop.gif'), save_all=True, append_images=gif[1:], duration=1000 // FPS, loop=0)
    n, cols, w = 16, 8, 300
    h = round(w * loop[0].height / loop[0].width)
    img = Image.new('RGB', (cols * (w + 6) + 6, 4 * (h + 18) + 6), '#e0d8c4')
    d = ImageDraw.Draw(img)
    for k in range(n):
        f = round(k * m.frames / n)
        for kind, below, im in (('loop', 0, loop[f]), ('dark', 2, at('dark', f))):
            x, y = 6 + k % cols * (w + 6), 6 + (k // cols + below) * (h + 18)
            img.paste(im.resize((w, h), Image.Resampling.LANCZOS), (x, y + 12))
            d.text((x, y), f'{f / FPS:.2f} s', fill='#1c1710')
    img.save(os.path.join(out, m.name + '-strip.png'))
