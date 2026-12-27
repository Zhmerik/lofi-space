import {
  abs, buffer, clamp, composer, cos, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Безсмертне місто: золоті хмарочоси ар-деко над туманом; y росте вгору.
// art: нерухома частина, рахується один раз. live: потоки авто, прожектори, дирижабль, дощ.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x0b0f10, 0x131816, 0x1d211d, 0x2b2c24, 0x3f3b2c, 0x5a5038, 0x7a6846, 0x9c8558,
  0x8a5f24, 0xc58a36, 0xf0bd5c, 0xffe2a0,
  0xffc262, 0xfff0c4, 0xf08a3c, 0x8fd8cc,
  0x060809, 0x2a1c14, 0x5c3c26,
  0x7a2f26, 0xa8483a, 0xd9825e,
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

// Вежа уступами: 0–7 тон каменю, 8–11 золото, 12–14 світло, -1 повз.
const deco = (x: number, y: number, cx: number, w: number, top: number, s: number): number => {
  const side = x - cx
  const u = abs(side)
  const v = top - y
  const t = v / w
  const from = t < 0.28 ? 0 : t < 0.8 ? 0.28 : t < 1.7 ? 0.8 : 1.7
  const half = v < 0 ? (t > -0.62 ? max(0.6, (t + 0.62) * w * 0.09) : 0) : w * (t < 0.28 ? 0.15 : t < 0.8 ? 0.26 : t < 1.7 ? 0.38 : 0.5)
  const down = v - from * w

  if (u >= half) {
    return -1
  }

  if (v < 0) {
    return u < 0.7 && t < -0.2 ? 10 : side < 0 ? 9 : 5
  }
  const grid = w > 90 ? 9 : w > 50 ? 6 : 5
  const m = mod(u, grid)
  const rise = w > 90 ? 13 : w > 50 ? 9 : 6

  // золоті промені на кожному уступі
  if (down < 2) {
    return 10
  }

  if (down < w * 0.1 + 3) {
    return abs(mod(u + down * 0.8, grid) - grid * 0.5) < 1 ? 9 : down > w * 0.1 + 1 ? 8 : side < 0 ? 5 : 3
  }

  if (half - u < 1.5) {
    return side < 0 ? 7 : 2
  }

  if (m > grid * 0.38 && u > 1.5) {
    const n = hash(floor(side / grid), floor(v / rise), s)
    const isPane = mod(v, rise) > rise * 0.3

    return isPane ? (n < 0.24 ? 12 : n < 0.3 ? 13 : n < 0.34 ? 14 : 0) : 2
  }
  const tone = 4.2 - (side / half) * 1.7 + (m < 1 ? 1 : 0) + (noise(x / 9, y / 31, s + 1) - 0.5) * 2

  return clamp(floor(tone), 1, 7)
}

// Ряд веж удалині.
const row = (x: number, y: number, wide: number, low: number, high: number, s: number): number => {
  const g = floor(x / wide)
  let out = -1

  for (let i = -1; i < 2; i++) {
    const a = g + i
    const one = deco(x, y, floor((a + 0.3 + 0.4 * hash(a, 1, s)) * wide), floor(wide * (0.8 + 0.5 * hash(a, 2, s))), floor(low + (high - low) * hash(a, 3, s)), s + a * 3)

    if (one > -0.5) {
      out = one
    }
  }

  return out
}

// Літальне авто: u вздовж кузова, v від днища. Відповідь — номер кольору або 0.
const car = (u: number, v: number): number => {
  const isBody = v >= 3 && v < 11 && abs(u) < 30 - (v > 8 ? (v - 8) * 1.5 : 0) - (v < 5 ? (5 - v) * 2 : 0)
  const isRoof = v >= 11 && v < 19 && u > -16 + (v - 11) * 0.7 && u < 14 - (v - 11) * 1.2
  const isFin = v >= 9 && v < 15 && u < -21 && u > -31 + (v - 9) * 0.9
  const isJet = v >= 0 && v < 3 && (abs(u + 17) < 5 || abs(u - 17) < 5)

  if (isRoof) {
    return v > 17 ? 19 + 2 : abs(u + 1) < 1 ? 19 : 12 + 1
  }

  if (isFin) {
    return u > -24 ? 19 : 19 + 1
  }

  if (isJet) {
    return 16 + 1
  }

  return isBody ? (v > 8 ? 19 + 2 : v > 6 && v < 8 ? 8 + 2 : v > 5 ? 19 + 1 : 19) : 0
}

// У четвертому каналі — матеріал: 0 небо, 0.2–0.4 далекі вежі, 0.6 поруч, 0.7 вікно.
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
  // небо: від темної бірюзи до золота
  const t = floor(clamp((y / H - 0.18) * 1.28, 0, 1) * 15 + di) / 15
  c = mix(mix(vec3(1, 0.68, 0.32), vec3(0.72, 0.4, 0.19), smoothstep(0, 0.32, t)), mix(vec3(0.28, 0.23, 0.17), vec3(0.05, 0.09, 0.1), smoothstep(0.55, 1, t)), smoothstep(0.24, 0.7, t))

  // сонце в імлі
  const sx = x - HALF - 26
  const sy = y - H * 0.52
  const d = length(vec2(sx, sy))
  const ray = floor(max(0, 1 - d / 300) * 9 + di) / 9
  c = vec3(c + vec3(0.62, 0.34, 0.12) * (ray * ray * 0.8))

  if (d < 62) {
    c = mix(vec3(1, 0.78, 0.42), vec3(1, 0.95, 0.75), floor(smoothstep(62, 12, d) * 4 + di) / 4)
  }

  const haze0 = vec3(0.86, 0.52, 0.24)
  const put = (code: number, veil: number, k: number) => {
    if (code > -0.5) {
      const isLamp = code > 11.5
      paint(code, isLamp ? k + 0.05 : k)
      c = mix(c, haze0, clamp(veil * (0.55 + 0.75 * smoothstep(0.75, 0.15, y / H)) - (isLamp ? 0.15 : 0), 0, 0.95))
    }
  }
  put(row(x, y, 40, H * 0.42, H * 0.7, 20), 0.66, 0.2)
  put(row(x + 17, y, 66, H * 0.36, H * 0.74, 30), 0.42, 0.3)
  put(row(x - 40, y, 104, H * 0.24, H * 0.56, 40), 0.2, 0.4)

  // велетень ліворуч
  put(deco(x, y, -HALF - 118, 176, floor(H * 0.86), 60), 0, 0.6)

  // сонячний герб на велетні
  const eu = l + 118
  const ev = y - H * 0.355
  const e = length(vec2(eu, ev))

  if (e < 37) {
    const isRay = mod(floor((ev > 0 ? eu / max(ev, 1) : 9) * 5 + 40), 2) < 1
    paint(e > 34 ? 8 + 2 : e > 32 ? 0 + 1 : ev < 0 ? (mod(ev, 5) < 1 ? 8 + 1 : 0 + 2) : e < 9 ? 8 + 3 : isRay ? 8 + 1 : 0 + 1, 0.6)
  }

  // вежа з годинником праворуч
  put(deco(x, y, HALF + 146, 150, floor(H * 0.8), 70), 0, 0.6)
  const ku = r - 146
  const kv = y - floor(H * 0.465)
  const kd = length(vec2(ku, kv))

  if (kd < 31) {
    const isMark = kd > 20 && kd < 25 && (abs(ku) < 1.2 || abs(kv) < 1.2 || abs(abs(ku) - abs(kv) * 0.577) < 0.8 || abs(abs(kv) - abs(ku) * 0.577) < 0.8)
    paint(kd > 28 ? 8 + 2 : kd > 26 ? 8 : isMark ? 16 : 12 + 1, 0.6)
  }

  // причал із поруччям
  const dock = floor(H * 0.215)
  const q = y - dock

  if (r > 6 && y < dock && y > dock - 17) {
    const v = dock - y
    paint(v < 2 ? 8 + 2 : v < 4 ? 8 : v < 8 ? (mod(x, 16) < 8 ? 0 + 3 : 0 + 5) : 0 + 1, 0.6)
  }

  if (r > 92 && q >= 0 && q < 17 && (q > 14 || mod(r, 12) < 2 || abs(mod(r, 12) - 7 - q * 0.2) < 0.8)) {
    paint(q > 14 ? 8 + 2 : 8, 0.6)
  }

  // чоловік у капелюсі чекає на причалі
  const mu = r - 84
  const wide = q < 13 ? 4.6 : q < 27 ? 5.6 : q < 34 ? 2.9 : q < 36 ? 6 : q < 40 ? 3.6 : 0

  if (q >= 0 && abs(mu) < wide && !(q < 11 && abs(mu) < 1)) {
    paint(mu < -wide + 1.6 ? 8 + 3 : q > 26 && q < 29 ? 19 : 16 + 2, 0.6)
  }

  // нижній ярус: дахи й золоті рейки
  if (l < 26 && y < H * 0.16 - max(0, l + 30) * 0.5) {
    const v = H * 0.16 - max(0, l + 30) * 0.5 - y
    const n = hash(floor(l / 11), floor(v / 14), 83)
    const isPane = v > 14 && mod(l, 11) > 3 && mod(v, 14) > 5
    paint(v < 2 ? 8 + 2 : v < 9 ? (abs(mod(l + v, 14) - 7) < 1.5 ? 8 + 1 : 0 + 2) : v < 11 ? 8 : isPane ? (n < 0.4 ? 12 : 0) : 0 + 1 + floor(noise(l / 9, y / 13, 84) * 2), isPane && n < 0.4 && v > 14 ? 0.7 : 0.6)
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

  // хмари, просвічені сонцем
  if (pic.a < 0.1) {
    const edge = haze.sample(vec2(p.uv + vec2(0.004, -0.008))).r
    c = mix(c, air.r > edge ? vec3(1, 0.72, 0.4) : vec3(0.34, 0.24, 0.18), floor(smoothstep(0.5, 0.68, air.r) * 5 + 0.5) * 0.09 * smoothstep(0.98, 0.6, y / H))
  }

  // прожектори шукають щось у небі
  if (pic.a < 0.25 && y > H * 0.3) {
    for (let n = 0; n < 2; n++) {
      const foot = n < 1 ? -HALF + 64 : HALF - 30
      const v = y - H * 0.28
      const lean = (n < 1 ? 0.35 : -0.5) + 0.34 * sin(time * (0.17 + n * 0.05) + n * 2)
      const f = 1 - abs(x - foot - v * lean) / (3 + v * 0.085)
      c = vec3(c + vec3(1, 0.86, 0.58) * (floor(max(0, f) * 3 + 0.7) * 0.05 * smoothstep(H * 0.75, 0, v)))
    }
  }

  // дирижабль
  const bx = x - (mod(time * 7 + 700, 1300) - 650)
  const by = y - floor(H * 0.88 + sin(time * 0.3) * 3)

  if (pic.a < 0.25 && abs(bx) < 74 && by > -28 && by < 20) {
    const e = (bx * bx) / (62 * 62) + (by * by) / (17 * 17)
    const isFin = bx < -44 && abs(by) < 17 && abs(by) > 5 && bx > -70 + abs(abs(by) - 11)
    const isCab = by < -15 && by > -24 && abs(bx - 6) < 15 + (by + 15) * 0.4

    if (e < 1 || isFin) {
      c = abs(mod(by * 1.6 + abs(bx) * 0.05, 9)) < 1 ? vec3(0.62, 0.42, 0.2) : by > 6 ? vec3(0.62, 0.5, 0.34) : by > -4 ? vec3(0.4, 0.32, 0.23) : vec3(0.22, 0.18, 0.15)
    } else if (isCab) {
      c = by < -18 && by > -22 && mod(bx, 5) > 1.5 ? vec3(1, 0.88, 0.58) : vec3(0.16, 0.12, 0.1)
    }
  }

  // вікна живуть: одні гаснуть, інші вмикаються
  const lamp = pic.a - floor(pic.a * 10 + 0.1) / 10

  if (lamp > 0.03 || pic.a > 0.67) {
    c = vec3(c * (0.62 + 0.38 * smoothstep(0.2, 0.45, line(time * 0.12 + hash(floor(x / 7), floor(y / 9), 215) * 60, 216))))
  }

  // потоки авто між вежами: далекі дрібні, ближчі більші
  for (let n = 0; n < 7; n++) {
    const deep = 0.12 + n * 0.055
    const way = mod(n, 2) < 1 ? 1 : -1
    const base = floor(H * (0.62 - n * 0.055)) + floor(sin(x / 90 + n) * 3)
    const span = 26 + n * 9
    const run = x * way - time * (24 + n * 12)
    const a = floor(run / span)
    const h = hash(a, n, 240)
    const u = run - a * span - 4 - h * (span - 16)
    const v = y - base - floor((h - 0.5) * 7)
    const long = 4 + n

    if (pic.a < deep + 0.1 && h > 0.2 && v >= 0 && v < 1 + floor(n / 2.4) && u >= -1 && u < long + 1) {
      c = u >= long ? vec3(1, 0.97, 0.82) : u < 0 ? vec3(1, 0.32, 0.18) : mix(vec3(0.2, 0.14, 0.1), vec3(0.6, 0.38, 0.2), 0.6 - n * 0.08)
    }
  }

  // золотий туман унизу
  if (pic.a < 0.5) {
    const m = smoothstep(0.46, 0.1, y / H) * (1 - pic.a * 0.8)
    c = mix(c, vec3(0.93, 0.6, 0.3), clamp(floor((air.g - 0.2) * m * 20 + 0.5) * 0.06, 0, 0.66))
  } else if (y < H * 0.2) {
    c = mix(c, vec3(0.5, 0.31, 0.17), clamp(floor((air.g - 0.42) * smoothstep(0.2, 0, y / H) * 16 + 0.5) * 0.05, 0, 0.3))
  }

  // стрілки годинника
  const ku = r - 146
  const kv = y - floor(H * 0.465)

  if (abs(ku) < 34 && abs(kv) < 34) {
    const hand = (turn: number, long: number, thick: number) => {
      const a = ku * sin(turn) + kv * cos(turn)
      const b = ku * cos(turn) - kv * sin(turn)

      if (a > -4 && a < long && abs(b) < thick) {
        c = vec3(0.1, 0.07, 0.05)
      }
    }
    hand(time * 0.105, 20, 0.8)
    hand(time * 0.00875 + 5.2, 13, 1.4)
  }

  // теплі відблиски
  const glow = (dx: number, dy: number, reach: number, tint: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / reach)
    c = vec3(c + tint * (floor(f * f * 7 + hash(x, y, 222) * 0.5) * 0.14 * power))
  }

  if (abs(ku) < 80 && abs(kv) < 80 && length(vec2(ku, kv)) > 27) {
    glow(ku, kv, 76, vec3(1, 0.72, 0.36), 0.3)
  }

  // авто зависло біля причалу й ледь гойдається
  const cu = r - 40
  const cv = y - floor(H * 0.215) - 9 - floor(sin(time * 0.9) * 2.4 + 0.5)

  if (abs(cu) < 110 && cv > -26 && cv < 30) {
    const paint = car(-cu, cv)

    // фари світять ліворуч
    const du = -30 - cu
    const f = 1 - abs(cv - 7 + du * 0.05) / (2 + du * 0.24)

    if (du > 0 && f > 0 && paint < 0.5) {
      c = vec3(c + vec3(1, 0.86, 0.55) * (floor(f * 3 + 0.8) * 0.09 * smoothstep(78, 6, du)))
    }

    if (paint > 0.5) {
      c = cu < -27 && cv > 5 && cv < 8 ? vec3(1, 0.96, 0.8) : cu > 27 && cv > 5 && cv < 9 ? vec3(1, 0.3, 0.2) : col(paint)
    } else if (cv < 0 && cv > -14) {
      // сяйво рушіїв
      const jet = max(1 - abs(cu - 17) / (6 + cv * 0.25), 1 - abs(cu + 17) / (6 + cv * 0.25))
      c = mix(c, vec3(0.55, 0.95, 0.9), clamp(floor(max(0, jet) * (1 + cv / 14) * (4 + line(time * 3, 243)) + 0.4) * 0.17, 0, 0.8))
    }
  }

  // рідкий дощ, золотий проти сонця
  for (let n = 0; n < 3; n++) {
    const wide = 9 + n * 6
    const long = 130 + n * 50
    const q = x - floor(y * 0.12) + n * 37
    const a = floor(q / wide)
    const fall = y + time * (210 + n * 80) + hash(a, n, 230) * 900
    const b = floor(fall / long)

    if (mod(q, wide) < 1 && fall - b * long < 8 + n * 6 && hash(a, b, 231 + n) < 0.5) {
      c = mix(c, vec3(1, 0.88, 0.66), 0.12 + n * 0.06)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.at(vec2(floor(p.uv.x * live.size.x), floor(p.uv.y * live.size.y))))

export default shader({ fps: 60, passes: [art, haze, live, show] })
