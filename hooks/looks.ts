import type { ThemeSetArgs } from 'claude-code'

import type { Language, LookName } from '../types'
import { makeColors } from './make-colors.js'

type Anchors = [s0: string, s1: string, s2: string, s3: string, text: string, second: string, muted: string]
type Roles = { accent: string; danger: string; success: string; warning: string; pro: string }

export const problems: string[] = []

const gray = ([s0, s1, s2, s3, text, second, muted]: Anchors) => ({
  gray: { anchors: {
    'surface-0': s0, 'surface-1': s1, 'surface-2': s2, 'surface-3': s3,
    'text-primary': text, 'text-secondary': second, 'text-muted': muted,
  } },
})

const palette = (label: string, roles: Roles, modes: { light?: Anchors; dark?: Anchors }) => {
  const only = modes.light === undefined ? 'dark' : modes.dark === undefined ? 'light' : undefined
  const made = makeColors({
    label,
    roles,
    ...(modes.light && { light: gray(modes.light) }),
    ...(modes.dark && { dark: gray(modes.dark) }),
    ...(only && { only }),
  })
  problems.push(...made.problems.map(line => `${label}: ${line}`))

  return made.theme
}

// Власний початок назви сцени: інший плагін з темою її не впізнає й не намалює замість неї свою.
export const SCENE = 'lofi-space-'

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
      colors: palette('Водоспад', { accent: '#2a8f9e', danger: '#d0584e', success: '#4f9a5a', warning: '#c9963c', pro: '#9a78c8' },
        { dark: ['#0b202b', '#102a37', '#163544', '#1c4050', '#eaf7f6', '#c6dfe0', '#a3c3c8'] }),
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
      colors: palette('Зимовий замок', { accent: '#4a78c4', danger: '#c8485a', success: '#4a9a8a', warning: '#d09a4a', pro: '#8f7cc8' },
        { dark: ['#0d1631', '#14203f', '#1b2b50', '#22355f', '#ecf4fc', '#c4d4ea', '#a0b4d4'] }),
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
      colors: palette('Сигнал', { accent: '#c8343c', danger: '#d8582f', success: '#4d9a8f', warning: '#c98a2e', pro: '#8f7fb8' },
        { dark: ['#0b0e11', '#11161a', '#171d22', '#1e262c', '#e6ebec', '#b8c4c9', '#92a0a7'] }),
      backdrop: { scene: `${SCENE}signal`, glass: { blur: 0, tint: '#0b0e11', opacity: 0.3 } },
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
      colors: palette('Дощовий нуар', { accent: '#5b7be0', danger: '#d0506a', success: '#3fa39c', warning: '#d49a45', pro: '#b06fc4' },
        { dark: ['#0a0f26', '#10173a', '#161e47', '#1b2450', '#e8ecfb', '#bcc6ea', '#97a3d0'] }),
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
      colors: palette('Безсмертне місто', { accent: '#c98a35', danger: '#c4523a', success: '#6f9a63', warning: '#d6a53c', pro: '#5f9a9a' },
        { dark: ['#0e1212', '#161a18', '#1e211d', '#262821', '#f4e8d2', '#d2c2a4', '#ab9c80'] }),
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
      colors: palette('Піксельна ніч', { accent: '#7c86f0', danger: '#dc5a78', success: '#4fb79f', warning: '#d9a83f', pro: '#b57fe0' },
        { dark: ['#11122b', '#191b3b', '#212348', '#282a52', '#eef0ff', '#c5c9f0', '#9fa5d6'] }),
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
      colors: palette('Опівніч', { accent: '#5a8fd6', danger: '#cf5a5a', success: '#4f9e74', warning: '#c7953f', pro: '#8f7fd0' },
        { dark: ['#0d141f', '#131c2a', '#192434', '#1f2b3d', '#e6edf7', '#bccadd', '#96a6bd'] }),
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
      colors: palette('Нічний потяг', { accent: '#c47a3c', danger: '#cc5048', success: '#4f9a7c', warning: '#d2a040', pro: '#8f86cc' },
        { dark: ['#150e18', '#1e1522', '#281c2c', '#322436', '#f7ebe2', '#d8c4bd', '#b39c9c'] }),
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
      colors: palette('Підводна станція', { accent: '#2f8fb0', danger: '#d25a68', success: '#3f9e8a', warning: '#cf9a48', pro: '#a07ad0' },
        { dark: ['#071a26', '#0c2433', '#122f40', '#183a4d', '#e6f6fa', '#bcd9e2', '#94b6c4'] }),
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
      colors: palette('Зоряний крейсер', { accent: '#a8431a', danger: '#a82a22', success: '#2f6a48', warning: '#8a5a10', pro: '#6a4a8a' },
        { light: ['#cdc19c', '#d8cdab', '#e4dbbf', '#e4dbbf', '#2a1a0e', '#49361f', '#59452b'] }),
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
