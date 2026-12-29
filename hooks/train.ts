import {
  abs, buffer, clamp, composer, floor, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time, unsigned,
  values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Нічний потяг: купе з великим вікном, за яким пливе ніч; y росте вгору.
// art: купе й речі, рахується один раз. land: чотири смуги краєвиду, замкнені в коло. live: рух.

const CELL = 0.6
const HALF = 192
const LONG = 2048
const PAL = table([
  0x160a0e, 0x2c1418, 0x482220, 0x6c3629, 0x965638, 0xc88a56,
  0x4a2c10, 0x8a5a1e, 0xcc963c, 0xf8dc8c,
  0x08211f, 0x103833, 0x1c564b, 0x347c68,
  0xb8622a, 0xf0a04a, 0xffcf7c, 0xfff2c4,
  0x6a2410, 0xa8441a, 0xe0802c, 0xffc060,
  0x2e3244, 0x5c6480, 0x98a4c0, 0xe4ecf8,
  0x3a1c14, 0x5e3020, 0x8a4c2e, 0xb8744a,
  0xb03a3c, 0x3a6090, 0xf0e4c8, 0xf4d85c, 0x0c0810,
  0x1a1f4a, 0x262e62, 0x36427e, 0x7284bc, 0xb4c2ec,
  0x0f1434, 0x182048,
  0x0a1830, 0x11243f, 0x1a3450, 0x2b4f68,
  0x060919, 0x0b1026, 0x131a38, 0x2c3a68,
  0x04050d, 0x080a18, 0x10142a,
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

// Хвиля з n горбів на всю смугу: кінець сходиться з початком.
const wave = (x: number, n: number, s: number): number => {
  const q = x / LONG * n
  const i = floor(q)
  const f = q - i

  return mix(hash(mod(i, n), 0, s), hash(mod(i + 1, n), 0, s), f * f * (3 - 2 * f))
}

// Те саме поле плям, але теж замкнене: n клітинок на всю смугу.
const patch = (x: number, y: number, n: number, s: number): number => {
  const q = x / LONG * n
  const i = floor(q)
  const j = floor(y)
  const f = q - i
  const g = y - j
  const u = f * f * (3 - 2 * f)
  const a = mod(i, n)
  const b = mod(i + 1, n)

  return mix(mix(hash(a, j, s), hash(b, j, s), u), mix(hash(a, j + 1, s), hash(b, j + 1, s), u), g * g * (3 - 2 * g))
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

const ridge = (x: number): number => 34 + 78 * wave(x, 13, 11) * wave(x, 5, 12) + 26 * wave(x, 41, 13) + 9 * wave(x, 150, 14) + 3 * wave(x, 512, 15)
const hill = (x: number): number => 34 + 34 * wave(x, 9, 21) + 10 * wave(x, 34, 22) + 3 * wave(x, 160, 23)

const pine = (x: number, y: number, cx: number, h: number, s: number): number => {
  const u = abs(x - cx)
  const t = h - y - u * 0.12

  if (t < 0) {
    return 0
  }

  if (u < 1 + h / 150 && t < h * 0.2) {
    return 1
  }
  const row = floor(t / 6)
  const inRow = t - row * 6
  const reach = (2 + t * 0.27) * (0.44 + 0.7 * hash(row, x < cx ? 1 : 2, s)) * (inRow < 1 ? 0.78 : inRow < 3 ? 1 : inRow < 4 ? 0.72 : 0.42) + (hash(floor(x / 2), row, s + 5) - 0.5) * 3

  if (u > reach) {
    return 0
  }

  // Місяць праворуч, тож світлі саме праві краї гілок.
  return x > cx && inRow < 2 && u > reach * 0.55 ? 3 : inRow < 3 && hash(floor(x / 4), row, s + 3) > 0.66 ? 2 : 1
}

// Четвертий канал: 0 порожньо, 0.6 земля, 1 світло.
const land = buffer({ size: [2048, 620], once: true, filter: 'nearest' }, p => {
  const x = p.cell.x
  const y = p.cell.y
  const di = dither(x, y) - 0.5

  if (y < 140) {
    // далеке місто під горами
    const slot = floor(x / 14)
    const mid = 1 - abs(x - 1420) / 330
    const tall = mid > 0 ? 16 + 74 * mid * hash(slot, 1, 31) * hash(slot, 2, 31) + 18 * mid : 0
    const inSlot = x - slot * 14
    const wide = 9 + 5 * hash(slot, 3, 31)

    if (y < tall && inSlot < wide) {
      const isLit = mod(inSlot, 3) > 1 && mod(y, 4) > 1.5 && hash(slot * 9 + floor(inSlot / 3), floor(y / 4), 33) < 0.42

      return isLit && y < tall - 3 ? vec4(col(hash(slot, floor(y / 4), 34) < 0.7 ? 16 : 24), 1) : vec4(col(inSlot > wide - 2 ? 41 : 40), 0.6)
    }

    if (abs(inSlot - 4) < 0.7 && y < tall + 9 && tall > 52) {
      return vec4(col(40), 0.6)
    }

    // гори: сніг на гребенях, світліший бік до місяця
    const top = ridge(x)

    if (y > top) {
      return vec4(0)
    }
    const slope = ridge(x + 7) - ridge(x - 7)
    const fall = top - y
    // ребра спускаються від гребеня навскоси; праві боки ловлять місячне світло
    const rib = patch(x + fall * 0.55, y / 26, 136, 17) * 0.62 + patch(x - fall * 0.4, y / 12, 292, 18) * 0.38
    const lean = patch(x + 3 + fall * 0.55, y / 26, 136, 17) - patch(x - 3 + fall * 0.55, y / 26, 136, 17)
    const isFair = lean * 9 + slope * 0.06 < 0.12
    const line = (6 + 46 * smoothstep(52, 118, top)) * (0.25 + 1.3 * rib)

    if (top > 50 && fall < line) {
      return vec4(col(isFair ? (fall < line * 0.6 ? 39 : 38) : 38 - (fall > line * 0.45 ? 1 : 0)), 0.6)
    }

    return vec4(col(35 + clamp(floor((isFair ? 1.5 : 0.5) + (rib - 0.5) * 1.6 + di), 0, 2)), 0.6)
  }

  if (y < 280) {
    // пагорби з селами
    const v = y - 140
    const top = hill(x)
    const crowd = smoothstep(0.3, 0.52, wave(x, 7, 41))

    // церква з годинником
    const cu = x - 610
    const cv = v - hill(610) + 3

    if (cv > 0 && abs(cu) < 24) {
      if (abs(cu) < 7 && cv < 44) {
        const isFace = length(vec2(cu, cv - 35)) < 4

        return isFace ? vec4(col(17), 1) : abs(cu) < 2 && abs(cv - 22) < 4 ? vec4(col(16), 1) : vec4(col(cu > 3 ? 45 : 44), 0.6)
      }

      if (abs(cu) < 7 - (cv - 44) * 0.24 && cv < 74) {
        return vec4(col(cu > 0 ? 49 : 47), 0.6)
      }

      if (cu > 6 && cv < 18 - max(0, abs(cu - 14) - 2) * 0.8) {
        return mod(cu, 5) > 3 && cv > 4 && cv < 10 ? vec4(col(15), 1) : vec4(col(cv > 11 ? 47 : 44), 0.6)
      }
    }

    for (let k = -1; k < 2; k++) {
      const slot = floor(x / 32) + k
      const cell = mod(slot, 64)
      const at = slot * 32 + 6 + 18 * hash(cell, 1, 43)
      const u = x - at
      const wide = 7 + 5 * hash(cell, 2, 43)
      const h = v - hill(at) + 2

      if (hash(cell, 3, 43) < crowd * 0.9 && h > 0) {
        const roof = 9 + wide * 0.75 - abs(u) * 0.72

        if (abs(u) < wide && h < 9) {
          const isPane = mod(u + wide, 6) > 2.5 && h > 3 && h < 7 && hash(cell, floor((u + wide) / 6), 44) < 0.75

          return isPane ? vec4(col(hash(cell, 5, 44) < 0.8 ? 16 : 15), 1) : vec4(col(u > wide - 2 ? 45 : 44), 0.6)
        }

        if (abs(u) < wide + 2 && h >= 9 && h < roof) {
          return vec4(col(u > 0 ? 45 : 42), 0.6)
        }

        if (abs(u - wide * 0.5) < 1.5 && h >= 9 && h < roof + 5) {
          return vec4(col(44), 0.6)
        }
      }
    }

    // ліхтарі вздовж дороги
    if (mod(x, 23) < 1 && crowd > 0.3 && v < top + 9 && v >= top) {
      return v > top + 7 ? vec4(col(17), 1) : vec4(col(44), 0.6)
    }

    if (v > top) {
      return vec4(0)
    }
    const field = wave(x + v * 2.2, 26, 45)
    const isRow = field > 0.55 && mod(floor(v - x * 0.12), 4) < 1
    const isBush = patch(x, v / 5, 292, 46) > 0.7

    return vec4(col(42 + clamp(floor(1.3 + (top - v < 2 ? 1.6 : 0) - (top - v) / 60 + (isRow ? 0.7 : 0) - (isBush ? 1 : 0) + di), 0, 3)), 0.6)
  }

  if (y < 460) {
    // ліс у два ряди, місцями рідкий: там видно озеро
    const v = y - 280
    const ground = 12 + 14 * wave(x, 24, 51) + 4 * wave(x, 120, 52)
    let best = 0

    for (let q = 0; q < 2; q++) {
      for (let k = -2; k < 3; k++) {
        const slot = floor(x / 16) + k
        const cell = mod(slot, 128)
        const thick = smoothstep(0.24, 0.52, wave(slot * 16, 11, 53))
        const h = (34 + 74 * hash(cell, 1 + q, 54)) * (0.35 + 0.65 * thick) + (q < 1 ? 16 : 0)
        const one = hash(cell, 3 + q, 54) < 0.25 + thick * 0.7 ? pine(x, v - ground + 6, slot * 16 + 3 + 10 * hash(cell, 5 + q, 54), h, 60 + cell + q * 200) : 0

        if (one > 0.5) {
          best = one + (q < 1 ? 10 : 20)
        }
      }
    }

    if (v < ground) {
      return vec4(col(ground - v < 2 ? 48 : 46), 0.6)
    }

    if (best > 0.5) {
      const one = mod(best, 10)

      return vec4(col(best < 15 ? (one > 2.5 ? 45 : 44) : one > 2.5 ? 49 : one > 1.5 ? 47 : 46), 0.6)
    }

    return vec4(0)
  }

  // узбіччя: кущі, трава, паркан
  const v = y - 460
  const leafy = 18 + 46 * wave(x, 18, 71) * wave(x, 47, 72) + 12 * wave(x, 170, 73) + 5 * hash(floor(x / 2), 1, 74)
  const isFence = wave(x, 6, 75) > 0.55 && (mod(x, 46) < 4 && v < 58 || abs(v - 48) < 2 || abs(v - 34) < 2)

  if (v < leafy) {
    return vec4(col(50 + clamp(floor(0.5 + (patch(x, v / 5, 410, 76) - 0.4) * 3 + (leafy - v < 4 ? 1 : 0)), 0, 2)), 0.6)
  }

  return isFence ? vec4(col(52), 0.6) : vec4(0)
})

// Лампа: u від осі, v від столу.
const lamp = (u: number, v: number): number => {
  const half = 17 + (76 - v) * 0.42

  if (v > 46 && v < 76 && abs(u) < half) {
    const k = u / half
    const fold = sin((k + 1) * 24)

    return v > 74 || v < 48 ? 8 : 14 + clamp(floor(2.7 - k * k * 2.2 + fold * 0.55 - abs(v - 58) * 0.03), 0, 3)
  }

  if (v >= 76 && v < 81 && abs(u) < 2.5) {
    return 9
  }

  if (abs(u) < 2 && v > 8 && v <= 46 || length(vec2(u, (v - 26) * 1.2)) < 5) {
    return u < -0.5 ? 9 : u < 1 ? 8 : 7
  }
  const foot = 17 - (v > 4 ? (v - 4) * 2.6 : 0)

  return v >= 0 && v < 10 && abs(u) < foot ? 6 + clamp(floor(2.6 - u / foot * 1.6 + (v > 3 && v < 5 ? 1 : 0)), 0, 3) : -1
}

// Склянка чаю в підсклянику.
const tea = (u: number, v: number): number => {
  const ring = length(vec2(u - 19, (v - 20) * 0.8))

  if (ring > 6 && ring < 9.4 && u > 13) {
    return ring < 7.4 ? 25 : 23
  }

  // ложка
  if (v > 48 && v < 70 && abs(u + 5 + (v - 48) * 0.3) < 1.2) {
    return 25
  }

  if (abs(u) > 15 || v < 0 || v > 56) {
    return -1
  }
  const k = u / 15

  if (v < 34) {
    // карбований метал
    const lace = sin(u * 0.9) * sin(v * 0.75)

    if (v > 6 && v < 29 && lace > 0.42) {
      return 19 + (k < -0.2 ? 1 : 0)
    }

    return v < 3 || v > 31 ? 25 - (k > 0.3 ? 1 : 0) : 22 + clamp(floor(2.4 - k * 1.8 - (lace > 0.2 ? 1 : 0)), 0, 3)
  }

  if (v > 48) {
    return abs(k) > 0.88 || v > 55 ? 24 : -1
  }

  // лимон у чаї
  if (length(vec2(u - 4, (v - 45) * 1.6)) < 7) {
    return length(vec2(u - 4, (v - 45) * 1.6)) > 5.4 ? 33 : 32
  }

  return abs(k) > 0.9 ? 24 : v > 46 ? 21 : 18 + clamp(floor(2.6 - k * 1.7), 0, 3)
}

const luggage = (u: number, v: number): number => {
  if (v > 50 && v < 60 && abs(u) < 14 && (v > 56 || abs(u) > 10)) {
    return v > 58 ? 29 : 27
  }

  if (abs(u) > 47 || v < 0 || v > 51 || abs(u) + v > 95 || abs(u) - v > 45) {
    return -1
  }

  if (abs(u) > 38 && (v < 9 || v > 42)) {
    return v > 49 || u < -45 ? 9 : 8
  }

  if (abs(abs(u) - 27) < 4) {
    return abs(v - 33) < 3 && abs(abs(u) - 27) < 3 ? 9 : 26 + (mod(v, 4) < 1 ? 1 : 0)
  }

  // наліпки з подорожей
  const a = length(vec2(u + 9, v - 17))

  if (a < 9) {
    return a > 7.4 ? 32 : v > 17 + sin(u * 0.9) * 2 ? 31 : 13
  }

  if (abs(u - 9) < 9 && abs(v - 35 - (u - 9) * 0.12) < 6) {
    return abs(v - 35 - (u - 9) * 0.12) > 4.6 || abs(u - 9) > 7.6 ? 32 : u - 9 > v - 35 ? 30 : 33
  }

  return v > 49 ? 29 : abs(v - 27) < 1 ? 26 : 27 + clamp(floor(1.3 - u * 0.012 + (noise(u / 6, v / 5, 91) - 0.5) * 2), 0, 2)
}

const books = (u: number, v: number): number => {
  for (let n = 0; n < 3; n++) {
    const low = n < 1 ? 0 : n < 2 ? 11 : 20
    const high = n < 1 ? 11 : n < 2 ? 20 : 27
    const mid = n < 1 ? 0 : n < 2 ? -3 : 2
    const wide = n < 1 ? 28 : n < 2 ? 24 : 21

    if (v >= low && v < high && abs(u - mid) < wide) {
      const isPaper = u - mid > wide - 4 && v > low + 1 && v < high - 2

      return isPaper ? 32 : abs(u - mid + wide * 0.55) < 1.6 ? 9 : v > high - 2 ? (n < 1 ? 31 : n < 2 ? 13 : 30) : n < 1 ? 22 : n < 2 ? 11 : 18
    }
  }

  // будильник угорі на книжках
  const w = v - 43
  const d = length(vec2(u + 2, w))

  if (d < 14) {
    if (d > 11) {
      return u + 2 < w ? 9 : 7
    }
    const isHand = abs(u + 2) < 1 && w > -1 && w < 8 || abs(w) < 1 && u + 2 > -1 && u + 2 < 6

    return isHand ? 34 : d > 9 && (abs(u + 2) < 1 || abs(w) < 1) ? 30 : 32
  }

  if (length(vec2(abs(u + 2) - 9, w - 14)) < 5) {
    return w > 15 ? 9 : 8
  }

  return abs(abs(u + 2) - 8) < 1.5 && w < -9 && w > -17 ? 7 : -1
}

// Купе. Четвертий канал: 0 шибка, 0.6 речі, 0.8 те, що світиться саме.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(art.size.x / 2)
  const y = p.cell.y

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 260) {
    return vec4(0)
  }
  const l = x + HALF
  const r = x - HALF
  const di = dither(x, y) - 0.5
  const desk = floor(H * 0.17)
  const roof = floor(H * 0.92)
  // від середини вікна назовні: ліворуч і праворуч однаково
  const out = x < 0 ? -l : r
  let k = -1

  // стіни за завісами
  const isWall = out > 226
  const grain = (gx: number, gy: number) => (fbm(gx, gy, 81) - 0.5) * 3.4

  if (isWall) {
    const m = mod(out - 226, 92)
    const isGroove = m < 2 || m > 90
    const inner = m > 9 && m < 83 && (y > H * 0.5 && y < H * 0.86 || y > H * 0.2 && y < H * 0.46)
    k = isGroove ? 0 : clamp(floor((inner ? 2.2 : 1.7) + grain(x / 5, y / 46) + di * 0.6), 0, 4)

    if (m > 7 && m < 85 && (abs(y - H * 0.5) < 1.5 || abs(y - H * 0.86) < 1.5 || abs(y - H * 0.46) < 1.5)) {
      k = 4
    }

    // мапа маршруту в рамці
    const hu = abs(m - 46)
    const hv = abs(y - H * 0.68)

    if (hu < 27 && hv < 38 && out < 318) {
      const road = m - 46 + sin((y - H * 0.68) / 9) * 9 + (y - H * 0.68) * 0.24
      const isStop = mod(y - H * 0.68 + 30, 15) < 4 && abs(road) < 3
      k = hu > 24 || hv > 35 ? (m < 46 ? 9 : 7) : hu > 22 || hv > 33 ? 2 : isStop ? 34 : abs(road) < 1.2 ? 30 : noise(m / 9, y / 11, 86) > 0.62 ? 24 : 32
    }
  }

  // рама вікна
  const isFrame = y > roof - 11 || y < desk + 9 || out > 217
  const isBar = abs(y - H * 0.77) < 3.5

  if (!isWall && (isFrame || isBar)) {
    const lip = isBar ? y - H * 0.77 + 3.5 : y > roof - 11 ? y - roof + 11 : y - desk
    k = isBar ? 6 + clamp(floor(lip * 0.6), 0, 3) : lip < 1.5 ? 0 : lip > 7 ? 4 : clamp(floor(2.6 + grain(x / 46, y / 4) * 0.6), 1, 4)
  }

  if (y > roof) {
    k = y < roof + 3 ? 8 : clamp(floor(1.8 + grain(x / 46, y / 5) + (mod(y - roof, 30) < 1.5 ? -2 : 0)), 0, 3)
  }

  // завіси: збираються в пасок і знову розходяться
  const tie = H * 0.4
  const span = y > tie ? 24 + 42 * smoothstep(0, H * 0.4, y - tie) : 24 + 20 * smoothstep(0, H * 0.16, tie - y)
  const from = 230 - span + sin(y / 23 + (x < 0 ? 0 : 2)) * 1.6

  if (out > from && out < 236 && y > desk + 7 && y < roof - 6) {
    const q = (out - from) / span
    const fold = sin(q * 25 + sin(y / 60) * 0.7)
    k = 10 + clamp(floor(1.55 + fold * 1.35 - q * 0.5 + di * 0.7), 0, 3)

    if (abs(y - tie) < 5) {
      k = abs(y - tie) > 3.4 ? 7 : 8 + (fold > 0 ? 1 : 0)
    }
  }

  // карниз
  if (abs(y - roof + 14) < 3 && out > 120) {
    k = y > roof - 14 ? 9 : 7
  }

  // столик
  if (y < desk) {
    const depth = desk - y
    const plank = mod(floor(depth * (1.4 - depth / desk * 0.5) / 15), 5)
    const seam = mod(depth * (1.4 - depth / desk * 0.5), 15) < 1
    k = depth < 2 ? 5 : clamp(floor(2.7 + grain((x + plank * 97) / 52, depth / 3.4) - (seam ? 1.6 : 0) - depth / desk * 0.9 + di * 0.7), 0, 4)

    // мереживна серветка під лампою й чаєм
    const e = length(vec2((l + 96) / 82, (y - desk * 0.56) / (desk * 0.3)))
    const hem = 0.93 + 0.07 * sin(l * 0.7)

    if (e < hem) {
      k = e > 0.8 && mod(floor(l / 2) + floor(y / 2), 3) < 1 ? 3 : e > 0.72 && e < 0.76 ? 5 : 32
    }
  }

  // тіні під речами
  const base = floor(desk * 0.5)
  const shade = (cx: number, wide: number) => smoothstep(1, 0.3, length(vec2((x - cx - 5) / wide, (y - base) / 7)))
  const dark = max(max(shade(-HALF - 134, 26), shade(-HALF - 58, 24)), max(shade(HALF + 44, 40), shade(HALF + 132, 62)))

  const a = lamp(l + 134, y - base)
  const b = tea(l + 58, y - base + 6)
  const c = books(r - 44, y - base + 2)
  const d = luggage(r - 132, y - base - 2)
  const one = b > -0.5 ? b : a > -0.5 ? a : c > -0.5 ? c : d

  if (one > -0.5) {
    const isLit = one > 13.5 && one < 17.5 || b > 17.5 && b < 21.5

    return vec4(col(one), isLit ? 0.8 : 0.6)
  }

  return k < -0.5 ? vec4(0) : vec4(vec3(col(k) * (1 - 0.5 * floor(dark * 4 + di + 0.5) / 4)), 0.6)
})

// Хмари й туман на грубій сітці.
const haze = buffer({ scale: 0.075, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    fbm((x + time * 5) / 105, y / 23, 110),
    fbm((x + time * 34) / 130, y / 15, 140),
    fbm((x + time * 3) / 46, y / 11, 120),
    noise(x / 9, (y - time * 13) / 13, 171),
  )
})

