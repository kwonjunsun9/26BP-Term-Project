import assert from 'node:assert/strict'
import test from 'node:test'
import { customPieceValue, isListedPiece, pieceOptionGroups } from '../src/outfit/outfitPieceOptions.ts'

const names = (kind) => pieceOptionGroups[kind].flatMap(({ items }) => items)

test('keeps the editor lists short, unique and within the 8-character name limit', () => {
  assert.deepEqual(Object.keys(pieceOptionGroups), ['outer', 'top', 'bottom', 'shoes'])
  assert.deepEqual(['outer', 'top', 'bottom', 'shoes'].map((kind) => names(kind).length), [21, 20, 20, 10])
  for (const kind of Object.keys(pieceOptionGroups)) {
    const list = names(kind)
    assert.equal(new Set(list).size, list.length, kind)
    assert.ok(list.every((name) => name.length <= 8 && name.trim() === name), kind)
    assert.ok(pieceOptionGroups[kind].every(({ items }) => items.length > 0))
    assert.ok(!list.includes(customPieceValue))
  }
})

test('uses the agreed names for shorts and skirts', () => {
  assert.ok(isListedPiece('bottom', '트레이닝 쇼츠'))
  assert.ok(!isListedPiece('bottom', '운동 반바지'))
  assert.ok(!isListedPiece('bottom', '플리츠 스커트'))
  assert.deepEqual(pieceOptionGroups.bottom.find(({ label }) => label === '스커트').items, ['미디 스커트', '롱스커트', '데님 스커트'])
  assert.ok(!isListedPiece('outer', '울 롱코트'), 'catalog-only names stay outside the list and show as the current name')
})
