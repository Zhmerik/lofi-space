import {
  abs, buffer, clamp, composer, first, floor, fract, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time,
  unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Дощовий нуар: вулиця нічного міста за чатом; y росте вгору.
// art: нерухома частина, рахується один раз. live: дощ, неон, потяг, мокрий асфальт.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x343a86, 0x4550a4, 0x2b3074, 0x7d8fe0,
  0x232762, 0x2f3580, 0x1b1e50,
  0x151842, 0x20245c, 0x0f1132,
  0x080a1c, 0x0e1129, 0x161a3a, 0x20244c, 0x2c3063, 0x3d3f7c,
  0xffd27a, 0xf0a04e, 0xb8633a, 0x8fe4ea, 0x4f93cf,
  0xff5fa8, 0xffc0dc, 0x5ff0ee, 0xd2fffb,
  0x05060f, 0x6f6a9a, 0xffe9b0, 0x1d1a33, 0xd9a869,
  0x7a2450, 0xc94a80,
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
const WEAVE = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
const dither = (x: number, y: number): number => (WEAVE.at(mod(x, 4) + mod(y, 4) * 4) + 0.5) / 16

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

const LET = table([
  17, 18, 20, 24, 20, 18, 17, 14, 17, 17, 31, 17, 17, 17, 30, 17, 17, 30, 17, 17, 30, 31, 16, 16, 16, 16, 16, 16, 14, 17, 17, 17, 17, 17, 14,
  31, 4, 4, 4, 4, 4, 4, 31, 16, 16, 30, 16, 16, 31, 7, 9, 9, 9, 9, 9, 17, 16, 16, 16, 30, 17, 17, 30,
], 'int')

// Вертикальна вивіска: літери 5 на 7 великими пікселями. 2 літера, 1 короб, 0 повз.
const sign = (u: number, v: number, count: number, first: number): number => {
  if (u < 0 || u >= 25 || v < 0 || v >= count * 25 + 7) {
    return 0
  }
  const n = floor((v - 4) / 25)
  const a = floor((u - 5) / 3)
  const b = floor((v - 6 - n * 25) / 3)

  if (n < 0 || n >= count || a < 0 || a > 4 || b < 0 || b > 6) {
    return 1
  }
  const k = first > 0.5 ? first + n : n > 2.5 ? 1 : n
  const bits = int(LET.at(k * 7 + b))

  return signed(int((bits >> int(4 - a)) & 1)) > 0.5 ? 2 : 1
}

// Далекий ряд будинків: 0 повз, 1 стіна, 2 край, 3 темне вікно, 4 тепле, 5 холодне.
const block = (x: number, y: number, wide: number, low: number, high: number, s: number): number => {
  const g = floor(x / wide)
  let out = 0

  for (let i = -1; i < 2; i++) {
    const a = g + i
    const w = floor(wide * (0.75 + 0.55 * hash(a, 1, s)))
    const u = x - floor((a + 0.3 * hash(a, 2, s)) * wide)
    const v = floor(low + (high - low) * hash(a, 3, s)) - y
    const inset = v < 14 ? floor(w * 0.22 * hash(a, 7, s)) + 1 : 0

    if (v >= 0 && u >= inset && u < w - inset) {
      const n = hash(floor(u / 5) + a * 31, floor(v / 7), s + 4)
      const isPane = mod(u, 5) > 1 && mod(v, 7) > 2 && u > 1 && u < w - 2 && v > 15
      out = isPane ? (n < 0.13 ? 4 : n < 0.2 ? 5 : 3) : u < inset + 1 || v < 1 ? 2 : 1
    } else if (v < 0 && v > -8 - 26 * hash(a, 6, s) && abs(u - floor(w * 0.5)) < 1 && hash(a, 5, s) > 0.45) {
      out = 1
    }
  }

  return out
}

// Стіна поруч: цегла, вікна з рамами, фіранками й постатями. Відповідь — номер кольору, від'ємний — світиться.
const wall = (u: number, v: number, s: number): number => {
  const a = floor(u / 36)
  const b = floor(v / 54)
  const p = u - a * 36
  const q = v - b * 54
  const n = hash(a, b, s)

  if (p > 7 && p < 28 && q > 12 && q < 46) {
    if (p < 10 || p > 25 || q < 14 || q > 43) {
      return 10 + 5
    }

    if (abs(p - 17.5) < 1 || abs(q - 30.5) < 1) {
      return 10 + 3
    }

    if (n < 0.4) {
      const isBody = n < 0.13 && (abs(p - 20) < 4 && q < 26 || abs(p - 20) < 3 && q > 26 && q < 33)
      const isPlant = n > 0.13 && n < 0.22 && q < 19 + 5 * hash(p, 1, s + 2)
      const isDrape = abs(p - 17.5) > 5.5 - (q - 14) * 0.06 + sin(q * 0.4) * 0.6

      return isBody || isPlant ? 10 : -(n > 0.32 ? 16 + 3 + (isDrape ? 1 : 0) : isDrape ? 16 + 1 : 16)
    }

    return mod(p + q, 19) < 4 ? 10 + 3 : 10 + 1
  }

  if (p > 5 && p < 30 && q > 9 && q < 13) {
    return q > 11 ? 25 + 1 : 10 + 4
  }

  // кондиціонер під вікном
  if (hash(a, b, s + 7) < 0.3 && p > 11 && p < 25 && q >= 0 && q < 9) {
    return p < 13 || q > 7 ? 10 + 5 : mod(q, 2) < 1 ? 10 + 1 : 10 + 3
  }
  const row = floor(v / 4)
  const at = u + mod(row, 2) * 4
  const joint = mod(v, 4) < 1 || mod(at, 9) < 1
  const tone = 2.6 + (fbm(u / 40, v / 60, s + 9) - 0.5) * 5 + (hash(floor(at / 9), row, s + 5) - 0.5) * 1.5 - (joint ? 1 : 0)

  return 10 + clamp(floor(tone), 0, 4)
}

// Детектив під ліхтарем: 1 силует, 2 світлий край.
const man = (u: number, v: number): number => {
  const wide = v < 18 ? 7 : v < 42 ? 8.5 - (v - 18) * 0.05 : v < 45 ? 6 : v < 53 ? 4 : v < 55 ? 9 : v < 61 ? 5.4 - (v - 55) * 0.2 : 0
  const off = v > 52 ? -1 : 0
  const isIn = v >= 0 && abs(u - off) < wide && !(v < 15 && abs(u + 0.5) < 1.5)

  return isIn ? (u - off > wide - 1.6 ? 2 : 1) : 0
}

// У четвертому каналі — матеріал: 0 небо, 0.2–0.4 місто, 0.5 колія, 0.6 поруч, 0.7 вікно, 0.8 рожевий неон, 0.9 блакитний.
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
  const G = floor(H * 0.115)

  // небо підсвічене містом
  const t = clamp((y / H - 0.3) * 1.5, 0, 1)
  const q = floor(t * 11 + di) / 11
  c = mix(vec3(0.42, 0.24, 0.55), mix(vec3(0.17, 0.17, 0.45), vec3(0.05, 0.06, 0.2), smoothstep(0.35, 1, q)), smoothstep(0, 0.5, q))

  const one = block(x, y, 34, H * 0.5, H * 0.86, 20)

  if (one > 0.5) {
    paint(one > 4.5 ? 0 + 3 : one > 3.5 ? 16 + 1 : 0 + one - 1, one > 3.5 ? 0.28 : 0.2)
    c = mix(c, vec3(0.4, 0.27, 0.58), 0.34 * smoothstep(0.75, 0.25, y / H))
  }
  const two = block(x, y, 52, H * 0.34, H * 0.68, 30)

  if (two > 0.5) {
    paint(two > 4.5 ? 16 + 4 : two > 3.5 ? 16 : 4 + two - 1, two > 3.5 ? 0.28 : 0.3)
    c = mix(c, vec3(0.36, 0.22, 0.52), 0.22 * smoothstep(0.55, 0.2, y / H))
  }
  const three = block(x, y, 76, H * 0.2, H * 0.47, 40)

  if (three > 0.5) {
    paint(three > 4.5 ? 16 + 3 : three > 3.5 ? 16 : 7 + three - 1, three > 3.5 ? 0.38 : 0.4)
  }

  // естакада
  const R = floor(H * 0.34)

  if (y >= R && y < R + 9) {
    paint(y > R + 6 ? 0 : mod(x + y, 14) < 2 || mod(x - y, 14) < 2 || y < R + 2 ? 4 + 1 : 25, 0.5)
  } else if (y < R && y >= G) {
    const m = abs(mod(x + 30, 118) - 59)

    if ((abs(x - HALF - 60) > 70) && (m < 5 || m < 5 + max(0, 16 - (R - y)))) {
      paint(m < 1 || m > 3.5 && y < R - 16 ? 7 + 1 : 25, 0.5)
    }
  }

  // будинок ліворуч: кав'ярня внизу, пожежні сходи
  if (l < -44 && y >= G) {
    const u = -44 - l
    const v = y - G
    const code = v > 84 ? wall(u - 6, v - 84, 60) : 0
    paint(abs(code), code < 0 ? 0.7 : 0.6)

    if (u < 3) {
      paint(10 + 4, 0.6)
    }

    if (v < 84) {
      const isGlass = u > 14 && u < 118 && v > 14 && v < 58
      const isDoor = u > 126 && u < 150 && v < 62
      paint(10 + 1 + (mod(v, 14) < 1 || mod(u, 21) < 1 ? 0 : 1), 0.6)

      if (isGlass || isDoor) {
        const m = isGlass ? mod(u - 14, 26) : u - 126
        const isPerson = isGlass && (abs(u - 44) < 6 && v < 34 || abs(u - 44) < 4 && v > 33 && v < 43 || abs(u - 78) < 6 && v < 32 || abs(u - 77) < 4 && v > 31 && v < 41)
        const isTable = isGlass && (v > 24 && v < 27 && abs(u - 61) < 9 || abs(u - 61) < 1 && v < 26)
        const isShade = isGlass && abs(abs(u - 61) - 0) < 8 - (v - 48) * 0.7 && v > 47 && v < 55
        paint(m < 2 ? 10 + 3 : isPerson || isTable ? 10 : isShade ? 21 + 1 : v > 44 ? 16 + 1 : 16, m < 2 || isPerson || isTable ? 0.6 : 0.7)
      }

      if (v > 60 && v < 78 && u > 6 && u < 156) {
        paint(30 + (mod(u, 18) < 9 ? 1 : 0), 0.6)
      }

      if (v > 57 && v < 61 && u > 6 && u < 156 && mod(u, 9) > 1.5) {
        paint(30, 0.6)
      }

      if (v > 80) {
        paint(10 + 5, 0.6)
      }
    }
    // пожежні сходи
    const e = u - 74
    const b = mod(v - 84, 54)
    const n = mod(floor((v - 84) / 54), 2)

    if (v > 90 && e > 0 && e < 78) {
      const climb = n > 0.5 ? e : 78 - e

      if (b > 6 && b < 9 || b >= 9 && b < 21 && (mod(e, 7) < 1 || b > 19) || abs(b - 8 - climb * 0.7) < 1.4 || abs(b - 20 - climb * 0.7) < 0.7) {
        paint(b > 7 && b < 9 ? 25 + 1 : 10 + 5, 0.6)
      }
    }
  }

  // будинок праворуч
  if (r > 116 && y >= G) {
    const v = y - G
    const code = v > 74 ? wall(r - 120, v - 74, 70) : 10 + 1 + (mod(v, 12) < 1 ? 0 : 1)
    paint(abs(code), code < 0 ? 0.7 : 0.6)

    if (r < 119) {
      paint(10 + 4, 0.6)
    }

    if (v > 70 && v < 76) {
      paint(v > 74 ? 25 + 1 : 10 + 4, 0.6)
    }

    // вхід до готелю
    if (v < 60 && r > 140 && r < 176) {
      paint(r < 143 || r > 173 || v > 57 ? 16 + 2 : abs(r - 158) < 1 ? 10 + 2 : v > 44 ? 16 + 1 : mod(r, 15) < 2 ? 10 + 3 : 16 + 2, r < 143 || abs(r - 158) < 1 ? 0.6 : 0.7)
    }
  }

  // вивіски
  const kava = sign(l + 42, floor(H * 0.7) - y, 4, 0)

  if (kava > 0.5) {
    paint(kava > 1.5 ? 21 : 25, kava > 1.5 ? 0.8 : 0.6)
  }
  const hotel = sign(r - 89, floor(H * 0.86) - y, 6, 3)

  if (hotel > 0.5) {
    paint(hotel > 1.5 ? 21 + 2 : 25, hotel > 1.5 ? 0.9 : 0.6)
  }

  // ліхтар і детектив
  const pole = r - 84
  const v = y - G

  if (v >= 0 && v < 150 && (abs(pole) < (v < 12 ? 4 : 1.6) || v > 143 && pole < 0 && pole > -26) || v > 134 && v < 146 && abs(pole + 24) < 7 - (v - 134) * 0.4) {
    const isBulb = v < 137 && v > 134
    paint(isBulb ? 25 + 2 : pole > 0.5 ? 10 + 4 : 25, isBulb ? 0.7 : 0.6)
  }
  const body = man(r - 44, v)

  if (body > 0.5) {
    paint(body > 1.5 ? 25 + 4 : v > 42 && v < 46 ? 30 : 25 + 3, 0.65)
  }

  // скринька й гідрант
  if (v >= 0 && v < 17 && abs(r - 104) < (v > 11 ? 3 : v > 8 && v < 11 ? 6 : 4)) {
    paint(r > 105 ? 30 : 30 + 1, 0.6)
  }

  return vec4(c, kind)
})

