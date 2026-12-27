import {
  abs, buffer, clamp, composer, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, sqrt, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Сигнал: занесена снігом станція на червоній планеті; y росте вгору.
// art: нерухома частина, рахується один раз. live: сніг, вогні щогли, хвилі сигналу.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x24080f, 0x430d18, 0x6c1520, 0x9a1f28, 0xc63431, 0xe6573f, 0xff8f60,
  0x2b0f1b, 0x3a1522, 0x4b1c2a, 0x5e2634, 0x8c4450, 0xc07a7c,
  0x0a070d, 0x140f17, 0x1f1822, 0x2e242e, 0x43353f, 0x5d4a53, 0x7d666c,
  0x09060c, 0x120c16, 0x1e1420, 0x2d1f2c, 0x41303c, 0x5a4650,
  0x5d4653, 0x8d717c, 0xbfa3a8, 0xead6d3,
  0xff4b38, 0xffb59a, 0x9a1c22, 0x74d6c4,
  0x060408, 0xe8dcd8, 0xb52a30,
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

// Візерунок 4 на 4 для плавних переходів між сусідніми кольорами.
const dither = (x: number, y: number): number => {
  const a = mod(x, 2) + mod(y, 2) * 2
  const b = mod(floor(x / 2), 2) + mod(floor(y / 2), 2) * 2
  const p = a < 0.5 ? 0 : a < 1.5 ? 2 : a < 2.5 ? 3 : 1
  const q = b < 0.5 ? 0 : b < 1.5 ? 2 : b < 2.5 ? 3 : 1

  return (p * 4 + q + 0.5) / 16
}

// Гора: 0–3 тіло, 4–5 сніг, -9 повз.
const mount = (x: number, y: number, px: number, py: number, wide: number, calm: number, s: number): number => {
  const side = x < px ? -1 : 1
  const t = (x - px) * side
  const top = py - t * wide + (fbm(x / 34, 4, s) - 0.5) * 52 + (hash(floor(x / 3), 1, s) - 0.5) * 5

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

// Ґратчаста щогла: u від осі, v від верхівки донизу.
const mast = (u: number, v: number): number => {
  const w = 3 + v * 0.082
  const m = mod(v, 24) / 24
  const slope = w * (2 * m - 1)

  if (v < 0) {
    return v > -26 && abs(u) < 1 ? 1 : 0
  }

  if (abs(abs(u) - w) < 1.3) {
    return u > 0 ? 3 : 2
  }

  if (abs(u) < w && (mod(v, 24) < 1.5 || abs(u - slope) < 0.9 || abs(u + slope) < 0.9)) {
    return 1
  }

  // майданчики з тарілками
  const a = v - 92
  const b = v - 176

  if (abs(a) < 2 && abs(u) < w + 9 || abs(b) < 2 && abs(u) < w + 11) {
    return 3
  }
  const d1 = (u - 20) * (u - 20) * 1.8 + (a + 13) * (a + 13)
  const d2 = (u + 27) * (u + 27) * 1.8 + (b + 15) * (b + 15)

  return d1 < 100 ? (d1 > 66 ? 3 : u > 20 ? 1 : 2) : d2 < 150 ? (d2 > 108 ? 3 : u > -27 ? 1 : 2) : 0
}

// Бетон: плити, шви, патьоки.
const slab = (x: number, y: number, tone: number, s: number): number => {
  const a = floor(x / 27)
  const b = floor(y / 21)
  const seam = mod(x, 27) < 1 || mod(y, 21) < 1
  const bolt = abs(mod(x, 27) - 4) < 1 && abs(mod(y, 21) - 17) < 1
  const run = noise(x / 3, y / 40, s) * noise(x / 17, 3, s + 1)

  return 13 + clamp(floor(tone + (hash(a, b, s + 2) - 0.5) * 1.3 + (fbm(x / 21, y / 17, s + 3) - 0.5) * 3.2 - run * 1.6 - (seam || bolt ? 1.3 : 0)), 0, 6)
}

// У четвертому каналі — матеріал: 0 небо, 0.15 планета, 0.2–0.4 гори, 0.6 поруч, 0.8 світло, 1 замети спереду.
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
  // небо
  const t = floor(clamp((y / H - 0.22) * 1.35, 0, 1) * 13 + di) / 13
  c = mix(mix(vec3(0.42, 0.1, 0.14), vec3(0.16, 0.05, 0.1), smoothstep(0, 0.45, t)), vec3(0.035, 0.02, 0.05), smoothstep(0.35, 1, t))
  const star = hash(floor(x / 2), floor(y / 2), 31)

  if (star < 0.006 && y > H * 0.45) {
    c = mix(c, vec3(1, 0.86, 0.82), 0.35 + star * 90)
  }

  // планета з кільцем
  const px = x - HALF - 42
  const py = y - H * 0.69
  const R = 142
  const d = length(vec2(px, py)) / R
  const ru = px * 0.94 + py * 0.34
  const rv = (py * 0.94 - px * 0.34) * 5.2
  const ring = length(vec2(ru, rv)) / R
  const band = noise(ring * 34, 1, 35)
  const isRing = ring > 1.28 && ring < 1.86 && !(ring > 1.56 && ring < 1.61)

  if (d < 1) {
    const nz = sqrt(max(0, 1 - d * d))
    const nx = px / R
    const ny = py / R
    const sway = fbm(nx * 2.2 + 4, ny * 3, 36)
    const belt = fbm(nx * 1.3 + sway * 1.2, ny * 7 + sway * 2.4 + nx * 1.4, 38)
    const lamp = -nx * 0.62 + ny * 0.5 + nz * 0.62
    const spot = noise(nx * 9 + 3, ny * 9, 41)
    const v = lamp * 5.6 + (belt - 0.5) * 5.4 - (spot > 0.74 ? 1 : 0) + di * 0.9
    paint(0 + clamp(floor(v + 0.7), 0, 6), 0.15)

    if (abs(rv / 5.2 + 7) < 6 && rv < 0) {
      c = vec3(c * 0.62)
    }
  } else if (d < 1.05) {
    c = mix(c, vec3(0.9, 0.3, 0.24), 0.34)
  }

  if (isRing && (d > 1 || rv < 0)) {
    const v = 0.25 + band * 0.75
    c = mix(c, mix(vec3(0.5, 0.18, 0.18), vec3(1, 0.68, 0.52), v), 0.3 + 0.55 * floor(v * 4 + di) / 4 * (px < -40 ? 0.7 : 1))
    kind = 0.15
  }

  // гори
  const a = mount(x, y, -330, H * 0.74, 0.66, 0.68, 50)
  const b = mount(x, y, -40, H * 0.52, 0.42, 0.72, 60)
  const e = mount(x, y, 380, H * 0.62, 0.55, 0.7, 70)
  const far = b > -8 ? b : e > -8 ? e : a

  if (far > -8) {
    paint(7 + far, 0.2)
    c = mix(c, vec3(0.42, 0.12, 0.16), 0.35 * smoothstep(0.5, 0.2, y / H))
  }

  // скеля праворуч, на ній велика тарілка
  const top = H * (0.03 + 0.33 * smoothstep(48, 128, r)) + (fbm(x / 34, 7, 80) - 0.5) * 40
  const du = r - 142
  const dv = y - H * 0.53
  const cu = du * 0.82 - dv * 0.57
  const cv = du * 0.57 + dv * 0.82
  const bowl = (cu * cu) / (62 * 62) + (cv * cv) / (25 * 25)

  if (y < H * 0.5 && y > H * 0.25) {
    const v = H * 0.5 - y
    const w = 5 + v * 0.17
    const m = mod(v, 26) / 26

    if (abs(abs(du) - w) < 1.8 || abs(du) < w && (mod(v, 26) < 2 || abs(du - w * (2 * m - 1)) < 1.2)) {
      paint(du > 0 ? 13 + 2 : 13 + 4, 0.6)
    }
  }

  if (cv < 8 && bowl < 1.25 && !(cv > 0 && bowl > 1)) {
    const rib = mod(cu + 200, 13) < 1 || abs(cv + 9) < 0.7
    paint(cv > 0 ? 13 + 1 : 13 + clamp(floor(3.6 + cu * 0.04 + (rib ? -1.3 : 0) + (fbm(cu / 13, cv / 9, 84) - 0.5) * 2.4), 0, 6), 0.6)
  }

  if (bowl < 1 && cv >= 0) {
    paint(13 + clamp(floor(1.2 + cv * 0.12 - cu * 0.02 + (mod(cu + 200, 13) < 1 ? 1 : 0)), 0, 5), 0.6)
  }

  // опромінювач
  if (cv > 0 && cv < 56 && (abs(cu) < 1.2 || abs(abs(cu) - (56 - cv) * 0.86) < 0.9) || cv > 52 && cv < 62 && abs(cu) < 4) {
    paint(cv > 52 ? 13 + 5 : 13 + 4, 0.6)
  }

  if (r > 40 && y < top) {
    const v = cliffs(x, y, 90, 0.3 + smoothstep(40, 200, r) * 0.6)
    const isCap = top - y < 4 + 4 * noise(x / 6, 2, 91)
    paint(isCap ? 26 + 2 + (top - y < 2 ? 1 : 0) : v > 8 ? 26 + 1 : 20 + v, 0.6)
  }

  // щогла з відтяжками
  const V = floor(H * 0.94) - y
  const u = l + 122

  if (y > H * 0.28) {
    if (V > 20 && (abs(abs(u) - (V - 20) * 0.34) < 0.6 || V > 100 && abs(abs(u) - (V - 100) * 0.3) < 0.6)) {
      paint(13 + 3, 0.5)
    }
    const m = mast(u, V)

    if (m > 0.5) {
      paint(m > 2.5 ? 13 + 5 : m > 1.5 ? 13 + 2 : 13 + 3, 0.6)
    }
  }

  // станція: бетонні блоки, червоні щілини вікон
  const base = H * 0.09
  const box = (x0: number, x1: number, roof: number, lean: number, tone: number, s: number) => {
    const v = roof - y
    const isIn = l > x0 - v * lean && l < x1 + v * lean && v >= 0 && y > base

    if (isIn) {
      const edge = (l - x0 + v * lean) / (x1 - x0 + 2 * v * lean)
      paint(v < 4 ? 26 + (v < 2 ? 3 : 2) : v < 6 + 7 * noise(l / 4, 1, s + 5) * noise(l / 11, 2, s + 6) ? 26 + 1 : slab(l, y, tone + 1.5 * smoothstep(0.75, 1, edge) - 1.2 * smoothstep(0.2, 0, edge), s), 0.6)
    }

    return isIn && v > 8
  }
  const isTall = box(-166, -78, floor(H * 0.41), 0.03, 3.3, 100)

  if (isTall && y > H * 0.315 && y < H * 0.375 && l > -156 && l < -88) {
    const n = floor((l + 156) / 17)
    const isPane = mod(l + 156, 17) > 3 && mod(y, 13) > 3
    paint(isPane ? (hash(n, floor(y / 13), 104) < 0.7 ? 30 : 30 + 2) : 13 + 1, isPane ? 0.8 : 0.6)
  }
  const isWide = box(-206, -34, floor(H * 0.27), 0.05, 3.9, 110)

  if (isWide) {
    const v = floor(H * 0.27) - y

    // довга щілина
    if (v > 15 && v < 23 && l > -196 && l < -128) {
      paint(v < 17 || mod(l, 23) < 2 ? 13 + 1 : 30, v < 17 || mod(l, 23) < 2 ? 0.6 : 0.8)
    }

    // брама з попереджувальними смугами
    const g = abs(l + 80)
    const f = y - base

    if (g < 31 && f < 66 - max(0, g - 20)) {
      const isDoor = g < 25 && f < 59 - max(0, g - 16)
      const isSeam = g < 1 || mod(f, 17) < 1
      paint(isDoor ? (f < 9 ? (mod(l + f, 12) < 6 ? 30 + 2 : 13) : isSeam ? 13 : slab(l, y, 2.2, 116)) : mod(l + y, 14) < 7 ? 34 + 2 : 13 + 1, 0.6)

      // знак станції: шестикутник
      const hx = abs(l + 80)
      const hy = abs(f - 36)
      const hex = max(hx, hx * 0.5 + hy * 0.87)

      if (isDoor && hex < 12 && (hex > 9.4 || hex < 3.6)) {
        paint(30, 0.8)
      }
    }

    // труби
    if (l > -196 && l < -140 && v > 40) {
      const m = mod(l + 196, 14)
      paint(m < 8 ? 13 + (m < 2 ? 5 : m < 5 ? 3 : 1) : 13, 0.6)

      if (mod(v, 26) < 3 && m < 9) {
        paint(13 + 5, 0.6)
      }
    }
  }

  // самотня постать із ліхтарем
  const fu = r - 36
  const fv = y - floor(H * 0.13)
  const isCoat = fv >= 9 && fv < 27 && abs(fu) < 5.5 - (fv - 9) * 0.1
  const isLeg = fv >= 0 && fv < 10 && abs(abs(fu) - 2.3) < 1.6
  const isHead = fv >= 27 && fv < 35 && abs(fu) < 3.6
  const isScarf = fv >= 25 && fv < 28 && abs(fu) < 4.6 || fv > 15 && fv < 27 && fu > 3 && fu < 6

  // замети
  const dune = H * 0.1 + 16 * line(x / 120, 120) + 5 * line(x / 27, 121) + 14 * smoothstep(60, 220, abs(x) - HALF)

  if (y < dune) {
    const v = dune - y
    const n = fbm((x + v * 1.5) / 44, v / 9, 124)
    paint(v < 2 ? 26 + 3 : 26 + clamp(floor(2.7 - v * 0.055 + (n - 0.5) * 3.4 + di * 0.8), 0, 3), 1)
  }

  if (isScarf || isCoat || isLeg || isHead) {
    paint(isScarf ? 30 : isHead && fv < 32 && abs(fu + 0.5) < 2 ? 34 + 1 : isCoat && fu < -3 ? 34 + 2 : 34, 0.9)
  }

  return vec4(c, kind)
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
  const fetch = (ax: number, ay: number) => art.at(vec2(ax + floor(art.size.x / 2), ay))
  const air = haze.sample(p.uv)
  const pic = fetch(x, y)
  let c = pic.rgb

  // пилові хмари
  if (pic.a < 0.18) {
    c = mix(c, vec3(0.3, 0.09, 0.13), floor(smoothstep(0.48, 0.72, air.r) * 5 + 0.5) * (pic.a < 0.1 ? 0.11 : 0.09))
  }

  // серпанок над долиною
  if (pic.a < 0.45) {
    const m = smoothstep(0.52, 0.28, y / H)
    c = mix(c, vec3(0.6, 0.24, 0.26), clamp(floor((air.g - 0.26) * m * 18 + 0.5) * 0.06, 0, 0.5))
  }

  // вершина щогли шле сигнал: тонкі дуги розходяться небом
  const mx = l + 122
  const my = y - floor(H * 0.94) - 26
  const far = length(vec2(mx, my))

  if (pic.a < 0.3 && far < 330) {
    const wave = mod(far - time * 34, 82)
    const isArc = wave < 1.6 && abs(my) < abs(mx) * 0.9
    c = isArc ? mix(c, vec3(1, 0.42, 0.34), 0.5 * (1 - far / 330)) : c
  }

  const glow = (dx: number, dy: number, reach: number, tint: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / reach)
    c = vec3(c + tint * (floor(f * f * 7 + hash(x, y, 222) * 0.5) * 0.14 * power))
  }

  // вогні щогли повільно дихають
  if (abs(mx) < 70 && y > H * 0.3) {
    for (let n = 0; n < 3; n++) {
      const beat = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(time * 1.7 - n * 1.1))
      const dy = my + n * 118

      if (abs(mx) < 2.5 && abs(dy) < 2.5) {
        c = mix(vec3(0.45, 0.06, 0.08), vec3(1, 0.62, 0.5), beat)
      }
      glow(mx, dy, 46, vec3(1, 0.16, 0.12), 0.75 * beat)
    }
  }

  // світло вікон лягає на сніг
  if (l < 20) {
    glow((l + 162) * 0.55, y - H * 0.235, 50, vec3(1, 0.2, 0.14), 0.34)
    glow((l + 122) * 0.6, y - H * 0.345, 44, vec3(1, 0.2, 0.14), 0.3)
    glow(l + 80, y - H * 0.09 - 36, 52, vec3(1, 0.24, 0.16), 0.36)
  }

  if (pic.a > 0.75 && pic.a < 0.85) {
    c = vec3(c * (0.84 + 0.16 * line(time * 1.6 + floor(x / 17) * 7, 150)))
  }

  // ліхтар у руці постаті
  const fx = r - 26
  const fy = y - floor(H * 0.13) - 12 - floor(sin(time * 0.9) * 0.8 + 0.5)

  if (abs(fx) < 60 && abs(fy) < 60) {
    glow(fx, fy, 46, vec3(1, 0.72, 0.42), 0.62)

    if (abs(fx) < 2 && abs(fy) < 3) {
      c = vec3(1, 0.93, 0.74)
    } else if (fy < 1 && fy >= 0 && fx > 1 && fx < 7) {
      c = vec3(0.03, 0.02, 0.04)
    }
  }

  // вогник на тарілці
  const tu = r - 142 - 57 * 0.57
  const tv = y - H * 0.53 - 57 * 0.82
  const blink = smoothstep(0.55, 0.95, sin(time * 1.1))
  glow(tu, tv, 26, vec3(0.4, 0.95, 0.85), 0.7 * blink)

  // поземок: сніг женеться низом
  const drift = smoothstep(0.24, 0.04, y / H) * smoothstep(0.42, 0.7, air.b)
  c = mix(c, vec3(0.86, 0.7, 0.7), floor(drift * 6 + 0.4) * 0.08)

  // сніг летить навскоси
  for (let n = 0; n < 5; n++) {
    const span = 17 + n * 12
    const qx = x + time * (26 + n * 21) + sin(time * 0.6 + n * 1.7) * (4 + n * 4)
    const qy = y + time * (20 + n * 15)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const u = floor(qx - a * span - 1 - hash(a, b, 180 + n) * (span - 6))
    const v = floor(qy - b * span - 1 - hash(a, b, 186 + n) * (span - 6))
    const w = n < 2 ? 1 : n < 4 ? 2 : 3

    if (u >= 0 && u < w + 1 && v >= 0 && v < w && (u < w || n > 1)) {
      c = mix(c, vec3(0.98, 0.85, 0.83), 0.34 + n * 0.12)
    }
  }

  // рядки старого монітора
  c = vec3(c * (mod(y, 3) < 1 ? 0.93 : 1))

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.at(vec2(floor(p.uv.x * live.size.x), floor(p.uv.y * live.size.y))))

export default shader({ fps: 60, passes: [art, haze, live, show] })
