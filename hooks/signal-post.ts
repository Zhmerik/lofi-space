import {
  type Buffer, abs, atan, buffer, clamp, composer, cos, dt, exp, floor, int, length, max, min, mix, mod, picture, pow, shader, sign, signed, sin,
  size, smoothstep, sqrt, still, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// Сигнал, пост: стіл під лампою, за вікном засніжена станція. Зібрано з ескізу (tools/signal/make.py).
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

// Мод шле вісім чисел, у кожному запаковано кілька показань. Наймолодші розряди a, e, h, g, f разом кажуть, де стоїть чат:
// вони найменші, тож після зсуву вікна заспокоюються найшвидше.
// a = місце(2) + 2 * (хвилина + 60 * (чи працює Claude + 2 * мова + 4 * перерва)), b = година + 24 * номер пари «зроблено з усіх»,
// c = п'ять годин у % + 101 * годин до оновлення (10 — невідомо), d = так само тиждень і дні,
// e = місце(2) + 2 * (половина % розмови + 51 * залишок фокусу: 0 — вимкнено, 1–9), f = місце(5) + 5 * п'ятихвилинок за роботою,
// g = місце(2) + 2 * запитів, h = місце(2) + 2 * (токени: дві цифри + 100 * порядок від тисяч).
const told = values({ a: [0, 1023], b: [0, 1023], c: [0, 1023], d: [0, 1023], e: [0, 1023], f: [0, 1023], g: [0, 1023], h: [0, 1023] })

const column = (W: number) => {
  const isTold = composer.z - composer.x > 0.117

  // Застосунок не завжди каже, де поле вводу. Тоді середину чату рахує мод.
  const middle = W / 2 + floor(spin.at(vec2(6, 1)).x * CELL + 0.5)

  return vec2(isTold ? composer.x * W : middle - HALF, isTold ? composer.z * W : middle + HALF)
}

// ---------- тіла кімнати ----------
// Око стоїть у нулі й дивиться вздовж z. На відстані F одна одиниця світу дорівнює одній точці малюнка.
const F = 600
const RX = -298
const RY = -186
const MX = 298
const MY = -180
const DESK = -190
const LX = -160
const LY = 158
const LZ = 470
// Око на сталій висоті від низу вікна, тож клавіші не з'їжджають із-під кнопок, хоч яке вікно заввишки. Лише в зовсім низькому воно опускається.
const seat = (H: number): number => min(129, floor(H * 0.3))
const eye = (H: number): number => seat(H) * 2

// Заглибини приймача: 0 годинник, 1 спектр, 2 рядок частоти, 3 шкала. Монітор має одну.
const pocketR = (u: number, v: number): number =>
  abs(u) > 70 ? -1 : v > 206 && v < 246 ? 0 : v > 138 && v < 198 ? 1 : v > 110 && v < 130 ? 2 : v > 78 && v < 102 ? 3 : -1
const pocketM = (u: number, v: number): number => (abs(u) < 70 && v > 36 && v < 228 ? 4 : -1)

// Сталі тіла: номер речовини й середина, далі півширини. Кабелі й труби: кінці відрізка й товщина. Стовпчики: місце, висоти, радіуси.
const BOX_AT = table([
  [3, 0, 385, 500],
  [2, -760, 0, 500],
  [2, 760, 0, 500],
  [4, 0, -143, 806],
  [5, 0, -200, 560],
  [6, -300, 80, 905],
  [6, 300, 80, 905],
  [6, 0, -113, 908],
  [6, 0, 274, 908],
  [10, 298, -68, 730],
  [10, 298, -185, 660],
  [8, -298, -188, 670],
  [26, -585, 196, 806],
  [26, 585, 196, 806],
  [6, -585, 196, 814],
  [6, 585, 196, 814],
  [6, -585, 196, 799],
  [6, 585, 196, 799],
  [18, -505, -148, 690],
  [19, -500, -99, 680],
  [42, -494, -87, 684],
  [19, -320, 86, 660],
  [42, -324, 96, 658],
  [46, 322, -166, 508],
  [18, -262, -186, 505],
  [6, -262, -176, 505],
  [48, -368, -189, 500],
  [48, 236, -188, 500],
])
const BOX_BY = table([
  [900, 40, 700],
  [40, 500, 700],
  [40, 500, 700],
  [670, 8, 34],
  [900, 10, 262],
  [5, 200, 6],
  [5, 200, 6],
  [610, 6, 8],
  [610, 6, 8],
  [64, 98, 70],
  [58, 5, 46],
  [70, 2, 60],
  [13, 9, 6],
  [13, 9, 6],
  [19, 15, 6],
  [19, 15, 6],
  [1.5, 10, 1],
  [1.5, 10, 1],
  [74, 42, 52],
  [52, 7, 34],
  [44, 5, 30],
  [40, 6, 30],
  [33, 4, 26],
  [11, 0.5, 11],
  [34, 4, 15],
  [4, 7, 8],
  [40, 1, 34],
  [42, 1.5, 32],
])
const ROD_A = table([
  [44, 335, -164, 508],
  [44, 346, -168, 508],
  [44, 344, -180, 508],
  [6, -290, -172, 505],
  [42, 206, -184, 486],
  [36, -160, 198, 470],
])
const ROD_B = table([
  [346, -168, 508, 2.62],
  [344, -180, 508, 2.62],
  [334, -184, 508, 2.62],
  [-236, -170, 505, 2.62],
  [260, -184, 512, 2.38],
  [-160, 350, 470, 2],
])
const POST_AT = table([
  [17, 690, 790, 0],
  [17, 660, 802, 0],
  [17, -690, 790, 0],
  [44, 322, 508, 1],
  [40, -236, 505, 0],
  [30, -160, 470, 1],
  [32, -160, 470, 0],
  [34, -160, 470, 0],
])
const POST_BY = table([
  [-200, 340, 9, 9],
  [-200, -50, 6, 6],
  [-200, 340, 8, 8],
  [-190, -158, 13, 14],
  [-169, -163, 9, 7],
  [158, 184, 33, 9],
  [184, 200, 9, 7],
  [161, 176, 9, 7],
])

// Відповідь: відстань, номер речовини, нахил поверхні по x та y.
const trace = (o: vec3, d: vec3): vec4 => {
  const ox = o.x
  const oy = o.y
  const oz = o.z
  const dx = abs(d.x) < 0.00001 ? 0.00001 : d.x
  const dy = abs(d.y) < 0.00001 ? 0.00001 : d.y
  const dz = abs(d.z) < 0.00001 ? 0.00001 : d.z
  const ix = 1 / dx
  const iy = 1 / dy
  const iz = 1 / dz
  let best = 1e6
  let what = 0
  let nx = 0
  let ny = 0

  const put = (t: number, id: number, a: number, b: number) => {
    best = t
    what = id
    nx = a
    ny = b
  }
  const slab = (id: number, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) => {
    const ax = (cx - ox) * ix - hx * abs(ix)
    const ay = (cy - oy) * iy - hy * abs(iy)
    const az = (cz - oz) * iz - hz * abs(iz)
    const near = max(max(ax, ay), az)
    const far = min(min(ax + 2 * hx * abs(ix), ay + 2 * hy * abs(iy)), az + 2 * hz * abs(iz))

    if (near < far && near > 0.0195 && near < best) {
      put(near, id, near === ax ? -sign(dx) : 0, near === ay && near !== ax ? -sign(dy) : 0)
    }
  }
  // циліндр уздовж z: ручки й кнопки, що стирчать до нас
  const peg = (id: number, cx: number, cy: number, z0: number, z1: number, r: number) => {
    const t0 = (z0 - oz) * iz
    const u = ox + dx * t0 - cx
    const v = oy + dy * t0 - cy

    if (dz > 0 && t0 > 0.0195 && t0 < best && u * u + v * v < r * r) {
      put(t0, id, 0, 0)
    } else {
      const a = dx * dx + dy * dy
      const b = (ox - cx) * dx + (oy - cy) * dy
      const q = b * b - a * ((ox - cx) * (ox - cx) + (oy - cy) * (oy - cy) - r * r)

      if (q > 0) {
        const t = (-b - sqrt(q)) / a
        const z = oz + dz * t

        if (t > 0.0195 && t < best && z > z0 && z < z1) {
          put(t, id + 1, (ox + dx * t - cx) / r, (oy + dy * t - cy) / r)
        }
      }
    }
  }
  // стовпчик уздовж y; spread робить із нього конус, а порожній видно й зсередини
  const post = (id: number, cx: number, cz: number, y0: number, y1: number, r0: number, r1: number, isOpen: boolean) => {
    const k = (r1 - r0) / (y1 - y0)
    const s = r0 + (oy - y0) * k
    const a = dx * dx + dz * dz - k * k * dy * dy
    const b = (ox - cx) * dx + (oz - cz) * dz - s * k * dy
    const q = b * b - a * ((ox - cx) * (ox - cx) + (oz - cz) * (oz - cz) - s * s)

    if (q > 0) {
      const w = sqrt(q)
      const t0 = (-b - w) / a
      const t1 = (-b + w) / a
      const h0 = oy + dy * t0
      const h1 = oy + dy * t1

      if (t0 > 0.0195 && t0 < best && h0 > y0 && h0 < y1) {
        put(t0, id, (ox + dx * t0 - cx) / (s + dy * t0 * k), 0)
      } else if (isOpen && t1 > 0.0195 && t1 < best && h1 > y0 && h1 < y1) {
        put(t1, id + 1, 0, -0.6)
      }
    }

    if (!isOpen) {
      const y = dy < 0 ? y1 : y0
      const t = (y - oy) * iy
      const u = ox + dx * t - cx
      const v = oz + dz * t - cz
      const r = dy < 0 ? r1 : r0

      if (t > 0.0195 && t < best && u * u + v * v < r * r) {
        put(t, id + 1, 0, -sign(dy))
      }
    }
  }
  // відрізок кабеля
  const cord = (id: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) => {
    const ex = bx - ax
    const ey = by - ay
    const ez = bz - az
    const px = ox - ax
    const py = oy - ay
    const pz = oz - az
    const ee = ex * ex + ey * ey + ez * ez
    const ed = ex * dx + ey * dy + ez * dz
    const ep = ex * px + ey * py + ez * pz
    const a = ee * (dx * dx + dy * dy + dz * dz) - ed * ed
    const b = ee * (px * dx + py * dy + pz * dz) - ep * ed
    const c = ee * (px * px + py * py + pz * pz) - ep * ep - r * r * ee
    const q = b * b - a * c

    if (q > 0) {
      const t = (-b - sqrt(q)) / a
      const s = (ep + t * ed) / ee

      if (t > 0.0195 && t < best && s > -0.0195 && s < 1) {
        put(t, id, (px + t * dx - ex * s) / r, (py + t * dy - ey * s) / r)
      }
    }
  }

  // передня стіна з амбразурою у три сходинки
  for (let k = 0; k < 3; k++) {
    const z = 820 + k * 45
    const wide = 700 - k * 18
    const top = 304 - k * 14
    const low = -135 + k * 9
    const t = (z - oz) * iz
    const x = ox + dx * t
    const y = oy + dy * t

    if (t > 0.0195 && t < best) {
      if (abs(x) > wide || y > top || y < low) {
        put(t, 2, 0, 0)
      } else {
        const tx = (sign(dx) * wide - ox) * ix
        const ty = ((dy > 0 ? top : low) - oy) * iy
        const near = min(tx, ty)

        if (near < (z + 45 - oz) * iz && near > 0.0195 && near < best) {
          put(near, 2, tx < ty ? -sign(dx) : 0, tx < ty ? 0 : -sign(dy))
        }
      }
    }
  }
  // стеля, підлога під столом, бічні стіни
  // підвіконня й стіл
  // сталева рама вікна

  // приймач і монітор: суцільні тіла, у чиїх передніх стінках вирізано вікна
  for (let k = 0; k < 2; k++) {
    const isR = k < 1
    const cx = isR ? RX : MX
    const hy = isR ? 133 : 118
    const cy = (isR ? RY : MY) + hy
    const hz = isR ? 80 : 32
    const front = 600
    const ax = (cx - ox) * ix - 80 * abs(ix)
    const ay = (cy - oy) * iy - hy * abs(iy)
    const az = (front - oz) * iz
    const near = max(max(ax, ay), dz > 0 ? az : az + 2 * hz * iz)
    const far = min(min(ax + 160 * abs(ix), ay + 2 * hy * abs(iy)), dz > 0 ? az + 2 * hz * iz : az)
    const skin = isR ? 7 : 9

    if (near < far && near > 0.0195 && near < best) {
      if (near === az && dz > 0) {
        const u = ox + dx * near - cx
        const v = oy + dy * near - cy + hy
        const hole = isR ? pocketR(u, v) : pocketM(u, v)

        if (hole < 0) {
          put(near, skin, 0, 0)
        } else {
          const deep = (front + 6 - oz) * iz
          const bu = ox + dx * deep - cx
          const bv = oy + dy * deep - cy + hy
          const same = isR ? pocketR(bu, bv) : pocketM(bu, bv)
          put(deep, same === hole ? 20 + hole : skin + 1, same === hole ? 0 : abs(bu) > 70 ? -sign(bu) : 0, same === hole || abs(bu) > 70 ? 0 : -sign(dy))
        }
      } else {
        put(near, skin + 1, near === ax ? -sign(dx) : 0, near === ay ? -sign(dy) : 0)
      }
    } else if (near < 0 && far > 0.0195 && dz < 0 && oz > front && oz < front + 10) {
      // промінь іде з глибини вікна назовні: чи не зачепить край
      const u = ox + dx * az - cx
      const v = oy + dy * az - cy + hy

      if ((isR ? pocketR(u, v) : pocketM(u, v)) < 0 && az < best) {
        put(az, skin + 1, 0, 0)
      }
    }
  }
  // горб монітора, ніжки, підставка

  // велика ручка й шість кнопок станцій
  peg(11, RX - 38, RY + 42, 595, 600, 32)
  peg(13, RX - 38, RY + 42, 572, 595, 25)
  for (let k = 0; k < 6; k++) {
    const col = mod(k, 3)
    const row = floor(k / 3)
    slab(15, RX + 14 + col * 24, RY + 55 - row * 25, 597, 10.5, 11, 6)
  }
  // ручки монітора
  for (let k = 0; k < 3; k++) {
    peg(13, MX + 28 + k * 17, MY + 18, 592, 600, 6)
  }

  // труби під стелею та на стінах
  for (let k = 0; k < 2; k++) {
    const y = 306 + k * 24
    cord(17, -760, y, 770 - k * 14, 760, y, 770 - k * 14, 9 - k * 2)
  }
  for (let k = 0; k < 5; k++) {
    slab(6, -520 + k * 260, 318, 768, 7, 24, 14)
  }

  // аварійні ліхтарі у ґратках

  // ящик і книжки ліворуч, теки праворуч
  for (let k = 0; k < 6; k++) {
    const tall = 58 + hash(k, 3, 7) * 22
    slab(k === 2 ? 42 : 19, 432 + k * 25, DESK + tall, 690, 11, tall, 40)
  }
  // на приймачі: дві книги й коробка
  // на столі: чашка, телеграфний ключ, папери

  // лампа: дашок, патрон, скло, шнур до стелі

  // кабелі висять дугами: на край кабеля, пройнятий відрізок і провисання
  for (let c = 0; c < 4; c++) {
    const a = c < 0.5 ? vec3(-356, 78, 700) : c < 1.5 ? vec3(330, 30, 760) : c < 2.5 ? vec3(-700, 322, 640) : vec3(-224, -120, 640)
    const b = c < 0.5 ? vec3(-500, 330, 790) : c < 1.5 ? vec3(470, 330, 790) : c < 2.5 ? vec3(LX, 344, LZ) : vec3(120, DESK + 3, 720)
    const drop = c < 0.5 ? 90 : c < 1.5 ? 120 : c < 2.5 ? 70 : 60

    for (let k = 0; k < 7; k++) {
      const s = k / 7
      const e = (k + 1) / 7
      cord(
        36,
        mix(a.x, b.x, s), max(DESK + 3, mix(a.y, b.y, s) - drop * 4 * s * (1 - s)), mix(a.z, b.z, s),
        mix(a.x, b.x, e), max(DESK + 3, mix(a.y, b.y, e) - drop * 4 * e * (1 - e)), mix(a.z, b.z, e),
        2.62,
      )
    }
  }

  for (let k = 0; k < 28; k++) {
    const a = BOX_AT.at(k)
    const b = BOX_BY.at(k)
    slab(a.x, a.y, a.z, a.w, b.x, b.y, b.z)
  }

  for (let k = 0; k < 6; k++) {
    const a = ROD_A.at(k)
    const b = ROD_B.at(k)
    cord(a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w)
  }

  for (let k = 0; k < 8; k++) {
    const a = POST_AT.at(k)
    const b = POST_BY.at(k)
    post(a.x, a.y, a.z, b.x, b.y, b.z, b.w, a.w > 0.5)
  }

  return vec4(best, what, nx, ny)
}

// Що видно в клітинці. Середина ряду — вісь чату.
const geo = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = (p.cell.x - 512) * 2 + 1
  const y = p.cell.y * 2 + 1

  if (y > H + 2 || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }

  return trace(vec3(0), vec3(x / F, (y - eye(H)) / F, 1))
})
// ---------- гори за вікном ----------
const BLOCK = 220

