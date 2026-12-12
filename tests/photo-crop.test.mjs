import assert from 'node:assert/strict'
import test from 'node:test'
import { clampCrop, cropPreviewBox, cropRect, initialCrop, maxCropZoom, panCrop, zoomCrop } from '../src/outfit/photoCrop.ts'

const portrait = { width: 3000, height: 4000 }

test('starts with the largest centered square', () => {
  assert.deepEqual(cropRect(portrait, initialCrop(portrait)), { x: 0, y: 500, size: 3000 })
})

test('dragging moves the square but never past the photo edges', () => {
  const start = initialCrop(portrait)
  // 사진을 아래로 끌면 위쪽 부분이 보인다.
  assert.deepEqual(cropRect(portrait, panCrop(portrait, start, 0, .1)), { x: 0, y: 200, size: 3000 })
  assert.deepEqual(cropRect(portrait, panCrop(portrait, start, 0, 5)), { x: 0, y: 0, size: 3000 })
  assert.deepEqual(cropRect(portrait, panCrop(portrait, start, 0, -5)), { x: 0, y: 1000, size: 3000 })
  // 세로 사진은 가로로 움직일 여유가 없다.
  assert.equal(cropRect(portrait, panCrop(portrait, start, -1, 0)).x, 0)
})

test('zoom keeps the center, stays between 1x and the maximum, and pulls back inside the photo', () => {
  const zoomed = zoomCrop(portrait, initialCrop(portrait), 2)
  assert.deepEqual(cropRect(portrait, zoomed), { x: 750, y: 1250, size: 1500 })
  assert.equal(zoomCrop(portrait, zoomed, 99).zoom, maxCropZoom)
  assert.equal(zoomCrop(portrait, zoomed, .2).zoom, 1)
  assert.equal(clampCrop(portrait, { zoom: Number.NaN, centerX: 0, centerY: 0 }).zoom, 1)

  const corner = panCrop(portrait, zoomed, 5, 5)
  assert.deepEqual(cropRect(portrait, corner), { x: 0, y: 0, size: 1500 })
  // 모서리에서 축소하면 칸이 사진 밖으로 나가지 않게 안쪽으로 당겨진다.
  assert.deepEqual(cropRect(portrait, zoomCrop(portrait, corner, 1)), { x: 0, y: 0, size: 3000 })
})

test('preview box places the photo so the chosen square fills the frame', () => {
  const crop = panCrop(portrait, zoomCrop(portrait, initialCrop(portrait), 2), .5, .5)
  const { x, y, size } = cropRect(portrait, crop)
  const box = cropPreviewBox(portrait, crop)
  assert.deepEqual(box, { left: -x / size * 100, top: -y / size * 100, width: 200, height: portrait.height / size * 100 })
})
