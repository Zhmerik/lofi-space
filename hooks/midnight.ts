import {
  abs, buffer, clamp, composer, cos, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time,
  unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Опівніч: маяк над холодним морем і полярне сяйво; y росте вгору.
// art: нерухома частина, рахується один раз; окремо, за правим краєм, лежить вітрильник. live: море, промінь, сяйво.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x122242, 0x182c52, 0x1f3863, 0x284674, 0x5277a6, 0x9cc3dd,
  0x050a16, 0x0b1426, 0x13203a, 0x1e3050, 0x2d466a, 0x456488,
  0x6f92b8, 0xbcd8e8,
  0x27304e, 0x414c72, 0x6572a0, 0x93a2c6, 0xc4d0e6, 0xeef4fc,
  0x3d1830, 0x6a2440, 0x9a3a4e, 0xc8605e,
  0x081122, 0x0d1a30,
  0xffe6a0, 0xffbc62,
  0x120f1c, 0x231b2a, 0x3b2a34, 0x5a4044, 0x80604e,
  0x38466c, 0x566890, 0x7f93b8, 0xaebfd8,
  0x1c2036, 0x2c3250, 0x414a6e,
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

// Візерунок 4 на 4 для плавних переходів між сусідніми кольорами.
const WEAVE = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
const dither = (x: number, y: number): number => (WEAVE.at(mod(x, 4) + mod(y, 4) * 4) + 0.5) / 16

// Гора: 0–3 тіло, 4–5 сніг, -9 повз.
const mount = (x: number, y: number, px: number, py: number, wide: number, calm: number, s: number): number => {
  const side = x < px ? -1 : 1
  const t = (x - px) * side
  const top = py - t * wide + (fbm1(x / 34, 4, s) - 0.5) * 52 + (hash(floor(x / 3), 1, s) - 0.5) * 5

  if (y > top) {
    return -9
  }
  const fall = top - y
  const h = hash(floor(x / 2), 3, s)
  const yy = y + floor(h * h * 13) - 3
  const c = yy + t * wide * 0.86 + (noise(x / 24, y / 24, s + 3) - 0.5) * 14
  const a = 1 - abs(noise(t / 40, c / 12, s + 11) * 2 - 1)
  const b = 1 - abs(noise((t + yy * 0.7) / 26, (yy - t * 0.5) / 15, s + 17) * 2 - 1)
  const limit = calm + 0.42 * smoothstep(0, 150, fall)
  const snow = max(a, b - 0.12) + (noise(t / 60, c / 34, s + 23) - 0.5) * 0.55

  if (snow > limit || fall < (calm > 0.7 ? 1 : 4 + 7 * h)) {
    return snow > limit + 0.17 || fall < 5 ? 5 : 4
  }

  return clamp(floor(2.05 + (noise(t / 44, c / 26, s + 31) - 0.5) * 2.6 - side * 0.35 - fall / 260), 0, 3)
}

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

// Скеля: тон 0–5 або 9, де на полиці лежить сніг.
const cliffs = (x: number, y: number, s: number, dark: number): number => {
  const v = rock(x, y, s)

  return v > 8 ? 9 : clamp(floor(v - dark), 0, 5)
}

// Мод повідомляє ширину чату й поле збоку: сцена стає там, де справді стоять повідомлення.
const room = values({ pane: [0, 3072], gutter: [0, 1024] })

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

// Повільні хмари, туман і дим на грубій сітці: у 64 рази менше роботи.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    fbm((x - time * 4) / 95, y / 21, 110),
    fbm((x + time * 6) / 120, y / 17, 140),
    fbm((x - time * 24) / 58, (y - x * 0.2) / 13, 130),
    noise(x / 18, (y - time * 15) / 19, 171),
  )
})

const cape = (l: number, H: number): number =>
  floor(H * (0.42 - 0.5 * smoothstep(-52, 66, l)) + (noise1(l / 24, 5, 640) - 0.5) * 12 + (noise1(l / 6, 6, 641) - 0.5) * 4)

