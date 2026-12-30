import type { Language, Tab } from '../types'
import { countText, plural, spanText } from './journal'

// Усі написи панелі двома мовами. Швидкі дії та стилі відповіді лежать у content.ts.

const UK = {
  tabs: { work: 'Робота', notes: 'Нотатки', look: 'Вигляд', settings: 'Налаштування' } as Record<Tab, string>,
  command: 'Відкрити Lofi Space: живі теми зі звуком, таймер, справи, нотатки й ліміти',
  // Відповідь на /lofi: що це за плагін, де панель, що в ній і де докладніше.
  about: 'Lofi Space робить чат затишним місцем для роботи: 10 живих тем зі звуком і музикою, таймер фокусу, справи, нотатки й ваші ліміти.',
  opened: 'Панель відкрито. Тему вибирають на вкладці «Вигляд», мову — за шестернею.',
  waiting: 'Панель з’явиться, щойно вікно стане ширшим. Розширте його або закрийте сусідню панель і наберіть /lofi ще раз.',
  guide: 'Щоб чути звук, увімкніть динамік угорі чату. Закриту панель повертає /lofi. Докладніше: https://github.com/Zhmerik/lofi-space/blob/main/README.uk.md',
  noScene: 'Фону цієї теми за чатом зараз не видно. Якщо там інша сцена, її малює інший плагін із темою: вимкніть його й виберіть тему ще раз.',
  isOn: 'увімкнено',
  remove: 'Видалити',
  keep: 'Залишити',
  removeForever: 'Видалити назавжди',
  scene: 'Фон теми',

  // Записи в «Останніх подіях». Те саме слово двома мовами дає змогу перекласти й старі записи.
  events: {
    note: 'Нова нотатка', done: 'Справу зроблено', focusStopped: 'Фокус зупинено', focusDone: 'Фокус завершено',
    breakDone: 'Перерву завершено', answerStopped: 'Відповідь зупинено', answered: 'Claude відповів',
  },
  themeEvent: (label: string) => `Тема «${label}»`,
  minutes: (count: number) => `${count} хв`,
  hours: (count: number) => `${count} год`,
  date: (day: string, month: string) => `${day}.${month}`,
  span: (ms: number) => spanText(ms, 'год', 'хв'),
  until: (days: number, hours: number) => `${days} дн ${hours} год`,
  count: (value: number) => countText(value, ' млн', ' тис.', ','),
  prompts: (count: number) => plural(count, 'запит', 'запити', 'запитів'),
  days: (count: number) => plural(count, 'день', 'дні', 'днів'),
  cards: (count: number) => `${count} ${plural(count, 'картка', 'картки', 'карток')}`,

  tired: (span: string) => `Ви працюєте вже ${span}. Може, перепочинете?`,
  tooMany: (most: number) => `У списку вже ${most} справ. Спершу закрийте якусь із них.`,
  focusOver: (minutes: number) => `${minutes} хв роботи позаду. Час перепочити.`,
  breakOver: 'Перерва скінчилася. Повертаємося?',
  modesIntro: (title: string) => `Режими відповіді, які людина ввімкнула у своїй панелі «${title}»:`,

  volume: (level: number) => `Гучність ${level} з 5`,
  soundsOf: (place: string) => `Звуки теми: ${place}`,
  soundOff: 'Вимкнути звук',
  soundOn: 'Увімкнути звук',
  music: 'Музика',
  knobOn: 'Клік — увімкнути радіо',
  knobOff: 'Тягніть — станція, клік — вимкнути',
  keyOff: 'вимкнути',
  silent: 'Радіо вимкнено. Клік по ручці — увімкнути',
  radio: 'Радіо',
  khz: 'кГц',
  playing: (title: string) => `Грає: ${title}`,
  speaker: 'Щоб чути, увімкніть динамік у верхньому рядку цього чату.',

  timer: 'Таймер фокусу',
  timerLeft: (isFocus: boolean, left: number) => `${isFocus ? 'Фокус' : 'Перерва'}: лишилося ${left} хв`,
  timerFor: (minutes: number) => `Таймер на ${minutes} хв`,
  timerState: (isFocus: boolean): string => (isFocus ? 'триває' : 'перерва'),
  pause: 'Пауза',
  pauseFull: 'Перерва 5 хв',
  start: 'Почати',
  stop: 'Зупинити',

  tasks: 'Список справ',
  tasksDone: (done: number, all: number) => `${done} з ${all}`,
  tasksFull: (done: number, all: number) => `Список справ: зроблено ${done} з ${all}`,
  taskDone: (text: string) => `Зроблено: ${text}`,
  insert: 'Вставити в повідомлення',
  newTask: 'Нова справа',
  add: 'додати',

  style: 'Стиль відповіді',
  styleOn: (count: number) => `увімкнено ${count}`,
  styleHint: 'Натисніть, і Claude так відповідатиме на кожне повідомлення.',
  actions: 'Швидкі дії',
  actionsHint: 'Початок запиту з’явиться в полі вводу. Допишіть своє й надішліть.',
  mine: 'Мої запити',
  minePlaceholder: 'Запит, який часто пишете',
  save: 'зберегти',

  today: 'Сьогодні',
  ofFocus: 'фокусу',
  ofTokens: 'токенів',
  goal: (hours: number) => `ціль ${hours} год`,
  todayFull: (focus: string, prompts: number, tokens: string) => `Сьогодні: фокус ${focus}, запитів ${prompts}, токенів ${tokens}.`,
  recent: 'Останні події',
  recentNone: 'Тут з’являтиметься все, що ви робите.',

  limits: 'Ліміти',
  limitShort: { five_hour: '5 годин', seven_day: 'Тиждень' } as Record<string, string>,
  limitFull: { five_hour: 'Ліміт на 5 годин', seven_day: 'Ліміт на тиждень' } as Record<string, string>,
  resets: (when: string) => `оновиться через ${when}`,
  thisTalk: 'Ця розмова',
  almostFull: 'майже повна',
  filled: 'заповнено',
  talkFull: (percent: number) => `Розмова заповнена на ${percent}%.`,
  compact: 'Стиснути розмову',
  compactLong: 'Стиснути розмову: вставити /compact',

  path: 'Мій шлях у коді',
  inRow: 'поспіль',
  inAll: 'з кодом загалом',
  thisChat: 'Цей чат',
  lastDays: 'Останні 30 днів',
  quiet: 'тихо',
  lively: 'жваво',
  pathFull: (streak: number, all: number, today: string) => `Днів поспіль: ${streak}, усього днів: ${all}. Сьогодні за роботою ${today}.`,
  chatFull: (span: string, prompts: number, tokens: string) => `Цей чат: ${span}, запитів ${prompts}, токенів ${tokens}.`,

  board: 'Дошка нотаток',
  boardEmpty: 'Дошка порожня. Запишіть першу думку внизу, і вона з’явиться тут.',
  boardHint: 'Тягніть картку, щоб пересунути. Тягніть від червоної шпильки до іншої картки, щоб з’єднати їх ниткою.',
  chosen: 'Вибрана картка',
  strings: (count: number) => `зв’язків ${count}`,
  toClaude: 'До Claude',
  withLinked: (count: number) => `Разом зі зв’язаними (${count})`,
  allTogether: (count: number) => `Усі разом ${count}`,
  newNote: 'Нова нотатка',
  notePlaceholder: 'Думка, доказ, ідея…',
  pin: 'приколоти',
  pinAnswer: 'Приколоти останню відповідь Claude',
  pinSelection: 'Приколоти на дошку',
  linked: 'Мої пов\'язані нотатки:',
  joined: (pairs: string) => `З'єднано: ${pairs}.`,
  and: 'і',

  daytime: 'День і ніч',
  byClock: 'Зараз фон іде за годинником.',
  fixedTime: 'Час зупинено. «Як за вікном» поверне справжній.',
  themes: 'Теми',

  show: 'Що показувати',
  shown: 'показано',
  hidden: 'сховано',
  focusGoal: 'Ціль фокусу на день',
  rest: 'Нагадування про відпочинок',
  restOn: 'Нагадувати, увімкнено',
  restOff: 'Нагадувати, вимкнено',
  restSays: 'Нагадую через 1,5 год без перерви',
  restSilent: 'Нагадування вимкнено',

  // Паперова стрічка збоку чату: місця мало, тож слова короткі й великими літерами.
  screen: {
    thinks: 'ПИШЕ ВІДПОВІДЬ', last: 'ВІДПОВІВ', ready: 'ГОТОВИЙ ДО РОБОТИ', answered: 'ВІДПОВІДЬ', stopped: 'ЗУПИНЕНО',
    second: 'С', minute: 'ХВ', hour: 'ГОД', ago: 'ТОМУ', now: 'ЩОЙНО',
  },
}

