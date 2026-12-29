import {
  type Buffer, abs, atan, buffer, clamp, composer, cos, dt, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size,
  smoothstep, sqrt, still, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Сигнал: радіостанція високо в горах, у холодному тумані. Чат стоїть у воротах, обабіч — два табло на стовпах.
// art: нерухома частина, рахується один раз; words: написи обома мовами; spin: отримані числа й плавні значення;
// haze: туман на грубій сітці; live: туман, промінь, сніг, вогні й табло. y росте вгору.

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


const fbm = (x: number, y: number, s: number): number => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.29 + noise(x * 4.3, y * 4.3, s + 2) * 0.16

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

// Написи на приладах: літери п'ять на сім (верхні п'ять рядків, решта з шириною) і самі слова, по п'ять літер у числі.
const TOP = table([
  0, 0xe8ceb9, 0x461084, 0xe88444, 0x1f11041, 0x232a5f, 0x1f87821, 0x6443d1, 0x1f08888, 0xe8c5d1, 0xe8c5e1, 0x1195314,
  0x11dd6b1, 0xc6018, 0x8888, 0x222208, 0xe8c210, 0x1f21084, 0xe8c7f1, 0x118c7f1, 0x1294a52, 0x1c42108, 0xf8c5e5, 0xf841c1,
  0xe8c631, 0x118e6b3, 0x1e8c7d0, 0x1f843d1, 0x118c6b5, 0x1e8c7d4, 0xe884c1, 0x1f8c631, 0x118ceb9, 0x1f843d0, 0x1f84210, 0x65294a,
  0x118c631, 0x15ab88e, 0x10843d1, 0x118c5e1, 0xa24675, 0x118c631, 0xe8c2f1, 0x15ad6b5, 0x1084210, 0x1e8c7d1, 0x4756b5, 0x118c5e1,
  0x1f843d0, 0x1c94631, 0x18c8888,
], 'int')
const LOW = table([
  0xc00, 0x162e, 0x148e, 0x151f, 0x162e, 0x1442, 0x162e, 0x162e, 0x1508, 0x162e, 0x144c, 0x1651,
  0x1631, 0xb00, 0x1600, 0x1082, 0x162e, 0x1484, 0x1631, 0x1631, 0x17e1, 0xd1c, 0x1531, 0x143e,
  0x162e, 0x1631, 0x1610, 0x163e, 0x16aa, 0x1651, 0x162e, 0x1631, 0x1631, 0x161f, 0x1610, 0x17f1,
  0x162e, 0x16b5, 0x163e, 0x1421, 0x1731, 0x1544, 0x162f, 0x16bf, 0x161f, 0x163e, 0x15c4, 0x162e,
  0x1610, 0x165c, 0x1663,
], 'int')
const SAID = table([
  0x61440c2, 0xb289207, 0x103ce34c, 0x61440c2, 0xb289207, 0x103ce34c, 0x15513491, 0x5d6, 0, 0x16493498, 0x699, 0,
  0x1265c65b, 0x13, 0, 0x31e65d, 0, 0, 0x128604df, 0x21, 0, 0x1b35979b, 0x612, 0,
  0x1488c652, 0x21, 0, 0x1a88c652, 0x18, 0, 0x24663047, 0x521, 0, 0x25654047, 0x61e, 0,
  0x22926852, 0x9d4, 0, 0x32289d, 0, 0, 0x124e8, 0, 0, 0x493511, 0, 0,
  0x19a616e0, 0xd, 0, 0x1689189e, 0xada5aa, 0, 0x4ec852, 0, 0, 0x1a8ad598, 0x891, 0,
  0x2e4db811, 0x21, 0, 0x183184d2, 0, 0, 0x11c0c66f, 0, 0, 0x18951671, 0, 0,
  0x2986e654, 0x226e2a01, 0x1f, 0x1289889e, 0x696058, 0, 0x24663, 0, 0, 0x14, 0, 0,
  0x524, 0, 0, 0x32, 0, 0, 0x137f04e0, 0, 0, 0xc4e27ae, 0, 0,
  0x6d6be2, 0, 0, 0x136ab598, 0x2d, 0, 0x33, 0, 0, 0x33, 0, 0,
], 'int')
// 0 — посередині, 1 — від лівого краю, 2 — до правого.
const SEAT = table([1, 1, 0, 0, 0, 1, 1, 1, 2, 2, 1, 1, 2, 1, 1, 1, 1, 1], 'int')

// Рядки з написами: у кожного два, українською й англійською.
const ROWS = 36
const words = buffer({ size: [128, 288], once: true, filter: 'nearest' }, p => {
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

// Де що стоїть: табло тримає вісь MID, рахуючи від краю чату.
const MID = 116
const WIDE = 86
const TALL = 156
const lowY = (H: number): number => floor(H * 0.2)

// Повітря: світле над обрієм, темне вгорі й по кутах.
const air = (x: number, y: number, H: number): vec3 => {
  const t = y / H
  const rise = smoothstep(-0.1, 0.42, t) * (1 - smoothstep(0.42, 1.12, t))
  const near = 1 - smoothstep(120, 560, abs(x + 70))
  const c = mix(vec3(0.115, 0.145, 0.172), vec3(0.5, 0.585, 0.645), rise * (0.5 + near * 0.5))

  return vec3(c * (0.9 + 0.22 * noise(x / 210 + 9, y / 130, 5)))
}

// Гранчаста куля: справжній опуклий багатогранник, грані якого дивляться в рівномірно розкидані боки.
const gem = (px: number, py: number, s: number): vec4 => {
  let front = 9
  let next = 9
  let back = -9
  let shade = 0

  for (let i = 0; i < 46; i++) {
    const h = 1 - (i + 0.5) / 23
    const q = sqrt(max(0, 1 - h * h))
    const a = i * 2.39996 + s + (hash(i, 1, 8) - 0.5) * 0.7
    const dx = cos(a) * q
    const dz = sin(a) * q
    const w = 1 - px * dx - py * h

    if (dz > 0.12) {
      const z = w / dz

      if (z < front) {
        next = front
        front = z
        shade = 0.44 + dx * -0.4 + h * 0.32 + dz * 0.1 + (hash(i, 4, 8) - 0.5) * 0.16
      } else if (z < next) {
        next = z
      }
    } else if (dz < -0.02) {
      back = max(back, w / dz)
    }
  }

  return vec4(front > back ? 1 : 0, shade, next - front, 0)
}

// Гори з великих трикутних граней: x — тон, y — чи всередині.
const crag = (x: number, y: number, s: number, step: number, low: number, high: number, climb: number): vec2 => {
  const i = floor(x / step)
  const f = x / step - i
  // climb — наскільки хребет здіймається до країв вікна; рахується у вершинах, тому схили лишаються прямими
  const at = (k: number): number => low + (high - low) * hash(k, 0, s) + climb * smoothstep(400, 640, abs(k * step))
  const top = mix(at(i), at(i + 1), f)

  if (y > top) {
    return vec2(0)
  }
  const gx = (x + (top - y) * 0.42) / step
  const gy = (top - y) / (step * 1.25)
  const a = floor(gx)
  const b = floor(gy)
  const isUp = gx - a + gy - b > 1 ? 1 : 0

  return vec2(0.25 + hash(a * 2 + isUp, b, s + 3) * 0.6 + isUp * 0.12, 1)
}

// Четвертий канал — близькість: 0 небо, 1 зовсім поруч. Далеке сильніше тоне в тумані.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(art.size.x / 2)
  const y = p.cell.y

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const isLeft = x < 0
  const o = abs(x) - HALF
  const fog = air(x, y, H)
  let c = fog
  let near = 0
  const paint = (tone: vec3, depth: number) => {
    c = mix(fog, tone, depth)
    near = depth
  }
  const ink = vec3(0.045, 0.055, 0.066)

  // бліда планета з кільцем, ледь видна крізь туман
  const px = x + HALF + 92
  const py = y - H * 0.79
  const d = length(vec2(px, py)) / 72
  const ru = px * 0.93 + py * 0.37
  const rv = (py * 0.93 - px * 0.37) * 4.6
  const ring = length(vec2(ru, rv)) / 72
  const isRing = ring > 1.32 && ring < 2.05 && abs(ring - 1.72) > 0.04

  if (d < 1) {
    const lamp = clamp(0.5 - px / 72 * 0.55 + py / 72 * 0.45, 0, 1)
    c = mix(c, vec3(0.74, 0.79, 0.81), (0.1 + 0.3 * lamp) * (0.9 + 0.1 * sin(rv * 0.09 + py * 0.16)))
  }

  if (isRing && (d > 1 || rv < 0)) {
    c = mix(c, vec3(0.8, 0.83, 0.84), 0.2 + 0.12 * noise1(ring * 24, 1, 35))
  }

  // хребти: що ближче, то темніше
  const far = crag(x + 40, y, 60, 118, H * 0.36, H * 0.6, 0)

  if (far.y > 0.5) {
    paint(vec3(vec3(0.16, 0.195, 0.225) * (0.6 + far.x * 0.8)), 0.24)
  }
  const wall = crag(x, y, 71, 92, H * 0.2, H * 0.36, H * 0.6)

  if (wall.y > 0.5) {
    paint(vec3(vec3(0.1, 0.125, 0.148) * (0.5 + wall.x)), 0.62)
  }

  const lit = (tone: number): vec3 => mix(vec3(0.07, 0.085, 0.1), vec3(0.37, 0.43, 0.47), tone)

  if (isLeft) {
    // ґратчаста вишка йде вгору за край неба
    const u = o - 176
    const w = 12 + (H - y) * 0.018
    const m = mod(y, 23) / 23
    const isLeg = abs(abs(u) - w) < 1.6
    const isLace = abs(u) < w && (mod(y, 23) < 1.3 || abs(u - w * (2 * m - 1)) < 0.8 || abs(u + w * (2 * m - 1)) < 0.8)

    if (y > H * 0.3 && (isLeg || isLace || abs(u + 0.5) < 0.6)) {
      paint(lit(isLeg && u < 0 ? 0.2 : 0.05), 0.72)
    }
    // майданчик і секторні антени
    const v = y - floor(H * 0.71)

    if (abs(v) < 2 && abs(u) < 27 || abs(v - 13) < 1 && abs(u) < 27 || v > 0 && v < 13 && mod(u + 27, 9) < 1 && abs(u) < 27) {
      paint(lit(0.08), 0.74)
    }

    if (abs(abs(u) - 24) < 3.5 && v > 16 && v < 46 || abs(u) < 27 && abs(v - 30) < 1) {
      paint(lit(u < 0 ? 0.4 : 0.16), 0.7)
    }
    // відтяжки
    const drop = H * 1.08 - y

    if (y > H * 0.3 && (abs(abs(u) - drop * 0.36) < 0.55 || abs(abs(u) - (drop - H * 0.36) * 0.44) < 0.55 && drop > H * 0.36)) {
      paint(ink, 0.42)
    }
    // тонкі щогли поодаль
    const a = o - 46
    const b = o - 62

    if (abs(a) < 0.8 && y < H * 0.68 || abs(b) < 0.8 && y < H * 0.6 || abs(o - 54) < 9 && abs(y - H * 0.55) < 0.8 || abs(a) < 6 && abs(y - H * 0.64) < 0.8) {
      paint(ink, 0.42)
    }
  } else {
    // гранчастий купол радара на вежі
    const R = min(94, H * 0.19)
    const gx = (o - 132) / R
    const gy = (y - H * 0.765) / R
    const v = H * 0.765 - y

    if (v > R * 0.7 && abs(o - 132) < 25 + max(0, 12 - (v - R * 0.7)) && y > H * 0.24) {
      const isSeam = mod(v, 26) < 1
      paint(lit(o < 122 ? 0.34 : o < 142 ? 0.2 - (isSeam ? 0.1 : 0) : 0.07), 0.66)
    }

    if (abs(v - R * 0.86) < 2.5 && abs(o - 132) < 50 || abs(v - R * 0.86 + 12) < 0.8 && abs(o - 132) < 50 || v < R * 0.86 && v > R * 0.86 - 12 && abs(o - 132) < 50 && mod(o, 10) < 1) {
      paint(ink, 0.62)
    }

    if (length(vec2(gx, gy)) < 1.24) {
      const g = gem(gx, gy, 0.4)

      if (g.x > 0.5) {
        const tone = smoothstep(0.12, 0.98, g.y) * 0.92 + (g.z < 0.012 ? 0.07 : 0) + gy * 0.06
        paint(lit(clamp(tone, 0, 1)), 0.8)
      }
    }
  }

  // ангар за огорожею: двосхилий дах, важка тінь
  const hx = isLeft ? o - 40 : o - 208
  const roof = H * 0.415 + (isLeft ? 0 : 26) - abs(hx) * 0.36

  if (abs(hx) < (isLeft ? 62 : 92) && y < roof && y > H * 0.16) {
    const isLight = hx < -(isLeft ? 20 : 52)
    const v = roof - y
    paint(v < 2.5 ? vec3(0.5, 0.56, 0.6) : lit((isLight ? 0.24 : 0.08) + (mod(o, 11) < 1 ? 0.04 : 0) + 0.06 * noise(o / 9, y / 26, 44)), isLeft ? 0.6 : 0.8)
  }

  // засніжений майданчик
  const ground = H * 0.225 - o * 0.09 + 3 * noise1(x / 30, 1, 90)

  if (y < ground) {
    const v = ground - y
    const n = fbm((x + v * 2.2) / 90, v / 14, 92)
    const lamp = 0.52 - v / H * 1.7 + (n - 0.5) * 0.24 + (v < 2 ? 0.12 : 0)
    paint(mix(vec3(0.1, 0.125, 0.148), vec3(0.68, 0.75, 0.79), clamp(lamp, 0, 1)), 0.86)
    // стерта жовта розмітка
    const lane = mod(x + v * 2.3 + 700, 74)

    if (v > 9 && v < 17 && lane < 40 && fbm(x / 7, v / 3, 95) > 0.42) {
      c = mix(c, vec3(0.66, 0.56, 0.24), 0.46)
    }
  }

  // огорожа: справжня перспектива, до глядача вона росте
  const s = 0.58 + max(0, o - 14) * 0.0031
  const along = (o - 14) / s
  const foot = H * 0.33 - s * H * 0.23
  const up = (y - foot) / s
  const span = 92
  const post = mod(along + span * 0.5, span) - span * 0.5
  const high = H * 0.4
  const bend = max(0, up - high) * 0.75

  if (o > 14 && up > 0) {
    const m = 8.6
    const isMesh = up < high && up > 3 && (abs(mod(along + up, m) - m / 2) * s < 0.5 || abs(mod(along - up, m) - m / 2) * s < 0.5)
    const isWire = up > high - 1 && up < high + 30 && mod(up - high, 9.5) < 1.1 / s && mod(floor(o / 2) + floor(up / 9.5) * 3, 9) > 0.5
    const isBarb = up > high && up < high + 30 && mod(along, 15) < 1.6 && mod(up - high, 9.5) < 3

    if (isMesh || isWire || isBarb) {
      paint(ink, 0.6)
    }

    if (up < high + 31 && abs(post - bend) < 2.7) {
      paint(post - bend < -1.2 ? vec3(0.15, 0.18, 0.205) : ink, 0.93)
    }

    if (up < high && up > high - 3.4) {
      paint(ink, 0.9)
    }
  }

  // ---------- ворота: у них стоїть чат ----------
  if (o < 0) {
    // прохід за воротами: бетонна доріжка й туман
    const reach = H * 0.3
    const isPath = y < reach && abs(x) < 34 + (reach - y) * 1.05

    if (isPath) {
      const v = (reach - y) / reach
      const slab = floor(30 / (v + 0.12))
      paint(mix(vec3(0.3, 0.35, 0.385), vec3(0.075, 0.09, 0.105), smoothstep(0, 0.9, v) + (hash(slab, 2, 97) - 0.5) * 0.08), 0.9)
    }
  }
  const post2 = o + 4

  if (post2 > 0 && post2 < 17) {
    paint(post2 < 3 ? vec3(0.03, 0.037, 0.045) : post2 < 5 ? vec3(0.27, 0.31, 0.34) : post2 < 13 ? vec3(vec3(0.115, 0.137, 0.156) * (0.85 + 0.3 * noise(x / 3, y / 30, 98) - (mod(y, 64) < 1.5 ? 0.35 : 0))) : ink, 0.96)
    // попереджувальні смуги при землі
    if (post2 > 4 && post2 < 13 && y > H * 0.2 && y < H * 0.2 + 46) {
      const isBar = mod(o + y, 13) < 6.5
      paint(isBar ? vec3(0.46, 0.37, 0.15) : vec3(0.06, 0.065, 0.07), 0.94)
      c = vec3(c * (0.75 + 0.35 * noise(o / 3, y / 5, 99)))
    }
  }

  if (y > H - 26 && o < 13) {
    const v = H - y
    paint(v > 23 ? ink : v > 21 ? vec3(0.25, 0.29, 0.32) : vec3(vec3(0.1, 0.12, 0.138) * (0.85 + 0.3 * noise(x / 40, y / 4, 101) - (mod(x + 700, 78) < 1.5 ? 0.4 : 0))), 0.96)
  }

  // поруччя: від воріт просто на глядача
  const rail = H * 0.215 - (o - 6) * 1.02

  if (o > 4 && o < 260) {
    const thick = 4 + o * 0.055
    const v = y - rail

    if (abs(v) < thick) {
      paint(v > thick - 2 ? vec3(0.2, 0.235, 0.26) : ink, 0.98)
    } else if (v < 0 && v > -30 - o * 0.7 && (abs(mod(v, 17 + o * 0.09) - 5) < 0.9 || mod(o * 12 / (12 + o * 0.12), 13) < 0.9)) {
      paint(ink, 0.8)
    }
  }

  // ---------- табло на двох стовпах ----------
  const u = o - MID
  const v = y - lowY(H)
  const leg = abs(abs(u) - 58)

  if (leg < 4 && v < 0 && v > -34 - (u > 0 ? 8 : 0)) {
    paint(leg > 2.6 || v > -4 ? ink : vec3(0.13, 0.155, 0.175), 0.97)
  }

  if (abs(u) < WIDE + 5 && v > -5 && v < TALL + 5) {
    const edge = min(WIDE + 5 - abs(u), min(v + 5, TALL + 5 - v))
    const isBolt = abs(abs(u) - WIDE - 0.5) < 1.2 && (abs(v + 0.5) < 1.2 || abs(v - TALL + 0.5) < 1.2)
    paint(edge < 1 ? ink : edge < 2 ? (v > TALL ? vec3(0.42, 0.48, 0.52) : vec3(0.21, 0.245, 0.27)) : edge < 5 ? (isBolt ? ink : vec3(0.125, 0.148, 0.167)) : vec3(0.026, 0.03, 0.036), 1)
  }

  // сніг на верхівці табло
  if (abs(u) < WIDE + 4 && v >= TALL + 4 && v < TALL + 6 + 4 * noise1(x / 13, 4, 103)) {
    paint(vec3(0.66, 0.72, 0.76), 0.96)
  }

  return vec4(vec3(c + (hash(x, y, 7) - 0.5) * 0.008), near)
})

// Туман, що пливе: дві хмари різної швидкості й поземок. На грубій сітці, тож майже задарма.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    fbm((x - time * 5) / 150, (y + time * 0.8) / 62, 110),
    fbm((x + time * 9) / 110, y / 34, 140),
    fbm((x - time * 30) / 74, (y - x * 0.12) / 15, 130),
    1,
  )
})

