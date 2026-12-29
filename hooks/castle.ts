import {
  abs, buffer, clamp, composer, floor, int, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time, unsigned, values,
  vec2, vec3, vec4,
} from 'claude-code/shader'

// Зимовий замок за чатом; y росте вгору. CELL — скільки клітинок малюнка в одній точці екрана.
// art: нерухома частина, рахується один раз. haze: хмари й туман на грубій сітці. live: усе, що рухається.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x5b7fc4, 0x6a92d0, 0x7aa4dc, 0x8bb4e4, 0x9cc3ec, // 0 небо
  0x4d78b8, 0x5f8fcb, 0x6f9fd8, 0x85b3e2, 0xa8d5ec, 0xdef4f6, 0x000000, // 5 гори: тіло й сніг
  0x131f42, 0x1b2c58, 0x27407a, 0x34548f, 0x466da8, 0x6189bd, 0x000000, // 12 скелі
  0x0e1630, 0x151e3c, 0x202d54, 0x30416c, 0x485c86, 0x6b7d9e, 0x929fb4, 0xbcc6cf, // 19 сірий камінь
  0x2b2d44, 0x403f52, 0x595660, 0x746d6e, 0x948b83, 0xb3a99c, 0x000000, // 27 бурий камінь
  0x7fb0dc, 0xe6f6fa, // 34 сніг
  0x141f42, 0x1d2c56, // 36 ялини
  0xffd98a, 0xf7a953, 0xb8643a, // 38 світло
  0xa32e44, 0x451f38, 0x0c1228, // 41 полотно й передній план
  0x6f9fd6, 0x5485c6, 0x3d6bae, 0x2a5192, // 44 ліс у тумані
], 'int')

const col = (i: number) => {
  const c = PAL.at(i)

  return vec3(signed(int((c >> 16) & 255)) / 255, signed(int((c >> 8) & 255)) / 255, signed(int(c & 255)) / 255)
}

const hash = (x: number, y: number, s: number): number => {
  const a = int(int(x) * 374761393 + int(y) * 668265263 + int(s) * 974711)
  const b = int(int(a ^ (a >>> 13)) * 1274126177)

  return unsigned(int(b ^ (b >>> 16))) / 4294967296
}

const line = (x: number, s: number): number => {
  const i = floor(x)
  const f = x - i

  return mix(hash(i, 0, s), hash(i + 1, 0, s), f * f * (3 - 2 * f))
}

const noise = (x: number, y: number, s: number): number => {
  const i = floor(x)
  const j = floor(y)
  const f = x - i
  const g = y - j
  const u = f * f * (3 - 2 * f)

  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), g * g * (3 - 2 * g))
}

const fbm = (x: number, y: number, s: number): number =>
  noise(x, y, s) * 0.5 + noise(x * 2, y * 2, s + 1) * 0.27 + noise(x * 4, y * 4, s + 2) * 0.15 + noise(x * 8, y * 8, s + 3) * 0.08

// Те саме для рядка: коли y ціле, двовимірний шум зводиться до двох точок.
const noise1 = (x: number, y: number, s: number): number => {
  const i = floor(x)
  const f = x - i

  return mix(hash(i, y, s), hash(i + 1, y, s), f * f * (3 - 2 * f))
}

const fbm1 = (x: number, y: number, s: number): number =>
  noise1(x, y, s) * 0.5 + noise1(x * 2, y * 2, s + 1) * 0.27 + noise1(x * 4, y * 4, s + 2) * 0.15 + noise1(x * 8, y * 8, s + 3) * 0.08

// Мод повідомляє ширину чату й поле збоку: сцена стає там, де справді стоять повідомлення.
const room = values({ pane: [0, 3072], gutter: [0, 1024], light: [0, 1], warm: [0, 1] })

// Світло за годинником: light — від ночі (0) до дня (1), warm — наскільки близько світанок чи захід.
const daylight = () =>
  vec3(mix(vec3(0.27, 0.35, 0.56), vec3(1), room.light) * mix(vec3(1), vec3(1.12, 0.87, 0.84), room.warm))

// Наскільки клітинок замок опущено від початкового малюнка.
const sink = (H: number) => floor(H * 0.075)

