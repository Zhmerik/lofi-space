# Мініатюри тем: справжній кадр кожної сцени, 128 на 36 клітинок, 20 кольорів.
import sys, json
from PIL import Image
W, H = 128, 36
names = ['waterfall', 'castle', 'signal', 'noir', 'eternal', 'pixel-night', 'midnight', 'train', 'deep', 'cruiser']
src = {'waterfall': 'wf.png', 'castle': 'cs.png'}
CROP = {'waterfall': (420, 0, 1920, 1056), 'castle': (0, 0, 1500, 1056), 'signal': (30, 0, 1330, 1034), 'noir': (560, 0, 1920, 1056),
        'eternal': (300, 0, 1500, 1056), 'pixel-night': (200, 0, 1400, 1056), 'midnight': (300, 0, 1500, 1056), 'train': (420, 0, 1720, 1056), 'deep': (150, 0, 1350, 1056), 'cruiser': (150, 0, 1770, 1056)}
TOP = {'waterfall': .12, 'castle': .13, 'signal': .02, 'noir': .24, 'eternal': .3, 'pixel-night': .36, 'midnight': .2, 'train': .32, 'deep': .5, 'cruiser': .045}
stills = {}
out = {}
for n in names:
    im = Image.open(src.get(n, f'f-{n}.png')).convert('RGB')
    # заставка: кольори кадру, розмиті в смуги, поки відеокарта готує сцену
    rows = im.resize((1, 14), Image.BOX)
    stops = ''.join('<stop offset="%.3f" stop-color="#%02x%02x%02x"/>' % (k / 13, *rows.getpixel((0, k))) for k in range(14))
    stills[n] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" preserveAspectRatio="none"><linearGradient id="g" x2="0" y2="1">' + stops + '</linearGradient><path fill="url(#g)" d="M0 0h160v90h-160z"/></svg>'
    im = im.crop(CROP[n])
    w, h = im.size
    th = w * H / W
    top = TOP[n] * h
    top = min(top, h - th)
    im = im.crop((0, int(top), w, int(top + th))).resize((W, H), Image.BOX)
    base = [int(v * .34) for v in im.resize((1, 1), Image.BOX).getpixel((0, 0))]
    im = im.quantize(14, dither=Image.NONE)
    pal = im.getpalette(); px = im.load(); paths = {}
    for y in range(H):
        x = 0
        while x < W:
            c = px[x, y]; e = x
            while e < W and px[e, y] == c: e += 1
            paths.setdefault(c, []).append(f'M{x} {y}h{e-x}'); x = e
    out[n] = {'base': '#%02x%02x%02x' % tuple(base)}
    out[n]['art'] = ''.join('<path stroke="#%02x%02x%02x" d="%s"/>' % (*pal[c*3:c*3+3], ''.join(d)) for c, d in paths.items())
open(sys.argv[1], 'w', encoding='utf-8').write('// Створено з кадрів сцен (art/thumb.py). Руками не правити.\nexport const THUMBS: Record<string, { base: string; art: string }> = ' + json.dumps(out, indent=2) + '\n')
print({k: len(v['art']) for k, v in out.items()})
open(sys.argv[2], 'w', encoding='utf-8').write('// Створено з кадрів сцен (art/thumb.py). Руками не правити.\nexport const STILLS: Record<string, string> = ' + json.dumps(stills, indent=2) + '\n')
