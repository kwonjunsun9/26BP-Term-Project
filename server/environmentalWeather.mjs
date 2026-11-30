import { fromKmaGrid } from '../shared/kmaGrid.mjs'
import { reading } from './kmaWeatherAdapter.mjs'

const airKorea = 'https://apis.data.go.kr/B552584/'
const uvEndpoint = 'https://apis.data.go.kr/1360000/LivingWthrIdxServiceV5/getUVIdxV5'
const hour = 3_600_000
const uvInterval = 3 * hour
const shortCache = 120_000
const dustGrades = [null, '좋음', '보통', '나쁨', '매우 나쁨']

function kstHourKey(time) {
  return new Date(time + 9 * hour).toISOString().slice(0, 13).replace(/[-T]/g, '')
}

function dustReading(value, grade, flag) {
  if (typeof flag === 'string' && !['', '-', '정상'].includes(flag.trim())) return null
  const concentration = reading(value, 0, Infinity)
  return concentration === null ? null : { concentration, grade: dustGrades[grade] ?? null }
}

function toAirQuality(station, item) {
  if (!item) return null
  const pm10 = dustReading(item.pm10Value, item.pm10Grade1h, item.pm10Flag)
  const pm25 = dustReading(item.pm25Value, item.pm25Grade1h, item.pm25Flag)
  if (!pm10 && !pm25) return null

  const localTime = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(item.dataTime)
    ? Date.parse(item.dataTime.replace(' ', 'T') + ':00+09:00') : NaN
  return { station, measuredAt: Number.isFinite(localTime) ? new Date(localTime).toISOString() : null, pm10, pm25 }
}

function nearestStation(stations, grid) {
  const { latitude, longitude } = fromKmaGrid(grid)
  const longitudeScale = Math.cos(latitude * Math.PI / 180)
  let closest = null
  // A weather grid near the coast or border may have no representative measurement station.
  let closestDistance = 0.5

  for (const station of stations) {
    const stationLatitude = reading(station.dmX, 30, 44)
    const stationLongitude = reading(station.dmY, 120, 136)
    if (stationLatitude === null || stationLongitude === null || !station.stationName) continue
    if (station.item && !station.item.includes('PM10')) continue

    const distance = Math.hypot(stationLatitude - latitude, (stationLongitude - longitude) * longitudeScale)
    if (distance < closestDistance) {
      closestDistance = distance
      closest = station.stationName
    }
  }

  return closest
}

export function createEnvironmentalWeather(fetchImpl, now) {
  let stationDirectory
  const uvForecasts = new Map()

  async function requestBody(endpoint, serviceKey, params, signal) {
    const url = new URL(endpoint)
    url.search = new URLSearchParams({ serviceKey, pageNo: '1', ...params })
    const response = await fetchImpl(url, { signal, redirect: 'error' })
    if (!response.ok) return null
    const payload = (await response.json()).response
    if (payload?.header?.resultCode === '03') return {}
    return payload?.header?.resultCode === '00' ? payload.body : null
  }

  async function fetchStations(serviceKey, signal) {
    const body = await requestBody(airKorea + 'MsrstnInfoInqireSvc/getMsrstnList', serviceKey, {
      returnType: 'json', numOfRows: '1000',
    }, signal)
    return Array.isArray(body?.items) ? body.items : []
  }

  async function getAirQuality(serviceKey, grid) {
    try {
      const signal = AbortSignal.timeout(4_000)
      if (!stationDirectory || stationDirectory.expiresAt <= now()) {
        const entry = { expiresAt: now() + shortCache }
        entry.stations = fetchStations(serviceKey, signal).then((stations) => {
          if (stations.length) entry.expiresAt = now() + 24 * hour
          return stations
        }).catch(() => [])
        stationDirectory = entry
      }
      const station = nearestStation(await stationDirectory.stations, grid)
      if (!station) return null

      const body = await requestBody(airKorea + 'ArpltnInforInqireSvc/getMsrstnAcctoRltmMesureDnsty', serviceKey, {
        returnType: 'json', stationName: station, numOfRows: '1', dataTerm: 'DAILY', ver: '1.5',
      }, signal)
      return toAirQuality(station, body?.items?.[0])
    } catch {
      return null
    }
  }

  async function fetchUvIndex(serviceKey, areaNo, validAt, timestamp) {
    const signal = AbortSignal.timeout(4_000)
    const latest = timestamp - validAt >= 15 * 60_000 ? validAt : validAt - uvInterval
    for (const issuedAt of [latest, latest - uvInterval]) {
      const time = kstHourKey(issuedAt)
      const body = await requestBody(uvEndpoint, serviceKey, {
        dataType: 'JSON', numOfRows: '1', areaNo, time,
      }, signal)
      if (!body) return null
      const item = body?.items?.item?.[0]
      if (!item || String(item.areaNo) !== areaNo) continue
      const field = `h${(validAt - issuedAt) / hour}`
      const index = reading(item[field], 0, Infinity)
      if (index !== null) return index
    }
    return null
  }

  function getUvIndex(serviceKey, areaNo, timestamp) {
    if (!areaNo) return null
    const validAt = Math.floor(timestamp / uvInterval) * uvInterval
    const forecastKey = `${areaNo},${validAt}`
    const cached = uvForecasts.get(forecastKey)
    if (cached && cached.expiresAt > timestamp) return cached.index

    if (uvForecasts.size >= 256) uvForecasts.delete(uvForecasts.keys().next().value)
    const index = fetchUvIndex(serviceKey, areaNo, validAt, timestamp).catch(() => null)
    uvForecasts.set(forecastKey, { index, expiresAt: timestamp + shortCache })
    return index
  }

  return { getAirQuality, getUvIndex }
}