// Маяк: u від осі, v від землі. Відповідь — номер кольору або -1.
const light = (u: number, v: number): number => {
  const half = v < 166 ? 23 - v * 0.066 : v < 171 ? 18 : v < 196 ? 9 : v < 200 ? 13 : v < 214 ? 12 - (v - 200) * 0.85 : 0

  if (v > 170 && v < 181 && abs(u) < 18 && (v > 178 || mod(u, 5) < 1)) {
    return 37 + 1
  }

  if (v < 0 || abs(u) >= half) {
    return v >= 214 && v < 224 && abs(u) < 0.7 ? 37 + 2 : -1
  }
  const k = u / half

  if (v >= 196) {
    return 37 + clamp(floor(2.4 - k * 1.4), 0, 2)
  }

  if (v >= 171) {
    return abs(mod(u + 9, 6) - 3) < 0.6 || abs(v - 183) < 0.7 ? 37 : 26
  }

  if (v >= 166) {
    return 37 + clamp(floor(2.2 - k * 1.5), 0, 2)
  }

  // двері й віконця
  const isDoor = abs(u) < 6 && v < 21 - max(0, abs(u) - 3)
  const isPane = abs(u - 2) < 3 && (abs(v - 52) < 5 || abs(v - 96) < 5 || abs(v - 138) < 5)

  if (isDoor || isPane) {
    return isDoor ? (abs(u) > 4 ? 14 + 1 : 20) : 26 + 1
  }
  const isBand = mod(floor((v - 24) / 28), 2) < 1 && v > 24
  const course = mod(v, 6) < 1 ? 0.5 : 0
  const worn = (fbm(u / 9, v / 12, 70) - 0.5) * 2

  return isBand ? 20 + clamp(floor(2.5 - k * 1.9 + worn - course), 0, 3) : 14 + clamp(floor(3.6 - k * 2.4 + worn - course), 0, 5)
}

// Дім доглядача.
const lodge = (u: number, v: number): number => {
  const roof = 39 - max(0, abs(u) - 14) * 0.62

  if (u > 18 && u < 26 && v > 26 && v < 50) {
    return 37 + (v > 46 ? 2 : 1)
  }

  if (abs(u) < 40 && v > 21 && v < roof) {
    return v > roof - 2 ? 12 + 1 : v > roof - 5 + 3 * noise1(u / 4, 2, 75) ? 12 : 37 + clamp(floor(1.4 + (hash(floor((u + mod(floor(v / 4), 2) * 3) / 6), floor(v / 4), 76) - 0.5) * 2), 0, 2)
  }

  if (abs(u) < 34 && v >= 0 && v < 22) {
    const m = abs(abs(u) - 18)

    if (m < 6 && v > 6 && v < 17) {
      return m > 4.5 || v < 8 ? 14 + 1 : m < 0.6 || abs(v - 12) < 0.6 ? 14 + 1 : 26 + (v > 13 ? 1 : 0)
    }

    return abs(u) < 5 && v < 16 ? 20 + 1 : 14 + clamp(floor(3.2 - u * 0.03 + (noise(u / 5, v / 4, 77) - 0.5) * 2), 0, 5)
  }

  return -1
}

