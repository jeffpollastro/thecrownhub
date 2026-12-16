import json, os, re, sys
from PIL import Image, ImageDraw
import vtracer
D=sys.argv[1]; RAW=os.path.join(D,'raw'); OUT=os.path.join(D,'svg'); os.makedirs(OUT,exist_ok=True)
picks=json.load(open(os.path.join(D,'picks.json')))
for slug,p in picks.items():
    src=os.path.join(RAW,p['file']); dst=os.path.join(OUT,slug+'.svg')
    im=Image.open(src).convert('RGBA'); w,h=im.size
    s=600/max(w,h); im=im.resize((round(w*s),round(h*s)),Image.LANCZOS)
    a=im.getchannel('A').point(lambda v:255 if v>128 else 0)
    flat=Image.new('RGB',im.size,(255,255,255)); flat.paste(im,mask=im.getchannel('A'))
    if p.get('bg'):
        # clear the plain background: flood from every border pixel that is near-white
        tol=p.get('tol',40); m=Image.new('L',im.size,0); f2=flat.copy()
        for x,y in [(x,0) for x in range(0,im.width,4)]+[(x,im.height-1) for x in range(0,im.width,4)]+[(0,y) for y in range(0,im.height,4)]+[(im.width-1,y) for y in range(0,im.height,4)]:
            r,g,b=f2.getpixel((x,y))
            if min(r,g,b)>200: ImageDraw.floodfill(f2,(x,y),(255,0,255),thresh=tol)
        px=f2.load(); ap=a.load()
        for y in range(im.height):
            for x in range(im.width):
                if px[x,y]==(255,0,255): ap[x,y]=0
    bb=a.getbbox(); pad=6
    if bb:
        bb=(max(bb[0]-pad,0),max(bb[1]-pad,0),min(bb[2]+pad,im.width),min(bb[3]+pad,im.height)); flat=flat.crop(bb); a=a.crop(bb)
    if p.get('palette'):
        cols=[tuple(int(c[i:i+2],16) for i in (0,2,4)) for c in p['palette']]
        pal=Image.new('P',(1,1)); flatp=sum(cols,())+cols[0]*(256-len(cols)); pal.putpalette(flatp)
        q=flat.quantize(palette=pal,dither=Image.Dither.NONE).convert('RGBA')
    else:
        q=flat.quantize(colors=p.get('colors',6),method=Image.Quantize.MEDIANCUT).convert('RGBA')
    q.putalpha(a)
    tmp=os.path.join(D,'tmp.png'); q.save(tmp)
    vtracer.Config(filter_speckle=p.get('speckle',6),path_precision=1,length_threshold=8.0,splice_threshold=60,corner_threshold=70,color_precision=6,layer_difference=24,max_colors=p.get('colors',6)).convert_file(tmp,dst)
    os.remove(tmp)
    svg=open(dst).read(); svg=re.sub(r'<\?xml[^>]*>\s*|<!--.*?-->\s*','',svg)
    svg=re.sub(r'<svg [^>]*width="(\d+)" height="(\d+)">',lambda m:f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {m[1]} {m[2]}">',svg,1)
    open(dst,'w').write(svg); print(f'{slug:24} {w}x{h} -> {os.path.getsize(dst)//1024} KB')
