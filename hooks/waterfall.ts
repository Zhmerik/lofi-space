import {
  abs, buffer, clamp, composer, cos, floor, fract, int, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time, unsigned,
  values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Водоспад за чатом; y росте вгору. CELL — скільки клітинок малюнка в одній точці екрана.
// art: нерухома частина, рахується один раз. haze: хмари, промені й туман на грубій сітці. live: усе, що рухається.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x101a33, 0x16263f, 0x1a3a48, 0x1f5049, 0x2f6b4b, 0x4c8a4a, 0x77a84a, 0xa9c552, 0xdce27a, // 0 листя
  0x4f9d98, 0x63b09f, 0x7fc4a8, 0xa2d8b2, 0xc6e8bf, // 9 далекий ліс
  0x131d38, 0x1a2848, 0x23365a, 0x2f486c, 0x436080, // 14 скеля
  0x2a2233, 0x46323a, 0x6a483f, 0x8f6547, 0xb58758, 0xdcb684, // 19 каміння
  0x3c829d, 0x5097b0, 0x67acc0, 0x83c1cf, 0xa6d8de, 0xcdeef0, 0xf6ffff, // 25 вода
  0x154c6c, 0x1a6886, 0x22869c, 0x2ea4ae, 0x49c2bf, 0x7fdfd3, 0xcbf9ef, // 32 озеро
  0x55bfe2, 0x72d0ea, 0x96e0ee, 0xbcecf0, 0xddf6f2, // 39 небо
  0x93c9d8, 0xacd8e2, // 44 гори
  0x1d141c, 0x38242a, 0x553629, 0x774d31, 0x9c6d42, 0xc39258, // 46 дерево хатинки
  0x2b2f3c, 0x3d4a50, 0x56685f, 0x718470, // 52 дах
  0xffe2a0, 0xffc062, 0xe08a3c, // 56 світло у вікнах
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
  vec3(mix(vec3(0.22, 0.31, 0.52), vec3(1), room.light) * mix(vec3(1), vec3(1.12, 0.87, 0.84), room.warm))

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

// Візерунок 4 на 4 для плавних переходів між сусідніми кольорами.
const WEAVE = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
const dither = (x: number, y: number): number => (WEAVE.at(mod(x, 4) + mod(y, 4) * 4) + 0.5) / 16

// Крони складено з куль різного розміру; відповідь — освітлення, або -9, де листя немає.
const crown = (x: number, y: number, far: number, H: number, big: number): number => {
  const lip = H * 0.86
  const gx = floor(x / big)
  const gy = floor(y / (big * 0.8))
  let best = -999
  let shade = -9

  for (let j = -1; j < 2; j++) {
    for (let i = -1; i < 2; i++) {
      const a = gx + i
      const b = gy + j
      const h = hash(a, b, 11 + far)
      const cx = (a + 0.2 + 0.6 * h) * big
      const cy = (b + 0.2 + 0.6 * hash(a, b, 12 + far)) * big * 0.8
      const r = big * (0.62 + 0.3 * hash(a, b, 13 + far))
      const d = abs(cx) - HALF
      const isTree = far > 1.5 ? true : far > 0.5
        ? cy < lip + 6 + 26 * smoothstep(40, 260, abs(cx)) + 12 * h && cy > lip - 40
        : d > 20 + max(0, cy - lip) * 1.25 - 26 * smoothstep(0.32, 0.12, cy / H)
      const nx = (x - cx) / r
      const ny = (y - cy) / (r * 0.86)
      const e = nx * nx + ny * ny
      const order = h * big * 0.7 - cy

      if (isTree && e < 1 && order > best) {
        best = order
        shade = ny * 0.95 - nx * 0.35 + (1 - e) * 0.35
      }
    }
  }

  return shade
}

const leaf = (x: number, y: number, H: number, w: number, h: number, s: number): number => {
  const row = floor(y / h)
  const sx = x + floor(hash(row, 3, s) * w)
  const a = floor(sx / w)
  const px = (a + 0.5) * w - floor(hash(row, 3, s) * w)
  const py = (row + 0.5) * h
  const rnd = hash(a, row, s + 5)
  const wx = px + (noise(px / 13, py / 11, 85) - 0.5) * 30
  const wy = py + (noise(px / 11, py / 13, 86) - 0.5) * 24
  const wide = crown(wx, wy, 0, H, 58)

  if (wide < -8) {
    return -9
  }
  const small = crown(wx, wy, 2, H, 23)
  const t = py / H
  const light = 3.3 * smoothstep(0.5, 0.97, t) + 1.9 * smoothstep(0.34, 0.1, t) - 0.9

  return 2.1 + light + wide * 2 + (small < -8 ? -0.7 : small * 1.25) + (rnd - 0.5) * 2.3
}

const ROCKS = table([
  [-236, 0.155, 34, 21], [-268, 0.1, 42, 20], [-206, 0.115, 17, 10], [-176, 0.045, 24, 11], [232, 0.15, 32, 20], [262, 0.09, 40, 20],
  [204, 0.1, 18, 11], [170, 0.04, 26, 12], [-92, 0.15, 11, 5], [104, 0.155, 13, 6], [-30, 0.02, 20, 8], [66, 0.012, 14, 6],
])

const stone = (x: number, y: number, H: number): number => {
  let out = -9

  for (let k = 0; k < 12; k++) {
    const q = ROCKS.at(k)
    const nx = (x - q.x) / q.z
    const ny = (y - q.y * H) / q.w
    const n = fbm(x / 13 + k * 9, y / 9, 40)
    const e = nx * nx + ny * ny

    if (e < 0.72 + (n - 0.5) * 0.9) {
      out = 2.3 + ny * 2.4 - nx * 0.9 + (n - 0.5) * 4.5
    }
  }

  return out
}

const gapAt = (x: number, y: number, H: number): number => {
  const c = -76 + (line(y / 34, 70) - 0.5) * 10
  const w = 10 + 5 * line(y / 21, 71) - 13 * smoothstep(0.52, 0.36, y / H)

  return abs(x - c) < w ? 1 : 0
}

// Хатинка на дереві праворуч. u — від стовбура, v — від помосту. Відповідь — номер кольору або -1.
const wood = (u: number, v: number, wide: number, tone: number): number =>
  46 + clamp(floor(tone + (hash(floor(u / wide), floor(v / 5), 801) - 0.5) * 1.7 + (noise(u / 3, v / 9, 802) - 0.5) * 1.4 - (mod(u, wide) < 1 ? 1.4 : 0)), 0, 5)

const house = (u: number, v: number): number => {
  const roof = 54 - abs(u + 4) * 0.62
  const isRoof = v > 40 && v < 40 + roof && abs(u + 4) < 62
  const isWall = u > -44 && u < 36 && v >= 5 && v < 60 && v < 40 + roof

  // димар
  if (u > 14 && u < 25 && v > 62 && v < 94) {
    return v > 90 ? 24 : 19 + clamp(floor(1.4 + 2 * hash(floor((u + mod(floor(v / 4), 2) * 3) / 6), floor(v / 4), 803) - (mod(v, 4) < 1 ? 1 : 0)), 0, 4)
  }

  // гонт на даху, місцями мох
  if (isRoof) {
    const row = floor((v + abs(u + 4) * 0.62) / 5)
    const at = u + mod(row, 2) * 3
    const n = hash(floor(at / 6), row, 804)

    if (v > 34 + roof || v < 43 && abs(u + 4) > 56) {
      return 50
    }

    return noise(u / 13, v / 8, 805) > 0.62 ? 3 + floor(n * 3) : 52 + clamp(floor(n * 2.6 + (u < -4 ? 1 : 0) - (mod(v + abs(u + 4) * 0.62, 5) < 1 ? 1.4 : 0)), 0, 3)
  }

  // кругле вікно під дахом
  const o = abs(u + 4) * abs(u + 4) + (v - 62) * (v - 62)

  if (o < 64 && v < 40 + roof) {
    return o > 40 ? 50 : abs(u + 4) < 0.6 || abs(v - 62) < 0.6 ? 58 : 56
  }

  if (isWall) {
    const a = abs(u + 24)
    const b = v - 17

    if (a < 11 && b > -3 && b < 19) {
      return a > 8 || b < 0 || b > 16 ? 50 : a < 0.6 || abs(b - 8) < 0.6 ? 58 : b < 4 + 2 * sin(u * 0.9) ? 5 : 56 + (b < 7 ? 1 : 0)
    }
    const d = abs(u - 14)

    if (d < 10 && v < 33 - max(0, d - 4) * 0.9) {
      return d > 7 || v > 30 ? 46 : u > 18 && abs(v - 16) < 1 ? 56 : d < 3 && v > 20 && v < 26 ? 57 : wood(u, v, 4, 1.5)
    }

    return u < -42 || u > 34 ? 47 : wood(v, u, 6, 2.9 - (v > 34 ? 1.2 : 0) + (u < -30 ? 0.6 : 0))
  }

  // поміст, балки, перила
  if (abs(u) < 74 && v >= 0 && v < 5) {
    return v > 3 ? 51 : wood(u, v, 9, 2.6 - (v < 1 ? 1.6 : 0))
  }

  if (abs(u) > 42 && abs(u) < 74 && v >= 5 && v < 22) {
    return v > 18 && v < 21 ? 50 : mod(u, 8) < 2 ? (v > 20 ? -1 : 48) : v > 10 && v < 12 ? 48 : -1
  }
  const beam = abs(abs(u) - 16 - (v + 40) * 1.15)

  if (v < 0 && v > -40 && beam < 3) {
    return beam < 1 ? 49 : 47
  }

  // мотузкова драбина
  if (v < 0 && v > -112 && u > 55 && u < 68) {
    return u < 57 || u > 66 ? 49 : mod(v, 8) < 2 ? 50 : -1
  }

  // стовбур
  const half = 15 + 3.5 * noise1(v / 16, 1, 806) + 15 * smoothstep(-70, -150, v)

  if (v < 0 && abs(u) < half) {
    const k = u / half
    const bark = noise((u + 5 * noise1(v / 19, 2, 807)) / 3.2, v / 21, 808)

    return bark > 0.7 && k < 0.2 ? 5 : 46 + clamp(floor(2.7 - k * 1.7 + (bark - 0.5) * 4.6), 0, 4)
  }

  return -1
}

// У четвертому каналі — матеріал: 1 листя, 0.8 квітка, 0.6 камінь, 0.4 далечінь, 0 вода й небо.
// Полотно ширше за вікно: коли чат зсувається, з боків є що показати.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const W = art.size.x
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(W / 2)
  const y = p.cell.y

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 260) {
    return vec4(0)
  }
  const lip = H * 0.86
  const d = abs(x) - HALF
  const di = dither(x, y) - 0.5
  let c = vec3(0)
  let kind = 0

  // далекі гори й ліс над краєм
  const peak = lip + 8 + 50 * smoothstep(46, 0, abs(x + 28)) + 34 * smoothstep(50, 0, abs(x - 34)) + (fbm1(x / 16, 2, 50) - 0.5) * 22

  if (y > lip - 4 && y < peak) {
    c = col(fbm(x / 14 + y / 30, y / 26, 52) + di * 0.2 > 0.52 ? 45 : 44)
    kind = 0.4
  }
  const fx = floor(x / 3) * 3 + 1
  const fy = floor(y / 2) * 2
  const back = y > lip - 30 ? crown(fx + (noise(fx / 8, fy / 8, 56) - 0.5) * 14, fy + (noise(fx / 7, fy / 7, 57) - 0.5) * 12, 1, H, 34) : -9

  if (back > -8) {
    c = col(9 + clamp(floor(1.6 + back * 1.7 + (hash(fx, fy, 55) - 0.5) * 1.8), 0, 4))
    kind = 0.4
  }

  // скеля за водою й обабіч
  if (y < lip && y > H * 0.17 && (d > -14 || gapAt(x, y, H) > 0.5)) {
    const n = fbm(x / 15, y / 34, 60)
    const m = fbm((x + 2) / 15, (y - 2) / 34, 60)
    const isBrown = y > lip - 34 - 26 * line(x / 9, 63)
    const v = clamp(floor((isBrown ? 1.8 : 1.5) + (m - n) * 26 + (n - 0.5) * 3 + di), 0, 4)
    c = col((isBrown ? 19 : 14) + v)
    kind = 0.6
  }

  // густе листя: дрібні мазки, поверх них рідші великі
  const one = leaf(x, y, H, 4, 3, 80)
  const two = leaf(x, y, H, 7, 4, 90)

  if (one > -8) {
    let v = one

    if (two > -8 && hash(floor(x / 7), floor(y / 4), 95) < 0.3) {
      v = two + 0.8
    }
    c = col(clamp(floor(v), 0, 8))
    kind = 1
    const bloom = hash(floor(x / 5), floor(y / 5), 97)

    if (y < H * 0.34 && y > 6 && bloom < (x > 0 ? 0.035 : 0.012)) {
      const lx = mod(x, 5) - 2
      const ly = mod(y, 5) - 2

      if (abs(lx) + abs(ly) < 2.5) {
        c = abs(lx) + abs(ly) < 0.5 ? vec3(1, 0.87, 0.5) : x > 0 ? (bloom < 0.02 ? vec3(0.73, 0.44, 0.9) : vec3(0.93, 0.6, 0.86)) : vec3(0.97, 0.9, 0.5)
        kind = 0.8
      }
    }
  }
  const s = y < H * 0.21 ? stone(x, y, H) : -9

  if (s > -8 && kind < 0.7) {
    c = col(19 + clamp(floor(s + di), 0, 5))
    kind = 0.6
  }

  // хатинка в просвіті між кронами
  const u = x - HALF - 112
  const v = y - floor(H * 0.36)
  const hole = (u * u) / 7900 + ((v - 38) * (v - 38)) / 5300 + (fbm(u / 17, v / 15, 820) - 0.5) * 0.75

  if (u > -120 && u < 130 && y > H * 0.07 && y < H * 0.7) {
    const plank = house(u, v)
    const cover = hash(floor(x / 6), floor(y / 4), 821)

    if (plank > -1 && (v > -8 || cover > 0.16 || kind < 0.68)) {
      c = col(plank)
      kind = plank > 55 ? 0.67 : 0.65
    } else if (hole < 1 && kind > 0.68) {
      // затінене листя за хатинкою
      c = col(clamp(floor(0.6 + 2.2 * hole + (hash(floor(x / 5), floor(y / 3), 822) - 0.5) * 1.6), 0, 3))
      kind = 1
    }
  }

  return vec4(c, kind)
})