// Вітрильник: u від середини, v від води. Відповідь — номер кольору або -1.
const ship = (u: number, v: number): number => {
  const deck = 17 + u * u * 0.0021 + (u > 40 ? (u - 40) * 0.12 : 0)
  const isHull = v >= -4 && v < deck && u > -72 + (20 - v) * 0.5 && u < 70 - (deck - v) * 0.85

  if (isHull) {
    const plank = mod(v, 4) < 1 ? 1 : 0

    if (abs(v - deck + 7) < 2.6 && mod(u + 70, 13) < 5 && u > -60 && u < 46) {
      return u < -38 ? 26 : 28
    }

    return v > deck - 2 ? 28 + 4 : v > deck - 4 ? 28 + 1 : 28 + clamp(floor(2.4 + (noise(u / 14, v / 2, 82) - 0.5) * 2 - plank - (v < 4 ? 1 : 0)), 0, 4)
  }

  // кормова надбудова
  if (u > -72 && u < -44 && v < 38 && v >= deck) {
    return v > 36 ? 28 + 4 : abs(v - 30) < 3 && mod(u, 9) > 3 ? 26 + 1 : 28 + 2
  }

  // бушприт
  if (u > 58 && u < 98 && abs(v - deck - (u - 66) * 0.42) < 1.2) {
    return 28 + 3
  }

  for (let n = 0; n < 3; n++) {
    const mx = n < 1 ? -40 : n < 2 ? 0 : 37
    const tall = n < 1 ? 116 : n < 2 ? 152 : 130
    const w = u - mx

    if (abs(w) < 1.4 && v < tall && v > 10) {
      return w > 0 ? 28 + 1 : 28 + 3
    }

    // три яруси вітрил, надуті вітром
    for (let q = 0; q < 3; q++) {
      const low = 34 + q * (tall - 40) * 0.31
      const high = low + (tall - 40) * 0.27
      const t = (v - low) / (high - low)
      const reach = 21 - q * 4.4
      const bow = sin(t * 3.14) * 4.5

      if (t > 0 && t < 1 && w > -reach + bow * 0.4 && w < reach + bow) {
        const s = (w + reach) / (reach * 2)

        return 33 + clamp(floor(3.5 - s * 2.6 + (t - 0.5) + (mod(w + 60, 10) < 1 ? -0.8 : 0) - (t < 0.06 ? 1 : 0)), 0, 3)
      }

      if (abs(v - high) < 1 && abs(w) < reach + 2) {
        return 28 + 2
      }
    }
  }

  // косий вітрила спереду й снасті
  const jib = (u - 42) / 44

  if (jib > 0 && jib < 1 && v > 34 + jib * 7 && v < 112 - jib * 80) {
    return 33 + clamp(floor(3 - jib * 2.6), 0, 3)
  }
  const isRope = abs(v - 152 + abs(u) * 1.75) < 0.8 && u < 0 && u > -70 || abs(v - 130 + (u - 37) * 1.62) < 0.8 && u > 37 && u < 96

  return isRope ? 28 + 2 : -1
}

