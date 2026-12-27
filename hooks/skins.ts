import type { LookName } from '../types'

// Вигляд панелі для кожної теми: кольори, форма плашок, шрифт і дошка.
export type Skin = {
  bg: string; card: string; strip: string; line: string; hot: string; onHot: string; second: string
  text: string; dim: string; heat: [string, string, string, string, string]
  shape: 'round' | 'pixel' | 'tech' | 'deco' | 'stone' | 'neon' | 'brass'
  letters: 'pixel' | 'sans' | 'serif'
  bar: 'blocks' | 'smooth'
  board: { back: string; grain: [string, string]; edge: string; papers: [string, string, string, string]; ink: string; pattern: 'cork' | 'wood' | 'grid' | 'stone' | 'plain' }
}

export const SKINS: Record<LookName, Skin> = {
  waterfall: {
    bg: '#0a2027', card: '#0d2a32', strip: '#12363f', line: '#2b6f74', hot: '#5fe0c8', onHot: '#04231f', second: '#ffc56b',
    text: '#eefbf7', dim: '#a3cbc9', heat: ['#143b43', '#1d5c5e', '#2b8d85', '#43bda9', '#7df0d8'],
    shape: 'round', letters: 'sans', bar: 'smooth',
    board: { back: '#5a3a22', grain: ['#6b4729', '#482d19'], edge: '#8a5c34', papers: ['#f6ecc9', '#d9efd2', '#cfeceb', '#ffe0bd'], ink: '#22301f', pattern: 'wood' },
  },
  castle: {
    bg: '#0b1330', card: '#101b3e', strip: '#182652', line: '#4a669e', hot: '#9fd0ff', onHot: '#081433', second: '#f0c46a',
    text: '#f0f6ff', dim: '#a9bddf', heat: ['#1a2850', '#2c4480', '#4a70b4', '#74a4e0', '#b4dcff'],
    shape: 'stone', letters: 'serif', bar: 'blocks',
    board: { back: '#26355e', grain: ['#304272', '#1c294c'], edge: '#6d8cc0', papers: ['#f5edd8', '#dbe9fa', '#f3dccf', '#e3e0f6'], ink: '#1b2444', pattern: 'stone' },
  },
  signal: {
    bg: '#0d080b', card: '#150d12', strip: '#22131a', line: '#6e2730', hot: '#ff4a42', onHot: '#1c0204', second: '#ffb44a',
    text: '#fbe9e4', dim: '#c0a0a0', heat: ['#2a1218', '#571a22', '#8f242c', '#cc3236', '#ff6a55'],
    shape: 'tech', letters: 'pixel', bar: 'blocks',
    board: { back: '#1a1a20', grain: ['#26262e', '#141419'], edge: '#6e2730', papers: ['#e8dccb', '#cfd8d6', '#e6c9b8', '#d8d2dc'], ink: '#1c1216', pattern: 'grid' },
  },
  noir: {
    bg: '#080d20', card: '#0d142e', strip: '#141d42', line: '#37539c', hot: '#4ff0ff', onHot: '#032028', second: '#ff7ac8',
    text: '#eef2ff', dim: '#a6b3de', heat: ['#18224a', '#213f72', '#25709c', '#30adc6', '#62f2ff'],
    shape: 'neon', letters: 'sans', bar: 'smooth',
    board: { back: '#33221d', grain: ['#432e26', '#261814'], edge: '#5f4334', papers: ['#f0e4c8', '#e2d3b4', '#d6dbe4', '#ecd2c6'], ink: '#201812', pattern: 'cork' },
  },
  eternal: {
    bg: '#100d09', card: '#19140d', strip: '#241c11', line: '#8a6628', hot: '#f2c25a', onHot: '#201303', second: '#7ccfa4',
    text: '#fbefd6', dim: '#c8b48c', heat: ['#2c2314', '#56401c', '#8c6726', '#c79334', '#ffd674'],
    shape: 'deco', letters: 'serif', bar: 'blocks',
    board: { back: '#17302a', grain: ['#1d3b33', '#12261f'], edge: '#b8893a', papers: ['#fbf0d4', '#f0ddb0', '#e2ead8', '#f6d9b8'], ink: '#2a1d0c', pattern: 'plain' },
  },
  'pixel-night': {
    bg: '#12122e', card: '#1b1c42', strip: '#282a5e', line: '#6d74d8', hot: '#ffd35c', onHot: '#2a1a04', second: '#6ae4b4',
    text: '#f6f4ff', dim: '#b8bcec', heat: ['#26285a', '#3f4596', '#6a5cc8', '#c078d8', '#ffd35c'],
    shape: 'pixel', letters: 'pixel', bar: 'blocks',
    board: { back: '#6b4038', grain: ['#7e4e44', '#57322c'], edge: '#c08868', papers: ['#fff1c8', '#ffd0dc', '#cdf5e0', '#d6dcff'], ink: '#2a1c3a', pattern: 'wood' },
  },
  midnight: {
    bg: '#0a1420', card: '#0f1d2d', strip: '#162a3e', line: '#3d6a86', hot: '#6ff0d0', onHot: '#04241d', second: '#e8bd62',
    text: '#ecf6fb', dim: '#a4bccd', heat: ['#18304a', '#1f5266', '#2c8488', '#48bfa6', '#8cf6d6'],
    shape: 'brass', letters: 'sans', bar: 'smooth',
    board: { back: '#4a3220', grain: ['#5a3e29', '#3a2617'], edge: '#b98d45', papers: ['#f4e6c4', '#dbe8ec', '#e9d8b0', '#d5e6d8'], ink: '#22231f', pattern: 'wood' },
  },
}
