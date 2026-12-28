import type { LookName } from '../types'

// Вигляд панелі для кожної теми: кольори, форма плашок, шрифт і дошка.
export type Skin = {
  bg: string; card: string; strip: string; line: string; hot: string; onHot: string; second: string
  text: string; dim: string; heat: [string, string, string, string, string]
  shape: 'round' | 'pixel' | 'tech' | 'deco' | 'stone' | 'neon' | 'brass' | 'ticket' | 'bubble' | 'console'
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
    bg: '#0b0e11', card: '#12171b', strip: '#1a2126', line: '#52626b', hot: '#ff4a3e', onHot: '#1c0402', second: '#e0b04a',
    text: '#eef2f3', dim: '#aab7bd', heat: ['#1d2429', '#4c1c1e', '#852426', '#c2332e', '#ff6a55'],
    shape: 'tech', letters: 'pixel', bar: 'blocks',
    board: { back: '#20272c', grain: ['#2a3339', '#181e22'], edge: '#52626b', papers: ['#dfe4e2', '#c9d3d7', '#e3cdbd', '#d9d6c4'], ink: '#14181b', pattern: 'grid' },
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
  train: {
    bg: '#150d18', card: '#1f1422', strip: '#2f1c26', line: '#80503c', hot: '#ffb066', onHot: '#2a1204', second: '#8fc4ff',
    text: '#fdf0e4', dim: '#cfb3a8', heat: ['#33202a', '#5f3630', '#925234', '#cc7d40', '#ffbe78'],
    shape: 'ticket', letters: 'serif', bar: 'blocks',
    board: { back: '#4a2a20', grain: ['#5a352a', '#381e17'], edge: '#b07a4a', papers: ['#f8ecd0', '#f2d6b8', '#d8e4ee', '#dfe8d2'], ink: '#2a1712', pattern: 'cork' },
  },
  deep: {
    bg: '#061a26', card: '#0a2433', strip: '#103345', line: '#2f7590', hot: '#ff9db0', onHot: '#360a1c', second: '#6fe8e0',
    text: '#ecfafd', dim: '#a0c6d4', heat: ['#123a4c', '#1c5f74', '#2c8f9c', '#58c8c4', '#a6f6ea'],
    shape: 'bubble', letters: 'sans', bar: 'smooth',
    board: { back: '#0f3546', grain: ['#174557', '#0a2836'], edge: '#5aa6b8', papers: ['#f2f0dc', '#ffd9dc', '#cdeeea', '#d9dcf6'], ink: '#0c2632', pattern: 'grid' },
  },
  cruiser: {
    bg: '#cfc4a2', card: '#e2d9bd', strip: '#d2c5a0', line: '#83734f', hot: '#a8431a', onHot: '#fff3dc', second: '#2c6646',
    text: '#2a1a0e', dim: '#5c482e', heat: ['#c2b58f', '#cf9a66', '#c06a30', '#a4411a', '#6e210a'],
    shape: 'console', letters: 'pixel', bar: 'blocks',
    board: { back: '#a8481f', grain: ['#b25428', '#973d17'], edge: '#d9dcd6', papers: ['#d9d1b6', '#e9e0c4', '#c9d2bf', '#ecd2ac'], ink: '#33200f', pattern: 'plain' },
  },
}
