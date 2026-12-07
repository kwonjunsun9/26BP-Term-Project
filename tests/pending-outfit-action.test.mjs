import assert from 'node:assert/strict'
import test from 'node:test'
import { clearPendingAction, savePendingAction, takePendingAction } from '../src/outfit/pendingOutfitAction.ts'

const key = 'today-outfit.pending-action'
const pieces = { top: ['니트', '네이비'] }
const suggestion = { id: 'warm', styles: ['daily'], pieces, sheet: 'winter', slot: 0 }
const draft = { kind: 'save-draft', draft: { title: '산책', style: 'daily', pieces, photo: '' }, source: 'today', favorite: false }

function mockSessionStorage(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const entries = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (name) => entries.get(name) ?? null,
      setItem: (name, value) => entries.set(name, value),
      removeItem: (name) => entries.delete(name),
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous)
    else delete globalThis.sessionStorage
  })
  return entries
}

test('restores a pending editor, record, or favorite exactly once', (t) => {
  mockSessionStorage(t)
  for (const action of [draft, { kind: 'record', date: '2026-12-07', suggestion }, { kind: 'favorite', suggestion }]) {
    assert.equal(savePendingAction(action, 100), true)
    assert.deepEqual(takePendingAction(600_099), action)
    assert.equal(takePendingAction(600_099), undefined)
  }
})

test('resumes a blank outfit editor in the requested style after login', (t) => {
  mockSessionStorage(t)
  const action = { kind: 'save-draft', source: 'today', draft: { title: '', style: 'work', pieces: {}, photo: '' } }
  assert.equal(savePendingAction(action, 100), true)
  assert.deepEqual(takePendingAction(101), action)
  assert.equal(takePendingAction(101), undefined)
})

test('resumes the selected calendar date, view, and style tab exactly once', (t) => {
  mockSessionStorage(t)
  for (const [view, tab] of [['week', 'work'], ['month', 'favorites']]) {
    const action = { kind: 'open-calendar', date: '2027-01-08', view, tab }
    assert.equal(savePendingAction(action, 100), true)
    assert.deepEqual(takePendingAction(101), action)
    assert.equal(takePendingAction(101), undefined)
  }
})

test('discards an expired or future action', (t) => {
  const entries = mockSessionStorage(t)
  savePendingAction(draft, 100)
  assert.equal(takePendingAction(600_100), undefined)
  assert.equal(entries.has(key), false)
  savePendingAction(draft, 100)
  assert.equal(takePendingAction(99), undefined)
  assert.equal(entries.has(key), false)
})

test('consumes malformed entries without restoring them', (t) => {
  const entries = mockSessionStorage(t)
  for (const payload of [
    '{bad json',
    JSON.stringify({ savedAt: '100', action: draft }),
    JSON.stringify({ savedAt: 100, action: { ...draft, draft: { ...draft.draft, pieces: { top: ['니트'] } } } }),
    JSON.stringify({ savedAt: 100, action: { kind: 'record', date: '2026-02-30', suggestion } }),
    JSON.stringify({ savedAt: 100, action: { kind: 'favorite', suggestion: { ...suggestion, styles: ['unknown'] } } }),
    JSON.stringify({ savedAt: 100, action: { kind: 'open-calendar', date: '2026-02-30', view: 'month', tab: 'daily' } }),
    JSON.stringify({ savedAt: 100, action: { kind: 'open-calendar', date: '2026-12-07', view: 'day', tab: 'daily' } }),
    JSON.stringify({ savedAt: 100, action: { kind: 'open-calendar', date: '2026-12-07', view: 'week', tab: 'unknown' } }),
  ]) {
    entries.set(key, payload)
    assert.equal(takePendingAction(101), undefined)
    assert.equal(entries.has(key), false)
  }
})

test('clears the requested action when login is cancelled', (t) => {
  mockSessionStorage(t)
  savePendingAction(draft, 100)
  clearPendingAction()
  assert.equal(takePendingAction(101), undefined)
})
