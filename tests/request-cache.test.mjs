import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequestCache } from '../server/requestCache.mjs'

test('reuses a completed request before the TTL expires', async (t) => {
  let now = 0
  const cache = createRequestCache(() => now, 100, 2)
  const load = t.mock.fn(() => ({ temperature: 4.5 }))
  const first = cache('grid', load)
  const weather = await first.promise
  assert.equal(first.hit, false)

  now = 99
  const second = cache('grid', load)
  assert.equal(second.hit, true)
  assert.equal(await second.promise, weather)
  assert.equal(load.mock.callCount(), 1)
})

test('loads again when the TTL has expired', async (t) => {
  let now = 0
  const cache = createRequestCache(() => now, 100, 2)
  const load = t.mock.fn(() => now)
  assert.equal(await cache('grid', load).promise, 0)

  now = 100
  const expired = cache('grid', load)
  assert.equal(expired.hit, false)
  assert.equal(await expired.promise, 100)
  assert.equal(load.mock.callCount(), 2)
})

test('shares one pending promise between concurrent requests for the same key', async (t) => {
  const cache = createRequestCache(() => 0, 100, 2)
  const pending = Promise.withResolvers()
  const load = t.mock.fn(() => pending.promise)
  const first = cache('grid', load)
  const second = cache('grid', load)
  assert.equal(second.hit, false)
  assert.equal(second.promise, first.promise)

  pending.resolve('weather')
  assert.equal(await second.promise, 'weather')
  assert.equal(load.mock.callCount(), 1)
})

test('evicts a failed load so the next request can retry', async (t) => {
  const cache = createRequestCache(() => 0, 100, 2)
  const error = new Error('Upstream unavailable')
  const load = t.mock.fn(async () => 'weather')
  load.mock.mockImplementationOnce(async () => { throw error })
  await assert.rejects(cache('grid', load).promise, error)

  const retry = cache('grid', load)
  assert.equal(retry.hit, false)
  assert.equal(await retry.promise, 'weather')
  assert.equal(load.mock.callCount(), 2)
})

test('evicts the oldest inserted key when capacity is exceeded', async () => {
  const cache = createRequestCache(() => 0, 100, 2)
  await cache('first', () => 'first').promise
  await cache('second', () => 'second').promise
  assert.equal(cache('first', () => 'unexpected').hit, true)
  await cache('third', () => 'third').promise

  assert.equal(cache('second', () => 'unexpected').hit, true)
  assert.equal(cache('third', () => 'unexpected').hit, true)
  const evicted = cache('first', () => 'reloaded')
  assert.equal(evicted.hit, false)
  assert.equal(await evicted.promise, 'reloaded')
})
