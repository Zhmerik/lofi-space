import {
  abs, buffer, clamp, composer, cos, floor, fract, int, length, max, min, mix, mod, picture, shader, signed, sin, size, smoothstep, table, time,
  unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Піксельна ніч: млин, хатинка й квітуче дерево над озером; y росте вгору.
// art: нерухома частина, рахується один раз. live: крила млина, вогнище, ліхтарики, пелюстки, відблиски.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x343a7c, 0x2c3470, 0x262c62, 0x1f2654,
  0x10142e, 0x171d3d, 0x20294d,
  0x0d1c2c, 0x122a38, 0x183c48, 0x225256, 0x326c66, 0x4d8a78, 0x7cb495,
  0x24123f, 0x3b1c56, 0x572a6e, 0x7c3b8a, 0xa653a8, 0xcf78c2, 0xf0a6d8, 0xffd5ec,
  0x160e20, 0x251829, 0x3a2636, 0x543a48, 0x75545c, 0x987474,
  0x2c2748, 0x403a62, 0x5a5280, 0x7a71a0, 0xa49cc4, 0xd2cce6,
  0x2e1636, 0x4c2145, 0x722f54, 0x9c4462, 0xc86474,
  0xffe28e, 0xffb658, 0xd9743f,
  0x0a0b1c, 0xf4f0ff, 0x7ee0c8, 0x3f9f98, 0xc8fff0,
  0xf49ac8, 0xffe08a, 0x9fb4ff,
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

// Крона з куль різного розміру: освітлення або -9. Еліпс cx, cy, rx, ry задає її обрис.
const puffs = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, big: number, s: number): number => {
  const gx = floor(x / big)
  const gy = floor(y / (big * 0.8))
  let best = -999
  let shade = -9

  for (let j = -1; j < 2; j++) {
    for (let i = -1; i < 2; i++) {
      const a = gx + i
      const b = gy + j
      const h = hash(a, b, s)
      const ox = (a + 0.2 + 0.6 * h) * big
      const oy = (b + 0.2 + 0.6 * hash(a, b, s + 1)) * big * 0.8
      const r = big * (0.62 + 0.3 * hash(a, b, s + 2))
      const ex = (ox - cx) / rx
      const ey = (oy - cy) / ry
      const nx = (x - ox) / r
      const ny = (y - oy) / (r * 0.86)
      const e = nx * nx + ny * ny
      const order = h * big * 0.7 - oy

      if (ex * ex + ey * ey < 1 && e < 1 && order > best) {
        best = order
        shade = ny * 0.95 - nx * 0.35 + (1 - e) * 0.35 + ey * 0.8
      }
    }
  }

  return shade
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

// Трава жмутками: освітлення залежить від схилу й шуму.
const turf = (x: number, y: number, depth: number, s: number): number => {
  const a = floor(x / 3)
  const b = floor((y + hash(a, 1, s) * 4) / 4)

  return clamp(floor(3.9 - min(depth, 70) * 0.027 + (fbm(x / 40, y / 16, s + 1) - 0.5) * 4.6 + (hash(a, b, s + 2) - 0.5) * 1.9 + (depth < 3 ? 1.4 : 0)), 0, 6)
}

const slope = (l: number, H: number): number => floor(H * (0.36 - 0.42 * smoothstep(-22, 118, l)) + (noise1(l / 33, 3, 60) - 0.5) * 9)
const meadow = (r: number, H: number): number => floor(H * (0.18 - 0.24 * smoothstep(20, -120, r)) + (noise1(r / 37, 3, 61) - 0.5) * 8)

// Вежа млина звужується догори: камінь, дерев'яний ярус, шапка.
const mill = (u: number, v: number): number => {
  const half = v < 118 ? 30 - v * 0.105 : 19 - (v - 118) * 0.75

  if (v < 0 || abs(u) >= half) {
    return -1
  }
  const lamp = u / half

  if (v >= 118) {
    return 34 + clamp(floor(3 - lamp * 1.7 - (mod(v, 5) < 1 ? 1 : 0)), 0, 4)
  }

  if (abs(v - 62) < 2) {
    return 22 + 4
  }

  // вікна й двері
  const isDoor = abs(u) < 8 && v < 24 - max(0, abs(u) - 4)
  const isPane = abs(u + 6) < 5 && abs(v - 44) < 7 || abs(u) < 5 && abs(v - 86) < 7

  if (isDoor || isPane) {
    return isDoor ? (abs(u) > 6 || v > 21 ? 22 + 1 : mod(u, 4) < 1 ? 22 + 2 : 22 + 3) : abs(u + (v < 60 ? 6 : 0)) < 0.6 || abs(v - (v < 60 ? 44 : 86)) < 0.6 ? 22 + 2 : 39
  }

  if (v > 62) {
    return 22 + clamp(floor(3.9 - lamp * 1.6 - (mod(u + 60, 6) < 1 ? 1.4 : 0) + (noise(u / 2, v / 11, 71) - 0.5) * 1.6), 0, 5)
  }
  const line0 = floor(v / 5)
  const one = hash(floor((u + mod(line0, 2) * 4) / 8), line0, 72)
  const joint = mod(v, 5) < 1 || mod(u + mod(line0, 2) * 4, 8) < 1

  return 28 + clamp(floor(3.4 - lamp * 1.7 + (one - 0.5) * 1.8 - (joint ? 1.1 : 0)), 0, 5)
}

// Хатинка: солом'яний дах, балки, світлі вікна.
const hut = (u: number, v: number): number => {
  const roof = 62 - abs(u) * 0.78

  if (u > 14 && u < 24 && v > 40 && v < 68) {
    return v > 64 ? 28 + 4 : 28 + 1 + floor(hash(floor(u / 5), floor(v / 4), 74) * 2)
  }

  if (abs(u) < 46 && v > 24 && v < roof + 2 && v > roof - 27) {
    const row = floor((v + abs(u) * 0.78) / 5)

    return 34 + clamp(floor(2.6 - u * 0.025 + (hash(floor((u + row * 2) / 5), row, 75) - 0.5) * 1.9 - (v < roof - 24 ? 1.6 : 0)), 0, 4)
  }

  if (abs(u) < 36 && v >= 0 && v < roof) {
    const a = abs(u + 17)
    const d = abs(u - 14)

    if (a < 9 && v > 9 && v < 25) {
      return a > 7 || v < 11 || v > 23 ? 22 + 1 : a < 0.6 || abs(v - 17) < 0.6 ? 22 + 2 : v < 14 ? 39 + 1 : 39
    }

    if (d < 7 && v < 25 - max(0, d - 3)) {
      return d > 5 ? 22 + 1 : v > 15 && v < 20 && d < 3 ? 39 : mod(u, 4) < 1 ? 22 + 1 : 22 + 3
    }

    return abs(u) > 33 || v > 27 && v < 30 || abs(u + 1) < 1.5 ? 22 + 2 : 28 + clamp(floor(3.8 - u * 0.02 + (noise(u / 5, v / 5, 76) - 0.5) * 2), 0, 5)
  }

  return -1
}

// У четвертому каналі — матеріал: 0 небо, 0.2–0.4 далечінь, 0.6 поруч, 0.65 крона, 0.8 світло.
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
  const lake = floor(H * 0.235)

  // небо з молочним шляхом
  const t = floor(clamp((y / H - 0.3) * 1.42, 0, 1) * 15 + di) / 15
  c = mix(mix(vec3(0.86, 0.5, 0.68), vec3(0.44, 0.32, 0.66), smoothstep(0, 0.24, t)), mix(vec3(0.2, 0.2, 0.5), vec3(0.055, 0.06, 0.2), smoothstep(0.45, 1, t)), smoothstep(0.16, 0.62, t))
  const across = (x * 0.42 + (y - H * 0.82)) / 74 + (fbm(x / 70, y / 60, 21) - 0.5) * 1.1
  const milk = max(0, 1 - across * across) * fbm(x / 26, y / 24, 24) * smoothstep(0.5, 0.75, y / H)
  c = vec3(c + vec3(0.42, 0.34, 0.62) * (floor(milk * 8 + di) / 8 * 0.9))
  const star = hash(floor(x / 2), floor(y / 2), 31)
  const many = 0.006 + milk * 0.03

  if (star < many && y > H * 0.42) {
    c = mix(c, star < many * 0.3 ? vec3(1, 0.92, 0.75) : vec3(0.85, 0.88, 1), 0.4 + 0.6 * hash(floor(x / 2), floor(y / 2), 32))
  }

  // великий місяць-серп
  const mx = r - 64
  const my = y - floor(H * 0.86)
  const disc = length(vec2(mx, my))
  const bite = length(vec2(mx + 13, my - 7))
  c = vec3(c + vec3(0.5, 0.42, 0.55) * (floor(max(0, 1 - disc / 120) * 7 + di) / 7 * 0.42))

  if (disc < 31 && bite > 28) {
    c = mix(vec3(1, 0.86, 0.62), vec3(1, 0.97, 0.84), smoothstep(0, 14, bite - 28))
    kind = 0.1
  }

  // пагорби й далекий ліс
  const far = H * 0.43 + 34 * line(x / 150, 40) + 12 * line(x / 40, 41)
  const near = H * 0.34 + 40 * line(x / 120 + 7, 42) + 9 * line(x / 30, 43)

  if (y < far) {
    paint(0 + clamp(floor((far - y) / 26 + noise(x / 20, y / 9, 44) + di), 0, 2), 0.2)
  }

  if (ridge(x, y, H * 0.33, 0.02, 26, 47) > 0.5) {
    paint(0 + 3, 0.3)
  }

  if (y < near - 26) {
    paint(4 + 1, 0.35)
  }

  if (ridge(x, y, H * 0.255, -0.02, 38, 50) > 0.5) {
    paint(4 + (noise(x / 9, y / 13, 51) > 0.6 ? 2 : 1), 0.4)
  }

  // пагорб із млином і хатинкою
  const top = slope(l, H)

  if (l < 122 && y < top) {
    paint(7 + turf(x, y, top - y, 63), 0.6)
    const path = abs(l + 92 + (top - y) * 0.34 + sin(y / 13) * 6) - 5 - (top - y) * 0.06

    if (path < 0) {
      paint(22 + 3 + (hash(floor(x / 4), floor(y / 2), 64) < 0.4 ? 1 : 0), 0.6)
    }
  }
  const spin = mill(l + 136, y - slope(-136, H) + 5)

  if (spin > -0.5 && y > top - 5) {
    paint(spin, spin === 39 ? 0.8 : 0.6)
  }
  const home = hut(l + 48, y - slope(-56, H) + 7)

  if (home > -0.5 && y > top - 4) {
    paint(home, home >= 39 && home < 39 + 2 ? 0.8 : 0.6)
  }

  // тин
  if (l < -172 && y >= top && y < top + 13) {
    if (mod(l, 9) < 3 || abs(y - top - 8) < 1) {
      paint(22 + 3, 0.6)
    }
  }

  // галявина праворуч
  const lawn = meadow(r, H)

  if (r > -124 && y < lawn) {
    paint(7 + turf(x, y, lawn - y, 66), 0.6)
  }

  // стовбур і гілки
  const tu = r - 142
  const tv = y - lawn
  const bend = tu + 9 * sin(tv / 58) - tv * 0.05
  const half = 11 + 15 * smoothstep(26, -6, tv) - tv * 0.018

  const bark = (k: number) => {
    const n = noise((x + 5 * noise1(y / 19, 2, 80)) / 3.4, y / 23, 81)
    paint(22 + clamp(floor(2.8 - k * 1.6 + (n - 0.5) * 4.4), 0, 5), 0.6)
  }

  if (tv > -8 && tv < H * 0.36 && abs(bend) < half) {
    bark(bend / half)
  }

  for (let n = 0; n < 3; n++) {
    const way = n < 1 ? -1 : n < 2 ? 1 : -0.6
    const v = tv - H * (0.17 + n * 0.05)
    const u = tu * way
    const limb = v - u * (0.62 - n * 0.1)

    if (u > 0 && u < 92 && abs(limb) < 5 - u * 0.035) {
      bark(limb / 5)
    }
  }

  // крона в цвіту
  const wx = floor(x / 3) * 3 + 1
  const wy = floor(y / 2) * 2
  const qx = wx + (noise(wx / 11, wy / 9, 85) - 0.5) * 24
  const qy = wy + (noise(wx / 9, wy / 11, 86) - 0.5) * 20
  const big = puffs(qx, qy, HALF + 140, H * 0.6, 148, H * 0.215, 50, 87)

  if (big > -8) {
    const small = puffs(qx, qy, HALF + 140, H * 0.6, 156, H * 0.23, 20, 90)
    const v = 2.9 + big * 2 + (small < -8 ? -0.8 : small * 1.1) + (hash(wx, wy, 93) - 0.5) * 2.2
    paint(14 + clamp(floor(v), 0, 7), 0.65)
  }

  // квіти в траві
  const bloom = hash(floor(x / 6), floor(y / 6), 95)
  const isGround = l < 122 && y < top - 6 || r > -124 && y < lawn - 6

  if (isGround && kind > 0.55 && kind < 0.62 && bloom < 0.05 && abs(mod(x, 6) - 2) + abs(mod(y, 6) - 2) < 2) {
    paint(47 + floor(bloom * 59), 0.6)
  }

  // камені довкола вогнища й колода
  const fu = r - 44
  const fv = y - meadow(44, H)

  if (abs(fv + 1) < 4 && abs(fu) < 17 && mod(fu + 20, 8) > 1) {
    paint(fv > 1 ? 28 + 3 : 28 + 1, 0.6)
  }

  if (fv >= -2 && fv < 7 && fu > -46 && fu < -22) {
    paint(fu < -42 ? 22 + 5 : 22 + clamp(floor(1.5 + fv * 0.5 + noise(fu / 7, fv, 97)), 0, 4), 0.6)
  }

  return y < lake && kind < 0.55 ? vec4(0, 0, 0, 0.5) : vec4(c, kind)
})

