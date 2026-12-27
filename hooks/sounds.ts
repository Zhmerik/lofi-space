import type { ThemeSound } from 'claude-code'

import type { LookName, SoundName } from '../types'

export const SOUNDS: SoundName[] = ['off', 'nature', 'music']

type Layers = NonNullable<ThemeSound['ambience']>['layers']
type Air = { nature: Layers; music: Layers; reverb: number; cues: ThemeSound['cues'] }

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
      { wave: 'pink', drone: true, gain: 0.26, filter: { type: 'bandpass', hz: 260, to: 640 }, tremolo: { hz: 0.09, depth: 0.5 } },
      { wave: 'sine', notes: [55, 82.5], drone: true, gain: 0.07, tremolo: { hz: 0.07, depth: 0.5 } },
      // радіоефір: тихе шипіння і рідкі сигнали щогли
      { wave: 'crackle', drone: true, gain: 0.022, pan: -0.4, filter: { type: 'highpass', hz: 1800 } },
      { wave: 'sine', notes: [880, 988], scatter: 0.14, gain: 0.022, pan: -0.5, attack: 0.02, release: 0.35 },
      { wave: 'white', scatter: 5, gain: 0.028, pan: 0.3, filter: { type: 'bandpass', hz: 4800, to: 3200 }, attack: 0.04, release: 0.2 },
    ],
    music: [
      { wave: 'triangle', notes: ['A1', 'E2'], drone: true, gain: 0.07, filter: { type: 'lowpass', hz: 360 }, tremolo: { hz: 0.05, depth: 0.5 } },
      { wave: 'sine', notes: ['A3', 'C4', 'E4', 'B4'], scatter: 0.09, gain: 0.075, attack: 1.3, release: 2.6 },
      { wave: 'bell', notes: ['E5', 'A5', 'B5', 'C6'], scatter: 0.09, gain: 0.035, attack: 0.02, release: 3.2 },
    ],
    cues: { done: { reverb: 0.6, layers: [{ wave: 'bell', notes: ['A4', 'E5'], step: 0.22, gain: 0.2, release: 1.6 }] } },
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

export const soundOf = (name: LookName, choice: SoundName, volume = 3): ThemeSound | undefined => {
  const air = AIRS[name]
  const loud = LOUD[volume - 1] ?? 1
  const at = (layers: Layers): Layers => layers.map(one => ({ ...one, gain: Math.min(1, Math.round((one.gain ?? 0.2) * loud * 1000) / 1000) }))

  return air && choice !== 'off'
    ? { ambience: { reverb: air.reverb, layers: at(choice === 'music' ? [...air.nature, ...air.music] : air.nature) }, ...(air.cues && { cues: air.cues }) }
    : undefined
}
