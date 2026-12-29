import {
  type Buffer, abs, atan, buffer, clamp, composer, cos, dt, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size,
  smoothstep, sqrt, still, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Сигнал, міст надворі: сніг, червона планета, ліхтарі вздовж поручнів. Зібрано з ескізу (tools/signal/make.py).
const CELL = 0.6
const HALF = 192

const hash = (x: number, y: number, s: number): number => {
  const a = int(int(x) * 374761393 + int(y) * 668265263 + int(s) * 974711)
  const b = int(int(a ^ (a >>> 13)) * 1274126177)

  return unsigned(int(b ^ (b >>> 16))) / 4294967296
}

const noise = (x: number, y: number, s: number): number => {
  const i = floor(x)
  const j = floor(y)
  const f = x - i
  const g = y - j
  const u = f * f * (3 - 2 * f)

  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), g * g * (3 - 2 * g))
}
// Те саме для рядка: коли y ціле, двовимірний шум зводиться до двох точок.
const noise1 = (x: number, y: number, s: number): number => {
  const i = floor(x)
  const f = x - i

  return mix(hash(i, y, s), hash(i + 1, y, s), f * f * (3 - 2 * f))
}


// Мод шле вісім чисел, у кожному запаковано кілька показань. Наймолодші розряди a, e, h, g, f разом кажуть, де стоїть чат:
// вони найменші, тож після зсуву вікна заспокоюються найшвидше.
// a = місце(2) + 2 * (хвилина + 60 * (чи працює Claude + 2 * мова + 4 * перерва)), b = година + 24 * номер пари «зроблено з усіх»,
// c = п'ять годин у % + 101 * годин до оновлення (10 — невідомо), d = так само тиждень і дні,
// e = місце(2) + 2 * (половина % розмови + 51 * залишок фокусу: 0 — вимкнено, 1–9), f = місце(5) + 5 * п'ятихвилинок за роботою,
// g = місце(2) + 2 * запитів, h = місце(2) + 2 * (токени: дві цифри + 100 * порядок від тисяч).
const told = values({ a: [0, 1023], b: [0, 1023], c: [0, 1023], d: [0, 1023], e: [0, 1023], f: [0, 1023], g: [0, 1023], h: [0, 1023] })

const column = (W: number) => {
  const isTold = composer.z - composer.x > 0.12

  // Застосунок не завжди каже, де поле вводу. Тоді середину чату рахує мод.
  const middle = W / 2 + floor(spin.at(vec2(6, 1)).x * CELL + 0.5)

  return vec2(isTold ? composer.x * W : middle - HALF, isTold ? composer.z * W : middle + HALF)
}

// Написи пульта: літери п'ять на сім (верхні п'ять рядків, решта з шириною) і самі слова, по п'ять літер у числі.
const TOP = table([
  0, 0xe8ceb9, 0x461084, 0xe88444, 0x1f11041, 0x232a5f, 0x1f87821, 0x6443d1, 0x1f08888, 0xe8c5d1, 0xe8c5e1, 0x8888,
  0x222208, 0x1f8c631, 0x1e8c7d0, 0x118ceb9, 0xa24675, 0x11dd6b1, 0xe8c7f1, 0x118c5e1, 0x1e8c7d4, 0x1f843d0, 0xe8c210, 0x1c42108,
  0x118c631, 0x1f84210, 0x118c7f1, 0x74a529, 0xf841c1, 0xe8c2f1, 0x118e6b3, 0x1084210, 0x1e8c7d1, 0x4756b5, 0xe8c631, 0x65294a,
  0x118a88a, 0x118c6b5, 0x1f21084, 0x15ad6b5, 0x118c631, 0x15ab88e, 0x10843d1, 0x1195314, 0xe884c1, 0x1c94631, 0x118c5e1, 0x1f843d0,
  0x1f843d1, 0x18c8888, 0x1294a52, 0x1f08888, 0x12ad7b5, 0xf8c5e5, 0x118c544, 0,
], 'int')
const LOW = table([
  0xc00, 0x162e, 0x148e, 0x151f, 0x162e, 0x1442, 0x162e, 0x162e, 0x1508, 0x162e, 0x144c, 0x1600,
  0x1082, 0x1631, 0x1610, 0x1631, 0x1731, 0x1631, 0x1631, 0x1421, 0x1651, 0x161f, 0x162e, 0xd1c,
  0x1544, 0x1610, 0x1631, 0x1531, 0x143e, 0x162f, 0x1631, 0x161f, 0x163e, 0x15c4, 0x162e, 0x17f1,
  0x1631, 0x16aa, 0x1484, 0x16bf, 0x162e, 0x16b5, 0x163e, 0x1651, 0x162e, 0x165c, 0x162e, 0x1610,
  0x163e, 0x1663, 0x17e1, 0x161f, 0x16b2, 0x1531, 0x1484, 0xb18,
], 'int')
const SAID = table([
  0x61440c2, 0xb289207, 0x34c, 0x61440c2, 0xb289207, 0x34c, 0x124503ce, 0x513, 0, 0x18597595, 0x15599, 0,
  0x136da417, 0x1c, 0, 0x137de61d, 0x20, 0, 0x18896061, 0x60f, 0, 0x184c17e3, 0x15, 0,
  0x186a18e4, 0x1c421941, 0x18, 0x179f8e0, 0x5994e6, 0, 0x234503ce, 0x12, 0, 0x18597595, 0x79f619, 0,
  0x4e8427, 0, 0, 0x1f5a061d, 0x597, 0, 0x248da047, 0x6d0, 0, 0x298db047, 0x755, 0,
  0x1692a427, 0xadb, 0, 0xb165a6, 0, 0, 0x234ad8cf, 0x4e1, 0, 0x17586e7, 0x9d36d7, 0,
  0x114218db, 0x163d6501, 0x2d, 0x2759d595, 0x7d805d, 0, 0x248da, 0, 0, 0x1b, 0, 0,
  0x6e4, 0, 0, 0x2e, 0, 0, 0x214cf397, 0x10, 0, 0x1db1d4e7, 0, 0,
  0x17bec8e2, 0, 0, 0x1da578f0, 0, 0, 0x278f18cf, 0x13, 0, 0x239819d3, 0xb15, 0,
  0xb12421, 0, 0, 0x30c23, 0, 0, 0x13b6f4ce, 0, 0, 0x2c4d6561, 0, 0,
  0x32, 0, 0, 0x32, 0, 0, 0x136d461b, 0x1b612b41, 0x13, 0x276de61f, 0x3061b741, 0x27,
  0x2740e4ed, 0x10, 0, 0xf4a354f, 0x767, 0, 0x1b5ac8e7, 0x10, 0, 0x1f5ac8e7, 0x1d, 0,
  0x336ac, 0, 0, 0x346ec, 0, 0, 0x1b58e8e8, 0x1c58f381, 0xd98935, 0x183e36d7, 0x1654f05f, 0x5aea60,
  0x17427, 0, 0, 0x2c, 0, 0, 0x1b712, 0, 0, 0x12, 0, 0,
  0x4e8427, 0, 0, 0x1f5a061d, 0x597, 0, 0x1b58e8e8, 0x27b236c1, 0x1b3f5, 0x183e36d7, 0x178df05f, 0x167d5a67,
  0x16274d7, 0x236d261a, 0x3662458e, 0x166274dd, 0x1f4b7781, 0x38b963e3, 0x1b58e8e8, 0xe4cfb01, 0x61c, 0x183e36d7, 0x184d505f, 0xf8d5b9f,
  0x14d97612, 0x235c14db, 0x4e74db, 0x207e38d2, 0x9db798, 0, 0x134a54cf, 0x218db61b, 0, 0x126d74d5, 0x237d87d3, 0x19,
  0x1c4e1621, 0x1c05892b, 0x239d8, 0x204d9619, 0x2974162e, 0x556492,
], 'int')
// 0 — посередині, 1 — від лівого краю, 2 — до правого.
const SEAT = table([1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 0, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1], 'int')

// Рядки з написами: у кожного два, українською й англійською.
const ROWS = 66
const words = buffer({ size: [128, 528], once: true, filter: 'nearest' }, p => {
  const row = floor(p.cell.y / 8)
  const v = p.cell.y - row * 8

  if (row >= ROWS || v > 6.5) {
    return vec4(0)
  }
  const letter = (k: number): number => signed(int((SAID.at(row * 3 + floor(k / 5)) >> int(mod(k, 5) * 6)) & 63))
  const wide = (i: number): number => signed(int(LOW.at(i - 1) >> 10))
  let all = -1

  for (let k = 0; k < 15; k++) {
    const i = letter(k)
    all += i > 0 ? wide(i) + 1 : 0
  }
  const seat = signed(SEAT.at(floor(row / 2)))
  let from = row < 1.5 || seat > 0.5 && seat < 1.5 ? 0 : seat > 1.5 ? 128 - all : 64 - floor(all / 2)
  let ink = 0

  for (let k = 0; k < 15; k++) {
    const i = letter(k)

    if (i > 0) {
      const u = p.cell.x - from

      if (u >= 0 && u < 5) {
        const line = 6 - v
        const bits = line < 4.5 ? int(TOP.at(i - 1) >> int((4 - line) * 5)) : int(LOW.at(i - 1) >> int((6 - line) * 5))
        ink = max(ink, signed(int((bits >> int(4 - u)) & 1)))
      }
      // цифри для барабанів стоять рівно, решта літер щільно
      from += row < 1.5 ? 6 : wide(i) + 1
    }
  }

  return vec4(vec3(ink), 1)
})

const rbox = (u: number, v: number, w: number, h: number, r: number): number =>
  length(vec2(max(0, abs(u) - w + r), max(0, abs(v) - h + r))) + min(0, max(abs(u) - w, abs(v) - h) + r) - r

// ---------- світ: перед камерою міст, за прірвою станція на скелі ----------
// Одиниця світу — точка на площині приладів: там z = F, тож лиця приладів стоять рівно в точках екрана.
const F = 520
const MID = 118
const AXIS = 310
const BASE = 30
const TALL = 286
const eyeY = (H: number): number => floor(H * 0.235) * 2