// Хмари, туман і промені на грубій сітці: у 64 рази менше роботи.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL
  const slant = x + y * 0.55

  return vec4(
    fbm((x - time * 3.2) / 80, (y + x * 0.16) / 11, 110),
    fbm((x + time * 5) / 46, (y - time * 15) / 30, 160),
    fbm((x - time * 6) / 24, (y - time * 22) / 17, 165),
    noise1(slant / 34 + time * 0.05, 0, 180) * noise1(slant / 13, 0, 181),
  )
})

const LAMPS = table([[-54, 53], [-80, 40], [-108, 31], [-131, 29], [54, 53], [78, 44]])

// Нерівні краї струменів залежать лише від рядка.
const rungs = buffer({ size: [2048, 1], once: true, float: 32, filter: 'nearest' }, p => vec4(line(p.cell.x / 13, 120), line(p.cell.x / 13, 121), line(p.cell.x / 60, 130), 0))

// Спільне для всього кадру: мерехтіння вогнів рахується раз, а не для кожної клітинки.
const pulse = buffer({ size: [6, 1], float: 32, filter: 'nearest' }, p => vec4(line(time * 1.1 + p.cell.x * 4, 831), line(time * 1.6, 830), 0, 0))
const beat = (n: number): vec4 => pulse.at(vec2(n, 0))

