export const outfitColors: Record<string, string> = {
  차콜: '#454750', 아이보리: '#e6dac2', 흑청: '#242932', 흰색: '#ffffff',
  올리브: '#676957', 진청: '#254568', 회색: '#86868a', 하늘색: '#a9bbd9',
  검정: '#222429', 오트밀: '#cabda9', 딥그린: '#324739', 네이비: '#1e314e',
  베이지: '#d8bf99', 버건디: '#7c2439', 브라운: '#79523b', 연청: '#84a9c8',
  크림: '#f2ead7', 카키: '#797956', 인디고: '#263d66', 핑크: '#e79fb7', 빨강: '#b72c35', 초록: '#4c774b', 노랑: '#e8c34d',
  중청: '#5379a0', 블루: '#4e6c9b', 라벤더: '#c9bad9', 퍼플: '#6e4a8e', 민트: '#c6e4cb', 오렌지: '#e66a26',
  카멜: '#af784b', 다크브라운: '#4b332c', 틸: '#287b78', 세이지: '#9ca98b',
}

const colorAliases: Record<string, string> = {
  화이트: '흰색', 블랙: '검정', 그레이: '회색', 레드: '빨강', 옐로: '노랑', 그린: '딥그린',
}

export function outfitPaletteName(name: string) {
  return Object.hasOwn(colorAliases, name) ? colorAliases[name] : name
}

export function normalizeHex(value: string) {
  const hex = value.trim().replace(/^#/, '')
  return /^[\da-f]{6}$/i.test(hex) ? '#' + hex.toUpperCase() : ''
}

export function outfitColorValue(name: string) {
  const paletteName = outfitPaletteName(name)
  return Object.hasOwn(outfitColors, paletteName) ? outfitColors[paletteName] : normalizeHex(name)
}

export function colorChipStyle(name: string) {
  const backgroundColor = outfitColorValue(name)
  const [red, green, blue] = [1, 3, 5].map((index) => {
    const channel = parseInt(backgroundColor.slice(index, index + 2), 16) / 255
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
  })
  const luminance = red * .2126 + green * .7152 + blue * .0722
  return { backgroundColor, color: luminance > .179 ? '#000' : '#fff' }
}
