import { getKmaTimes, toCurrentWeather } from './kmaWeatherAdapter.mjs'

const endpoint = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/'
const cacheDuration = 120_000
const cacheLimit = 256

async function requestItems(fetchImpl, serviceKey, operation, { nx, ny }, times, numOfRows) {
  for (const time of times) {
    const url = new URL(operation, endpoint)
    url.search = new URLSearchParams({
      serviceKey, ...time, nx, ny, dataType: 'JSON', pageNo: '1', numOfRows,
    })
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(5_000), redirect: 'error' })
    if (!response.ok) throw new Error('KMA request failed')

    const { response: payload } = await response.json()
    const code = payload?.header?.resultCode
    if (code === '03') continue
    const items = payload?.body?.items?.item
    if (code !== '00' || !Array.isArray(items)) throw new Error('Invalid KMA response')
    if (items.length) return items
  }

  return []
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

export function createWeatherMiddleware({ serviceKey, fetchImpl = fetch, now = Date.now } = {}) {
  let key = serviceKey?.trim()
  if (key) {
    try {
      key = decodeURIComponent(key)
    } catch {
      // URLSearchParams can also encode keys supplied as raw text.
    }
  }
  const cache = new Map()
  const pending = new Map()

  async function getWeather(grid, timestamp) {
    const { observations, forecasts, nextHour } = getKmaTimes(timestamp)
    const [observed, forecast] = await Promise.all([
      requestItems(fetchImpl, key, 'getUltraSrtNcst', grid, observations, '10'),
      requestItems(fetchImpl, key, 'getVilageFcst', grid, forecasts, '100'),
    ])
    if (!observed.length) throw new Error('No KMA observations')
    return toCurrentWeather(observed, forecast, nextHour)
  }

  return async function weatherMiddleware(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname !== '/api/weather/current') return next()
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return sendJson(res, 405, { error: 'GET 요청만 지원합니다.' })
    }

    const rawX = url.searchParams.get('nx')
    const rawY = url.searchParams.get('ny')
    const nx = Number(rawX)
    const ny = Number(rawY)
    if (!/^\d{1,3}$/.test(rawX) || !/^\d{1,3}$/.test(rawY) || nx < 1 || nx > 149 || ny < 1 || ny > 253) {
      return sendJson(res, 400, { error: '날씨 조회 격자가 올바르지 않아요.' })
    }
    if (!key) return sendJson(res, 503, { error: '기상청 API 키가 설정되지 않았어요.' })

    const gridKey = `${nx},${ny}`
    const timestamp = now()
    const cached = cache.get(gridKey)
    if (cached && cached.expiresAt > timestamp) {
      res.setHeader('X-Weather-Cache', 'HIT')
      return sendJson(res, 200, cached.weather)
    }
    cache.delete(gridKey)

    try {
      let request = pending.get(gridKey)
      if (!request) {
        request = getWeather({ nx, ny }, timestamp).then((weather) => {
          if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value)
          cache.set(gridKey, { weather, expiresAt: now() + cacheDuration })
          return weather
        }).finally(() => pending.delete(gridKey))
        pending.set(gridKey, request)
      }
      const weather = await request
      res.setHeader('X-Weather-Cache', 'MISS')
      return sendJson(res, 200, weather)
    } catch {
      return sendJson(res, 502, { error: '기상청 날씨를 불러오지 못했어요.' })
    }
  }
}
