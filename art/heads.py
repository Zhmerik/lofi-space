# Шапки панелі: вікно з краєвидом теми, стіл і речі. 224 на 80 клітинок, два шари (краєвид і передній план).
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
W, H, Q = 224, 80, 6
BAYER = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]) / 16 - .47
YY, XX = np.mgrid[0:H, 0:W]
def hx(c): return np.array([int(c[i:i+2], 16) for i in (1, 3, 5)], float)
def mask(fn):
    im = Image.new('L', (W*Q, H*Q)); fn(Pen(ImageDraw.Draw(im)))
    return np.asarray(im.resize((W, H), Image.BOX)) > 127
class Pen:
    def __init__(s, d): s.d = d
    def poly(s, *p, f=255): s.d.polygon([(x*Q, y*Q) for x, y in p], fill=f)
    def ell(s, x, y, rx, ry, f=255): s.d.ellipse([(x-rx)*Q, (y-ry)*Q, (x+rx)*Q, (y+ry)*Q], fill=f)
    def box(s, x, y, w, h, r=0, f=255): s.d.rounded_rectangle([x*Q, y*Q, (x+w)*Q-1, (y+h)*Q-1], r*Q, fill=f)
    def line(s, pts, w, f=255):
        # гладка крива з кружечків
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = int(max(2, math.hypot(x1-x0, y1-y0)*4))
            for i in range(n+1):
                t = i/n; s.ell(x0+(x1-x0)*t, y0+(y1-y0)*t, w/2, w/2, f)
def curve(p0, p1, p2, n=14): return [((1-t)**2*p0[0]+2*t*(1-t)*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*t*(1-t)*p1[1]+t*t*p2[1]) for t in (i/n for i in range(n+1))]
def dist(m):
    d = np.zeros(m.shape); cur = m.copy(); k = 0
    while cur.any() and k < 30:
        k += 1; d[cur] = k
        p = np.pad(cur, 1); n = p[1:-1,1:-1] & p[:-2,1:-1] & p[2:,1:-1] & p[1:-1,:-2] & p[1:-1,2:]
        if k % 2: n &= p[:-2,:-2] & p[2:,2:] & p[:-2,2:] & p[2:,:-2]
        cur = n
    return d
class Art:
    def __init__(s): s.c = np.zeros((H, W, 3)); s.a = np.zeros((H, W), bool)
    def flat(s, m, c): s.c[m] = hx(c); s.a |= m
    def vol(s, m, ramp, lx=-.5, ly=-.8, depth=6, rim=None, edge=True, noise=0):
        """Об'ємна заливка: ramp від темного до світлого."""
        d = np.minimum(dist(m), depth); h = np.sqrt(np.maximum(0, 1-(1-d/depth)**2))*depth*.8
        h[~m] = 0; gy, gx = np.gradient(h); n = 1/np.sqrt(gx*gx+gy*gy+1)
        v = (-(gx*-lx+gy*-ly)*-1)*n; v = (gx*-lx+gy*-ly)*n*.75+n*.42
        v = v + BAYER[YY%4, XX%4]*.16
        if noise: v += (np.random.RandomState(3).rand(H, W)-.5)*noise
        R = np.array([hx(c) for c in ramp]); k = np.clip((v*len(ramp)).astype(int), 0, len(ramp)-1)
        s.c[m] = R[k[m]]; s.a |= m
        if edge:
            p = np.pad(m, 1); low = m & ~(p[2:,1:-1] & p[1:-1,2:]); s.c[low] = R[0]
            if rim:
                top = m & ~(p[:-2,1:-1]); s.c[top] = hx(rim)
    def px(s, pts, c):
        for x, y in pts:
            if 0 <= x < W and 0 <= y < H: s.c[int(y), int(x)] = hx(c); s.a[int(y), int(x)] = True
    def glow(s, x, y, rx, ry, c, k):
        """Світло лягає на вже намальоване."""
        f = np.maximum(0, 1-((XX-x)/rx)**2-((YY-y)/ry)**2)**1.5*k
        f = np.floor(f*16+BAYER[YY%4, XX%4]*.7+.5).clip(0, 16)/16
        s.c[s.a] = (s.c+(hx(c)-s.c)*np.minimum(.9, f)[..., None])[s.a]
    def box(s, x, y, w, h, c): s.c[y:y+h, x:x+w] = hx(c); s.a[y:y+h, x:x+w] = True