const step2 = (d: number): number => (d > 0 ? 1 : 0)

const fbm = (x: number, y: number, s: number): number => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.29 + noise(x * 4.3, y * 4.3, s + 2) * 0.16

// Віконця приймача: 1 годинник, 2 спектр, 3 шкала, 4 частота.
const glassy = (u: number, v: number): number =>
  abs(u) > 72 ? 0 : v > 219 && v < 276 ? 1 : v > 142 && v < 210 ? 2 : v > 66 && v < 90 ? 3 : v > 97 && v < 135 ? 4 : 0

// Найближче: шафи, лампи, поруччя. Відповідь: відстань, матеріал, нормаль (1 x, 2 y, 3 z зі знаком), бік.
const near = (ox: number, oy: number, oz: number, ddx: number, dy0: number, dz0: number, Y: number, most: number): vec4 => {
  const dy = abs(dy0) < 0.00001 ? 0.00001 : dy0
  const dz = abs(dz0) < 0.00001 ? 0.00001 : dz0
  const low = BASE - Y
  const top = low + TALL
  let t = most
  let mat = 0
  let way = 0
  let part = 0

  for (let i = 0; i < 2; i++) {
    const sg = i * 2 - 1
    const px = ox * sg
    const dx = abs(ddx) < 0.00001 ? 0.00001 : ddx * sg
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: number) => {
      const ax = (x0 - px) / dx
      const bx = (x1 - px) / dx
      const ay = (y0 - oy) / dy
      const by = (y1 - oy) / dy
      const az = (z0 - oz) / dz
      const bz = (z1 - oz) / dz
      const nx = min(ax, bx)
      const ny = min(ay, by)
      const nz = min(az, bz)
      const go = max(nx, max(ny, nz))

      if (go > 0.5 && go < t && go < min(max(ax, bx), min(max(ay, by), max(az, bz)))) {
        t = go
        mat = m
        part = sg
        way = nx >= go ? (dx > 0 ? -1 : 1) * sg : ny >= go ? (dy > 0 ? -2 : 2) : dz > 0 ? -3 : 3
      }
    }
    const A = AXIS

    // шафа з товстої сталі: стінки, задня стінка, дах, сніг на ньому
    box(A - 92, A - 85, low - 8, top + 8, 496, 604, 1)
    box(A + 85, A + 92, low - 8, top + 8, 496, 604, 1)
    box(A - 85, A + 85, low - 8, low - 2, 496, 604, 1)
    box(A - 85, A + 85, top + 3, top + 8, 496, 604, 1)
    box(A - 85, A + 85, low - 2, top + 3, 598, 604, 1)
    box(A - 101, A + 101, top + 8, top + 15, 478, 616, 1)
    box(A - 99, A + 97, top + 15, top + 20, 480, 612, 4)
    box(A - 84, A + 52, top + 20, top + 25, 486, 606, 4)
    box(A - 60, A + 4, top + 25, top + 28, 496, 600, 4)
    // постамент
    box(A - 96, A + 96, 2 - Y, low - 8, 486, 612, 3)
    box(A - 104, A + 104, -6 - Y, 2 - Y, 474, 624, 3)
    // прочинені дверцята
    box(A + 93, A + 98, low - 4, top + 4, 392, 497, 2)
    box(A + 90, A + 93, low + 60, low + 66, 392, 497, 1)
    box(A + 90, A + 93, low + 214, low + 220, 392, 497, 1)
    // бурульки на краю даху
    for (let k = 0; k < 11; k++) {
      const x = A - 95 + k * 18 + hash(k, i, 74) * 11
      const long = 3 + hash(k, i, 75) * hash(k, i, 76) * 26
      box(x, x + 3, top + 8 - long, top + 8, 479, 482, 4)
      box(x - 1, x + 4, top + 8 - long * 0.4, top + 8, 479, 483, 4)
    }
    // лампа на дузі
    box(A - 2.5, A + 2.5, top + 15, top + 62, 512, 517, 5)
    box(A - 2.5, A + 2.5, top + 57, top + 62, 444, 517, 5)
    box(A - 24, A + 24, top + 48, top + 53, 428, 470, 6)
    box(A - 15, A + 15, top + 53, top + 58, 434, 464, 6)
    box(A - 23, A + 20, top + 58, top + 61, 434, 464, 4)
    // корпус приладу
    box(A - 78, A + 78, low, low + TALL, F, 596, 8)

    if (i < 1) {
      // приймач: u = -(x - A), тож ручка ліворуч
      box(A - 76, A + 76, low + 212, low + 215, F - 7, F, 5)
      box(A - 76, A + 76, low + 136, low + 139, F - 7, F, 5)
      box(A - 76, A + 76, low + 92, low + 95, F - 7, F, 5)

      for (let k = 0; k < 6; k++) {
        const c = floor(k / 3)
        const x = A - 11 - (k - c * 3) * 27
        box(x - 11, x + 11, low + 36 - c * 27, low + 58 - c * 27, F - 10, F, 9)
      }
      // велика ручка: товстий диск
      const cx = A + 45
      const cy = low + 35
      const tz = (F - 20 - oz) / dz
      const hx = px + dx * tz - cx
      const hy = oy + dy * tz - cy
      const rr = hx * hx + hy * hy

      if (tz > 0.5 && tz < t && rr < 26 * 26) {
        t = tz
        mat = 7
        part = sg
        way = dz > 0 ? -3 : 3
      }
      const qx = px - cx
      const qy = oy - cy
      const a = dx * dx + dy * dy
      const b = qx * dx + qy * dy
      const e = b * b - a * (qx * qx + qy * qy - 26 * 26)

      if (e > 0) {
        const ts = (-b - sqrt(e)) / a
        const hz = oz + dz * ts

        if (ts > 0.5 && ts < t && hz > F - 20 && hz < F) {
          t = ts
          mat = 7.5
          part = sg
          way = 2
        }
      }
    } else {
      // монітор: рама довкола екрана й ручки під ним
      box(A - 78, A + 78, low + 282, low + 286, F - 12, F, 8)
      box(A - 78, A + 78, low + 58, low + 62, F - 12, F, 8)
      box(A - 78, A - 76, low + 62, low + 282, F - 12, F, 8)
      box(A + 76, A + 78, low + 62, low + 282, F - 12, F, 8)

      for (let k = 0; k < 4; k++) {
        box(A + 6 + k * 17, A + 18 + k * 17, low + 24, low + 36, F - 8, F, k === 3 ? 10 : 9)
      }
    }

    // поруччя мосту
    if (dz > 0.2 || most < 1500) {
      for (let k = 0; k < 14; k++) {
        const z = 640 + k * 190
        box(203, 209, -2 - Y, 118 - Y, z, z + 7, 5)
      }
      box(201, 211, 116 - Y, 123 - Y, 634, 3150, 5)
      box(204, 208, 78 - Y, 82 - Y, 634, 3150, 5)
      box(204, 208, 40 - Y, 44 - Y, 634, 3150, 5)
      box(200, 212, 0 - Y, 12 - Y, 634, 3150, 5)
    }
  }

  return vec4(t, mat, way, part)
}

// Скеля: опуклий многогранник із хитрими боками. Відповідь: відстань і нормаль.
const crag = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cz: number, rx: number, rz: number, high: number, s: number): vec4 => {
  let go = 0
  let out = 99999
  let nx = 0
  let ny = 0
  let nz = 0
  const cy = high * 0.45

  for (let i = 0; i < 14; i++) {
    const isTop = i > 10.5
    const a = i * 0.5712 + (hash(i, 1, s) - 0.5) * 0.42
    const tilt = isTop ? 1 : 0.03 + hash(i, 2, s) * 0.24
    const q = isTop ? 0.12 + hash(i, 3, s) * 0.55 : 1
    const ca = cos(a) * q
    const sa = sin(a) * q
    const off = isTop ? (high - cy) * (0.92 + 0.16 * hash(i, 4, s)) : sqrt(rx * rx * ca * ca + rz * rz * sa * sa) * (0.74 + 0.34 * hash(i, 4, s))
    const den = ca * dx + tilt * dy + sa * dz
    const num = off - (ca * (ox - cx) + tilt * (oy - cy) + sa * (oz - cz))
    const t = num / (abs(den) < 0.00001 ? 0.00001 : den)

    if (den < 0) {
      if (t > go) {
        go = t
        nx = ca
        ny = tilt
        nz = sa
      }
    } else {
      out = min(out, t)
    }
  }

  return go > 1 && go < out ? vec4(go, nx, ny, nz) : vec4(99999, 0, 1, 0)
}

