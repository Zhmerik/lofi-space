import {
  abs,
  atan,
  buffer,
  clamp,
  composer,
  cos,
  dt,
  floor,
  int,
  length,
  max,
  min,
  mix,
  mod,
  picture,
  shader,
  signed,
  sin,
  size,
  smoothstep,
  sqrt,
  still,
  table,
  time,
  unsigned,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Бортовий комп'ютер зорельота: кремова емаль, помаранчеві ніші, хром. Посередині з принтера звисає паперовий журнал.
// art: нерухома частина, рахується один раз; words: написи обома мовами; spin: стрілки й отримані числа;
// live: самописці, стрілки, барабани з цифрами, лампи. y росте вгору.

const CELL = 0.6
const HALF = 192
const PAL = table([
  0x5c5038, 0x8e8060, 0xb0a27c, 0xc8bb94, 0xdad0ac, 0xf2ead0,
  0x54190a, 0x84300f, 0xac4616, 0xc85c22, 0xe88844,
  0x24282c, 0x50585e, 0x868f94, 0xbcc4c6, 0xf4f7f4,
  0x340a0a, 0x741612, 0xc43022, 0xff9070,
  0x0a1812, 0x10231c, 0x1b3a2c, 0x2f7050, 0x74e8a0, 0xdcffe6,
  0xb2a98c, 0xd2caaf, 0xe0d9c2, 0x263e2e, 0x3e5c44,
  0x241405, 0x3c220a, 0x9a5a18, 0xffb84a, 0xffe9b0,
  0x15110d, 0x4a3420, 0xa79d80,
], 'int')

// Палітра, розкладена на клітинки: прочитати клітинку дешевше, ніж щоразу ділити число на три кольори.
const paints = buffer({ size: [40, 1], once: true, filter: 'nearest' }, p => {
  const c = PAL.at(min(p.cell.x, 38))

  return vec4(vec3(signed(int((c >> 16) & 255)) / 255, signed(int((c >> 8) & 255)) / 255, signed(int(c & 255)) / 255), 1)
})

const col = (i: number) => paints.at(vec2(i, 0)).rgb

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

const dither = (x: number, y: number): number => {
  const a = mod(x, 2) + mod(y, 2) * 2
  const b = mod(floor(x / 2), 2) + mod(floor(y / 2), 2) * 2
  const p = a < 0.5 ? 0 : a < 1.5 ? 2 : a < 2.5 ? 3 : 1
  const q = b < 0.5 ? 0 : b < 1.5 ? 2 : b < 2.5 ? 3 : 1

  return (p * 4 + q + 0.5) / 16
}

// Мод шле вісім чисел, у кожному запаковано кілька показань. Наймолодші розряди a, e, h, g, f разом кажуть, де стоїть чат:
// вони найменші, тож після зсуву вікна заспокоюються найшвидше.
// a = місце(2) + 2 * (хвилина + 60 * (чи працює Claude + 2 * мова + 4 * перерва)), b = година + 24 * номер пари «зроблено з усіх»,
// c = п'ять годин у % + 101 * годин до оновлення (10 — невідомо), d = так само тиждень і дні,
// e = місце(2) + 2 * (половина % розмови + 51 * залишок фокусу: 0 — вимкнено, 1–9), f = місце(5) + 5 * п'ятихвилинок за роботою,
// g = місце(2) + 2 * запитів, h = місце(2) + 2 * (токени: дві цифри + 100 * порядок від тисяч).
const told = values({ a: [0, 1023], b: [0, 1023], c: [0, 1023], d: [0, 1023], e: [0, 1023], f: [0, 1023], g: [0, 1023], h: [0, 1023] })

const column = (W: number) => {
  const isTold = composer.z - composer.x > 0.12

  // Застосунок не завжди каже, де поле вводу. Тоді середину чату рахує мод.
  const middle = W / 2 + floor(spin.at(vec2(6, 1)).x * CELL + 0.5)

  return vec2(isTold ? composer.x * W : middle - HALF, isTold ? composer.z * W : middle + HALF)
}

// Цифри годинника, 3 на 5.
const FONT = table([0x7b6f, 0x2c97, 0x73e7, 0x73cf, 0x5bc9, 0x79cf, 0x79ef, 0x7249, 0x7bef, 0x7bcf], 'int')

// Чи світиться точка цифри; u, v від її лівого нижнього кута.
const lit = (i: number, u: number, v: number): boolean => {
  if (i < 0 || u < 0 || u >= 3 || v < 0 || v >= 5) {
    return false
  }
  const at = int(floor(v) * 3 + 2 - floor(u))

  return signed(int((FONT.at(i) >> at) & 1)) > 0.5
}

// Написи на приладах: літери п'ять на сім (верхні п'ять рядків, решта з шириною) і самі слова, по п'ять літер у числі.
const TOP = table([
  0, 0xe8ceb9, 0x461084, 0xe88444, 0x1f11041, 0x232a5f, 0x1f87821, 0x6443d1, 0x1f08888, 0xe8c5d1, 0xe8c5e1, 0x1195314,
  0x11dd6b1, 0x1f843d1, 0x8888, 0x222208, 0x1e8c7d1, 0xe8c210, 0x118ceb9, 0x1f21084, 0x1f843d0, 0xe8c7f1, 0xf841c1, 0x118c544,
  0x1e8c7d0, 0xe8c631, 0x118c6b5, 0x1e8c7d4, 0xe884c1, 0x1f8c631, 0x118c7f1, 0x118e6b3, 0x74a529, 0x1c42108, 0x1084210, 0x1f84210,
  0x65294a, 0x118c631, 0x15ab88e, 0x10843d1, 0x1c94631, 0x1294a52, 0x12ad7b5, 0xe8c390, 0xe8c2f1, 0x118c5e1, 0x4756b5, 0x118c5e1,
  0x1f843d0, 0xa24675, 0x18c8888,
], 'int')
const LOW = table([
  0xc00, 0x162e, 0x148e, 0x151f, 0x162e, 0x1442, 0x162e, 0x162e, 0x1508, 0x162e, 0x144c, 0x1651,
  0x1631, 0x163e, 0x1600, 0x1082, 0x163e, 0x162e, 0x1631, 0x1484, 0x161f, 0x1631, 0x143e, 0x1484,
  0x1610, 0x162e, 0x16aa, 0x1651, 0x162e, 0x1631, 0x1631, 0x1631, 0x1531, 0xd1c, 0x161f, 0x1610,
  0x17f1, 0x162e, 0x16b5, 0x163e, 0x165c, 0x17e1, 0x16b2, 0x162e, 0x162f, 0x1421, 0x15c4, 0x162e,
  0x1610, 0x1731, 0x1663,
], 'int')
const SAID = table([
  0x61440c2, 0xb289207, 0x103ce34c, 0x61440c2, 0xb289207, 0x103d134c, 0x155124d2, 0x58d, 0, 0x15517617, 0xd, 0,
  0x1468e699, 0x16, 0, 0x31c69b, 0, 0, 0x144de59d, 0x13, 0, 0x1935a719, 0x5d4, 0,
  0x1f54c694, 0x13, 0, 0x2054c694, 0x17, 0, 0x1488d8a1, 0x13, 0, 0x1488d8a3, 0x17, 0,
  0x256a4047, 0x7d3, 0, 0x2669f047, 0x5dc, 0, 0x159674d4, 0xa1f, 0, 0x31555b, 0, 0,
  0x299968d2, 0x15, 0, 0x299968d2, 0x15, 0, 0x2ba9665e, 0x2c, 0, 0x2231c69b, 0xb60, 0,
  0x2c58c56e, 0, 0, 0x18a5655c, 0, 0, 0x12c0c6af, 0, 0, 0x179926b1, 0, 0,
  0x11599792, 0x13, 0, 0x17317594, 0, 0, 0x256a4047, 0, 0, 0x71f047, 0, 0,
  0x9674d4, 0, 0, 0x31555b, 0, 0, 0x145ae, 0, 0, 0x5167d2, 0, 0,
  0x214ea49a, 0x2f59991a, 0, 0x1565a497, 0, 0, 0x1488e65a, 0x16, 0, 0x1489171a, 0, 0,
  0x324d169f, 0x15655b81, 0x1d, 0x1455755c, 0x822057, 0, 0x256a4, 0, 0, 0x1f, 0, 0,
  0x7e5, 0, 0, 0x29, 0, 0, 0x30d4d1, 0, 0, 0x31c5a, 0, 0,
  0x16453654, 0x2c, 0, 0x81a, 0, 0, 0x1677059e, 0, 0, 0xc595711, 0, 0,
  0x33, 0, 0, 0x33, 0, 0,
], 'int')
// 0 — посередині, 1 — від лівого краю, 2 — до правого.
const SEAT = table([1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 2, 1, 1, 0, 0, 0, 0], 'int')

// Рядки з написами: у кожного два, українською й англійською.
const ROWS = 50
const words = buffer({ size: [128, 400], once: true, filter: 'nearest' }, p => {
  const row = floor(p.cell.y / 8)
  const v = p.cell.y - row * 8

  if (row >= ROWS || v > 6.5) {
    return vec4(0)
  }
  const letter = (k: number): number => signed(int((SAID.at(row * 3 + floor(k / 5)) >> int(mod(k, 5) * 6)) & 63))
  const wide = (i: number): number => signed(int(LOW.at(i - 1) >> 10))
  let all = -1

  for (let k = 0; k < 15; k++) {
    const i = letter(k)
    all += i > 0 ? wide(i) + 1 : 0
  }
  const seat = signed(SEAT.at(floor(row / 2)))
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

const rbox = (u: number, v: number, w: number, h: number, r: number): number =>
  length(vec2(max(0, abs(u) - w + r), max(0, abs(v) - h + r))) + min(0, max(abs(u) - w, abs(v) - h) + r) - r

// Де що стоїть: MID — вісь пульта, рахуючи від чату; ніша вгорі, прилад посередині, лічильники внизу.
const MID = 115
const BAY = 93
const topY = (H: number): number => H - 98
const midY = (H: number): number => floor((H + 12) / 2)
const midR = (H: number): number => floor(min(74, (H - 372) / 2))

// Четвертий канал: 0 і 0.2 нерухоме, 0.32 таблички, 0.4 нижні ніші, 0.5 самописець, 0.6 карта орбіт, 0.7 лампочки, 0.8 котушки, 0.9 стрілки, 1 годинник.
const art = buffer({ size: [2048, 1100], once: true, filter: 'nearest' }, p => {
  const H = floor(size.y * CELL + 0.5)
  const x = p.cell.x - floor(art.size.x / 2)
  const y = p.cell.y

  if (y >= H || abs(x) > size.x * CELL * 0.5 + 380) {
    return vec4(0)
  }
  const l = x + HALF
  const r = x - HALF
  const isLeft = x < 0
  const o = isLeft ? -l : r
  // справжній бік світла: u росте вправо на обох пультах
  const u = isLeft ? l + MID : r - MID
  const di = dither(x, y) - 0.5
  let c = vec3(0)
  let kind = 0.2
  const paint = (i: number, k: number) => {
    c = col(i)
    kind = k
  }

  // ---------- паперова стрічка ----------
  if (o < 16) {
    paint(27, 0.2)

    if (mod(y - 6, 15) < 1 || abs(abs(x) - 66) < 0.6) {
      paint(26, 0.2)
    }

    if (o > 1) {
      paint(o < 3 ? 30 : o < 8 ? 29 : o < 9 ? 28 : o < 11 ? 36 : o < 13 ? 0 : 1, 0.2)
    }

    // щілина принтера: папір виходить з-під хромованої губи
    const v = y - (H - 38)

    if (v > -5) {
      paint(v < -2 ? 38 : v < 0 ? 26 : v < 4 ? 36 : v < 6 ? 12 : v < 8 ? 15 : v < 11 ? 14 : v < 13 ? 13 : v < 14 ? 36 : 3, 0.2)

      if (v > 14) {
        const isRib = mod(y, 5) < 1.5 && v < 32

        paint(isRib ? 1 : clamp(floor(3.4 + di + (v - 20) * 0.03), 2, 4), 0.2)
      }

      if (o > 9 && v < 14 && v > 0) {
        paint(36, 0.2)
      }
    }

    return vec4(c, kind)
  }

  // ---------- кремова емаль ----------
  const worn = noise(x / 46, y / 38, 11) * 0.7 + noise(x / 9, y / 8, 12) * 0.3
  paint(clamp(floor(2.55 + y / H * 1.1 + (worn - 0.5) * 1.1 + di * 0.9), 1, 4), 0.2)

  const v1 = y - topY(H)
  const v2 = y - midY(H)
  const v3 = y - BAY
  const R = midR(H)

  if (o < 214) {
    // шви між секціями пульта
    const seamA = y - (BAY + 90)
    const seamB = y - (topY(H) - 78)

    if (abs(seamA) < 1 || abs(seamB) < 1 && R > 24 || o < 18) {
      paint(o < 18 ? 5 : 0, 0.2)
    } else if (seamA > 1 && seamA < 2.5 || seamB > 1 && seamB < 2.5 && R > 24) {
      paint(5, 0.2)
    }

    // гвинти по кутах секцій
    const sx = abs(abs(u) - 92)
    const sy = min(min(abs(seamA - 7), abs(seamA + 7)), R > 24 ? min(abs(seamB - 7), abs(seamB + 7)) : 99)

    if (length(vec2(sx, sy)) < 3) {
      paint(abs(sx - sy) < 0.8 ? 11 : length(vec2(sx, sy)) < 2 ? 14 : 12, 0.2)
    }

    // ---------- верхня ніша ----------
    const top = rbox(u, v1, 97, 66, 15)

    if (top < 5) {
      const isLight = u * 0.4 + v1 < 0

      if (top > 3.5) {
        paint(isLight ? 5 : 1, 0.2)
      } else if (top > 0) {
        paint(isLight ? (top > 1.6 ? 15 : 14) : top > 1.6 ? 13 : 12, 0.2)
      } else if (top > -2) {
        paint(6, 0.2)
      } else {
        // помаранчеве тло темніше вгорі, де падає тінь від краю
        paint(clamp(floor(8.6 - smoothstep(-20, 0, top) * (v1 > 0 ? 1.4 : 0.3) - v1 * 0.007 + (noise(u / 30, v1 / 24, 13) - 0.5) * 0.7 + di * 0.8), 7, 9), 0.2)

        if (isLeft) {
          // тіні під котушками, стрічка між ними, лампочки й щілина
          for (let n = 0; n < 2; n++) {
            const cu = u - (n < 0.5 ? -46 : 46)
            const cv = v1 - 16
            const d = length(vec2(cu, cv))

            if (length(vec2(cu - 3, cv + 5)) < 40) {
              paint(7, 0.2)
            }

            if (d < 39) {
              paint(12, 0.8)
            }
          }

          if (abs(v1 + 22) < 1.2 && abs(u) < 46) {
            paint(37, 0.2)
          }

          if (abs(u) < 9 && abs(v1 + 23) < 7) {
            paint(abs(u) > 7 || abs(v1 + 23) > 5 ? 11 : v1 + 23 > 2 ? 15 : 13, 0.2)
          }

          for (let n = 0; n < 3; n++) {
            const d = length(vec2(u + 74 - n * 20, v1 + 47))

            if (d < 8) {
              paint(d > 6.4 ? (u + 74 - n * 20 < 0 ? 14 : 12) : 17, d > 6.4 ? 0.2 : 0.7)
            }
          }
          const slot = rbox(u - 46, v1 + 47, 40, 7, 7)

          if (slot < 0) {
            paint(slot > -2 ? (v1 + 47 > 0 ? 15 : 12) : abs(v1 + 47) < 1.4 ? 36 : v1 + 47 > 0 ? 14 : 13, 0.2)
          }
        } else {
          // віконця годинника
          const clock = rbox(u, v1 - 32, 56, 21, 6)

          if (clock < 0) {
            paint(clock > -2.4 ? (v1 - 32 + u * 0.3 > 0 ? 12 : 15) : clock > -4 ? 36 : 36, clock > -4 ? 0.2 : 1)
          }

          for (let n = 0; n < 2; n++) {
            const d = length(vec2(abs(u) - 77, v1 - 41 + n * 20))

            if (d < 7) {
              paint(d > 5.4 ? 13 : n < 0.5 ? 17 : 23, d > 5.4 ? 0.2 : 0.7)
            }
          }

          // три циферблати: п'ять годин, тиждень, пам'ять розмови
          for (let n = 0; n < 3; n++) {
            const cu = u + 60 - n * 60
            const cv = v1 + 28
            const d = length(vec2(cu, cv))

            if (d < 28) {
              const turn = atan(cu, cv + 6)
              const far = length(vec2(cu, cv + 6))
              const isTick = far > 19 && far < 24 && abs(turn) < 1.95 && abs(mod(turn + 2.2, 0.4) - 0.2) * far < 0.75

              paint(d > 25.5 ? (cu * 0.6 - cv > 6 ? 12 : 15) : d > 24 ? 11 : far > 21 && far < 24 && turn > 1.2 && turn < 1.9 ? 18 : isTick ? 36 : d > 22 && cv > 0 ? 4 : 5, d > 24 ? 0.2 : 0.9)
            }
          }
        }
      }
    }

    // ---------- прилад посередині ----------
    if (R > 24) {
      const wide = isLeft ? R : min(90, R + 26)
      const d = isLeft ? length(vec2(u, v2)) - R : rbox(u, v2, wide, R, 16)

      // ручки по боках круглого екрана
      if (isLeft && R > 40) {
        const cu = abs(u) - 86
        const cv = abs(v2) - R * 0.62
        const w = length(vec2(cu, cv))
        const turn = atan(cu, cv)

        if (w < 10) {
          paint(w > 8.4 ? 11 : w > 6 && mod(turn * 3.2, 1) < 0.4 ? 11 : abs(cu * 0.8 - cv * (u > 0 ? 0.5 : -0.7)) < 1 && cv > 0 ? 5 : clamp(12 + floor((cv - cu) * 0.09 + 0.7), 11, 13), 0.2)
        }
      }

      if (d < 9) {
        const isLight = (u - v2 * 1.3) / R > 0

        if (d > 7.5) {
          paint(isLight ? 5 : 1, 0.2)
        } else if (d > 2) {
          paint(d > 5.5 ? (isLight ? 12 : 15) : d > 4 ? 14 : d > 3 ? 13 : 11, 0.2)
        } else {
          paint(d > 0 ? 36 : isLeft ? (d > -4 ? 20 : 21) : d > -4 ? 31 : 32, d > 0 ? 0.2 : isLeft ? 0.5 : 0.6)
        }
      }

      const tag = floor(v2 + R + 5)

      if (tag > 0 && tag < 12 && abs(u) < 36 && R > 52) {
        paint(36, 0.32)
      }
    }

    // ---------- нижня ніша: лічильники, ліміти, стан Claude ----------
    const d = rbox(u, v3, 97, 84, 17)

    if (d < 5) {
      const isLight = u * 0.4 + v3 < 0

      if (d > 3.5) {
        paint(isLight ? 5 : 1, 0.2)
      } else if (d > 0) {
        paint(isLight ? (d > 1.6 ? 15 : 14) : d > 1.6 ? 13 : 12, 0.2)
      } else if (d > -2) {
        paint(6, 0.2)
      } else {
        paint(clamp(floor(8.6 - smoothstep(-20, 0, d) * mix(0.3, 1.4, smoothstep(-40, 40, v3)) - v3 * 0.005 + (noise(u / 30, v3 / 24, 14) - 0.5) * 0.7 + di * 0.8), 7, 9), 0.4)

        // віконце в хромованій рамці, за ним барабани з цифрами
        const pane = (cu: number, cv: number, w: number, h: number) => {
          const e = rbox(u - cu, v3 - cv, w, h, 3)

          if (e < 0) {
            paint(e > -1.6 ? (v3 - cv + (u - cu) * 0.3 > 0 ? 12 : 15) : 36, 0.4)
          }
        }
        const drum = (cu: number, cv: number, w: number, h: number) => {
          const far = abs(v3 - cv)

          if (abs(u - cu) < w && far < h) {
            paint(far > h - 1.5 ? 1 : far > h - 3.5 ? 3 : 5, 0.4)
          }
        }
        // кремова табличка з назвою
        const plate = rbox(u, v3 - 68, 40, 7.5, 3)

        if (plate < 0) {
          paint(plate > -1.2 ? (v3 > 68 ? 5 : 0) : abs(abs(u) - 35) < 1.2 && abs(v3 - 68) < 1.2 ? 1 : 4, 0.4)
        }

        if (isLeft) {
          // три лічильники
          pane(-60, 42, 31, 12)
          pane(1, 42, 22.5, 12)
          pane(62, 42, 29.5, 12)

          for (let n = 0; n < 4; n++) {
            drum(-60 + n * 13 + (n < 1.5 ? -21 : -18), 42, 6.2, 9.5)
            drum(62.5 - 19.5 + n * 13, 42, 6.2, 9.5)

            if (n < 2.5) {
              drum(n * 13 - 12, 42, 6.2, 9.5)
            }
          }

          // риска обабіч слова «ліміти»
          if (abs(v3 - 7) < 1 && abs(u) > 27 && abs(u) < 89) {
            paint(v3 > 7 ? 6 : 10, 0.4)
          }

          // дві шкали з повзунком, поруч відсотки й час до оновлення
          for (let n = 0; n < 2; n++) {
            const cv = -28 - n * 37
            const s = v3 - cv
            pane(-28, cv, 61.5, 10.5)
            pane(58, cv, 22.5, 10.5)
            pane(71, cv + 18, 17.5, 6.5)

            for (let k = 0; k < 3; k++) {
              drum(45 + k * 13, cv, 6.2, 8.5)
            }

            if (abs(u - 71) < 15.5 && abs(s - 18) < 4.9) {
              paint(5, 0.4)
            }

            if (abs(u + 28) < 59.6 && abs(s) < 8.6) {
              const at = u + 83
              const isMark = mod(at + 0.5, 11) < 1 && at > -1 && at < 111
              const isLong = mod(at + 0.5, 55) < 1
              paint(s > 6.8 ? 3 : isMark && s > (isLong ? -4 : 0) ? 36 : at > 87.5 && at < 110.5 && s < -2.5 && s > -6 ? 18 : s < -7 ? 4 : 5, 0.4)
            }
          }
        } else {
          // дві клавіші з підсвіткою
          for (let n = 0; n < 2; n++) {
            const e = rbox(u + 45 - n * 90, v3 - 46, 42, 10.5, 4)

            if (e < 0) {
              paint(e > -1.6 ? (v3 > 46 ? 12 : 15) : e > -3 ? 36 : 11, 0.4)
            }
          }
          // циферблат фокусу
          const cu = u + 71
          const cv = v3 - 14
          const f = length(vec2(cu, cv))

          if (f < 20) {
            const turn = atan(cu, cv)
            paint(f > 18 ? (cu * 0.6 - cv > 5 ? 12 : 15) : f > 17 ? 11 : f > 13.5 && abs(mod(turn + 0.2618, 0.5236) - 0.2618) * f < 0.7 ? 36 : f > 15.5 && cv > 0 ? 4 : 5, 0.4)
          }
          pane(-27, 6, 21, 7)
          pane(72, 22, 16.5, 8.5)

          if (abs(u + 27) < 19 && abs(v3 - 6) < 5) {
            paint(5, 0.4)
          }

          for (let k = 0; k < 3; k++) {
            drum(62 + k * 10, 22, 4.7, 6.7)
          }

          // сім лампочок для справ
          for (let k = 0; k < 7; k++) {
            const e = length(vec2(u - 7 - k * 12.5, v3 - 3))

            if (e < 6) {
              paint(e > 4.6 ? (u - 7 - k * 12.5 < 0 ? 14 : 12) : 11, 0.4)
            }
          }

          // щілина принтера й аркуш із неї: на ньому мод друкує справи й журнал
          if (abs(u) < 87 && v3 < -13 && v3 > -74) {
            const edge = 87 - abs(u)
            paint(edge < 1 ? 30 : edge < 4 ? 29 : edge < 5 ? 28 : v3 > -16 ? 38 : v3 > -17.5 ? 26 : v3 < -73 ? 26 : 27, v3 > -36 && edge > 5 ? 0.4 : 0.2)
          } else if (abs(u) < 88 && v3 <= -74 && v3 > -76) {
            paint(6, 0.2)
          }
          const slot = rbox(u, v3 + 10, 91, 3.6, 3.6)

          if (slot < 0) {
            paint(abs(v3 + 10.5) < 1 ? 36 : v3 > -9 ? 15 : v3 > -10 ? 14 : 12, 0.4)
          }
        }
      }
    }

    return vec4(c, kind)
  }

  // ---------- сусідні шафи: на широкому вікні ----------
  const n = floor((o - 214) / 92)
  const q = o - 214 - n * 92
  const w = q - 46
  const isOdd = mod(n, 2) > 0.5

  if (q < 3) {
    paint(q < 1 ? 36 : q < 2 ? 0 : 5, 0.2)

    return vec4(c, kind)
  }
  // шухляда з круглою ручкою
  const drawer = rbox(w, y - 62, 37, 50, 8)

  if (abs(drawer) < 1) {
    paint(0, 0.2)
  } else if (drawer > -2.4 && drawer < 0) {
    paint(5, 0.2)
  }
  const knob = length(vec2(w, y - 62))

  if (knob < 11) {
    paint(knob > 9.5 ? 1 : knob > 8 ? 0 : clamp(floor(4.4 + (y - 62 - w) * 0.1), 3, 5), 0.2)
  }
  // решітка або поле кнопок
  const from = 128
  const to = H - 196
  const gridY = y - from

  if (gridY > 0 && gridY < floor((to - from) / 14) * 14 && abs(w) < 36) {
    if (isOdd) {
      const s = mod(gridY, 9)

      if (s < 4.5) {
        paint(s < 1 ? 5 : s < 3.6 ? 36 : 0, 0.2)
      }
    } else {
      const bu = mod(w + 36, 14.4) - 7.2
      const bv = mod(gridY, 14) - 7
      const one = rbox(bu, bv, 5, 5, 2)

      if (one < 0) {
        const pick = hash(floor((w + 36) / 14.4) + n * 9, floor(gridY / 14), 31)
        paint(one > -1.2 ? 0 : pick < 0.1 ? 17 : pick < 0.18 ? 33 : pick < 0.42 ? 8 : bv > 2 ? 5 : 4, one < -1.2 && pick < 0.18 ? 0.7 : 0.2)
      }
    }
  }
  // висока помаранчева ніша з вертикальною стрічкою
  const tall = rbox(w, y - (H - 106), 34, 76, 14)

  if (tall < 4) {
    paint(tall > 2 ? (w - y * 0.01 > 0 ? 15 : 13) : tall > 0 ? 12 : tall > -2 ? 6 : clamp(floor(8.4 + di * 0.8 - (y - H + 106) * 0.006), 7, 9), 0.2)
    const up = abs(y - (H - 106)) - 38
    const reel = length(vec2(w, up))

    if (reel < 26) {
      paint(reel > 24 ? 11 : reel > 21 ? 14 : reel > 11 ? (mod(reel, 3) < 1 ? 11 : 37) : reel > 9 ? 11 : reel < 3 ? 15 : 13, 0.2)
    }
  }

  return vec4(c, kind)
})

// Перший рядок ловить числа мода: поки вони пливуть до нового значення, показання лишаються старі.
// Другий рядок рухає стрілки й котушки: вони доганяють показання плавно, без стрибків.
const raw = (i: number): number =>
  i < 3.5 ? (i < 1.5 ? (i < 0.5 ? told.a : told.b) : i < 2.5 ? told.c : told.d) : i < 5.5 ? (i < 4.5 ? told.e : told.f) : i < 6.5 ? told.g : told.h

const spin: Buffer = buffer({ size: [8, 2], float: 32 }, p => {
  const i = p.cell.x
  const was = spin.at(p.cell)
  const isNew = was.w < 0.5 || still > 0.5
  const step = min(dt, 0.1)

  if (p.cell.y < 1) {
    const now = raw(floor(i))
    const calm = isNew ? 1 : abs(now - was.x) < 0.02 ? was.z + step : 0

    return vec4(now, calm > 0.1 ? floor(now + 0.5) : was.y, min(calm, 9), 1)
  }
  const got = (k: number): number => (isNew ? floor(raw(k) + 0.5) : spin.at(vec2(k, 0)).y)

  if (i >= 7) {
    // час на карті орбіт: поки Claude працює, супутники поспішають
    return vec4(isNew ? 20 : was.x + step * (1 + spin.at(vec2(5, 1)).x * 1.8), 0, 0, 1)
  }

  if (i >= 6) {
    // зсув середини чату від середини вікна. Ширину своєї панелі праворуч мод врахував сам.
    // Якщо ж бракує понад 340 точок, це чужа панель праворуч: бокове меню таким широким не буває
    const seat = mod(got(0), 2) + 2 * mod(got(4), 2) + 4 * mod(got(7), 2) + 8 * mod(got(6), 2) + 16 * mod(got(5), 5)
    const calm = min(min(spin.at(vec2(0, 0)).z, spin.at(vec2(4, 0)).z), min(spin.at(vec2(7, 0)).z, min(spin.at(vec2(6, 0)).z, spin.at(vec2(5, 0)).z)))
    const free = mod(size.x / 2 - seat * 8 + 300, 632) - 300
    const goal = seat > 78.5 || abs(free) < 10 ? 0 : free < 170 ? free : -free
    const next = isNew || calm > 0.15 ? goal : was.x

    return vec4(next, abs(next - was.x) > 0.5 ? 0 : min(was.y + step, 9), 0, 1)
  }

  if (i >= 4 && i < 5) {
    return vec4(isNew ? 0.5 : mod(was.x + step * (0.35 + spin.at(vec2(5, 1)).x * 1.5), 6.28318), 0, 0, 1)
  }
  const goal = i < 1 ? mod(got(2), 101) : i < 2 ? mod(got(3), 101) : i < 3 ? mod(floor(got(4) / 2), 51) * 2 : i < 4 ? floor(got(4) / 102) / 9 : mod(floor(got(0) / 120), 2)

  return vec4(isNew ? goal : was.x + (goal - was.x) * min(1, step * 3), 0, 0, 1)
})

// Показання: номер числа мода; і плавні: 0 п'ять годин, 1 тиждень, 2 розмова, 3 фокус, 4 кут котушок, 5 чи працює, 6 зсув чату, 7 час на орбітах.
const held = (i: number): number => floor(spin.at(vec2(i, 0)).y + 0.5)
const soft = (i: number): number => spin.at(vec2(i, 1)).x

const live: Buffer = buffer({ scale: 0.6, filter: 'nearest' }, p => {
  const W = live.size.x
  const H = live.size.y
  const y = p.cell.y
  const edges = column(W)
  const k = clamp((p.cell.x - edges.x) / max(edges.y - edges.x, 1), 0, 1)
  const x = floor(p.cell.x - mix(edges.x + HALF, edges.y - HALF, k))
  const isLeft = x < 0
  const u = isLeft ? x + HALF + MID : x - HALF - MID
  const pic = art.at(vec2(x + floor(art.size.x / 2), y))
  const di = dither(x, y) - 0.5
  let c = pic.rgb

  if (pic.a < 0.28) {
    return vec4(c, 1)
  }
  // Барабани, написи й лампочки міняються рідко: їх досить перемалювати дванадцять разів на секунду.
  const was = live.at(p.cell)

  if ((pic.a < 0.45 || pic.a > 0.97) && was.a > 0.5 && still < 0.5 && spin.at(vec2(6, 1)).y > 0.3 && floor(time * 12) - floor((time - dt) * 12) < 0.5) {
    return was
  }
  const v1 = y - topY(H)
  const v2 = y - midY(H)
  const R = midR(H)
  const busy = soft(5)
  const lang = mod(floor(held(0) / 240), 2)

  // напис номер k; v від нижнього рядка, у посередині або край, від якого він стоїть
  const says = (k: number, at: number, v: number): boolean => v >= 0 && v < 7 && at >= 0 && at < 128 && words.at(vec2(at, (k * 2 + lang) * 8 + v)).x > 0.5
  const digit = (d: number, at: number, v: number, s: number): boolean => {
    const cu = floor(at / s)
    const cv = floor(v / s)

    return d >= 0 && cu >= 0 && cu < 5 && says(0, cu + d * 6, cv)
  }

  if (pic.a < 0.36) {
    if (says(isLeft ? 16 : 17, u + 64, floor(v2 + R + 5) - 3)) {
      c = col(5)
    }

    return vec4(c, 1)
  }

  if (pic.a < 0.45) {
    // номер фарби напису чи цифри; -1 — лишається намальоване тло
    const panel = (): number => {
      let tone = -1
      const v3 = y - BAY

      // назва пульта
      if (v3 > 60) {
        if (says(isLeft ? 1 : 8, u + 64, v3 - 65)) {
          tone = 36
        }

        return tone
      }

      if (isLeft) {
        if (v3 > 15) {
          // лічильники: робота, запити, токени
          const n = clamp(floor((u + 91) / 60.5), 0, 2)
          const cu = u + 60 - n * 61

          if (says(n + 2, cu + 64, v3 - 19)) {
            tone = 5
          }
          const worked = floor(held(5) / 5) * 5
          const asked = floor(held(6) / 2)
          const packed = floor(held(7) / 2) + 200
          const many = mod(packed, 100)
          const size3 = floor(packed / 100)
          const third = mod(size3 + 2, 3)
          // третина порядку: 0 — «2.4К», 1 — «24К», 2 — «240К»
          const isPoint = size3 > 0.5 && third < 0.5
          const seat = floor((cu + (n < 0.5 ? (cu < 0 ? 27.5 : 24.5) : n < 1.5 ? 19.5 : 25.5)) / 13)
          const mid = seat * 13 - (n < 0.5 ? (seat < 1.5 ? 21 : 18) : n < 1.5 ? 13 : 19)
          const hours = floor(worked / 60)
          const rest = mod(worked, 60)
          const isBig = size3 > 0.5 && third > 1.5
          const d = n < 0.5
            ? seat < 0.5 ? (hours < 10 ? -1 : floor(hours / 10)) : seat < 1.5 ? mod(hours, 10) : seat < 2.5 ? floor(rest / 10) : mod(rest, 10)
            : n < 1.5
              ? seat < 0.5 ? floor(asked / 100) : seat < 1.5 ? mod(floor(asked / 10), 10) : mod(asked, 10)
              : seat > 2.5
                ? size3 < 0.5 ? -1 : 10 + floor((size3 - 1) / 3)
                : isBig
                  ? seat < 0.5 ? floor(many / 10) : seat < 1.5 ? mod(many, 10) : 0
                  : seat < 0.5 ? -1 : seat < 1.5 ? (many < 10 && !isPoint ? -1 : floor(many / 10)) : mod(many, 10)
          const isSeat = seat >= 0 && seat < (n < 0.5 || n > 1.5 ? 4 : 3)

          if (isSeat && digit(d, cu - mid + 5, v3 - 35, 2)) {
            tone = n > 1.5 && seat > 2.5 ? 8 : 36
          } else if (n < 0.5 && abs(cu) < 1.2 && (abs(v3 - 45) < 1.2 || abs(v3 - 39) < 1.2) || n > 1.5 && isPoint && abs(cu - 0.5) < 1.6 && abs(v3 - 35.5) < 1.6) {
            tone = n < 0.5 ? 34 : 18
          }

          return tone
        }

        if (v3 > 2) {
          return says(5, u + 64, v3 - 4) ? 5 : -1
        }
        // ліміти: повзунок, відсотки й час до оновлення
        const n = v3 > -39.5 ? 0 : 1
        const cv = -28 - n * 37
        const v = v3 - cv
        const kept = held(2 + n)
        const away = floor(kept / 101)
        const isKnown = away < 9.5
        const share = isKnown ? mod(kept, 101) : 0

        if (v > 11) {
          if (says(6 + n, u + 88, v - 15)) {
            tone = 5
          } else if (says(18, u + 80, v - 15) && u < 48) {
            tone = 4
          } else if (!isKnown) {
            return u > 62 && u < 74 && abs(v - 18) < 0.6 ? 37 : tone
          } else if (away > 0.5 ? digit(away, u - 58, v - 15, 1) : digit(14, u - 56, v - 15, 1) || digit(1, u - 61, v - 15, 1)) {
            tone = 18
          } else if (says(19 + n, u - 67, v - 15)) {
            tone = 36
          }

          return tone
        }
        const at = u + 83 - soft(n) * 1.1

        if (abs(u + 28) < 59.6 && abs(v) < 8.6) {
          if (abs(at) < 1.6) {
            tone = 18
          } else if (at > 0 && at < 3.6) {
            c = vec3(c * 0.72)
          }
        }
        const seat = floor((u - 38.5) / 13)
        const d = seat < 0.5 ? (share < 100 ? -1 : 1) : seat < 1.5 ? (share < 10 ? -1 : mod(floor(share / 10), 10)) : mod(share, 10)

        if (isKnown && seat >= 0 && seat < 3 && digit(d, u - 40 - seat * 13, v + 7, 2)) {
          tone = share > 79.5 ? 18 : 36
        } else if (says(24, u - 85 + 64, v + 3)) {
          tone = 5
        }

        return tone
      }

      if (v3 > 34) {
        // клавіша, що світиться: бурштинова — працює, зелена — чекає
        const isWait = u > 0
        const cu = u + 45 - (isWait ? 90 : 0)
        const glow = isWait ? 1 - busy : busy * (0.9 + 0.1 * sin(time * 2))
        const e = rbox(cu, v3 - 46, 42, 10.5, 4)

        if (e < -3) {
          const warm = smoothstep(46, 6, length(vec2(cu, (v3 - 46) * 2.4)))
          const isInk = says(isWait ? 10 : 9, cu + 64, v3 - 43)
          const dark = col(isInk ? (isWait ? 23 : 33) : isWait ? 22 : 32)
          const light = isInk ? col(isWait ? 20 : 6) : mix(col(isWait ? 23 : 10), col(isWait ? 24 : 34), 0.35 + warm * 0.65)
          c = mix(dark, light, isInk ? glow : floor(glow * 6 + di + 0.5) / 6)
        }

        return tone
      }

      if (v3 < -5) {
        // друкарська каретка: поки Claude пише, бігає вздовж щілини й лишає рядок знаків, а папір сунеться вниз
        const beat = time / 1.6
        const line = floor(beat)
        const at = busy > 0.5 ? floor((-78 + min(1, (beat - line) * 1.2) * 156) / 4) * 4 : -78

        if (v3 > -14) {
          const e = rbox(u - at, v3 + 9, 8, 4.4, 2)

          if (e < 0) {
            tone = e > -1 ? 6 : abs(u - at) < 1.5 ? (busy > 0.5 ? 34 : 31) : v3 > -7.5 ? 10 : 8
          }

          return tone
        }
        const row = floor((-17 - v3) / 6)

        if (busy > 0.5 && row >= 0 && row < 3 && abs(u) < 78 && mod(-17 - v3, 6) < 2 && (row > 0.5 || u < at - 4)) {
          const word = hash(floor((u + 78) / 3), line - row, 71)
          tone = word > 0.24 && u < 20 + 58 * hash(line - row, 3, 72) && mod(u + 78, 3) < 2 ? (row < 0.5 ? 17 : 1) : tone
        }

        return tone
      }
      const kept = held(0)
      const pair = floor(held(1) / 24)
      const total = floor((sqrt(8 * pair + 1.5) - 1) / 2)
      const done = pair - total * (total + 1) / 2

      if (u < 0) {
        // фокус: скільки лишилося, дугою і стрілкою
        const cu = u + 71
        const cv = v3 - 14
        const f = length(vec2(cu, cv))
        const left = soft(3)
        const isOn = held(4) > 101.5
        const isRest = kept > 479.5
        const turn = left * 6.28318
        const here = mod(atan(cu, cv), 6.28318)

        if (f < 12.5 && f > 8.5 && here < turn && isOn) {
          tone = isRest ? 23 : 9
        }
        const ahead = cu * sin(turn) + cv * cos(turn)
        const side = abs(cu * cos(turn) - cv * sin(turn))

        if (ahead > -4 && ahead < 14 && side < 1.3 || f < 2.8) {
          tone = f < 2.8 ? 36 : 18
        } else if (says(11, u + 47, v3 - 19)) {
          tone = 5
        } else if (says(isOn ? (isRest ? 23 : 22) : 21, u + 27 + 64, v3 - 3)) {
          tone = isOn ? 8 : 37
        }

        return tone
      }

      // справи: зелені зроблено, бурштинові чекають
      if (says(12, u - 2, v3 - 19)) {
        tone = 5
      } else if (digit(done, u - 60, v3 - 19, 1) || digit(13, u - 70, v3 - 19, 1) || digit(total, u - 80, v3 - 19, 1)) {
        tone = 36
      }
      const k = floor((u - 0.75) / 12.5)
      const e = length(vec2(u - 7 - k * 12.5, v3 - 3))

      if (k >= 0 && k < 7 && e < 4.6 && k < total) {
        tone = (k < done ? 24 : 34) + (e < 2.4 ? 1 : 0) - (e > 3.4 ? 1 : 0)
      } else if (k >= 0 && k < 7 && length(vec2(u - 5.5 - k * 12.5, v3 - 4.5)) < 1.2) {
        tone = 12
      }

      return tone
    }
    const ink = panel()

    return vec4(ink < 0 ? c : col(ink), 1)
  }

  if (pic.a < 0.55) {
    // самописець: сітка й жива крива
    const span = max(R, 1)
    const step = span / 5
    const near = u / span

    if (abs(mod(u + step / 2, step) - step / 2) < 0.5 || abs(mod(v2 + step / 2, step) - step / 2) < 0.5) {
      c = col(22)
    }
    const calm = max(0, 1 - near * near * 1.1)
    const wave = (at: number): number =>
      (sin(at * 5.4 - time * 1.5) * 0.3 + sin(at * 13 + time * 1.1) * (0.05 + 0.14 * busy) + sin(at * 31 - time * 2.6) * 0.09 * busy) * sqrt(calm)
    const mine = wave(near)
    const slope = abs(wave(near + 1 / span) - mine) * span
    const off = abs(v2 - mine * span) / sqrt(1 + slope * slope)

    if (off < 1) {
      c = col(25)
    } else if (off < 2.2) {
      c = col(24)
    } else {
      c = mix(c, col(23), max(0, floor(smoothstep(11, 2, off) * 4 + di + 0.5) / 4) * 0.7)
    }
    // друга, тьмяніша крива
    const echo = sin(near * 4 + time * 0.7) * 0.42 * sqrt(calm)

    if (abs(v2 - echo * span) < 0.8 && mod(x, 4) < 2) {
      c = col(23)
    }

    return vec4(c, 1)
  }

  if (pic.a < 0.65) {
    // карта орбіт: планета, кола й супутники
    const wide = min(90, R + 26)
    const d = length(vec2(u, v2))

    if (hash(u, v2, 51) > 0.992) {
      c = col(33)
    }

    for (let n = 0; n < 3; n++) {
      const a = (0.42 + n * 0.23) * wide
      const b = a * (0.42 + n * 0.05) * min(1, R / 62)
      const e = length(vec2(u / a, v2 / b))
      const isFront = v2 < 0 || d > R * 0.3

      if (abs(e - 1) * b < 0.8 && isFront && mod(floor(atan(u / a, v2 / b) * 14 + 100), 2) < 0.5 + n) {
        c = col(33)
      }
      const turn = soft(7) * (0.5 - n * 0.13) + n * 2.2
      const su = u - sin(turn) * a
      const sv = v2 - cos(turn) * b
      const far = max(abs(su), abs(sv))

      if (far < 2.4 && (cos(turn) < 0 || d > R * 0.3)) {
        c = col(far < 1.4 ? 35 : 34)
      } else if (n < 0.5 && abs(far - 6) < 0.6 && min(abs(su), abs(sv)) > 3) {
        c = col(34)
      }
    }

    if (d < R * 0.3) {
      // планета повільно обертається: смуги хмар
      const ball = sqrt(max(0, 1 - d * d / (R * R * 0.09)))
      const band = noise((u + soft(7) * 1.2) / 9, v2 / 3, 52)
      const light = (-u * 0.5 + v2 * 0.6) / (R * 0.3) * 0.7 + ball * 0.7 + (band - 0.5) * 0.7
      c = col(clamp(floor(32.6 + light * 1.7 + di * 0.8), 32, 35))
    }
    // промінь повзе згори вниз
    const sweep = mod(v2 + soft(7) * 9, R * 2 + 60)

    if (sweep < 14) {
      c = vec3(c + vec3(0.12, 0.065, 0.015) * (1 - sweep / 14))
    }

    return vec4(min(c, vec3(1)), 1)
  }

  if (pic.a < 0.75) {
    // лампочки: спокійно розгораються, перша — коли Claude працює
    const isPult = isLeft ? x + HALF > -214 : x - HALF < 214
    const seat = isPult ? isLeft ? floor((u + 84) / 20) : u > 0 ? floor((v1 - 31) / 20) + 20 : floor((v1 - 31) / 20) + 26 : floor(x / 14.4) + floor(y / 14) * 7
    const slow = 0.5 + 0.5 * sin(time * (0.5 + hash(seat, 1, 61) * 0.9) + seat * 1.7)
    const on = isPult && isLeft
      ? (seat < 0.5 ? 0.15 + busy * (0.55 + 0.3 * sin(time * 2.4)) : seat < 1.5 ? smoothstep(60, 90, soft(0)) * 0.8 + 0.12 : 0.55)
      : slow * 0.6 + 0.1
    const cu = isPult && isLeft ? u + 74 - floor(seat + 0.5) * 20 : 9
    const shine = isPult && isLeft && length(vec2(cu + 2, v1 + 45)) < 1.8 ? 0.35 : 0
    c = vec3(min(vec3(1), c + vec3(0.75, 0.32, 0.2) * (floor(on * 5 + di + 0.5) / 5) + vec3(shine)))

    return vec4(c, 1)
  }

  if (pic.a < 0.85) {
    // котушки з плівкою
    const isFar = u > 0
    const cu = u - (isFar ? 46 : -46)
    const cv = v1 - 16
    const d = length(vec2(cu, cv))
    const at = soft(4) + (isFar ? 0.7 : 0)
    const turn = mod(atan(cu, cv) - at, 2.09439) - 1.0472
    const sheen = cos((atan(cu, cv) - 0.6) * 2) * 0.9
    c = col(d > 37 ? 11 : d > 35.5 ? 15 : clamp(floor(13.4 + sheen + di * 0.7), 12, 14))

    if (d > 13 && d < 31 && abs(turn) * d < 5.2) {
      // крізь проріз видно намотану плівку
      c = col(abs(turn) * d > 4 || d < 14.3 || d > 29.7 ? 11 : mod(d, 3) < 1.2 ? 36 : 37)
    } else if (d < 9) {
      c = col(d > 7.6 ? 11 : d < 3 ? 36 : abs(turn) < 0.35 && d > 4 ? 12 : 15)
    }

    return vec4(c, 1)
  }

  if (pic.a < 0.95) {
    // стрілки: скільки вже витрачено
    const n = floor((u + 90) / 60)
    const share = clamp(soft(n) / 100, 0, 1)
    const cu = u + 60 - n * 60
    const cv = v1 + 34
    const turn = (share - 0.5) * 3.6 + sin(time * 5 + n * 2) * 0.012 * (1 + busy)
    const ahead = cu * sin(turn) + cv * cos(turn)
    const side = abs(cu * cos(turn) - cv * sin(turn))

    if (ahead > -5 && ahead < 20 && side < 1.5 - ahead * 0.03 || length(vec2(cu, cv)) < 3.4) {
      c = col(length(vec2(cu, cv)) < 3.4 ? 36 : 18)
    } else if (says(13 + n, cu + 64, v1 + 46)) {
      c = col(37)
    }

    return vec4(c, 1)
  }
  // годинник: чотири барабани з цифрами
  const v = v1 - 32
  const h = mod(held(1), 24)
  const m = mod(floor(held(0) / 2), 60)
  const seat = u < -26 ? 0 : u < -2 ? 1 : u < 26 ? 2 : 3
  const mid = seat < 0.5 ? -38 : seat < 1.5 ? -15 : seat < 2.5 ? 15 : 38
  const figure = seat < 0.5 ? floor(h / 10) : seat < 1.5 ? mod(h, 10) : seat < 2.5 ? floor(m / 10) : mod(m, 10)
  const drum = rbox(u - mid, v, 10.5, 15, 2)

  if (drum < 0) {
    c = col(abs(v) > 13 ? 1 : abs(v) > 10.5 ? 3 : abs(v) < 0.5 ? 3 : 5)

    if (lit(figure, floor((u - mid + 7.5) / 5), floor((v + 10) / 4))) {
      c = col(36)
    }
  } else if (abs(u) < 2 && (abs(v - 5) < 2 || abs(v + 5) < 2)) {
    c = mix(col(33), col(34), 0.5 + 0.5 * sin(time * 3.1416))
  }

  return vec4(c, 1)
})

const show = picture(p => live.at(vec2(floor(p.uv.x * live.size.x), floor(p.uv.y * live.size.y))))

export default shader({ fps: 60, passes: [paints, art, words, spin, live, show] })
