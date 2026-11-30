import { fromKmaGrid } from '../shared/kmaGrid.mjs'
import { getKmaTimes, kmaBaseTime, kmaTimestamp, reading, toDailyTemperatures } from './kmaWeatherAdapter.mjs'

const hour = 3_600_000
const day = 24 * hour
const shortSkies = { 1: 'sunny', 3: 'partlyCloudy', 4: 'cloudy' }
const shortPrecipitation = { 1: 'rain', 2: 'snow', 3: 'snow', 4: 'rain' }
const hourlyCategories = new Set(['TMP', 'SKY', 'PTY', 'POP', 'PCP', 'REH', 'WSD', 'VEC'])

// KMA publishes mid-term conditions by land region and temperatures by forecast city.
// The administrative prefix selects a land region. Within it, use the nearest listed city.
const landRegions = [
  { id: '11B00000', name: '서울·인천·경기', prefixes: ['11', '28', '41'] },
  { id: '11D10000', name: '강원영서', prefixes: ['42', '51'] },
  { id: '11D20000', name: '강원영동', prefixes: ['42', '51'] },
  { id: '11C10000', name: '충북', prefixes: ['43'] },
  { id: '11C20000', name: '대전·세종·충남', prefixes: ['30', '36', '44'] },
  { id: '11F10000', name: '전북', prefixes: ['45', '52'] },
  { id: '11F20000', name: '전남광주', prefixes: ['12', '29', '46'] },
  { id: '11H10000', name: '대구·경북', prefixes: ['27', '47'] },
  { id: '11H20000', name: '부산·울산·경남', prefixes: ['26', '31', '48'] },
  { id: '11G00000', name: '제주', prefixes: ['50'] },
]

const temperatureCities = [
  ['서울', '11B10101', '11B00000', 37.5666, 126.9784],
  ['인천', '11B20201', '11B00000', 37.4563, 126.7052],
  ['수원', '11B20601', '11B00000', 37.2636, 127.0286],
  ['춘천', '11D10301', '11D10000', 37.8813, 127.7298],
  ['원주', '11D10401', '11D10000', 37.3422, 127.9202],
  ['강릉', '11D20501', '11D20000', 37.7519, 128.8761],
  ['속초', '11D20401', '11D20000', 38.2070, 128.5918],
  ['청주', '11C10301', '11C10000', 36.6424, 127.4890],
  ['대전', '11C20401', '11C20000', 36.3504, 127.3845],
  ['전주', '11F10201', '11F10000', 35.8242, 127.1480],
  ['광주', '11F20501', '11F20000', 35.1595, 126.8526],
  ['여수', '11F20401', '11F20000', 34.7604, 127.6622],
  ['대구', '11H10701', '11H10000', 35.8714, 128.6014],
  ['안동', '11H10501', '11H10000', 36.5685, 128.7294],
  ['울산', '11H20101', '11H20000', 35.5389, 129.3114],
  ['부산', '11H20201', '11H20000', 35.1796, 129.0756],
  ['창원', '11H20301', '11H20000', 35.2280, 128.6811],
  ['제주', '11G00201', '11G00000', 33.4996, 126.5312],
  ['서귀포', '11G00401', '11G00000', 33.2541, 126.5600],
]

function selectMidRegions(grid, areaNo) {
  const prefix = areaNo?.slice(0, 2)
  const allowed = landRegions.filter((region) => region.prefixes.includes(prefix))
  const { latitude, longitude } = fromKmaGrid(grid)
  const longitudeScale = Math.cos(latitude * Math.PI / 180)
  let closestCity
  let closestDistance = Infinity

  for (const city of temperatureCities) {
    const [, , landId, cityLatitude, cityLongitude] = city
    if (allowed.length && !allowed.some(({ id }) => id === landId)) continue
    const distance = Math.hypot(cityLatitude - latitude, (cityLongitude - longitude) * longitudeScale)
    if (distance < closestDistance) {
      closestCity = city
      closestDistance = distance
    }
  }

  const [name, id, landId] = closestCity
  return { land: landRegions.find((region) => region.id === landId), temperature: { name, id } }
}

function readRainfall(value) {
  const amount = String(value ?? '').trim()
  if (amount === '강수없음' || amount === '강수 없음') return '0'
  return /^\d+(?:\.\d+)?(?:\s*~\s*\d+(?:\.\d+)?)?(?:\s*mm)?(?:\s*(?:미만|이상))?$/.test(amount) ? amount : null
}

function groupShortHours(rows) {
  const categoriesByHour = new Map()
  for (const { category, fcstDate, fcstTime, fcstValue } of rows) {
    if (!hourlyCategories.has(category)) continue
    const key = `${fcstDate},${fcstTime}`
    let slot = categoriesByHour.get(key)
    if (!slot) {
      const at = Date.parse(kmaTimestamp(fcstDate, fcstTime))
      if (!Number.isFinite(at)) continue
      slot = { at, values: new Map() }
      categoriesByHour.set(key, slot)
    }
    slot.values.set(category, fcstValue)
  }

  return new Map(Array.from(categoriesByHour.values(), ({ at, values }) => [at, {
    sky: shortPrecipitation[reading(values.get('PTY'), 0, 4)] ?? shortSkies[reading(values.get('SKY'), 1, 4)] ?? null,
    temperature: reading(values.get('TMP'), -90, 65),
    rainChance: reading(values.get('POP'), 0, 100),
    rainfall: readRainfall(values.get('PCP')),
    humidity: reading(values.get('REH'), 0, 100),
    windSpeed: reading(values.get('WSD'), 0, 150),
    windDirection: reading(values.get('VEC'), 0, 360),
  }]))
}

