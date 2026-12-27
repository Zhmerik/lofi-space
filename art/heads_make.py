import sys
from heads import *
def ramp(*c): return list(c)
CLAY = ramp('#3a160f', '#64281a', '#934026', '#c0603a', '#e38a58')
LEAF = ramp('#0d2a18', '#174a24', '#2f7a34', '#5aa844', '#a8d860')
DARK = ramp('#07080c', '#11141c', '#1e232e', '#343b4a', '#66708a')
WOOD = ramp('#1a0d08', '#3a1f12', '#55301b', '#7a4a28', '#a56c3a')
def view(a, name, box):
    im = Image.open({'waterfall': 'wf.png', 'castle': 'cn.png'}.get(name, f'f-{name}.png')).convert('RGB')
    x, y, w = box; h = w*(66 if name == 'castle' else 62)/W
    im = im.crop((x, y, x+w, int(y+h))).resize((W, 66 if name == 'castle' else 62), Image.BOX); n = im.height; a.c[:n] = np.asarray(im, float); a.a[:n] = True
def waterfall(b, f):
    view(b, 'waterfall', (40, 130, 1880))
    r = ramp('#1c100a', '#38200f', '#573418', '#7d4f26', '#ad7a40')
    wood_frame(f, r, [74, 150], None); desk(f, 66, r)
    # паперовий ліхтар на балці
    f.vol(mask(lambda p: p.ell(27, 21, 13, 10)), ramp('#a8481c', '#dc7c2c', '#ffb04a', '#ffd982', '#fff2c0'), 0, .3, 9)
    for y in (15, 18, 21, 24, 27): f.px([(x, y) for x in range(15, 40) if f.a[y, x] and ((x-27)/13)**2+((y-21)/10)**2 < .98], '#cf6f28')
    f.box(26, 4, 2, 8, r[1]); f.box(21, 10, 13, 2, r[0]); f.box(21, 31, 13, 2, r[0]); f.box(26, 33, 2, 5, '#c8482c'); f.box(25, 37, 4, 3, '#c8482c')
    plant(f, 46, LEAF, CLAY, 1.12); mug(f, 12, ramp('#1d3a40', '#2f5f64', '#4a8c8c', '#7cbcb4', '#c2ece0'))
    cat(f, 156, 46, ramp('#5a2410', '#8e3f18', '#c9682a', '#ee9a48', '#ffd08c'), '#3a140a', '#ffe0a8', '#f2a0a0')
    clock(f, ramp('#20120a', '#4a2a14', '#704420', '#9a6532', '#d09a58'), '#04191c')
    f.glow(27, 24, 70, 44, '#ffb45a', .55)
