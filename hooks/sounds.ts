import type { ThemeSound } from 'claude-code'

import type { LookName, SoundName } from '../types'

export const SOUNDS: SoundName[] = ['off', 'nature', 'music']

type Layers = NonNullable<ThemeSound['ambience']>['layers']
// writing замінює звуки природи, поки Claude відповідає.
type Air = { nature: Layers; music: Layers; writing?: Layers; reverb: number; cues: ThemeSound['cues'] }

// Застосунок сам створює звук із цих чисел. Гучність навмисно мала: це грає годинами.
const AIRS: Record<LookName, Air> = {
  waterfall: {
    reverb: 0.35,
    nature: [
      { wave: 'pink', drone: true, gain: 0.3, filter: { type: 'lowpass', hz: 900, to: 1500 } },
      { wave: 'brown', drone: true, gain: 0.36, filter: { type: 'lowpass', hz: 260 }, tremolo: { hz: 0.07, depth: 0.2 } },
      { wave: 'white', drone: true, gain: 0.03, pan: 0.3, filter: { type: 'highpass', hz: 4500 } },
      { wave: 'sine', notes: [2350, 2800, 3250], scatter: 0.12, gain: 0.035, pan: 0.6, glide: 4, attack: 0.03, release: 0.18 },
      { wave: 'sine', notes: ['A5', 'C6', 'E6'], scatter: 0.4, gain: 0.03, pan: -0.4, glide: 6, release: 0.08 },
    ],
    music: [
      { wave: 'triangle', notes: ['A2', 'E3'], drone: true, gain: 0.05, filter: { type: 'lowpass', hz: 500 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['A3', 'C4', 'E4', 'G4'], scatter: 0.1, gain: 0.08, attack: 1.2, release: 2.7 },
      { wave: 'bell', notes: ['A4', 'C5', 'D5', 'E5', 'G5'], scatter: 0.14, gain: 0.05, attack: 0.02, release: 3 },
    ],
    cues: { done: { reverb: 0.5, layers: [{ wave: 'bell', notes: ['E5', 'A5'], step: 0.18, gain: 0.2, release: 1.4 }] } },
  },
  signal: {
    reverb: 0.55,
    nature: [
      // вітер у горах, гул вишки, дріт гуде й тихо брязкає сітка
      { wave: 'pink', drone: true, gain: 0.27, filter: { type: 'bandpass', hz: 240, to: 620 }, tremolo: { hz: 0.08, depth: 0.55 } },
      { wave: 'sine', notes: [55, 82.5], drone: true, gain: 0.06, tremolo: { hz: 0.07, depth: 0.5 } },
      { wave: 'crackle', drone: true, gain: 0.02, pan: 0.45, filter: { type: 'highpass', hz: 1800 } },
      { wave: 'bell', notes: [310, 372, 466], scatter: 0.16, gain: 0.018, pan: -0.5, filter: { type: 'lowpass', hz: 1500 }, attack: 0.004, release: 0.5 },
      { wave: 'sine', notes: [740], scatter: 0.12, gain: 0.02, pan: -0.4, attack: 0.03, release: 0.6 },
    ],
    writing: [
      { wave: 'pink', drone: true, gain: 0.2, filter: { type: 'bandpass', hz: 240, to: 620 }, tremolo: { hz: 0.08, depth: 0.55 } },
      { wave: 'sine', notes: [55, 82.5], drone: true, gain: 0.07, tremolo: { hz: 0.07, depth: 0.4 } },
      // приймач зловив передачу: шипіння ефіру і швидкі короткі тони
      { wave: 'white', drone: true, gain: 0.02, pan: 0.4, filter: { type: 'bandpass', hz: 1700 }, tremolo: { hz: 6, depth: 0.7 } },
      { wave: 'sine', notes: [1100, 1300, 1500, 1900], scatter: 8, gain: 0.017, pan: 0.4, filter: { type: 'bandpass', hz: 1500 }, attack: 0.006, release: 0.07 },
      { wave: 'crackle', drone: true, gain: 0.03, pan: 0.45, filter: { type: 'highpass', hz: 1500 } },
    ],
    music: [
      { wave: 'triangle', notes: ['A1', 'E2'], drone: true, gain: 0.07, filter: { type: 'lowpass', hz: 360 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['A3', 'C4', 'E4', 'B4'], scatter: 0.09, gain: 0.075, attack: 1.3, release: 2.6 },
      { wave: 'bell', notes: ['E5', 'A5', 'B5', 'C6'], scatter: 0.09, gain: 0.035, attack: 0.02, release: 3.2 },
    ],
    cues: {
      // клавіша передавача, короткий сигнал на кожну дію, дві ноти — передачу прийнято
      send: { layers: [{ wave: 'white', gain: 0.06, filter: { type: 'bandpass', hz: 1300, to: 500 }, attack: 0.002, release: 0.09 }] },
      tool: { layers: [{ wave: 'sine', notes: [1500, 1200], step: 0.05, gain: 0.03, pan: 0.4, attack: 0.004, release: 0.05 }] },
      done: { reverb: 0.6, layers: [{ wave: 'bell', notes: ['A4', 'E5'], step: 0.22, gain: 0.2, release: 1.6 }] },
    },
  },
  noir: {
    reverb: 0.4,
    nature: [
      { wave: 'pink', drone: true, gain: 0.25, filter: { type: 'lowpass', hz: 1500 } },
      { wave: 'white', drone: true, gain: 0.028, pan: 0.3, filter: { type: 'highpass', hz: 5200 }, tremolo: { hz: 0.06, depth: 0.4 } },
      // краплі з карнизів і гул неонової вивіски
      { wave: 'sine', notes: [1250, 1600, 2100], scatter: 1.1, gain: 0.022, pan: -0.3, glide: -5, attack: 0.01, release: 0.12 },
      { wave: 'triangle', notes: [100], drone: true, gain: 0.014, pan: 0.6, tremolo: { hz: 0.2, depth: 0.4 } },
      // потяг десь на естакаді
      { wave: 'brown', scatter: 0.05, gain: 0.2, pan: -0.2, filter: { type: 'lowpass', hz: 190 }, tremolo: { hz: 5, depth: 0.5 }, attack: 1.4, release: 2.5 },
    ],
    music: [
      { wave: 'triangle', notes: ['D2', 'A2', 'F2'], scatter: 0.22, gain: 0.1, filter: { type: 'lowpass', hz: 420 }, attack: 0.03, release: 2.4 },
      { wave: 'sine', notes: ['F3', 'A3', 'C4', 'E4'], scatter: 0.12, gain: 0.07, tremolo: { hz: 4, depth: 0.25 }, attack: 0.9, release: 2.7 },
      { wave: 'bell', notes: ['D5', 'E5', 'F5', 'A5', 'C6'], scatter: 0.12, gain: 0.034, attack: 0.02, release: 2.8 },
    ],
    cues: { done: { reverb: 0.5, layers: [{ wave: 'bell', notes: ['F4', 'A4', 'E5'], step: 0.16, gain: 0.18, release: 1.5 }] } },
  },
  eternal: {
    reverb: 0.5,
    nature: [
      { wave: 'brown', drone: true, gain: 0.32, filter: { type: 'lowpass', hz: 210 }, tremolo: { hz: 0.06, depth: 0.3 } },
      { wave: 'pink', drone: true, gain: 0.12, filter: { type: 'lowpass', hz: 1100 } },
      // авто пролітають повз
      { wave: 'pink', scatter: 0.16, gain: 0.11, pan: 0.5, filter: { type: 'bandpass', hz: 700, to: 320 }, attack: 1.1, release: 1.9 },
      { wave: 'triangle', notes: [92, 110], scatter: 0.1, gain: 0.05, pan: -0.5, glide: -3, filter: { type: 'lowpass', hz: 420 }, attack: 1.2, release: 2 },
      // годинник на вежі
      { wave: 'bell', notes: ['F3'], scatter: 0.025, gain: 0.05, pan: 0.5, attack: 0.02, release: 3.6 },
    ],
    music: [
      { wave: 'triangle', notes: ['F2', 'C3'], drone: true, gain: 0.055, filter: { type: 'lowpass', hz: 460 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['F3', 'A3', 'C4', 'E4'], scatter: 0.12, gain: 0.08, attack: 1.2, release: 2.7 },
      { wave: 'bell', notes: ['A4', 'C5', 'E5', 'G5'], scatter: 0.12, gain: 0.038, attack: 0.02, release: 3 },
    ],
    cues: { done: { reverb: 0.6, layers: [{ wave: 'bell', notes: ['F4', 'C5', 'A5'], step: 0.17, gain: 0.18, release: 1.6 }] } },
  },
  'pixel-night': {
    reverb: 0.3,
    nature: [
      { wave: 'pink', drone: true, gain: 0.12, filter: { type: 'lowpass', hz: 700, to: 1100 }, tremolo: { hz: 0.09, depth: 0.4 } },
      // вогнище праворуч, цвіркуни ліворуч, млин поскрипує
      { wave: 'crackle', drone: true, gain: 0.07, pan: 0.5, filter: { type: 'lowpass', hz: 2600 } },
      { wave: 'sine', notes: [4100, 4350], scatter: 0.7, gain: 0.012, pan: -0.5, tremolo: { hz: 19, depth: 0.9 }, attack: 0.05, release: 0.5 },
      { wave: 'triangle', notes: [210, 235], scatter: 0.12, gain: 0.018, pan: -0.6, glide: 3, filter: { type: 'lowpass', hz: 700 }, attack: 0.1, release: 0.5 },
      { wave: 'sine', notes: [392, 370], scatter: 0.04, gain: 0.03, pan: 0.2, glide: -2, attack: 0.08, release: 0.6 },
    ],
    music: [
      { wave: 'sine', notes: ['C3', 'G3', 'E3'], scatter: 0.13, gain: 0.085, attack: 1.1, release: 2.7 },
      { wave: 'triangle', notes: ['C5', 'D5', 'E5', 'G5', 'A5'], scatter: 0.3, gain: 0.034, filter: { type: 'lowpass', hz: 1800 }, attack: 0.01, release: 0.9 },
      { wave: 'bell', notes: ['G5', 'C6', 'E6'], scatter: 0.08, gain: 0.026, attack: 0.02, release: 2.6 },
    ],
    cues: { done: { reverb: 0.3, layers: [{ wave: 'triangle', notes: ['C5', 'E5', 'G5', 'C6'], step: 0.09, gain: 0.14, release: 0.35 }] } },
  },
  midnight: {
    reverb: 0.5,
    nature: [
      // хвилі накочуються повільно, дві лінії в різному ритмі
      { wave: 'pink', drone: true, gain: 0.3, filter: { type: 'lowpass', hz: 620, to: 1300 }, tremolo: { hz: 0.1, depth: 0.75 } },
      { wave: 'white', drone: true, gain: 0.03, pan: -0.4, filter: { type: 'highpass', hz: 3200 }, tremolo: { hz: 0.07, depth: 0.85 } },
      { wave: 'brown', drone: true, gain: 0.3, filter: { type: 'lowpass', hz: 200 }, tremolo: { hz: 0.05, depth: 0.3 } },
      // далекий туманний ріг і дзвін на вітрильнику
      { wave: 'triangle', notes: [98], scatter: 0.02, gain: 0.05, pan: -0.5, filter: { type: 'lowpass', hz: 340 }, attack: 0.9, release: 2.6 },
      { wave: 'bell', notes: ['E5', 'E5'], scatter: 0.05, gain: 0.02, pan: 0.6, attack: 0.01, release: 2.4 },
    ],
    music: [
      { wave: 'triangle', notes: ['E2', 'B2'], drone: true, gain: 0.055, filter: { type: 'lowpass', hz: 420 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['E3', 'G3', 'B3', 'D4'], scatter: 0.1, gain: 0.08, attack: 1.3, release: 2.6 },
      { wave: 'bell', notes: ['B4', 'D5', 'E5', 'G5', 'A5'], scatter: 0.11, gain: 0.036, attack: 0.02, release: 3.2 },
    ],
    cues: { done: { reverb: 0.6, layers: [{ wave: 'bell', notes: ['E5', 'B5'], step: 0.2, gain: 0.18, release: 1.6 }] } },
  },
  train: {
    reverb: 0.25,
    nature: [
      // вагон гуде, а колеса рівно відбивають стики: важкий удар і легше шипіння
      { wave: 'brown', drone: true, gain: 0.34, filter: { type: 'lowpass', hz: 240 }, tremolo: { hz: 1.25, depth: 0.55 } },
      { wave: 'pink', drone: true, gain: 0.11, filter: { type: 'bandpass', hz: 420, to: 560 }, tremolo: { hz: 2.5, depth: 0.85 } },
      { wave: 'triangle', notes: [74, 62, 74, 62], step: 0.17, scatter: 0.55, gain: 0.1, pan: -0.2, glide: -5, filter: { type: 'lowpass', hz: 420 }, attack: 0.01, release: 0.13 },
      // ложечка дзенькає об склянку, далекий гудок
      { wave: 'bell', notes: [2640, 2960], scatter: 0.06, gain: 0.012, pan: -0.5, attack: 0.01, release: 0.5 },
      { wave: 'triangle', notes: [277, 311], scatter: 0.02, gain: 0.02, pan: 0.3, filter: { type: 'lowpass', hz: 700 }, attack: 0.5, release: 2.4 },
    ],
    music: [
      { wave: 'triangle', notes: ['G2', 'D3'], drone: true, gain: 0.05, filter: { type: 'lowpass', hz: 460 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['G3', 'B3', 'D4', 'F#4'], scatter: 0.12, gain: 0.08, attack: 1.1, release: 2.7 },
      { wave: 'bell', notes: ['D5', 'E5', 'G5', 'A5', 'B5'], scatter: 0.13, gain: 0.036, attack: 0.02, release: 2.8 },
    ],
    cues: { done: { reverb: 0.4, layers: [{ wave: 'bell', notes: ['G5', 'D5', 'B5'], step: 0.2, gain: 0.17, release: 1.4 }] } },
  },
  deep: {
    reverb: 0.65,
    nature: [
      // товща води гуде низько й повільно дихає
      { wave: 'brown', drone: true, gain: 0.42, filter: { type: 'lowpass', hz: 150 }, tremolo: { hz: 0.06, depth: 0.35 } },
      { wave: 'pink', drone: true, gain: 0.13, filter: { type: 'lowpass', hz: 320, to: 520 }, tremolo: { hz: 0.09, depth: 0.5 } },
      // бульбашки: короткі тони, що швидко йдуть угору
      { wave: 'sine', notes: [300, 420, 520, 640, 760], scatter: 1.1, gain: 0.028, pan: -0.4, glide: 9, attack: 0.01, release: 0.12 },
      // сонар і далекий спів кита
      { wave: 'sine', notes: [1040], scatter: 0.05, gain: 0.018, pan: -0.3, attack: 0.02, release: 2.4 },
      { wave: 'sine', notes: [196, 165, 233], scatter: 0.03, gain: 0.045, pan: 0.5, glide: -6, attack: 0.9, release: 2.6 },
    ],
    music: [
      { wave: 'triangle', notes: ['C2', 'G2'], drone: true, gain: 0.06, filter: { type: 'lowpass', hz: 380 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['C3', 'E3', 'G3', 'B3', 'D4'], scatter: 0.1, gain: 0.085, attack: 1.3, release: 2.6 },
      { wave: 'bell', notes: ['E5', 'G5', 'B5', 'D6'], scatter: 0.1, gain: 0.03, attack: 0.03, release: 3.2 },
    ],
    cues: { done: { reverb: 0.7, layers: [{ wave: 'bell', notes: ['G4', 'E5', 'B5'], step: 0.18, gain: 0.17, release: 1.6 }] } },
  },
  cruiser: {
    reverb: 0.3,
    nature: [
      // шафи гудуть, а повітря йде крізь решітки
      { wave: 'brown', drone: true, gain: 0.3, filter: { type: 'lowpass', hz: 210 }, tremolo: { hz: 0.07, depth: 0.2 } },
      { wave: 'pink', drone: true, gain: 0.07, filter: { type: 'bandpass', hz: 620, to: 780 }, tremolo: { hz: 0.05, depth: 0.4 } },
      // реле клацають, принтер зрідка відбиває рядок
      { wave: 'square', notes: [96, 118, 142], scatter: 0.5, gain: 0.016, pan: -0.5, filter: { type: 'bandpass', hz: 1500 }, attack: 0.002, release: 0.03 },
      { wave: 'crackle', scatter: 0.09, gain: 0.05, pan: 0.3, filter: { type: 'bandpass', hz: 2300 }, tremolo: { hz: 17, depth: 0.9 }, attack: 0.02, release: 1.1 },
      // тихий сигнал самописця
      { wave: 'sine', notes: [880, 988, 1175], step: 0.14, scatter: 0.05, gain: 0.014, pan: 0.5, attack: 0.01, release: 0.16 },
    ],
    music: [
      { wave: 'triangle', notes: ['D2', 'A2'], drone: true, gain: 0.055, filter: { type: 'lowpass', hz: 420 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'saw', notes: ['D3', 'F#3', 'A3', 'C#4', 'E4'], scatter: 0.1, gain: 0.035, filter: { type: 'lowpass', hz: 520, to: 900 }, attack: 1.4, release: 2.6 },
      { wave: 'bell', notes: ['A4', 'C#5', 'E5', 'F#5', 'B5'], scatter: 0.11, gain: 0.032, attack: 0.02, release: 3 },
    ],
    writing: [
      { wave: 'brown', drone: true, gain: 0.3, filter: { type: 'lowpass', hz: 210 }, tremolo: { hz: 0.07, depth: 0.2 } },
      // мотор телетайпа і рівний стукіт друкарської головки
      { wave: 'saw', notes: [58], drone: true, gain: 0.022, pan: 0.45, filter: { type: 'lowpass', hz: 300 }, tremolo: { hz: 12, depth: 0.35 } },
      { wave: 'white', drone: true, gain: 0.042, pan: 0.45, filter: { type: 'bandpass', hz: 2600 }, tremolo: { hz: 12, depth: 1 } },
      // важелі літер б'ють нерівно, а в кінці рядка тихо дзенькає дзвіночок
      { wave: 'white', scatter: 7, gain: 0.07, pan: 0.5, filter: { type: 'bandpass', hz: 1500, to: 900 }, attack: 0.002, release: 0.035 },
      { wave: 'bell', notes: ['E6'], scatter: 0.35, gain: 0.016, pan: 0.6, attack: 0.002, release: 0.7 },
    ],
    cues: {
      // клавіша пульта, клацання реле на кожну дію і три ноти, коли відповідь готова
      send: { layers: [{ wave: 'square', notes: [150, 96], step: 0.06, gain: 0.07, filter: { type: 'lowpass', hz: 900 }, attack: 0.002, release: 0.05 }] },
      tool: { layers: [{ wave: 'white', gain: 0.05, pan: 0.4, filter: { type: 'bandpass', hz: 1900, to: 700 }, attack: 0.002, release: 0.045 }] },
      done: { reverb: 0.3, layers: [{ wave: 'square', notes: ['D5', 'A5', 'F#5'], step: 0.13, gain: 0.05, filter: { type: 'lowpass', hz: 1800 }, release: 0.3 }] },
    },
  },
  castle: {
    reverb: 0.5,
    nature: [
      { wave: 'pink', drone: true, gain: 0.3, filter: { type: 'bandpass', hz: 300, to: 720 }, tremolo: { hz: 0.08, depth: 0.45 } },
      { wave: 'white', drone: true, gain: 0.03, pan: 0.4, filter: { type: 'bandpass', hz: 1700, to: 2900 }, tremolo: { hz: 0.11, depth: 0.8 } },
      // сніг сиплеться: безліч дуже тихих коротких шурхотів
      { wave: 'white', scatter: 7, gain: 0.035, pan: 0.2, filter: { type: 'bandpass', hz: 5200, to: 3400 }, attack: 0.04, release: 0.2 },
      // прапор ляскає на вітрі, ліворуч, де вежа
      { wave: 'pink', scatter: 0.45, gain: 0.13, pan: -0.6, filter: { type: 'lowpass', hz: 620, to: 260 }, tremolo: { hz: 9, depth: 0.85 }, attack: 0.08, release: 1.1 },
      { wave: 'crackle', drone: true, gain: 0.03, pan: -0.5, filter: { type: 'lowpass', hz: 2200 } },
    ],
    music: [
      { wave: 'triangle', notes: ['D2', 'A2'], drone: true, gain: 0.06, filter: { type: 'lowpass', hz: 420 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['D3', 'F3', 'A3', 'C4'], scatter: 0.1, gain: 0.09, attack: 1.3, release: 2.6 },
      { wave: 'bell', notes: ['D5', 'F5', 'G5', 'A5', 'C6'], scatter: 0.12, gain: 0.045, attack: 0.02, release: 3.2 },
    ],
    cues: { done: { reverb: 0.6, layers: [{ wave: 'bell', notes: ['D5', 'A5'], step: 0.2, gain: 0.2, release: 1.6 }] } },
  },
}

// Гучність від 1 до 5; третя — така, як задумано.
const LOUD = [0.3, 0.6, 1, 1.5, 2.1]

// Чи звучить тема інакше, поки Claude пише.
export const hasWriting = (name: LookName) => AIRS[name].writing !== undefined

export const soundOf = (name: LookName, choice: SoundName, volume = 3, isWriting = false): ThemeSound | undefined => {
  const air = AIRS[name]
  const loud = LOUD[volume - 1] ?? 1
  const at = (layers: Layers): Layers => layers.map(one => ({ ...one, gain: Math.min(1, Math.round((one.gain ?? 0.2) * loud * 1000) / 1000) }))

  const near = (isWriting && air?.writing) || air?.nature || []

  return air && choice !== 'off'
    ? { ambience: { reverb: air.reverb, layers: at(choice === 'music' ? [...near, ...air.music] : near) }, ...(air.cues && { cues: air.cues }) }
    : undefined
}
