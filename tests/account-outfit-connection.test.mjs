import assert from 'node:assert/strict'
import test from 'node:test'
import { checkAccountOutfitConnection, diagnoseAccountOutfits, subscribeAccountOutfits } from '../src/outfit/accountOutfitConnection.ts'

const account = { outfits: [], records: {}, favorites: [] }

test('subscription forwards snapshots and errors as events until it is closed', (t) => {
  const unsubscribe = t.mock.fn()
  const onData = t.mock.fn()
  const onError = t.mock.fn()
  let publish
  let fail
  const stop = subscribeAccountOutfits({}, 'owner', {
    observe(_db, _uid, data, error) {
      publish = data
      fail = error
      return unsubscribe
    },
    onData, onError,
  })

  publish(account)
  fail(Object.assign(new Error(), { code: 'unauthenticated' }))
  fail(new Error())
  stop()
  publish(account)
  fail(Object.assign(new Error(), { code: 'permission-denied' }))
  assert.deepEqual(onData.mock.calls.map(({ arguments: args }) => args), [[account]])
  assert.deepEqual(onError.mock.calls.map(({ arguments: args }) => args), [['unauthenticated'], ['unavailable']])
  assert.equal(unsubscribe.mock.callCount(), 1)
})

test('diagnosis returns its code and clears its deadline', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const onDiagnosis = t.mock.fn()
  diagnoseAccountOutfits(async () => 'permission-denied', onDiagnosis)
  await Promise.resolve()
  t.mock.timers.tick(5_000)
  assert.deepEqual(onDiagnosis.mock.calls.map(({ arguments: args }) => args), [['permission-denied']])
})

test('canceling diagnosis aborts the request and suppresses its late result', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = Promise.withResolvers()
  const diagnose = t.mock.fn(() => pending.promise)
  const onDiagnosis = t.mock.fn()
  const stop = diagnoseAccountOutfits(diagnose, onDiagnosis)
  stop()
  assert.equal(diagnose.mock.calls[0].arguments[0].aborted, true)
  pending.resolve('not-found')
  await pending.promise
  t.mock.timers.tick(5_000)
  assert.equal(onDiagnosis.mock.callCount(), 0)
})

test('an unfinished diagnosis reports a single timeout and aborts the request', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = Promise.withResolvers()
  const diagnose = t.mock.fn(() => pending.promise)
  const onDiagnosis = t.mock.fn()
  diagnoseAccountOutfits(diagnose, onDiagnosis)
  t.mock.timers.tick(4_999)
  assert.equal(onDiagnosis.mock.callCount(), 0)
  t.mock.timers.tick(1)
  assert.equal(diagnose.mock.calls[0].arguments[0].aborted, true)
  pending.resolve('not-found')
  await pending.promise
  assert.deepEqual(onDiagnosis.mock.calls.map(({ arguments: args }) => args), [['load-timeout']])
})

test('an unavailable diagnosis falls back to the connection timeout message code', async (t) => {
  const onDiagnosis = t.mock.fn()
  diagnoseAccountOutfits(async () => undefined, onDiagnosis)
  diagnoseAccountOutfits(async () => { throw new Error('offline') }, onDiagnosis)
  await Promise.resolve()
  assert.deepEqual(onDiagnosis.mock.calls.map(({ arguments: args }) => args), [['load-timeout'], ['load-timeout']])
})

test('maps REST diagnosis responses and sends the authenticated read to both collections', async (t) => {
  const cases = [
    [200, undefined, 'listen-timeout'],
    [404, undefined, 'not-found'],
    [401, undefined, 'unauthenticated'],
    [403, 'SERVICE_DISABLED', 'service-disabled'],
    [403, 'API_KEY_SERVICE_BLOCKED', 'service-disabled'],
    [403, undefined, 'permission-denied'],
    [500, undefined, 'unavailable'],
  ]
  const signal = new AbortController().signal
  for (const [status, reason, expected] of cases) {
    const fetchImpl = t.mock.fn(async () => reason
      ? Response.json({ error: { details: [{ reason }] } }, { status })
      : new Response(null, { status }))
    const result = await checkAccountOutfitConnection('https://example.test', 'demo', 'owner', 'test-token', signal, fetchImpl)
    assert.equal(result, expected)
    assert.equal(fetchImpl.mock.callCount(), 2)
    for (const [index, kind] of ['records', 'outfits'].entries()) {
      const [url, options] = fetchImpl.mock.calls[index].arguments
      assert.match(url, new RegExp(`/users/owner/${kind}\\?`))
      assert.equal(options.headers.Authorization, 'Bearer test-token')
      assert.equal(options.signal, signal)
    }
  }
})