// У четвертому каналі — матеріал: 0 небо, 0.2 гори, 0.5 море, 0.6 поруч, 0.8 світло.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const W = art.size.x
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(W / 2)
  const y = p.cell.y

  if (y >= H || x < 790 && abs(x) > size.x * CELL * 0.5 + 260) {
    return vec4(0)
  }
  const l = x + HALF
  const r = x - HALF
  const di = dither(x, y) - 0.5
  let c = vec3(0)
  let kind = 0
  const paint = (i: number, k: number) => {
    c = col(i)
    kind = k
  }
  const sea = floor(H * 0.3)

  if (x > 795) {
    const one = ship(x - 900, y - 10)

    return one > -0.5 ? vec4(col(one), one >= 26 && one < 26 + 2 ? 0.8 : 0.6) : vec4(0)
  }

  // небо
  const t = floor(clamp((y / H - 0.3) * 1.42, 0, 1) * 15 + di) / 15
  c = mix(mix(vec3(0.2, 0.42, 0.56), vec3(0.09, 0.2, 0.38), smoothstep(0, 0.3, t)), vec3(0.02, 0.035, 0.11), smoothstep(0.2, 0.9, t))
  const milk = max(0, 1 - abs(x * 0.5 - (y - H * 0.72)) / 90) * fbm(x / 30, y / 30, 24)
  c = vec3(c + vec3(0.2, 0.26, 0.42) * (floor(milk * 7 + di) / 7 * 0.55))
  const star = hash(floor(x / 2), floor(y / 2), 31)
  const many = 0.007 + milk * 0.024

  if (star < many && y > H * 0.4) {
    c = mix(c, star < many * 0.25 ? vec3(1, 0.9, 0.75) : vec3(0.82, 0.92, 1), 0.35 + 0.65 * hash(floor(x / 2), floor(y / 2), 32))
  }

  // далекі засніжені гори
  const a = mount(x, y, 250, H * 0.64, 0.5, 0.6, 340)
  const b = mount(x, y, -60, H * 0.52, 0.34, 0.66, 320)
  const e = mount(x, y, 470, H * 0.6, 0.4, 0.62, 360)
  const far = b > -8 ? b : e > -8 ? e : a

  if (far > -8) {
    paint(0 + far, 0.2)
    c = mix(c, vec3(0.16, 0.33, 0.48), floor(smoothstep(0.5, 0.3, y / H) * 5 + di) / 5 * 0.6)
  }

  if (y < sea) {
    kind = 0.5
    c = vec3(0)
  }

  // мис: ялини, маяк, дім
  const top = cape(l, H)

  for (let n = 0; n < 5; n++) {
    const cx = -222 + n * 17 + 8 * hash(n, 1, 668)
    const tree = pine(l, y, cx, cape(cx, H) - 5, 96 - 30 * mod(n, 2) + 20 * hash(n, 2, 668), 670 + n)

    if (tree > 0.5) {
      paint(tree > 2.5 ? 12 : 24 + tree - 1, 0.6)
    }
  }
  const house = lodge(l + 170, y - cape(-160, H) + 4)
  const tower = light(l + 88, y - cape(-88, H) + 5)

  if (house > -0.5) {
    paint(house, house >= 26 && house < 26 + 2 ? 0.8 : 0.6)
  }

  if (tower > -0.5) {
    paint(tower, tower >= 26 && tower < 26 + 2 ? 0.8 : 0.6)
  }

  if (l < 76 && y < top) {
    const v = cliffs(x, y, 570, 0.2 + 0.9 * smoothstep(-40, -210, l))
    const isCap = top - y < 3 + 5 * noise1(x / 7, 2, 91)
    paint(isCap ? 12 + (top - y < 2 ? 1 : 0) : v > 8 ? 12 : 6 + v, 0.6)

    // сходи до води
    const step = floor((l + 60) / 5)

    if (l > -60 && l < 24 && abs(y - H * 0.4 + 6 + step * 6.4) < 3) {
      paint(12, 0.6)
    }
  }

  // каміння у воді
  for (let n = 0; n < 6; n++) {
    const cx = n < 3 ? 34 + n * 27 : 352 + n * 44
    const wide = 11 + 13 * hash(n, 3, 700)
    const tall = sea - 50 - n * 9 + 30 * hash(n, 4, 700)
    const u = (l - cx) / wide
    const v = y - tall + 26 * u * u + (noise(l / 5, y / 6, 701) - 0.5) * 9

    if (v < 0 && y > tall - 26 && abs(u) < 1.1) {
      paint(v > -3 ? 12 : 6 + cliffs(x, y, 705, 0.4), 0.6)
    }
  }

  return vec4(c, kind)
})

// Однакове для всього стовпчика рахується раз на стовпчик.
const lanes = buffer({ size: [2048, 3], float: 32, filter: 'nearest' }, p => {
  const x = p.cell.x - 1024
  const n = p.cell.y

  return vec4(24 * sin(x / 74 + time * 0.14 + n * 2.1) + 9 * sin(x / 27 - time * 0.21 + n), 78 + 58 * line(x / 11 + time * 0.45 + n * 9, 128 + n), 0.45 + 0.55 * line(x / 4.5 - time * 0.6, 131 + n), 0)
})