const LAMPS = table([[62, 0.43, 24], [96, 0.4, 34], [196, 0.41, 26], [24, 0.5, 20], [168, 0.4, 44]])

// Спільне для всього кадру: мерехтіння вогнів рахується раз, а не для кожної клітинки.
const pulse = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, p => vec4(line(time * 3, 160), 0, 0, 0))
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
  const speck = hash(x, y, 222)
  const fetch = (ax: number, ay: number) => art.at(vec2(ax + floor(art.size.x / 2), ay))
  const air = haze.sample(p.uv)
  const lake = floor(H * 0.235)
  const base = fetch(x, y)
  const isLake = base.a > 0.47 && base.a < 0.53
  const depth = lake - y
  const wave = isLake ? floor(sin(depth * 0.8 - time * 1.2) * (0.6 + depth * 0.035) + (noise(x / 15, depth / 2.4 + time * 0.6, 210) - 0.5) * (2 + depth * 0.1)) : 0

  // крона й трава ледь хитаються
  const sway = !isLake && base.a > 0.63 && base.a < 0.68 ? floor(sin(time * 0.9 + y / 40) * 1.3 + 0.5) : 0
  const pic = isLake ? fetch(x + wave, lake + floor(depth * 1.45)) : sway !== 0 ? fetch(x + sway, y) : base
  let c = pic.rgb

  // пухкі хмари
  if (pic.a < 0.15) {
    const edge = haze.sample(vec2(p.uv + vec2(0.003, 0.01))).r
    const thick = floor(smoothstep(0.53, 0.66, air.r) * 4 + 0.5) / 4

    if (!isLake) {
      c = mix(c, air.r > edge ? vec3(0.78, 0.62, 0.86) : vec3(0.36, 0.32, 0.62), thick * 0.62)
    }
    const star = hash(floor(x / 2), floor(y / 2), 125)

    if (star < 0.006 && y > H * 0.5 && thick < 0.2) {
      c = mix(c, vec3(1, 0.97, 0.9), 0.4 + 0.45 * sin(time * (0.5 + star * 180) + star * 9000))
    }

    // падуча зірка раз на дев'ять секунд
    const shot = floor(time / 9)
    const age = time - shot * 9
    const sx = x - (hash(shot, 1, 126) - 0.5) * 700 + age * 330
    const sy = y - H * (0.98 - 0.2 * hash(shot, 2, 126)) + age * 120
    const along = sx * 0.94 + sy * 0.34

    if (age < 1.1 && !isLake && along > 0 && along < 60 && abs(sy * 0.94 - sx * 0.34) < 1) {
      c = mix(c, vec3(1, 0.98, 0.88), (1 - along / 60) * (1 - age / 1.1))
    }
  }

  // серпанок над озером
  if (pic.a < 0.45) {
    const m = smoothstep(0.42, 0.24, y / H) * (isLake ? 0.4 : 1)
    c = mix(c, vec3(0.62, 0.48, 0.78), clamp(floor((air.g - 0.3) * m * 16 + 0.5) * 0.06, 0, 0.42))
  }

  if (isLake) {
    c = vec3(c * mix(0.72, 0.42, clamp(depth / 120, 0, 1)) + vec3(0.04, 0.05, 0.13))

    // місячна доріжка
    const lane = abs(r - 64) / (12 + depth * 0.45)
    const spark = hash(floor((x + time * 3) / 5), floor(depth / 2), 211)

    if (lane < 1 && spark > 0.62 + 0.3 * lane && sin(time * 1.6 + spark * 90) > -0.2) {
      c = mix(c, vec3(1, 0.9, 0.72), 0.6 * (1 - lane))
    } else if (spark > 0.985) {
      c = vec3(c + vec3(0.2, 0.2, 0.34))
    }
  }

  // вікна мерехтять
  if (pic.a > 0.75) {
    c = vec3(c * (0.88 + 0.12 * line(time * 2 + floor(x / 24) * 7, 150)))
  }

  const glow = (dx: number, dy: number, reach: number, tint: vec3, power: number) => {
    const f = max(0, 1 - length(vec2(dx, dy)) / reach)
    c = vec3(c + tint * (floor(f * f * 7 + speck * 0.5) * 0.14 * power))
  }

  // млин: чотири крила з полотном
  const mu = l + 136
  const mv = y - slope(-136, H) - 116

  if (l < 14 && l > -290 && y > H * 0.2) {
    const turn = time * 0.42
    const a = mu * cos(turn) + mv * sin(turn)
    const b = mv * cos(turn) - mu * sin(turn)
    const isTall = abs(b) > abs(a)
    const long = isTall ? abs(b) : abs(a)
    const side = isTall ? (b > 0 ? -a : a) : a > 0 ? b : -b

    if (long < 84 && !isLake) {
      if (abs(side) < 1.4) {
        c = vec3(0.5, 0.36, 0.42)
      } else if (long > 16 && side > 0 && side < 17) {
        const isSlat = side > 15.5 || mod(long, 9) < 1 || long > 82
        c = isSlat ? vec3(0.4, 0.28, 0.36) : mix(c, mod(long, 18) < 9 ? vec3(0.86, 0.78, 0.9) : vec3(0.74, 0.64, 0.82), 0.82)
      }
    }

    if (length(vec2(mu, mv)) < 5) {
      c = vec3(0.78, 0.55, 0.5)
    }
    const g = slope(-56, H)
    glow(l + 65, y - g - 8, 46, vec3(1, 0.62, 0.3), 0.42)
    glow(l + 142, y - slope(-136, H) - 40, 40, vec3(1, 0.62, 0.3), 0.36)

    // дим із комина
    const su = l + 29
    const sv = y - g - 60

    if (sv > 0 && sv < 110) {
      const thick = 1 - abs(su - sv * 0.22 - sin(y / 13 - time) * 4) / (3 + sv * 0.12)
      c = mix(c, vec3(0.72, 0.64, 0.86), clamp(floor((air.a - 0.1) * max(thick, 0) * (1 - sv / 110) * 8 + 0.5) * 0.09, 0, 0.5))
    }
  }

  if (r > -70) {
    // вогнище
    const fu = r - 44
    const fv = y - meadow(44, H) - 1
    const fire = 0.8 + 0.2 * beat(0).r
    glow(fu, fv - 8, 88, vec3(1, 0.5, 0.2), 0.6 * fire)

    if (abs(fu) < 14 && fv >= 0 && fv < 40) {
      const tall = 15 + 15 * line(fu / 4 + floor(time * 6) * 0.37, 161) - abs(fu) * 1.5
      c = fv < tall * 0.4 ? vec3(1, 0.95, 0.68) : fv < tall * 0.72 ? vec3(1, 0.72, 0.3) : fv < tall ? vec3(0.95, 0.4, 0.2) : c
    }

    if (fv < 4 && fv >= 0 && abs(fu) < 13 && abs(fv - 2 - fu * 0.12) < 1.3) {
      c = vec3(0.3, 0.16, 0.14)
    }

    // іскри
    for (let n = 0; n < 6; n++) {
      const age = fract(time * 0.33 + n * 0.17)
      const eu = fu - floor(sin(n * 9 + age * 5) * 12)

      if (eu >= 0 && eu < 1 && floor(fv - 16 - age * 84) === 0) {
        c = mix(c, vec3(1, 0.75, 0.35), 1 - age)
      }
    }

    // слимачок підстрибує біля вогню
    const hop = abs(sin(time * 1.9))
    const wide = 12 - hop * 2.4
    const su = r - 82
    const sv = y - meadow(82, H) - floor(hop * 9) + 1
    const high = 13 + hop * 3
    const e = (su * su) / (wide * wide) + (sv * sv) / (high * high)

    if (sv >= 0 && e < 1) {
      const isEye = abs(abs(su + 2) - 4) < 1.2 && sv > 4 && sv < 8 && mod(time, 4.3) > 0.16
      c = isEye ? vec3(0.06, 0.1, 0.18) : e > 0.76 ? vec3(0.22, 0.56, 0.58) : su < -3 && sv > 8 ? vec3(0.86, 1, 0.95) : sv < 4 ? vec3(0.32, 0.72, 0.68) : vec3(0.5, 0.9, 0.8)
    }

    // ліхтарики на гілках
    for (let n = 0; n < 5; n++) {
      const q = LAMPS.at(n)
      const swing = sin(time * 0.8 + n * 1.7) * 2.2
      const top = H * (q.y + 0.045)
      const v = y - top + q.z
      const u = r - q.x - floor(swing * clamp(1 - v / q.z, 0, 1) + 0.5)

      if (abs(u) < 60 && abs(v) < 60) {
        glow(u, v - 5, 42, vec3(1, 0.58, 0.32), 0.44)

        if (v > 11 && v < q.z && abs(u) < 0.6) {
          c = vec3(0.2, 0.12, 0.2)
        }

        if (v >= 0 && v < 12 && abs(u) < 5.5 - abs(v - 5.5) * 0.4) {
          c = v < 1.5 || v > 10 ? vec3(0.45, 0.16, 0.24) : mod(v, 4) < 1 ? vec3(0.95, 0.45, 0.32) : abs(u) < 2.5 ? vec3(1, 0.9, 0.62) : vec3(1, 0.68, 0.4)
        }
      }
    }
  }

  // світлячки
  if (y < H * 0.42) {
    const span = 52
    const a = floor(x / span)
    const b = floor(y / span)
    const h = hash(a, b, 840)
    const u = x - floor((a + 0.5) * span + sin(time * (0.3 + h * 0.4) + h * 40) * span * 0.32)
    const v = y - floor((b + 0.5) * span + cos(time * (0.25 + h * 0.5) + h * 70) * span * 0.32)
    const beat = max(0, sin(time * (0.8 + h * 0.8) + h * 90))
    glow(u, v, 6, vec3(0.8, 0.95, 0.4), 0.5 * beat)

    if (abs(u) < 1 && abs(v) < 1) {
      c = mix(c, vec3(1, 1, 0.74), beat)
    }
  }

  // пелюстки летять від дерева
  for (let n = 0; n < 4; n++) {
    const span = 46 + n * 14
    const qx = x + time * (13 + n * 7) + sin(time * 0.7 + n + y / 40) * 9
    const qy = y + time * (11 + n * 6)
    const a = floor(qx / span)
    const b = floor(qy / span)
    const h = hash(a, b, 190 + n)
    const u = floor(qx - a * span - h * (span - 5))
    const v = floor(qy - b * span - hash(a, b, 196 + n) * (span - 5))
    const isWide = sin(time * 2 + h * 60) > 0

    if (h < 0.25 + 0.55 * smoothstep(-260, 260, x) && u >= 0 && v >= 0 && u < (isWide ? 3 : 2) && v < (isWide ? 1 : 2)) {
      c = mix(c, h < 0.3 ? vec3(1, 0.84, 0.93) : vec3(0.93, 0.6, 0.82), 0.85)
    }
  }

  return vec4(min(c, vec3(1)), 1)
})

const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [art, haze, pulse, live, show] })
