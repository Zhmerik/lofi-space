import { DAY_A } from './stills-a'
import { DAY_B } from './stills-b'
import { NIGHTS } from './stills-night'
import { PLACES_AT } from './stills-signal'

// Картини сцен: їх видно, поки відеокарта готує сцену. Файлів кілька, бо застосунок не читає файла, більшого за 1 МБ.
export const STILLS: Record<string, string> = { ...DAY_A, ...DAY_B, ...PLACES_AT }
export { NIGHTS }