const column = (W: number) => {
  const rest = max(0, size.x - room.pane)
  const from = rest < 330 ? rest : 242
  const isTold = composer.z - composer.x > 0.12
  const isKnown = room.pane > 200

  return vec2(
    isTold ? composer.x * W : isKnown ? (from + room.gutter) * CELL : W / 2 - HALF,
    isTold ? composer.z * W : isKnown ? (from + room.pane - room.gutter) * CELL : W / 2 + HALF,
  )
}

// Гори: спокійні сині площини, сніг лежить смугами вздовж схилу й звисає зубцями.
const mount = (x: number, y: number, px: number, py: number, wide: number, calm: number, s: number): number => {
  const side = x < px ? -1 : 1
  const t = (x - px) * side
  const top = py - t * wide + (fbm1(x / 34, 4, s) - 0.5) * 52 + (hash(floor(x / 3), 1, s) - 0.5) * 5 - 6 * smoothstep(0, 9, t)

  if (y > top) {
    return -9
  }
  const fall = top - y
  const h = hash(floor(x / 2), 3, s)
  const yy = y + floor(h * h * 13) - 3
  const c = yy + t * wide * 0.86 + (noise(x / 24, y / 24, s + 3) - 0.5) * 14
  const a = 1 - abs(noise(t / 40, c / 12, s + 11) * 2 - 1)
  const b = 1 - abs(noise((t + yy * 0.7) / 26, (yy - t * 0.5) / 15, s + 17) * 2 - 1)
  const field = noise(t / 60, c / 34, s + 23)
  const limit = calm + 0.42 * smoothstep(0, 150, fall)
  const snow = max(a, b - 0.12) + (field - 0.5) * 0.55

  if (snow > limit || fall < (calm > 0.7 ? 1 : 4 + 7 * h)) {
    return snow > limit + 0.17 || fall < 7 ? 5 : 4
  }
  const v = 1.55 + (noise(t / 44, c / 26, s + 31) - 0.5) * 2.6 - side * 0.35 - fall / 260

  return clamp(floor(v + 0.5), 0, 3)
}

// Ліс на пасмі: зубчаста стіна ялин, далека й тиха.
const ridge = (x: number, y: number, base: number, slant: number, tree: number, s: number): number => {
  const gap = tree * 0.36
  const g = floor(x / gap)
  let hit = y < base + slant * x + (fbm1(x / 80, 3, s + 5) - 0.5) * tree * 2.4 ? 1 : 0

  for (let i = -2; i < 3; i++) {
    const a = g + i
    const cx = (a + 0.2 + 0.6 * hash(a, 1, s)) * gap
    const ground = base + slant * cx + (fbm1(cx / 80, 3, s + 5) - 0.5) * tree * 2.4
    const h = tree * (0.5 + 0.8 * hash(a, 2, s))
    const t = ground + h - y

    if (t > 0 && abs(x - cx) < t * 0.15 + mod(floor(t), 4) * 0.5) {
      hit = 1
    }
  }

  return hit
}

// Ялина з рваними лапами: 1 темна, 2 світліша, 3 сніг, 0 повз.
const pine = (x: number, y: number, cx: number, base: number, h: number, s: number): number => {
  const u = abs(x - cx)
  const side = x < cx ? 1 : 2
  const t = base + h - y - u * 0.12

  if (y < base - 3 || t < -5) {
    return 0
  }

  if (u < 1 + h / 150 && (t < h * 0.2 || y < base + h * 0.12)) {
    return 1
  }
  const row = floor(t / 6)
  const inRow = t - row * 6
  const r = hash(row, side, s)
  const reach = (2 + t * 0.29) * (0.42 + 0.72 * r) * (inRow < 1 ? 0.78 : inRow < 3 ? 1 : inRow < 4 ? 0.72 : 0.42) + (hash(floor(x / 2), row, s + 5) - 0.5) * 3

  if (t < 0 || y < base + 4 || u > reach) {
    return 0
  }
  const n = hash(floor(x / 4), row, s + 3)

  return inRow < 1 && n < 0.36 && u > reach * 0.35 ? 3 : inRow < 3 && n > 0.72 ? 2 : 1
}