const raw = (i: number): number =>
  i < 3.5 ? (i < 1.5 ? (i < 0.5 ? told.a : told.b) : i < 2.5 ? told.c : told.d) : i < 5.5 ? (i < 4.5 ? told.e : told.f) : i < 6.5 ? told.g : told.h

const spin: Buffer = buffer({ size: [8, 2], float: 32 }, p => {
  const i = p.cell.x
  const was = spin.at(p.cell)
  const isNew = was.w < 0.5 || still > 0.5
  const step = min(dt, 0.1)

  if (p.cell.y < 1) {
    const now = raw(floor(i))
    const calm = isNew ? 1 : abs(now - was.x) < 0.02 ? was.z + step : 0

    return vec4(now, calm > 0.1 ? floor(now + 0.5) : was.y, min(calm, 9), 1)
  }
  const got = (k: number): number => (isNew ? floor(raw(k) + 0.5) : spin.at(vec2(k, 0)).y)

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

// Показання: номер числа мода; і плавні: 0 п'ять годин, 1 тиждень, 2 розмова, 3 фокус, 4 кут котушок, 5 чи працює, 6 зсув чату, 7 час на орбітах.
const held = (i: number): number => floor(spin.at(vec2(i, 0)).y + 0.5)
const soft = (i: number): number => spin.at(vec2(i, 1)).x

const step2 = (d: number): number => (d > 0 ? 1 : 0)

// Які смужки світяться в кожної цифри: верх, праворуч угорі, праворуч унизу, низ, ліворуч унизу, ліворуч угорі, середина.
const SEGS = table([63, 6, 91, 79, 102, 109, 125, 7, 127, 111], 'int')

const live: Buffer = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const isLeft = x < 0
  const o = abs(x) - HALF
  const u = isLeft ? -(o - MID) : o - MID
  const v = y - lowY(H)
  const pic = art.at(vec2(x + floor(art.size.x / 2), y))
  const busy = soft(5)
  const red = vec3(0.93, 0.16, 0.13)
  const bone = vec3(0.8, 0.85, 0.86)
  let c = pic.rgb

  // ---------- табло ----------
  if (abs(u) < WIDE && v >= 0 && v < TALL) {
    const was = live.at(p.cell)

    // Цифри міняються рідко, хвиля ефіру плавно: двадцять чотири рази на секунду досить.
    if (was.a > 0.5 && still < 0.5 && spin.at(vec2(6, 1)).y > 0.3 && floor(time * 24) - floor((time - dt) * 24) < 0.5) {
      return was
    }
    const lang = mod(floor(held(0) / 240), 2)
    const says = (n: number, at: number, w: number): boolean => w >= 0 && w < 7 && at >= 0 && at < 128 && words.at(vec2(at, (n * 2 + lang) * 8 + w)).x > 0.5
    const digit = (d: number, at: number, w: number, s: number): boolean => {
      const cu = floor(at / s)
      const cv = floor(w / s)

      return cu >= 0 && cu < 5 && cv >= 0 && cv < 7 && words.at(vec2(d * 6 + cu, lang * 8 + cv)).x > 0.5
    }
    // цифра зі смужок, 17 на 33; 0 повз, 1 згасла, 2 світиться
    const seg = (d: number, at: number, w: number): number => {
      if (at < 0 || at >= 18 || w < 0 || w >= 34) {
        return 0
      }
      const isTop = w >= 17
      const e = isTop ? w - 17 : 16 - w
      const side = at < 9 ? at : 17 - at
      const n = e > 13.5 && side > 1.5 ? (isTop ? 0 : 3) : e < 1.5 && side > 2.5 ? 6 : side < 3 && e > 1.5 && e < 15.5 ? (at < 9 ? (isTop ? 5 : 4) : isTop ? 1 : 2) : -1

      return n < 0 ? 0 : signed(int((SEGS.at(d) >> int(n)) & 1)) > 0.5 ? 2 : 1
    }
    let glow = 0
    let tint = bone
    const mark = (isOn: boolean, power: number, hue: vec3) => {
      if (isOn) {
        glow = power
        tint = hue
      }
    }
    const kept = held(0)
    const some = held(1)

    if (v >= TALL - 15) {
      // шапка
      const w = v - (TALL - 11)
      const isWord = says(isLeft ? 1 : 16, u + WIDE - 7, w)
      c = isWord ? vec3(0.03, 0.02, 0.024) : vec3(red * (0.62 + 0.05 * noise(u / 5, v / 3, 201)))

      if (isLeft) {
        const n = abs(u - 72) < 8 ? 1 : 0
        c = n > 0.5 && (digit(0, u - 66, w, 1) || digit(6, u - 72, w, 1)) ? vec3(0.03, 0.02, 0.024) : c
      } else if (says(busy > 0.5 ? 8 : 9, u + 128 - WIDE + 17, w)) {
        c = vec3(0.03, 0.02, 0.024)
      } else if (length(vec2(u - WIDE + 9, w - 3)) < 3.6) {
        c = mix(vec3(0.16, 0.03, 0.03), vec3(1, 0.86, 0.8), busy * (0.7 + 0.3 * sin(time * 2.2)))
      }

      return vec4(c, 1)
    }

    if (isLeft) {
      const h = mod(some, 24)
      const m = mod(floor(kept / 2), 60)
      // годинник
      const w = v - 97
      const at = u + 53
      const n = at < 0 ? -1 : at < 22 ? 0 : at < 44 ? 1 : at >= 62 && at < 84 ? 2 : at >= 84 ? 3 : -1
      const q = n < 0 ? 0 : seg(n < 1 ? floor(h / 10) : n < 2 ? mod(h, 10) : n < 3 ? floor(m / 10) : mod(m, 10), at - (n > 1 ? 62 + (n - 2) * 22 : n * 22), w)
      mark(q > 0.5, q > 1.5 ? 1 : 0.07, red)
      mark(abs(at - 52) < 1.6 && (abs(w - 10) < 1.6 || abs(w - 23) < 1.6), 0.45 + 0.4 * smoothstep(-0.6, 0.6, sin(time * 3.1416)), red)

      // хвиля ефіру: тиха смужка, а під час відповіді високі стовпчики
      if (v >= 54 && v < 88 && abs(u) < 78) {
        const b = floor((u + 78) / 3)
        const e = v - 70.5
        const slow = noise(b / 5 - time * 0.7, time * 0.5, 210)
        const fast = noise(b / 1.4, time * 2.4, 211) * (0.25 + noise1(b / 7 + time * 0.8, 3, 212)) * 1.15
        const tall = 1 + slow * 3.4 + busy * fast * 15
        mark(abs(e) < 16 && abs(u) < 78 && mod(v, 8) < 1 && mod(u, 4) < 1, 0.1, bone)
        mark(mod(u + 78, 3) < 2 && abs(e) < tall, 0.5 + busy * 0.45, mix(vec3(0.5, 0.62, 0.66), red, busy))
      }
      mark((v === 53 || v === 88) && abs(u) < 78, 0.2, bone)

      // три лічильники
      const t = floor(held(5) / 5) * 5
      const asked = floor(held(6) / 2)
      const code = floor(held(7) / 2) + 200
      const cell = u < -26 ? 0 : u < 26 ? 1 : 2
      // число стоїть посередині своєї комірки, хоч би скільки в ньому було знаків
      const cu = u - (cell - 1) * 54 + (cell < 1 ? (t < 600 ? 7 : 1) : cell < 2 ? 0 : -6)
      const r = v - 25
      mark(v < 48 && v > 8 && abs(abs(u) - 27) < 0.6, 0.16, bone)

      if (says(cell + 2, u - (cell - 1) * 54 + 64, v - 9)) {
        mark(true, 0.5, bone)
      }

      if (cell < 1) {
        const a = floor(t / 60)
        const b = mod(t, 60)
        mark(a > 9.5 && digit(floor(a / 10), cu + 24, r, 2) || digit(mod(a, 10), cu + 12, r, 2) || digit(floor(b / 10), cu - 4, r, 2) || digit(mod(b, 10), cu - 15, r, 2) || abs(cu + 0) < 1 && (abs(r - 4) < 1 || abs(r - 9) < 1), 0.95, bone)
      } else if (cell < 2) {
        mark(asked > 99.5 && digit(floor(asked / 100), cu + 17, r, 2) || asked > 9.5 && digit(mod(floor(asked / 10), 10), cu + (asked > 99.5 ? 5 : 11), r, 2) || digit(mod(asked, 10), cu + (asked > 99.5 ? -7 : asked > 9.5 ? -1 : 5), r, 2), 0.95, bone)
      } else {
        const e = floor(code / 100)
        const two = mod(code, 100)
        const isM = e > 3.5
        // 24К, 240К, 2.4М, 24М, 240М
        const zero = e === 3 || e === 6
        mark((two > 9.5 || zero) && digit(floor(two / 10), cu + 23, r, 2) || digit(mod(two, 10), cu + (e === 4 ? 8 : 11), r, 2) || zero && digit(0, cu - 1, r, 2) || e === 4 && abs(cu + 10.5) < 1 && r < 2 && r >= 0, 0.95, bone)
        mark(digit(isM ? 11 : 10, cu - (zero ? 13 : 3), r, 1) , 0.75, red)
      }
    } else {
      // три ліміти: п'ять годин, тиждень, розмова
      for (let n = 0; n < 3; n++) {
        const w = v - (107 - n * 36)

        if (w >= -3 && w < 31) {
          const raw3 = n < 1 ? held(2) : held(3)
          const away = n > 1.5 ? 0 : floor(raw3 / 101)
          const isKnown = away < 9.5
          const share = n > 1.5 ? mod(floor(held(4) / 2), 51) * 2 : isKnown ? mod(raw3, 101) : 0
          const full = soft(n)
          const hot = full > 79.5 ? 1 : 0
          const cu = u + 78
          mark(says(5 + n, cu, w - 20), 0.85, bone)

          if (n < 1.5 && isKnown) {
            const unit = lang > 0.5 ? 7 : n < 1 ? 19 : 12
            mark(says(12, u - 78 + unit + 10 + 128, w - 20), 0.34, bone)
            mark(digit(away > 0.5 ? away : 1, u - 78 + unit + 7, w - 20, 1), 0.95, red)
            mark(away < 0.5 && says(0, u - 78 + unit + 12 + 84, w - 20) && u - 78 + unit + 12 < 6 && u - 78 + unit + 12 >= 0, 0.95, red)
            mark(says(13 + n, u - 78 + unit, w - 20), 0.7, bone)
          }
          // смуга з поділок
          const s = floor(cu / 4)

          if (cu >= 0 && s < 29 && w >= 2 && w < 13) {
            const isOn = (s + 0.5) / 29 * 100 < full
            const hue = s > 22.5 || hot > 0.5 ? red : bone
            mark(mod(cu, 4) < 3, isOn ? 0.92 : 0.11, hue)
            mark(isOn && mod(cu, 4) < 3 && (w < 3 || w > 11), 0.5, hue)
          }
          // відсотки
          const q = u - 43
          const hue = hot > 0.5 ? red : bone
          mark(isKnown && (share > 99.5 && digit(1, q + 5, w, 2) || share > 9.5 && digit(mod(floor(share / 10), 10), q - 4 - (share > 99.5 ? 1 : 0), w, 2) || digit(mod(share, 10), q - 16, w, 2)), 0.95, hue)
          mark(isKnown && says(17, u - 72, w), 0.4, bone)
          mark(w === -3 && abs(u) < 78, 0.15, bone)
        }
      }
      // справи й фокус
      const pair = floor(some / 24)
      const total = floor((sqrt(8 * pair + 1.5) - 1) / 2)
      const done = pair - total * (total + 1) / 2
      const w = v - 8
      mark(says(10, u + 78, w + 0), 0.5, bone)
      const cu = u + 78 - (lang > 0.5 ? 34 : 40)
      const s = floor(cu / 6)
      mark(cu >= 0 && s < max(total, 1) && mod(cu, 6) < 4 && w >= 1 && w < 6, s < done ? 0.95 : 0.2, s < done ? bone : bone)
      const left = soft(3)
      const isRest = kept > 479.5
      const fu = u - 12
      mark(says(isRest ? 15 : 11, fu, w), left > 0.02 ? 0.8 : 0.3, left > 0.02 ? red : bone)
      const bar = fu - (lang > 0.5 ? 34 : 35)
      mark(bar >= 0 && bar < 31 && w >= 2 && w < 5, bar / 31 < left ? 0.95 : 0.13, left > 0.02 ? red : bone)
    }
    // скло: темне, з рядками розгортки
    const base = vec3(0.028, 0.033, 0.04)
    c = vec3(mix(base, tint, glow) * (mod(v, 3) < 1 ? 0.86 : 1) + red * 0.012 * (1 - abs(u) / WIDE))
    c = vec3(c + vec3(0.02) * smoothstep(30, -60, u - v * 0.6 + 60) * (1 - glow))

    return vec4(c, 1)
  }
  const mist = haze.sample(p.uv)
  const fog = vec3(0.56, 0.64, 0.69)
  const t = y / H
  const away = 1 - pic.a

  // промінь прожектора повільно обходить туман
  const lx = x + HALF + 176
  const ly = y - H * 0.93
  const turn = sin(time * 0.17)
  const reach = length(vec2(lx, ly))
  const lean = atan(ly, lx) + 0.62 + turn * 0.34
  const beam = smoothstep(0.1, 0, abs(lean)) * smoothstep(760, 40, reach) * step2(lx)
  const dense = 0.35 + mist.r * 1.1

  // туман: густий унизу й далеко, рідкий поруч
  const low = smoothstep(0.62, 0.16, t)
  const veil = clamp((mist.r - 0.34) * 1.15 * (0.35 + away * 0.8) + (mist.g - 0.42) * 0.9 * low * (0.25 + away * 0.7), 0, 0.62)
  c = mix(c, vec3(fog * (0.72 + 0.28 * smoothstep(0.95, 0.3, t))), veil * (0.55 + away * 0.45))
  c = vec3(c + vec3(0.62, 0.72, 0.78) * beam * dense * 0.34 * (0.25 + away * 0.75))

  // червоні вогні на вишці дихають
  const glare = (dx: number, dy: number, size2: number, hue: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / size2)
    c = vec3(c + hue * (f * f * power))
  }

  if (isLeft) {
    const mx = o - 176

    for (let n = 0; n < 2; n++) {
      const beat = smoothstep(-0.7, 0.9, sin(time * 1.25 - n * 1.6))
      const my = y - floor(H * (n < 1 ? 0.93 : 0.71)) - 4
      glare(mx, my, 58, red, 0.16 + 0.42 * beat)

      if (abs(mx) < 2.6 && abs(my) < 2.6) {
        c = mix(vec3(0.36, 0.05, 0.05), vec3(1, 0.66, 0.58), beat)
      }
    }

    // поки Claude працює, вишка шле хвилі
    if (busy > 0.02) {
      const far = length(vec2(mx, y - H * 0.93))
      const wave = mod(far - time * 30, 64)
      c = mix(c, vec3(0.95, 0.4, 0.34), (wave < 1.5 && pic.a < 0.5 ? 1 : 0) * 0.42 * busy * max(0, 1 - far / 300))
    }
  } else {
    // вогник на куполі й тепле вікно ангара
    const beat = smoothstep(-0.3, 1, sin(time * 0.9 + 2))
    glare(o - 132, y - H * 0.765 - min(94, H * 0.19) - 3, 34, red, 0.5 * beat)
  }
  // табло світять на сніг і туман
  glare(u * 0.62, max(0, abs(v - TALL * 0.5) - TALL * 0.4), 96, red, 0.055)
  // лампи на воротах
  const lampY = y - floor(H * 0.62)
  const isLamp = o > 3 && o < 7 && abs(lampY) < 7
  glare(o - 5, lampY, 40, mix(vec3(0.6, 0.74, 0.8), red, busy), 0.34)
  c = isLamp ? mix(vec3(0.86, 0.94, 0.96), vec3(1, 0.5, 0.42), busy) : c

  // поземок
  c = mix(c, vec3(0.74, 0.81, 0.85), smoothstep(0.24, 0.02, t) * smoothstep(0.44, 0.75, mist.b) * 0.5)

  // сніг летить навскоси, ближчі пластівці більші
  for (let n = 0; n < 5; n++) {
    const span = 19 + n * 14
    const qx = x + time * (17 + n * 15) + sin(time * 0.5 + n * 1.7) * (4 + n * 4)
    const qy = y + time * (13 + n * 9)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const fu = floor(qx - a * span - 1 - hash(a, b, 180 + n) * (span - 6))
    const fv = floor(qy - b * span - 1 - hash(a, b, 186 + n) * (span - 6))
    const w = n < 3 ? 1 : 2

    if (fu >= 0 && fu < w && fv >= 0 && fv < w && hash(a, b, 192 + n) < 0.62) {
      c = mix(c, vec3(0.86, 0.91, 0.93), 0.22 + n * 0.11)
    }
  }
  // за чатом темніше: літерам потрібен спокій
  c = vec3(c * mix(1, 0.62, smoothstep(6, -26, o)))
  // затемнені кути
  c = vec3(c * (1 - 0.34 * smoothstep(0.55, 1.25, length(vec2((p.uv.x - 0.5) * 1.7, (t - 0.45) * 1.15)))))

  return vec4(vec3(c + (hash(x, y, floor(time * 8)) - 0.5) * 0.012), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, words, spin, haze, live, show] })