# ---------- столи й рами ----------
def desk(a, y, ramp, grain=True):
    for r in range(y, H):
        t = (r-y)/(H-y); a.box(0, r, W, 1, ramp[2] if r > y+1 else ramp[4])
    if grain:
        rs = np.random.RandomState(5)
        for _ in range(60):
            x, r, n = rs.randint(0, W), rs.randint(y+2, H), rs.randint(5, 26); a.box(x, r, min(n, W-x), 1, ramp[rs.choice([1, 1, 3])])
    a.box(0, y+8, W, 1, ramp[0]); a.box(0, y+9, W, 1, ramp[3])
def wood_frame(a, ramp, bars, cross=None, top=5, side=5):
    def bar(x, y, w, h):
        a.box(x, y, w, h, ramp[2])
        if w > h: a.box(x, y, w, 1, ramp[3]); a.box(x, y+h-1, w, 1, ramp[0])
        else: a.box(x, y, 1, h, ramp[3]); a.box(x+w-1, y, 1, h, ramp[0])
    for x in bars: bar(x, 0, 5, 66)
    if cross: bar(0, cross, W, 3)
    bar(0, 0, W, top); bar(0, 0, side, 66); bar(W-side, 0, side, 66); bar(0, 62, W, 4)
# ---------- речі ----------
def clock(a, body, face, x=88, y=40):
    a.vol(mask(lambda p: (p.box(x+6, y-4, 9, 5, 2), p.box(x+20, y-3, 8, 4, 1), p.box(x+33, y-4, 9, 5, 2))), body, depth=3)
    a.flat(mask(lambda p: (p.box(x+4, y+25, 7, 3), p.box(x+37, y+25, 7, 3))), body[0])
    a.vol(mask(lambda p: p.box(x, y, 48, 26, 4)), body, depth=4, rim=body[-1])
    a.flat(mask(lambda p: p.box(x+3, y+4, 42, 18, 2)), body[0]); a.flat(mask(lambda p: p.box(x+4, y+5, 40, 16, 1)), face)
def lamp(a, metal, light, x=0):
    a.vol(mask(lambda p: p.ell(x+17, 66, 12, 3)), metal, depth=3, rim=metal[-1])
    a.vol(mask(lambda p: p.line([(x+16, 64), (x+5, 44), (x+17, 27)], 2.4)), metal, depth=2)
    a.vol(mask(lambda p: p.ell(x+5, 44, 2.6, 2.6)), metal, depth=3)
    a.vol(mask(lambda p: (p.poly((x+15, 25), (x+24, 20), (x+38, 39), (x+15, 43)), p.box(x+15, 19, 8, 6, 2))), metal, depth=7, rim=metal[-1])
    a.flat(mask(lambda p: p.ell(x+26, 41.4, 11.5, 2.8)), light[1]); a.flat(mask(lambda p: p.ell(x+26, 42, 7, 1.6)), light[0])
def pot(a, x, y, w, h, ramp):
    a.vol(mask(lambda p: p.poly((x+1, y+4), (x+w-1, y+4), (x+w-4, y+h), (x+4, y+h))), ramp, depth=7)
    a.vol(mask(lambda p: p.box(x, y, w, 5, 1)), ramp, depth=3, rim=ramp[-1])
def leaf(a, x, y, s, ang, ramp):
    c, n = math.cos(ang), math.sin(ang)
    pts = [(0, 0), (-.55, .25), (-.62, .55), (-.3, .95), (0, 1.5), (.3, .95), (.62, .55), (.55, .25)]
    q = [(x+(u*c-v*n)*s, y+(u*n+v*c)*s) for u, v in pts]
    a.vol(mask(lambda p: p.poly(*q)), ramp, depth=3, rim=ramp[-1])
    a.px([(x-n*s*t, y+c*s*t) for t in np.linspace(.2, 1.1, int(s*1.4))], ramp[1])
