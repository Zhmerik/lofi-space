import type { LookName } from '../types'
import { icon, outline, svg, words } from './draw'
import { SKINS } from './skins'
import type { Skin } from './skins'
import { THUMBS } from './thumbs'

// Плашка теми: справжній кадр сцени, а рамка й літери такі, якою стане панель.
export const themeCard = (name: LookName, label: string, isOn: boolean, onWord: string, scene: string = name) => {
  const skin = SKINS[name]
  const { base, art } = THUMBS[scene]!
  // Картка завжди темна, тож світлій темі потрібна яскравіша позначка.
  const mark = skin.shape === 'console' ? '#ffb27a' : skin.hot
  const edge = outline(skin, 2, 2, 476, 86)

  return svg(480, 90, (
    `<defs><linearGradient id="f"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${base}" stop-opacity="0"/></linearGradient><clipPath id="k"><path d="${edge}"/></clipPath></defs>` +
    `<g clip-path="url(#k)"><path fill="${base}" d="M0 0h480v90h-480z"/>` +
    `<g transform="translate(160 1.25) scale(2.5)" stroke-width="1.12" shape-rendering="crispEdges">${art}</g>` +
    '<path fill="url(#f)" d="M159 0h190v90h-190z"/></g>' +
    `<path fill="none" stroke="${isOn ? skin.hot : skin.line}" stroke-width="${isOn ? 4 : 2}" d="${edge}"/>` +
    words(skin, label, 22, isOn ? 26 : 37, 15, '#ffffff', 'start', true) + (isOn ? icon(skin, 'check', 20, 54, 18, mark) + words(skin, onWord, 44, 58, 10, mark) : '')
  ))
}

// Маленька плашка сцени всередині теми: кадр, а під ним номер і назва.
export const placeCard = (skin: Skin, scene: string, number: number, label: string, isOn: boolean) => {
  const { base, art } = THUMBS[scene]!
  const edge = outline(skin, 2, 2, 152, 76)

  return svg(156, 80, (
    `<defs><clipPath id="k"><path d="${edge}"/></clipPath></defs><g clip-path="url(#k)"><path fill="${base}" d="M0 0h156v80h-156z"/>` +
    `<g transform="translate(-14 .8) scale(1.6)" stroke-width="1.12" shape-rendering="crispEdges">${art}</g>` +
    `<path fill="${isOn ? skin.hot : skin.card}" d="M0 56h156v24h-156z"/></g>` +
    `<path fill="none" stroke="${isOn ? skin.hot : skin.line}" stroke-width="${isOn ? 4 : 2}" d="${edge}"/>` +
    words(skin, `${number} ${label}`, 78, 62, 10.5, isOn ? skin.onHot : skin.text, 'middle')
  ))
}
