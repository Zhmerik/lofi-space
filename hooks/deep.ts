import {
  abs, buffer, clamp, composer, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, sqrt, table, time,
  unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Підводна станція: відсік із великим ілюмінатором, а за ним глибина; y росте вгору.
// art: нерухома частина, рахується один раз; окремо, за правим краєм, лежить кит. live: вода, медузи, риби, прилади.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x0a141c, 0x142430, 0x213a48, 0x355868, 0x5c8896, 0xacd4d8,
  0x7a2c14, 0xc8581e, 0xf49a3c,
  0x3e2a14, 0x7c5424, 0xc28a3c, 0xf6d484,
  0x0a2a40, 0x113e54, 0x1d586a, 0x378088,
  0x061420, 0x0c2230, 0x163546,
  0x7a2854, 0xd84a7c, 0xff9cac, 0xb04422, 0xff8c4c, 0x7450c4,
  0xfff0b8, 0xffc060, 0x84f6e4, 0x2aa898,
  0x12344f, 0x1b4a68, 0x2b6585, 0x4c8aa6, 0xa4ced8,
  0x040b11, 0xeef6f4, 0xd8483c, 0x052824,
  0x0f4660, 0x0b3850, 0x092c42,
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

// Кит: u від -112 (хвіст) до 112 (голова), v від осі тіла. Відповідь — номер кольору або -1.
const whale = (u: number, v: number): number => {
  const s = (u + 112) / 224
  const nose = s > 0.78 ? sqrt(max(0, 1 - (s - 0.78) * (s - 0.78) / 0.0484)) : 1
  const up = (3 + 25 * smoothstep(0.08, 0.66, s)) * nose
  const low = (3 + 28 * smoothstep(0.14, 0.72, s)) * nose

  // хвостові лопаті й плавці
  if (s < 0.17) {
    if (abs(v) < (0.17 - s) * 190 && u > -112 + (32 - abs(v)) * 0.55) {
      return v > 0 ? 32 : 31
    }
  }
  const fin = u - 26 + v * 0.75

  if (v < -16 && v > -56 && abs(fin) < 12 * smoothstep(-60, -22, v)) {
    return fin > 4 * smoothstep(-60, -22, v) ? 33 : 31
  }

  if (v > 0 && v < up + 9 - abs(u + 48) * 0.8 && u > -62 && u < -38) {
    return 31
  }

  if (s < 0 || s > 1 || v > up || v < -low) {
    return -1
  }
  const mouth = -7 - (112 - u) * 0.05 + smoothstep(74, 112, u) * 7

  if (length(vec2(u - 66, v + 4)) < 2.2) {
    return u < 66 ? 35 : 36
  }

  if (abs(v - mouth) < 0.9 && u > 52) {
    return 30
  }
  const belly = -low * 0.18 - 5 + (noise1(u / 13, 3, 61) - 0.5) * 6

  if (v < belly) {
    return u > -20 && mod(v + u * 0.04, 4) < 1.2 ? 33 : 34
  }

  return noise(u / 3.4, v / 3.4, 62) > 0.86 && v > 0 ? 34 : clamp(floor(31.2 + v / up * 1.5 + (noise(u / 17, v / 7, 63) - 0.5) * 1.6), 30, 33)
}

// Водорості: висота частиною вікна й місце кореня над рівнем дна (bed у точці, де росте стебло).
const KELP = [[0.36, 22], [0.40, 20], [0.29, 15], [0.32, 14], [0.39, 15], [0.45, 20], [0.35, 25], [0.26, 31]] as const

// Медузи: розмір, ритм, висота, швидкість.
const JELLY = [[0.54, 0.13, 0.69, 0.9], [0.82, 0.73, 0.14, 0.36], [0.06, 0.81, 0.14, 0.1], [0.65, 0.96, 0.59, 1.0], [0.02, 0.33, 0.8, 0.47], [0.51, 0.67, 0.99, 0.56], [0.61, 0.43, 0.67, 0.44]] as const

const bed = (l: number, H: number): number =>
  floor(H * 0.255 + 34 * smoothstep(-40, -260, l) + 40 * smoothstep(410, 640, l) + (noise1(l / 48, 1, 71) - 0.5) * 18 + (noise1(l / 13, 2, 72) - 0.5) * 5)

// Купол станції: u від осі, v від дна.
const dome = (u: number, v: number, wide: number, s: number): number => {
  const rise = v - 26

  if (rise >= 0 && length(vec2(u, rise)) < wide) {
    const d = length(vec2(u, rise))
    const rib = abs(mod(u / sqrt(max(1, wide * wide - rise * rise)) * 3 + 10, 1) - 0.5) > 0.44
    const isPane = rise > 9 && rise < 19 && mod(u + 60, 13) > 4 && abs(u) < wide - 9 || rise > 28 && rise < 35 && mod(u + 60, 13) > 6 && abs(u) < wide - 21

    return isPane ? (hash(floor((u + 60) / 13), floor(rise / 20), s) < 0.8 ? 27 : 28) : d > wide - 2.2 && u > -wide * 0.4 ? 4 : rib ? 1 : clamp(floor(1.6 + u / wide * 1.4 + rise / wide * 0.8), 1, 3)
  }

  if (rise < 0 && rise > -7 && abs(u) < wide + 5) {
    return rise > -2 ? 4 : mod(u, 9) < 2 ? 8 : 2
  }

  if (v < 20 && v > -8 && (abs(abs(u) - wide * 0.72 - (20 - v) * 0.22) < 2.4 || abs(u) < 5)) {
    return u > 0 ? 2 : 1
  }

  return rise > wide - 1 && rise < wide + 24 && abs(u) < 1 ? 3 : -1
}

// Гілка коралу: віяло прутиків, що двоїться догори.
const coral = (u: number, v: number, tall: number, s: number): number => {
  if (v < 0 || v > tall) {
    return -1
  }
  const t = v / tall
  const many = t < 0.32 ? 1 : t < 0.62 ? 2 : 4
  const lean = (noise1(v / 7, 1, s) - 0.5) * 5
  const spread = t * tall * 0.62
  const q = (u + lean + spread) / max(1, spread * 2) * many
  const mid = (abs(q - floor(q) - 0.5)) * spread * 2 / many

  return q > 0 && q < many && mid < 2.6 - t * 1.3 || t < 0.1 && abs(u + lean) < 3 ? (t > 0.88 ? 2 : u + lean > 0 ? 1 : 0) : -1
}

// Мідний шолом водолаза.
const helmet = (u: number, v: number): number => {
  const d = length(vec2(u, v - 34))
  const w = length(vec2(u + 5, v - 34))

  if (v >= 0 && v < 13 && abs(u) < 29 - (v > 8 ? 6 : 0)) {
    return mod(u + 30, 9) < 3 && v > 3 && v < 7 ? 12 : v > 11 ? 12 : 9 + clamp(floor(2 - u * 0.05), 0, 2)
  }

  if (w < 15) {
    const isBar = abs(mod(u + 5 + 9, 6) - 3) < 0.7 && w < 11

    return w > 12.4 ? (u + 5 < v - 34 ? 12 : 10) : isBar ? 11 : w > 11 ? 9 : length(vec2(u + 9, v - 39)) < 4 ? 5 : u + v > 34 ? 14 : 13
  }

  if (length(vec2(u - 21, v - 35)) < 7) {
    return length(vec2(u - 21, v - 35)) > 5 ? 12 : 13
  }

  if (d < 25) {
    return 9 + clamp(floor(2.6 - (u + 8) * 0.05 + (v - 34) * 0.045), 0, 3)
  }

  return abs(u) < 5 && v > 56 && v < 65 ? (v > 62 ? 12 : 10) : -1
}

// Банка зі світним планктоном.
const jar = (u: number, v: number): number => {
  if (v >= 40 && v < 48 && abs(u) < 13) {
    return v > 45 ? 12 : 10
  }

  if (v < 0 || v > 42 || abs(u) > 16 - max(0, v - 35) * 0.5) {
    return -1
  }

  return abs(u) > 14.4 || v < 1.5 ? 5 : abs(u + 10) < 1.2 && v > 8 && v < 34 ? 36 : v > 33 ? 14 : v < 5 ? 16 : 13
}

// Четвертий канал: 0 вода, 0.2 далеке, 0.4 дно й корали, 0.5 вогні надворі, 0.6 відсік, 0.8 прилади, 0.9 екран.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(art.size.x / 2)
  const y = p.cell.y

  if (x > 795) {
    const one = whale(x - 909, y - 70)

    return y < 140 && one > -0.5 ? vec4(col(one), 0.6) : vec4(0)
  }

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 260) {
    return vec4(0)
  }
  const l = x + HALF
  const r = x - HALF
  const di = dither(x, y) - 0.5
  const desk = floor(H * 0.17)
  const out = x < 0 ? -l : r
  let c = vec3(0)
  let kind = 0
  const paint = (i: number, k: number) => {
    c = col(i)
    kind = k
  }

  // ---------- за склом ----------
  // далекі схили й колони затопленого міста
  const far = H * 0.34 + 60 * noise1(x / 120, 1, 31) + 26 * noise1(x / 40, 2, 31) + 6 * noise1(x / 8, 3, 31)
  const nearer = H * 0.27 + 56 * noise1(x / 90, 4, 32) + 18 * noise1(x / 27, 5, 32) + 6 * noise1(x / 6, 6, 32)

  if (y < far) {
    paint(39, 0.2)
  }

  for (let n = 0; n < 6; n++) {
    const cx = r - 8 - n * 25
    const tall = H * 0.36 + (hash(n, 1, 34) * 0.7 + 0.3) * 86
    const isRoof = n < 5 && abs(y - H * 0.36 - 100 - (12 - abs(r - 58) * 0.18)) < 7 && r > -6 && r < 122 && hash(floor(r / 7), 2, 34) > 0.2

    if (abs(cx) < 7 && y < tall || abs(cx) < 10 && y < tall && y > tall - 6 || isRoof) {
      paint(mod(cx + 9, 4) < 1.2 ? 41 : 40, 0.2)
    }
  }

  if (y < nearer) {
    paint(nearer - y < 3 ? 40 : 41, 0.2)
  }

  // станція: два куполи й перехід між ними
  const floorA = bed(-96, H)
  const floorB = bed(-6, H)
  const tubeY = floorA + 16

  if (l < -8 && abs(y - tubeY) < 7) {
    paint(y > tubeY + 4 ? 4 : mod(l, 16) < 2 ? 0 : abs(y - tubeY) < 2.5 && mod(l, 16) > 6 && mod(l, 16) < 13 ? 27 : 2, abs(y - tubeY) < 2.5 && mod(l, 16) > 6 && mod(l, 16) < 13 ? 0.5 : 0.4)
  }
  const a = dome(l + 96, y - floorA + 4, 50, 41)
  const b = dome(l + 6, y - floorB + 5, 29, 42)
  const hall = a > -0.5 ? a : b

  if (hall > -0.5) {
    paint(hall, hall > 26.5 && hall < 28.5 ? 0.5 : 0.4)
  }

  // дно з брижами піску
  const top = bed(l, H)

  if (y < top) {
    const fall = top - y
    const wavy = sin((y * 1.7 + fbm(x / 34, y / 9, 51) * 34) * 0.5)
    paint(13 + clamp(floor(2.3 - fall / 44 + wavy * 0.75 + (fall < 3 ? 0.8 : 0) + di), 0, 3), 0.4)
  }

  // брили, а на них корали й губки
  for (let n = 0; n < 9; n++) {
    const cx = n < 2 ? -214 + n * 34 : n < 3 ? 52 : n < 5 ? 150 + (n - 3) * 104 : 408 + (n - 5) * 44
    const base = bed(cx, H) - 6
    const wide = 17 + 17 * hash(n, 1, 55)
    const high = (n > 4 ? 24 : 13) + 20 * hash(n, 2, 55)
    const u = l - cx
    const v = y - base
    const lump = high * (1 - u * u / (wide * wide)) + (noise(l / 6, y / 7, 56) - 0.5) * 9
    const tint = mod(n, 3)

    for (let q = 0; q < 3; q++) {
      const bx = u - (q - 1) * wide * 0.56
      const one = coral(bx, v - high * (q === 1 ? 0.86 : 0.5), 20 + 24 * hash(n, 3 + q, 55), 57 + n * 3 + q)

      if (one > -0.5) {
        const hue = mod(n + q, 3)
        paint(hue < 1 ? 20 + one : hue < 2 ? 23 + min(one, 1) : one > 1.5 ? 28 : 25, one > 1.5 ? 0.5 : 0.4)
      }
    }

    if (abs(u) < wide && v < lump && v > -8) {
      paint(17 + clamp(floor(1.2 + (noise(l / 5, y / 6, 58) - 0.5) * 2.4 + (lump - v < 3 ? 1 : 0) + tint * 0.1), 0, 2), 0.4)
    }

    // актинії світяться біля підніжжя
    const w = length(vec2(u - wide * 0.8, (v - 5) * 1.3))

    if (w < 8 && v > 2 && mod(l, 3) < 2) {
      paint(w > 5.5 ? 28 : 29, w > 5.5 ? 0.5 : 0.4)
    }
  }

  // ---------- відсік ----------
  const roof = floor(H * 0.92)
  const low = desk + 10
  // заокруглений отвір: відстань до нього назовні
  const hx = max(0, out - (216 - 58))
  const hy = max(max(0, y - (roof - 58)), max(0, low + 40 - y) * 58 / 40)
  const rim = length(vec2(hx, hy)) - 58

  if (rim > 0) {
    const w = noise(x / 40, y / 40, 81)
    const isSeam = mod(out - 232, 74) < 1.2 && out > 232 || mod(y - 14, 118) < 1.2 && out > 232
    let k = clamp(floor(1.9 + (w - 0.5) * 1.4 + (fbm(x / 9, y / 9, 82) - 0.5) * 1.6 + di * 0.7 - (isSeam ? 1.4 : 0)), 0, 3)

    if (rim < 15) {
      const bolt = length(vec2(mod(x < 0 ? l : r, 26) - 13, mod(y, 26) - 13))
      k = rim < 2 ? 0 : rim < 4 ? 5 : rim < 6 ? 4 : rim > 13 ? 0 : bolt < 2.4 && (rim > 7 && rim < 13 || out < 160) ? 5 : 2
    }

    // помаранчева смуга й труба вздовж стелі
    if (rim >= 15 && y > roof + 16 && y < roof + 25) {
      k = y > roof + 22 ? 5 : y > roof + 18 ? 3 : 1
    }

    if (rim >= 15 && rim < 19 && out < 236) {
      k = 7
    }
    paint(k, 0.6)

    // манометр і вентиль на стіні
    const gu = out - 262
    const gv = y - H * 0.66
    const gd = length(vec2(gu, gv))

    if (gd < 22) {
      const isTick = gd > 13 && gd < 17 && mod(gu * 1.3 + gv * 0.7, 6) < 1.6
      paint(gd > 18.5 ? (gu < gv ? 12 : 10) : abs(gu - gv * 0.7) < 1.2 && gv > -2 ? 37 : isTick ? 35 : 36, 0.6)
    }
    const vv = y - H * 0.4
    const vd = length(vec2(gu, vv))

    if (vd < 21 && (vd > 16 || abs(gu) < 2 || abs(vv) < 2) || vd < 5) {
      paint(gu < vv ? 8 : vd > 18.5 ? 6 : 7, 0.6)
    } else if (abs(gu) < 4 && gd > 21 && y > desk && y < H * 0.86) {
      paint(gu < -1 ? 4 : gu < 2 ? 3 : 1, 0.6)
    }
  }

  // дві тонкі опори обабіч чату
  const strut = abs(abs(x) - 204)

  if (strut < 4 && y < roof && rim <= 0) {
    paint(abs(x) > 206 ? 1 : abs(x) > 202 ? 3 : 4, 0.6)

    if (strut < 2 && mod(y, 34) < 3) {
      paint(5, 0.6)
    }
  }

  // пульт
  if (y < desk) {
    const fall = desk - y
    const slab = mod(x + 48, 96)
    paint(fall < 2 ? 5 : fall < 5 ? 4 : slab < 1.2 ? 0 : clamp(floor(2.5 - fall / desk * 1.5 + (noise(x / 30, y / 9, 84) - 0.5) + di * 0.6), 0, 3), 0.6)
    const gx = floor((x + 1000) / 11)
    const gy = floor((fall - 12) / 9)
    const bx = x + 1000 - gx * 11
    const by = fall - 12 - gy * 9
    const isKeys = hash(floor(gx / 4), 1, 85) < 0.52 && gy >= 0 && gy < 3 && abs(l + 116) > 46 && abs(r - 92) > 78 && r < 250

    if (isKeys && bx > 2 && bx < 9 && by > 1 && by < 6) {
      const hue = hash(gx, gy, 86)
      paint(by < 2 ? 5 : hue < 0.16 ? 37 : hue < 0.4 ? 27 : hue < 0.62 ? 28 : hue < 0.8 ? 4 : 1, hue < 0.62 && by >= 2 ? 0.8 : 0.6)
    }

    if (fall > desk - 7 && mod(x - y, 12) < 6) {
      paint(8, 0.6)
    }
  }

  // круглий сонар
  const su = l + 116
  const sv = y - floor(desk * 0.62)
  const sd = length(vec2(su, sv))

  if (sd < 41 && sv > -34) {
    paint(sd > 38 ? (su < sv ? 5 : 1) : sd > 34 ? 2 : 38, sd > 34 ? 0.6 : 0.9)
  }

  const base = floor(desk * 0.5)
  const hat = helmet(r - 48, y - base)
  const pot = jar(r - 128, y - base + 4)
  const dark = max(smoothstep(1, 0.3, length(vec2((r - 54) / 40, (y - base) / 8))), smoothstep(1, 0.3, length(vec2((r - 132) / 26, (y - base + 4) / 7))))

  if (hat > -0.5) {
    paint(hat, 0.6)
  } else if (pot > -0.5) {
    paint(pot, pot > 12.5 && pot < 17 ? 0.8 : 0.6)
  } else if (y < desk) {
    c = vec3(c * (1 - 0.55 * floor(dark * 4 + di + 0.5) / 4))
  }

  return vec4(c, kind)
})