def castle(b, f):
    view(b, 'castle', (0, 60, 1500))
    r = ramp('#0b1024', '#1c2747', '#2f3f68', '#48608f', '#7f9cc8')
    # кам'яна арка
    wall = ~mask(lambda p: (p.box(10, 26, 92, 60), p.ell(56, 30, 46, 27), p.box(112, 26, 102, 60), p.ell(163, 30, 51, 27))); wall[66:] = False
    f.flat(wall, r[1]); rs = np.random.RandomState(2)
    for j in range(0, 66, 7):
        off = (j//7 % 2)*7
        for i in range(-off, W, 14):
            m = wall & (XX >= i) & (XX < i+13) & (YY >= j) & (YY < j+6); f.flat(m, r[rs.choice([1, 2, 2, 2])]); t = m & (YY == j); f.c[t] = hx(r[3])
    p = np.pad(wall, 1); f.c[wall & ~p[2:, 1:-1]] = hx(r[0]); f.c[wall & (~p[1:-1, 2:] | ~p[1:-1, :-2])] = hx(r[3])
    desk(f, 66, r, False)
    for x in range(9, W, 31): f.box(x, 68, 1, 6, r[0])
    snow = mask(lambda p: [p.ell(x, 66.4, w, 1.7) for x, w in ((70, 9), (146, 8), (216, 9), (4, 8))]); f.flat(snow & (YY < 67), '#dcebfa')
    # свічник
    g = ramp('#3a2408', '#6e4a14', '#a87a28', '#dcae48', '#ffe490')
    f.vol(mask(lambda p: (p.ell(26, 65, 12, 3), p.box(24, 36, 4, 29), p.ell(26, 52, 4, 3), p.line(curve((13, 38), (15, 50), (26, 48))+curve((26, 48), (37, 50), (39, 38)), 2.4), p.box(9, 34, 8, 4, 1), p.box(22, 31, 8, 4, 1), p.box(35, 34, 8, 4, 1))), g, depth=3, rim=g[4])
    for x, y in ((11, 24), (24, 20), (37, 25)): f.vol(mask(lambda p: p.box(x, y, 4, 34-y if x != 24 else 11)), ramp('#9a7a5a', '#c8a880', '#ead0a4', '#fbecc8', '#ffffff'), depth=3)
    books(f, 52, [(7, 26, ramp('#3a0f18', '#6e1f2c', '#a33a48', '#d8a848')), (6, 30, ramp('#0f2440', '#1f406e', '#3a68a0', '#d8a848')), (8, 23, ramp('#18301c', '#2c5434', '#4a8050', '#d8a848'))])
    # полярна сова
    o = ramp('#5d7096', '#8ea4c6', '#c2d2e8', '#e8f1fb', '#ffffff')
    f.vol(mask(lambda p: p.ell(187, 51, 14, 16)), o, depth=10, rim='#ffffff')
    f.vol(mask(lambda p: p.poly((198, 42), (204, 50), (201, 66), (193, 64))), o, depth=5); f.vol(mask(lambda p: p.poly((176, 42), (170, 50), (173, 66), (181, 64))), o, depth=5)
    f.vol(mask(lambda p: (p.ell(187, 35, 12, 10.5), p.poly((177, 31), (177, 23), (184, 27)), p.poly((197, 31), (197, 23), (190, 27)))), o, depth=8, rim='#ffffff')
    for x in (182, 192): f.flat(mask(lambda p: p.ell(x, 35, 4.2, 4.2)), '#dfe9f6'); f.px([(x+i, 36) for i in range(-3, 3)]+[(x-3, 35), (x+2, 35)], '#2a3a5c')
    f.px([(187, 38), (186, 39), (187, 39), (186, 40)], '#e8a030'); f.px([(180+i*4+(j % 2)*2, 46+j*3) for j in range(5) for i in range(4)], '#8ea4c6')
    f.px([(183, 66), (184, 66), (190, 66), (191, 66)], '#e8a030')
    clock(f, ramp('#0c1430', '#1e2c54', '#34487c', '#5674ac', '#a8c8ee'), '#050c1e'); f.glow(26, 30, 80, 50, '#ffc060', .5)
def signal(b, f):
    view(b, 'signal', (640, 110, 1200))
    r = ramp('#0a0709', '#1c1418', '#30232a', '#4c3a42', '#84686e')
    wall = ~mask(lambda p: (p.box(46, 6, 70, 54, 12), p.box(124, 6, 92, 54, 12))); wall[66:] = False
    f.flat(wall, r[2]); f.flat(wall & ((XX % 41 == 0) | (YY == 3)), r[1])
    ring = wall & mask(lambda p: (p.box(43, 3, 76, 60, 14), p.box(121, 3, 98, 60, 14))); f.vol(ring, r, depth=3, rim=r[4])
    f.px([(x, y) for x in (44, 80, 117, 122, 170, 217) for y in (20, 46)], '#c8a0a0'); f.box(0, 5, 42, 1, '#c8343c'); f.box(0, 7, 42, 1, '#7a1f28')
    desk(f, 66, r, False)
    for x in range(4, W, 9): f.box(x, 71, 5, 2, ['#c8343c', r[3], r[3], '#c98a2e', r[3], '#4d9a8f'][x//9 % 6])
    # монітор
    m = ramp('#141012', '#2c2428', '#4a3e42', '#74646a', '#b09a9c')
    f.vol(mask(lambda p: (p.box(4, 26, 38, 32, 4), p.box(14, 58, 18, 4), p.box(9, 62, 28, 4, 1))), m, depth=5, rim=m[4]); f.flat(mask(lambda p: p.box(8, 30, 30, 22, 3)), '#1a0508')
    f.px([(8+i, y) for i in range(1, 29, 4) for y in range(31, 52)]+[(x, 31+j) for j in range(1, 21, 4) for x in range(9, 38)], '#33090f'); f.px([(34, 55), (36, 55)], '#ff5a48')
    # маячок
    f.vol(mask(lambda p: p.box(56, 57, 16, 9, 2)), m, depth=4, rim=m[4]); f.vol(mask(lambda p: (p.box(58, 45, 12, 12, 2), p.ell(64, 46, 6, 6))), ramp('#5a0a12', '#a01824', '#e03a3c', '#ff7a62', '#ffd0b8'), depth=6, rim='#ffc8b0')
    # шолом
    w = ramp('#4a3c44', '#7c6a70', '#b4a0a0', '#e0d0cc', '#fff4ee')
    f.vol(mask(lambda p: p.ell(184, 63, 21, 5)), w, depth=4); f.vol(mask(lambda p: p.ell(184, 46, 20, 19)), w, depth=13, rim='#fff4ee')
    f.vol(mask(lambda p: p.box(168, 34, 26, 22, 10)), m, depth=3); f.vol(mask(lambda p: p.box(170, 36, 22, 18, 8)), ramp('#12060a', '#2c0a12', '#5a121c', '#a8282e', '#ff7a5c'), .6, .7, 8)
    f.px([(174+i, 40-i//3) for i in range(9)]+[(173, 42), (173, 43)], '#ffd0c0'); f.box(199, 40, 5, 11, '#c8343c'); f.box(199, 40, 5, 1, '#ff8a7d'); f.box(196, 58, 7, 2, '#c8343c')
    mug(f, 142, ramp('#3a0a10', '#6e1820', '#a82c34', '#d8545a', '#ffa8a0')); clock(f, m, '#160407'); f.glow(64, 46, 46, 30, '#ff3a30', .42)
def noir(b, f):
    view(b, 'noir', (560, 60, 1360))
    r = ramp('#0b0608', '#24120f', '#3b1f18', '#5c3424', '#8a5434'); wood_frame(f, r, [80, 146], None); desk(f, 66, r)
    books(f, 0, [(6, 28, ramp('#2a0f0a', '#50201a', '#7c382a', '#d89a48')), (7, 32, ramp('#0f1a2c', '#1f3350', '#385880', '#c8a060')), (5, 26, ramp('#24180c', '#4a3418', '#785828', '#e8c070'))])
    lamp(f, ramp('#0a0b10', '#181b24', '#2b303e', '#4a5266', '#9aa6c0'), ['#fff6cf', '#ffc65a'], 9); plant(f, 52, LEAF, CLAY, 1.05)
    cat(f, 158, 46, ramp('#050609', '#0c0e14', '#171b25', '#28303f', '#566782'), '#ffb050', '#6f8fb8', '#b86a5a')
    clock(f, DARK, '#02090c'); f.glow(38, 54, 64, 32, '#ffb04a', .55)
def eternal(b, f):
    view(b, 'eternal', (560, 150, 1350))
    r = ramp('#0b0a08', '#1f1810', '#3a2c18', '#8a6428', '#f0c468'); wood_frame(f, r, [], None, 4, 4)
    # ар-деко переплетення
    for x in (72, 148): f.box(x, 0, 5, 66, r[2]); f.box(x, 0, 1, 66, r[3]); f.box(x+2, 0, 1, 66, r[4]); f.box(x+4, 0, 1, 66, r[0])
    for x0 in (76, 148):
        for k in range(3): f.flat(mask(lambda p: p.line([(x0-2, 2+k*5), (x0-14+k*4, 2)] if x0 == 76 else [(x0+4, 2+k*5), (x0+18-k*4, 2)], 1.1)), r[4])
    desk(f, 66, ramp('#120a06', '#2c1a0e', '#4a2d16', '#7a4e24', '#d69a48')); g = ramp('#3a2408', '#7a5216', '#b8842c', '#ecbc54', '#fff0a8')
    # лампа банкіра
    f.vol(mask(lambda p: (p.ell(26, 65, 13, 3), p.box(24.5, 36, 3, 29), p.ell(26, 58, 3, 3))), g, depth=3, rim=g[4])
    f.vol(mask(lambda p: p.poly((8, 40), (11, 30), (18, 26), (34, 26), (41, 30), (44, 40))), ramp('#04251a', '#0c4a34', '#1a7a54', '#3cb07c', '#a8f0c8'), depth=8, rim='#b8f8d4')
    f.box(8, 40, 37, 2, g[3]); f.box(12, 42, 29, 1, '#fff2c0'); f.box(43, 42, 1, 8, g[3]); f.box(42, 50, 3, 2, g[4])
    # друкарська машинка
    m = ramp('#08090a', '#14181a', '#262d30', '#465054', '#8a989a')
    f.box(54, 34, 22, 16, '#f2e6cc'); f.px([(x, y) for y in (38, 41, 44) for x in range(57, 74) if (x*7+y) % 5], '#8a7a60'); f.vol(mask(lambda p: (p.box(49, 48, 32, 5, 2), p.poly((52, 52), (78, 52), (83, 67), (47, 67)))), m, depth=5, rim=m[4])
    f.px([(x+(y//3 % 2)*2, y) for y in (57, 60, 63) for x in range(53, 78, 4)], g[4]); f.px([(47, 50), (47, 49), (82, 50), (82, 49)], g[3])
    # капелюх
    h = ramp('#120b08', '#2a1a12', '#4a3020', '#74503a', '#b08460')
    f.vol(mask(lambda p: p.ell(184, 62, 28, 4.6)), h, depth=4, rim=h[4]); f.vol(mask(lambda p: p.poly((168, 61), (170, 44), (177, 39), (184, 43), (192, 38), (199, 44), (201, 61))), h, depth=9, rim=h[4])
    f.flat(mask(lambda p: p.poly((168, 61), (168.6, 55), (200.5, 55), (201, 61))), '#0c0806'); f.box(171, 56, 28, 1, g[2])
    clock(f, ramp('#1a1006', '#4a3010', '#7e5820', '#c08c38', '#ffe08a'), '#120a02'); f.glow(26, 46, 60, 34, '#ffd070', .5)
def pixel(b, f):
    view(b, 'pixel-night', (420, 130, 1300))
    r = ramp('#180f1e', '#3a2236', '#5c3848', '#8a5a58', '#c89070'); wood_frame(f, r, [74, 150], 31); desk(f, 66, r)
    c = ramp('#3a1c50', '#5e3078', '#8a4a9c', '#b870bc', '#e8a8d8')
    for s in (0, 1):
        m = mask(lambda p: p.poly(*[(x if not s else W-x, y) for x, y in ((0, 2), (46, 2), (36, 22), (16, 40), (10, 44), (0, 60))])); f.vol(m, c, .4 if s else -.4, -.7, 12, rim=c[4]); f.flat(m & ((XX+YY//3) % 9 == 0), c[1])
    f.box(0, 0, W, 3, '#d9a83f'); f.box(0, 3, W, 1, '#7a5418')
    # гриб-світильник
    f.vol(mask(lambda p: p.poly((23, 48), (33, 48), (36, 67), (20, 67))), ramp('#7a5a70', '#a8889a', '#d8bcc0', '#f4e4dc', '#ffffff'), depth=5)
    f.vol(mask(lambda p: p.poly((9, 50), (11, 40), (18, 33), (28, 30), (38, 33), (45, 40), (47, 50))), ramp('#7a1840', '#b02c50', '#e4506a', '#ff8a88', '#ffd0c0'), depth=10, rim='#ffd8c8')
    for x, y, q in ((20, 40, 2.6), (32, 36, 2), (38, 44, 2.6), (27, 45, 1.8)): f.flat(mask(lambda p: p.ell(x, y, q, q*.9)), '#fff0dc')
    f.box(13, 50, 30, 1, '#ffe49a')
    # квітка
    pot(f, 56, 50, 18, 17, ramp('#1c2458', '#303c88', '#4c5cc0', '#7c90ee', '#c0d0ff')); f.flat(mask(lambda p: p.line([(65, 50), (64, 34)], 1.3)), LEAF[2]); leaf(f, 65, 46, 6, -1.9, LEAF); leaf(f, 64, 43, 6, 1.9, LEAF)
    for k in range(6): f.vol(mask(lambda p: p.ell(64+5*math.cos(k*1.047), 30+5*math.sin(k*1.047), 3.2, 3.2)), ramp('#a8543c', '#e08a3c', '#ffc04a', '#ffe07a', '#fff6c0'), depth=3)
    f.vol(mask(lambda p: p.ell(64, 30, 3, 3)), ramp('#4a2010', '#7a3a18', '#a85c28', '#d08a48', '#f0b878'), depth=3)
    # слимачок спить
    s = ramp('#167a74', '#239a86', '#35bc98', '#6ae4b4', '#c8ffe0'); f.vol(mask(lambda p: p.poly(*[(184+24*math.copysign(abs(math.cos(t))**.8, math.cos(t)), 67-(26 if math.sin(t) > 0 else 0)*abs(math.sin(t))**.72) for t in np.linspace(0, 6.283, 60)])), s, depth=9, rim='#d8ffe8')
    f.px([(x, y) for x0 in (171, 185) for x, y in ((x0, 55), (x0+1, 56), (x0+2, 56), (x0+3, 56), (x0+4, 55))]+[(179, 59), (180, 60), (181, 59)], '#0a3a40'); f.px([(168, 59), (169, 59), (170, 59), (190, 59), (191, 59), (192, 59)], '#ff9ab0'); f.px([(172, 46), (173, 45), (174, 45), (171, 47)], '#ffffff')
    clock(f, ramp('#1c1c48', '#343a80', '#5660c0', '#8a96f4', '#d4dcff'), '#0a0a20'); f.glow(28, 48, 56, 34, '#ffb880', .42)
def midnight(b, f):
    view(b, 'midnight', (380, 40, 1540))
    r = ramp('#0a1018', '#1a2836', '#2c4256', '#4a6880', '#88aabc'); wood_frame(f, r, [72, 148], None)
    f.px([(x, y) for x in (2, 74, 150, 221) for y in (12, 30, 48)], '#d8b060'); desk(f, 66, ramp('#100a08', '#2a1a12', '#46301e', '#6e4e30', '#a47a4c'))
    g = ramp('#3a2408', '#7a5216', '#b8842c', '#ecbc54', '#fff0a8')
    # гасова лампа
    f.vol(mask(lambda p: (p.ell(25, 64, 12, 4), p.ell(25, 56, 9, 7))), g, depth=7, rim=g[4]); f.vol(mask(lambda p: p.ell(25, 38, 8.5, 11)), ramp('#a85c20', '#e89a3c', '#ffc868', '#ffe8a8', '#fffbe0'), 0, .4, 8); f.box(21, 20, 9, 9, '#c8a878'); f.box(21, 20, 9, 1, g[4]); f.box(20, 49, 11, 2, g[3])
    f.flat(mask(lambda p: p.line(curve((15, 48), (4, 26), (25, 12))+curve((25, 12), (46, 26), (35, 48)), 1.1)), g[2])
    # компас і мапа
    f.vol(mask(lambda p: p.poly((44, 62), (80, 60), (84, 67), (42, 67))), ramp('#7a5c38', '#b09060', '#dcc08c', '#f4e2b8', '#fff6dc'), depth=3); f.px([(50+i*3, 64-(i % 3)) for i in range(8)], '#b04838')
    f.vol(mask(lambda p: p.ell(62, 52, 10, 10)), g, depth=5, rim=g[4]); f.flat(mask(lambda p: p.ell(62, 52, 7.4, 7.4)), '#eef4f4'); f.flat(mask(lambda p: p.poly((60.6, 52), (66, 46), (63.4, 52))), '#d0403c'); f.flat(mask(lambda p: p.poly((60.6, 52), (58, 58), (63.4, 52))), '#30506c'); f.box(60, 39, 4, 3, g[3])
    # корабель у пляшці
    gl = mask(lambda p: (p.box(150, 38, 52, 25, 11), p.box(198, 46, 14, 9, 2))); f.a |= gl; f.c[gl] = hx('#173a50'); f.c[gl & (YY > 54)] = hx('#1f6478')
    f.px([(x, 55+((x//3) % 2)) for x in range(153, 200)], '#7cd0d0'); f.flat(mask(lambda p: p.poly((160, 51), (190, 51), (185, 57), (165, 57))), '#7a4424'); f.box(160, 51, 30, 1, '#c88850')
    for x, h0 in ((166, 41), (175, 39), (183, 42)): f.box(x, h0, 1, 51-h0, '#d8b080'); f.vol(mask(lambda p: p.poly((x-4, h0+1), (x+4, h0+1), (x+5, 49), (x-3, 49))), ramp('#8a98a8', '#b8c4d0', '#dce6ee', '#f6fafc', '#ffffff'), depth=3)
    p = np.pad(gl, 1); e = gl & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]); f.c[e] = hx('#8ccfe0'); f.box(158, 41, 26, 1, '#d8f4fa'); f.box(210, 45, 6, 11, '#a87848'); f.box(210, 45, 6, 1, '#d8a870')
    f.vol(mask(lambda p: (p.box(158, 61, 6, 6), p.box(188, 61, 6, 6), p.box(154, 64, 46, 3, 1))), WOOD, depth=3, rim=WOOD[4])
    clock(f, ramp('#0a121c', '#1c2f42', '#345068', '#5c8098', '#b0d4e4'), '#030b12'); f.glow(25, 40, 66, 46, '#ffc060', .5)
MAKE = {'waterfall': waterfall, 'castle': castle, 'signal': signal, 'noir': noir, 'eternal': eternal, 'pixel-night': pixel, 'midnight': midnight}
def pack(a, n, skip=None):
    use = a.a if skip is None else a.a & ~skip
    # Рідкісні яскраві кольори важать майже як часті, тож неон і дрібниці не вицвітають.
    full = a.c.clip(0, 255).astype('uint8'); some, count = np.unique(full[use], axis=0, return_counts=True)
    many = np.repeat(some, np.ceil(count**.35).astype(int), axis=0)
    pal = Image.fromarray(many[None]).quantize(n, method=Image.MEDIANCUT, dither=Image.NONE, kmeans=4).getpalette()[:n*3]
    P = np.array(pal, float).reshape(-1, 3); W3 = np.array([.55, .8, .45]); px = (((full[..., None, :].astype(float)-P)*W3)**2).sum(-1).argmin(-1)
    # Кольори лягають шарами: спершу найбільші. Риска може пройти під тим, що зафарбують пізніше, тож рисок менше.
    order = sorted(range(n), key=lambda c: -int((px[use] == c).sum())); rank = np.empty(n, int); rank[order] = np.arange(n)
    level = np.where(use, rank[px], n if skip is not None else -1); out = []
    for k, c in enumerate(order):
        if not (level == k).any(): continue
        out.append(min((strokes(level, k, way, '#%02x%02x%02x' % tuple(pal[c*3:c*3+3])) for way in 'hv'), key=len))
    return ''.join(out)
def strokes(level, k, way, color):
    g = level if way == 'h' else level.T; d = []; at = (0, 0)
    for v in range(g.shape[0]):
        row = g[v]; own = np.flatnonzero(row == k); i = 0
        while i < len(own):
            s = e = own[i]; i += 1
            while i < len(own) and (row[e:own[i]+1] >= k).all(): e = own[i]; i += 1
            du, dv = s-at[0], v-at[1]; dx, dy = (du, dv) if way == 'h' else (dv, du)
            d.append(f'm{dx}{"" if dy < 0 else " "}{dy}{way}{e+1-s}'); at = (e+1, v)
    return f'<path{"" if way == "h" else ' transform="translate(.5-.5)"'} stroke="{color}" d="{"".join(d)}"/>'
if __name__ == '__main__':
    names = sys.argv[2:] or list(MAKE); res = {}; sheet = Image.new('RGB', (W*4+8, (H*4+8)*((len(names)+1)//2) // 1))
    ims = []
    for n in names:
        b, f = Art(), Art(); MAKE[n](b, f); full = np.where(f.a[..., None], f.c, b.c); ims.append(Image.fromarray(full.clip(0, 255).astype('uint8')))
        res[n] = {'view': pack(b, 30, f.a), 'desk': pack(f, 60)}; print(n, len(res[n]['view']), len(res[n]['desk']))
    k = 4; sheet = Image.new('RGB', (W*k*2+10, (H*k+10)*((len(ims)+1)//2)))
    for i, im in enumerate(ims): sheet.paste(im.resize((W*k, H*k), Image.NEAREST), ((i % 2)*(W*k+10), (i//2)*(H*k+10)))
    sheet.save('heads.png'); json.dump(res, open(sys.argv[1], 'w'))
    open('heads.ts', 'w', encoding='utf-8', newline='\n').write('// Створено art/heads_make.py. Руками не правити.\n// view: краєвид за вікном, desk: стіл і речі на ньому. Поле 224 на 80.\nexport const HEADS: Record<string, { view: string; desk: string }> = ' + json.dumps(res, indent=1) + '\n')