function summarizeHours(hours) {
  const skyCounts = new Map()
  let rainChance = null
  for (const entry of hours) {
    if (!entry) continue
    if (entry.sky) skyCounts.set(entry.sky, (skyCounts.get(entry.sky) ?? 0) + 1)
    if (entry.rainChance !== null) rainChance = Math.max(rainChance ?? 0, entry.rainChance)
  }
  const commonSky = [...skyCounts].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null
  const sky = skyCounts.has('snow') ? 'snow' : skyCounts.has('rain') ? 'rain' : commonSky
  return { sky, rainChance }
}

function midSky(value) {
  if (typeof value !== 'string') return null
  if (value.includes('눈')) return 'snow'
  if (value.includes('비') || value.includes('소나기')) return 'rain'
  if (value.includes('흐')) return 'cloudy'
  if (value.includes('구름')) return 'partlyCloudy'
  return value.includes('맑') ? 'sunny' : null
}

function midPeriod(forecast, date, suffix = '') {
  const daysAfterRelease = forecast ? (date - forecast.dayStart) / day : null
  return {
    sky: midSky(forecast?.row[`wf${daysAfterRelease}${suffix}`]),
    rainChance: reading(forecast?.row[`rnSt${daysAfterRelease}${suffix}`], 0, 100),
  }
}

function midTemperatures(forecast, date) {
  const daysAfterRelease = forecast ? (date - forecast.dayStart) / day : null
  return {
    low: reading(forecast?.row[`taMin${daysAfterRelease}`], -90, 65),
    high: reading(forecast?.row[`taMax${daysAfterRelease}`], -90, 65),
  }
}

function weeklyPeriods(date, shortHours, midLand) {
  const morning = summarizeHours(Array.from({ length: 12 }, (_, i) => shortHours.get(date + i * hour)))
  const afternoon = summarizeHours(Array.from({ length: 12 }, (_, i) => shortHours.get(date + (i + 12) * hour)))
  const daily = midPeriod(midLand, date)
  if ((daily.sky || daily.rainChance !== null) && !morning.sky && !afternoon.sky
    && morning.rainChance === null && afternoon.rainChance === null) {
    return [{ label: '종일', ...daily }]
  }

  return [
    ['오전', morning, midPeriod(midLand, date, 'Am')],
    ['오후', afternoon, midPeriod(midLand, date, 'Pm')],
  ].map(([label, short, mid]) => ({ label, sky: short.sky ?? mid.sky, rainChance: short.rainChance ?? mid.rainChance }))
}

function publicationTime(rows) {
  return kmaTimestamp(rows[0]?.baseDate, rows[0]?.baseTime)
}

async function midForecast(loadMid, operation, region, timestamp, todayStart) {
  const lastReleaseDay = timestamp >= todayStart + 18 * hour ? todayStart : todayStart - day
  for (const dayStart of [lastReleaseDay, lastReleaseDay - day]) {
    // Since 2026-11-27, the Data Portal issues mid-term forecasts at 18:00 KST only.
    const base = kmaBaseTime(dayStart + 18 * hour)
    const rows = await loadMid(operation, region.id, base.base_date + base.base_time)
    if (rows.length) {
      return { row: rows[0], dayStart, source: { name: region.name, issuedAt: kmaTimestamp(base.base_date, base.base_time) } }
    }
  }
  return null
}

export async function getWeatherForecast(grid, areaNo, timestamp, loadShort, loadMid) {
  const { forecasts, dailyForecasts, today, todayStart, nextHour } = getKmaTimes(timestamp)
  const regions = selectMidRegions(grid, areaNo)
  const [shortRows, midLand, midTemperature] = await Promise.all([
    loadShort(grid, forecasts, true),
    midForecast(loadMid, 'getMidLandFcst', regions.land, timestamp, todayStart).catch(() => null),
    midForecast(loadMid, 'getMidTa', regions.temperature, timestamp, todayStart).catch(() => null),
  ])
  const shortHours = groupShortHours(shortRows)
  if (!shortHours.size) throw new Error('No KMA hourly forecasts')

  const hourly = Array.from({ length: 24 }, (_, index) => {
    const at = nextHour + index * hour
    return {
      time: new Date(at).toISOString(),
      sky: null, temperature: null, rainChance: null, rainfall: null, humidity: null, windSpeed: null, windDirection: null,
      ...shortHours.get(at),
    }
  })

  let { low, high } = toDailyTemperatures(shortRows, today)
  const issuedAt = publicationTime(shortRows)
  if (low === null || high === null || !shortHours.has(todayStart + 9 * hour)) {
    // Restore the morning of the current day from an earlier issue of the same official forecast.
    const releases = dailyForecasts.filter((base) => kmaTimestamp(base.base_date, base.base_time) !== issuedAt)
    const earlierRows = await loadShort(grid, releases).catch(() => [])
    const earlier = toDailyTemperatures(earlierRows, today)
    low ??= earlier.low
    high ??= earlier.high
    for (const [at, entry] of groupShortHours(earlierRows)) {
      if (at >= todayStart && at < nextHour && !shortHours.has(at)) shortHours.set(at, entry)
    }
  }

  const weekly = Array.from({ length: 8 }, (_, index) => {
    const date = todayStart + index * day
    const forecastDate = kmaBaseTime(date).base_date
    const short = index === 0 ? { low, high } : toDailyTemperatures(shortRows, forecastDate)
    const mid = midTemperatures(midTemperature, date)
    return {
      date: kmaTimestamp(forecastDate, '0000').slice(0, 10),
      low: short.low ?? mid.low,
      high: short.high ?? mid.high,
      periods: weeklyPeriods(date, shortHours, midLand),
    }
  })

  return {
    hourly,
    weekly,
    sources: { short: issuedAt, land: midLand?.source ?? null, temperature: midTemperature?.source ?? null },
  }
}
