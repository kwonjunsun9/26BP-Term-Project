// 코디 사진은 카드에서 정사각형으로 보이므로, 올릴 때 정사각형 영역을 골라 그 부분만 저장한다.
// 위치는 원본 사진의 픽셀 좌표(가운데 점)와 확대 배율로 기억해서 화면 크기가 바뀌어도 같은 영역을 가리킨다.

export type PhotoSize = { width: number; height: number }
export type PhotoCrop = { zoom: number; centerX: number; centerY: number }
export type CropRect = { x: number; y: number; size: number }

export const maxCropZoom = 4

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value))
}

/** 확대 배율에서 자르기 칸 한 변이 원본 사진의 몇 픽셀인지 */
function cropSide({ width, height }: PhotoSize, zoom: number) {
  return Math.min(width, height) / zoom
}

export function initialCrop(size: PhotoSize): PhotoCrop {
  return { zoom: 1, centerX: size.width / 2, centerY: size.height / 2 }
}

/** 자르기 칸이 사진 밖으로 나가지 않도록 배율과 위치를 맞춘다. */
export function clampCrop(size: PhotoSize, crop: PhotoCrop): PhotoCrop {
  const zoom = clamp(Number.isFinite(crop.zoom) ? crop.zoom : 1, 1, maxCropZoom)
  const half = cropSide(size, zoom) / 2
  return {
    zoom,
    centerX: clamp(crop.centerX, half, size.width - half),
    centerY: clamp(crop.centerY, half, size.height - half),
  }
}

/** 화면에서 끈 거리(자르기 칸 한 변을 1로 본 비율)만큼 사진을 옮긴다. 사진을 오른쪽으로 끌면 왼쪽 부분이 보인다. */
export function panCrop(size: PhotoSize, crop: PhotoCrop, dx: number, dy: number) {
  const side = cropSide(size, crop.zoom)
  return clampCrop(size, { ...crop, centerX: crop.centerX - dx * side, centerY: crop.centerY - dy * side })
}

/** 가운데를 유지한 채 배율만 바꾼다. */
export function zoomCrop(size: PhotoSize, crop: PhotoCrop, zoom: number) {
  return clampCrop(size, { ...crop, zoom })
}

/** 저장할 원본 영역(픽셀) */
export function cropRect(size: PhotoSize, crop: PhotoCrop): CropRect {
  const { zoom, centerX, centerY } = clampCrop(size, crop)
  const side = cropSide(size, zoom)
  return { x: centerX - side / 2, y: centerY - side / 2, size: side }
}

/** 자르기 칸(정사각형)을 100%로 볼 때 사진을 놓을 위치와 크기(%) */
export function cropPreviewBox(size: PhotoSize, crop: PhotoCrop) {
  const { x, y, size: side } = cropRect(size, crop)
  const percent = (value: number) => (value / side) * 100
  return { left: -percent(x), top: -percent(y), width: percent(size.width), height: percent(size.height) }
}
