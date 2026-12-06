import assert from 'node:assert/strict'
import test from 'node:test'
import { deleteRecordCommand } from '../src/outfit/outfitRecordCommand.ts'
import { getGuestOutfitImport } from '../src/outfit/outfitFirestore.ts'

const date = '2026-12-07'
const record = { title: '겨울 산책', style: 'daily', pieces: { top: ['니트', '네이비'] }, photo: '' }
const outfit = { ...record, id: 'coat' }
const empty = { outfits: [], records: {}, favorites: [] }

test('deleting and undoing a record preserve its clothes and leave the outfit collection intact', () => {
  const stored = { ...empty, outfits: [outfit], records: { [date]: record } }
  const command = deleteRecordCommand(date, record)
  const deleted = command.execute(stored)
  assert.equal(deleted.records[date], undefined)
  assert.deepEqual(deleted.outfits, stored.outfits)
  assert.deepEqual(command.undo(deleted), stored)
  assert.equal(command.undo(stored), undefined)
  assert.equal(command.execute({ ...stored, records: { [date]: { ...record, title: '새 기록' } } }), undefined)
})

test('guest import keeps account dates and IDs, copying favorites only for new outfits', () => {
  const account = { ...empty, outfits: [outfit], records: { [date]: record } }
  const other = { ...outfit, id: 'jacket' }
  const guest = {
    outfits: [outfit, other],
    records: { [date]: { ...record, title: '기기 기록' }, '2026-12-08': record },
    favorites: [outfit.id, other.id],
  }
  assert.deepEqual(getGuestOutfitImport(guest, account), {
    outfits: [other], favorites: [other.id], records: { '2026-12-08': record },
  })
})
