import type { LookName } from '../types'
import { deskClock } from './clock'
import type { Face } from './clock'
import { svg } from './draw'
import { HEADS } from './heads'
import type { Skin } from './skins'

// Рух за вікном і на столі: дощ, сніг, пара, вогники. Поле 224 на 80 клітинок.

const grain = (count: number, seed: number, wide: number, tall: number) =>
  Array.from({ length: count }, (_, i) => [((i + 1) * seed * 7919) % wide, ((i + 1) * seed * 104729) % tall] as const)

// Візерунок намальовано двічі один над одним, тож він падає без шва.
const falling = (name: string, count: number, seed: number, mark: string, seconds: number, color: string, opacity: number, drift = 0) => {
  const d = grain(count, seed, 236, 62).map(([x, y]) => `M${x} ${y}${mark}`).join('')

  return (
    `<style>@keyframes ${name}{to{transform:translate(${drift}px,62px)}}</style><g opacity="${opacity}" style="animation:${name} ${seconds}s steps(62) infinite">` +
    `<path fill="${color}" d="${d}"/><path transform="translate(${-drift} -62)" fill="${color}" d="${d}"/></g>`
  )
}

const steam = (x: number, y: number) =>
  '<style>@keyframes steam{0%{opacity:0;transform:translateY(3px)}40%{opacity:.6}100%{opacity:0;transform:translateY(-7px)}}.steam{animation:steam 4s steps(12) infinite}</style>' +
  `<g fill="#f4f0ea"><path class="steam" d="M${x} ${y}h1v3h-1zM${x + 1} ${y - 3}h1v3h-1z"/><path class="steam" style="animation-delay:-2s" d="M${x + 4} ${y}h1v3h-1zM${x + 3} ${y - 3}h1v3h-1z"/></g>`

const sleep = (x: number, y: number, color: string) =>
  '<style>@keyframes nap{0%{opacity:0;transform:none}25%{opacity:1}100%{opacity:0;transform:translate(8px,-13px)}}.nap{animation:nap 6s steps(18) infinite}</style>' +
  `<g fill="${color}">${[0, 3].map(wait => `<path class="nap" style="animation-delay:-${wait}s" d="M${x} ${y}h4v1h-4zM${x + 2} ${y + 1}h1v1h-1zM${x + 1} ${y + 2}h1v1h-1zM${x} ${y + 3}h4v1h-4z"/>`).join('')}</g>`