// Далеке: скелі, бункери, купол. Матеріал: 1 камінь, 2 бетон, 3 купол, 4 вікна.
const DOMEX = 1830
const DOMEY = 1130
const distant = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): vec4 => {
  let t = 99999
  let nx = 0
  let ny = 0
  let code = 0
  const put = (h: vec4, m: number) => {
    if (h.x < t) {
      const l = length(vec3(h.y, h.z, h.w))
      t = h.x
      nx = h.y / l
      ny = h.z / l
      code = h.w < 0 ? -m : m
    }
  }
  const rock = (cx: number, cz: number, rx: number, rz: number, high: number, s: number) => {
    put(crag(ox, oy, oz, dx, dy, dz, cx, cz, rx, rz, high, s), 1)
  }
  rock(-1640, 3900, 620, 520, 1330, 3)
  rock(-2330, 4000, 520, 420, 900, 14)
  rock(-1080, 3650, 330, 300, 560, 25)
  rock(-1900, 3420, 360, 260, 520, 31)
  rock(1720, 4000, 640, 560, 900, 47)
  rock(2420, 3850, 460, 380, 1120, 52)
  rock(1120, 3620, 340, 300, 640, 66)
  rock(1980, 3380, 380, 260, 430, 71)
  rock(3500, 4300, 260, 260, 640, 83)
  rock(-3560, 4500, 330, 300, 760, 95)
  rock(0, 4150, 1500, 900, 30, 101)
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: number) => {
    const ax = (x0 - ox) / dx
    const bx = (x1 - ox) / dx
    const ay = (y0 - oy) / dy
    const by = (y1 - oy) / dy
    const az = (z0 - oz) / dz
    const bz = (z1 - oz) / dz
    const gx = min(ax, bx)
    const gy = min(ay, by)
    const gz = min(az, bz)
    const go = max(gx, max(gy, gz))

    if (go > 1 && go < min(max(ax, bx), min(max(ay, by), max(az, bz)))) {
      put(gx >= go ? vec4(go, dx > 0 ? -1 : 1, 0.001, -0.001) : gy >= go ? vec4(go, 0, dy > 0 ? -1 : 1, -0.001) : vec4(go, 0, 0.001, dz > 0 ? -1 : 1), m)
    }
  }
  // бункери, вмуровані в скелі, з терасами
  slab(-1960, -1330, 640, 860, 3330, 3700, 2)
  slab(-2010, -1290, 860, 900, 3290, 3700, 2)
  slab(-2010, -1290, 600, 640, 3250, 3700, 2)
  slab(1010, 1420, 560, 760, 3300, 3700, 2)
  slab(970, 1460, 760, 795, 3260, 3700, 2)
  // вежа під куполом
  slab(1690, 1970, 600, 930, 3500, 3800, 2)
  slab(1600, 2060, 900, 935, 3440, 3860, 2)
  // ворота на кінці мосту
  slab(-420, -205, -400, 420, 3150, 3300, 2)
  slab(205, 420, -400, 420, 3150, 3300, 2)
  slab(-470, 470, 420, 700, 3110, 3330, 2)
  slab(-230, 230, 700, 830, 3140, 3300, 2)
  slab(-1000, -430, -60, 210, 3280, 3500, 2)
  slab(430, 900, -60, 170, 3300, 3500, 2)

  // купол: рівномірно розкидані грані
  const gx = ox - DOMEX
  const gy = oy - DOMEY
  const gz = oz - 3650
  let go = 0
  let out = 99999
  let ax = 0
  let ay = 1
  let az = 0

  for (let i = 0; i < 44; i++) {
    const h = 1 - (i + 0.5) / 22
    const q = sqrt(max(0, 1 - h * h))
    const a = i * 2.39996 + 0.4 + (hash(i, 1, 8) - 0.5) * 0.6
    const ca = cos(a) * q
    const sa = sin(a) * q
    const den = ca * dx + h * dy + sa * dz
    const w = (300 - (ca * gx + h * gy + sa * gz)) / (abs(den) < 0.00001 ? 0.00001 : den)

    if (den < 0) {
      if (w > go) {
        go = w
        ax = ca
        ay = h
        az = sa
      }
    } else {
      out = min(out, w)
    }
  }

  if (go > 1 && go < out) {
    put(vec4(go, ax, ay, az), 3)
  }

  return vec4(t, nx, ny, code)
}

// Небо в точках екрана: щілина заходу над обрієм, подерті хмари, бліда планета з кільцем.
const heaven = (x: number, h: number): vec3 => {
  const near0 = 1 - smoothstep(60, 620, abs(x - 30))
  let c = mix(vec3(0.27, 0.3, 0.33), vec3(0.095, 0.115, 0.14), smoothstep(20, 270, h))
  c = mix(c, vec3(0.56, 0.63, 0.68), smoothstep(150, 40, h) * (0.4 + 0.6 * near0))
  // планета
  const px = x + 236
  const py = h - 178
  const R = 96
  const d = length(vec2(px, py)) / R
  const ru = px * 0.94 + py * 0.34
  const rv = (py * 0.94 - px * 0.34) * 4.4
  const ring = length(vec2(ru, rv)) / R
  const lamp = clamp(0.42 + (px * 0.62 - py * 0.42) / R * 0.7, 0, 1)

  if (d < 1) {
    const belt = noise1((py * 0.94 - px * 0.34) / 7 + 1.5 * noise(px / 40, py / 40, 21), 2, 22)
    c = mix(c, mix(vec3(0.12, 0.05, 0.06), vec3(0.72, 0.13, 0.1), lamp * lamp * (3 - 2 * lamp)), (0.42 + 0.56 * lamp) * (0.84 + 0.24 * belt))
    c = abs(ring - 1.7) < 0.42 && rv > 0 ? vec3(c * 0.72) : c
  }

  if (ring > 1.26 && ring < 2.16 && abs(ring - 1.74) > 0.05 && (d > 1 || rv < 0)) {
    c = mix(c, vec3(0.56, 0.5, 0.52), 0.24 + 0.4 * noise1(ring * 21, 1, 35))
  }
  // хмари мазками, знизу підсвічені заходом
  const wx = x + 60 * noise(x / 160, h / 60, 41)
  const n = fbm(wx / 170, (h + x * 0.12) / 34, 42)
  const m = fbm(wx / 70 + 5, (h + x * 0.2) / 17, 44)
  const dark = smoothstep(0.42, 0.68, n * 0.7 + m * 0.3)
  const tone = mix(vec3(0.23, 0.27, 0.3), vec3(0.07, 0.095, 0.115), smoothstep(10, 210, h))
  c = mix(c, tone, dark * (0.45 + 0.55 * smoothstep(20, 130, h)) * (0.86 - 0.5 * smoothstep(1.35, 0.8, d)))
  c = vec3(c + vec3(0.14, 0.18, 0.2) * (smoothstep(0.5, 0.42, abs(n * 0.7 + m * 0.3 - 0.42) * 9) * smoothstep(230, 20, h) * 0.55 * near0))
  // щілина світла під хмарами
  c = mix(c, vec3(0.62, 0.69, 0.73), smoothstep(110, 40, h) * (0.25 + 0.75 * near0) * (0.6 - 0.3 * dark))

  return c
}

// Колір повітря, у якому тоне далеке: угорі холодне, при обрії тепле, у прірві синє.
const mistAt = (x: number, h: number): vec3 => {
  const warm = smoothstep(130, 0, abs(h - 12)) * (1 - smoothstep(40, 520, abs(x)))

  return mix(mix(vec3(0.15, 0.185, 0.22), vec3(0.3, 0.35, 0.39), smoothstep(-150, 20, h) * smoothstep(230, 20, h)), vec3(0.5, 0.57, 0.61), warm * 0.62)
}

// Сцену рахують кілька малих кроків замість одного великого: відеокарта збирає їх у кілька разів швидше.
// Перший: найближче — шафи, лампи, поруччя, настил. Відстань, матеріал (0 — далі острів), нормаль.
const reach = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F
  const floorY = -4 - Y

  // ---------- найближче ----------
  let hit = near(0, 0, 0, dx, dy, 1, Y, 99999)
  let t = hit.x
  let mat = hit.y
  let way = hit.z
  const tf = dy < 0 ? floorY / dy : 99999

  if (tf < t && (tf < 640 || tf < 3200 && abs(dx * tf) < 200)) {
    t = tf
    mat = tf < 640 ? 11 : 12
    way = 2
  }
  // сітка огорожі краєм майданчика
  const fx = abs(dx * 632)
  const fy = dy * 632 - floorY

  if (t > 632 && fx > 214 && fy < 214 && fy > 0) {
    const post = mod(fx - 224, 116)
    const isPost = post < 7
    const isMesh = mod(fx + fy, 15) < 2.6 || mod(fx - fy + 600, 15) < 2.6
    const isRail = abs(fy - 210) < 3 || abs(fy - 8) < 2.5

    if (isPost || isMesh || isRail) {
      t = 632
      mat = isMesh && !isPost && !isRail ? 13 : 5
      way = -3
    }
  }

  return vec4(t, mat, way, 1)
})

// Нормаль найближчого з його номера: ±1 вздовж x, ±2 y, ±3 z; ручка кругла.
const faceOf = (mat: number, way: number, u: number, v: number): vec3 => {
  const nx = abs(abs(way) - 1) < 0.1 ? (way > 0 ? 1 : -1) : 0
  let ny = abs(abs(way) - 2) < 0.1 ? (way > 0 ? 1 : -1) : 0
  let nz = abs(abs(way) - 3) < 0.1 ? (way > 0 ? 1 : -1) : 0

  if (mat > 6.5 && mat < 7.8) {
    const e = length(vec2(u + 45, v - 35))
    ny = mat > 7.2 ? (v - 35) / max(1, e) : e > 22 ? (v - 35) / e * 0.6 : 0
    nz = mat > 7.2 ? -0.25 : -1
  }

  return vec3(nx, ny, nz)
}

// Другий: чи доходить світло двох ламп і двох приладів.
const shade = buffer({ size: [1024, 560], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F
  const hit = reach.at(p.cell)

  if (hit.y < 0.5) {
    return vec4(0)
  }
  const top = BASE - Y + TALL
  const x = dx * hit.x
  const y = dy * hit.x
  const z = hit.x
  const n = faceOf(hit.y, hit.z, x < 0 ? x + AXIS : x - AXIS, y - (BASE - Y))
  let lit = vec4(0)

  for (let i = 0; i < 4; i++) {
    const isLamp = i < 1.5
    const lx = (mod(i, 2) * 2 - 1) * AXIS - x + (isLamp ? 0 : 34)
    const ly = (isLamp ? top + 45 : BASE - Y + 104) - y
    const lz = (isLamp ? 446 : 448) - z
    const d = length(vec3(lx, ly, lz))

    if ((n.x * lx + n.y * ly + n.z * lz) / d > 0 && d < (isLamp ? 900 : 170)) {
      const got = near(x + n.x * 0.6 + lx / d * 0.4, y + n.y * 0.6 + ly / d * 0.4, z + n.z * 0.6 + lz / d * 0.4, lx / d, ly / d, lz / d, Y, d).y < 0.5 ? 1 : 0
      lit = vec4(lit + vec4(i === 0 ? got : 0, i === 1 ? got : 0, i === 2 ? got : 0, i === 3 ? got : 0))
    }
  }

  return lit
})

// Третій: далекі скелі, бункери, купол.
const rocks = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F

  return reach.at(p.cell).y > 0.5 ? vec4(99999, 0, 1, 0) : distant(0, 0, 0, dx, dy, 1)
})