const summit = (i: number, k: number): number => {
  const X = i * BLOCK
  const Z = k * BLOCK
  const s = abs(X - 60 * sin(Z / 700))
  const rise = 460 * smoothstep(230, 1500, s) + max(0, s - 1500) * 0.297
  const jag = hash(i, k, 61)

  return -170 + rise * (1 - 0.5 * smoothstep(3300, 5600, Z)) + (jag * jag - 0.297) * (40 + 200 * smoothstep(300, 1000, s)) * smoothstep(900, 1900, Z)
}

// Висота гранчастої землі та нахил грані, на яку впала точка.
const ground = (X: number, Z: number): vec3 => {
  const i = floor(X / BLOCK)
  const k = floor(Z / BLOCK)
  const f = X / BLOCK - i
  const g = Z / BLOCK - k
  const isLow = f + g < 1
  const b = summit(i + 1, k)
  const c = summit(i, k + 1)
  const a = isLow ? summit(i, k) : summit(i + 1, k + 1)
  const sx = isLow ? b - a : a - c
  const sz = isLow ? c - a : a - b

  return vec3(isLow ? a + f * sx + g * sz : a - (1 - f) * sx - (1 - g) * sz, sx / BLOCK, sz / BLOCK)
}

const fbm = (x: number, y: number, s: number): number =>
  noise(x, y, s) * 0.5 + noise(x * 2.12 + 7, y * 2.12, s + 1) * 0.281 + noise(x * 4.25, y * 4.25 + 3, s + 2) * 0.148 + noise(x * 9, y * 9, s + 3) * 0.0781

// Те саме для рядка: коли y ціле, двовимірний шум зводиться до двох точок.
const noise1 = (x: number, y: number, s: number): number => {
  const i = floor(x)
  const f = x - i

  return mix(hash(i, y, s), hash(i + 1, y, s), f * f * (3 - 2 * f))
}

// Небо маслом: вохриста щілина світла над самим обрієм, важкі хмари над нею, холод по кутах.
const heaven = (a: number, e: number): vec3 => {
  const deck = 1 / (e + 0.125)
  const u = a * deck * 1.5
  const warp = fbm(u * 0.906 + 3, deck * 0.812, 21)
  const m = fbm(u * 0.812 + warp * 1.62, deck * 1.25 + warp, 31)
  const near = 1 / (1 + (a - 0.0586) * (a - 0.0586) * 9 + max(0, e - 0.0195) * max(0, e - 0.0195) * 26) + 0.5 / (1 + (a + 0.469) * (a + 0.469) * 60 + (e - 0.117) * (e - 0.117) * 60)
  const c = mix(vec3(0.125, 0.172, 0.203), vec3(0.6, 0.656, 0.688), near * near * 1.06)
  const dark = smoothstep(0.375, 0.656, m) * smoothstep(-0.0195, 0.102, e)
  const lit = smoothstep(0.297, 0.422, m) * (1 - smoothstep(0.422, 0.562, m))
  const cloud = mix(vec3(0.0742, 0.0938, 0.117), vec3(0.234, 0.281, 0.312), near * 0.812)

  return vec3(mix(c, cloud, dark * 0.875) + vec3(0.148, 0.141, 0.117) * (lit * near * 0.6))
}