const glow = (x: number, y: number, r: number, color: string, seconds: number) =>
  `<radialGradient id="g${x}"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
  `<style>@keyframes warm{0%,100%{opacity:.16}50%{opacity:.34}}</style><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="url(#g${x})" style="animation:warm ${seconds}s steps(16) infinite"/>`

const twinkle = (count: number, seed: number, tall: number) =>
  '<style>@keyframes star{0%,100%{opacity:.1}50%{opacity:1}}</style><g fill="#fff">' +
  [0, 1, 2].map(k => `<path style="animation:star ${4 + k}s ease-in-out ${-k * 1.3}s infinite" d="${grain(count, seed + k * 2, 214, tall).map(([x, y]) => `M${x + 5} ${y + 5}h1v1h-1z`).join('')}"/>`).join('') + '</g>'

const flame = (x: number, y: number, wait: number) =>
  `<g transform="translate(${x} ${y})"><g style="animation:fire 1.8s steps(4) ${wait}s infinite;transform-origin:2px 6px"><path fill="#ff9a2e" d="M1 0h1v1h1v2h1v3h-4v-3h1z"/><path fill="#fff0a8" d="M1 3h2v3h-2z"/></g></g>`

const petals = '<style>@keyframes petal{to{transform:translate(-60px,66px)}}</style>' +
  grain(9, 5, 180, 40).map(([x], i) => `<path fill="${i % 2 ? '#ffb8dc' : '#f08cc0'}" style="animation:petal ${9 + (i % 4)}s linear ${-i * 1.7}s infinite" d="M${x + 50} -3h2v1h-2zM${x + 51} -2h2v1h-2z"/>`).join('')

const cars = '<style>@keyframes car{from{transform:translateX(-12px)}to{transform:translateX(236px)}}</style>' +
  [[14, 17, '#ffe6a0', 0], [22, 23, '#ffb060', -9], [30, 19, '#fff4d0', -5]].map(([y, time, color, wait]) =>
    `<g style="animation:car ${time}s linear ${wait}s infinite"><path fill="#1a1610" d="M0 ${y}h7v2h-7z"/><path fill="${color}" d="M6 ${y}h2v1h-2z"/><path fill="#e0503a" d="M-1 ${y}h1v1h-1z"/></g>`).join('')

const wave = '<style>@keyframes wave{to{transform:translateX(-14px)}}</style><svg x="8" y="30" width="30" height="22" viewBox="0 0 30 22" overflow="hidden">' +
  '<path fill="none" stroke="#ff5a48" stroke-width="1.2" style="animation:wave 1.6s linear infinite" d="M0 11q3.500-14 7 0t7 0 7 0 7 0 7 0 7 0 7 0"/></svg>'

const OUTSIDE: Partial<Record<LookName, string>> = {
  waterfall:
    `<svg x="80" y="5" width="94" height="58" viewBox="80 5 94 58" overflow="hidden">${falling('fall', 34, 3, 'h1v7h-1z', 1.7, '#e8fbff', 0.4)}</svg>` +
    '<style>@keyframes mist{0%,100%{transform:none}50%{transform:translateX(9px)}}</style><g fill="#e8fbff" opacity=".2" style="animation:mist 11s steps(16) infinite"><ellipse cx="112" cy="60" rx="40" ry="6"/><ellipse cx="160" cy="61" rx="26" ry="5"/></g>',
  castle: falling('far', 46, 3, 'h1v1h-1z', 13, '#cfe2ff', 0.7, -9) + falling('near', 18, 7, 'h2v2h-2z', 8, '#ffffff', 0.85, -14),
  signal: twinkle(7, 3, 44) + falling('dust', 20, 5, 'h2v1h-2z', 15, '#ffb8a0', 0.4, -40),
  noir: falling('rain', 52, 3, 'h1v5h-1z', 0.9, '#a8c8ff', 0.42, -6) + falling('drops', 14, 11, 'h1v2h-1z', 6, '#d8ecff', 0.5),
  eternal: cars,
  'pixel-night': twinkle(8, 3, 34) + petals,
  midnight: twinkle(9, 3, 26) + '<style>@keyframes sky{0%,100%{opacity:0}50%{opacity:.42}}</style><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#6ff0d0" stop-opacity="0"/><stop offset=".6" stop-color="#6ff0d0" stop-opacity=".6"/><stop offset="1" stop-color="#6ff0d0" stop-opacity="0"/></linearGradient><path fill="url(#sky)" style="animation:sky 9s steps(16) infinite" d="M0 10h224v46h-224z"/>',
}

const ONTOP: Partial<Record<LookName, string>> = {
  waterfall: glow(27, 21, 34, '#ffc870', 6) + steam(15, 48) + sleep(166, 38, '#fff4dc'),
  castle: '<style>@keyframes fire{0%{transform:none}25%{transform:scaleY(1.14)}50%{transform:skewX(5deg)}75%{transform:scaleY(.9)}}</style>' + flame(11, 18, 0) + flame(24, 14, -0.6) + flame(37, 19, -1.2) + glow(26, 22, 36, '#ffc060', 4),
  signal: wave + glow(64, 48, 26, '#ff4a3a', 5) + steam(145, 48),
  noir: glow(37, 46, 34, '#ffc870', 8) + sleep(170, 38, '#a8c8ff'),
  eternal: glow(26, 46, 34, '#ffe090', 8),
  'pixel-night': glow(28, 44, 32, '#ffc8a0', 6) + sleep(196, 34, '#ffffff'),
  midnight: glow(25, 38, 34, '#ffd080', 5),
}

export const sceneHead = (name: LookName, skin: Skin, face: Face) => {
  const { view, desk } = HEADS[name]!
  const digits = face.phase === 'break' ? skin.second : skin.hot

  return svg(224, 80, (
    '<g stroke-width="1.04" shape-rendering="crispEdges">' +
    `<g transform="translate(0 .5)">${view}</g><svg width="224" height="66" viewBox="0 0 224 66" overflow="hidden">${OUTSIDE[name] ?? ''}</svg>` +
    `<g transform="translate(0 .5)">${desk}</g>${deskClock(digits, face)}${ONTOP[name] ?? ''}</g>`
  ))
}
