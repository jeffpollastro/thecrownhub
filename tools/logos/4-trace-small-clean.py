import sys, re, vtracer
from PIL import Image, ImageFilter, ImageDraw
src, dst, pal_hex, bg = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4] == '1'
im = Image.open(src).convert('RGBA')
k = 1200 / max(im.size)
im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
a = im.getchannel('A').filter(ImageFilter.GaussianBlur(2)).point(lambda v: 255 if v > 128 else 0)
flat = Image.new('RGB', im.size, (255, 255, 255)); flat.paste(im, mask=im.getchannel('A'))
flat = flat.filter(ImageFilter.GaussianBlur(1.6))          # soften the jpeg/pixel stair-steps before snapping colors
cols = [tuple(int(c[i:i+2], 16) for i in (0, 2, 4)) for c in pal_hex]
pal = Image.new('P', (1, 1)); pal.putpalette(sum(cols, ()) + cols[0] * (256 - len(cols)))
q = flat.quantize(palette=pal, dither=Image.Dither.NONE)
q = q.convert('RGB').filter(ImageFilter.ModeFilter(9))     # majority vote smooths ragged color borders
if bg:  # clear the white surround only
    f2 = q.copy()
    for x, y in [(0, 0), (q.width - 1, 0), (0, q.height - 1), (q.width - 1, q.height - 1)]:
        if f2.getpixel((x, y)) == cols[0]: ImageDraw.floodfill(f2, (x, y), (255, 0, 255), thresh=0)
    m = f2.convert('RGB').point(lambda v: v).load(); ap = a.load()
    for y in range(q.height):
        for x in range(q.width):
            if m[x, y] == (255, 0, 255): ap[x, y] = 0
    a = a.filter(ImageFilter.ModeFilter(7))
out = q.convert('RGBA'); out.putalpha(a); out = out.crop(a.getbbox())
out.save(dst + '.png')
vtracer.Config(filter_speckle=40, path_precision=1, length_threshold=12.0, splice_threshold=45, corner_threshold=60,
               color_precision=8, layer_difference=16, max_colors=len(cols)).convert_file(dst + '.png', dst)
s = open(dst).read(); s = re.sub(r'<\?xml[^>]*>\s*|<!--.*?-->\s*', '', s)
s = re.sub(r'<svg [^>]*width="(\d+)" height="(\d+)">', lambda m: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {m[1]} {m[2]}">', s, count=1)
open(dst, 'w').write(s)
import os; print(os.path.basename(dst), os.path.getsize(dst) // 1024, 'KB')
