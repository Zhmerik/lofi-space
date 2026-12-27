import type { BlockName, LookName, ModeName } from '../types'
import type { IconName } from './icons'

// Тут усе, що зручно змінювати під себе: запити й режими.

export const PROMPTS: { group: string; items: { icon: IconName; label: string; text: string }[] }[] = [
  { group: 'Код', items: [
    { icon: 'bug', label: 'Знайди помилку', text: 'Знайди причину помилки, поясни її та виправ: ' },
    { icon: 'code', label: 'Перевір код', text: 'Перевір цей код на помилки й слабкі місця: ' },
    { icon: 'flask', label: 'Напиши тести', text: 'Напиши тести для: ' },
  ] },
  { group: 'Навчання', items: [
    { icon: 'chat', label: 'Поясни просто', text: 'Поясни простими словами, з прикладом: ' },
    { icon: 'ask', label: 'Перевір мене', text: 'Постав мені 5 запитань по одному, щоб перевірити, як я розумію тему: ' },
    { icon: 'list', label: 'Зроби конспект', text: 'Зроби стислий конспект із головними думками: ' },
  ] },
  { group: 'Тексти', items: [
    { icon: 'pencil', label: 'Виправ текст', text: 'Виправ помилки й стиль, але збережи мій тон:\n' },
    { icon: 'cut', label: 'Скороти', text: 'Скороти текст, не втративши головного:\n' },
    { icon: 'doc', label: 'Склади документ', text: 'Склади документ. Тема й для кого він: ' },
  ] },
]

// Увімкнений режим Claude отримує разом із кожним повідомленням.
export const MODES: { name: ModeName; icon: IconName; label: string; text: string }[] = [
  { name: 'short', icon: 'bolt', label: 'Коротко', text: 'Відповідай коротко: спершу головне, без зайвих подробиць.' },
  { name: 'simple', icon: 'leaf', label: 'Просто', text: 'Пояснюй простими словами й одразу тлумач терміни.' },
  { name: 'tutor', icon: 'cap', label: 'Вчитель', text: 'Навчай: спершу дай підказку й запитання, а готове рішення — лише коли попросять.' },
  { name: 'plan', icon: 'plan', label: 'Спершу план', text: 'Перш ніж щось змінювати, покажи короткий план і дочекайся згоди.' },
  { name: 'check', icon: 'check', label: 'Перевіряй', text: 'Після роботи перевір результат і скажи, що саме перевірено, а що ні.' },
]

// Як звучить кожна тема.
export const PLACES: Record<LookName, string> = {
  waterfall: 'Вода і птахи', castle: 'Вітер і сніг', signal: 'Радіосигнали', noir: 'Дощ і потяг',
  eternal: 'Гул міста', 'pixel-night': 'Вогнище й ніч', midnight: 'Хвилі й маяк',
}

// Блоки вкладки «Робота»: у налаштуваннях кожен можна сховати.
export const BLOCKS: { name: BlockName; label: string }[] = [
  { name: 'sound', label: 'Звуки' }, { name: 'timer', label: 'Таймер' }, { name: 'today', label: 'Сьогодні' },
  { name: 'goal', label: 'Список справ' }, { name: 'modes', label: 'Стиль' }, { name: 'actions', label: 'Швидкі дії' },
  { name: 'mine', label: 'Мої запити' }, { name: 'events', label: 'Події' }, { name: 'limits', label: 'Ліміти' }, { name: 'path', label: 'Мій шлях' },
]