// Мур: короткі горизонтальні цеглини, плями різного каменю. Відповідь — номер кольору.
const masonry = (x: number, y: number, shade: number, s: number): number => {
  const row = floor(y / 3)
  const at = x + hash(row, 4, s) * 9
  const size = 5 + floor(hash(row, 5, s) * 4)
  const cell = floor(at / size)
  const one = hash(cell, row, s)
  const patch = fbm(x / 34, y / 44, s + 6)
  const kind = fbm(x / 25, y / 20, s + 9)
  const joint = mod(y, 3) < 1 && hash(cell, row, s + 1) < 0.5 || at - cell * size < 1 && one < 0.35
  const v = 2.7 + (patch - 0.5) * 11 + (one - 0.5) * 1.9 - shade - (joint ? 1.2 : 0)

  return kind > 0.52 ? 27 + clamp(floor(v), 0, 5) : 20 + clamp(floor(v), 0, 6)
}

// Кругла вежа: ряди каменю вигинаються вгору, бо дивимося знизу.
const tower = (x: number, y: number, x0: number, w: number, y0: number, y1: number, head: number, s: number): number => {
  const over = floor(head * 0.2)
  const mid = x0 + w / 2
  const k = (x - mid) / (w / 2 + over)
  const arc = floor((1 - k * k) * w * 0.075)
  const v = y - arc
  const isHead = v > y1 - head
  const lean = isHead ? over : v > y1 - head - over ? over - (y1 - head - v) : 0
  const half = w / 2 + max(0, floor(lean))

  if (abs(x - mid) >= half || y < y0 || v > y1 + 9) {
    return -1
  }
  const u = (x - mid + half) / (half * 2)
  const shade = 3.4 * smoothstep(0.4, 1, u) + 1.7 * smoothstep(0.1, 0, u) - 0.5

  if (v > y1) {
    const m = mod(x - x0 + 40, 15)

    return m > 9 ? (v < y1 + 2 ? 34 : -1) : v > y1 + 7 ? (m < 7 ? 35 : 34) : masonry(x, v, shade - 0.4, s)
  }

  if (isHead) {
    return v < y1 - head + 2 || v > y1 - 3 && v < y1 - 1 ? 20 : masonry(x, v, shade + 0.35, s + 1)
  }

  if (lean > 0) {
    return mod(x - x0, 7) < 3 ? 19 : 21
  }

  return masonry(x, v, shade, s)
}

// Вікна: відступ від лівого краю чату, висота, пів ширини, довжина; від'ємна довжина — світиться.
const WINDOWS = table([
  [-140, 0.7, 4, 15], [-128, 0.7, 4, 15], [-101, 0.69, 4, -14], [-141, 0.572, 6, -23], [-104, 0.582, 3, 9], [-91, 0.582, 3, 9],
  [-103, 0.52, 4, -13], [-143, 0.49, 3, 8], [-60, 0.375, 3, -11],
])

const windowAt = (l: number, y: number, H: number): number => {
  let out = 0

  for (let k = 0; k < 9; k++) {
    const q = WINDOWS.at(k)
    const u = abs(l - q.x)
    const v = y - floor(q.y * H)
    const tall = abs(q.w)

    if (u <= q.z && v >= -2 && v < tall + q.z) {
      const isIn = u < q.z && v >= 0 && v < tall + q.z - 1 - max(0, u - 1) * 1.3
      out = isIn ? (q.w > 0 ? 2 : u < 0.5 || abs(v - floor(tall * 0.55)) < 0.5 ? 4 : 3) : 1
    }
  }

  return out
}

