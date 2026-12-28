import type { Happening, Language } from '../types'
import { PROMPTS } from './content'
import { LOOKS } from './looks'
import { WORDS } from './words'

// Події збережено словами, тож після зміни мови старі записи перекладаються тут.
const table = (from: Language, to: Language): Map<string, string> => new Map([
  ...Object.values(WORDS[from].events).map((text, i) => [text, Object.values(WORDS[to].events)[i]!] as const),
  ...LOOKS.map(({ label }) => [WORDS[from].themeEvent(label[from]), WORDS[to].themeEvent(label[to])] as const),
  ...PROMPTS.map(({ label }) => [label[from], label[to]] as const),
])

const TABLES: Record<Language, Map<string, string>> = { uk: table('en', 'uk'), en: table('uk', 'en') }

export const told = (one: Happening, language: Language): Happening => ({
  ...one,
  text: TABLES[language].get(one.text) ?? one.text,
  tag: one.tag.replace(/^(\d+) (?:хв|min)$/, (_, count) => WORDS[language].minutes(Number(count))),
})
