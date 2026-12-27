// Власний піксельний шрифт: рядки літери зверху вниз, по п'ять клітинок у рядку.
const ROWS: Record<string, string> = {
  А: '0e11111f111111', Б: '1f10101e11111e', В: '1e11111e11111e', Г: '1f101010101010', Ґ: '011f1010101010', Д: '060a0a0a0a0a1f11',
  Е: '1f10101e10101f', Є: '0e11101c10110e', Ж: '15150e040e1515', З: '0e11010601110e', И: '11111315191111', І: '07020202020207',
  Ї: '05000702020207', Й: '0a041113151911', К: '11121418141211', Л: '07090909090911', М: '111b1515111111', Н: '1111111f111111',
  О: '0e11111111110e', П: '1f111111111111', Р: '1e11111e101010', С: '0e11101010110e', Т: '1f040404040404', У: '1111110f01110e',
  Ф: '040e1515150e04', Х: '11110a040a1111', Ц: '1212121212121f01', Ч: '1111110f010101', Ш: '1515151515151f', Щ: '1515151515151f01',
  Ь: '1010101e11111e', Ю: '1215151d151512', Я: '0f11110f050911', Ы: '1111111d15151d', Э: '0e11010701110e', Ъ: '1808080e09090e', Ё: '0a001f101e101f',
  D: '1c12111111121c', F: '1f10101e101010', G: '0e11101711110f', J: '0702020202120c', L: '1010101010101f', N: '11111915131111',
  Q: '0e11111115120d', R: '1e11111e141211', S: '0f10100e01011e', U: '1111111111110e', V: '11111111110a04', W: '1111111515150a',
  Y: '1111110a040404', Z: '1f01020408101f', I: '07020202020207',
  0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202', 5: '1f101e0101110e',
  6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c',
  '.': '00000000000303', ',': '0000000000030102', ':': '00030300030300', '-': '0000000e000000', '—': '0000001f000000', '%': '18190204081303',
  '/': '00010204081000', '(': '01020404040201', ')': '04020101010204', '!': '01010101010001', '?': '0e110102040004', '\'': '030102', '’': '030102',
  '+': '0004041f040400', '×': '0000110a040a11',  '·': '00000003030000', '«': '00050a140a0500', '»': '00140a050a1400', '…': '00000000000015',
}
const SAME = 'AАBВCСEЕHНKКMМOОPРTТXХ'

for (let i = 0; i < SAME.length; i += 2) {
  ROWS[SAME[i]!] = ROWS[SAME[i + 1]!]!
}

// Риска вздовж рядка або стовпчика клітинок, у половинках клітинки.
type Stroke = { x: number; y: number; long: number; isDown: boolean }
type Glyph = { strokes: Stroke[]; width: number }

const made = new Map<string, Glyph>()

// Найдовші риски першими: так напис коротший, а літера та сама.
const strokesOf = (rows: number[], first: number, last: number): Stroke[] => {
  const isLit = (x: number, y: number) => x <= last && y < rows.length && (rows[y]! & (16 >> x)) !== 0
  const left = new Set<string>()
  rows.forEach((_, y) => {
    for (let x = first; x <= last; x += 1) {
      if (isLit(x, y)) {
        left.add(`${x} ${y}`)
      }
    }
  })
  const out: Stroke[] = []

  while (left.size > 0) {
    let best = { x: 0, y: 0, cells: 0, fresh: 0, isDown: false }

    for (const spot of left) {
      const [x, y] = spot.split(' ').map(Number) as [number, number]

      for (const isDown of [false, true]) {
        let cells = 0
        let fresh = 0

        while (isDown ? isLit(x, y + cells) : isLit(x + cells, y)) {
          fresh += left.has(isDown ? `${x} ${y + cells}` : `${x + cells} ${y}`) ? 1 : 0
          cells += 1
        }

        if (fresh > best.fresh) {
          best = { x, y, cells, fresh, isDown }
        }
      }
    }

    for (let i = 0; i < best.cells; i += 1) {
      left.delete(best.isDown ? `${best.x} ${best.y + i}` : `${best.x + i} ${best.y}`)
    }
    out.push({ x: (best.x - first) * 2 + (best.isDown ? 1 : 0), y: best.y * 2 + (best.isDown ? 0 : 1), long: best.cells * 2, isDown: best.isDown })
  }

  return out
}

const glyph = (char: string): Glyph | undefined => {
  const source = ROWS[char]

  if (source === undefined) {
    return undefined
  }
  const held = made.get(char)

  if (held) {
    return held
  }
  const rows = (source.match(/../g) ?? []).map(one => parseInt(one, 16))
  const all = rows.reduce((sum, row) => sum | row, 0)
  // Цифри завжди однакової ширини, щоб числа не стрибали.
  const isDigit = char >= '0' && char <= '9'
  const first = isDigit ? 0 : [16, 8, 4, 2, 1].findIndex(bit => all & bit)
  const last = isDigit ? 4 : 4 - [1, 2, 4, 8, 16].findIndex(bit => all & bit)
  const one = { strokes: strokesOf(rows, first, last), width: last - first + 1 }
  made.set(char, one)

  return one
}

const draw = (strokes: Stroke[], seat: number) =>
  strokes.map(one => `M${one.x + seat * 2} ${one.y}${one.isDown ? 'v' : 'h'}${one.long}`).join('')

export const canDraw = (text: string) => [...text.toUpperCase()].every(char => char === ' ' || ROWS[char] !== undefined)

export const pixelWidth = (text: string) =>
  [...text.toUpperCase()].reduce((sum, char) => sum + (char === ' ' ? 3 : (glyph(char)?.width ?? 5)) + 1, -1)

// Напис верхнім краєм у точці x, y; size — висота літери.
export const pixelText = (text: string, x: number, y: number, size: number, color: string) => {
  let at = 0
  const d = [...text.toUpperCase()].map(char => {
    const one = glyph(char)
    const seat = at
    at += (one?.width ?? 3) + 1

    return one ? draw(one.strokes, seat) : ''
  }).join('')

  return `<path transform="translate(${x} ${y}) scale(${Math.round((size / 14) * 1000) / 1000})" stroke="${color}" stroke-width="2" shape-rendering="crispEdges" d="${d}"/>`
}

// Велика цифра таймера: у клітинках по дві одиниці.
export const digitPath = (digit: number) => draw(glyph(String(digit))!.strokes, 0)
