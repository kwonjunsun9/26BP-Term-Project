export const outfitColors: Record<string, string> = {
  화이트: '#ffffff', 크림: '#f2ead7', 베이지: '#d8bf99', 그레이: '#86868a', 차콜: '#454750',
  블랙: '#222429', 흑청: '#242932', 연청: '#84a9c8', 중청: '#5379a0', 진청: '#254568',
  하늘색: '#a9bbd9', 블루: '#4e6c9b', 네이비: '#1e314e', 민트: '#c6e4cb', 그린: '#324739',
  카키: '#797956', 카멜: '#af784b', 브라운: '#79523b', 옐로: '#e8c34d', 오렌지: '#e66a26',
  레드: '#b72c35', 버건디: '#7c2439', 퍼플: '#6e4a8e',
}

const colorAliases: Record<string, string> = {
  흰색: '화이트', 검정: '블랙', 회색: '그레이', 빨강: '레드', 노랑: '옐로', 딥그린: '그린',
}

const legacyColors: Record<string, string> = {
  아이보리: '#e6dac2', 올리브: '#676957', 오트밀: '#cabda9', 인디고: '#263d66', 핑크: '#e79fb7',
  초록: '#4c774b', 라벤더: '#c9bad9', 다크브라운: '#4b332c', 틸: '#287b78', 세이지: '#9ca98b',
}

export function outfitPaletteName(name: string) {
  return Object.hasOwn(colorAliases, name) ? colorAliases[name] : name
}

export function normalizeHex(value: string) {
  const hex = value.trim().replace(/^#/, '')
  return /^[\da-f]{6}$/i.test(hex) ? '#' + hex.toUpperCase() : ''
}

export function outfitColorValue(name: string) {
  if (Object.hasOwn(legacyColors, name)) return legacyColors[name]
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