// Спільне для всього кадру: мерехтіння вогнів рахується раз, а не для кожної клітинки.
const pulse = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => vec4(line(time * 0.9, 220), 0, 0, 0))
const beat = (n: number): vec4 => pulse.at(vec2(n, 0))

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
  const G = floor(H * 0.115)
  const isRoad = y < G
  const depth = G - y

  // мокрий асфальт віддзеркалює вулицю
  const wave = isRoad ? floor(sin(depth * 0.9 - time * 1.4) * (0.6 + depth * 0.03) + (noise(x / 13, depth / 2.6 + time * 0.8, 210) - 0.5) * (2 + depth * 0.12)) : 0
  const pic = isRoad ? fetch(x + wave, G + floor(depth * 1.7)) : fetch(x, y)
  let c = pic.rgb

  // хмари над дахами, туман між рядами
  if (pic.a < 0.1) {
    c = mix(c, vec3(0.5, 0.32, 0.62), floor(smoothstep(0.46, 0.7, air.r) * 5 + 0.5) * 0.07)
  }

  if (pic.a < 0.45) {
    c = mix(c, vec3(0.45, 0.3, 0.6), clamp(floor((air.g - 0.34) * smoothstep(0.62, 0.2, y / H) * 16 + 0.5) * 0.06, 0, 0.36))
  }

  // вікна далеко то гаснуть, то вмикаються
  if (pic.a > 0.25 && pic.a < 0.29 || pic.a > 0.36 && pic.a < 0.39) {
    c = vec3(c * (0.5 + 0.5 * smoothstep(0.25, 0.5, line(time * 0.13 + hash(floor(x / 5), floor(y / 7), 215) * 60, 216))))
  }

  // потяг на естакаді
  const R = floor(H * 0.34) + 9
  const at = x - (mod(time * 105, 2600) - 900)

  if (!isRoad && y >= R && y < R + 27 && pic.a < 0.55 && at > -520 && at < 0) {
    const m = mod(at, 104)
    const v = y - R

    if (m > 3 && v > 1 && !(v > 24 && (m < 7 || m > 100))) {
      const isPane = v > 11 && v < 21 && mod(m, 13) > 3 && m > 8 && m < 98
      const isDark = hash(floor(at / 13), 2, 217) < 0.25
      c = isPane ? (isDark ? vec3(0.62, 0.45, 0.3) : vec3(1, 0.86, 0.56)) : v > 6 && v < 8 ? vec3(0.82, 0.3, 0.5) : v > 22 ? vec3(0.26, 0.28, 0.55) : vec3(0.12, 0.13, 0.32)
    }

    if (at > -3 && v > 5 && v < 11) {
      c = vec3(1, 0.96, 0.8)
    }
  }

  // неон: одна літера часом пригасає
  const hum = 0.9 + 0.1 * sin(time * 3)
  const tired = 0.45 + 0.55 * smoothstep(0.3, 0.42, beat(0).r)

  if (pic.a > 0.75) {
    const isTired = pic.a > 0.85 && y < H * 0.86 - 104 && y > H * 0.86 - 129
    c = vec3(mix(c, vec3(1), 0.18) * (isTired ? tired : hum))
  }

  const glow = (dx: number, dy: number, rx: number, ry: number, reach: number, tint: vec3, power: number) => {
    const u = max(0, abs(dx) - rx)
    const v = max(0, abs(dy) - ry)
    const f = max(0, 1 - length(vec2(u, v)) / reach)
    c = vec3(c + tint * (floor(f * f * 8 + di) * 0.125 * power * (pic.a > 0.67 && pic.a < 0.75 ? 0.15 : 1)))
  }
  const di = hash(x, y, 222) * 0.5
  const my = isRoad ? G + depth * 1.7 : y
  const wet = isRoad ? 0.8 : 1

  if (abs(l + 30) < 110) {
    glow(l + 30, my - H * 0.7 + 54, 9, 50, 84, vec3(1, 0.3, 0.62), 0.34 * hum * wet)
  }

  if (abs(r - 101) < 110) {
    glow(r - 101, my - H * 0.86 + 78, 9, 74, 84, vec3(0.25, 0.85, 0.95), 0.26 * hum * wet)
  }

  if (l < 10) {
    glow(l + 110, my - G - 36, 52, 20, 60, vec3(1, 0.62, 0.26), 0.3 * wet)
  }

  // конус світла під ліхтарем
  const drop = G + 135 - my

  if (abs(r - 60) < 90 && drop > -30) {
    const u = abs(r - 60)
    glow(r - 60, my - G - 135, 3, 1, 44, vec3(1, 0.82, 0.5), 0.5 * wet)

    if (drop > 0 && drop < 137 && u < 6 + drop * 0.46) {
      c = vec3(c + vec3(1, 0.78, 0.48) * (floor((1 - u / (6 + drop * 0.46)) * (1 - drop / 260) * 6 + 0.6) * 0.035 * wet))
    }
  }

  if (isRoad) {
    const gloss = noise(x / 34, depth / 7, 225)
    c = vec3(c * (0.36 + 0.4 * smoothstep(0.35, 0.65, gloss)) + vec3(0.03, 0.035, 0.09))

    // бордюр і розмітка
    if (depth < 3) {
      c = depth < 2 ? vec3(0.3, 0.3, 0.52) : vec3(0.05, 0.05, 0.14)
    }

    // кола від крапель
    const a = floor(x / 26)
    const b = floor(depth / 9)
    const n = hash(a, b, 226)
    const age = fract(time * 1.1 + n * 9)
    const u = (x - (a + 0.3 + 0.4 * n) * 26) / 9
    const v = (depth - (b + 0.5) * 9) / 3.4
    const e = length(vec2(u, v))

    if (n < 0.75 && depth > 4 && abs(e - age) < 0.13) {
      c = vec3(c + vec3(0.4, 0.45, 0.7) * ((1 - age) * 0.5))
    }
  }

  // цигарка: жар і дим
  const cu = r - 35
  const cv = y - G - 48

  if (abs(cu) < 30 && cv > -2 && cv < 70) {
    if (cv < 1 && cv >= 0 && cu >= 0 && cu < 4) {
      c = cu < 1 ? mix(vec3(0.8, 0.25, 0.1), vec3(1, 0.72, 0.3), 0.5 + 0.5 * sin(time * 1.3)) : vec3(0.85, 0.82, 0.8)
    } else if (cv > 1) {
      const thick = 1 - abs(cu + cv * 0.12 + sin(cv / 9 - time * 1.2) * (1 + cv * 0.07)) / (1.5 + cv * 0.1)
      c = mix(c, vec3(0.75, 0.75, 0.9), clamp(floor(max(thick, 0) * (1 - cv / 70) * 5 + 0.4) * 0.1, 0, 0.5))
    }
  }

  // пара з люка
  const su = x - 120

  if (y > G - 14 && y < G + 120 && su > -40 && su < 70) {
    const v = (y - G + 14) / 134
    const thick = 1 - abs(su - v * 26 - sin(y / 17 - time) * 5) / (7 + 26 * v)
    c = mix(c, vec3(0.58, 0.5, 0.74), clamp(floor((air.a - 0.18) * max(thick, 0) * (1 - v) * 9 + 0.5) * 0.08, 0, 0.45))
  }

  // дощ: чотири глибини
  for (let n = 0; n < 4; n++) {
    const wide = 5 + n * 4
    const long = 96 + n * 44
    const q = x + floor(y * 0.16) + n * 37
    const a = floor(q / wide)
    const fall = y + time * (250 + n * 95) + hash(a, n, 230) * 900
    const b = floor(fall / long)

    if (mod(q, wide) < 1 && fall - b * long < 9 + n * 6 && hash(a, b, 231 + n) < 0.55) {
      c = mix(c, vec3(0.68, 0.76, 1), 0.13 + n * 0.06)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, pulse, live, show] })