// Четвертий: тіні однієї скелі на іншій, 1 — сонце закрите.
const dusk = buffer({ size: [1024, 560], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F
  const e = rocks.at(p.cell)

  return e.x < 90000 && distant(dx * e.x + e.y * 4 + 0.56 * 6, dy * e.x + e.z * 4 + 0.42 * 6, e.x - 0.715 * 10, 0.56, 0.42, -0.715).x < 3000 ? vec4(1) : vec4(0)
})

// П'ятий: небо й острів у кольорі.
const isle = buffer({ size: [1024, 560], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F

  if (reach.at(p.cell).y > 0.5) {
    return vec4(0)
  }
  let c = vec3(0)
  let close = 0

  // ---------- острів ----------
  c = h > 0 ? heaven(sx, h) : mistAt(sx, h)
  const e = rocks.at(p.cell)
  let depth = e.x
  let tone = vec3(0)
  let isSolid = false

  if (e.x < 90000) {
    const x = dx * e.x
    const y = dy * e.x
    const z = e.x
    const id = abs(e.w)
    let nx = e.y
    let ny = e.z
    let nz = sqrt(max(0, 1 - nx * nx - ny * ny)) * (e.w < 0 ? -1 : 1)
    const side = abs(nx) > abs(nz) ? z : x
    let alb = vec3(0.3, 0.25, 0.17)
    let glow = vec3(0)

    if (id < 1.5) {
      // великі злами, вертикальні тріщини, сніг на полицях
      const a = floor(side / 96 + y / 260)
      const b = floor(y / 170 - side / 400)
      nx = nx + (hash(a, b, 61) - 0.5) * 0.75
      ny = ny + (hash(a, b, 62) - 0.4) * 0.5
      const run = noise(side / 17, y / 120, 63) * 0.55 + noise(side / 44, y / 70, 64) * 0.45
      const pit = noise(side / 13, y / 13, 65)
      alb = mix(vec3(0.075, 0.085, 0.095), vec3(0.34, 0.37, 0.39), smoothstep(0.18, 0.8, run * 0.8 + pit * 0.25))
      alb = run < 0.3 ? vec3(alb * 0.5) : alb
      alb = ny > 0.7 || ny > 0.36 && run > 0.56 ? vec3(0.52, 0.57, 0.61) : alb
    } else if (id < 2.5) {
      const seam = mod(x + 4000, 105) < 8 || mod(y + 4000, 88) < 7
      const run = noise(side / 14, y / 90, 66)
      alb = vec3(vec3(0.33, 0.345, 0.35) * ((seam ? 0.6 : 1) * (0.6 + 0.6 * run)))
      alb = ny > 0.5 ? vec3(0.55, 0.6, 0.64) : alb

      // червона щілина на воротах
      if (nz < -0.5 && z < 3125 && abs(x) < 300 && abs(y - 545) < 17) {
        glow = mod(x + 3000, 60) < 8 ? vec3(0.05, 0, 0) : vec3(0.95, 0.03, 0.015)
      }

      // вікна й двері
      if (nz < -0.5) {
        const isL = x < -1300 && y > 660 && y < 830
        const isR = x > 1040 && x < 1400 && y > 590 && y < 730
        const isS = x < -500 && x > -940 && y > 20 && y < 140
        const k = floor((x + 6000) / 118)
        const fu = mod(x + 6000, 118)

        if ((isL || isR || isS) && fu > 26 && fu < 92) {
          const isLit = k === floor(4300 / 118) || k === floor(7230 / 118) || k === floor(5280 / 118)
          const isBar = abs(fu - 59) < 6
          alb = vec3(0.012)
          glow = isLit && !isBar ? vec3(0.86, 0.5, 0.13) : vec3(0)
        }
      }
    } else {
      alb = vec3(0.4, 0.43, 0.45)
      glow = vec3(0.012, 0.016, 0.022)
    }
    const l = length(vec3(nx, ny, nz))
    // тепле світло збоку й тіні одної скелі на іншій
    const face = (nx * 0.56 + ny * 0.42 - nz * 0.715) / l
    let sun = max(0, face)

    if (sun > 0.02) {
      sun = dusk.at(p.cell).x > 0.5 ? 0.05 : sun
    }
    const sky = 0.5 + 0.5 * ny / l
    tone = vec3(alb * (vec3(0.085, 0.105, 0.135) * (0.3 + 0.65 * sky) + vec3(0.72, 0.86, 0.98) * sun) + glow)
    tone = vec3(sqrt(tone.x), sqrt(tone.y), sqrt(tone.z))
    isSolid = true
  }

  // хвойні дерева: темні свічки, кожне на своїй відстані
  for (let i = 0; i < 26; i++) {
    const isSide = i > 15.5
    const tz = 3420 + hash(i, 1, 121) * 500
    const tx = isSide ? (hash(i, 2, 122) - 0.5) * 3900 : (i - 7.5) * 88 + (hash(i, 2, 122) - 0.5) * 90
    const root = isSide ? (abs(tx) > 1300 ? 420 : 100) : -120
    const high = isSide ? 330 + hash(i, 3, 123) * 330 : 560 + hash(i, 3, 123) * 620
    const x = dx * tz - tx
    const y = dy * tz - root
    const k = y / high

    if (tz < depth && k > 0 && k < 1) {
      const wide = high * 0.105 * smoothstep(1.02, 0.5, k) * (0.72 + 0.55 * noise(y / 34, i, 124) + 0.25 * hash(floor(y / 13), i, 125)) * (0.75 + 0.25 * smoothstep(0, 0.2, k))

      if (abs(x) < wide) {
        depth = tz
        const rim = smoothstep(0.2, 1, x / wide) * noise(x / 9, y / 16, 126)
        tone = vec3(vec3(0.032, 0.042, 0.05) * (0.6 + 0.8 * noise(x / 12, y / 22, 127)) + vec3(0.09, 0.12, 0.14) * rim)
        isSolid = true
      }
    }
  }
  // ґратчаста щогла
  const mz = 3560
  const mx = dx * mz + 2270
  const my = dy * mz

  if (mz < depth + 500 && my > 560 && my < 1600) {
    const w = 34 + (1600 - my) * 0.06
    const g = mod(my, 104) / 104
    const isLeg = abs(abs(mx) - w) < 9
    const isLace = abs(mx) < w && (abs(mx - w * (2 * g - 1)) < 6 || abs(mx + w * (2 * g - 1)) < 6 || mod(my, 104) < 10)
    const isDish = my > 1190 && my < 1300 && abs(abs(mx) - 105) < 26 || abs(my - 1245) < 8 && abs(mx) < 90

    if (isLeg || isLace || isDish) {
      tone = isLeg && mx > 0 || isDish && mx > 100 ? vec3(0.27, 0.32, 0.36) : vec3(0.07, 0.08, 0.09)
      depth = min(depth, mz)
      isSolid = true
    }
  }
  // відтяжки щогли
  const down = 1570 - my

  if (!isSolid && down > 0 && abs(abs(mx) - down * 0.42) < 5) {
    tone = vec3(0.12, 0.13, 0.14)
    depth = mz
    isSolid = true
  }

  if (isSolid) {
    const y = dy * depth
    // унизу скеля зникає в тумані прірви
    const f = clamp(0.05 + smoothstep(120, -620, y) * 0.9 + (depth - 3600) / 5000, 0, 1)
    c = mix(tone, mistAt(sx, h), f)
    close = 0.34
  } else if (h < 0) {
    // море туману далеко внизу
    const z = 900 / max(0.02, -dy)
    const n = fbm(dx * z / 900, z / 520, 131)
    c = mix(c, vec3(0.38, 0.45, 0.5), smoothstep(0.35, 0.75, n) * 0.5 * smoothstep(-200, -10, h))
    close = 0.12
  }

  return vec4(c, close)
})