// Скеля з гранчастих брил: тон грані, тріщини, сніг на полицях.
const rock = (ax: number, ay: number, s: number): number => {
  const x = ax + (noise(ax / 7, ay / 9, s) - 0.5) * 9
  const y = ay + (noise(ax / 13, ay / 5, s + 1) - 0.5) * 15
  const gx = floor(x / 25)
  const gy = floor(y / 43)
  let first = 99
  let second = 99
  let tone = 0
  let dx = 0
  let dy = 0

  for (let j = -1; j < 2; j++) {
    for (let i = -1; i < 2; i++) {
      const a = gx + i
      const b = gy + j
      const u = x - (a + 0.1 + 0.8 * hash(a, b, s + 2)) * 25
      const v = y - (b + 0.1 + 0.8 * hash(a, b, s + 3)) * 43
      const d = abs(u + v * 0.22) + abs(v) * 0.5

      if (d < first) {
        second = first
        first = d
        tone = hash(a, b, s + 4)
        dx = u
        dy = v
      } else if (d < second) {
        second = d
      }
    }
  }
  const crack = second - first

  if (dy > 12 && crack < 6 && abs(dx) < 9 && tone > 0.5 && hash(floor(ax / 5), floor(ay / 2), s + 6) < 0.6) {
    return 9
  }

  return 1 + tone * 2.6 - dx * 0.06 + dy * 0.035 - (crack < 1.4 ? 1.1 : 0) + (noise(ax / 4, ay / 9, s + 5) - 0.5) * 2.6
}

const cliff = (x: number, y: number, s: number, dark: number): number => {
  const v = rock(x, y, s)

  return v > 8 ? 35 : 12 + clamp(floor(v - dark), 0, 5)
}

const plateau = (l: number, H: number): number =>
  floor(H * 0.3 - 15 * smoothstep(-70, 26, l) + 7 * smoothstep(-90, -190, l) + (noise1(l / 21, 5, 640) - 0.5) * 7)

const lower = (l: number, H: number): number => floor(H * 0.135 + 34 * smoothstep(-216, -96, l) + 9 * smoothstep(-90, -52, l) + (noise1(l / 26, 5, 650) - 0.5) * 6)

