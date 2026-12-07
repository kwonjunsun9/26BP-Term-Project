import assert from 'node:assert/strict'
import test from 'node:test'
import { accountReadMessage, checkAccountOutfitConnection, subscribeAccountOutfits } from '../src/outfit/accountOutfitConnection.ts'

const account = { outfits: [], records: {}, favorites: [] }

function startConnection(t, diagnose) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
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
    onData, onError, diagnose,
  })
  t.after(stop)
  return { publish, fail, onData, onError, stop, unsubscribe }
}

test('first account data cancels the connection timeout', (t) => {
  const diagnose = t.mock.fn()
  const { publish, onData, onError } = startConnection(t, diagnose)
  publish(account)
  t.mock.timers.tick(10_000)
  assert.deepEqual(onData.mock.calls[0].arguments, [account])
  assert.equal(onError.mock.callCount(), 0)
  assert.equal(diagnose.mock.callCount(), 0)
})

test('starts diagnosis after ten seconds and displays its result', async (t) => {
  const diagnose = t.mock.fn(async () => 'permission-denied')
  const { onError } = startConnection(t, diagnose)
  t.mock.timers.tick(9_999)
  assert.equal(diagnose.mock.callCount(), 0)
  t.mock.timers.tick(1)
  assert.match(onError.mock.calls[0].arguments[0], /응답을 받지 못했어요/)
  await Promise.resolve()
  assert.equal(diagnose.mock.callCount(), 1)
  assert.equal(onError.mock.calls[1].arguments[0], accountReadMessage('permission-denied'))
})

test('ignores a diagnosis that finishes after account data arrives', async (t) => {
  const pending = Promise.withResolvers()
  const diagnose = t.mock.fn(() => pending.promise)
  const { publish, onData, onError } = startConnection(t, diagnose)
  t.mock.timers.tick(10_000)
  const [signal] = diagnose.mock.calls[0].arguments
  publish(account)
  assert.equal(signal.aborted, true)
  pending.resolve('permission-denied')
  await pending.promise
  assert.deepEqual(onData.mock.calls[0].arguments, [account])
  assert.equal(onError.mock.callCount(), 1)
})

test('a subscription error cancels diagnosis and prevents late data', (t) => {
  const diagnose = t.mock.fn()
  const { publish, fail, onData, onError } = startConnection(t, diagnose)
  fail(Object.assign(new Error(), { code: 'unauthenticated' }))
  publish(account)
  t.mock.timers.tick(10_000)
  assert.equal(diagnose.mock.callCount(), 0)
  assert.equal(onData.mock.callCount(), 0)
  assert.equal(onError.mock.calls[0].arguments[0], accountReadMessage('unauthenticated'))
})

test('unsubscribing cancels in-flight diagnosis and ignores late callbacks', async (t) => {
  const pending = Promise.withResolvers()
  const diagnose = t.mock.fn(() => pending.promise)
  const { publish, fail, onData, onError, stop, unsubscribe } = startConnection(t, diagnose)
  t.mock.timers.tick(10_000)
  stop()
  assert.equal(unsubscribe.mock.callCount(), 1)
  assert.equal(diagnose.mock.calls[0].arguments[0].aborted, true)
  publish(account)
  fail(new Error())
  pending.resolve('not-found')
  await pending.promise
  assert.equal(onData.mock.callCount(), 0)
  assert.equal(onError.mock.callCount(), 1)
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