const live = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y

  // Малюнок стоїть там, де повідомлення, навіть коли збоку відкрито панель.
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const air = haze.sample(p.uv)
  const lip = H * 0.86
  const foot = floor(clamp(composer.w * H + 30, H * 0.15, H * 0.24))
  const di = dither(x, y) - 0.5
  const fetch = (ax: number, ay: number) => {
    return art.at(vec2(ax + floor(art.size.x / 2), ay))
  }

  // листя гойдається хвилями вітру
  const gust = line((x - time * 26 + y * 0.4) / 70, 101)
  const wave = sin(time * 1.7 + floor(y / 9) * 0.55 + floor(x / 17) * 0.9)
  const still = fetch(x, y)
  const swing = still.a > 0.75 ? floor(wave * (0.4 + gust * 1.7) + 0.5) : 0
  const got = still.a > 0.75 ? fetch(x + swing, y + (gust > 0.62 && swing > 0.5 ? 1 : 0)) : still
  const pic = got.a > 0.35 ? got : still
  let c = pic.rgb

  if (pic.a > 0.9) {
    c = vec3(c * (0.94 + 0.2 * smoothstep(0.45, 0.85, gust)))
  }

  // небо з хмарами
  if (pic.a < 0.2 && y >= lip - 6) {
    const v = 4.2 - (y - lip) / (H - lip) * 4.4
    c = col(39 + clamp(floor(v + di * 1.1 + 2.6 * smoothstep(0.52, 0.72, air.r)), 0, 4))
    c = mix(c, vec3(c * vec3(1.25, 0.78, 0.68) + vec3(0.1, 0, 0)), room.warm * 0.85)
  }

  // вода падає
  const rung = rungs.at(vec2(y, 0))
  const edge = HALF + 7 + ((x < 0 ? rung.r : rung.g) - 0.5) * 9
  const isGap = gapAt(x, y, H) > 0.5
  const isFall = pic.a < 0.7 && abs(x) < edge && y < lip + 1 && y > foot - 12 && !isGap

  if (isFall) {
    const lane = floor(x / 2)
    const wide = floor(x / 7 + rung.b * 0.6)
    const h = hash(lane, 1, 131)
    const body = 0.6 * line(x / 21 + y / 900, 132) + 0.4 * line(x / 9, 133)
    const a = line((y + time * (105 + 60 * h)) / (38 + 34 * hash(lane, 2, 131)), 200 + lane)
    const b = line((y + time * 92) / 84, 900 + wide)
    const core = smoothstep(70, 0, abs(x + 6)) * 0.8
    let v = 1.9 + (body - 0.5) * 6 + (a - 0.5) * 2.5 + (b - 0.5) * 2 + core
    v += 3 * smoothstep(foot + 105, foot, y) + 2.2 * smoothstep(lip - 11, lip, y)
    v -= 1.1 * smoothstep(edge - 12, edge, abs(x))
    c = col(25 + clamp(floor(v + di * 0.9), 0, 6))
    const run = fract((y + time * 128) / 116 + hash(lane, 5, 140))
    const chance = 0.1 + 0.6 * smoothstep(lip - 150, lip, y)

    if (run < 0.02 + 0.05 * h && hash(lane, 6, 141) < chance) {
      c = col(31)
    }
  }

  // озеро
  const isPool = y <= foot && pic.a < 0.35
  const deep = clamp((foot - y) / foot, 0, 1)

  if (isPool) {
    const s = 11 + 24 * deep
    const a = noise((x + time * 10) / s, y * 0.62 + sin(time * 0.6) * 0.3, 150)
    const b = noise((x - time * 7) / (s * 0.6), y * 0.4, 151)
    let v = 3 + (a - 0.5) * 4.6 + (b - 0.5) * 2.6 - 1.7 * deep - abs(x) / 230 + 2.6 * smoothstep(20, 0, foot - y)
    const near = max(fetch(x, y + 3).a, max(fetch(x - 4, y).a, fetch(x + 4, y).a))

    if (near > 0.5 && near < 0.7) {
      v += 1.6 + 1.2 * sin(time * 1.8 + x * 0.3)
    }
    const g = hash(floor(x / 6), y, 155)
    v += g < 0.05 ? 3 * max(0, sin(time * (0.8 + g * 14) + g * 900)) : 0
    c = col(32 + clamp(floor(v + di * 0.7), 0, 6))
  }

  // туман і бризки біля підніжжя
  const up = y - foot
  const dome = 1 - (x * x) / 74000 - (up > 0 ? (up * up) / 8200 : (up * up) / 700)

  if (dome > -0.8 && pic.a < 0.95) {
    const f = clamp(floor((dome * 1.15 + (air.g - 0.5) * 2 + (air.b - 0.5) * 1.1 - 0.16) * 5 + di * 1.2) / 5, 0, 0.94)
    c = mix(c, mix(vec3(0.6, 0.79, 0.86), vec3(0.97, 1, 1), smoothstep(0.25, 0.8, f)), f)
  }
  const spot = floor(x / 5)
  const age = fract(time * (0.45 + 0.4 * hash(spot, 1, 170)) + hash(spot, 2, 170))
  const jump = floor(foot + 4 + 210 * age * (1 - age) * (0.35 + 0.65 * hash(spot, floor(time * 0.5), 171)))

  if (abs(x) < 185 && abs(y - jump) < 1 && mod(x, 5) < 2) {
    c = col(31)
  }

  // промені світла
  c = vec3(c + vec3(1, 0.95, 0.7) * (floor(smoothstep(0.32, 0.72, air.a) * smoothstep(0.2, 1, y / H) * room.light * (1 + room.warm) * 5 + di) * (pic.a < 0.2 && y > lip ? 0.008 : 0.026)))

  // день і ніч; вода ловить місячне світло, вікна хатинки світять самі
  const amb = daylight()
  const dark = 1 - room.light

  if (pic.a < 0.66 || pic.a > 0.69) {
    c = vec3(c * mix(amb, vec3(0.42, 0.56, 0.84), isFall || isPool ? dark * 0.6 : dome > -0.2 ? dark * 0.45 : 0))
  }

  if (pic.a < 0.2 && y > lip) {
    c = vec3(c * mix(1, 0.62, dark))
    const star = hash(floor(x / 2), floor(y / 2), 125)

    if (star < 0.014) {
      c = mix(c, vec3(0.92, 0.96, 1), dark * (0.35 + 0.4 * sin(time * (0.5 + star * 90) + star * 9000)))
    }
    const mx = x - 120
    const my = y - floor(H * 0.955)
    const disc = mx * mx + my * my
    const ring = max(0, 1 - disc / 2300)
    c = vec3(c + vec3(0.5, 0.62, 0.8) * (floor(ring * ring * 6) * 0.05 * dark))

    if (disc < 101) {
      c = mix(c, vec3(vec3(0.98, 0.97, 0.88) * (noise(mx / 4, my / 4, 127) > 0.62 ? 0.86 : 1)), dark)
    }
  }

  // світлячки прокидаються, коли темніє
  if (dark > 0.02 && y < H * 0.72) {
    for (let n = 0; n < 2; n++) {
      const span = 46 + n * 17
      const a = floor(x / span)
      const b = floor(y / span)
      const h = hash(a, b, 840 + n)
      const u = x - floor((a + 0.5) * span + sin(time * (0.3 + h * 0.4) + h * 40) * span * 0.32)
      const v = y - floor((b + 0.5) * span + cos(time * (0.25 + h * 0.5) + h * 70) * span * 0.32)
      const beat = max(0, sin(time * (0.8 + h * 0.9) + h * 90)) * dark * (abs(x) > 170 || y < foot + 20 ? 1 : 0.25)
      const f = max(0, 1 - (u * u + v * v) / 38)
      c = vec3(c + vec3(0.75, 0.95, 0.3) * (floor(f * 4 + 0.3) * 0.09 * beat))

      if (abs(u) < 1 && abs(v) < 1) {
        c = mix(c, vec3(1, 1, 0.72), beat)
      }
    }
  }

  // хатинка: вікна дихають світлом, ліхтарики гойдаються, димок, кіт на перилах
  const hu = x - HALF - 112
  const hv = y - floor(H * 0.36)

  if (hu > -190 && hu < 110 && hv > -30 && hv < 190) {
    const glow = (gx: number, gy: number, wide: number, power: number) => {
      const a = (hu - gx) / wide
      const b = (hv - gy) / wide
      const f = max(0, 1 - a * a - b * b)
      c = vec3(c + vec3(1, 0.62, 0.24) * (floor(f * f * 6 + 0.4) * mix(0.048, 0.026, room.light) * power))
    }
    const fire = 0.8 + 0.3 * beat(0).g
    glow(-24, 25, 46, fire)
    glow(-4, 62, 26, fire)

    // провід провисає від даху до сусідніх крон
    const sag = hu < 0 ? 57 - 34 * smoothstep(-54, -150, hu) + 3 * smoothstep(-140, -180, hu) : 57 - 11 * smoothstep(54, 90, hu)

    if (abs(hv - floor(sag)) < 0.6 && (hu < -54 && hu > -140 || hu > 54 && hu < 90)) {
      c = col(46)
    }

    for (let n = 0; n < 6; n++) {
      const q = LAMPS.at(n)
      const a = hu - q.x - floor(sin(time * 1.3 + n * 1.9) * 1.6 + 0.5)
      const b = hv - q.y

      if (abs(a) < 3 && b >= -5 && b < 3) {
        c = b > 1 || b < -4 ? col(46) : abs(a) < 2 && b > -4 && b < 0 ? col(56) : col(57)
      }
      glow(q.x, q.y - 1, 17, 0.85 + 0.35 * beat(n).r)
    }

    // димок
    const rise = (hv - 94) / 80
    const thick = 1 - abs(hu - 19 + rise * 26 - sin(hv / 11 - time * 1.2) * 3.5) / (4 + 13 * max(rise, 0))

    if (rise > 0 && rise < 1 && thick > 0) {
      c = mix(c, vec3(vec3(0.86, 0.9, 0.9) * amb), clamp(floor((line((hv - time * 13) / 11, 832) * 0.7 + thick * 0.6 - 0.25) * (1 - rise) * 7 + 0.5) * 0.09, 0, 0.6))
    }

    // кіт сидить на перилах і дивиться на водоспад
    const cu = hu + 58
    const cv = hv - 21

    if (cu > -9 && cu < 12 && cv > -13 && cv < 17) {
      const turn = sin(time * 0.37) > 0.55 ? 1 : 0
      const head = abs(cu + 2 - turn) < 4 && cv >= 8 && cv < 13
      const ears = cv >= 13 && cv < 15 && (abs(cu + 4 - turn) < 1.5 || abs(cu - turn) < 1.5)
      const body = cv >= 0 && cv < 9 && abs(cu - 1) < 5 - cv * 0.32
      const tx = 5 + sin(time * 1.5 + cv * 0.35) * (0.5 - cv * 0.16)
      const tail = cv < 2 && cv > -12 && abs(cu - tx) < 1.3
      const isOpen = fract(time * 0.21) > 0.035

      if (head || ears || body || tail) {
        c = cv > 3 && cv < 8 && cu < -1 ? vec3(0.95, 0.9, 0.82) : mod(cv, 4) < 1 && cu > 0 ? vec3(0.62, 0.32, 0.15) : vec3(0.86, 0.5, 0.22)
        c = vec3(c * mix(amb, vec3(1, 0.86, 0.66), 0.45))
      }

      if (cv === 10 && isOpen && (cu === -4 + turn || cu === turn)) {
        c = vec3(0.1, 0.12, 0.1)
      }
    }
  }

  // пелюстки й листочки на вітрі
  for (let n = 0; n < 2; n++) {
    const span = 74 - n * 22
    const qx = x + time * (9 + n * 6) * -1 + sin(time * 0.9 + n * 2 + y / 40) * 7
    const qy = y + time * (17 + n * 8)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const px = (0.1 + 0.8 * hash(a, b, 190 + n)) * span
    const py = (0.1 + 0.8 * hash(a, b, 192 + n)) * span
    const u = qx - a * span - px
    const v = qy - b * span - py
    const h = hash(a, b, 194 + n)
    const turn = sin(time * 4 + h * 20) > 0 ? 1 : 0

    if (h < 0.62 && u >= 0 && u < 2 + turn && v >= 0 && v < 3 - turn) {
      c = vec3((h < 0.22 ? vec3(0.96, 0.68, 0.88) : h < 0.42 ? vec3(0.86, 0.92, 0.5) : vec3(1, 0.96, 0.75)) * amb)
    }
  }

  // птахи
  for (let n = 0; n < 5; n++) {
    const bx = floor(mod(time * 21 + n * 17 + hash(n, 1, 210) * 9, 900) - 450)
    const by = floor(H * 0.93 + sin(time * 0.5 + n) * 7 - n * 5 + abs(n - 2) * 3)
    const u = abs(x - bx)
    const flap = floor(sin(time * 9 + n * 1.7) * 2 + 0.5)

    if (room.light > 0.4 && pic.a < 0.5 && u < 5 && y === by + floor(u * flap / 3)) {
      c = vec3(0.2, 0.42, 0.52)
    }
  }

  // метелики над квітами
  for (let n = 0; n < 2; n++) {
    const bx = floor(214 + n * 44 + sin(time * 0.7 + n * 3) * 26 + sin(time * 2.3) * 5)
    const by = floor(H * 0.27 + cos(time * 0.9 + n) * 22 + sin(time * 3.1 + n) * 4)
    const open = sin(time * 11 + n) > -0.2 ? 3 : 1
    const u = abs(x - bx)

    if (room.light > 0.4 && u <= open && y >= by && y < by + 4 - floor(u / 2)) {
      c = u < 1 ? vec3(0.2, 0.13, 0.2) : n < 1 ? vec3(1, 0.75, 0.35) : vec3(0.95, 0.62, 0.85)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, rungs, pulse, live, show] })