// Планета з кільцем: a, e — від її середини, у її радіусах.
const planet = (c0: vec3, a: number, e: number): vec3 => {
  const u = a * 0.938 + e * 0.344
  const v = (e * 0.938 - a * 0.344) / 0.234
  const r = length(vec2(u, v))
  const body = length(vec2(a, e))
  const band = r > 1.38 && r < 2.25 && abs(r - 1.88) > 0.0508 ? 0.344 + 0.297 * hash(floor(r * 11), 1, 77) : 0
  let c = c0

  if (body < 1) {
    const day = clamp(0.625 - a * 0.422 + e * 0.344, 0, 1) * sqrt(1 - body * body * 0.812)
    c = mix(c, vec3(0.656, 0.75, 0.812), day * (0.625 + 0.102 * noise1(v * 1.62, 2, 78)))
  }

  return band > 0 && (body > 1 || v < 0) ? mix(c, vec3(0.625, 0.688, 0.75), band) : c
}

// Колір за вікном; четверте число — скільки там туману.
const land = (a: number, e: number): vec4 => {
  const warm = 1 / (1 + (a - 0.0586) * (a - 0.0586) * 9)
  const mist = mix(vec3(0.188, 0.234, 0.281), vec3(0.5, 0.562, 0.625), warm * warm)
  let c = planet(heaven(a, e), (a + 0.406) / 0.0391, (e - 0.211) / 0.0391)
  let haze = clamp(1 - e * 5, 0, 1) * 0.688

  // далекі хребти, один за одним блідіші
  for (let n = 0; n < 3; n++) {
    const q = 5 + n * 4
    const k = floor(a * q)
    const f = a * q - k
    const s = 40 + n
    const h = 0.0449 + n * -0.0117 + mix(hash(k, 1, s), hash(k + 1, 1, s), f) * (0.117 - n * 0.0195) * smoothstep(0, 0.5, abs(a) + 0.117)

    if (e < h) {
      const side = 0.297 * (noise(floor(a * 300) / 11 + e * 40, floor(e * 300) / 7, 45) - 0.5)
      c = mix(vec3(mist * (0.75 + side)), vec3(0.141, 0.148, 0.148), 0.203 + n * 0.172)
      haze = 0.844 - n * 0.102
    }
  }
  let depth = 0
  let before = 900
  let land0 = vec3(0)

  for (let n = 0; n < 60; n++) {
    const z = 900 * exp(n * 0.0352)
    const here = ground(a * z, z)

    if (depth < 1 && e * z < here.x) {
      depth = (z + before) / 2
      land0 = here
    }
    before = z
  }

  if (depth > 1) {
    const X = a * depth
    // груба підгонка глибини, щоб грані лягли рівно
    const spot = ground(X, depth)
    const g = depth / 260
    const tx = floor(X / g / 2)
    const ty = floor(e * depth / g / 2)
    const lean = length(vec2(spot.y, spot.z))
    const n1 = 1 / sqrt(1 + lean * lean)
    const sun = clamp((spot.y * 0.625 + 0.422 + spot.z * 0.5) * n1, 0, 1)
    const grain = noise(tx / 2.25, ty / 5, 51) * 0.562 + hash(tx, ty, 52) * 0.453
    const rock = mix(vec3(0.0254, 0.0312, 0.0391), vec3(0.422, 0.469, 0.5), sun * sun * (0.453 + 0.906 * grain))
    const snow = smoothstep(0.625, 0.844, n1 + (grain - 0.5) * 0.344)
    const road = smoothstep(150, 90, abs(X + 14 * sin(depth / 150))) * smoothstep(2600, 1900, depth)
    const skin = mix(mix(rock, vec3(0.297, 0.344, 0.391), snow * 0.6), vec3(0.0742, 0.0898, 0.102), road * (0.6 + 0.406 * grain))
    const far = clamp(1 - exp(-(depth - 900) / 5200) + smoothstep(60, -240, e * depth) * 0.344, 0, 0.938)
    c = mix(skin, mist, far)
    haze = far
  }
  // огорожа, сараї, щогла й купол стоять на своїх відстанях
  const stand = (z: number, tone: vec3, thick: number) => {
    if (depth < 1 || depth > z) {
      const far = clamp(1 - exp(-(z - 700) / 3400), 0, 1) * thick
      c = mix(tone, mist, far)
      haze = far
    }
  }
  const fz = 2300
  const fx = a * fz
  const fy = e * fz - ground(floor(fx / 120 + 0.5) * 120, fz).x
  const reach = mod(fx + 60, 120) - 60
  const fence = e * fz - ground(fx, fz).x

  if (abs(fx) > 420 && (fy > -20 && fy < 78 && abs(reach) < 5 || fence > 0 && fence < 72 && mod(fence + 4, 23) < 4)) {
    stand(fz, vec3(0.0586, 0.0547, 0.0508), 0.812)
  }
  // щогла: ноги, перехрестя, майданчики
  const mz = 3000
  const mu = a * mz + 1480
  const mv = 700 - e * mz
  const w = 20 + mv * 0.148
  const m = mod(mv, 92) / 92
  const slope = w * (2 * m - 1)

  if (mv > -62 && mv < 460) {
    if (mv < 0 ? abs(mu) < 9 : abs(abs(mu) - w) < 7 || abs(mu) < w && (mod(mv, 92) < 10 || abs(mu - slope) < 5 || abs(mu + slope) < 5)) {
      stand(mz, mu < -4 ? vec3(0.102, 0.117, 0.125) : vec3(0.0146, 0.0176, 0.0195), 0.156)
    }

    if (abs(mv - 150) < 7 && abs(mu) < 62 || abs(abs(mu) - 56) < 8 && abs(mv - 130) < 34 || abs(mv - 45) < 6 && abs(mu) < 38 || length(vec2(mu - 40, mv - 250)) < 26) {
      stand(mz, vec3(0.0195, 0.0254, 0.0293), 0.156)
    }
  }

  // бетонна станція посеред туману
  const sz = 5200
  const su = a * sz - 120
  const sv = e * sz

  if (abs(su) < 330 && sv < 330 || abs(su + 90) < 130 && sv < 900 || abs(su - 130) < 60 && sv < 620) {
    const isSlit = abs(su + 90) < 130 && sv > 700 && mod(sv, 60) < 22 && abs(su + 90) < 96
    stand(sz, isSlit ? vec3(0.0195, 0.0293, 0.0391) : su < -200 || su > 70 && su < 95 ? vec3(0.203, 0.234, 0.25) : vec3(0.0586, 0.0742, 0.0898), 0.875)
  }

  // ворота посеред огорожі, дорога крізь них і два сараї в тумані
  const gu = a * 1550
  const gv = e * 1550 + 172

  if (gv > -30 && (abs(abs(gu) - 170) < 17 && gv < 150 || abs(gu) < 187 && gv > 128 && gv < 150 || abs(abs(gu) - 170) < 24 && gv > 150 && gv < 158)) {
    stand(1550, abs(gu) < 153 ? vec3(0.0293, 0.0352, 0.043) : mod(gu + gv, 26) < 13 && gv > 24 && gv < 62 ? vec3(0.203, 0.172, 0.0898) : gu < -180 || gu > 153 && gu < 160 ? vec3(0.125, 0.156, 0.172) : vec3(0.0449, 0.0547, 0.0625), 1)
  }

  if (abs(gu) > 187 && gv > -10 && (gv < 96 && abs(mod(gu, 74) - 37) < 3 || gv < 90 && mod(gv, 22) < 3) || abs(gu) < 153 && gv > 6 && gv < 92 && (abs(abs(gu) - 80) > 68 || mod(gu, 18) < 3 || gv < 10 || gv > 87)) {
    stand(1560, vec3(0.0391, 0.0508, 0.0586), 1.38)
  }

  for (let n = 0; n < 2; n++) {
    const su2 = a * 2300 - (n < 1 ? -520 : 470)
    const sv2 = e * 2300 + 175
    const isRoof = sv2 > 88 && sv2 < 128 && abs(su2) < 122 - (sv2 - 88) * 0.906

    if (abs(su2) < 108 && sv2 > -30 && sv2 < 90 || isRoof) {
      const isPane = n > 0 && abs(su2 + 40) < 15 && abs(sv2 - 50) < 13
      stand(2300, isPane ? vec3(1, 0.625, 0.219) : isRoof ? vec3(0.297, 0.344, 0.391) : mod(su2, 27) < 6 ? vec3(0.0391, 0.0508, 0.0547) : vec3(0.0742, 0.0898, 0.102), isPane ? 0.102 : 0.938)
    }
  }

  // сараї: коробки з дахом
  for (let n = 0; n < 3; n++) {
    const z = 2450 + n * 60
    const u = a * z - (n < 1 ? 960 : n < 2 ? 1105 : -1010)
    const v = e * z - (n < 1 ? 250 : n < 2 ? 285 : 268)
    const hw = n < 2 ? 56 : 74
    const isRoof = v > 54 && v < 84 && abs(u) < hw + 8 - (v - 54) * 0.5

    if (abs(u) < hw && v > -160 && v < 56 || isRoof) {
      const isPane = n < 1.5 && abs(u + 20) < 10 && abs(v - 30) < 9
      stand(z, isPane ? vec3(1, 0.688, 0.297) : isRoof ? vec3(0.422, 0.469, 0.5) : mod(u, 18) < 5 ? vec3(0.0703, 0.0586, 0.0508) : u < -hw + 22 ? vec3(0.188, 0.219, 0.25) : vec3(0.0742, 0.0859, 0.102), isPane ? 0.102 : 0.5)
    }
  }
  // купол радара: опуклий многогранник із сорока чотирьох площин
  const dz = 2850
  const cx = 1400
  const cy = 590
  const R = 170

  if (length(vec2(a * dz - cx, e * dz - cy)) < R * 1.31) {
    let near = 0
    let next = 0
    let away = 1e6
    let face = 0

    for (let i = 0; i < 44; i++) {
      const h = 1 - (i + 0.5) / 22
      const q = sqrt(max(0, 1 - h * h))
      const t = i * 2.39996 + (hash(i, 1, 8) - 0.5) * 0.6
      const px = cos(t) * q
      const pz = sin(t) * q
      const run = px * a + h * e + pz
      const hit = (R + px * cx + h * cy + pz * dz) / (abs(run) < 0.0001 ? 0.0001 : run)

      if (run < 0) {
        if (hit > near) {
          next = near
          near = hit
          face = i
        } else {
          next = max(next, hit)
        }
      } else {
        away = min(away, hit)
      }
    }

    if (near < away) {
      const h = 1 - (face + 0.5) / 22
      const t = face * 2.39996 + (hash(face, 1, 8) - 0.5) * 0.6
      const q = sqrt(max(0, 1 - h * h))
      const sun = clamp(0.5 - cos(t) * q * 0.312 + h * 0.203 + (hash(face, 3, 8) - 0.5) * 0.102, 0.0781, 1)
      stand(2700, vec3(vec3(0.6, 0.688, 0.75) * (sun * (near - next < 2.25 ? 0.781 : 1))), 0.422)
    }
  }
  const bu = a * dz - cx
  const bv = cy - e * dz

  if (bv > R * 0.812 && bv < R + 190 && abs(bu) < 76 + (bv < R * 0.812 + 24 ? 26 : 0)) {
    stand(2700, vec3((bu < -50 ? vec3(0.281, 0.312, 0.359) : vec3(0.0703, 0.0859, 0.102)) * (mod(bv, 46) < 7 ? 0.562 : 1)), 0.453)
  }

  return vec4(c, haze)
}

