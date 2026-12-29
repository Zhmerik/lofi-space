import type { ThemeSetArgs } from 'claude-code'

import type { Language, LookName, PlaceName } from '../types'
import { COLORS } from './colors'

// Власний початок назви сцени: інший плагін з темою її не впізнає й не намалює замість неї свою.
export const SCENE = 'lofi-space-'

// «Сигнал» має три сцени: тема одна, а місце людина вибирає під нею.
export const VIEWS: { name: PlaceName; label: Record<Language, string> }[] = [
  { name: 'bridge', label: { uk: 'Міст', en: 'Bridge' } },
  { name: 'post', label: { uk: 'Пост', en: 'Outpost' } },
  { name: 'room', label: { uk: 'Радіорубка', en: 'Radio room' } },
]
export const placeBackdrop = (place: PlaceName) =>
  ({ scene: `${SCENE}signal-${place}`, glass: { blur: 0, tint: '#0b0e11', opacity: 0.3 } }) as const
export const sceneOf = (name: LookName, place: PlaceName) => (name === 'signal' ? `signal-${place}` : name)

export type Look = { name: LookName; label: Record<Language, string>; icon: string; theme: ThemeSetArgs }

// Аркуш журналу з бортового принтера: кутики вгорі й риска, на якій закінчується запис.
const LOG_SHEET = {
  viewBox: [80, 64], slice: 20,
  paths: [
    { d: 'M0 0h80v64h-80z', color: '#d2caaf' },
    { d: 'M7 7h12v2h-10v9h-2zM73 7h-12v2h10v9h2z', color: '#8f7f5c' },
    { d: 'M0 62.500h80v1.500h-80z', color: '#a89c7c' },
  ],
} as const