const live = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const l = x + HALF
  const r = x - HALF
  const speck = hash(x, y, 222)
  const fetch = (ax: number, ay: number) => art.at(vec2(ax + floor(art.size.x / 2), ay))
  const air = haze.sample(p.uv)
  const sea = floor(H * 0.3)
  const pic = fetch(x, y)
  const isSea = pic.a > 0.47 && pic.a < 0.53
  const depth = sea - y
  let c = pic.rgb

  // полярне сяйво: три завіси
  const veil = (n: number, ay: number) => {
    const lane = lanes.at(vec2(x + 1024, n))
    const up = (ay - (H * (0.6 + 0.1 * n) + lane.r)) / lane.g
    const ray = lane.b

    return up > 0 && up < 1 ? (1 - up) * smoothstep(0, 0.1, up) * ray : 0
  }

  if (pic.a < 0.25 || isSea) {
    const ay = isSea ? sea + depth * 2.1 + 5 * sin(depth * 0.9 - time) : y
    const back = isSea ? 0.5 : pic.a < 0.1 ? 1 : 0.16
    const grain = hash(x, y, 133)
    const step = (v: number) => floor(v * 7 + grain * 0.6) / 7
    c = vec3(c + vec3(0.12, 0.8, 0.52) * (step(veil(0, ay)) * 0.72 * back) + vec3(0.12, 0.56, 0.74) * (step(veil(1, ay)) * 0.56 * back) + vec3(0.56, 0.26, 0.8) * (step(veil(2, ay)) * 0.52 * back))
  }

  if (pic.a < 0.1) {
    const star = hash(floor(x / 2), floor(y / 2), 125)

    if (star < 0.005 && y > H * 0.45) {
      c = mix(c, vec3(0.95, 0.98, 1), 0.35 + 0.4 * sin(time * (0.5 + star * 200) + star * 9000))
    }
    c = mix(c, vec3(0.2, 0.32, 0.46), floor(smoothstep(0.54, 0.72, air.r) * 4 + 0.5) * 0.06)
  }

  // море: дальні брижі дрібні, ближні широкі
  if (isSea) {
    const far = depth / sea
    const row = 1.5 + far * 2.4
    const roll = noise((x + sin(depth / 9 + time * 0.5) * 6) / (9 + far * 21), depth / row + time * 0.55, 210)
    const chop = noise((x - time * 5) / (5 + far * 9), depth / (row * 0.55) + time * 0.9, 211)
    const v = roll * 0.62 + chop * 0.38
    const base = mix(vec3(0.1, 0.25, 0.36), vec3(0.022, 0.06, 0.13), smoothstep(0, 0.7, far))
    c = vec3(vec3(c * (0.35 + v)) + base + vec3(0.09, 0.17, 0.22) * (floor(smoothstep(0.5, 0.74, v) * 4 + 0.3) / 4))

    if (v > 0.76) {
      c = mix(c, vec3(0.62, 0.86, 0.9), 0.42)
    }

    // сяйний планктон біля берега
    const glowy = smoothstep(150, 20, l) * smoothstep(0.42, 0.7, roll)
    const bit = hash(floor(x / 2), floor((y + roll * 5) / 2), 213)

    if (l > -80 && bit < 0.16 * glowy) {
      c = mix(c, vec3(0.32, 1, 0.92), 0.4 + 0.4 * sin(time * 1.4 + bit * 700))
    }
  }

  // туман над обрієм
  if (pic.a < 0.45) {
    const m = smoothstep(0.46, 0.3, y / H)
    c = mix(c, vec3(0.3, 0.5, 0.6), clamp(floor((air.g - 0.3) * m * 14 + 0.5) * 0.05, 0, 0.36))
  }

  const glow = (dx: number, dy: number, reach: number, tint: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / reach)
    c = vec3(c + tint * (floor(f * f * 7 + speck * 0.5) * 0.14 * power))
  }

  // вітрильник гойдається на якорі
  const bob = floor(sin(time * 0.7) * 2.4 + 0.5)
  const water = floor(H * 0.215)
  const su = r - 104
  const sv = y - water - bob
  const lean = floor(sin(time * 0.7 + 0.8) * sv * 0.016 + 0.5)

  if (abs(su) < 104 && sv > -5 && sv < 160) {
    const wood = art.at(vec2(900 + su + lean + floor(art.size.x / 2), 10 + sv))

    if (wood.a > 0.5) {
      c = wood.rgb
    } else if (sv < 0 && abs(su) < 70) {
      c = mix(c, vec3(0.6, 0.84, 0.9), 0.5)
    }
  } else if (abs(su) < 84 && sv <= -5 && sv > -76 && isSea) {
    // відбиток корпусу й вітрил
    const deep = -5 - sv
    const off = floor(sin(deep * 0.8 - time * 1.5) * (1 + deep * 0.05))
    const wood = art.at(vec2(900 + su + off + floor(art.size.x / 2), 8 + floor(deep * 1.9)))

    if (wood.a > 0.5 && hash(floor((x + time * 4) / 6), floor(deep / 2), 214) > 0.22) {
      c = mix(c, vec3(wood.rgb * 0.62), 0.55)
    }
  }

  if (abs(su) < 130 && abs(sv - 30) < 110) {
    for (let n = 0; n < 2; n++) {
      const u = su - (n < 1 ? -72 : 60)
      const v = sv - (n < 1 ? 46 : 36)
      glow(u, v, 34, vec3(1, 0.62, 0.28), 0.6)

      if (abs(u) < 2 && abs(v) < 3) {
        c = vec3(1, 0.93, 0.7)
      }
    }
  }

  // промінь маяка повільно обходить коло
  const bx = l + 88
  const by = y - cape(-88, H) - 178
  const turn = time * 0.5
  const face = cos(turn)

  for (let n = 0; n < 2; n++) {
    const way = n < 1 ? 1 : -1
    const reach = way * face
    const u = bx * way

    if (reach > 0) {
      const long = 60 + 620 * abs(face)
      const f = 1 - abs(by + u * 0.05) / (5 + u * 0.1)

      if (u > 0 && u < long && f > 0) {
        c = vec3(c + vec3(1, 0.93, 0.66) * (floor(f * 4 + 0.6) * 0.075 * smoothstep(long, 0, u) * smoothstep(0, 0.35, reach)))
      }
    }
  }
  const front = smoothstep(0.8, 1, abs(sin(turn)))
  glow(bx, by, 74, vec3(1, 0.84, 0.5), 0.55 + 0.35 * front)

  // вікна дому
  if (l < 0) {
    glow(l + 170, y - cape(-160, H) - 8, 48, vec3(1, 0.62, 0.28), 0.32)
  }

  // дим із комина
  const hu = l + 148
  const hv = y - cape(-160, H) - 46

  if (hv > 0 && hv < 100 && abs(hu) < 60) {
    const thick = 1 - abs(hu - hv * 0.24 - sin(y / 13 - time) * 4) / (3 + hv * 0.13)
    c = mix(c, vec3(0.5, 0.62, 0.76), clamp(floor((air.a - 0.1) * max(thick, 0) * (1 - hv / 100) * 8 + 0.5) * 0.08, 0, 0.42))
  }

  // піна біля скель
  if (isSea && l < 120) {
    const edge = fetch(x - 4, y + 3).a
    const surge = 0.5 + 0.5 * sin(time * 0.8 + y / 11)

    if (edge > 0.55 && noise(x / 3, y / 2 + time, 219) > 0.62 - 0.25 * surge) {
      c = mix(c, vec3(0.78, 0.94, 0.96), 0.7)
    }
  }

  // рідкий сніг
  for (let n = 0; n < 3; n++) {
    const span = 34 + n * 20
    const qx = x + time * (6 + n * 7) + sin(time * 0.5 + n * 1.7) * 6
    const qy = y + time * (11 + n * 10)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const u = floor(qx - a * span - hash(a, b, 180 + n) * (span - 5))
    const v = floor(qy - b * span - hash(a, b, 186 + n) * (span - 5))
    const w = n < 2 ? 1 : 2

    if (u >= 0 && u < w && v >= 0 && v < w) {
      c = mix(c, vec3(0.88, 0.96, 1), 0.4 + n * 0.14)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, lanes, live, show] })
