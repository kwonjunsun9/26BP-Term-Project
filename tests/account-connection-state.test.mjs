import assert from 'node:assert/strict'
import test from 'node:test'
import { connecting, delayed, ready, failed } from '../src/outfit/accountConnectionState.ts'

const initial = { outfits: [], records: {}, favorites: [] }
const updated = { ...initial, favorites: ['saved'] }

const cases = [
  [connecting(), ['ready', 'failed', 'delayed', 'connecting', 'connecting']],
  [delayed(), ['ready', 'failed', 'delayed', 'failed', 'connecting']],
  [ready(initial), ['ready', 'failed', 'ready', 'ready', 'ready']],
  [failed('load-timeout'), ['failed', 'failed', 'failed', 'failed', 'connecting']],
]

const events = [
  ['data', (state) => state.onData(updated)],
  ['error', (state) => state.onError('permission-denied')],
  ['timeout', (state) => state.onTimeout()],
  ['diagnosis', (state) => state.onDiagnosis('not-found')],
  ['retry', (state) => state.retry()],
]

for (const [state, expected] of cases) {
  events.forEach(([event, fire], index) => {
    test(`${state.name} handles ${event}`, () => {
      const next = fire(state)
      assert.equal(next.name, expected[index])
      if (event === 'data' && next.name === 'ready') assert.equal(next.data, updated)
      else if (next.name === state.name) assert.equal(next, state)
      else if (next.name === 'failed') {
        assert.equal(next.code, event === 'error' ? 'permission-denied' : 'not-found')
      }
    })
  })
}

test('only ready allows account writes and only delayed and failed offer retry', () => {
  assert.deepEqual(cases.map(([state]) => [state.view.ready, state.view.canWrite, state.view.canRetry]), [
    [false, false, false],
    [false, false, true],
    [true, true, false],
    [false, false, true],
  ])
  assert.match(connecting().view.message, /불러오는 중/)
  assert.match(delayed().view.message, /원인을 확인 중/)
  assert.equal(ready(initial).view.message, '')
  assert.match(delayed().onDiagnosis('permission-denied').view.message, /Firestore Rule/)
  assert.match(failed('load-timeout').view.message, /응답을 받지 못했습니다/)
  assert.match(failed('unrecognized').view.message, /불러오지 못했습니다/)
})
