export type Language = 'uk' | 'en'
export type Prompt = { id: string; text: string }
export type Note = Prompt & { x: number; y: number; color: number }
export type Link = [from: string, to: string]
export type LookName =
  | 'waterfall' | 'castle' | 'signal' | 'noir' | 'eternal' | 'pixel-night' | 'midnight' | 'train' | 'deep' | 'cruiser'
// Місце, звідки ловимо сигнал: одна тема, три сцени.
export type PlaceName = 'bridge' | 'post' | 'room'
// П'єса, яка грає в «Сигналі».
export type PieceName = 'nocturne' | 'gymnopedie' | 'raindrop' | 'moonlight' | 'prelude' | 'summer'
export type Phase = 'idle' | 'focus' | 'break'
export type FocusTimer = { phase: Phase; endsAt: number; minutes: number; left: number }
export type Daytime = 'dawn' | 'day' | 'dusk' | 'night'
export type SoundName = 'off' | 'nature' | 'music'
// side — ширина нашої панелі праворуч від чату, 0 — її там немає.
export type Room = { pane: number; gutter: number; side: number }
export type Tab = 'work' | 'notes' | 'look' | 'settings'
export type ModeName = 'short' | 'simple' | 'tutor' | 'plan' | 'check'
export type Limit = { kind: string; percent: number; resets: string; at: number }
export type Usage = { context: number; limits: Limit[] }
export type Day = { active: number; focus: number; prompts: number; tokens: number }
export type Chat = { at: number; active: number; prompts: number; tokens: number }
export type Happening = { at: number; icon: string; text: string; tag: string }
export type Journal = { days: Record<string, Day>; chat: Chat; events: Happening[] }
// doneDay — день, коли справу зроблено; порожньо, поки вона чекає.
export type Task = Prompt & { doneDay: string }
// Чи працює Claude просто зараз і відколи; та відповіді цієї сесії.
export type Work = { isOn: boolean; at: number }
export type Turn = { at: number; took: number; isStopped: boolean }
export type BlockName = 'sound' | 'timer' | 'today' | 'modes' | 'actions' | 'mine' | 'goal' | 'events' | 'limits' | 'path'
export type Choices = { hidden: BlockName[]; hours: number; isRestTold: boolean; volume: number; language: Language }

declare module 'claude-code' {
  interface PluginState {
    'lofi-space': {
      notes: Shaped<Note[]>
      links: Shaped<Link[]>
      picked: Shaped<string>
      prompts: Shaped<Prompt[]>
      modes: Shaped<ModeName[]>
      dropping: Shaped<string>
      look: Shaped<LookName>
      timer: Shaped<FocusTimer>
      tab: Shaped<Tab>
      answer: Shaped<string>
      usage: Shaped<Usage>
      backdrop: Shaped<string>
      daytime: Shaped<Daytime | 'auto'>
      place: Shaped<PlaceName>
      piece: Shaped<PieceName | ''>
      station: Shaped<number>
      minute: Shaped<number>
      sound: Shaped<SoundName>
      room: Shaped<Room>
      preset: Shaped<number>
      anchor: Shaped<number>
      journal: Shaped<Journal>
      tasks: Shaped<Task[]>
      tuning: Shaped<Choices>
      work: Shaped<Work>
      turns: Shaped<Turn[]>
    }
  }
}
