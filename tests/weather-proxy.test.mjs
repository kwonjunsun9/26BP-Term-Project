import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { createWeatherMiddleware } from '../server/weatherProxy.mjs'
import observationResponse from './fixtures/kma-ultra-srt-ncst.json' with { type: 'json' }
import forecastResponse from './fixtures/kma-vilage-fcst.json' with { type: 'json' }

const grid = 'nx=60&ny=127'
const now = () => Date.parse('2026-12-07T13:41:00+09:00')

async function startWeatherServer(t, options = {}) {
  const middleware = createWeatherMiddleware({ serviceKey: 'test', now, ...options })
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return `http://127.0.0.1:${server.address().port}/api/weather/current`
}

test('returns MISS then HIT for the same grid without calling upstream again', async (t) => {
  const fetchImpl = t.mock.fn(async (url) => {
    switch (url.pathname.split('/').at(-1)) {
      case 'getUltraSrtNcst': return Response.json(observationResponse)
      case 'getVilageFcst': return Response.json(forecastResponse)
      case 'getMsrstnList': return Response.json({ response: { header: { resultCode: '03' } } })
      default: throw new Error(`Unexpected upstream endpoint: ${url.pathname}`)
    }
  })
  const url = await startWeatherServer(t, { fetchImpl })
  const first = await fetch(`${url}?${grid}`)
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('X-Weather-Cache'), 'MISS')
  const weather = await first.json()
  assert.equal(weather.temperature, 4.5)
  assert.equal(weather.sky, 'sunny')
  const upstreamCalls = fetchImpl.mock.callCount()
  assert.ok(upstreamCalls > 0)

  const second = await fetch(`${url}?${grid}`)
  assert.equal(second.status, 200)
  assert.equal(second.headers.get('X-Weather-Cache'), 'HIT')
  assert.deepEqual(await second.json(), weather)
  assert.equal(fetchImpl.mock.callCount(), upstreamCalls)
})

test('returns 400 for an invalid grid before calling upstream', async (t) => {
  const fetchImpl = t.mock.fn()
  const url = await startWeatherServer(t, { fetchImpl })
  const response = await fetch(`${url}?nx=150&ny=127`)
  assert.equal(response.status, 400)
  assert.equal(fetchImpl.mock.callCount(), 0)
})

test('returns 503 when the service key is missing before calling upstream', async (t) => {
  const fetchImpl = t.mock.fn()
  const url = await startWeatherServer(t, { serviceKey: undefined, fetchImpl })
  const response = await fetch(`${url}?${grid}`)
  assert.equal(response.status, 503)
  assert.equal(fetchImpl.mock.callCount(), 0)
})

test('returns 502 when the KMA observation request fails', async (t) => {
  const fetchImpl = async (url) => {
    if (url.pathname.endsWith('/getUltraSrtNcst')) return new Response(null, { status: 500 })
    return Response.json({ response: { header: { resultCode: '03' } } })
  }
  const url = await startWeatherServer(t, { fetchImpl })
  const response = await fetch(`${url}?${grid}`)
  assert.equal(response.status, 502)
})