// Узбіччя, змазане швидкістю: чотири сусідні точки складено раз і назавжди.
const verge = buffer({ size: [2048, 160], once: true, float: 16, filter: 'nearest' }, p => {
  let sum = 0
  let tint = vec3(0)

  for (let n = 0; n < 4; n++) {
    const s = land.at(vec2(mod(p.cell.x + n * 3, LONG), 460 + p.cell.y))

    if (s.a > 0.5) {
      sum += 0.25
      tint = vec3(tint + s.rgb * 0.25)
    }
  }

  return vec4(tint, sum)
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
  // стик рейок: краєвид і чай ледь здригаються двічі поспіль
  const beat = mod(time, 1.7)
  const jolt = beat < 0.06 || beat > 0.24 && beat < 0.3 ? 1 : 0

  // Далекі стовпи з ліхтарями: третій світить у купе, коли пролітає повз.
  const gap = 640
  const run = x + time * 230
  const post = floor(run / gap)
  const pu = run - post * gap
  const near = pu > gap / 2 ? pu - gap : pu
  const nearPost = pu > gap / 2 ? post + 1 : post
  const isBright = mod(nearPost, 3) < 1
  const lampY = H * 0.6

  if (pic.a > 0.4) {
    const u = l + 134
    const v = y - floor(desk * 0.5) - 58
    const warm = max(0, 1 - length(vec2(u, v * 1.1)) / 250)
    const flick = 1 + 0.03 * sin(time * 1.7)
    const step = floor(warm * warm * 9 + di + 0.5) / 9 * flick
    const pass = isBright ? max(0, 1 - abs(near) / 150) : 0
    let c = pic.rgb

    if (pic.a < 0.7) {
      c = vec3(c * (vec3(0.52, 0.5, 0.68) + vec3(1, 0.74, 0.42) * (step * 1.1) + vec3(0.34, 0.26, 0.16) * (floor(pass * 5 + di + 0.5) / 5)))
      // холодне місячне світло на столику праворуч
      const beam = y < desk ? smoothstep(120, 0, abs(r - 60 + (desk - y) * 0.5)) : 0
      c = vec3(c + vec3(0.05, 0.08, 0.16) * (floor(beam * 4 + di + 0.5) / 4))
    }

    return vec4(min(c, vec3(1)), 1)
  }

  // небо
  const t = floor(clamp((y / H - 0.36) * 1.75, 0, 1) * 15 + di) / 15
  let c = mix(mix(vec3(0.44, 0.34, 0.55), vec3(0.17, 0.2, 0.45), smoothstep(0, 0.35, t)), vec3(0.035, 0.05, 0.17), smoothstep(0.25, 0.95, t))
  const air = haze.sample(p.uv)
  const star = hash(floor(x / 2), floor(y / 2), 31)

  if (star < 0.009 && y > H * 0.45) {
    c = mix(c, star < 0.003 ? vec3(1, 0.9, 0.78) : vec3(0.84, 0.9, 1), 0.45 + 0.4 * sin(time * (0.5 + star * 160) + star * 9000))
  }

  // місяць іде разом із потягом
  const mx = r - 82
  const my = y - floor(H * 0.63)
  const far = length(vec2(mx, my))
  const halo = max(0, 1 - far / 190)
  c = vec3(c + vec3(0.38, 0.38, 0.56) * (floor(halo * halo * 10 + di + 0.5) / 10 * 0.75))

  if (far < 27) {
    const spot = noise(mx / 8 + 3, my / 8, 35)
    c = far > 25.6 ? vec3(0.9, 0.9, 1) : spot > 0.6 ? vec3(0.7, 0.71, 0.86) : spot > 0.46 ? vec3(0.84, 0.84, 0.93) : vec3(0.98, 0.96, 0.92)
  }

  // хмари, підсвічені місяцем
  const cloud = floor(smoothstep(0.5, 0.74, air.r + (y / H - 0.62) * 0.22) * 5 + di + 0.5) / 5
  c = mix(c, mix(vec3(0.17, 0.19, 0.4), vec3(0.6, 0.58, 0.8), floor(halo * 5 + di + 0.5) / 5), cloud * (far < 27 ? 0.3 : 0.62))

  const mist = vec3(0.3, 0.3, 0.54)
  let shine = 0
  const lay = (ax: number, ay: number, row: number, tall: number, fog: number) => {
    if (ay >= 0 && ay < tall) {
      const s = land.at(vec2(mod(floor(ax), LONG), row + ay))

      if (s.a > 0.5) {
        shine = s.a > 0.9 ? 1 : 0
        c = shine > 0.5 ? mix(vec3(s.rgb), mist, fog * 0.4) : mix(vec3(s.rgb), mist, floor(fog * (1.35 - ay / tall) * 8 + di + 0.5) / 8)
      }
    }
  }
  const shore = floor(H * 0.335)
  lay(x + time * 4, y - floor(H * 0.355), 0, 140, 0.4)
  lay(x + time * 13, y - floor(H * 0.3), 140, 140, 0.16)

  // озеро: тремтливе відбиття пагорбів і місячна доріжка
  if (y < shore) {
    const depth = shore - y
    const ripple = floor(sin(depth * 0.7 - time * 1.8) * (1 + depth * 0.07))
    c = mix(vec3(0.42, 0.4, 0.66), vec3(0.08, 0.1, 0.28), floor(smoothstep(0, 70, depth) * 7 + di + 0.5) / 7)
    const up = depth * 1.15 + 14
    const s = land.at(vec2(mod(floor(x + time * 13) + ripple, LONG), 140 + floor(up + H * 0.035)))

    if (s.a > 0.5 && up < 100) {
      c = s.a > 0.9 ? mix(c, vec3(s.rgb), 0.6) : mix(c, vec3(s.rgb), 0.42)
    }
    const path = max(0, 1 - abs(mx + ripple * 2) / (15 + depth * 0.7))
    const spark = noise((x + time * 13) / 7, depth / 1.6 - time * 1.4, 61)

    if (spark > 0.93 - path * 0.55) {
      c = mix(c, vec3(0.92, 0.92, 1), 0.3 + 0.6 * path)
    }
  }
  lay(x + time * 62, y - floor(H * 0.175) - jolt, 280, 180, 0.1)

  // туман стелиться між деревами
  if (y < H * 0.4) {
    c = mix(c, mist, clamp(floor((air.g - 0.36) * smoothstep(0.42, 0.2, y / H) * 13 + di + 0.5) * 0.06, 0, 0.36))
  }

  // узбіччя змазується на швидкості
  const vy = y - floor(H * 0.13) - jolt

  if (vy >= 0 && vy < 160) {
    const edge = verge.at(vec2(mod(floor(x + time * 230), LONG), vy))
    c = vec3(vec3(c * (1 - edge.a)) + edge.rgb)
  }

  // дроти то провисають, то злітають до стовпа
  for (let n = 0; n < 3; n++) {
    const s = pu / gap - 0.5
    const wy = H * (0.7 - n * 0.036) - 34 * (1 - 4 * s * s) - jolt

    if (abs(y - wy) < 0.8) {
      c = mix(c, vec3(0.03, 0.03, 0.09), 0.85)
    }
  }
  const px = abs(near)

  if (px < 5 && y < H * 0.735) {
    c = mix(c, vec3(0.03, 0.03, 0.07), px < 3 ? 0.95 : 0.5)
  }

  for (let n = 0; n < 3; n++) {
    if (px < 27 - n * 3 && abs(y - H * (0.7 - n * 0.036) + 4) < 1.6) {
      c = mix(c, vec3(0.03, 0.03, 0.07), 0.9)
    }
  }

  if (isBright) {
    const g = max(0, 1 - length(vec2(near - 20, (y - lampY) * 1.25)) / 84)
    c = vec3(c + vec3(1, 0.68, 0.32) * (floor(g * g * 8 + di + 0.5) / 8 * 0.8))

    if (abs(near - 20) < 9 && abs(y - lampY) < 3) {
      c = vec3(1, 0.95, 0.76)
    } else if (near > 0 && near < 24 && abs(y - lampY - 5) < 1.5) {
      c = vec3(0.04, 0.04, 0.08)
    }
  }

  // відбиття лампи в темній шибці й косий відблиск
  const gu = l + 116
  const gv = y - floor(desk * 0.5) - 92
  const g = max(0, 1 - length(vec2(gu, gv * 1.2)) / 100)
  c = vec3(c + vec3(1, 0.6, 0.28) * (floor(g * g * 7 + di + 0.5) / 7 * 0.3))
  const slant = mod(x - y * 0.55 + 90, 420)

  if (slant < 34 || slant > 44 && slant < 52) {
    c = vec3(c + vec3(0.022, 0.026, 0.045))
  }

  // пара над чаєм
  const su = l + 58
  const sv = y - floor(desk * 0.5) - 48

  if (sv > 0 && sv < 78 && abs(su) < 30) {
    const thick = 1 - abs(su - sin(sv / 13 - time * 1.1) * (2 + sv * 0.07)) / (4 + sv * 0.1)
    c = mix(c, vec3(0.94, 0.9, 0.94), clamp(floor((air.a + 0.1) * max(thick, 0) * (1 - sv / 78) * 7 + di + 0.5) * 0.09, 0, 0.5))
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, land, haze, verge, live, show] })
