import type { BlockName, Language, LookName, ModeName } from '../types'
import type { IconName } from './icons'

// Тут усе, що зручно змінювати під себе: запити й режими, кожен двома мовами.
export type Both = Record<Language, string>

export const PROMPTS: { icon: IconName; label: Both; text: Both }[] = [
  // Код
  {
    icon: 'bug', label: { uk: 'Знайди помилку', en: 'Find the bug' },
    text: { uk: 'Знайди причину помилки, поясни її та виправ: ', en: 'Find the cause of this bug, explain it, and fix it: ' },
  },
  {
    icon: 'code', label: { uk: 'Перевір код', en: 'Review code' },
    text: { uk: 'Перевір цей код на помилки й слабкі місця: ', en: 'Review this code for bugs and weak spots: ' },
  },
  {
    icon: 'flask', label: { uk: 'Напиши тести', en: 'Write tests' },
    text: { uk: 'Напиши тести для: ', en: 'Write tests for: ' },
  },
  // Навчання
  {
    icon: 'chat', label: { uk: 'Поясни просто', en: 'Explain simply' },
    text: { uk: 'Поясни простими словами, з прикладом: ', en: 'Explain in simple words, with an example: ' },
  },
  {
    icon: 'ask', label: { uk: 'Перевір мене', en: 'Quiz me' },
    text: { uk: 'Постав мені 5 запитань по одному, щоб перевірити, як я розумію тему: ', en: 'Ask me 5 questions, one at a time, to check how well I understand: ' },
  },
  {
    icon: 'list', label: { uk: 'Зроби конспект', en: 'Summarize' },
    text: { uk: 'Зроби стислий конспект із головними думками: ', en: 'Write a short summary with the key points: ' },
  },
  // Тексти
  {
    icon: 'pencil', label: { uk: 'Виправ текст', en: 'Fix my text' },
    text: { uk: 'Виправ помилки й стиль, але збережи мій тон:\n', en: 'Fix the mistakes and style, but keep my tone:\n' },
  },
  {
    icon: 'cut', label: { uk: 'Скороти', en: 'Shorten' },
    text: { uk: 'Скороти текст, не втративши головного:\n', en: 'Shorten this text without losing the main point:\n' },
  },
  {
    icon: 'doc', label: { uk: 'Склади документ', en: 'Draft a doc' },
    text: { uk: 'Склади документ. Тема й для кого він: ', en: 'Draft a document. Topic and audience: ' },
  },
]

// Увімкнений режим Claude отримує разом із кожним повідомленням.
export const MODES: { name: ModeName; icon: IconName; label: Both; text: Both }[] = [
  {
    name: 'short', icon: 'bolt', label: { uk: 'Коротко', en: 'Brief' },
    text: { uk: 'Відповідай коротко: спершу головне, без зайвих подробиць.', en: 'Answer briefly: the main point first, no extra detail.' },
  },
  {
    name: 'simple', icon: 'leaf', label: { uk: 'Просто', en: 'Simple' },
    text: { uk: 'Пояснюй простими словами й одразу тлумач терміни.', en: 'Explain in simple words and define terms right away.' },
  },
  {
    name: 'tutor', icon: 'cap', label: { uk: 'Вчитель', en: 'Tutor' },
    text: {
      uk: 'Навчай: спершу дай підказку й запитання, а готове рішення — лише коли попросять.',
      en: 'Teach: give a hint and a question first, and the full solution only when asked.',
    },
  },
  {
    name: 'plan', icon: 'plan', label: { uk: 'Спершу план', en: 'Plan first' },
    text: { uk: 'Перш ніж щось змінювати, покажи короткий план і дочекайся згоди.', en: 'Before changing anything, show a short plan and wait for approval.' },
  },
  {
    name: 'check', icon: 'check', label: { uk: 'Перевіряй', en: 'Verify' },
    text: { uk: 'Після роботи перевір результат і скажи, що саме перевірено, а що ні.', en: 'When done, check the result and say what was verified and what was not.' },
  },
]

// Як звучить кожна тема.
export const PLACES: Record<LookName, Both> = {
  waterfall: { uk: 'Вода і птахи', en: 'Water and birds' },
  castle: { uk: 'Вітер і сніг', en: 'Wind and snow' },
  signal: { uk: 'Вітер у горах', en: 'Mountain wind' },
  noir: { uk: 'Дощ і потяг', en: 'Rain and train' },
  eternal: { uk: 'Гул міста', en: 'City hum' },
  'pixel-night': { uk: 'Вогнище й ніч', en: 'Fire and night' },
  midnight: { uk: 'Хвилі й маяк', en: 'Waves and foghorn' },
  train: { uk: 'Стукіт коліс', en: 'Rolling wheels' },
  deep: { uk: 'Море й бульбашки', en: 'Sea and bubbles' },
  cruiser: { uk: 'Машинний зал', en: 'Computer room' },
}

// Блоки вкладки «Робота»: у налаштуваннях кожен можна сховати.
export const BLOCKS: { name: BlockName; label: Both }[] = [
  { name: 'sound', label: { uk: 'Звуки', en: 'Sounds' } },
  { name: 'timer', label: { uk: 'Таймер', en: 'Timer' } },
  { name: 'today', label: { uk: 'Сьогодні', en: 'Today' } },
  { name: 'goal', label: { uk: 'Список справ', en: 'To-do list' } },
  { name: 'modes', label: { uk: 'Стиль', en: 'Style' } },
  { name: 'actions', label: { uk: 'Швидкі дії', en: 'Quick actions' } },
  { name: 'mine', label: { uk: 'Мої запити', en: 'My prompts' } },
  { name: 'events', label: { uk: 'Події', en: 'Activity' } },
  { name: 'limits', label: { uk: 'Ліміти', en: 'Limits' } },
  { name: 'path', label: { uk: 'Мій шлях', en: 'My path' } },
]
