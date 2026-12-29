import {
  type Buffer, abs, atan, buffer, clamp, composer, cos, dt, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size,
  smoothstep, sqrt, still, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Сигнал, радіорубка: червона лампа, полиці з теками, за вікном колія й планета. Зібрано з ескізу (tools/signal/make.py).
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
  0x118c631, 0x15ad6b5, 0xe8c631, 0x118c7f1, 0x1195314, 0x1f21084, 0x12ad7b5, 0x118e6b3, 0x118c631, 0x1f84210, 0x1294a52, 0x1f08888,
  0x65294a, 0x1e8c7d1, 0x118a88a, 0x74a529, 0x1084210, 0xe8c2f1, 0x118c6b5, 0xf841c1, 0x15ab88e, 0x10843d1, 0xe884c1, 0x1c94631,
  0x4756b5, 0x118c5e1, 0x1f843d0, 0x1f843d1, 0x18c8888, 0xf8c5e5, 0x118c544, 0,
], 'int')
const LOW = table([
  0xc00, 0x162e, 0x148e, 0x151f, 0x162e, 0x1442, 0x162e, 0x162e, 0x1508, 0x162e, 0x144c, 0x1600,
  0x1082, 0x1631, 0x1610, 0x1631, 0x1731, 0x1631, 0x1631, 0x1421, 0x1651, 0x161f, 0x162e, 0xd1c,
  0x1544, 0x16bf, 0x162e, 0x1631, 0x1651, 0x1484, 0x16b2, 0x1631, 0x162e, 0x1610, 0x17e1, 0x161f,
  0x17f1, 0x163e, 0x1631, 0x1531, 0x161f, 0x162f, 0x16aa, 0x143e, 0x16b5, 0x163e, 0x162e, 0x165c,
  0x15c4, 0x162e, 0x1610, 0x163e, 0x1663, 0x1531, 0x1484, 0xb18,
], 'int')
const SAID = table([
  0x61440c2, 0xb289207, 0x34c, 0x61440c2, 0xb289207, 0x34c, 0x124503ce, 0x513, 0, 0x18597595, 0x15599, 0,
  0x1c58e6da, 0x1e75b701, 0x1c3df, 0x183db717, 0x176e0060, 0x1681585e, 0x2389d, 0, 0, 0x2471d, 0, 0,
  0x188a66e5, 0x284269c1, 0x18, 0x1aa06e9, 0x5994eb, 0, 0x1b4503ce, 0x12, 0, 0x18597595, 0xaa0619, 0,
  0x4da41e, 0, 0, 0x205a962c, 0x597, 0, 0x256e2047, 0x710, 0, 0x216dc047, 0xb15, 0,
  0x1696d41e, 0xb9c, 0, 0x7565ab, 0, 0, 0x1b4af6cf, 0x4e6, 0, 0x1b1871e, 0x793717, 0,
  0x114266dc, 0x163d6501, 0x2f, 0x1e5ac595, 0x81806c, 0, 0x256e2, 0, 0, 0x1c, 0, 0,
  0x725, 0, 0, 0x30, 0, 0, 0x264cf397, 0x10, 0, 0x2c76c4de, 0, 0,
  0x17c9d6f1, 0, 0, 0x2c8576f3, 0, 0, 0x1e6f46cf, 0x13, 0, 0x1bac1793, 0x755, 0,
  0x752426, 0, 0, 0x33cdb, 0, 0, 0x13bf24ce, 0, 0, 0x1d4d6566, 0, 0,
  0x35, 0, 0, 0x35, 0, 0, 0x1371461c, 0x1c612bc1, 0x13, 0x1e72a620, 0x3361cb01, 0x1e,
  0x1e40e4ef, 0x10, 0, 0xf49b54f, 0xb1e, 0, 0x1c59d6de, 0x10, 0, 0x2059d6de, 0x2c, 0,
  0x1d, 0, 0, 0x1d, 0, 0, 0x12, 0, 0, 0x12, 0, 0,
  0x4da41e, 0, 0, 0x205a962c, 0x597, 0, 0x1c58e6da, 0x1e75b701, 0x1c3df, 0x183db717, 0x176e0060, 0x1681585e,
  0x161e4d7, 0x1b712622, 0x3662558e, 0x1661e4ec, 0x204b7a81, 0x38c163db, 0x1c58e6da, 0xe4cf741, 0x628, 0x183db717, 0x184d5060, 0xf6d5c20,
  0x14d97612, 0x1b5c14dc, 0x4de4dc, 0x2981b6d2, 0x79ca98, 0, 0x134a74cf, 0x266dc61c, 0, 0x127174d5, 0x1b818813, 0x19,
  0x284e6626, 0x2805896e, 0x1b798, 0x294d9619, 0x21b01630, 0x556492,
], 'int')
// 0 — посередині, 1 — від лівого краю, 2 — до правого.
const SEAT = table([1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 'int')

// Рядки з написами: у кожного два, українською й англійською.
const ROWS = 62
const words = buffer({ size: [128, 496], once: true, filter: 'nearest' }, p => {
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

// ---------- розміри ----------
// Лицьова площина приладів стоїть рівно на екрані: там одна одиниця — одна клітинка, тож цифри лягають точно.
const NEAR = 700
const FAR = 1000
const MID = 116
const RIM = 34
const BASE = 52
const TILT = 0.17

const eyeY = (H: number): number => H * 0.5
const fallH = (H: number): number => (H > 480 ? 72 : 46)
const rackH = (H: number): number => 220 + fallH(H)

const cube = (x: number, y: number, z: number, w: number, h: number, d: number, r: number): number => {
  const a = abs(x) - w + r
  const b = abs(y) - h + r
  const c = abs(z) - d + r

  return length(vec3(max(a, 0), max(b, 0), max(c, 0))) + min(max(a, max(b, c)), 0) - r
}

const drum = (x: number, y: number, z: number, r: number, d: number): number => {
  const a = length(vec2(x, y)) - r
  const b = abs(z) - d

  return min(max(a, b), 0) + length(vec2(max(a, 0), max(b, 0)))
}

// Вікна приймача: x — середина від низу корпусу, y — півисота. 0 годинник, 1 спектр, 2 табло, 3 шкала.
const pane = (n: number, H: number): vec2 => {
  const h = rackH(H) - 4

  return n < 0.5 ? vec2(h - 39, 24) : n < 1.5 ? vec2((h + 72) / 2, (h - 212) / 2) : n < 2.5 ? vec2(125, 11) : vec2(96, 11)
}
// Середина екрана монітора над стільницею.
const GLASS = BASE + 135

// Уся кімната: відстань і матеріал. 1 сталь, 2 бакеліт, 3 клавіші, 4 дерево, 5 пластик, 6 латунь, 7–8 книжки, 9 кераміка, 10 плівка.
const world = (x: number, y: number, z: number, H: number): vec2 => {
  let d = 9999
  let m = 0
  const add = (e: number, k: number) => {
    if (e < d) {
      d = e
      m = k
    }
  }
  const s = x < 0 ? -1 : 1
  const o = x * s - HALF
  const u = s > 0 ? o - MID : MID - o

  const e = eyeY(H)
  const slant = z + TILT * (y - e) - FAR
  const mu = x / (1 + (y - 70) * 0.00045)
  const far = abs(mu)

  // стільниця через усю рубку
  add(cube(x, y - BASE + 6, z - 790, 900, 6, 232, 1.5), 4)

  if (z > 850) {
    // похиле вікно: товсті стійки, перемичка, підвіконня, стіна
    add(cube(mod(mu, 200) - 100, 0, slant, 8, 1, 17, 2), 15)
    add(cube(0, y - 512, slant, 9, 5, 10, 1), 15)
    add(max(500 - far, abs(slant) - 15), 12)
    add(max(588 - y, abs(slant) - 24), 12)
    add(max(y - 66, abs(slant) - 15), 12)
    add(cube(0, y - 66, slant + 18, 9, 7, 26, 2), 15)
    add(length(vec2(y - 566, z - 912)) - 7, 6)
    add(length(vec2(y - 548, z - 908)) - 3.5, 2)
    // стелажі з теками обабіч
    const ax = abs(x)
    add(max(498 - ax, 985 - z), 12)
    add(cube(ax - 650, mod(y - 14, 92) - 46, z - 930, 152, 3, 54, 1), 8)
    add(cube(ax - 501, 0, z - 930, 4, 1, 54, 1), 8)
    const row = floor((y - 63) / 92)
    const slot = floor(ax / 17)
    const tall = 46 + 28 * hash(slot, row, s < 0 ? 5 : 6)

    if (ax > 509 && hash(slot, row, s < 0 ? 7 : 8) > 0.2) {
      add(cube(mod(ax, 17) - 8.5, y - 63 - row * 92 - tall / 2, z - 926 - 10 * hash(slot, row, 9), 7, tall / 2, 36, 1), 7)
    }
  }

  if (s < 0) {
    const h = rackH(H) / 2
    add(cube(u, y - BASE - h - 3, z - NEAR - 74, 92, h - 3, 74, 3), 1)
    add(cube(abs(u) - 74, y - BASE - 3, z - NEAR - 74, 11, 4, 60, 1), 2)

    if (z < NEAR + 8) {
      const v = y - BASE
      // велика ручка
      const r = length(vec2(u + 46, v - 46))
      const a = atan(v - 46, u + 46)
      add(drum(u + 46, v - 46, z - NEAR + 2, 30, 4), 6)
      add(drum(u + 46, v - 46, z - NEAR + 12, 24 + 1.1 * sin(a * 18), 12) - 1, 2)
      add(drum(u + 46, v - 46, z - NEAR + 25, 15, 2) - 1, 2)
      // шість клавіш станцій
      const ku = u - 41
      const kv = v - 47
      const cu = ku - 29 * clamp(floor(ku / 29 + 0.5), -1, 1)
      const cv = kv - (kv > 0 ? 15 : -15)
      add(cube(cu, cv, z - NEAR + 5, 12, 11.5, 8, 2.5), 3)
    }
    // червона лампа, котушка, навушники
    const lx = o - 254
    const ly = y - BASE
    const lz = z - 684
    const lr = length(vec2(lx, lz))
    add(max(lr - 21, abs(ly - 3) - 3), 2)
    add(max(length(vec2(lx - 6 * sin(ly / 27), lz)) - 2.2, abs(ly - 46) - 46), 6)
    add(max(abs(lr - 5 - max(0, 112 - ly) * 0.95) * 0.7 - 1.3, abs(ly - 98) - 13), 11)
    add(length(vec3(lx, ly - 90, lz)) - 7, 13)
    const ro = o - 66
    const rz = z - 622
    add(max(length(vec2(ro, rz)) - 31, abs(ly - 5) - 5), 10)
    const ho = o - 158
    const hz = z - 612
    add(max(length(vec2(length(vec2(ho, ly - 10)) - 26, hz)) - 3, 10 - ly), 6)
    add(cube(abs(ho) - 27, ly - 9, hz, 6, 9, 11, 4), 2)
  } else {
    const c = BASE + 14 + 121
    add(cube(u, y - c, z - NEAR - 40, 92, 121, 40, 5), 5)
    // кінескоп звужується назад
    const t = clamp((z - NEAR - 80) / 100, 0, 1)
    add(cube(u, y - c, z - NEAR - 120, 86 - t * 26, 110 - t * 34, 66, 6) * 0.8, 5)
    add(cube(u, y - BASE - 7, z - NEAR - 60, 60, 8, 50, 2), 2)
    // клавіатура, чашка, теки на моніторі
    const a = o - 230
    const b = z - 640
    const r = length(vec2(a, b))
    add(max(max(r - 13, abs(y - BASE - 14) - 14), 11 - r - max(0, BASE + 4 - y) * 9), 9)
    add(length(vec2(length(vec2(a - 14, y - BASE - 14)) - 7.5, b)) - 2, 9)
    add(cube(o - 112, y - BASE - 5, z - 612, 84, 5, 32, 2), 5)

    if (abs(o - 112) < 79 && abs(z - 612) < 28) {
      add(cube(mod(o - 33, 11.3) - 5.6, y - BASE - 11, mod(z - 584, 11.2) - 5.6, 3.7, 3, 3.6, 1), 14)
    }
    add(cube(o - 128, y - BASE - 263, z - 768, 46, 6, 34, 1), 8)
    add(cube(o - 134, y - BASE - 274, z - 766, 42, 5, 32, 1), 7)
  }

  // перед різкими межами промінь ступає дрібніше
  const most = z < 850 ? max(854 - z, 4) : abs(x) > 480 ? 6 : 30

  return vec2(min(d, most), m)
}

// Кімнату рахують чотири малі кроки замість одного великого: відеокарта збирає їх у кілька разів швидше.
// Перший: куди влучив промінь. Відстань і матеріал, 0 — скло.
const reach = buffer({ size: [1024, 550], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = (p.cell.x - 512) * 2 + 1
  const y = p.cell.y * 2 + 1

  if (y > H + 2 || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const e = eyeY(H)
  const dx = x / NEAR
  const dy = (y - e) / NEAR
  let z = 540
  let mat = 0
  const end = FAR / (1 + TILT * dy)

  // промінь іде в глибину кімнати
  for (let i = 0; i < 64; i++) {
    const q = world(dx * z, e + dy * z, z, H)

    if (q.x < 0.35) {
      mat = q.y
      break
    }
    z += q.x * 0.9

    if (z > end) {
      break
    }
  }
  const isHit = mat > 0.5 && z < end

  return vec4(isHit ? z : end, isHit ? mat : 0, 0, 1)
})

// Другий: куди дивиться поверхня й наскільки затінений куток.
const shape = buffer({ size: [1024, 550], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const hit = reach.at(p.cell)

  if (hit.y < 0.5) {
    return vec4(0, 0, -1, 1)
  }
  const e = eyeY(H)
  const z = hit.x
  const X = ((p.cell.x - 512) * 2 + 1) / NEAR * z
  const Y = e + (p.cell.y * 2 + 1 - e) / NEAR * z
  let at = 0
  let g = vec3(0)
  let n = vec3(0, 0, -1)
  let open = 1

  for (let i = 0; i < 8; i++) {
    const h = i < 3.5 ? 0.7 : (i - 3) * (i - 3) * 1.6
    const way = i < 0.5 ? vec3(0) : i < 1.5 ? vec3(1, 0, 0) : i < 2.5 ? vec3(0, 1, 0) : i < 3.5 ? vec3(0, 0, 1) : n
    const d = world(X + way.x * h, Y + way.y * h, z + way.z * h, H).x

    if (i < 0.5) {
      at = d
    } else if (i < 3.5) {
      g = vec3(g + way * (d - at))
      n = i > 2.5 ? vec3(g / max(length(g), 0.001)) : n
    } else {
      open -= max(0, h - d) / h * 0.24
    }
  }

  return vec4(n, max(0.12, open))
})

// Третій: тіні трьох ламп, 1 — світло доходить.
const shade = buffer({ size: [1024, 550], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const hit = reach.at(p.cell)
  const mat = hit.y

  if (mat < 0.5) {
    return vec4(1)
  }
  const e = eyeY(H)
  const n = shape.at(p.cell).xyz
  const z = hit.x
  const X = ((p.cell.x - 512) * 2 + 1) / NEAR * z
  const Y = e + (p.cell.y * 2 + 1 - e) / NEAR * z
  let lit = vec3(1)

  for (let k = 0; k < 3; k++) {
    const v = vec3(vec3((k < 0.5 ? vec3(-60, H * 1.2, 330) : k < 1.5 ? vec3(30, 470, 948) : vec3(-HALF - 245, BASE + 78, 668)) - vec3(X, Y, z)))
    const far = length(v)
    const q = vec3(v / far)
    const isHard = k < 1.5 || p.cell.x < 512 && (mat < 12.6 && mat > 11.5 || mat < 10.6)

    if (isHard && q.x * n.x + q.y * n.y + q.z * n.z > 0) {
      let t = 5
      let open = 1

      for (let i = 0; i < 34; i++) {
        const w = world(X + n.x * 1.5 + q.x * t, Y + n.y * 1.5 + q.y * t, z + n.z * 1.5 + q.z * t, H).x

        if (w < 0.4) {
          open = 0
          break
        }
        t += max(2, w * 0.9)

        if (t > far) {
          break
        }
      }
      lit = k < 0.5 ? vec3(open, 1, 1) : k < 1.5 ? vec3(lit.x, open, 1) : vec3(lit.x, lit.y, open)
    }
  }

  return vec4(lit, 1)
})

// Четвертий: колір. Четвертий канал: 0.1 картина (кольори — це світло на ній), 1 усе інше.
const room = buffer({ size: [1024, 550], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = (p.cell.x - 512) * 2 + 1
  const y = p.cell.y * 2 + 1

  if (y > H + 2 || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const e = eyeY(H)
  const dx = x / NEAR
  const dy = (y - e) / NEAR
  const s = x < 0 ? -1 : 1
  const hit = reach.at(p.cell)
  const form = shape.at(p.cell)
  const lit = shade.at(p.cell)
  const z = hit.x
  const mat = hit.y
  const isHit = mat > 0.5
  const X = dx * z
  const Y = e + dy * z
  const u = s < 0 ? X + HALF + MID : X - HALF - MID
  const o = abs(X) - HALF
  const n = form.xyz
  let base = vec3(0.02, 0.025, 0.03)
  let gloss = 0.05
  let kind = isHit ? 1 : 0.1

  if (isHit) {
    const wear = noise(X / 5, Y / 5, 5) * 0.6 + noise(X / 19, (Y + z) / 17, 6) * 0.4

    if (mat < 1.5) {
      base = vec3(vec3(0.066, 0.082, 0.1) * (0.72 + wear * 0.6))
      gloss = 0.25
      // потерті ребра й гвинти
      const v = Y - BASE
      const rim = min(92 - abs(u), min(v - 3, rackH(H) - 3 - v))
      base = z < NEAR + 4 && rim < 3 + wear * 3 ? vec3(0.24, 0.28, 0.32) : base
      // поділки довкола ручки
      const ka = mod(atan(v - 46, u + 46) + 6.2832, 0.3927)
      const kr = length(vec2(u + 46, v - 46))
      base = kr > 32 && kr < 37 && ka < 0.07 && z < NEAR + 4 ? vec3(0.55, 0.6, 0.62) : base
      base = z > NEAR + 22 && z < NEAR + 120 && v > 60 && v < 190 && mod(v, 11) < 4 ? vec3(base * 0.18) : base
    } else if (mat < 2.5) {
      base = vec3(0.04, 0.045, 0.052)
      gloss = 0.6
    } else if (mat < 3.5) {
      base = vec3(vec3(0.3, 0.35, 0.39) * (0.75 + wear * 0.4))
      gloss = 0.3
    } else if (mat < 4.5) {
      const grain = noise(X / 60, z / 4, 7) * 0.5 + noise(X / 9, z / 9, 8) * 0.5
      base = vec3(vec3(0.115, 0.14, 0.165) * (0.5 + grain * 0.75) * (mod(X + 300, 300) < 2 ? 0.3 : 1))
      gloss = 0.5
    } else if (mat < 5.5) {
      base = vec3(vec3(0.155, 0.185, 0.205) * (0.75 + wear * 0.42))
      gloss = 0.2
      base = z > NEAR + 40 && Y < BASE + 230 && mod(Y, 9) < 3 ? vec3(base * 0.35) : base
    } else if (mat < 6.5) {
      base = vec3(0.24, 0.28, 0.31)
      gloss = 0.9
    } else if (mat < 7.5) {
      const row = floor((Y - 63) / 92)
      const slot = floor(abs(X) / 17)
      const pick = hash(slot, row, s < 0 ? 15 : 16)
      base = z < 850 ? vec3(0.42, 0.03, 0.03) : pick > 0.7 ? vec3(0.4, 0.028, 0.03) : pick > 0.35 ? vec3(0.07, 0.085, 0.105) : vec3(0.14, 0.17, 0.19)
      const up = mod(Y - 63, 92)
      const side = mod(abs(X), 17) - 8.5
      base = z > 850 && n.z < -0.5 && abs(side) < 4 && (up > 26 && up < 38) ? vec3(0.36, 0.4, 0.42) : z > 850 && n.z < -0.5 && length(vec2(side, up - 12)) < 3 ? vec3(0.01) : base
    } else if (mat < 8.5) {
      base = vec3(0.085, 0.1, 0.12)
    } else if (mat < 9.5) {
      base = abs(Y - BASE - 20) < 2.5 ? vec3(0.45, 0.03, 0.03) : vec3(0.36, 0.42, 0.45)
      gloss = 0.4
    } else if (mat < 10.5) {
      const ru = o - 66
      const rv = z - 622
      const r = length(vec2(ru, rv))
      const a = mod(atan(rv, ru) + 0.4, 2.0944) - 1.0472
      base = r > 28 || r < 7 ? vec3(0.3, 0.35, 0.38) : r > 11 && r < 25 && abs(a) < 0.62 ? vec3(0.025, 0.03, 0.035) : vec3(0.2, 0.235, 0.26)
      gloss = 0.5
    } else if (mat < 11.5) {
      base = vec3(0.75, 0.04, 0.035)
      gloss = 0.6
    } else if (mat < 12.5) {
      // бетон: плями, шви опалубки, отвори
      const g2 = noise(X / 40, Y / 40, 11) * 0.5 + noise(X / 6, Y / 6, 12) * 0.3 + noise(X / 5, Y / 70, 13) * 0.2
      const seam = min(mod(X + 1000, 125), mod(Y + 40, 78))
      base = vec3(vec3(0.12, 0.14, 0.16) * (0.45 + g2 * 0.95) * (seam < 2.5 ? 0.3 : 1))
    } else if (mat < 13.5) {
      base = vec3(1)
    } else if (mat < 14.5) {
      base = o > 186 && z > 628 ? vec3(0.5, 0.03, 0.03) : vec3(0.2, 0.235, 0.26)
    } else {
      base = vec3(vec3(0.06, 0.074, 0.09) * (0.6 + wear * 0.8))
      gloss = 0.35
      base = mod(Y, 64) < 5 && abs(mod(X, 200) - 100) < 40 && abs(n.z) > 0.8 && wear > 0.35 ? vec3(0.17, 0.2, 0.23) : base
    }
  }
  // ---------- світло ----------
  const ray = vec3(vec3(dx, dy, 1) / length(vec3(dx, dy, 1)))
  let light = vec3(0.05, 0.068, 0.092)
  let shine = vec3(0)
  const lamp = (px: number, py: number, pz: number, tint: vec3, span: number, open: number) => {
    const v = vec3(px - X, py - Y, pz - z)
    const far = length(v)
    const q = vec3(v / far)
    const face = max(0, q.x * n.x + q.y * n.y + q.z * n.z)
    const fall = open / (1 + far * far / (span * span))
    const hx = q.x - ray.x
    const hy = q.y - ray.y
    const hz = q.z - ray.z
    const hot = max(0, (hx * n.x + hy * n.y + hz * n.z) / max(length(vec3(hx, hy, hz)), 0.001))
    const hot4 = hot * hot * hot * hot
    light = vec3(light + tint * (face * fall))
    shine = vec3(shine + tint * (hot4 * hot4 * hot4 * hot4 * fall * gloss * face))
  }
  // холодна лампа під стелею, різкі тіні
  lamp(-60, H * 1.2, 330, vec3(1.7, 2.25, 2.75), 330, lit.x)
  // бліде світло з вікна тягне тіні до нас
  lamp(30, 470, 948, vec3(1.5, 2.1, 2.7), 210, lit.y)
  // червона лампа
  if (s < 0) {
    lamp(-HALF - 245, BASE + 78, 668, vec3(17, 0.6, 0.5), 72, lit.z)
  }

  // прилади світять самі: цифри червоним, екран блідим
  if (s < 0) {
    lamp(-308, BASE + rackH(H) - 45, NEAR - 60, vec3(1.1, 0.07, 0.05), 74, 1)
  } else {
    lamp(308, BASE + 130, NEAR - 90, vec3(0.55, 0.75, 0.85), 90, 1)
  }
  const open = form.w

  if (kind < 0.5) {
    // скло: темніше під перемичкою, слабкий червоний відблиск лампи
    const top = 588 - Y
    const shade = 0.55 + 0.45 * smoothstep(0, 60, top)
    return vec4(vec3(shade), 0.1)
  }

  if (mat > 12.5 && mat < 13.5) {
    return vec4(1, 0.62, 0.5, 1)
  }

  if (mat > 10.5 && mat < 11.5) {
    const under = Y < BASE + 88 ? 1 : 0
    return vec4(vec3(0.62, 0.06, 0.055) * (0.75 + 0.5 * smoothstep(BASE + 112, BASE + 86, Y)) + vec3(0.38, 0.12, 0.1) * under, 1)
  }
  const c = vec3((base * light + shine * 0.5) * open)

  let tone = vec3(sqrt(max(c.r, 0)), sqrt(max(c.g, 0)), sqrt(max(c.b, 0)))
  let code = 1

  // заглиблені вікна з фаскою: згори тінь, знизу полиск
  if (isHit && z < NEAR + 5 && z > NEAR - 3) {
    const sink = (d: number, up: number, own: number) => {
      if (d < 0) {
        code = own
        tone = vec3(vec3(0.03, 0.032, 0.034) * (1 + up))
      } else if (d < 4) {
        tone = up > 0.2 ? vec3(tone * 0.3) : up < -0.2 ? vec3(tone * 1.35 + vec3(0.035, 0.045, 0.055)) : vec3(tone * 0.55)
      } else if (d < 6) {
        tone = vec3(tone * (up > 0.2 ? 1.25 : 0.72))
      }
    }

    if (s < 0) {
      for (let i = 0; i < 4; i++) {
        const q = pane(i, H)
        const v = y - BASE - q.x
        sink(rbox(u, v, 82, q.y, 3), abs(v) > q.y - 1 ? v / q.y : 0, 0.2 + i * 0.1)
      }
    } else {
      const v = y - GLASS
      sink(rbox(u, v, 78, 113, 9), abs(v) > 111 ? v / 113 : 0, 0.6)
    }
  }

  return vec4(tone, code)
})

// ---------- за вікном ----------
const MASTX = -298
const EYE = 34

const ground = (x: number, z: number): number => {
  const far = smoothstep(260, 900, z)
  const a = noise(x / 190 + 3, z / 230, 21)
  const b = noise(x / 62, z / 80, 22)
  const c = noise(x / 20, z / 26, 23)
  const side = smoothstep(0.12, 0.6, abs(x) / z)
  const road = smoothstep(26, 9, abs(x + 12 - sin(z / 90) * 14)) * smoothstep(420, 200, z)

  return (a * 150 + b * 52 + c * 14 + side * 62 - 24) * far + (b * 9 + c * 3) * (1 - road) * (1 - far) - 2
}

// Корпуси станції: x, z, півширина, висота.
const SHEDS = table([-70, 330, 26, 17, -26, 352, 13, 26, 66, 322, 30, 15, 104, 352, 17, 29, 148, 330, 21, 13, -118, 362, 17, 13], 'int')

const view = buffer({ size: [640, 360], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = (p.cell.x - 320) * 2 + 1
  const e = eyeY(H)
  const y = p.cell.y * 2 + 1 - e
  const dx = x / NEAR
  const dy = y / NEAR
  const fog = mix(vec3(0.33, 0.42, 0.5), vec3(0.095, 0.135, 0.18), smoothstep(-10, 210, y))
  // хмари
  const big = noise(x / 150 + y / 90, y / 34, 61) * 0.6 + noise(x / 60 - y / 80, y / 13, 62) * 0.3 + noise(x / 20, y / 6, 63) * 0.1
  let c = vec3(fog * (0.62 + big * 0.72))
  c = hash(p.cell.x, p.cell.y, 64) > 0.9965 && y > 60 ? mix(c, vec3(0.6, 0.68, 0.74), 0.6 * smoothstep(0.62, 0.4, big)) : c
  let deep = 1

  // блідий світ із кільцями
  const px = x - 152
  const py = y - 172
  const r = length(vec2(px, py))
  const ru = px * 0.94 + py * 0.34
  const rv = (py * 0.94 - px * 0.34) * 4.1
  const ring = length(vec2(ru, rv))
  const isRing = ring > 88 && ring < 150 && !(ring > 118 && ring < 123)
  const veil = 0.45 + 0.55 * smoothstep(0.75, 0.4, big)

  if (r < 66) {
    const nz = sqrt(max(0, 1 - r * r / 4356))
    const lit = clamp(px / 66 * 0.62 + py / 66 * 0.45 + nz * 0.36, 0, 1)
    const band = noise1(rv / 9, 1, 66) * 0.3 + noise1(rv / 3 + ru / 90, 2, 67) * 0.12
    const shade = isRing && rv > 0 ? 0.6 : 1
    c = mix(c, mix(vec3(0.09, 0.115, 0.145), vec3(0.62, 0.7, 0.74), lit * (0.75 + band) * shade), veil)
  }

  if (isRing && (r > 66 || rv < 0)) {
    const dark = rv < 0 && r < 84 && px < -30 ? 0.5 : 1
    c = mix(c, vec3(vec3(0.6, 0.68, 0.73) * (0.5 + 0.5 * noise1(ring / 3.4, 3, 68)) * dark), veil * (ring > 123 ? 0.55 : 0.78))
  }

  // промінь по рельєфу
  let t = 26
  let was = 26
  let isLand = false

  for (let i = 0; i < 62; i++) {
    if (EYE + dy * t < ground(dx * t, t)) {
      isLand = true
      break
    }
    was = t
    t *= 1.068
  }

  if (isLand) {
    for (let i = 0; i < 6; i++) {
      const m = (was + t) / 2

      if (EYE + dy * m < ground(dx * m, m)) {
        t = m
      } else {
        was = m
      }
    }
    const X = dx * t
    const step = 1.5 + t * 0.012
    const h = ground(X, t)
    let n = vec3(h - ground(X + step, t), step, h - ground(X, t + step))
    n = vec3(n / length(n))
    const lit = max(0, n.x * 0.72 + n.y * 0.42 - n.z * 0.3)
    const snow = smoothstep(0.62, 0.86, n.y + (noise(X / 7, t / 7, 24) - 0.5) * 0.3)
    const rut = t < 420 && abs(abs(X + 12 - sin(t / 90) * 14) - 4) < 1.4 ? 0.55 : 1
    c = vec3(mix(vec3(0.07, 0.085, 0.1), vec3(0.47, 0.59, 0.69), snow) * ((0.24 + lit * 0.95) * rut))
    deep = t / (t + 430)
    c = mix(c, vec3(0.32, 0.41, 0.49), clamp(deep * (0.92 - smoothstep(0, 90, y) * 0.32), 0, 1))
  } else {
    t = 9999
  }

  // корпуси: справжні коробки
  for (let i = 0; i < 6; i++) {
    const bx = signed(SHEDS.at(i * 4))
    const bz = signed(SHEDS.at(i * 4 + 1))
    const bw = signed(SHEDS.at(i * 4 + 2))
    const bh = signed(SHEDS.at(i * 4 + 3)) + 4
    const zx = dx > 0 ? (bx - bw) / max(dx, 0.0001) : (bx + bw) / min(dx, -0.0001)
    const zf = bz
    const inFront = abs(dx * zf - bx) < bw && EYE + dy * zf < bh && EYE + dy * zf > -12
    const inSide = zx > bz && zx < bz + 34 && EYE + dy * zx < bh && EYE + dy * zx > -12
    const at = inFront ? zf : inSide ? zx : 9999
    const zt = dy < -0.0001 ? (bh - EYE) / dy : 9999
    const inTop = zt > bz && zt < bz + 34 && abs(dx * zt - bx) < bw

    if (min(at, inTop ? zt : 9999) < t) {
      const hy = EYE + dy * at
      const hx = dx * at - bx
      const isWin = inFront && !inTop && hy > bh - 9 && hy < bh - 5 && mod(hx + 200, 8) > 4.4 && abs(hx) < bw - 3
      const lit = hash(i, floor((hx + 200) / 8), 70) > 0.6
      t = min(at, inTop ? zt : 9999)
      c = inTop && zt < at ? vec3(0.56, 0.63, 0.67) : inFront ? vec3(0.115, 0.135, 0.155) : vec3(0.19, 0.22, 0.245)
      c = isWin ? (lit ? vec3(0.95, 0.2, 0.16) : vec3(0.05, 0.06, 0.07)) : c
      deep = isWin && lit ? 0.18 : 0.42
      c = mix(c, vec3(0.32, 0.41, 0.49), deep)
    }
  }

  // великий гранований купол на вежі
  const cx = 301
  const cy = 116
  const R = 47
  const qx = (x - cx) / R
  const qy = (y - cy) / R

  if (abs(x - cx) < 17 && y < cy - 30 && y > -30) {
    c = mix(mix(vec3(0.07, 0.085, 0.1), vec3(0.2, 0.235, 0.26), smoothstep(-16, 16, x - cx)), vec3(0.32, 0.41, 0.49), 0.34)
    c = mod(y, 19) < 2 ? vec3(c * 0.7) : c
  }

  if (length(vec2(qx, qy)) < 1.2) {
    // опуклий багатогранник: площини навколо кулі
    let from = -9
    let to = 9
    let n = vec3(0, 0, -1)

    for (let i = 0; i < 34; i++) {
      const ny = 1 - (i + 0.5) / 17
      const nr = sqrt(1 - ny * ny)
      const a = i * 2.39996 + 0.7
      const nx = cos(a) * nr
      const nz = sin(a) * nr
      const d = 0.96 - qx * nx - qy * ny

      if (nz < 0) {
        const k = d / nz

        if (k > from) {
          from = k
          n = vec3(nx, ny, nz)
        }
      } else {
        to = min(to, d / max(nz, 0.0001))
      }
    }

    if (from < to && qy > -0.84) {
      const lit = max(0, n.x * 0.66 + n.y * 0.62 - n.z * 0.24)
      const wear = noise(x / 9, y / 5, 71)
      c = mix(vec3(0.075, 0.095, 0.115), vec3(0.6, 0.68, 0.72), clamp(lit * 0.95 + wear * 0.09, 0, 1))
      c = mix(c, vec3(0.32, 0.41, 0.49), 0.18)
    }
  }

  // ґратчаста щогла
  const mv = y + 40
  const mw = max(2.2, 19 - mv * 0.066)
  const mm = x - MASTX

  if (mv > 0 && mv < 248) {
    const cell = 26
    const f = mod(mv, cell) / cell
    const isPost = abs(abs(mm) - mw) < 1.6
    const isBar = abs(mm) < mw && (mod(mv, cell) < 2 || abs(mm - mw * (f * 2 - 1)) < 1.3 || abs(mm + mw * (f * 2 - 1)) < 1.3)
    const isDeck = abs(mv - 154) < 2.5 && abs(mm) < 19 || abs(abs(mm) - 17) < 3 && abs(mv - 160) < 13

    if (isPost || isBar || isDeck || mv > 225 && abs(mm) < 1.2) {
      c = mix(mm > 0 ? vec3(0.13, 0.155, 0.18) : vec3(0.035, 0.045, 0.055), vec3(0.3, 0.37, 0.42), 0.22)
    }
  }
  // розтяжки
  const wire = abs(y + 40 - 248 + abs(mm) * 1.5)
  c = wire < 1.3 && mv > 40 && mv < 240 ? mix(c, vec3(0.05, 0.065, 0.08), 0.6) : c

  return vec4(c, deep)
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

// Хмари на полотні й брижі пливуть за грубою сіткою.
const haze = buffer({ scale: 0.05, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(noise((x - time * 1.6) / 70, y / 26, 110), noise((x + time * 1.1) / 44, y / 20 + time * 0.02, 111), noise((x - time * 3) / 60, (y + time) / 40, 112), 0)
})

const BAYER = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], 'int')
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

const live: Buffer = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const isLeft = x < 0
  const u = isLeft ? x + HALF + MID : x - HALF - MID
  // груба клітинка кімнати
  const gx = floor(x / 2)
  const gy = floor(y / 2)
  const pic = room.at(vec2(gx + 512, gy))
  const busy = soft(5)
  const lang = mod(floor(held(0) / 240), 2)
  const w = y - BASE
  const e = eyeY(H)
  let c = pic.rgb
  let isRaw = false

  // напис номер k; v від нижнього рядка
  const says = (n: number, at: number, v: number): boolean => v >= 0 && v < 7 && at >= 0 && at < 128 && words.at(vec2(at, (n * 2 + lang) * 8 + v)).x > 0.5
  const digit = (d: number, at: number, v: number, s: number): boolean => {
    const cu = floor(at / s)

    return d >= 0 && cu >= 0 && cu < 5 && says(0, cu + d * 6, floor(v / s))
  }

  if (pic.a < 0.15) {
    // ---------- за вікном ----------
    const air = haze.sample(p.uv)
    const own = view.at(vec2(gx + 320, gy))
    // туман ковзає долиною
    const fog = vec3(0.28, 0.38, 0.47)
    const low = smoothstep(e + 70, e - 40, y)
    c = mix(own.rgb, fog, clamp((air.r * 0.9 + air.g * 0.5 - 0.45) * (0.16 + low * 0.5) * (0.5 + own.a), 0, 0.6))
    // лампи на щоглі: дихають, а коли працюю, частіше
    for (let i = 0; i < 2; i++) {
      const lx = MASTX
      const ly = e + (i < 1 ? 206 : 116)
      const far = length(vec2(gx * 2 + 1 - lx, gy * 2 + 1 - ly))
      const on = smoothstep(0.05, 0.95, 0.5 + 0.5 * sin(time * (0.8 + busy) + i * 2.1))

      if (far < 44) {
        const f = 1 - far / 44
        c = far < (i < 1.5 ? 3 : 2) ? mix(vec3(0.35, 0.05, 0.05), vec3(1, 0.24, 0.2), on) : vec3(c + vec3(0.6, 0.04, 0.045) * (f * f * f * (i < 1.5 ? 1 : 0.4) * (0.25 + on * 0.75)))
      }
    }
    // сніг: від дрібного далекого до великих пластівців під самим склом, вітер його колише
    for (let n = 0; n < 6; n++) {
      const span = 9 + n * 5
      const qx = gx + 512 + time * (3 + n * 3) + sin(time * 0.45 + n * 1.7) * (2 + n)
      const qy = gy + time * (7 + n * 5)
      const a = floor(qx / span)
      const b = floor(qy / span)
      const su = floor(qx - a * span - 1 - hash(a, b, 130 + n) * (span - 4))
      const sv = floor(qy - b * span - 1 - hash(a, b, 140 + n) * (span - 4))
      const big = n > 3.5 ? 2 : 1

      if (su >= 0 && su < big && sv >= 0 && sv < big) {
        c = mix(c, vec3(0.78, 0.86, 0.92), 0.34 + n * 0.09)
      }
    }
    c = vec3(c * pic.rgb)
  } else if (pic.a > 0.15 && pic.a < 0.25) {
    // годинник
    const v = w - rackH(H) + 43
    const h = mod(held(1), 24)
    const m = mod(floor(held(0) / 2), 60)
    const n = u < -33 ? 0 : u < 0 ? 1 : u < 36 ? 2 : 3
    const mid = n < 0.5 ? -52 : n < 1.5 ? -19 : n < 2.5 ? 19 : 52
    const d = n < 0.5 ? floor(h / 10) : n < 1.5 ? mod(h, 10) : n < 2.5 ? floor(m / 10) : mod(m, 10)
    const lit = figure(d, u - mid, v)
    const isDot = abs(abs(v) - 8) < 2.1 && abs(u - v * 0.09) < 2.1
    const glow = 1 / (1 + (abs(v) + max(0, abs(u) - 60)) * 0.045)
    c = lit > 1.5
      ? vec3(1, 0.19, 0.11)
      : lit > 0.5 ? vec3(0.15, 0.03, 0.024)
        : isDot ? mix(vec3(0.3, 0.05, 0.04), vec3(1, 0.19, 0.11), 0.5 + 0.5 * sin(time * 3.1416))
          : vec3(vec3(0.15, 0.02, 0.016) * glow)
    c = mod(y, 2) < 1 ? vec3(c * 0.88) : c
    isRaw = true
  } else if (pic.a > 0.25 && pic.a < 0.35) {
    // спектр і його слід
    const v = rackH(H) - 75 - w
    const bin = floor((u + 74) / 3)
    const gap = mod(u + 74, 3) < 2
    const near = bin / 49
    const lane = (at: number, wide: number): number => max(0, 1 - abs(near - at) / wide)
    const power = (row: number): number => {
      const hum = 0.08 + 0.34 * noise(bin / 1.4, row / 2.2, 91)
      const keyed = hash(floor(row / 5), 4, 92) > 0.35 ? 1 : 0.12
      const talk = busy * (lane(0.58, 0.1) * (0.5 + 0.5 * hash(bin, floor(row / 2), 93)) * keyed + lane(0.36, 0.04) * 0.7)

      return hum * (0.5 + 0.7 * noise(bin / 5, row / 16, 94)) + lane(0.2, 0.025) * 0.5 + lane(0.83, 0.03) * 0.34 * keyed + talk
    }
    const now = floor(time * 9)
    c = vec3(0.025, 0.032, 0.04)

    if (v < 32) {
      const lift = mix(power(-now), power(-now - 1), 1 - (time * 9 - now)) * 30
      const isOn = 31 - v < lift && gap && v >= 0
      const heat = clamp((31 - v) / 26, 0, 1)
      c = isOn ? mix(vec3(0.3, 0.4, 0.47), vec3(0.95, 0.3, 0.22), smoothstep(0.35, 0.75, heat)) : mod(v, 8) < 1 ? vec3(0.06, 0.075, 0.09) : c
    } else if (v > 34) {
      const s = power(floor((v - 34) / 2) - now)
      const age = 1 - (v - 34) / 110
      const cool = mix(vec3(0.02, 0.028, 0.038), vec3(0.36, 0.47, 0.55), smoothstep(0.08, 0.6, s))
      c = vec3(mix(cool, vec3(1, 0.42, 0.32), smoothstep(0.55, 1, s)) * (0.45 + 0.55 * age))
    } else {
      c = vec3(0.3, 0.09, 0.08)
    }
    c = abs(u - (soft(8) - 50) * 0.65625 + 78) < 0.6 && mod(v, 4) < 2 ? mix(c, vec3(0.9, 0.24, 0.18), 0.55) : c
    isRaw = true
  } else if (pic.a > 0.35 && pic.a < 0.45) {
    // табло: частота й що грає
    const v = w - 125
    const seat = u < -41 ? floor((u + 77) / 12) : 3
    const tune = station()
    const khz = floor(soft(8) + 0.5)
    const at = u < -41 ? u + 77 - seat * 12 : u + 35
    const isInk = tune > 0.5 && u > -78 && digit(seat < 0.5 ? (khz > 99.5 ? floor(khz / 100) : -1) : seat < 1.5 ? mod(floor(khz / 10), 10) : seat < 2.5 ? mod(khz, 10) : 0, at, v + 7, 2) || tune > 0.5 && abs(u + 39.5) < 1 && v >= -7 && v < -5
    const isUnit = says(3, u + 14, v - 1)
    const song = says(24 + tune, u + 14, v + 8)
    const bar = floor((u - 14) / 4)
    const level = tune < 0.5 ? 0 : 0.35 + 0.35 * sin(time * 1.3) + 0.25 * sin(time * 2.9)
    c = vec3(0.06, 0.022, 0.022)
    c = isInk ? vec3(1, 0.36, 0.24) : song ? vec3(0.86, 0.32, 0.23) : isUnit ? vec3(0.5, 0.17, 0.13) : c
    c = u > 13 && u < 78 && v > 1 && v < 7 && mod(u - 14, 4) < 3 ? (bar / 16 < level ? (bar > 12 ? vec3(1, 0.2, 0.14) : vec3(0.82, 0.32, 0.24)) : vec3(0.16, 0.055, 0.05)) : c
    c = mod(y, 2) < 1 ? vec3(c * 0.88) : c
    isRaw = true
  } else if (pic.a > 0.45 && pic.a < 0.55) {
    // шкала
    const v = w - 96
    const t = mod(u + 78, 26)
    const s = mod(u + 78, 5.2)
    const hunt = (soft(8) - 50) * 0.65625 - 78 + 0.5 * sin(time * 0.9)
    c = vec3(vec3(0.66, 0.58, 0.42) * (0.95 - abs(v) * 0.028 - abs(u) * 0.0035))

    if (v > 3 && t < 1 || v > 6 && s < 1 || abs(v - 2) < 0.6) {
      c = vec3(0.13, 0.08, 0.045)
    } else if (says(4, u + 128 - 142, v + 8) || digit(5, u + 76, v + 8, 1) || digit(0, u + 70, v + 8, 1)) {
      c = vec3(0.26, 0.1, 0.05)
    }
    c = abs(u - hunt) < 1.1 ? vec3(0.92, 0.09, 0.05) : u - hunt > 0 && u - hunt < 4 ? vec3(c * 0.62) : c
    isRaw = true
  } else if (pic.a > 0.55 && pic.a < 0.65) {
    // сторінка стану на моніторі: s рахує рядки згори
    const s = GLASS + 107 - y
    const at = u + 70
    const bone = vec3(0.82, 0.89, 0.91)
    const pale = vec3(0.46, 0.54, 0.58)
    const red = vec3(0.98, 0.29, 0.21)
    const beam = mod(s + time * 22, 300)
    let ink = vec3(0)
    let isInk = false
    const pen = (tone: vec3) => {
      ink = tone
      isInk = true
    }
    const far = length(vec2(u / 80, (s - 107) / 113))
    c = mix(vec3(0.075, 0.098, 0.1), vec3(0.022, 0.03, 0.034), smoothstep(0.15, 1.15, far))
    c = beam < 40 ? vec3(c + vec3(0.02, 0.026, 0.03) * (1 - beam / 40)) : c
    const kept = held(0)

    if (s < 22) {
      if (says(19, at, 14 - s)) {
        pen(pale)
      } else if (s > 18.5 && s < 19.5 && at >= 0 && at < 140) {
        pen(vec3(pale * 0.6))
      } else if (at > 128 && at < 134 && s > 8 && s < 14) {
        pen(mix(vec3(0.2, 0.06, 0.05), red, 0.5 + 0.5 * sin(time * 1.6)))
      }
    } else if (s < 46) {
      // стан: приймає чи мовчить
      const v = s - 35
      const isIn = abs(u) < 70 && abs(v) < 9
      const isEdge = isIn && (abs(u) > 69 || abs(v) > 8)
      const isWord = says(busy > 0.5 ? 5 : 6, u + 64, 3 - v)
      const span = abs(u) > 38 && abs(u) < 66
      const swing = busy > 0.5 ? 1 + 5 * abs(sin(time * 2.6 + floor(u / 3) * 1.3)) * (0.5 + 0.5 * hash(floor(u / 3), 1, 96)) : 0.6

      if (isIn) {
        c = mix(c, vec3(0.8, 0.17, 0.12), busy * 0.95)
      }

      if (isWord) {
        pen(mix(bone, vec3(0.06, 0.02, 0.02), busy))
      } else if (span && abs(v) < swing && mod(u + 90, 3) < 2) {
        pen(mix(vec3(pale * 0.7), vec3(0.2, 0.03, 0.03), busy))
      } else if (isEdge) {
        pen(mix(vec3(pale * 0.7), red, busy))
      }
    } else if (s < 146) {
      // три міри: п'ять годин, тиждень, розмова
      const n = floor((s - 52) / 32)
      const v = s - 52 - n * 32
      const box = held(2 + min(n, 1))
      const away = n < 1.5 ? floor(box / 101) : 0
      const isKnown = away < 9.5
      const share = n > 1.5 ? mod(floor(held(4) / 2), 51) * 2 : isKnown ? mod(box, 101) : 0
      const isHot = share > 79.5
      const seat = floor((at - 94) / 12)
      const d = seat < 0.5 ? (share < 100 ? -1 : 1) : seat < 1.5 ? (share < 10 ? -1 : mod(floor(share / 10), 10)) : mod(share, 10)

      if (n >= 0) {
        if (says(7 + n, at, 7 - v)) {
          pen(bone)
        } else if (isKnown && seat >= 0 && seat < 3 && digit(d, at - 95 - seat * 12, 15 - v, 2)) {
          pen(isHot ? red : bone)
        } else if (isKnown && says(18, at - 135 + 64, 15 - v) && v > 8) {
          pen(pale)
        } else if (n < 1.5 && isKnown) {
          const edge = lang > 0.5 ? 58 : 68

          if (says(10, at, 17 - v) || says(11 + n, at - edge - (away < 0.5 ? 14 : 8), 17 - v)) {
            pen(vec3(pale * 0.85))
          } else if (away > 0.5 ? digit(away, at - edge, 17 - v, 1) : digit(11, at - edge, 17 - v, 1) || digit(1, at - edge - 6, 17 - v, 1)) {
            pen(red)
          }
        }

        if (v > 20.5 && v < 25.5 && at >= 0 && at < 140) {
          const done = soft(n) * 1.4
          const tick = mod(at, 4) < 3
          pen(at < done && tick ? (isHot ? red : at > done - 4 ? vec3(1, 0.5, 0.4) : bone) : tick && v > 22 && v < 24 ? vec3(pale * 0.42) : c)
        }
      }
    } else if (s < 150) {
      if (s < 149 && s > 147.5 && at >= 0 && at < 140) {
        pen(vec3(pale * 0.6))
      }
    } else {
      // робота, запити, справи, фокус
      const n = floor((s - 153) / 13)
      const v = 8 - (s - 153 - n * 13)
      const hold = mod(floor(held(5) / 5), 102)
      const worked = hold < 60 ? hold * 5 : hold * 15 - 600
      const count = mod(floor(held(6) / 2), 128)
      const asked = count < 100 ? count : count * 10 - 900
      const pair = floor(held(1) / 24)
      const total = floor((sqrt(8 * pair + 1.5) - 1) / 2)
      const did = pair - total * (total + 1) / 2
      const hours = floor(worked / 60)
      const rest = mod(worked, 60)

      if (n >= 0 && n < 5) {
        const from = 139
        const figureAt = (d: number, place: number): boolean => digit(d, at - from + floor(place * 6 + 0.5) - 1, v, 1)

        if (says(n < 0.5 ? 15 : n < 1.5 ? 20 : n < 2.5 ? 21 : n < 3.5 ? 13 : 14, at, v)) {
          pen(pale)
        } else if (n < 0.5) {
          if (figureAt(mod(rest, 10), 1) || figureAt(floor(rest / 10), 2) || digit(mod(hours, 10), at - from + 22, v, 1) || hours > 9.5 && digit(floor(hours / 10), at - from + 28, v, 1) || abs(at - from + 15) < 0.6 && (v === 2 || v === 4)) {
            pen(bone)
          }
        } else if (n < 1.5) {
          if (figureAt(mod(asked, 10), 1) || asked > 9.5 && figureAt(mod(floor(asked / 10), 10), 2) || asked > 99.5 && figureAt(floor(asked / 100), 3)) {
            pen(bone)
          }
        } else if (n < 2.5) {
          // токени: дві цифри й порядок
          const t = floor(held(7) / 2) + 200
          const e = floor(t / 100)
          const two = t - e * 100
          const a = floor(two / 10)
          const b = mod(two, 10)
          const big = e > 3.5

          if (says(big ? 23 : 22, at - from + 5, v)) {
            pen(pale)
          } else if (e === 4 ? figureAt(b, 2) || figureAt(a, 3.6) || at - from > -15.5 && at - from < -13.5 && v < 2 && v >= 0 : e === 3 || e === 6 ? figureAt(0, 2) || figureAt(b, 3) || figureAt(a, 4) : figureAt(b, 2) || figureAt(a, 3)) {
            pen(bone)
          }
        } else if (n < 3.5) {
          const k = floor((at - 50) / 9)

          if (figureAt(total, 1) || figureAt(10, 2) || figureAt(did, 3)) {
            pen(bone)
          } else if (k >= 0 && k < total && mod(at - 50, 9) < 6 && v >= 0 && v < 6) {
            const isRim = mod(at - 50, 9) < 1 || mod(at - 50, 9) > 4.5 || v < 1 || v > 4.5

            if (k < did || isRim) {
              pen(k < did ? red : pale)
            }
          }
        } else {
          const isOn = held(4) > 101.5
          const isRest = kept > 479.5

          if (!isOn || isRest) {
            if (says(isRest ? 17 : 16, at - 139 + 128, v)) {
              pen(isRest ? bone : vec3(pale * 0.85))
            }
          } else if (at >= 50 && at < 139 && v >= 1 && v < 6 && mod(at - 50, 10) < 8) {
            pen((at - 50) / 89 < soft(3) ? red : vec3(pale * 0.3))
          }
        }

        // крапки між назвою і числом
        if (!isInk && v === 0 && mod(at, 4) < 1 && at > 52 && at < (n < 2.5 ? 98 : 0)) {
          pen(vec3(pale * 0.5))
        }
      }
    }
    c = isInk ? ink : c
    c = vec3(c * (mod(y, 2) < 1 ? 0.88 : 1.03) * (1 - 0.35 * smoothstep(0.85, 1.35, far)))
    isRaw = true
  } else if (isLeft && w > 8 && w < 90 && abs(u) < 100) {
    // цифри на клавішах і риска на ручці: обидві ближчі за корпус
    const bz = (NEAR - 13) / NEAR
    const ku = x * bz + HALF + MID - 41
    const kv = e + (y - e) * bz - BASE - 47
    const col = floor(ku / 29 + 0.5)
    const row = kv > 0 ? 0 : 1
    const isLit = col + 2 + row * 3 === station()
    const qx = ku - col * 29
    const qy = kv + (row < 0.5 ? -15 : 15)

    if (isLit && abs(col) < 1.5 && abs(qx) < 12 && abs(qy) < 11.5) {
      c = vec3(vec3(0.6, 0.05, 0.045) + vec3(0.36, 0.14, 0.11) / (1 + (qx * qx + qy * qy) * 0.02))
      isRaw = true
    }

    if (abs(col) < 1.5 && digit(col + 2 + row * 3, floor(qx + 4.5), floor(qy + 7), 2)) {
      c = isLit ? vec3(1, 0.85, 0.82) : vec3(c * 0.22)
      isRaw = true
    }
    const kz = (NEAR - 29) / NEAR
    const ru = x * kz + HALF + MID + 46
    const rv = e + (y - e) * kz - BASE - 46
    const a = (soft(8) - 150) * 0.0234375
    const ahead = ru * sin(a) + rv * cos(a)

    if (ahead > 4 && ahead < 15 && abs(ru * cos(a) - rv * sin(a)) < 1.6) {
      c = vec3(0.92, 0.95, 0.95)
    }
  } else if (isLeft && says(1, u + 80, w - rackH(H) + 14) && abs(u) < 84) {
    c = vec3(0.6, 0.67, 0.7)
    isRaw = true
  }

  // темніше під чатом і до країв, далі груба палітра з візерунком
  const mid = length(vec2((p.uv.x - 0.5) * 1.5, p.uv.y - 0.54))
  const calm = smoothstep(HALF + 34, HALF - 40, abs(x + 0.5))

  // пара над чашкою
  if (!isLeft && pic.a > 0.9 || !isLeft && pic.a < 0.15) {
    const su = x - (HALF + 230) * NEAR / 640 + 2
    const sv = y - 58

    if (sv > 0 && sv < 84 && abs(su) < 26) {
      const q = su + sin(sv * 0.09 - time * 1.1) * (2 + sv * 0.09) + sin(sv * 0.21 - time * 1.7) * 2
      c = vec3(c + vec3(0.2, 0.24, 0.27) * (smoothstep(4 + sv * 0.08, 0, abs(q)) * smoothstep(84, 10, sv) * 0.6))
    }
  }

  if (!isRaw) {
    c = vec3(c * (1 - 0.5 * smoothstep(0.45, 1, mid)) * (1 - calm * 0.36))
    const b = (signed(BAYER.at(mod(gx, 4) + mod(gy, 4) * 4)) + 0.5) / 16
    c = vec3(floor(c.r * 26 + b) / 26, floor(c.g * 26 + b) / 26, floor(c.b * 26 + b) / 26)
  }

  return vec4(clamp(c, 0, 1), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [view, reach, shape, shade, room, words, spin, haze, live, show] })
