import type { Link, Note, Prompt } from '../types'
import type { Words } from './words'

// Нові картки лягають рядами з невеликим зсувом, як приколоті рукою.
export const placed = (one: Prompt & Partial<Note>, index: number): Note => ({
  id: one.id,
  text: one.text,
  x: typeof one.x === 'number' ? one.x : [0.04, 0.5, 0.96, 0.2, 0.74][index % 5]!,
  y: typeof one.y === 'number' ? one.y : [0.06, 0.16, 0.04, 0.52, 0.6, 0.98][index % 6]!,
  color: typeof one.color === 'number' ? one.color : index % 4,
})

export const isLink = (one: unknown): one is Link => Array.isArray(one) && one.length === 2 && one.every(id => typeof id === 'string')

const joins = (one: Link, a: string, b: string) => one.includes(a) && one.includes(b)

// Та сама пара вдруге знімає стрічку.
export const toggled = (all: Link[], a: string, b: string): Link[] =>
  all.some(one => joins(one, a, b)) ? all.filter(one => !joins(one, a, b)) : [...all, [a, b]]

// Усі нотатки, до яких можна дійти стрічками від вибраної.
export const groupOf = (notes: Note[], links: Link[], start: string): Note[] => {
  const seen = new Set([start])

  for (const id of seen) {
    links.filter(one => one.includes(id)).forEach(one => one.forEach(end => seen.add(end)))
  }

  return notes.filter(one => seen.has(one.id))
}

export const gather = (group: Note[], links: Link[], say: Words): string => {
  const place = new Map(group.map((one, i) => [one.id, i + 1]))
  const pairs = links.filter(([a, b]) => place.has(a) && place.has(b)).map(([a, b]) => `${place.get(a)} ${say.and} ${place.get(b)}`)

  return `${say.linked}\n${group.map((one, i) => `${i + 1}. ${one.text}`).join('\n')}\n${say.joined(pairs.join('; '))}\n\n`
}
