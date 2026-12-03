import { createEnvironmentalWeather } from './environmentalWeather.mjs'
import { getWeatherForecast } from './kmaForecast.mjs'
import { getKmaTimes, toCurrentWeather, toDailyTemperatures } from './kmaWeatherAdapter.mjs'

const villageService = 'VilageFcstInfoService_2.0'
const midTermService = 'MidFcstInfoService'
const cacheDuration = 120_000
const forecastPageSize = 1000

async function requestPage(fetchImpl, serviceKey, service, operation, params) {
  const url = new URL(`https://apis.data.go.kr/1360000/${service}/${operation}`)
  url.search = new URLSearchParams({ serviceKey, dataType: 'JSON', pageNo: '1', ...params })
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(5_000), redirect: 'error' })
  if (!response.ok) throw new Error('KMA request failed')

  const { response: payload } = await response.json()
  const code = payload?.header?.resultCode
  if (code === '03') return { items: [], pages: 1 }
  const body = payload?.body
  const items = body?.items?.item
  if (code !== '00' || !Array.isArray(items)) throw new Error('Invalid KMA response')
  const perPage = Number(body.numOfRows) || items.length
  const pages = perPage ? Math.ceil(Number(body.totalCount) / perPage) : 1
  return { items, pages: Number.isFinite(pages) ? pages : 1 }
}

function createRequestCache(now, ttl, capacity) {
  const entries = new Map()
  return (key, load) => {
    const cached = entries.get(key)
    if (cached && cached.expiresAt > now()) return { promise: cached.promise, hit: cached.ready }
    entries.delete(key)
    if (entries.size >= capacity) entries.delete(entries.keys().next().value)

    const entry = { ready: false, expiresAt: Infinity }
    entry.promise = Promise.resolve().then(load).then((value) => {
      entry.expiresAt = now() + ttl
      entry.ready = true
      return value
    }).catch((error) => {
      if (entries.get(key) === entry) entries.delete(key)
      throw error
    })
    entries.set(key, entry)
    return { promise: entry.promise, hit: false }
  }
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
  const cacheWeather = createRequestCache(now, cacheDuration, 256)
  const cacheShortPage = createRequestCache(now, cacheDuration, 64)
  const cacheMid = createRequestCache(now, cacheDuration, 64)
  const { getAirQuality, getUvIndex } = createEnvironmentalWeather(fetchImpl, now)

  async function loadObservations(grid, releases) {
    for (const release of releases) {
      const { items } = await requestPage(fetchImpl, key, villageService, 'getUltraSrtNcst', {
        ...grid, ...release, numOfRows: '10',
      })
      if (items.length) return items
    }
    return []
  }

  async function loadShort(grid, releases, allPages = false) {
    for (const release of releases) {
      const loadPage = (pageNo) => cacheShortPage(
        `${grid.nx},${grid.ny},${release.base_date},${release.base_time},${pageNo}`,
        () => requestPage(fetchImpl, key, villageService, 'getVilageFcst', {
          ...grid, ...release, numOfRows: String(forecastPageSize), pageNo: String(pageNo),
        }),
      ).promise
      const first = await loadPage(1)
      if (!first.items.length) continue
      if (!allPages || first.pages <= 1) return first.items

      const items = [...first.items]
      for (let page = 2; page <= first.pages; page++) {
        const additional = await loadPage(page).catch(() => null)
        if (!additional?.items.length) break
        items.push(...additional.items)
      }
      return items
    }
    return []
  }

  function loadMid(operation, regId, tmFc) {
    return cacheMid(`${operation},${regId},${tmFc}`, async () => {
      const { items } = await requestPage(fetchImpl, key, midTermService, operation, { regId, tmFc, numOfRows: '10' })
      return items
    }).promise
  }

  async function getWeather(grid, timestamp) {
    const { observations, forecasts, dailyForecasts, today, nextHour } = getKmaTimes(timestamp)
    const [observed, shortForecast, airQuality] = await Promise.all([
      loadObservations(grid, observations),
      loadShort(grid, forecasts).catch(() => null),
      getAirQuality(key, grid),
    ])
    if (!observed.length) throw new Error('No KMA observations')

    const forecast = shortForecast ?? []
    let { low, high } = toDailyTemperatures(forecast, today)
    const usedRelease = forecast[0]
    // The current release can omit extrema for hours that have already passed.
    for (const release of shortForecast === null ? [] : dailyForecasts) {
      if (low !== null && high !== null) break
      if (release.base_date === usedRelease?.baseDate && release.base_time === usedRelease?.baseTime) continue

      const earlier = await loadShort(grid, [release]).catch(() => null)
      if (!earlier) break
      const earlierTemperatures = toDailyTemperatures(earlier, today)
      low ??= earlierTemperatures.low
      high ??= earlierTemperatures.high
    }

    return { ...toCurrentWeather(observed, forecast, nextHour), low, high, airQuality }
  }

  return async function weatherMiddleware(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    const isForecast = url.pathname === '/api/weather/forecast'
    if (url.pathname !== '/api/weather/current' && !isForecast) return next()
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

    const grid = { nx, ny }
    const timestamp = now()
    const rawArea = url.searchParams.get('areaNo')
    const areaNo = /^\d{10}$/.test(rawArea) ? rawArea : null

    try {
      if (isForecast) return sendJson(res, 200, await getWeatherForecast(grid, areaNo, timestamp, loadShort, loadMid))

      const { promise, hit } = cacheWeather(`${nx},${ny}`, () => getWeather(grid, timestamp))
      const [weather, uvIndex] = await Promise.all([promise, getUvIndex(key, areaNo, timestamp)])
      res.setHeader('X-Weather-Cache', hit ? 'HIT' : 'MISS')
      return sendJson(res, 200, { ...weather, uvIndex })
    } catch {
      return sendJson(res, 502, { error: isForecast ? '기상청 예보를 불러오지 못했어요.' : '기상청 날씨를 불러오지 못했어요.' })
    }
  }
}