// У четвертому каналі — матеріал: 0 небо, 0.2 гори, 0.3–0.4 ліс у тумані, 0.6 замок і скелі, 0.8 світло, 1 ялини спереду.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const W = art.size.x
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(W / 2)
  const y = p.cell.y

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 260) {
    return vec4(0)
  }
  const l = x + HALF
  const r = x - HALF
  let c = vec3(0)
  let kind = 0
  const paint = (i: number, k: number) => {
    c = col(i)
    kind = k
  }
  const wood = (tree: number, k: number) => {
    if (tree > 0.5) {
      paint(tree > 2.5 ? 35 : 35 + tree, k)
    }
  }

  // гори: дві далекі вершини ліворуч, велика праворуч
  const a = mount(x, y, -415, H * 1.0, 0.95, 0.56, 300)
  const b = mount(x, y, -205, H * 0.99, 0.82, 0.57, 320)
  const far = b > -8 ? b : a

  if (far > -8) {
    paint(5 + far, 0.2)
  }
  const big = mount(x, y, 330, H * 1.07, 0.62, 0.58, 340)

  if (big > -8) {
    paint(5 + max(0, big - (big > 3.5 ? 0 : 1)), 0.2)
  }
  const low = mount(x, y, 40, H * 0.6, 0.36, 0.76, 360)

  if (low > -8) {
    paint(5 + max(0, low - 1), 0.22)
  }

  // ліс у тумані спускається від замку в долину
  if (ridge(x, y, H * 0.36, -0.1, 19, 400) > 0.5) {
    paint(44, 0.3)
  }

  if (ridge(x, y, H * 0.29, 0.07, 24, 410) > 0.5) {
    paint(45, 0.32)
  }

  if (ridge(x, y, H * 0.19, -0.09, 31, 420) > 0.5) {
    paint(46, 0.36)
  }

  if (ridge(x, y, H * 0.1, 0.06, 38, 430) > 0.5) {
    paint(47, 0.4)
  }

  // скелі праворуч
  const wall = 26 + (fbm1(y / 50, 5, 500) - 0.5) * 78 + (noise1(y / 6, 3, 505) - 0.5) * 9 + 46 * smoothstep(0.36, 0.56, y / H) - 34 * smoothstep(0.24, 0, y / H)
  const roof = H * (0.47 + 0.17 * smoothstep(40, 210, r)) + (fbm1(x / 34, 7, 510) - 0.5) * 54 + (hash(floor(x / 4), 1, 512) - 0.5) * 4

  for (let k = 0; k < 4; k++) {
    wood(pine(x, y, HALF + 88 + k * 37, H * (0.5 + 0.037 * k), 74 + 40 * hash(k, 1, 520), 530 + k), 0.6)
  }

  if (r > wall && y < roof) {
    const isTop = roof - y < 3 + 4 * noise1(x / 6, 2, 545)
    paint(isTop ? 35 : cliff(x, y, 540, 0.2 + smoothstep(60, 210, r) * 0.9), 0.6)
  }

  const sunk = y + sink(H)

  {
  const y = sunk
  // темний ліс за вежею
  if (l < 30) {
    if (l < -150 && ridge(l, y, H * 0.4, -0.16, 58, 660) > 0.5) {
      paint(hash(floor(x / 5), floor(y / 2), 661) < 0.02 ? 34 : 36, 0.6)
    }

    for (let k = 0; k < 8; k++) {
      const tree = pine(l, y, -354 + k * 26 + 9 * hash(k, 1, 668), H * (0.4 - 0.012 * k - 0.05 * mod(k, 2)), 168 - 34 * mod(k, 2) - 6 * k, 670 + k)

      if (tree > 0.5) {
        paint(tree > 2.5 ? 34 : tree > 1.5 ? 37 : mod(k, 2) > 0.5 ? 43 : 36, 0.6)
      }
    }
  }

  // вежа, прибудова, вікна
  if (l > -190 && l < 0) {
    const main = tower(l, y, -160, 82, H * 0.26, H * 0.845, 44, 600)

    if (main > 0) {
      paint(main, 0.6)
    }
    const side = tower(l, y, -88, 46, H * 0.24, H * 0.445, 15, 610)

    if (side > 0) {
      paint(side, 0.6)
    }

    const open = windowAt(l, y, H)

    if (open > 0.5) {
      paint(open > 3.5 ? 40 : open > 2.5 ? 38 : open > 1.5 ? 19 : 21, open > 2.5 ? 0.8 : 0.6)
    }
  }

  // виступ скелі, на якому стоїть замок
  const top = plateau(l, H)
  const rim = 40 - (top - y) * 0.36 - 22 * smoothstep(30, 90, top - y) + (noise1(y / 9, 11, 565) - 0.5) * 16

  if (y < top && l < rim) {
    paint(top - y < 3 ? 35 : cliff(x, y, 570, 0.3 + 1.1 * smoothstep(26, -120, l - rim)), 0.6)
  }

  // парапет зі сніговими шапками
  if (l > -52 && l < 38 && y >= top - 7 && y < top + 9) {
    const m = mod(l + floor(noise1(l / 9, 1, 641) * 3), 12)
    const v = y - top

    if (v < 3 || m < 8) {
      paint(v > 6 || v > 1 && v < 3 && m >= 8 ? 35 : masonry(l, y, 1.7, 645), 0.6)
    }
  }
  wood(pine(l, y, -6, top - 3, H * 0.225, 700), 0.6)

  // нижній мур із брамою
  const lane = lower(l, H)

  if (l < -34 && y < lane + 8 && y > lane - 70 - 14 * noise1(l / 12, 2, 655)) {
    const m = mod(l + 3, 13)
    const v = y - lane

    if (v < 1 || m < 8) {
      paint(v > 5 || v > -2 && v < 1 && m >= 8 ? 35 : masonry(l, y, 1.5 + smoothstep(-70, -216, l), 656), 0.6)
    }
  }
  const gate = abs(l + 104)
  const arch = lane - 13 - max(0, gate - 5) * 1.3

  if (gate < 14 && y > lane - 52 && y < arch + 4) {
    const isIn = gate < 11 && y < arch
    paint(isIn ? (mod(l, 5) < 1 || mod(y, 8) < 1 ? 40 : y < lane - 38 ? 39 : 38) : gate > 12 ? 24 : 22, isIn ? 0.8 : 0.6)
  }

  }

  // передній план
  const ground = H * 0.02 + (abs(x) / 400) * H * 0.045 + (fbm1(x / 40, 13, 720) - 0.5) * 20

  if (y < ground) {
    paint(ground - y < 2 && noise1(x / 9, 1, 725) > 0.5 ? 34 : 43, 1)
  }

  for (let k = 0; k < 9; k++) {
    const isLeft = k < 5
    const n = isLeft ? k : k - 5
    const cx = isLeft ? -HALF - 210 + n * 41 + 12 * hash(k, 3, 730) : HALF + 206 - n * 50 + 12 * hash(k, 3, 730)
    const tall = isLeft ? (n > 1.5 && n < 3.5 ? 30 : 128 - n * 17 + 24 * hash(k, 5, 730)) : 206 - n * 46
    const tree = pine(x, y, cx, -8, tall, 740 + k)

    if (tree > 0.5) {
      paint(tree > 2.5 ? (isLeft ? 36 : 34) : tree > 1.5 ? (isLeft ? 42 : 36) : 43, 1)
    }
  }

  return vec4(c, kind)
})