// Шостий: усе разом. Четвертий канал — близькість: 0 небо, 0.3 острів, 0.5–0.9 міст, 1 поруч; понад це live знає сам за місцем.
const scene = buffer({ size: [1024, 560], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const sx = (p.cell.x - 512) * 2 + 1
  const sy = p.cell.y * 2 + 1

  if (sy > H + 2 || abs(sx) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const Y = eyeY(H)
  const h = sy - Y
  const dx = sx / F
  const dy = (h + 0.01) / F
  const top = BASE - Y + TALL
  const hit = reach.at(p.cell)
  const lit = shade.at(p.cell)
  const t = hit.x
  const mat = hit.y
  const way = hit.z
  let c = vec3(0)
  let close = 0

  if (mat > 0.5) {
    const x = dx * t
    const y = dy * t
    const z = t
    const m = abs(x) - AXIS
    const u = x < 0 ? x + AXIS : x - AXIS
    const v = y - (BASE - Y)
    const face3 = faceOf(mat, way, u, v)
    const nx = face3.x
    const ny = face3.y
    const nz = face3.z
    const gu = floor((abs(nx) > 0.5 ? z : x) / 2)
    const gv = floor((abs(ny) > 0.5 ? z : y) / 2)
    const worn = noise(gu / 13, gv / 11, 51) * 0.6 + noise(gu / 4, gv / 4, 52) * 0.4
    let alb = vec3(0.2, 0.22, 0.225)
    let occl = 1
    let glow = vec3(0)

    if (mat < 1.5) {
      const rust = smoothstep(0.6, 0.76, noise(gu / 9, gv / 21, 53) * 0.7 + noise(gu / 3, gv / 3, 54) * 0.3)
      alb = mix(vec3(vec3(0.2, 0.225, 0.22) * (0.65 + 0.7 * worn)), vec3(0.17, 0.06, 0.035), rust * 0.75)
      occl = z > 500 && abs(m) < 85 && v > -3 && v < TALL + 4 ? 0.22 : 1
    } else if (mat < 2.5) {
      const weep = smoothstep(0.62, 0.8, noise(gu / 5, gv / 40, 60) * 0.7 + noise(gu / 3, gv / 3, 54) * 0.3)
      alb = mix(vec3(vec3(0.14, 0.155, 0.15) * (0.5 + 0.9 * worn)), vec3(0.13, 0.045, 0.03), weep * 0.8)
      // табличка на дверцятах
      const du = z - 444
      const dv = v - 142

      if (abs(du) < 22 && abs(dv) < 17) {
        alb = abs(du) > 19 || abs(dv) > 14 ? vec3(0.03) : mod(du + dv + 60, 13) < 6.5 && dv < 3 ? vec3(0.04) : dv < 3 ? vec3(0.42, 0.03, 0.02) : vec3(0.36, 0.33, 0.26)
      }
    } else if (mat < 3.5) {
      alb = vec3(vec3(0.25, 0.245, 0.23) * (0.45 + 0.9 * worn - (mod(gu, 40) < 1 ? 0.2 : 0)))
      alb = ny > 0.5 ? mix(alb, vec3(0.6, 0.64, 0.66), smoothstep(0.4, 0.55, noise(gu / 12, gv / 9, 55))) : alb
    } else if (mat < 4.5) {
      alb = vec3(vec3(0.58, 0.66, 0.76) * (0.62 + 0.55 * worn))
    } else if (mat < 5.5) {
      alb = vec3(vec3(0.09, 0.1, 0.105) * (0.6 + worn))
      alb = ny > 0.5 ? mix(alb, vec3(0.6, 0.64, 0.66), step2(noise(gu / 5, gv / 7, 56) - 0.42)) : alb
    } else if (mat < 6.5) {
      alb = vec3(0.1, 0.11, 0.115)

      if (ny < -0.5) {
        glow = abs(m) < 17 && z > 434 && z < 464 ? vec3(0.86, 0.96, 1) : vec3(0.2, 0.24, 0.26)
      }
    } else if (mat < 7.2) {
      // лице ручки: рифлений край, заглибина
      const kx = u + 45
      const ky = v - 35
      const e = length(vec2(kx, ky))
      const a = atan(ky, kx)
      alb = e > 22 ? vec3(vec3(0.2, 0.19, 0.17) * (mod(a * 7.64, 2) < 1 ? 1.25 : 0.55)) : e > 19.5 ? vec3(0.34, 0.31, 0.25) : e > 18 ? vec3(0.02) : vec3(vec3(0.12, 0.115, 0.105) * (0.8 + 0.4 * worn))
    } else if (mat < 7.8) {
      alb = vec3(vec3(0.19, 0.18, 0.16) * (mod(atan(v - 35, u + 45) * 7.64, 2) < 1 ? 1.2 : 0.5))
    } else if (mat < 8.5) {
      alb = vec3(vec3(0.17, 0.18, 0.182) * (0.62 + 0.75 * worn))
      const edge = min(78 - abs(u), min(v, TALL - v))
      occl = nz < -0.5 && z > F - 1 ? smoothstep(-3, 14, edge) * 0.55 + 0.45 : 1

      if (nz < -0.5 && z > F - 1) {
        if (edge < 6 && edge > 3 && abs(abs(u) - 73) < 1.6 && (abs(v - 4) < 1.6 || abs(v - TALL + 4) < 1.6)) {
          alb = vec3(0.45, 0.43, 0.38)
        }

        if (x > 0) {
          // під екраном: решітка гучномовця й табличка
          alb = u < -4 && u > -70 && v > 14 && v < 50 && mod(v, 6) < 3 ? vec3(0.012) : alb
          alb = u > 8 && u < 70 && v > 42 && v < 46 ? vec3(0.4, 0.05, 0.035) : alb
        } else if (abs(u + 45) < 34 && abs(v - 35) < 33) {
          // поділки навколо ручки
          const kx = u + 45
          const ky = v - 35
          const e = length(vec2(kx, ky))
          alb = e > 28.5 && e < 32.5 && mod(atan(ky, kx) + 0.05, 0.3142) < 0.09 && ky > -20 ? vec3(0.62, 0.58, 0.47) : alb
        }
        alb = mod(gu * 7 + gv * 3, 41) < 1 && worn > 0.5 ? vec3(alb * 1.7) : alb
      }
    } else if (mat < 9.5) {
      alb = vec3(vec3(0.5, 0.49, 0.43) * (0.8 + 0.35 * worn))
    } else if (mat < 10.5) {
      alb = vec3(0.62, 0.05, 0.03)
      glow = nz < -0.5 ? vec3(0.42, 0.02, 0.012) : vec3(0.05, 0, 0)
    } else if (mat < 11.5) {
      // майданчик: плити під снігом, протоптана стежка
      const pg = fbm(x / 120, z / 60, 57) + (abs(x) < 120 ? -0.14 : 0.1) + 0.1 * noise(gu / 3, gv / 3, 58)
      const seam = mod(x + 1040, 160) < 4 || mod(z, 120) < 5
      alb = vec3(vec3(0.17, 0.17, 0.165) * (0.6 + 0.6 * worn) * (seam ? 0.4 : 1))
      alb = mix(alb, vec3(0.62, 0.66, 0.69), smoothstep(0.44, 0.54, pg))
      occl = 0.35 + 0.65 * smoothstep(0, 46, max(abs(m) - 104, max(474 - z, z - 624)))
      // кабелі від шаф до мосту
      const kx = abs(x) - 190 - 14 * sin(z / 41)

      if (z < 620 && (abs(kx) < 4 || abs(kx + 13 + 6 * sin(z / 23)) < 3)) {
        alb = vec3(0.025)
      }
    } else if (mat < 12.5) {
      // настил: сталеві поперечки, сніг лишився по краях
      const isGap = mod(z, 46) < 9
      const pg = abs(x) / 200 + (noise(x / 26, z / 60, 59) - 0.5) * 0.9
      alb = isGap ? vec3(0.02) : vec3(vec3(0.14, 0.145, 0.145) * (0.6 + 0.7 * worn))
      alb = mix(alb, vec3(0.5, 0.54, 0.57), smoothstep(0.62, 0.78, pg) * (isGap ? 0.25 : 1))
    } else {
      alb = vec3(0.12, 0.13, 0.135)
    }

    const isFace = mat > 7.8 && mat < 8.5 && nz < -0.5 && z > F - 1
    const isGlass = isFace && (x < 0 ? glassy(u, v) > 0.5 : v > 62 && v < 282)

    if (isGlass) {
      return vec4(0.03, 0.036, 0.042, 0.96)
    }
    // світло: холодне небо, жар обрію зі спини й дві лампи з тінями
    let lum = vec3(vec3(0.036, 0.052, 0.072) * ((0.62 + 0.5 * ny) * occl))
    lum = vec3(lum + vec3(0.03, 0.04, 0.05) * (max(0, ny * 0.35 + nz * 0.9) * occl))

    // дві лампи вгорі, під ними слабке світло самих приладів на ручку й кнопки
    for (let i = 0; i < 4; i++) {
      const isLamp = i < 1.5
      const lx = (mod(i, 2) * 2 - 1) * AXIS - x + (isLamp ? 0 : 34)
      const ly = (isLamp ? top + 45 : BASE - Y + 104) - y
      const lz = (isLamp ? 446 : 448) - z
      const d = length(vec3(lx, ly, lz))
      const face = (nx * lx + ny * ly + nz * lz) / d

      if (face > 0 && d < (isLamp ? 900 : 170)) {
        const got = i < 0.5 ? lit.x : i < 1.5 ? lit.y : i < 2.5 ? lit.z : lit.w

        if (got > 0.5) {
          const cone = smoothstep(-0.05, 0.25, ly / d)
          lum = isLamp
            ? vec3(lum + vec3(0.98, 1.1, 1.16) * (face * cone / (0.62 + d * d / 15000)))
            : vec3(lum + (i < 2.5 ? vec3(0.72, 0.66, 0.56) : vec3(0.36, 0.46, 0.44)) * (face * smoothstep(170, 60, d)))
        }
      }
    }
    c = vec3(alb * lum * 1.7 + glow)
    // яскраве біліє, а не жовтіє
    const hot = max(0, c.y - 0.34)
    c = mix(c, vec3(0.62 + hot * 0.25), clamp(hot * 1.1, 0, 0.55))
    c = vec3(sqrt(c.x), sqrt(c.y), sqrt(c.z))
    close = 1

    if (t > 640) {
      // міст тоне в тумані
      const f = smoothstep(500, 3400, t)
      c = mix(c, mistAt(sx, h), f * 0.86)
      close = 0.9 - f * 0.5
    }

    return vec4(c, close)
  }

  return isle.at(p.cell)
})

// Туман на грубій сітці.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    noise((x - time * 7) / 120, (y + time) / 34, 110) * 0.6 + noise((x - time * 11) / 47, y / 15, 111) * 0.4,
    noise((x + time * 9) / 170, y / 30, 140) * 0.6 + noise((x + time * 14) / 62, y / 12, 141) * 0.4,
    noise((x - time * 26) / 66, (y - x * 0.1) / 12, 150),
    1,
  )
})


// Перший рядок ловить числа мода: поки вони пливуть до нового значення, показання лишаються старі.
// Другий рядок рухає стрілки й котушки: вони доганяють показання плавно, без стрибків.
const raw = (i: number): number =>
  i < 3.5 ? (i < 1.5 ? (i < 0.5 ? told.a : told.b) : i < 2.5 ? told.c : told.d) : i < 5.5 ? (i < 4.5 ? told.e : told.f) : i < 6.5 ? told.g : told.h

