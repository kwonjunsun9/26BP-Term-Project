import assert from 'node:assert/strict'
import test from 'node:test'
import { validateOutfitDraft } from '../src/outfit/outfitValidation.ts'
import { catalogDraft, catalogName, invalidDrafts, photoAtLimit } from './fixtures/outfit-validation-cases.mjs'

test('accepts saved recommendation pieces, optional values and exact size limits', () => {
  assert.equal(catalogName.length, 19)
  assert.deepEqual(validateOutfitDraft(catalogDraft), { ok: true })
  assert.deepEqual(validateOutfitDraft({
    title: '가'.repeat(8),
    style: 'formal',
    pieces: { outer: ['가'.repeat(20), '가'.repeat(32)], top: ['니트', ''] },
    photo: photoAtLimit,
  }), { ok: true })
})

for (const { label, field, changes } of invalidDrafts) {
  test(`rejects ${label} before saving the draft`, () => {
    const result = validateOutfitDraft({ ...catalogDraft, ...changes })
    assert.equal(result.ok, false)
    assert.equal(result.field, field)
    assert.ok(result.message)
  })
}
