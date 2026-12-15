"""Trace the chosen raw logo per school into SVG and build logo-work/review.html.
Run with a Python that has vtracer + pillow installed."""
import json, os, shutil, html
from PIL import Image
import vtracer

W = os.path.join(os.path.dirname(__file__), '..', '..', 'logo-work')
RAW, OUT = os.path.join(W, 'raw'), os.path.join(W, 'svg')
os.makedirs(OUT, exist_ok=True)
picks = json.load(open(os.path.join(W, 'picks.json')))

rows = []
for slug, p in picks.items():
    src = os.path.join(RAW, slug, p['file'])
    dst = os.path.join(OUT, slug + '.svg')
    if p['file'].endswith('.svg'):
        shutil.copy(src, dst); how = 'already SVG'
    else:
        im = Image.open(src).convert('RGBA')
        w, h = im.size
        s = 600 / max(w, h)
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
        # flatten to a few solid colors so soft edges do not become hundreds of shapes
        a = im.getchannel('A').point(lambda v: 255 if v > 128 else 0)
        flat = Image.new('RGB', im.size, (255, 255, 255)); flat.paste(im, mask=im.getchannel('A'))
        q = flat.quantize(colors=p.get('colors', 6), method=Image.Quantize.MEDIANCUT).convert('RGBA')
        q.putalpha(a)
        if p.get('dropwhite'):
            px = q.load()
            for y in range(q.height):
                for x in range(q.width):
                    r, g, b, al = px[x, y]
                    if r > 235 and g > 235 and b > 235: px[x, y] = (0, 0, 0, 0)
        im = q
        tmp = os.path.join(W, 'tmp.png'); im.save(tmp)
        vtracer.Config(filter_speckle=6, path_precision=1, length_threshold=8.0, splice_threshold=60, corner_threshold=70, color_precision=6, layer_difference=24,
            max_colors=p.get('colors', 6)).convert_file(tmp, dst)
        os.remove(tmp); how = f'traced from {w}x{h}'
        # give it a viewBox so it scales to any size, and drop the generator comment
        import re
        svg = open(dst).read()
        svg = re.sub(r'<\?xml[^>]*>\s*|<!--.*?-->\s*', '', svg)
        svg = re.sub(r'<svg [^>]*width="(\d+)" height="(\d+)">', lambda m: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {m[1]} {m[2]}">', svg, 1)
        open(dst, 'w').write(svg)
    rows.append((slug, p, how, os.path.getsize(dst)))

def card(slug, p, how, size):
    alts = ''.join(f'<img src="raw/{slug}/{html.escape(a)}" title="{html.escape(a)}">' for a in p.get('alts', []))
    return f'''<div class="card{' flag' if p.get('note') else ''}"><h3>{html.escape(p['name'])}</h3>
<p class="m">Mascot: <b>{html.escape(p['mascot'])}</b></p>
<div class="pair"><figure><img src="raw/{slug}/{html.escape(p['file'])}"><figcaption>Original</figcaption></figure>
<figure><img src="svg/{slug}.svg"><figcaption>Our SVG ({size//1024} KB)</figcaption></figure></div>
{f'<p class="note">{html.escape(p["note"])}</p>' if p.get('note') else ''}
{f'<div class="alts">Other files: {alts}</div>' if alts else ''}
<p class="src">{how} · <a href="{html.escape(p['page'])}">{html.escape(p['page'])}</a></p></div>'''

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Opponent logos: batch 1 review</title><style>
body{{font:15px/1.4 system-ui;margin:24px;background:#f4f4f4}} h1{{margin:0 0 4px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}}
.card{{background:#fff;border-radius:10px;padding:14px;box-shadow:0 1px 3px #0002}} .card.flag{{outline:3px solid #e8a400}}
h3{{margin:0}} .m{{margin:2px 0 8px;color:#444}} .pair{{display:flex;gap:10px}}
figure{{margin:0;flex:1;text-align:center}} figure img{{width:100%;height:150px;object-fit:contain;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px;border-radius:6px}}
figcaption{{font-size:12px;color:#666}} .note{{background:#fff6dc;padding:6px 8px;border-radius:6px;font-size:13px}}
.alts img{{height:40px;margin:2px;vertical-align:middle;background:#eee}} .alts{{font-size:12px;color:#666}} .src{{font-size:11px;color:#888;word-break:break-all}}
</style></head><body><h1>Opponent logos: batch 1</h1>
<p>{len(rows)} schools. The left image is what the school shows on its own site. The right is our traced SVG. Orange outline = needs a decision.</p>
<div class="grid">{''.join(card(*r) for r in rows)}</div></body></html>'''
open(os.path.join(W, 'review.html'), 'w').write(page)
print('\n'.join(f'{s:28} {h:24} {z//1024} KB' for s, _, h, z in rows))