def plant(a, x, ramp, clay, tall=1.0):
    pot(a, x, 47, 24, 20, clay); cx = x+12
    stems = [((cx-2, 48), (cx-6, 36), (cx-12, 27*tall)), ((cx, 48), (cx, 34), (cx+1, 20*tall)), ((cx+2, 48), (cx+8, 38), (cx+15, 29)), ((cx-3, 48), (cx-14, 44), (cx-15, 56)), ((cx+3, 48), (cx+13, 43), (cx+16, 48))]
    for s in stems: a.flat(mask(lambda p: p.line(curve(*s), 1.1)), ramp[1])
    for x0, y0, s, g in [(cx-12, 26, 8, .7), (cx-6, 33, 7, .9), (cx+1, 16, 8, .1), (cx-5, 22, 7, 1.2), (cx+7, 24, 7, -1.0), (cx+15, 27, 8, -.5), (cx+9, 35, 7, -.7), (cx, 34, 8, .2), (cx-14, 45, 7, .5), (cx-15, 55, 6, .1), (cx+16, 44, 7, -.3), (cx-7, 43, 7, .3), (cx+7, 44, 7, -.2)]:
        leaf(a, x0, y0*tall if y0 < 30 else y0, s, g, ramp)
def books(a, x, cols, base=66):
    for i, (w, h, r) in enumerate(cols):
        a.box(x, base-h, w, h, r[1]); a.box(x, base-h, 1, h, r[2]); a.box(x+w-1, base-h, 1, h, r[0]); a.box(x, base-h, w, 1, r[2])
        a.box(x+1, base-h+3, w-2, 1, r[3]); a.box(x+1, base-5, w-2, 1, r[3]); a.box(x+2, base-h+6, max(1, w-4), 4, r[3]); x += w
def cat(a, x, y, ramp, eye, rim, nose):
    a.vol(mask(lambda p: p.ell(x+33, y+10, 21, 10.5)), ramp, depth=9, rim=rim)
    a.vol(mask(lambda p: p.ell(x+44, y+12.5, 11, 8)), ramp, depth=8, rim=ramp[2])
    a.vol(mask(lambda p: p.line(curve((x+53, y+12), (x+58, y+22), (x+40, y+20))+curve((x+40, y+20), (x+30, y+19), (x+20, y+20)), 4.4)), ramp, depth=3, rim=rim)
    a.vol(mask(lambda p: p.ell(x+17, y+18.6, 6, 2.6)), ramp, depth=3)
    a.vol(mask(lambda p: (p.ell(x+11, y+13, 9.6, 7.4), p.poly((x+1.6, y+10), (x+3, y+1), (x+10, y+7)), p.poly((x+12, y+7), (x+19, y+1), (x+20, y+11)))), ramp, depth=7, rim=rim)
    a.px([(x+4, y+5), (x+4, y+6), (x+5, y+6), (x+17, y+5), (x+17, y+6), (x+16, y+6)], nose)
    for ex in (x+4, x+12): a.px([(ex, y+12), (ex+1, y+13), (ex+2, y+13), (ex+3, y+12)], eye)
    a.px([(x+9, y+15), (x+10, y+15)], nose); a.px([(x-3, y+14), (x-2, y+14), (x-1, y+14), (x-3, y+17), (x-2, y+16), (x-1, y+16), (x+19, y+15), (x+20, y+15), (x+21, y+14), (x+19, y+17), (x+20, y+17), (x+21, y+18)], ramp[-1])
def mug(a, x, ramp, y=54):
    a.vol(mask(lambda p: p.ell(x+12, y+6, 4, 4)) & ~mask(lambda p: p.ell(x+12, y+6, 2, 2)), ramp, depth=2)
    a.vol(mask(lambda p: p.box(x, y, 12, 13, 2)), ramp, depth=6, rim=ramp[-1]); a.flat(mask(lambda p: p.ell(x+6, y+1, 5, 1)), ramp[0])