// ---------- речовини ----------
const frame = (u: number, v: number, cv: number, h: number): number => max(abs(u) - 70, abs(v - cv) - h)

const stuff = (id: number, P: vec3, N: vec3): vec3 => {
  const isSide = abs(N.x) > 0.6
  const isFlat = abs(N.y) > 0.6
  const s0 = isSide ? P.z : P.x
  const t0 = isFlat ? P.z : P.y
  const g = id < 4.5 && id > 1.5 && P.z > 780 ? 3.25 : 2
  const s = floor(s0 / g)
  const t = floor(t0 / g)
  const speck = hash(s, t, 11)
  const blot = fbm(s * g / 44, t * g / 44, 12)

  if (id < 4.5) {
    // бетон із відбитками дощок, патьоками й шпарами
    const row = floor((t0 + 400) / 34)
    const seam = mod(t0 + 400, 34) < 2.62 ? 0.562 : 1
    const joint = mod(s0 + hash(row, 1, 13) * 260, 260) < 3 ? 0.625 : 1
    const drip = smoothstep(0.5, 0.812, noise(s * g / 9, t * g / 130, 14)) * 0.422
    const pit = speck > 0.969 ? 0.562 : 1
    const base = mix(vec3(0.125, 0.141, 0.148), vec3(0.344, 0.359, 0.375), blot * 0.906 + speck * 0.141)

    return vec3(base * ((isFlat ? 1 : seam * joint) * pit * (1 - drip) * (0.875 + 0.203 * hash(row, 2, 15)) * (id > 3.5 ? 1.25 : 1)))
  }

  if (id < 5.5) {
    // дошки столу
    const row = floor(P.z / 46)
    const grain = noise(P.x / 60 + hash(row, 4, 16) * 40, P.z / 2.62, 17)
    const base = mix(vec3(0.0508, 0.0547, 0.0586), vec3(0.25, 0.266, 0.281), grain * 0.5 + blot * 0.5)

    return vec3(base * (mod(P.z, 46) < 2.62 ? 0.297 : 0.75 + 0.344 * speck))
  }

  if (id < 6.5 || id > 16.5 && id < 17.5) {
    const rust = smoothstep(0.422, 0.688, blot + speck * 0.117)

    return mix(vec3(0.125, 0.141, 0.156), vec3(0.211, 0.102, 0.0703), rust * 0.6)
  }

  if (id < 10.5) {
    // фарбований метал приладів: потертості на краях, гвинти, рамки довкола скла
    const isR = id < 8.5
    const u = P.x - (isR ? RX : MX)
    const v = P.y - (isR ? RY : MY)
    const high = isR ? 266 : 236
    const edge = min(isSide ? 99 : 80 - abs(u), min(v, high - v))
    const chip = smoothstep(0.562, 0.719, noise(s0 / 5, t0 / 5, 18) + (edge < 4 ? 0.203 : 0))
    let c = isR ? vec3(0.203, 0.219, 0.219) : vec3(0.281, 0.312, 0.297)
    c = vec3(c * (0.719 + 0.5 * blot + 0.117 * speck))
    c = mix(c, vec3(0.406, 0.422, 0.422), chip * (edge < 5 ? 0.75 : 0.25))

    if (id < 7.5 || id > 8.5 && id < 9.5) {
      const f = isR ? min(min(frame(u, v, 226, 20), frame(u, v, 168, 30)), min(frame(u, v, 120, 10), frame(u, v, 90, 12))) : frame(u, v, 132, 96)
      const bolt = length(vec2(abs(u) - 75, isR ? min(min(abs(v - 260), abs(v - 6)), min(abs(v - 202), abs(v - 72))) : min(abs(v - 230), abs(v - 6))))
      c = f < 4.5 ? (f > 2.38 ? vec3(c * 0.344) : vec3(0.0586, 0.0586, 0.0508)) : c
      c = bolt < 2.62 ? vec3(0.453, 0.469, 0.469) : bolt < 4 ? vec3(c * 0.406) : c

      if (isR && (abs(v - 202) < 1 || abs(v - 73) < 1) && abs(u) < 70) {
        c = vec3(c * 0.344)
      }
    } else if (isSide) {
      // решітка збоку
      const isVent = P.z > 625 && P.z < 665 + (isR ? 60 : 20) && v > (isR ? 120 : 60) && v < 200 && mod(v, 12) < 6
      c = isVent ? vec3(c * 0.117) : edge < 3 ? vec3(c * 1.38) : c
    }

    return c
  }

  if (id < 12.5) {
    const a = atan(P.y - RY - 42, P.x - RX + 38)
    const r = length(vec2(P.x - RX + 38, P.y - RY - 42))

    return r > 26 && r < 30 && mod(a * 20 / 3.14159 + 0.5, 2) < 0.688 ? vec3(0.75, 0.6, 0.344) : r > 30.5 ? vec3(0.422, 0.281, 0.117) : vec3(0.0391, 0.043, 0.0449)
  }

  if (id < 14.5) {
    const isBig = P.x < 0
    const a = isBig ? atan(P.y - RY - 42, P.x - RX + 38) : 0
    const r = isBig ? length(vec2(P.x - RX + 38, P.y - RY - 42)) : 0
    const notch = id > 13.5 && isBig && sin(a * 30) > 0.203 ? 0.453 : 1

    return vec3(vec3(0.125, 0.141, 0.141) * (notch * (r > 21.5 && id < 13.5 ? 4 : r < 9 ? 2.38 : 1) * (0.844 + 0.297 * speck)))
  }

  if (id < 16) {
    return vec3(vec3(0.5, 0.469, 0.375) * (0.812 + 0.297 * blot))
  }

  if (id < 18.5) {
    const rib = mod(P.y - DESK, 28) < 3 || abs(P.x + 505) > 68 && !isSide ? 0.6 : 1

    return vec3(mix(vec3(0.117, 0.141, 0.141), vec3(0.203, 0.203, 0.188), smoothstep(0.5, 0.75, blot)) * rib)
  }

  if (id < 19.5) {
    return vec3(mix(vec3(0.0781, 0.102, 0.117), vec3(0.25, 0.281, 0.281), hash(floor(P.x / 25), floor(P.y / 60), 19)) * (abs(P.y - DESK - 80) < 4 ? 1.81 : 0.906))
  }

  if (id < 29.5) {
    return vec3(0.0195, 0.0195, 0.0195)
  }

  if (id < 33.5) {
    return id > 30.5 && id < 31.5 ? vec3(0.75, 0.688, 0.562) : vec3(0.0742, 0.0859, 0.0703)
  }

  if (id < 36.5) {
    return vec3(0.0352, 0.0312, 0.0293)
  }

  if (id < 41.5) {
    return vec3(0.0391, 0.0352, 0.0293)
  }

  if (id < 43.5) {
    return vec3(vec3(0.422, 0.0449, 0.0293) * (0.688 + 0.5 * blot))
  }

  if (id < 45.5) {
    return mod(P.y - DESK, 32) > 29 ? vec3(0.0508, 0.0508, 0.0586) : vec3(vec3(0.5, 0.531, 0.562) * (0.812 + 0.297 * blot))
  }

  if (id < 47) {
    return vec3(0.0391, 0.0215, 0.0117)
  }
  // папір із рядками
  const isInk = mod(P.z, 7) < 2 && hash(floor(P.x / 5), floor(P.z / 7), 20) > 0.297 && mod(P.x + 9, 84) > 12

  return vec3(vec3(0.562, 0.562, 0.531) * (isInk ? 0.406 : 0.906 + 0.148 * speck))
}

// ---------- світло ----------
// Світло рахують кілька малих кроків замість одного великого: відеокарта збирає їх у кілька разів швидше.
// Лампа, небо, ліхтарі (1 — світло доходить) і наскільки відкритий куток.
const shade = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const hit = geo.at(p.cell)

  if (hit.y < 0.5) {
    return vec4(0)
  }
  const P = vec3(((p.cell.x - 512) * 2 + 1) / F * hit.x, (p.cell.y * 2 + 1 - eye(H)) / F * hit.x, hit.x)
  const N = vec3(hit.z, hit.w, -sqrt(max(0, 1 - hit.z * hit.z - hit.w * hit.w)))
  const from = vec3(P + N * 0.688)
  const lamp = vec3(vec3(LX, LY + 7, LZ) - P)
  const red = vec3(vec3(sign(P.x) * 585, 196, 792) - P)
  let lit = vec3(0)
  let open = 0

  for (let k = 0; k < 12; k++) {
    let v = vec3(0)

    if (k < 8.5) {
      const h = 1 - (k + 0.5) / 9
      const q = sqrt(max(0, 1 - h * h))
      const a = k * 2.39996 + hash(p.cell.x, p.cell.y, 9) * 6.25
      v = vec3(N.x * 1.06 + cos(a) * q, N.y * 1.06 + (h * 2 - 1) * 0.938, N.z * 1.06 + sin(a) * q)
    } else {
      v = k < 9.5 ? vec3(lamp * (1 - 13 / length(lamp))) : k < 10.5 ? vec3(0.18, 0.469, 1) : vec3(red * (1 - 9 / length(red)))
    }
    const far = trace(from, v).x

    if (k < 8.5) {
      open += min(1, far / 85)
    } else {
      lit = k < 9.5 ? vec3(far > 1 ? 1 : 0, 0, 0) : k < 10.5 ? vec3(lit.x, far > 1e5 ? 1 : 0, 0) : vec3(lit.x, lit.y, far > 1 ? 1 : 0)
    }
  }

  return vec4(lit, open / 9)
})