export type Words = typeof UK

const some = (count: number, one: string) => (count === 1 ? one : `${one}s`)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const EN: Words = {
  tabs: { work: 'Work', notes: 'Notes', look: 'Look', settings: 'Settings' },
  command: 'Open Lofi Space: live themes with sound, a timer, to-dos, notes, and limits',
  about: 'Lofi Space turns your chat into a cozy place to work: 10 live themes with sound and music, a focus timer, to-dos, notes, and your limits.',
  opened: 'The panel is open. Pick a theme on the Look tab; the language is under the gear.',
  waiting: 'The panel will appear once the window is wider. Widen it or close the panel next to the chat, then type /lofi again.',
  guide: 'To hear the sounds, turn on the speaker at the top of the chat. If you close the panel, /lofi brings it back. More: https://github.com/Zhmerik/lofi-space',
  noScene: 'This theme’s background isn’t showing behind the chat. If you see another scene there, another theme plugin is drawing it: turn it off and pick the theme again.',
  isOn: 'on',
  remove: 'Delete',
  keep: 'Keep',
  removeForever: 'Delete forever',
  scene: 'Theme background',

  events: {
    note: 'New note', done: 'Task done', focusStopped: 'Focus stopped', focusDone: 'Focus finished',
    breakDone: 'Break finished', answerStopped: 'Answer stopped', answered: 'Claude answered',
  },
  themeEvent: label => `Theme: ${label}`,
  minutes: count => `${count} min`,
  hours: count => `${count} h`,
  date: (day, month) => `${Number(day)} ${MONTHS[Number(month) - 1]}`,
  span: ms => spanText(ms, 'h', 'min'),
  until: (days, hours) => `${days} d ${hours} h`,
  count: value => countText(value, 'M', 'K', '.'),
  prompts: count => some(count, 'prompt'),
  days: count => some(count, 'day'),
  cards: count => `${count} ${some(count, 'card')}`,

  tired: span => `You’ve been working for ${span}. Time for a break?`,
  tooMany: most => `Your list already has ${most} tasks. Finish one first.`,
  focusOver: minutes => `${minutes} minutes of work done. Time for a break.`,
  breakOver: 'Break’s over. Ready to go again?',
  modesIntro: title => `Response styles the person turned on in their ${title} panel:`,

  volume: level => `Volume ${level} of 5`,
  soundsOf: place => `Theme sounds: ${place}`,
  soundOff: 'Turn sound off',
  soundOn: 'Turn sound on',
  music: 'Music',
  knobOn: 'Click to turn the radio on',
  knobOff: 'Drag to tune, click to turn off',
  keyOff: 'turn off',
  silent: 'The radio is off. Click the knob to turn it on',
  radio: 'Radio',
  khz: 'kHz',
  playing: title => `Playing: ${title}`,
  speaker: 'To hear it, turn on the speaker in the top bar of this chat.',

  timer: 'Focus timer',
  timerLeft: (isFocus, left) => `${isFocus ? 'Focus' : 'Break'}: ${left} min left`,
  timerFor: minutes => `Timer for ${minutes} min`,
  timerState: isFocus => (isFocus ? 'running' : 'break'),
  pause: 'Break',
  pauseFull: '5-minute break',
  start: 'Start',
  stop: 'Stop',

  tasks: 'To-do list',
  tasksDone: (done, all) => `${done} of ${all}`,
  tasksFull: (done, all) => `To-do list: ${done} of ${all} done`,
  taskDone: text => `Done: ${text}`,
  insert: 'Insert into the message',
  newTask: 'New task',
  add: 'add',

  style: 'Response style',
  styleOn: count => `${count} on`,
  styleHint: 'Turn one on, and Claude will answer every message that way.',
  actions: 'Quick actions',
  actionsHint: 'The start of the prompt appears in the message box. Finish it and send.',
  mine: 'My prompts',
  minePlaceholder: 'A prompt you use often',
  save: 'save',

  today: 'Today',
  ofFocus: 'focus',
  ofTokens: 'tokens',
  goal: hours => `goal ${hours} h`,
  todayFull: (focus, prompts, tokens) => `Today: focus ${focus}, prompts ${prompts}, tokens ${tokens}.`,
  recent: 'Recent activity',
  recentNone: 'Everything you do will show up here.',

  limits: 'Limits',
  limitShort: { five_hour: '5 hours', seven_day: 'Week' },
  limitFull: { five_hour: '5-hour limit', seven_day: 'Weekly limit' },
  resets: when => `resets in ${when}`,
  thisTalk: 'This chat',
  almostFull: 'almost full',
  filled: 'used',
  talkFull: percent => `This chat is ${percent}% full.`,
  compact: 'Compact the chat',
  compactLong: 'Compact the chat: insert /compact',

  path: 'My coding path',
  inRow: 'in a row',
  inAll: 'coding in total',
  thisChat: 'This chat',
  lastDays: 'Last 30 days',
  quiet: 'quiet',
  lively: 'busy',
  pathFull: (streak, all, today) => `Days in a row: ${streak}, days in total: ${all}. Working today: ${today}.`,
  chatFull: (span, prompts, tokens) => `This chat: ${span}, prompts ${prompts}, tokens ${tokens}.`,

  board: 'Notes board',
  boardEmpty: 'The board is empty. Write your first thought below, and it will appear here.',
  boardHint: 'Drag a card to move it. Drag from its red pin to another card to connect them with string.',
  chosen: 'Selected card',
  strings: count => `${count} ${some(count, 'link')}`,
  toClaude: 'To Claude',
  withLinked: count => `With linked cards (${count})`,
  allTogether: count => `All ${count}`,
  newNote: 'New note',
  notePlaceholder: 'A thought, a clue, an idea…',
  pin: 'pin',
  pinAnswer: 'Pin Claude’s last answer',
  pinSelection: 'Pin to the board',
  linked: 'My linked notes:',
  joined: pairs => `Connected: ${pairs}.`,
  and: 'and',

  daytime: 'Day and night',
  byClock: 'The background follows the clock.',
  fixedTime: 'Time is paused. “Real time” brings it back.',
  themes: 'Themes',

  show: 'What to show',
  shown: 'shown',
  hidden: 'hidden',
  focusGoal: 'Daily focus goal',
  rest: 'Break reminders',
  restOn: 'Remind me, on',
  restOff: 'Remind me, off',
  restSays: 'Reminds you after 1.5 h without a break',
  restSilent: 'Reminders are off',

  screen: {
    thinks: 'WRITING', last: 'ANSWERED', ready: 'READY TO WORK', answered: 'ANSWER', stopped: 'STOPPED',
    second: 'S', minute: 'MIN', hour: 'H', ago: 'AGO', now: 'JUST NOW',
  },
}

export const WORDS: Record<Language, Words> = { uk: UK, en: EN }

// Самі назви мов завжди написано їхньою ж мовою.
export const LANGUAGES: { name: Language; label: string }[] = [
  { name: 'uk', label: 'Українська' },
  { name: 'en', label: 'English' },
]

// Мова нового користувача: українська, якщо нею налаштовано комп'ютер, інакше англійська.
export const homeLanguage = (): Language => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('uk') ? 'uk' : 'en'
  } catch {
    return 'en'
  }
}
