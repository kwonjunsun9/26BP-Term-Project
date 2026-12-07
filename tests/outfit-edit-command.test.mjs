import assert from 'node:assert/strict'
import test from 'node:test'
import { restoreDeletedOutfit, undoOutfitEdit, undoRecordEdit } from '../src/outfit/outfitEditCommand.ts'
import { deleteRecordCommand } from '../src/outfit/outfitRecordCommand.ts'

const date = '2026-12-07'
const before = { id: 'one', title: '이전 코디', style: 'daily', pieces: { top: ['니트', '네이비'] }, photo: '' }
const after = { ...before, title: '새 코디' }
const other = { ...before, id: 'two' }
const originalRecord = { title: before.title, style: before.style, pieces: before.pieces, photo: '', outfitId: before.id }
const updatedRecord = { ...originalRecord, title: after.title }

test('separate undos apply to the current data and preserve intervening favorites', () => {
  const removed = deleteRecordCommand(date, originalRecord)
  const current = { outfits: [structuredClone(after), other], records: {}, favorites: ['one', 'two'] }
  const restoredRecord = removed.undo(current)
  assert.equal(restoredRecord.records[date], originalRecord)
  const restoredOutfit = undoOutfitEdit(restoredRecord, before, after)
  assert.deepEqual(restoredOutfit, { outfits: [before, other], records: { [date]: originalRecord }, favorites: ['one', 'two'] })
})

test('card deletion undo restores favorite state while preserving other cards and refuses an existing id', () => {
  const current = { outfits: [other], records: { [date]: originalRecord }, favorites: ['two'] }
  const next = restoreDeletedOutfit(current, before, 0, true)
  assert.deepEqual(next, { ...current, outfits: [before, other], favorites: ['two', 'one'] })
  assert.equal(restoreDeletedOutfit(next, after, 0, false), undefined)
})

test('record edit undo restores both snapshots only when both still match', () => {
  const current = { outfits: [after, other], records: { [date]: updatedRecord }, favorites: ['one'] }
  assert.deepEqual(undoRecordEdit(current, date, originalRecord, updatedRecord, before, after), {
    ...current, outfits: [before, other], records: { [date]: originalRecord },
  })
  assert.equal(undoRecordEdit({ ...current, outfits: [before, other] }, date, originalRecord, updatedRecord, before, after), undefined)
  assert.equal(undoRecordEdit({ ...current, records: { [date]: originalRecord } }, date, originalRecord, updatedRecord, before, after), undefined)
})

test('undo removes an outfit created by a record edit only if it is still unreferenced', () => {
  const legacyRecord = { ...originalRecord, outfitId: undefined }
  const current = { outfits: [after, other], records: { [date]: updatedRecord }, favorites: [] }
  assert.deepEqual(undoRecordEdit(current, date, legacyRecord, updatedRecord, undefined, after), {
    ...current, outfits: [other], records: { [date]: legacyRecord },
  })
  assert.equal(undoRecordEdit({ ...current, favorites: ['one'] }, date, legacyRecord, updatedRecord, undefined, after), undefined)
  assert.equal(undoRecordEdit({ ...current, records: { ...current.records, '2026-12-08': updatedRecord } },
    date, legacyRecord, updatedRecord, undefined, after), undefined)
})