const spin: Buffer = buffer({ size: [9, 2], float: 32 }, p => {
  const i = p.cell.x
  const was = spin.at(p.cell)
  const isNew = was.w < 0.5 || still > 0.5
  const step = min(dt, 0.1)

  if (p.cell.y < 1 && i >= 8) {
    // станція: чекати, поки числа зовсім застигнуть, задовго для ручки, а крок між станціями великий
    const high = raw(6)
    const low = raw(5)
    const isNear = isNew || abs(high - was.x) + abs(low - was.z) < 4

    return vec4(high, isNear ? floor((high + 0.5) / 256) + 4 * floor((low + 0.5) / 510) : was.y, low, 1)
  }

  if (p.cell.y < 1) {
    const now = raw(floor(i))
    const calm = isNew ? 1 : abs(now - was.x) < 0.02 ? was.z + step : 0

    return vec4(now, calm > 0.1 ? floor(now + 0.5) : was.y, min(calm, 9), 1)
  }
  const got = (k: number): number => (isNew ? floor(raw(k) + 0.5) : spin.at(vec2(k, 0)).y)

  if (i >= 8) {
    // стрілка приймача пливе до хвилі станції; коли музики немає, стоїть, де стояла
    const n = isNew ? floor((raw(6) + 0.5) / 256) + 4 * floor((raw(5) + 0.5) / 510) : spin.at(vec2(8, 0)).y
    const goal = n < 0.5 ? (isNew ? 68 : was.x) : 37 + 31 * n

    return vec4(isNew ? goal : was.x + (goal - was.x) * min(1, step * 8), 0, 0, 1)
  }

  if (i >= 7) {
    // час на карті орбіт: поки Claude працює, супутники поспішають
    return vec4(isNew ? 20 : was.x + step * (1 + spin.at(vec2(5, 1)).x * 1.8), 0, 0, 1)
  }

  if (i >= 6) {
    // зсув середини чату від середини вікна. Ширину своєї панелі праворуч мод врахував сам.
    // Якщо ж бракує понад 340 точок, це чужа панель праворуч: бокове меню таким широким не буває
    const seat = mod(got(0), 2) + 2 * mod(got(4), 2) + 4 * mod(got(7), 2) + 8 * mod(got(6), 2) + 16 * mod(got(5), 5)
    const calm = min(min(spin.at(vec2(0, 0)).z, spin.at(vec2(4, 0)).z), min(spin.at(vec2(7, 0)).z, min(spin.at(vec2(6, 0)).z, spin.at(vec2(5, 0)).z)))
    const free = mod(size.x / 2 - seat * 8 + 300, 632) - 300
    const goal = seat > 78.5 || abs(free) < 10 ? 0 : free < 170 ? free : -free
    const next = isNew || calm > 0.15 ? goal : was.x

    return vec4(next, abs(next - was.x) > 0.5 ? 0 : min(was.y + step, 9), 0, 1)
  }

  if (i >= 4 && i < 5) {
    return vec4(isNew ? 0.5 : mod(was.x + step * (0.35 + spin.at(vec2(5, 1)).x * 1.5), 6.28318), 0, 0, 1)
  }
  const goal = i < 1 ? mod(got(2), 101) : i < 2 ? mod(got(3), 101) : i < 3 ? mod(floor(got(4) / 2), 51) * 2 : i < 4 ? floor(got(4) / 102) / 9 : mod(floor(got(0) / 120), 2)

  return vec4(isNew ? goal : was.x + (goal - was.x) * min(1, step * 3), 0, 0, 1)
})

// Показання: номер числа мода; і плавні: 0 п'ять годин, 1 тиждень, 2 розмова, 3 фокус, 4 кут котушок, 5 чи працює, 6 зсув чату, 7 час на орбітах, 8 частота приймача.
const held = (i: number): number => floor(spin.at(vec2(i, 0)).y + 0.5)
const soft = (i: number): number => spin.at(vec2(i, 1)).x
// Станція приймача: 0 — музику вимкнено, далі 1–6. Її хвиля — 68, 99, 130, 161, 192 і 223 кілогерци.
const station = (): number => spin.at(vec2(8, 0)).y

// Сегменти цифр: a верх, далі за годинниковою стрілкою, g посередині.
const SEGS = table([0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f], 'int')

// Цифра приймача 20 на 40 з нахилом: 2 світиться, 1 погаслий сегмент, 0 скло; u, v від середини.
const figure = (n: number, u0: number, v: number): number => {
  const u = u0 - v * 0.09
  const on = (k: number): number => 1 + signed(int((SEGS.at(n) >> int(k)) & 1))
  const flat = (at: number): boolean => abs(v - at) + max(0, abs(u) - 6) < 2.6 && abs(u) < 8.4
  const post = (at: number): boolean => abs(u - (v > 0 ? 9.5 : 9.5) * at) + max(0, abs(abs(v) - 10) - 6.4) < 2.6 && abs(v) > 1.6

  if (flat(19.5)) {
    return on(0)
  }

  if (flat(-19.5)) {
    return on(3)
  }

  if (flat(0)) {
    return on(6)
  }

  if (post(1)) {
    return on(v > 0 ? 1 : 2)
  }

  return post(-1) ? on(v > 0 ? 5 : 4) : 0
}

// Крок решітки 4 на 4: без нього стишені кольори лягли б смугами.
const bayer = (x: number, y: number): number => {
  const a = mod(x, 2)
  const b = mod(y, 2)
  const c = mod(floor(x / 2), 2)
  const d = mod(floor(y / 2), 2)
  const small = abs(a - b) * 2 + b
  const large = abs(c - d) * 2 + d

  return (small * 4 + large + 0.5) / 16
}