export const LOOKS: Look[] = [
  {
    name: 'waterfall', icon: '🌊', label: { uk: 'Водоспад', en: 'Waterfall' },
    theme: {
      colors: COLORS.waterfall,
      backdrop: { scene: `${SCENE}waterfall`, glass: { blur: 1, tint: '#0b202b', opacity: 0.38 } },
      style: {
        Heading: { color: '#9be8dc' },
        UserMessage: { backgroundColor: '#14505ed9', color: '#eefaf8', radius: 10, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#0b2230c4', color: '#eefaf8', radius: 10, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#0b2230c4', color: '#eefaf8', radius: 8, paddingX: 8 },
      },
    },
  },
  {
    name: 'castle', icon: '🏰', label: { uk: 'Зимовий замок', en: 'Winter Castle' },
    theme: {
      colors: COLORS.castle,
      backdrop: { scene: `${SCENE}castle`, glass: { blur: 1, tint: '#0d1631', opacity: 0.44 } },
      style: {
        Heading: { color: '#b4dcf6' },
        UserMessage: { backgroundColor: '#27457ed9', color: '#f0f6fd', radius: 10, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#0e1834c4', color: '#f0f6fd', radius: 10, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#0e1834c4', color: '#f0f6fd', radius: 8, paddingX: 8 },
      },
    },
  },
  {
    name: 'signal', icon: '📡', label: { uk: 'Сигнал', en: 'Signal' },
    theme: {
      colors: COLORS.signal,
      backdrop: placeBackdrop('bridge'),
      style: {
        Heading: { fontFamily: ['mono'], color: '#ff7466' },
        UserMessage: { backgroundColor: '#741a1c', color: '#fff0ec', radius: 1, borderColor: '#d8443a', paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#0d1115dc', color: '#e6ebec', radius: 1, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#0d1115dc', color: '#b8c4c9', fontFamily: ['mono'], radius: 1, paddingX: 8 },
      },
    },
  },
  {
    name: 'noir', icon: '🌂', label: { uk: 'Дощовий нуар', en: 'Rainy Noir' },
    theme: {
      colors: COLORS.noir,
      backdrop: { scene: `${SCENE}noir`, glass: { blur: 1, tint: '#0a0f26', opacity: 0.44 } },
      style: {
        UserMessage: { backgroundColor: '#26357f', color: '#f3f5ff', radius: 4, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#0c1230c8', color: '#e8ecfb', radius: 4, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#0c1230c8', color: '#bcc6ea', radius: 4, paddingX: 8 },
      },
    },
  },
  {
    name: 'eternal', icon: '🌆', label: { uk: 'Безсмертне місто', en: 'Immortal City' },
    theme: {
      colors: COLORS.eternal,
      backdrop: { scene: `${SCENE}eternal`, glass: { blur: 1, tint: '#0e1212', opacity: 0.5 } },
      style: {
        Heading: { fontFamily: ['serif'], color: '#ffce78', letterSpacing: 0.4 },
        UserMessage: { backgroundColor: '#4a3517', color: '#fff3dc', radius: [14, 2, 14, 2], borderColor: '#c98a35', paddingX: 16, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#121614c8', color: '#f4e8d2', radius: [2, 14, 2, 14], paddingX: 16, paddingY: 10 },
        ToolUse: { backgroundColor: '#121614c8', color: '#d2c2a4', radius: 2, paddingX: 8 },
      },
    },
  },
  {
    name: 'pixel-night', icon: '🌙', label: { uk: 'Піксельна ніч', en: 'Pixel Night' },
    theme: {
      colors: COLORS['pixel-night'],
      backdrop: { scene: `${SCENE}pixel-night`, glass: { blur: 1, tint: '#11122b', opacity: 0.4 } },
      style: {
        Text: { fontFamily: ['mono'], fontSize: 14, lineHeight: 22 },
        Heading: { fontFamily: ['mono'], fontWeight: 'bold', color: '#ffd36b' },
        UserMessage: { backgroundColor: '#3b4180', color: '#ffffff', radius: 0, borderColor: '#ffd36b', borderWidth: 3, shadow: { x: 4, y: 4, blur: 0, color: '#00000088' }, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#16173ad0', color: '#eef0ff', radius: 0, borderColor: '#5a62b8', borderWidth: 3, shadow: { x: 4, y: 4, blur: 0, color: '#00000088' }, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#16173ad0', color: '#c5c9f0', fontFamily: ['mono'], radius: 0, paddingX: 8 },
      },
    },
  },
  {
    name: 'midnight', icon: '🌌', label: { uk: 'Опівніч', en: 'Midnight' },
    theme: {
      colors: COLORS.midnight,
      backdrop: { scene: `${SCENE}midnight`, glass: { blur: 1, tint: '#0d141f', opacity: 0.4 } },
      style: {
        UserMessage: { backgroundColor: '#1d4666d9', color: '#eef7fb', radius: 10, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#0b1628c8', color: '#e9f2fa', radius: 10, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#0b1628c8', color: '#cfdfee', radius: 8, paddingX: 8 },
      },
    },
  },
  {
    name: 'train', icon: '🚂', label: { uk: 'Нічний потяг', en: 'Night Train' },
    theme: {
      colors: COLORS.train,
      backdrop: { scene: `${SCENE}train`, glass: { blur: 1, tint: '#150e18', opacity: 0.42 } },
      style: {
        Heading: { fontFamily: ['serif'], color: '#ffc68a' },
        UserMessage: { backgroundColor: '#5c3024e0', color: '#fff3e8', radius: 10, paddingX: 14, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#170f1cc8', color: '#f7ebe2', radius: 10, paddingX: 14, paddingY: 10 },
        ToolUse: { backgroundColor: '#170f1cc8', color: '#d8c4bd', radius: 8, paddingX: 8 },
      },
    },
  },
  {
    name: 'deep', icon: '🐙', label: { uk: 'Підводна станція', en: 'Underwater Station' },
    theme: {
      colors: COLORS.deep,
      backdrop: { scene: `${SCENE}deep`, glass: { blur: 1, tint: '#071a26', opacity: 0.4 } },
      style: {
        Heading: { color: '#8df0e6' },
        UserMessage: { backgroundColor: '#14566fdc', color: '#effbfd', radius: 18, paddingX: 16, paddingY: 10 },
        AssistantMessage: { backgroundColor: '#07202ec8', color: '#e6f6fa', radius: 18, paddingX: 16, paddingY: 10 },
        ToolUse: { backgroundColor: '#07202ec8', color: '#bcd9e2', radius: 12, paddingX: 10 },
      },
    },
  },
  {
    name: 'cruiser', icon: '📟', label: { uk: 'Зоряний крейсер', en: 'Star Cruiser' },
    theme: {
      colors: COLORS.cruiser,
      backdrop: { scene: `${SCENE}cruiser`, glass: { blur: 0, tint: '#d2caaf', opacity: 0 } },
      style: {
        Text: { fontFamily: ['mono'], fontSize: 14, lineHeight: 22 },
        Heading: { fontFamily: ['mono'], color: '#86290c', fontWeight: 'bold', letterSpacing: 1 },
        UserMessage: {
          fill: { gradient: { stops: ['#b04a1c', '#98390f'], angle: 180 } }, backgroundColor: '#a4411a', color: '#fff3dc',
          radius: 12, borderColor: '#f0e6ca', borderWidth: 2, shadow: { y: 2, blur: 6, color: '#2a1a0e66' }, paddingX: 16, paddingY: 11,
        },
        AssistantMessage: { fill: { vector: LOG_SHEET }, backgroundColor: '#d2caaf', color: '#33200f', paddingX: 26, paddingY: 18 },
        ToolUse: { fontFamily: ['mono'], backgroundColor: '#10231c', color: '#9af0b8', radius: 6, borderColor: '#8d979b', borderWidth: 1, paddingX: 10 },
      },
    },
  },
]

export const isOurs = ({ backdrop }: ThemeSetArgs) =>
  typeof backdrop === 'object' && 'scene' in backdrop && backdrop.scene?.startsWith(SCENE) === true