// Гори за вікном.
const outside = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)

  return geo.at(p.cell).y < 0.5 ? land(((p.cell.x - 512) * 2 + 1) / F, (p.cell.y * 2 + 1 - eye(H)) / F) : vec4(0)
})

// З чого зроблено кожну річ.
const skins = buffer({ size: [1024, 560], once: true, filter: 'nearest', float: 32 }, p => {
  const H = floor(size.y * CELL + 0.5)
  const hit = geo.at(p.cell)

  return hit.y < 0.5 ? vec4(0) : vec4(stuff(hit.y, vec3(((p.cell.x - 512) * 2 + 1) / F * hit.x, (p.cell.y * 2 + 1 - eye(H)) / F * hit.x, hit.x), vec3(hit.z, hit.w, -sqrt(max(0, 1 - hit.z * hit.z - hit.w * hit.w)))), 1)
})

// Четвертий канал: 0 скрізь, 20–24 вікна приладів, 11–16 ручки, від 100 — за вікном, що більше, то густіший туман.
const room = buffer({ size: [1024, 560], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = (p.cell.x - 512) * 2 + 1
  const y = p.cell.y * 2 + 1
  const hit = geo.at(p.cell)
  const dx = x / F
  const dy = (y - eye(H)) / F

  if (y > H + 2 || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const id = hit.y
  const far = min(hit.x, 900)
  const long = sqrt(dx * dx + dy * dy + 1)
  let c = vec3(0)
  let kind = 0
  const exposure = id < 0.5 ? 1.12 : 1.12

  if (id < 0.5) {
    const out = outside.at(p.cell)
    c = vec3(out.rgb * out.rgb * (0.5 + 0.5 * smoothstep(-0.0703, 0.0703, dy)))
    kind = 100 + floor(clamp(out.a, 0, 1) * 150)
  } else {
    const P = vec3(dx * hit.x, dy * hit.x, hit.x)
    const N = vec3(hit.z, hit.w, -sqrt(max(0, 1 - hit.z * hit.z - hit.w * hit.w)))
    const skin = skins.at(p.cell).rgb
    const lit = shade.at(p.cell)
    kind = id > 10.5 && id < 15.5 || id > 19.5 && id < 24.5 ? id : 0

    // лампа над столом: тверда тінь і край дашка
    const lx = LX - P.x
    const ly = LY + 7 - P.y
    const lz = LZ - P.z
    const ld = length(vec3(lx, ly, lz))
    const lc = max(0, (lx * N.x + ly * N.y + lz * N.z) / ld)
    let lamp = 0

    if (lc > 0 && ly > -4) {
      lamp = lit.x > 0.5 ? lc * 2.62 / (1 + ld * ld / 62000) : 0
    }
    // небо крізь вікно: косе світло згори й холодний відсвіт
    const sc = max(0, N.x * 0.156 + N.y * 0.422 + N.z * 0.875)
    let day = 0

    if (sc > 0) {
      day = lit.y > 0.5 ? sc : 0
    }
    // червоні ліхтарі на стінах
    const ax = sign(P.x) * 585 - P.x
    const ay = 196 - P.y
    const az = 792 - P.z
    const ad = length(vec3(ax, ay, az))
    const ac = max(0, (ax * N.x + ay * N.y + az * N.z) / ad)
    const alarm = id > 25.5 && id < 26.5 ? 0 : (ac > 0 && lit.z > 0.5 ? ac : 0) * 2.62 / (1 + ad * ad / 9000)
    // темрява по кутках
    const open = lit.w
    const wx = -P.x * 0.6
    const wy = 130 - P.y
    const wz = 905 - P.z
    const wd = length(vec3(wx, wy, wz))
    const cold = max(0.117, (wx * N.x + wy * N.y + wz * N.z) / wd) / (1 + wd * wd / 260000)
    // власне світло екрана, годинника й шкали
    const gx = MX - P.x
    const gy = -60 - P.y
    const gz = 560 - P.z
    const gd = length(vec3(gx, gy, gz))
    const tube = P.z < 600 || abs(gx) > 82 ? max(0, (gx * N.x + gy * N.y + gz * N.z) / gd) / (1 + gd * gd / 9000) : 0
    const rx = RX - P.x
    const ry = 40 - P.y
    const rz = 575 - P.z
    const rd = length(vec3(rx, ry, rz))
    const ruby = max(0, (rx * N.x + ry * N.y + rz * N.z) / rd) / (1 + rd * rd / 2600)
    c = vec3(vec3(0.625, 0.75, 0.844) * (lamp * 1.12) + vec3(0.203, 0.281, 0.312) * (day * 0.906) + vec3(1, 0.0508, 0.0293) * alarm)
    c = vec3(c + vec3(0.125, 0.172, 0.203) * (cold * open * open * 0.812) + vec3(0.0195, 0.0254, 0.0293) * (open * open))
    c = vec3(c + vec3(0.203, 0.344, 0.375) * (tube * open * 0.688) + vec3(0.906, 0.0703, 0.0293) * (ruby * open * 0.5))
    c = vec3(c * skin)
    // полиск на трубах, ручках і кабелях
    const shine = id > 10.5 && id < 14.5 || id > 16.5 && id < 17.5 || id > 29.5 && id < 45 && id !== 31

    if (shine && lamp > 0) {
      const half = max(0, (lx / ld - dx / long) * N.x + (ly / ld - dy / long) * N.y + (lz / ld - 1 / long) * N.z) / 1.69
      c = vec3(c + vec3(0.406, 0.469, 0.5) * (pow(min(1, half), 14) * lamp * 0.344))
    }
    c = id > 30.5 && id < 31.5 ? vec3(vec3(0.75, 0.938, 1) * (0.102 + 1.12 / (1 + ((P.x - LX) * (P.x - LX) + (P.z - LZ) * (P.z - LZ)) / 190))) : c
    c = id > 29.5 && id < 30.5 || id > 31.5 && id < 33.5 ? vec3(c + vec3(0.0742, 0.0938, 0.109) * (0.344 + 0.656 * max(0, N.x * -0.688 + 0.297))) : c
    c = id > 33.5 && id < 35.5 ? vec3(2.62, 2.75, 2.5) : id > 25.5 && id < 26.5 ? vec3(3, 0.219, 0.117) : c
  }
  // пил у промені лампи
  let dust = 0
  const halo = length(vec2((x + 204) * 0.812, y - eye(H) - 200))
  c = vec3(c + vec3(0.5, 0.625, 0.688) * (0.203 / (1 + halo * halo / 420)))
  const gap = length(vec2(abs(x) - 435, y - eye(H) - 146))
  c = vec3(c + vec3(0.5, 0.0146, 0.00977) * (0.312 / (1 + gap * gap / 260)))

  for (let k = 0; k < 24; k++) {
    const t = (k + 0.5) / 24 * far
    const qx = dx * t - LX
    const qy = LY + 6 - dy * t
    const qz = t - LZ
    const d2 = qx * qx + qy * qy + qz * qz
    const down = qy / sqrt(d2)
    dust += smoothstep(0.141, 0.234, down) / (1 + d2 / 5200) + smoothstep(0.688, 0.812, down) * 1.12 / (1 + d2 / 42000)
  }
  c = vec3(c + vec3(0.6, 0.75, 0.844) * (dust * far / 24 * 0.000244))
  // темні краї, наче світло не доходить до кутів
  const side = max(0, abs(x) - size.x * CELL * 0.5 + 210) / 210
  const roof = max(0, abs(y / H - 0.5) - 0.234) / 0.25
  c = vec3(c * (exposure * (1 - 0.656 * smoothstep(0, 1.12, side)) * (1 - 0.719 * smoothstep(0, 1.12, roof) * (id > 29.5 && id < 35.5 ? 0.203 : 1))))
  c = vec3(1 - exp(-c.r), 1 - exp(-c.g), 1 - exp(-c.b))

  // глибше чорне, світле лишається
  c = vec3(sqrt(c.r), sqrt(c.g), sqrt(c.b))
  c = vec3(c * (c * 0.625 + (id < 0.5 ? 0.719 : id > 6.5 && id < 15.5 ? 0.75 : 0.562)))

  return vec4(c, kind / 255)
})
// Написи пульта: літери п'ять на сім (верхні п'ять рядків, решта з шириною) і самі слова, по п'ять літер у числі.
const TOP = table([
  0, 0xe8ceb9, 0x461084, 0xe88444, 0x1f11041, 0x232a5f, 0x1f87821, 0x6443d1, 0x1f08888, 0xe8c5d1, 0xe8c5e1, 0x8888,
  0x222208, 0x1195314, 0x11dd6b1, 0, 0x1f8c631, 0x1e8c7d0, 0x118ceb9, 0xa24675, 0xe8c7f1, 0x118c5e1, 0x1e8c7d4, 0x1f843d0,
  0xe8c210, 0x1c42108, 0x118c631, 0x65294a, 0xe8c631, 0x1e8c7d1, 0x1f84210, 0x118a88a, 0x74a529, 0x1084210, 0x118e6b3, 0xe8c2f1,
  0x118c6b5, 0x1f21084, 0x118c7f1, 0x1294a52, 0x1407108, 0xf841c1, 0x15ad6b5, 0x118c631, 0x15ab88e, 0x10843d1, 0xe884c1, 0x1c94631,
  0x18c8888, 0x1f843d0, 0x1f843d1, 0x4756b5, 0x118c5e1, 0x12ad7b5, 0xf8c5e5, 0x118c544,
], 'int')
const LOW = table([
  0xc00, 0x162e, 0x148e, 0x151f, 0x162e, 0x1442, 0x162e, 0x162e, 0x1508, 0x162e, 0x144c, 0x1600,
  0x1082, 0x1651, 0x1631, 0xb18, 0x1631, 0x1610, 0x1631, 0x1731, 0x1631, 0x1421, 0x1651, 0x161f,
  0x162e, 0xd1c, 0x1544, 0x17f1, 0x162e, 0x163e, 0x1610, 0x1631, 0x1531, 0x161f, 0x1631, 0x162f,
  0x16aa, 0x1484, 0x1631, 0x17e1, 0xd1c, 0x143e, 0x16bf, 0x162e, 0x16b5, 0x163e, 0x162e, 0x165c,
  0x1663, 0x1610, 0x163e, 0x15c4, 0x162e, 0x16b2, 0x1531, 0x1484,
], 'int')
const SAID = table([
  0x61440c2, 0xb289207, 0x103ce34c, 0, 0, 0, 0xf513491, 0x595, 0, 0x1a619617, 0x1761b, 0,
  0x1a7de75c, 0x214de801, 0x1a, 0x1923762, 0x61b565, 0, 0x289d5999, 0xa5a, 0, 0x1a9959aa, 0x2a8dd, 0,
  0x2761176b, 0, 0, 0x1a49d9d9, 0x23, 0, 0x6a6559, 0, 0, 0x186a656a, 0, 0,
  0x1d513491, 0xf, 0, 0x1a619617, 0x92369b, 0, 0x56b4e6, 0, 0, 0x236226aa, 0x619, 0,
  0x1c75f047, 0x9d3, 0, 0x2c767047, 0xa97, 0, 0x1872d4e6, 0xba7, 0, 0x398625, 0, 0,
  0x1d3ef752, 0x55e, 0, 0x1a9a9e6, 0x9959d9, 0, 0x144de767, 0x18498581, 0x2f, 0x2662a617, 0x8da06a, 0,
  0x1c75f, 0, 0, 0x27, 0, 0, 0x9dc, 0, 0, 0x30, 0, 0,
  0x31, 0, 0, 0x31, 0, 0, 0x159d66a7, 0x2768fbc1, 0x15, 0x269e46a3, 0x326a7a81, 0x26,
  0x26773752, 0x15, 0, 0x1d941995, 0x397, 0, 0x264d156f, 0x13, 0, 0x123dd5d2, 0xaa6, 0,
  0x2760e766, 0x13, 0, 0x2360e766, 0x2a, 0, 0x1e552459, 0x13, 0, 0x2a3aa566, 0, 0,
  0x19d4e774, 0, 0, 0x2ab19772, 0, 0, 0x38f4de, 0, 0, 0x32c9d, 0, 0,
  0x15bf5551, 0, 0, 0xe5585de, 0, 0, 0x1d826633, 0x2761e, 0, 0x2799861e, 0x8d86dd, 0,
  0x153e0552, 0x1e7676a7, 0, 0xf9d9557, 0x1d8da8d5, 0x1b, 0x2155e69e, 0x1a72e, 0, 0x2255b69b, 0x6b0, 0,
  0x3698e767, 0x9d2, 0, 0x2c999763, 0x188d7, 0, 0x1d9cf69f, 0x3769c611, 0, 0x1d8cfe24, 0x186b0612, 0,
  0x2145548e, 0x1a, 0, 0x308da557, 0x12757, 0, 0x16dd968f, 0x567, 0, 0x228dd74f, 0x9a791a, 0,
  0x36858491, 0x3769c, 0, 0x2c8985d2, 0x630, 0, 0x7666a1, 0, 0, 0x183cfb2a, 0x17, 0,
], 'int')
// 0 — посередині, 1 — від лівого краю, 2 — до правого.
const seatOf = (n: number): number => (n === 2 || n === 21 || n === 22 ? 2 : n === 3 || n === 6 || n === 7 || n === 14 ? 0 : 1)

// Рядки з написами: у кожного два, українською й англійською.
const ROWS = 64
const words = buffer({ size: [128, 512], once: true, filter: 'nearest' }, p => {
  const row = floor(p.cell.y / 8)
  const v = p.cell.y - row * 8

  if (row >= ROWS || v > 6.5) {
    return vec4(0)
  }
  const letter = (k: number): number => signed(int((SAID.at((row === 1 ? 0 : row) * 3 + floor(k / 5)) >> int(mod(k, 5) * 6)) & 63))
  const wide = (i: number): number => signed(int(LOW.at(i - 1) >> 10))
  let all = -1

  for (let k = 0; k < 15; k++) {
    const i = letter(k)
    all += i > 0 ? wide(i) + 1 : 0
  }
  const seat = seatOf(floor(row / 2))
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

// Перший рядок ловить числа мода: поки вони пливуть до нового значення, показання лишаються старі.
// Другий рядок рухає стрілки й котушки: вони доганяють показання плавно, без стрибків.
const raw = (i: number): number =>
  i < 3.5 ? (i < 1.5 ? (i < 0.5 ? told.a : told.b) : i < 2.5 ? told.c : told.d) : i < 5.5 ? (i < 4.5 ? told.e : told.f) : i < 6.5 ? told.g : told.h

const spin: Buffer = buffer({ size: [9, 2], float: 32 }, p => {
  const i = p.cell.x
  const was = spin.at(p.cell)
  const isNew = was.w < 0.5 || still > 0.5
  const step = min(dt, 0.102)

  if (p.cell.y < 1 && i >= 8) {
    // станція: чекати, поки числа зовсім застигнуть, задовго для ручки, а крок між станціями великий
    const high = raw(6)
    const low = raw(5)
    const isNear = isNew || abs(high - was.x) + abs(low - was.z) < 4

    return vec4(high, isNear ? floor((high + 0.5) / 256) + 4 * floor((low + 0.5) / 510) : was.y, low, 1)
  }

  if (p.cell.y < 1) {
    const now = raw(floor(i))
    const calm = isNew ? 1 : abs(now - was.x) < 0.0195 ? was.z + step : 0

    return vec4(now, calm > 0.102 ? floor(now + 0.5) : was.y, min(calm, 9), 1)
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
    return vec4(isNew ? 20 : was.x + step * (1 + spin.at(vec2(5, 1)).x * 1.81), 0, 0, 1)
  }

  if (i >= 6) {
    // зсув середини чату від середини вікна. Ширину своєї панелі праворуч мод врахував сам.
    // Якщо ж бракує понад 340 точок, це чужа панель праворуч: бокове меню таким широким не буває
    const seat = mod(got(0), 2) + 2 * mod(got(4), 2) + 4 * mod(got(7), 2) + 8 * mod(got(6), 2) + 16 * mod(got(5), 5)
    const calm = min(min(spin.at(vec2(0, 0)).z, spin.at(vec2(4, 0)).z), min(spin.at(vec2(7, 0)).z, min(spin.at(vec2(6, 0)).z, spin.at(vec2(5, 0)).z)))
    const free = mod(size.x / 2 - seat * 8 + 300, 632) - 300
    const goal = seat > 78.5 || abs(free) < 10 ? 0 : free < 170 ? free : -free
    const next = isNew || calm > 0.148 ? goal : was.x

    return vec4(next, abs(next - was.x) > 0.5 ? 0 : min(was.y + step, 9), 0, 1)
  }

  if (i >= 4 && i < 5) {
    return vec4(isNew ? 0.5 : mod(was.x + step * (0.344 + spin.at(vec2(5, 1)).x * 1.5), 6.28318), 0, 0, 1)
  }
  const goal = i < 1 ? mod(got(2), 101) : i < 2 ? mod(got(3), 101) : i < 3 ? mod(floor(got(4) / 2), 51) * 2 : i < 4 ? floor(got(4) / 102) / 9 : mod(floor(got(0) / 120), 2)

  return vec4(isNew ? goal : was.x + (goal - was.x) * min(1, step * 3), 0, 0, 1)
})

// Показання: номер числа мода; і плавні: 0 п'ять годин, 1 тиждень, 2 розмова, 3 фокус, 4 кут котушок, 5 чи працює, 6 зсув чату, 7 час на орбітах, 8 частота приймача.
const held = (i: number): number => floor(spin.at(vec2(i, 0)).y + 0.5)
const soft = (i: number): number => spin.at(vec2(i, 1)).x
// Станція приймача: 0 — музику вимкнено, далі 1–6. Її хвиля — 68, 99, 130, 161, 192 і 223 кілогерци.
const station = (): number => spin.at(vec2(8, 0)).y

// Туман за вікном і пара над чашкою на грубій сітці.
const haze = buffer({ scale: 0.0742, filter: 'linear' }, p => {
  const x = p.uv.x * size.x * CELL
  const y = p.uv.y * size.y * CELL

  return vec4(
    noise((x - time * 5) / 90, y / 24, 110) * 0.6 + noise((x - time * 8) / 41, y / 12, 111) * 0.406,
    noise((x + time * 7) / 130, y / 19, 140) * 0.6 + noise((x + time * 11) / 55, y / 9, 141) * 0.406,
    noise(x / 7 + sin(y / 14 - time) * 0.5, (y - time * 9) / 15, 171),
    0,
  )
})

// Сегменти цифр: a верх, далі за годинниковою стрілкою, g посередині.
const SEGS = table([0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f], 'int')

// Цифра годинника з нахилом: 2 світиться, 1 погаслий сегмент, 0 скло; u, v від середини.
const figure = (n: number, u0: number, v: number): number => {
  const u = u0 - v * 0.0898
  const on = (k: number): number => 1 + signed(int((SEGS.at(n) >> int(k)) & 1))
  const flat = (at: number): boolean => abs(v - at) + max(0, abs(u) - 5) < 2.25 && abs(u) < 7
  const upright = (at: number): boolean => abs(u - 8 * at) + max(0, abs(abs(v) - 7) - 4.5) < 2.25 && abs(v) > 1.19

  if (flat(14)) {
    return on(0)
  }

  if (flat(-14)) {
    return on(3)
  }

  if (flat(0)) {
    return on(6)
  }

  if (upright(1)) {
    return on(v > 0 ? 1 : 2)
  }

  return upright(-1) ? on(v > 0 ? 5 : 4) : 0
}

const half = (x: number, y: number): number => mod(mod(x, 2) * 2 + mod(y, 2) * 3, 4)
// Сітка Баєра чотири на чотири, від 0 до 1.
const bayer = (x: number, y: number): number => (half(x, y) * 4 + half(floor(x / 2), floor(y / 2)) + 0.5) / 16

const LEVELS = 21

const live: Buffer = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const cx = floor(x / 2)
  const cy = floor(y / 2)
  const pic = room.at(vec2(cx + 512, cy))
  const kind = floor(pic.a * 255 + 0.5)
  const Y = y - eye(H)
  const busy = soft(5)
  const lang = mod(floor(held(0) / 240), 2)
  const isLeft = x < 0
  const u = isLeft ? x - RX : x - MX
  const v = Y - (isLeft ? RY : MY)
  let c = pic.rgb
  let isFine = false

  // напис номер n; b від нижнього рядка
  const says = (n: number, at: number, b: number): boolean => b >= 0 && b < 7 && at >= 0 && at < 128 && words.at(vec2(at, (n * 2 + lang) * 8 + b)).x > 0.5
  const digit = (d: number, at: number, b: number, s: number): boolean => {
    const q = floor(at / s)

    return d >= 0 && q >= 0 && q < 5 && says(0, q + d * 6, floor(b / s))
  }

  if (kind > 99.5) {
    // за вікном: туман стелеться, сніг іде навскоси, на щоглі й куполі дихають червоні лампи
    const thick = (kind - 100) / 150
    const air = haze.sample(vec2(((cx + 0.5) * 2 + W / 2) / W, (cy * 2 + 1) / H))
    const glow = 1 / (1 + (x - 30) * (x - 30) / 42000)
    const mist = mix(vec3(0.234, 0.297, 0.344), vec3(0.5, 0.562, 0.625), glow * glow)
    c = mix(c, mist, clamp(thick * (air.r * 1.5 - 0.297), 0, 1) * 0.625)
    c = mix(c, vec3(mist * 0.562), smoothstep(0.453, 0.812, air.g) * 0.297 * (1 - thick))

    for (let n = 0; n < 6; n++) {
      const span = 9 + n * 5
      const qx = cx + 512 + time * (3 + n * 3) + sin(time * 0.5 + n * 1.69) * (2 + n)
      const qy = cy + time * (7 + n * 5)
      const a = floor(qx / span)
      const b = floor(qy / span)
      const su = floor(qx - a * span - 1 - hash(a, b, 180 + n) * (span - 4))
      const sv = floor(qy - b * span - 1 - hash(a, b, 186 + n) * (span - 4))
      const big = n > 3 ? 2 : 1

      if (su >= 0 && su < big && sv >= 0 && sv < big) {
        c = mix(c, vec3(0.812, 0.875, 0.906), 0.344 + n * 0.0938)
      }
    }
    const beat = smoothstep(0.344, 1, 0.5 + 0.5 * sin(time * 1.5))

    for (let n = 0; n < 3; n++) {
      const e = length(vec2(cx - (n < 1.5 ? -148 : 147), cy - seat(H) - (n < 0.5 ? 76 : n < 1.5 ? 53 : 77)))

      if (e < 18) {
        const f = 1 - e / 18
        c = vec3(c + vec3(0.6, 0.0703, 0.0293) * (f * f * f * (0.203 + 0.6 * beat)))
        c = e < 1.12 ? mix(vec3(0.5, 0.0781, 0.0508), vec3(1, 0.344, 0.219), beat) : c
      }
    }
  } else if (kind > 19.5) {
    isFine = true

    if (kind < 20.5) {
      // годинник
      const b = v - 226
      const h = mod(held(1), 24)
      const m = mod(floor(held(0) / 2), 60)
      const n = u < -32 ? 0 : u < 0 ? 1 : u < 32 ? 2 : 3
      const mid = n < 0.5 ? -46 : n < 1.5 ? -19 : n < 2.5 ? 17 : 44
      const d = n < 0.5 ? floor(h / 10) : n < 1.5 ? mod(h, 10) : n < 2.5 ? floor(m / 10) : mod(m, 10)
      const lit = figure(d, u - mid, b)
      const isDot = abs(abs(b) - 6) < 1.62 && abs(u + 1 - b * 0.0898) < 1.62
      const glow = 1 / (1 + (abs(b) + max(0, abs(u) - 52)) * 0.0508)
      c = lit > 1.5 ? vec3(1, 0.203, 0.109) : lit > 0.5 ? vec3(0.156, 0.0254, 0.0195) : isDot ? mix(vec3(0.297, 0.0391, 0.0293), vec3(1, 0.203, 0.109), 0.5 + 0.5 * sin(time * 3.14159)) : vec3(vec3(0.148, 0.0176, 0.0117) * glow)
      c = mod(y, 2) < 1 ? vec3(c * 0.875) : c
    } else if (kind < 21.5) {
      // спектр: угорі живі стовпчики, нижче їхній слід пливе донизу
      const s = 197 - v
      const bin = floor((u + 70) / 3)
      const near = bin / 46
      const lane = (at: number, wide: number): number => max(0, 1 - abs(near - at) / wide)
      const power = (row: number): number => {
        const hum = 0.0781 + 0.344 * noise(bin / 1.38, row / 2.25, 91)
        const keyed = hash(floor(row / 5), 4, 92) > 0.344 ? 1 : 0.117
        const talk = busy * (lane(0.625, 0.102) * (0.5 + 0.5 * hash(bin, floor(row / 2), 93)) * keyed + lane(0.812, 0.0391) * 0.688)

        return hum * (0.5 + 0.688 * noise(bin / 5, row / 16, 94)) + lane(0.469, 0.0352) * (0.625 + 0.297 * keyed) + lane(0.156, 0.0293) * 0.344 * keyed + talk
      }
      const now = floor(time * 9)

      if (s < 23) {
        const lift = mix(power(-now), power(-now - 1), 1 - (time * 9 - now)) * 22
        const isOn = 22 - s < lift && mod(u + 70, 3) < 2
        c = isOn ? mix(vec3(0.328, 0.453, 0.531), vec3(1, 0.234, 0.125), smoothstep(8, 17, 22 - s)) : mod(s, 7) < 1 ? vec3(0.0547, 0.0703, 0.0859) : vec3(0.0195, 0.0254, 0.0312)
      } else if (s > 24) {
        const q = power(floor((s - 24) / 2) - now)
        const cool = mix(vec3(0.0195, 0.0273, 0.0391), vec3(0.406, 0.531, 0.625), smoothstep(0.0781, 0.6, q))
        c = vec3(mix(cool, vec3(1, 0.297, 0.172), smoothstep(0.562, 1, q)) * (1 - (s - 24) / 80))
      } else {
        c = vec3(0.406, 0.0703, 0.0449)
      }
    } else if (kind < 22.5) {
      // частота й те, що зараз звучить
      const t = floor((u + 66) / 12)
      const tune = station()
      const khz = floor(soft(8) + 0.5)
      const d = t < 0.5 ? (khz > 99.5 ? floor(khz / 100) : -1) : t < 1.5 ? mod(floor(khz / 10), 10) : t < 2.5 ? mod(khz, 10) : 0
      const isWave = tune > 0.5 && (t >= 0 && t < 3 && digit(d, u + 66 - t * 12, v - 113, 2) || digit(0, u + 25, v - 113, 2) || abs(u + 28) < 1.5 && abs(v - 114) < 1.5)
      const isName = tune < 0.5 ? says(7, u + 47, v - 121) : says(tune > 3.5 ? 19 + tune : tune === 2 ? 5 : 4, u, v - 121)
      const isPiece = tune > 0.5 && says(25 + tune, u, v - 112)
      const bar = floor((u - 55) / 3)
      const isBar = tune > 0.5 && abs(tune - 4.5) > 1 && bar >= 0 && bar < 4 && mod(u - 55, 3) < 2 && v >= 121 && v < 122 + 6 * abs(sin(time * (1.12 + hash(bar, 1, 96)) + bar * 1.88))
      c = isWave ? vec3(1, 0.625, 0.219) : isName ? vec3(0.938, 0.719, 0.406) : isPiece ? vec3(0.656, 0.453, 0.203) : isBar ? vec3(0.906, 0.234, 0.125) : mod(y, 2) < 1 ? vec3(0.0742, 0.0469, 0.0176) : vec3(0.102, 0.0586, 0.0215)
    } else if (kind < 23.5) {
      // шкала довгих хвиль: від 50 до 250
      const b = v - 90
      const spot = u + 65
      const at = (soft(8) - 50) * 0.656 - 65 + 0.5 * sin(time * 0.906)
      c = vec3(vec3(0.781, 0.625, 0.359) * (0.938 - abs(b) * 0.0195 - abs(u) * 0.00195))
      const mark = floor(spot / 32.5 + 0.5)
      const from = spot - mark * 32.5 + (mark < 0.5 ? 4 : mark > 3.5 ? 17 : 8)
      const value = 50 + mark * 50
      const place = floor(from / 6)
      const isInk = mod(spot + 0.5, 32.5) < 1 && b > 2 || mod(spot, 6.5) < 1 && b > 5 && spot >= 0 && spot < 131
      const isMark = mark >= 0 && mark < 5 && place >= 0 && place < 3 && digit(place < 0.5 ? (value > 99 ? floor(value / 100) : -1) : place < 1.5 ? mod(floor(value / 10), 10) : mod(value, 10), from - place * 6, b + 9, 1)
      c = isInk ? vec3(0.156, 0.102, 0.0508) : isMark ? vec3(0.344, 0.117, 0.0508) : c
      c = abs(u - at) < 1.12 ? vec3(0.938, 0.102, 0.0508) : u > at && u < at + 4 ? vec3(c * 0.688) : c
    } else {
      // сторінка стану на моніторі: s рахує рядки згори
      const s = 226 - v
      const at = u + 67
      const bone = vec3(0.844, 0.875, 0.844)
      const pale = vec3(0.5, 0.531, 0.469)
      const red = vec3(1, 0.25, 0.141)
      const beam = mod(s + time * 22, 300)
      let ink = vec3(0)
      let isInk = false
      const pen = (tone: vec3) => {
        ink = tone
        isInk = true
      }
      const away0 = length(vec2(u / 76, (s - 94) / 104))
      c = mix(vec3(0.0742, 0.0938, 0.0859), vec3(0.0215, 0.0293, 0.0293), smoothstep(0.102, 1.12, away0))
      c = beam < 40 ? vec3(c + vec3(0.0195, 0.0234, 0.0195) * (1 - beam / 40)) : c
      const kept = held(0)

      if (s < 16) {
        if (says(15, at, 10 - s)) {
          pen(pale)
        } else if (s === 14 && at >= 0 && at < 130) {
          pen(vec3(pale * 0.6))
        } else if (at > 123 && at < 129 && s > 4 && s < 10) {
          pen(mix(vec3(0.203, 0.0508, 0.0391), red, 0.5 + 0.5 * sin(time * 1.62)))
        }
      } else if (s < 37) {
        // стан: приймає чи мовчить
        const b = s - 26
        const isIn = abs(u + 2) < 65 && abs(b) < 8
        const swing = busy > 0.5 ? 1 + 4 * abs(sin(time * 2.62 + floor(u / 3) * 1.31)) * (0.5 + 0.5 * hash(floor(u / 3), 1, 96)) : 0.6

        if (isIn) {
          c = mix(c, vec3(0.781, 0.125, 0.0703), busy * 0.938)

          if (says(busy > 0.5 ? 6 : 7, u + 66, 3 - b)) {
            pen(mix(bone, vec3(0.0586, 0.0195, 0.0195), busy))
          } else if (abs(u + 2) > 36 && abs(u + 2) < 61 && abs(b) < swing && mod(u + 90, 3) < 2) {
            pen(mix(vec3(pale * 0.688), vec3(0.203, 0.0293, 0.0293), busy))
          } else if (abs(u + 2) > 64 || abs(b) > 7) {
            pen(mix(vec3(pale * 0.688), red, busy))
          }
        }
      } else if (s < 123) {
        // три міри: п'ять годин, тиждень, розмова
        const n = floor((s - 39) / 28)
        const b = s - 39 - n * 28
        const pack = held(2 + min(n, 1))
        const away = n < 1.5 ? floor(pack / 101) : 0
        const isKnown = away < 9.5
        const share = n > 1.5 ? mod(floor(held(4) / 2), 51) * 2 : isKnown ? mod(pack, 101) : 0
        const isHot = share > 79.5
        const seat = floor((at - 85) / 12)
        const d = seat < 0.5 ? (share < 100 ? -1 : 1) : seat < 1.5 ? (share < 10 ? -1 : mod(floor(share / 10), 10)) : mod(share, 10)

        if (n >= 0) {
          if (says(8 + n, at, 6 - b)) {
            pen(bone)
          } else if (isKnown && seat >= 0 && seat < 3 && digit(d, at - 86 - seat * 12, 14 - b, 2)) {
            pen(isHot ? red : bone)
          } else if (isKnown && b > 7 && says(14, at - 126 + 64, 14 - b)) {
            pen(pale)
          } else if (n < 1.5 && isKnown) {
            const edge = lang > 0.5 ? 58 : 66

            if (says(11, at, 15 - b) || says(12 + n, at - edge - (away < 0.5 ? 14 : 8), 15 - b)) {
              pen(vec3(pale * 0.844))
            } else if (away > 0.5 ? digit(away, at - edge, 15 - b, 1) : digit(11, at - edge, 15 - b, 1) || digit(1, at - edge - 6, 15 - b, 1)) {
              pen(red)
            }
          }

          if (b > 18 && b < 23 && at >= 0 && at < 130) {
            const done = soft(n) * 1.31
            const isTick = mod(at, 4) < 3
            pen(at < done && isTick ? (isHot ? red : at > done - 4 ? vec3(1, 0.453, 0.297) : bone) : isTick && b > 19 && b < 22 ? vec3(pale * 0.422) : c)
          }
        }
      } else if (s < 126) {
        if (s === 124 && at >= 0 && at < 130) {
          pen(vec3(pale * 0.6))
        }
      } else {
        // робота, запити, токени, справи, фокус
        const n = floor((s - 128) / 12)
        const b = 7 - (s - 128 - n * 12)
        const hold = mod(floor(held(5) / 5), 102)
        const worked = hold < 60 ? hold * 5 : hold * 15 - 600
        const count = mod(floor(held(6) / 2), 128)
        const asked = count < 100 ? count : count * 10 - 900
        const pair = floor(held(1) / 24)
        const total = floor((sqrt(8 * pair + 1.5) - 1) / 2)
        const did = pair - total * (total + 1) / 2
        const hours = floor(worked / 60)
        const rest = mod(worked, 60)
        const cell = (d: number, place: number): boolean => digit(d, at - 129 + place * 6 - 1, b, 1)

        if (n >= 0 && n < 5) {
          if (says(16 + n, at, b)) {
            pen(pale)
          } else if (n < 0.5) {
            if (cell(mod(rest, 10), 1) || cell(floor(rest / 10), 2) || digit(mod(hours, 10), at - 107, b, 1) || hours > 9.5 && digit(floor(hours / 10), at - 101, b, 1) || abs(at - 114) < 0.6 && (b === 2 || b === 4)) {
              pen(bone)
            }
          } else if (n < 1.5) {
            if (cell(mod(asked, 10), 1) || asked > 9.5 && cell(mod(floor(asked / 10), 10), 2) || asked > 99.5 && cell(floor(asked / 100), 3)) {
              pen(bone)
            }
          } else if (n < 2.5) {
            // токени: дві цифри й порядок
            const code = floor(held(7) / 2) + 200
            const e = floor(code / 100)
            const two = mod(code, 100)
            const isMln = e > 3.5

            if (held(7) < 2) {
              if (cell(0, 1)) {
                pen(bone)
              }
            } else if (cell(isMln ? 13 : 12, 1) || (e === 2 || e === 5 ? cell(mod(two, 10), 2) || cell(floor(two / 10), 3) : e === 4 ? cell(mod(two, 10), 2) || digit(14, at - 116, b, 1) || digit(floor(two / 10), at - 109, b, 1) : cell(0, 2) || cell(mod(two, 10), 3) || cell(floor(two / 10), 4))) {
              pen(bone)
            }
          } else if (n < 3.5) {
            const q = floor((at - 48) / 9)

            if (cell(total, 1) || cell(10, 2) || cell(did, 3)) {
              pen(bone)
            } else if (q >= 0 && q < min(total, 7) && mod(at - 48, 9) < 6 && b >= 0 && b < 6) {
              const isRim = mod(at - 48, 9) < 1 || mod(at - 48, 9) > 4.5 || b < 1 || b > 4.5

              if (q < did || isRim) {
                pen(q < did ? red : pale)
              }
            }
          } else {
            const isOn = held(4) > 102
            const isRest = kept > 480

            if (!isOn || isRest) {
              if (says(isRest ? 22 : 21, at - 129 + 128, b)) {
                pen(isRest ? bone : vec3(pale * 0.844))
              }
            } else if (at >= 48 && at < 129 && b >= 1 && b < 6 && mod(at - 48, 9) < 7) {
              pen((at - 48) / 81 < soft(3) ? red : vec3(pale * 0.297))
            }
          }

          // крапки між назвою і числом
          if (!isInk && b === 0 && mod(at, 4) < 1 && at > 52 && at < (n < 2.5 ? 98 : 0)) {
            pen(vec3(pale * 0.5))
          }
        }
      }
      c = isInk ? ink : c
      c = vec3(c * (mod(y, 2) < 1 ? 0.875 : 1) * (1 - 0.344 * smoothstep(0.844, 1.38, away0)))
    }
  } else if (kind > 14.5) {
    // кнопки станцій: світиться та, що грає
    const col = u < 26 ? 0 : u < 50 ? 1 : 2
    const row = Y > -144 ? 0 : 1
    const n = col + row * 3
    const near = 1.01
    const isLit = n + 1 === station()
    const bu = x - floor((RX + 14 + col * 24) * near + 0.5)
    const bv = Y - floor((RY + 55 - row * 25) * near + 0.5)

    if (isLit) {
      c = mix(vec3(0.5, 0.0508, 0.0293), vec3(0.938, 0.172, 0.102), 1 / (1 + (bu * bu + bv * bv) * 0.0195))
    }

    if (digit(n + 1, bu + 5, bv + 7, 2)) {
      c = isLit ? vec3(1, 0.875, 0.75) : vec3(c * 0.203)
      isFine = true
    }
  } else if (kind > 12.5 && isLeft) {
    // риска на великій ручці вказує на хвилю
    const a = (soft(8) - 150) * 0.0234
    const ku = (cx + 0.5) * 2 + 352
    const kv = (cy + 0.5) * 2 - eye(H) + 151
    const ahead = ku * sin(a) + kv * cos(a)

    if (ahead > 9 && ahead < 22 && abs(ku * cos(a) - kv * sin(a)) < 1.5) {
      c = vec3(0.938, 0.938, 0.906)
    }
  } else {
    // написи на панелі беруть світло від панелі; лампа прийому горить, коли Claude відповідає
    if (isLeft && abs(u) < 76 && v > 0 && v < 266) {
      if (says(1, u + 66, v - 252) || says(2, u - 66 + 128, v - 252)) {
        c = vec3(min(1, c.r * 1.69 + 0.102), min(1, c.g * 1.69 + 0.102), min(1, c.b * 1.69 + 0.102))
        isFine = true
      }
      const e = length(vec2(cx + 152, cy - seat(H) - 34.5)) * 2

      if (e < 26) {
        c = e < 4 ? mix(vec3(0.234, 0.0352, 0.0254), vec3(1, 0.281, 0.156), busy) : vec3(c + vec3(0.6, 0.0586, 0.0293) * (busy * (1 - e / 26) * (1 - e / 26)))
      }
    }

    if (!isLeft && Y < -90 && Y > -160 && abs(x - 372) < 18) {
      // пара над чашкою
      const air = haze.sample(p.uv)
      const sv = Y + 154
      const f = smoothstep(0, 12, sv) * smoothstep(62, 20, sv) * smoothstep(16, 3, abs(x - 372 + sin(sv / 13 - time * 0.688) * 5))
      c = mix(c, vec3(0.5, 0.562, 0.625), f * air.b * 0.406)
    }
  }

  if (!isFine) {
    // мало кольорів: переходи тримаються на сітці крапок
    const grid = bayer(cx, cy)
    const steps = abs(x) > 385 || c.r > c.g * 1.5 + 0.0195 ? LEVELS * 3 : LEVELS
    c = vec3(floor(c.r * steps + grid) / steps, floor(c.g * steps + grid) / steps, floor(c.b * steps + grid) / steps)
  }

  return vec4(clamp(c, 0, 1), 1)
})


const show = picture(p => live.sample(p.uv))

export default shader({ fps: 60, passes: [geo, shade, outside, skins, room, words, spin, haze, live, show] })