const live: Buffer = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const was = live.at(p.cell)

  // двадцять чотири рази за секунду: поміж ними кадр стоїть
  if (was.a > 0.5 && still < 0.5 && spin.at(vec2(6, 1)).y > 0.3 && floor(time * 24) - floor((time - dt) * 24) < 0.5) {
    return was
  }
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  // великі точки світу: дві на дві точки показань
  const bx = floor(x / 2)
  const by = floor(y / 2)
  const sx = bx * 2 + 1
  const Y = eyeY(H)
  const h = by * 2 + 1 - Y
  const pic = scene.at(vec2(bx + 512, by))
  const isLeft = x < 0
  const u = isLeft ? x + AXIS : x - AXIS
  const v = y - BASE
  const busy = soft(5)
  const lang = mod(floor(held(0) / 240), 2)
  let c = pic.rgb

  const says = (n: number, at: number, up: number): boolean => up >= 0 && up < 7 && at >= 0 && at < 128 && words.at(vec2(at, (n * 2 + lang) * 8 + up)).x > 0.5
  const digit = (d: number, at: number, up: number, s: number): boolean => {
    const cu = floor(at / s)

    return d >= 0 && cu >= 0 && cu < 5 && says(0, cu + d * 6, floor(up / s))
  }
  if (isLeft && pic.a > 0.99 && says(1, u + 70, v - 278)) {
    return vec4(0.5, 0.55, 0.57, 1)
  }
  const bone = vec3(0.86, 0.84, 0.74)
  const pale = vec3(0.5, 0.53, 0.5)
  const red = vec3(1, 0.27, 0.18)

  // цифри станцій на кнопках: лице кнопки ближче за корпус, тому стоїть трохи ширше
  const capx = floor((x * (F - 10)) / F + AXIS + 2.5) - 11
  const capy = floor(((y - Y) * (F - 10)) / F + Y - BASE + 3.5) - 20
  const cap = floor((capx + 13) / 27)
  const line = floor((capy + 13) / 27)

  if (isLeft && pic.a > 0.99 && cap >= 0 && cap < 3 && line >= 0 && line < 2) {
    const n = cap + 1 + (1 - line) * 3
    const isLit = n === station()
    const qx = capx - cap * 27
    const qy = capy - line * 27

    if (digit(n, qx + 3, qy + 4, 2)) {
      return vec4(isLit ? vec3(1, 0.86, 0.62) : vec3(0.05, 0.035, 0.02), 1)
    }

    // клавіша станції, що грає, світиться зсередини
    if (isLit && abs(qx) < 11.5 && abs(qy) < 11.5) {
      return vec4(vec3(vec3(0.62, 0.07, 0.04) + vec3(0.36, 0.13, 0.07) / (1 + (qx * qx + qy * qy) * 0.02)), 1)
    }
  }
  // риска на ручці вказує на хвилю
  const kx = (x * (F - 20)) / F + AXIS + 45
  const ky = ((y - Y) * (F - 20)) / F + Y - BASE - 35

  if (isLeft && abs(kx) < 18 && abs(ky) < 18) {
    const a = (soft(8) - 150) * 0.0234375
    const ahead = kx * sin(a) + ky * cos(a)

    if (ahead > 6 && ahead < 18 && abs(kx * cos(a) - ky * sin(a)) < 1.7) {
      return vec4(0.8, 0.76, 0.62, 1)
    }
  }

  if (pic.a < 0.95 || pic.a > 0.97) {
    // ---------- світ ----------
    const air = haze.sample(vec2((floor(p.cell.x / 2) * 2 + 1) / W, (by * 2 + 1) / H))
    const open = 1 - smoothstep(0.45, 0.98, pic.a)

    if (open > 0.01) {
      // туман здіймається з прірви й пливе між скелями
      const deep = smoothstep(64, -70, h + (air.r - 0.5) * 130)
      const veil = clamp(deep * (0.2 + air.r * 0.95) - 0.05, 0, 0.94) * open
      const warm = smoothstep(420, 0, abs(sx)) * smoothstep(-120, 60, h)
      c = mix(c, mix(vec3(0.27, 0.335, 0.385), vec3(0.43, 0.5, 0.545), warm * 0.8), veil)
      c = mix(c, vec3(0.2, 0.235, 0.27), smoothstep(0.4, 0.85, air.g) * 0.62 * open * smoothstep(-20, 90, h) * smoothstep(290, 90, h))

      // прожектор із вежі під куполом поволі обходить прірву
      const turn = time * 0.16
      const reach = sin(turn)
      const dirx = reach * 0.98
      const diry = 0.12 + 0.14 * cos(turn * 1.7)
      const qx = sx - 238
      const qy = h - 126
      const l = sqrt(dirx * dirx + diry * diry)
      const along = (qx * dirx + qy * diry) / l
      const off = abs(qx * diry - qy * dirx) / l
      const face = 0.55 + 0.45 * smoothstep(-0.3, 1, cos(turn))

      if (along > 0) {
        const wide = 4 + along * 0.105
        const ray = smoothstep(wide, wide * 0.25, off) * smoothstep(720, 0, along) * l
        c = vec3(c + vec3(0.38, 0.46, 0.5) * (ray * face * open * (0.4 + 0.85 * air.r) * 1.2))
      }
      const eye = length(vec2(qx, qy))
      c = vec3(c + vec3(0.75, 0.88, 0.95) * (open * 26 / (26 + eye * eye) * (0.5 + face)))
    }

    // червоні вогні щогли й воріт дихають по черзі
    for (let i = 0; i < 4; i++) {
      // четвертий горить над воротами
      const e = i < 3 ? length(vec2(sx + 331, h - 232 + i * 52)) : length(vec2(abs(sx) - 70, h - 112)) * 1.5

      if (e < 46 && pic.a < 0.5) {
        const beat = smoothstep(0.35, 1, 0.5 + 0.5 * sin(time * 1.5 - i * 0.9))
        const f = 1 - e / 46
        c = vec3(c + vec3(0.8, 0.09, 0.05) * (f * f * f * (0.2 + 0.7 * beat)))
        c = e < 3 ? mix(vec3(0.42, 0.06, 0.04), vec3(1, 0.42, 0.28), beat) : c
      }
    }

    // ліхтарі на поруччі ведуть до воріт і тонуть у тумані
    for (let i = 0; i < 6; i++) {
      const z = 1020 + i * 380
      const e = length(vec2(abs(sx) - 206 * F / z, h - (133 - Y) * F / z)) * (z / 1400 + 0.35)

      if (e < 40 && pic.a < 0.95) {
        const f = 1 - e / 40
        c = vec3(c + vec3(0.6, 0.33, 0.12) * (f * f * f * 0.62))
        c = e < 2 ? vec3(1, 0.82, 0.48) : c
      }
    }

    // світло ламп у морозному повітрі й сніг у ньому
    const lu = abs(abs(sx) - AXIS)
    const drop = BASE + TALL + 62 - (by * 2 + 1)
    const cone = drop > 0 ? smoothstep(34 + drop * 0.62, 8 + drop * 0.3, lu) * smoothstep(330, 0, drop) : 0
    c = vec3(c + vec3(0.13, 0.165, 0.185) * (cone * (0.2 + 0.62 * air.b)))
    const halo = length(vec2(lu * 0.6, drop - 4))
    c = vec3(c + vec3(0.2, 0.25, 0.28) * (260 / (260 + halo * halo) * 0.62))

    for (let n = 0; n < 7; n++) {
      const span = 10 + n * 6
      const qx = bx + time * (4 + n * 4) + sin(time * 0.5 + n * 1.7) * 3
      const qy = by + time * (7 + n * 5)
      const a = floor(qx / span)
      const b = floor(qy / span)
      const su = floor(qx - a * span - 1 - hash(a, b, 180 + n) * (span - 4))
      const sv = floor(qy - b * span - 1 - hash(a, b, 190 + n) * (span - 4))

      if (su >= 0 && su < (n > 3 ? 2 : 1) && sv >= 0 && sv < (n > 3 ? 2 : 1) && (n > 3 || pic.a < 0.99)) {
        const calm = 1 - 0.6 * smoothstep(200, 170, abs(sx))
        c = mix(c, mix(vec3(0.6, 0.67, 0.72), vec3(0.86, 0.95, 1), clamp(cone * 1.4, 0, 1)), min(1, 0.3 + n * 0.08 + cone * 0.4) * calm)
      }
    }

    // екран і годинник підсвічують шафи зсередини
    if (pic.a > 0.99 && abs(u) < 100) {
      const e = max(0, rbox(u, isLeft ? v - 247 : v - 172, 72, isLeft ? 28 : 110, 2))
      const glow = 1 / (1 + e * e * 0.02)
      c = vec3(c + (isLeft ? vec3(0.24, 0.02, 0.014) : vec3(0.03, 0.055, 0.06)) * (glow * (0.8 + 0.4 * busy)))
    }

    // темні краї, плівкове зерно, мало кольорів і видима решітка
    const mid = length(vec2((p.uv.x - 0.5) * 1.62, (p.uv.y - 0.5) * 1.1))
    c = vec3(c * (1 - 0.72 * smoothstep(0.4, 1.02, mid)))
    // посередині лежить чат: там трохи тихіше
    c = vec3(c * (1 - 0.3 * smoothstep(215, 150, abs(sx))))
    const grain = hash(bx, by, floor(mod(time * 8, 64))) - 0.5
    c = vec3(c + vec3(grain * 0.012))
    const step = bayer(bx + 1024, by) 
    c = vec3(floor(clamp(c.x, 0, 1) * 23 + step) / 23, floor(clamp(c.y, 0, 1) * 23 + step) / 23, floor(clamp(c.z, 0, 1) * 23 + step) / 23)

    return vec4(clamp(c, 0, 1), 1)
  }

  // ---------- показання ----------
  let ink = vec3(0)
  let isInk = false
  const pen = (tone: vec3) => {
    ink = tone
    isInk = true
  }

  if (isLeft) {
    const pane = glassy(u, v)
    // стрілка стоїть на станції й ледь тремтить: поділка — 50 кілогерців
    const tune = station()
    const hunt = (soft(8) - 150) * 0.5 + 12 + 0.5 * sin(time * 1.9)

    if (pane < 1.5) {
      const hour = mod(held(1), 24)
      const minute = mod(floor(held(0) / 2), 60)
      const n = u < -33 ? 0 : u < 0 ? 1 : u < 36 ? 2 : 3
      const mid = n < 0.5 ? -52 : n < 1.5 ? -19 : n < 2.5 ? 19 : 52
      const d = n < 0.5 ? floor(hour / 10) : n < 1.5 ? mod(hour, 10) : n < 2.5 ? floor(minute / 10) : mod(minute, 10)
      const w = v - 247
      const lit = figure(d, u - mid, w)
      const isDot = abs(abs(w) - 8) < 2.1 && abs(u - w * 0.09) < 2.1
      const glow = 1 / (1 + (abs(w) + max(0, abs(u) - 60)) * 0.05)
      c = lit > 1.5 ? vec3(red * (1 + 0.02 * sin(time * 2.1)))
        : lit > 0.5 ? vec3(0.15, 0.028, 0.024)
          : isDot ? mix(vec3(0.3, 0.05, 0.04), red, 0.5 + 0.5 * sin(time * 3.1416))
            : vec3(vec3(0.13, 0.016, 0.013) * glow)
      c = mod(y, 2) < 1 ? vec3(c * 0.88) : c
    } else if (pane < 2.5) {
      // спектр: угорі живі стовпчики, нижче їхній слід пливе донизу
      const w = 209 - v
      const bin = floor((u + 72) / 3)
      const gap = mod(u + 72, 3) < 2
      const at = bin / 48
      const lane = (seat: number, wide: number): number => max(0, 1 - abs(at - seat) / wide)
      const power = (row: number): number => {
        const hum = 0.08 + 0.34 * noise(bin / 1.4, row / 2.2, 91)
        const keyed = hash(floor(row / 5), 4, 92) > 0.35 ? 1 : 0.12
        const talk = busy * (lane(0.58, 0.1) * (0.5 + 0.5 * hash(bin, floor(row / 2), 93)) * keyed + lane(0.36, 0.04) * 0.7)
        const music = lane(0.58, 0.07) * (0.35 + 0.45 * noise(bin, row / 3, 95))

        return hum * (0.5 + 0.7 * noise(bin / 5, row / 16, 94)) + lane(0.2, 0.025) * 0.5 + lane(0.83, 0.03) * 0.34 * keyed + max(music, talk)
      }
      const now = floor(time * 9)
      c = vec3(0.02, 0.026, 0.032)

      if (w < 27) {
        const lift = mix(power(-now), power(-now - 1), 1 - (time * 9 - now)) * 26
        const heat = clamp((26 - w) / 22, 0, 1)
        c = 26 - w < lift && gap ? mix(vec3(0.36, 0.41, 0.42), vec3(1, 0.36, 0.2), smoothstep(0.35, 0.75, heat)) : mod(w, 7) < 1 ? vec3(0.055, 0.066, 0.075) : c
      } else if (w > 28) {
        const s = power(floor((w - 29) / 2) - now)
        const cool = mix(vec3(0.014, 0.022, 0.03), vec3(0.42, 0.45, 0.42), smoothstep(0.08, 0.62, s))
        c = vec3(mix(cool, vec3(1, 0.5, 0.28), smoothstep(0.55, 1, s)) * (1 - (w - 28) / 62))
      } else {
        c = vec3(0.3, 0.09, 0.07)
      }
      c = abs(u - hunt) < 0.6 && mod(w, 4) < 2 ? mix(c, red, 0.55) : c
    } else if (pane < 3.5) {
      // шкала під теплою лампочкою
      const w = v - 67
      const lamp = 1 - 0.55 * smoothstep(10, 82, abs(u - hunt))
      c = vec3(vec3(0.74, 0.58, 0.33) * (lamp * (0.92 - abs(w - 11) * 0.03)))
      const t = mod(u + 88, 25)
      const s = mod(u + 88, 5)

      if (w > 13 && t < 1 || w > 17 && s < 1 || abs(w - 11) < 0.6) {
        c = vec3(0.1, 0.065, 0.03)
      } else if (says(4, u + 69, w - 3)) {
        c = vec3(0.13, 0.05, 0.02)
      } else if (digit(1, u - 4, w - 3, 1) || digit(5, u - 10, w - 3, 1) || digit(0, u - 16, w - 3, 1) || digit(2, u - 54, w - 3, 1) || digit(5, u - 60, w - 3, 1) || digit(0, u - 66, w - 3, 1)) {
        c = vec3(0.13, 0.05, 0.02)
      }
      c = abs(u - hunt) < 1.1 ? vec3(0.9, 0.1, 0.05) : u - hunt > 0 && u - hunt < 4 ? vec3(c * 0.68) : c
    } else {
      // частота, рядок «зараз грає» й рівень сигналу
      const w = v - 99
      const at = u + 68
      const khz = floor(soft(8) + 0.5)
      const level = tune < 0.5 ? 0 : 3 + 6 * (0.5 + 0.5 * sin(time * 1.3)) * (0.6 + 0.4 * sin(time * 2.3)) + busy * 3
      c = vec3(0.034, 0.022, 0.016)

      if (tune > 0.5 && (digit(khz > 99.5 ? floor(khz / 100) : -1, at, w - 18, 2) || digit(mod(floor(khz / 10), 10), at - 12, w - 18, 2) || digit(mod(khz, 10), at - 24, w - 18, 2) || digit(0, at - 41, w - 18, 2) || at >= 36 && at < 38 && w >= 18 && w < 20)) {
        pen(vec3(1, 0.66, 0.26))
      } else if (says(22, at - 54, w - 18)) {
        pen(vec3(0.62, 0.42, 0.2))
      } else if (tune > 0.5 && says(3, at - 84, w - 25)) {
        pen(red)
      } else if (at >= 84 && at < 136 && w >= 18 && w < 22 && mod(at, 4) < 3) {
        pen(floor((at - 84) / 4) < level ? vec3(1, 0.66, 0.26) : vec3(0.17, 0.1, 0.05))
      } else if (says(26 + tune, at, w - 4)) {
        pen(vec3(0.95, 0.78, 0.5))
      } else if (tune > 0.5 && at >= 104 && at < 134 && mod(at, 3) < 2 && w >= 4 && w < 5 + 6 * abs(sin(time * 1.7 + floor(at / 3) * 1.9)) * (0.5 + 0.5 * hash(floor(at / 3), 1, 97))) {
        pen(vec3(0.6, 0.42, 0.22))
      } else if (abs(w - 14) < 0.6 && at >= 0 && at < 136) {
        pen(vec3(0.2, 0.12, 0.06))
      }
      c = isInk ? ink : c
    }
    // скло: косий відблиск лампи
    const shine = u + v * 0.6

    return vec4(vec3(c + vec3(0.03, 0.022, 0.012) * (mod(shine, 170) < 22 ? 1 : 0)), 1)
  }

  // монітор: s рахує рядки згори
  const s = 279 - v
  const at = u + 67
  const far = length(vec2((u - 3) / 78, (s - 109) / 116))
  const beam = mod(s + time * 22, 300)
  c = mix(vec3(0.062, 0.088, 0.088), vec3(0.018, 0.028, 0.03), smoothstep(0.15, 1.15, far))
  c = beam < 40 ? vec3(c + vec3(0.018, 0.024, 0.022) * (1 - beam / 40)) : c

  if (s < 18) {
    if (says(19, at, 12 - s)) {
      pen(pale)
    } else if (s === 16 && at >= 0 && at < 140) {
      pen(vec3(pale * 0.6))
    } else if (at > 132 && at < 138 && s > 6 && s < 12) {
      pen(mix(vec3(0.2, 0.06, 0.05), red, 0.5 + 0.5 * sin(time * 1.6)))
    }
  } else if (s < 40) {
    // стан: приймає чи мовчить
    const w = s - 29
    const isIn = at >= 0 && at < 140 && abs(w) < 9
    const isEdge = isIn && (at < 1 || at > 138 || abs(w) > 7.5)
    const m = abs(at - 69.5)
    const swing = busy > 0.5 ? 1 + 5 * abs(sin(time * 2.6 + floor(at / 3) * 1.3)) * (0.5 + 0.5 * hash(floor(at / 3), 1, 96)) : 0.6

    if (isIn) {
      c = mix(c, vec3(0.8, 0.15, 0.09), busy * 0.95)
    }

    if (says(busy > 0.5 ? 5 : 6, at - 6, 3 - w)) {
      pen(mix(bone, vec3(0.08, 0.02, 0.015), busy))
    } else if (m > 38 && m < 64 && abs(w) < swing && mod(at, 3) < 2) {
      pen(mix(vec3(pale * 0.7), vec3(0.2, 0.03, 0.02), busy))
    } else if (isEdge) {
      pen(mix(vec3(pale * 0.7), red, busy))
    }
  } else if (s < 142) {
    // три міри: п'ять годин, тиждень, розмова
    const n = floor((s - 45) / 33)
    const w = s - 45 - n * 33
    const box = held(2 + min(max(n, 0), 1))
    const away = n < 1.5 ? floor(box / 101) : 0
    const isKnown = away < 9.5
    const share = n > 1.5 ? mod(floor(held(4) / 2), 51) * 2 : isKnown ? mod(box, 101) : 0
    const isHot = share > 79.5
    const seat = floor((at - 94) / 12)
    const d = seat < 0.5 ? (share < 100 ? -1 : 1) : seat < 1.5 ? (share < 10 ? -1 : mod(floor(share / 10), 10)) : mod(share, 10)

    if (n >= 0) {
      if (says(7 + n, at, 7 - w)) {
        pen(bone)
      } else if (isKnown && seat >= 0 && seat < 3 && digit(d, at - 95 - seat * 12, 15 - w, 2)) {
        pen(isHot ? red : bone)
      } else if (isKnown && says(18, at - 135 + 64, 15 - w) && w > 8) {
        pen(pale)
      } else if (n < 1.5 && isKnown) {
        const edge = lang > 0.5 ? 58 : 68

        if (says(10, at, 17 - w) || says(11 + n, at - edge - (away < 0.5 ? 14 : 8), 17 - w)) {
          pen(vec3(pale * 0.85))
        } else if (away > 0.5 ? digit(away, at - edge, 17 - w, 1) : digit(11, at - edge, 17 - w, 1) || digit(1, at - edge - 6, 17 - w, 1)) {
          pen(red)
        }
      }

      if (w > 20.5 && w < 26.5 && at >= 0 && at < 140) {
        const done = soft(n) * 1.4
        const tick = mod(at, 4) < 3
        pen(at < done && tick ? (isHot ? red : at > done - 4 ? vec3(1, 0.5, 0.36) : bone) : tick && w > 22 && w < 25 ? vec3(pale * 0.38) : c)
      }
    }
  } else if (s < 146) {
    if (s === 145 && at >= 0 && at < 140) {
      pen(vec3(pale * 0.6))
    }
  } else {
    // робота, запити, токени, справи, фокус
    const n = floor((s - 149) / 13)
    const w = 8 - (s - 149 - n * 13)
    const hold = mod(floor(held(5) / 5), 102)
    const worked = hold < 60 ? hold * 5 : hold * 15 - 600
    const count = mod(floor(held(6) / 2), 128)
    const asked = count < 100 ? count : count * 10 - 900
    const code = floor(held(7) / 2) + 200
    const pair = floor(held(1) / 24)
    const total = floor((sqrt(8 * pair + 1.5) - 1) / 2)
    const did = pair - total * (total + 1) / 2
    const hours = floor(worked / 60)
    const rest = mod(worked, 60)
    const from = 139
    const figureAt = (d: number, place: number): boolean => digit(d, at - from + place * 6 - 1, w, 1)

    if (n < 5) {
      if (says(n < 0.5 ? 15 : n < 1.5 ? 20 : n < 2.5 ? 21 : n < 3.5 ? 13 : 14, at, w)) {
        pen(pale)
      } else if (n < 0.5) {
        if (figureAt(mod(rest, 10), 1) || figureAt(floor(rest / 10), 2) || digit(mod(hours, 10), at - from + 22, w, 1) || hours > 9.5 && digit(floor(hours / 10), at - from + 28, w, 1) || abs(at - from + 15) < 0.6 && (w === 2 || w === 4)) {
          pen(bone)
        }
      } else if (n < 1.5) {
        if (figureAt(mod(asked, 10), 1) || asked > 9.5 && figureAt(mod(floor(asked / 10), 10), 2) || asked > 99.5 && figureAt(floor(asked / 100), 3)) {
          pen(bone)
        }
      } else if (n < 2.5) {
        // 24, 240 тисяч, 2.4, 24, 240 мільйонів
        const e = floor(code / 100)
        const two = mod(code, 100)
        const isM = e > 3.5
        const zero = e === 3 || e === 6
        const back = at - from + (lang > 0.5 ? 9 : 21)

        if (says(isM ? 25 : 24, at - from + 128, w)) {
          pen(vec3(pale * 0.85))
        } else if (zero ? digit(0, back + 6, w, 1) || digit(mod(two, 10), back + 12, w, 1) || digit(floor(two / 10), back + 18, w, 1) : digit(mod(two, 10), back + 6, w, 1) || (two > 9.5 || e === 4) && digit(floor(two / 10), back + (e === 4 ? 14 : 12), w, 1) || e === 4 && back === -8 && w === 0) {
          pen(bone)
        }
      } else if (n < 3.5) {
        const j = floor((at - 50) / 9)

        if (figureAt(total, 1) || figureAt(10, 2) || figureAt(did, 3)) {
          pen(bone)
        } else if (j >= 0 && j < total && mod(at - 50, 9) < 6 && w >= 0 && w < 6) {
          const isRim = mod(at - 50, 9) < 1 || mod(at - 50, 9) > 4.5 || w < 1 || w > 4.5

          if (j < did || isRim) {
            pen(j < did ? red : pale)
          }
        }
      } else {
        const isRest = held(0) > 479.5

        if (held(4) < 101.5 || isRest) {
          if (says(isRest ? 17 : 16, at - 139 + 128, w)) {
            pen(isRest ? bone : vec3(pale * 0.85))
          }
        } else if (at >= 50 && at < 139 && w >= 1 && w < 6 && mod(at - 50, 10) < 8) {
          pen((at - 50) / 89 < soft(3) ? red : vec3(pale * 0.3))
        }
      }

      // крапки між назвою і числом
      if (!isInk && w === 0 && mod(at, 4) < 1 && at > 52 && at < 100 && n < 2.5) {
        pen(vec3(pale * 0.5))
      }
    }
  }
  c = isInk ? ink : c
  c = vec3(c * (mod(y, 2) < 1 ? 0.88 : 1.03) * (1 - 0.35 * smoothstep(0.85, 1.35, far)))

  return vec4(clamp(c, 0, 1), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [reach, shade, rocks, dusk, isle, scene, words, spin, haze, live, show] })