// Повільні хмари й туман рахуються на грубій сітці: у 64 рази менше роботи.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    fbm((x - time * 4) / 95, y / 21, 110),
    fbm((x + time * 7) / 120, y / 17, 140) * 0.58 + fbm((x - time * 11) / 80, y / 13, 145) * 0.42,
    fbm((x - time * 24) / 58, (y - x * 0.2) / 13, 130),
    noise(x / 18, (y - time * 15) / 19, 171),
  )
})

// Однакове для всього стовпчика рахується раз на стовпчик.
const lanes = buffer({ size: [2048, 2], float: 32, filter: 'nearest' }, p => {
  const x = p.cell.x - 1024
  const n = p.cell.y

  return vec4(
    15 * sin(x / 62 + time * 0.16 + n * 2) + 7 * sin(x / 23 - time * 0.23 + n), 52 + 34 * line(x / 9 + time * 0.5, 128 + n), 0.55 + 0.45 * line(x / 4 - time * 0.7, 131 + n),
    sin(time * 1.1 + floor(x / 60)) * line((x - time * 30) / 110, 101) * 2.4,
  )
})

// Спільне для всього кадру: мерехтіння вогнів рахується раз, а не для кожної клітинки.
const pulse = buffer({ size: [10, 1], float: 32, filter: 'nearest' }, p => vec4(line(time * 2 + p.cell.x * 9, 151), line(time * 7 + p.cell.x * 5, 160), 0, 0))
const beat = (n: number): vec4 => pulse.at(vec2(n, 0))