const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    // промені сходяться вгорі й повільно пливуть
    noise((x + (y - 900) * 0.34) / 34 + time * 0.09, time * 0.12, 110) * noise((x + (y - 900) * 0.34) / 13 - time * 0.07, 3 + time * 0.1, 111),
    fbm((x + time * 5) / 120, y / 26, 140),
    fbm(x / 60, (y + time * 3) / 60, 120),
    0,
  )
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
  const desk = floor(H * 0.17)
  const pic = art.at(vec2(x + floor(art.size.x / 2), y))
  const di = dither(x, y) - 0.5
  // мереживо світла: ним грають і дно, і стіни відсіку
  const na = noise(x / 15 + time * 0.36, y / 8 - time * 0.21, 201)
  const nb = noise(x / 11 - time * 0.3, y / 6 + time * 0.26, 202)
  const web = smoothstep(0.86, 1, 1 - abs(na - nb))

  if (pic.a > 0.55) {
    let c = pic.rgb
    const isNight = 0.5 + 0.5 * smoothstep(0, H, y)

    if (pic.a > 0.86) {
      // екран сонара: кільця, промінь і цілі, що гаснуть
      const u = l + 116
      const v = y - floor(desk * 0.62)
      const d = length(vec2(u, v))
      const turn = time * 1.1
      const sx = sin(turn)
      const sy = sin(turn + 1.5708)
      const ahead = u * sx + v * sy
      const side = u * sy - v * sx
      const trail = ahead > 0 || side > 0 ? smoothstep(-0.2, 1, (ahead - max(0, -side) * 3) / max(d, 1)) * (side > -1 ? 1 : 0) : 0
      c = vec3(c + vec3(0.06, 0.5, 0.38) * (floor(trail * 5 + di + 0.5) / 5 * 0.7))

      if (abs(mod(d, 11) - 1) < 0.6 || abs(u) < 0.6 || abs(v) < 0.6) {
        c = vec3(c + vec3(0.03, 0.24, 0.19))
      }

      if (abs(side) < 0.9 && ahead > 0) {
        c = vec3(0.55, 1, 0.85)
      }

      for (let n = 0; n < 3; n++) {
        const bu = -19 + n * 17
        const bv = 14 - n * 13 + (n > 1 ? 26 : 0)
        const seen = 1 - mod(turn - (n < 1 ? 5.35 : n < 2 ? 6.1 : 0.72), 6.2832) / 6.2832

        if (length(vec2(u - bu, v - bv)) < 2.1) {
          c = mix(c, vec3(0.75, 1, 0.8), seen * seen)
        }
      }
    } else if (pic.a > 0.7) {
      // лампочки блимають кожна у своєму ритмі
      const g = hash(floor((x + 1000) / 11), floor((desk - y - 12) / 9), 87)
      const isOff = r < 100 || r > 156 ? sin(time * (0.3 + g * 1.4) + g * 60) > 0.72 : false
      c = isOff ? vec3(c * 0.35) : c
    } else {
      c = vec3(c * (vec3(0.42, 0.56, 0.66) * isNight + vec3(0.07, 0.2, 0.22) * (floor(web * 3 + di + 0.5) / 3)))
      const glow = (gu: number, gv: number, reach: number, tint: vec3) => {
        const f = max(0, 1 - length(vec2(gu, gv)) / reach)
        c = vec3(c + pic.rgb * tint * (floor(f * f * 8 + di + 0.5) / 8))
      }
      glow(l + 116, (y - desk * 0.62) * 1.2, 120, vec3(0.2, 1, 0.8))
      glow(r - 128, (y - desk * 0.6) * 1.1, 96, vec3(0.5, 1.5, 1.4))
      glow(r - 20, (y - desk - 40) * 0.8, 170, vec3(1.1, 0.72, 0.4))
    }

    // планктон у банці
    const ju = r - 128
    const jv = y - floor(desk * 0.5) + 4

    if (abs(ju) < 14 && jv > 4 && jv < 33) {
      c = vec3(c + vec3(0.02, 0.2, 0.22) * (0.6 + 0.4 * sin(time * 0.9)))

      for (let n = 0; n < 5; n++) {
        const pu = ju - 10 * sin(time * (0.23 + n * 0.07) + n * 2.2)
        const pv = jv - 18 - 11 * sin(time * (0.31 + n * 0.05) + n * 1.3)

        if (abs(pu) < 1.5 && abs(pv) < 1.5) {
          c = n < 3 ? vec3(0.62, 1, 0.92) : vec3(1, 0.72, 0.86)
        }
      }
    }

    return vec4(min(c, vec3(1)), 1)
  }

  // ---------- вода ----------
  const air = haze.sample(p.uv)
  const t = floor(clamp((y / H - 0.2) * 1.3, 0, 1) * 17 + di) / 17
  const water = mix(mix(vec3(0.02, 0.105, 0.19), vec3(0.03, 0.25, 0.39), smoothstep(0, 0.55, t)), vec3(0.14, 0.54, 0.63), smoothstep(0.5, 1, t))
  const isFar = pic.a > 0.1 && pic.a < 0.3
  let c = pic.a < 0.1 ? water : isFar ? mix(vec3(pic.rgb), water, 0.35) : vec3(pic.rgb)
  const ray = floor(smoothstep(0.24, 0.62, air.r) * smoothstep(0.12, 0.95, y / H) * 7 + di + 0.5) / 7
  c = vec3(c + vec3(0.16, 0.36, 0.36) * (ray * (isFar ? 0.4 : pic.a < 0.1 ? 0.6 : 0.2)))

  // кит пливе вдалині
  if (pic.a < 0.3) {
    const span = W + 340
    const wx = mod(time * 11 + 430, span) - span / 2
    const wu = x - floor(wx)
    const tail = (112 - wu) / 224
    const wv = y - floor(H * 0.63 + 11 * sin(time * 0.19) + sin(time * 0.85 + wu * 0.018) * 13 * tail * tail)

    if (abs(wu) < 113 && abs(wv) < 69) {
      const s = art.at(vec2(909 + wu + floor(art.size.x / 2), 70 + wv))

      if (s.a > 0.5) {
        c = vec3(mix(vec3(s.rgb), water, isFar ? 0.6 : 0.36) + vec3(0.1, 0.26, 0.27) * (floor((ray + web * 0.5) * smoothstep(-10, 24, wv) * 5 + di + 0.5) / 5))
      }
    }

    // зграя риб: косяк повертає разом
    const fx = x - time * 17 - 20 * sin(time * 0.23)
    const fy = y - H * 0.45 - 16 * sin(time * 0.31 + x / 130)

    if (abs(fy) < 60) {
      const gx = floor(fx / 15)
      const gy = floor(fy / 9)
      const crowd = smoothstep(0.52, 0.78, noise(gx / 6, gy / 5, 211))
      const qx = floor(fx - gx * 15 - 7 * hash(gx, gy, 212))
      const qy = floor(fy - gy * 9 - 4 * hash(gx, gy, 213) - 1 - 0.8 * sin(time * 5 + gx * 2))

      if (hash(gx, gy, 214) < crowd && qx >= 0 && qx < 7 && (qx < 2 ? abs(qy - 1) < 2 && qx < 1 || qy === 1 : qx < 6 ? qy >= 0 && qy < 3 : qy === 1)) {
        c = mix(water, qy > 1 ? vec3(0.62, 0.92, 0.9) : vec3(0.22, 0.52, 0.62), 0.72)
      }
    }
  }

  // мереживо на піску й вогні станції
  if (pic.a > 0.35 && pic.a < 0.45) {
    c = vec3(c * (0.92 + 0.62 * floor(web * 4 + di + 0.5) / 4))
  }
  const glow = (dx: number, dy: number, reach: number, tint: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / reach)
    c = vec3(c + tint * (floor(f * f * 8 + di + 0.5) / 8 * power))
  }
  const low = floor(H * 0.255)
  const floorA = low + 5
  glow(l + 96, y - floorA - 44, 96, vec3(1, 0.66, 0.3), 0.3)
  glow(l + 6, y - low - 31, 60, vec3(1, 0.66, 0.3), 0.26)

  if (length(vec2(l + 96, y - floorA - 95)) < 2.3) {
    c = sin(time * 2.2) > 0.2 ? vec3(1, 0.36, 0.28) : vec3(0.4, 0.1, 0.1)
  }
  glow(l + 96, y - floorA - 95, 26, vec3(1, 0.24, 0.18), sin(time * 2.2) > 0.2 ? 0.7 : 0.1)

  // малий батискаф з променем
  const tour = W + 420
  const bx = tour / 2 - mod(time * 19 + 470, tour)
  const bu = x - floor(bx)
  const bv = y - floor(H * 0.4 + 7 * sin(time * 0.5))

  if (bu < 30 && bu > -190 && abs(bv) < 60 && pic.a < 0.55) {
    const beam = 1 - abs(bv + 4 + (bu + 18) * 0.16) / (3 - (bu + 18) * 0.2)

    if (bu < -18 && beam > 0) {
      c = vec3(c + vec3(0.72, 0.8, 0.56) * (floor(beam * 4 + di + 0.6) / 4 * 0.42 * smoothstep(-190, -18, bu)))
    }
    const hull = length(vec2(bu / 22, bv / 12))

    if (hull < 1) {
      const w = length(vec2(bu + 7, bv - 1))
      c = w < 6 ? (w > 4.6 ? vec3(0.36, 0.2, 0.1) : vec3(1, 0.94, 0.7)) : bv > 6 ? vec3(1, 0.86, 0.42) : bv < -5 ? vec3(0.62, 0.3, 0.12) : vec3(0.95, 0.65, 0.2)
    } else if (bu > 18 && bu < 28 && abs(bv) < 7 && (bu > 25 || abs(bv) < 2)) {
      c = vec3(0.55, 0.28, 0.12)
    } else if (abs(bu - 2) < 5 && bv > 8 && bv < 18) {
      c = bv > 15 ? vec3(1, 0.86, 0.42) : vec3(0.76, 0.42, 0.14)
    }
  }

  // водорості колишуться біля країв вікна
  for (let n = 0; n < 8; n++) {
    const at = n < 4 ? -196 + n * 17 : 520 + (n - 4) * 15
    const tall = H * KELP[n]![0]
    const v = y - low - KELP[n]![1]

    if (abs(l - at) < 34 && v > 0 && v < tall) {
      const u = l - at - sin(v / 34 - time * 0.8 + n) * v * 0.075
      const leaf = mod(v + n * 5, 13)
      const side = mod(floor((v + n * 5) / 13), 2) < 1 ? 1 : -1
      const isLeaf = u * side > 0 && u * side < 11 - abs(leaf - 5) * 1.7 && abs(leaf - 3 - u * side * 0.5) < 2.4 - u * side * 0.14

      if (abs(u) < 1.2 || isLeaf) {
        c = mix(isLeaf && leaf > 4 + u * side * 0.5 ? vec3(0.24, 0.66, 0.44) : vec3(0.06, 0.32, 0.31), water, 0.14)
      }
    }
  }

  // бульбашки над станцією та з дна
  for (let n = 0; n < 3; n++) {
    const at = n < 1 ? -132 : n < 2 ? 14 : 452
    const u = l - at
    const v = y - low - (n < 1 ? 16 : n < 2 ? -5 : 3) - 14
    const cell = floor((v - time * (30 + n * 7)) / 17)
    const inCell = v - time * (30 + n * 7) - cell * 17
    const big = 1.4 + 2.2 * hash(cell, n, 231)
    const d = length(vec2(u - 9 * (hash(cell, n, 232) - 0.5) - sin(v / 11 + cell) * (2 + v * 0.012), inCell - 8))

    if (v > 0 && d < big && hash(cell, n, 233) < 0.66) {
      c = d > big - 1.1 || big < 2 ? mix(c, vec3(0.78, 1, 0.98), 0.7) : vec3(c + vec3(0.05, 0.12, 0.12))
    }
  }

  // медузи: дзвін стискається, мацаки тягнуться слідом. Світло дає кожна, а тіло малюється в найближчої.
  let u = 999
  let v = 0
  let big = 1
  let beat = 0
  let who = 0
  const hue = (n: number) => mix(mix(vec3(1, 0.5, 0.72), vec3(0.74, 0.55, 1), min(n, 1)), vec3(0.45, 0.9, 1), max(n - 1, 0))

  for (let n = 0; n < 7; n++) {
    const wide = 13 + 13 * JELLY[n]![0]
    const pulse = sin(time * (1.1 + 0.5 * JELLY[n]![1]) + n * 1.9)
    const up = y - mod(H * JELLY[n]![2] * 1.25 + time * (3.4 + 3 * JELLY[n]![3]) + pulse * 2.4, H * 1.25) + H * 0.1
    const off = l - (n < 3 ? -22 - n * 56 : n < 6 ? 408 + (n - 3) * 52 : 190) - 15 * sin(time * 0.13 + n * 2.4)
    const f = max(0, 1 - length(vec2(off, up * 0.9)) / (wide * 2.9))
    c = vec3(c + hue(mod(n, 3)) * (f * f * (0.24 + 0.05 * pulse)))

    if (abs(off) < abs(u) && up < wide && up > -wide * 3.2) {
      u = off
      v = up
      big = wide
      beat = pulse
      who = mod(n, 3)
    }
  }

  if (abs(u) < 30) {
    const wide = big * (1 + 0.1 * beat)
    const tall = big * (0.86 - 0.12 * beat)
    const tint = hue(who)
    const shell = length(vec2(u / wide, v / tall))
    const hem = -2.4 - 1.4 * sin(u * 0.9)

    if (shell < 1 && v > hem) {
      const isRim = shell > 0.86 || v < hem + 2
      const petal = abs(mod(u + wide * 1.5, wide * 0.36) - wide * 0.18)
      const isHeart = shell > 0.2 && shell < 0.7 && v > tall * 0.12 && petal < wide * 0.09
      c = mix(c, isHeart ? mix(tint, vec3(1), 0.55) : tint, isHeart ? 0.7 : isRim ? 0.82 : 0.4 + 0.18 * smoothstep(0, tall, v))
    } else if (v <= hem) {
      const drift = u - sin(v / 11 + time * 1.5 + who) * (1 - v * 0.07)
      const gap = wide * 0.42
      const thread = abs(mod(drift + gap * 8.5, gap) - gap / 2)
      const fade = 1 + v / (big * 3.2)

      if (thread < 0.8 && abs(drift) < wide * 0.84) {
        c = mix(c, tint, floor(fade * 5 + di + 0.5) / 5 * 0.72)
      } else if (abs(drift) < wide * 0.3 + 1.5 * sin(v * 0.7) && v > -big * 1.5) {
        c = mix(c, tint, 0.3 * fade)
      }
    }
  }

  // морський сніг
  for (let n = 0; n < 3; n++) {
    const span = 30 + n * 17
    const qx = x + time * (2 + n * 2) + sin(time * 0.4 + n * 1.7) * 5
    const qy = y + time * (4 + n * 3)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const u = floor(qx - a * span - hash(a, b, 180 + n) * (span - 4))
    const v = floor(qy - b * span - hash(a, b, 186 + n) * (span - 4))

    if (u >= 0 && u < 1 + n * 0.5 && v >= 0 && v < 1 + n * 0.5) {
      c = mix(c, vec3(0.7, 0.96, 0.94), 0.28 + n * 0.12)
    }
  }

  // відблиск на товстому склі
  const slant = mod(x - y * 0.55 + 60, 460)

  if (slant < 40 || slant > 52 && slant < 60) {
    c = vec3(c + vec3(0.016, 0.04, 0.045))
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, live, show] })