const live = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const l = x + HALF
  const fetch = (ax: number, ay: number) => art.at(vec2(ax + floor(art.size.x / 2), ay))
  const air = haze.sample(p.uv)

  // передні ялини ледь хитаються, верхівки сильніше
  const sway = floor(lanes.at(vec2(x + 1024, 0)).a * smoothstep(0, 0.32, y / H) + 0.5)
  const still = fetch(x, y)
  const moved = sway !== 0 ? fetch(x + sway, y) : still
  const pic = moved.a > 0.95 ? moved : still.a > 0.95 ? fetch(x + sway * 3, y) : still
  let c = pic.rgb

  // небо, хмари, зорі
  if (pic.a < 0.1) {
    const t = floor(clamp((y / H - 0.62) * 2.7, 0, 1) * 14 + 0.5) / 14
    c = mix(mix(vec3(0.55, 0.72, 0.9), vec3(0.31, 0.43, 0.71), t), mix(vec3(1, 0.74, 0.6), vec3(0.55, 0.45, 0.72), t), room.warm * 0.85)
    const edge = haze.sample(vec2(p.uv + vec2(0.004, 0.008))).r

    if (air.r > 0.5) {
      c = mix(c, air.r > edge ? vec3(0.62, 0.77, 0.92) : vec3(0.45, 0.6, 0.84), floor(smoothstep(0.5, 0.66, air.r) * 5 + 0.5) * 0.11)
    }
    const star = hash(floor(x / 3), floor(y / 3), 120)

    if (star < 0.005 && air.r < 0.5 && mod(x, 3) < 1 && mod(y, 3) < 1) {
      c = mix(c, vec3(1), 0.4 + 0.45 * sin(time * (0.7 + star * 200) + star * 9000))
    }
  }

  // вітер зриває порошу з вершин
  if (pic.a < 0.25 && y > H * 0.55) {
    c = mix(c, vec3(0.9, 0.97, 1), floor(smoothstep(0.54, 0.78, air.b) * 5 + 0.4) * 0.07)
  }

  // туман у долині
  if (pic.a < 0.45) {
    const m = smoothstep(0.56, 0.34, y / H) * smoothstep(0, 0.16, y / H)
    c = mix(c, vec3(0.55, 0.74, 0.93), clamp(floor((air.g - 0.3) * m * 22 + 0.5) * 0.07, 0, 0.6))
  }

  // день і ніч: усе, що не світиться саме, бере колір неба
  const amb = daylight()
  const dark = 1 - room.light

  if (pic.a < 0.75 || pic.a > 0.9) {
    if (pic.a > 0.15 && pic.a < 0.25) {
      // на світанку й заході вершини рожевіють
      c = mix(c, vec3(c * vec3(1.16, 0.84, 0.84) + vec3(0.06, 0, 0)), room.warm * smoothstep(0.45, 0.9, y / H))
    }
    const moonlit = pic.a > 0.15 && pic.a < 0.25 ? smoothstep(0.62, 0.95, c.g) * dark * smoothstep(0.35, 0.8, y / H) : 0
    c = vec3(c * mix(amb, vec3(0.5, 0.6, 0.82), moonlit * 0.75))
  }

  if (pic.a < 0.1) {
    c = vec3(c * mix(vec3(1), vec3(0.62, 0.62, 0.72), dark))
    const star = hash(floor(x / 2), floor(y / 2), 125)

    if (star < 0.012 && air.r < 0.52) {
      c = mix(c, vec3(0.9, 0.95, 1), dark * (0.35 + 0.4 * sin(time * (0.5 + star * 90) + star * 9000)))
    }

    // місяць
    const mx = x + HALF + 90
    const my = y - floor(H * 0.945)
    const disc = mx * mx + my * my
    const halo = max(0, 1 - disc / 2600)
    c = vec3(c + vec3(0.5, 0.62, 0.85) * (floor(halo * halo * 6) * 0.05 * dark))

    if (disc < 122) {
      const crater = noise(mx / 4, my / 4, 127) > 0.62 ? 0.84 : 1
      c = mix(c, vec3(vec3(0.96, 0.97, 0.9) * crater), (mx - 5) * (mx - 5) + (my - 3) * (my - 3) < 90 ? dark : dark * 0.35)
    }
  }

  // полярне сяйво
  if (pic.a < 0.25 && dark > 0.02) {
    const veil = (n: number) => {
      const lane = lanes.at(vec2(x + 1024, n))
      const up = (y - (H * (0.76 + 0.07 * n) + lane.r)) / lane.g
      const ray = lane.b

      return up > 0 && up < 1 ? floor((1 - up) * smoothstep(0, 0.12, up) * ray * 7 + 0.5) / 7 : 0
    }
    const back = pic.a < 0.1 ? 1 : 0.22
    c = vec3(c + vec3(0.1, 0.62, 0.48) * (veil(0) * dark * 0.6 * back) + vec3(0.42, 0.24, 0.66) * (veil(1) * dark * 0.5 * back))
  }

  const sunk = y + sink(H)

  {
  const y = sunk
  // вікна мерехтять, навколо тепле сяйво
  if (pic.a > 0.75 && pic.a < 0.9) {
    c = vec3(c * (0.86 + 0.14 * line(time * 2.4 + floor(x / 14) * 7, 150)))
  }
  const halo = (hx: number, hy: number, wide: number, s: number) => {
    const u = (l - hx) / wide
    const v = (y - hy) / wide
    const f = max(0, 1 - u * u - v * v)
    c = vec3(c + vec3(1, 0.55, 0.22) * (floor(f * f * 6 + 0.4) * mix(0.05, 0.024, room.light) * (0.75 + 0.35 * beat(s).r)))
  }

  if (l < 40 && l > -230 && pic.a > 0.5) {
    for (let n = 0; n < 9; n++) {
      const q = WINDOWS.at(n)

      if (q.w < 0) {
        halo(q.x, q.y * H + 8, 32, n)
      }
    }
    halo(-104, lower(-104, H) - 34, 52, 9)
  }

  // смолоскипи: два на вежі, два біля брами
  if (l < 0 && l > -200) {
    for (let n = 0; n < 4; n++) {
      const fx = n < 1 ? -172 : n < 2 ? -66 : n < 3 ? -124 : -84
      const fy = floor(n < 2 ? H * 0.765 : lower(-104, H) - 24)
      const u = l - fx
      const v = y - fy
      const tall = 8 + 4 * beat(n).g
      const lean = sin(time * 6 + n + v * 0.4) * v * 0.12
      const w = 3.3 * (1 - v / tall)

      if (v >= -7 && v < 0 && abs(u) < 1) {
        c = col(19)
      }

      if (v >= 0 && v < tall && abs(u - lean) < w) {
        c = v < tall * 0.35 && abs(u - lean) < w * 0.55 ? vec3(1, 0.95, 0.72) : v < tall * 0.65 ? col(38) : col(39)
      }
    }
  }

  // прапор на вежі: синій із золотою смугою
  const fu = l + 116
  const fv = y - floor(H * 0.845) - 5

  if (fu > -2 && fu < 54 && fv >= 0 && fv < 62) {
    const wave = sin(fu * 0.19 - time * 5) * min(3.6, fu * 0.16) - fu * 0.1
    const fold = sin(fu * 0.19 - time * 5 + 1.1)
    const f = fv - 34 - wave
    const tall = 20 - fu * 0.12
    const long = 47 - 6 * abs(f / tall - 0.5) + 3 * sin(f * 1.7)

    if (fu >= 0 && fu < 2) {
      c = col(fv > 59 ? 38 : 19)
    } else if (fu >= 2 && fu < long && f >= 0 && f < tall) {
      const part = f / tall
      const cloth = part > 0.38 && part < 0.6 ? (fold > -0.2 ? vec3(0.96, 0.78, 0.38) : vec3(0.76, 0.56, 0.26)) : fold > 0.3 ? vec3(0.33, 0.52, 0.82) : fold > -0.5 ? vec3(0.23, 0.39, 0.68) : vec3(0.15, 0.27, 0.52)
      c = vec3(cloth * amb)
    }
  }

  // димок над прибудовою
  const rise = (y - H * 0.47) / (H * 0.24)

  if (rise > 0 && rise < 1 && pic.a < 0.5) {
    const thick = 1 - abs(l + 46 - (y - H * 0.47) * 0.3 - sin(y / 14 - time) * 4) / (5 + 20 * rise)
    c = mix(c, vec3(vec3(0.8, 0.88, 0.97) * amb), clamp(floor((air.a - 0.2) * max(thick, 0) * (1 - rise) * 10 + 0.5) * 0.09, 0, 0.55))
  }

  }

  // птахи кружляють над долиною
  if (pic.a < 0.5 && y > H * 0.6 && room.light > 0.4) {
    for (let n = 0; n < 7; n++) {
      const a = time * 0.21 + n * 0.33
      const u = abs(x - floor(sin(a) * 270 + n * 9))
      const flap = floor(sin(time * 8 + n * 1.9) * 2 + 0.5)

      if (u < 5 && y === floor(H * 0.76 + sin(a * 2.3 + n) * 26 - n * 4) + floor(u * flap / 3)) {
        c = col(13)
      }
    }
  }

  // сніг: п'ять шарів різної глибини
  for (let n = 0; n < 5; n++) {
    const span = 17 + n * 12
    const qx = x + time * (5 + n * 7) + sin(time * 0.5 + n * 1.7) * (4 + n * 4)
    const qy = y + time * (13 + n * 13)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const u = floor(qx - a * span - 1 - hash(a, b, 180 + n) * (span - 5))
    const v = floor(qy - b * span - 1 - hash(a, b, 186 + n) * (span - 5))
    const w = n < 2 ? 1 : n < 4 ? 2 : 3

    if (u >= 0 && u < w && v >= 0 && v < w && (n < 4 || u === 1 || v === 1)) {
      c = mix(c, vec3(vec3(0.95, 0.99, 1) * mix(amb, vec3(1), 0.35)), 0.45 + n * 0.13)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, lanes, pulse, live, show] })
