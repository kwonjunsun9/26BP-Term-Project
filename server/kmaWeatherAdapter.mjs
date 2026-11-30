const hour = 60 * 60 * 1000
const minute = 60 * 1000
const kstOffset = 9 * hour
const forecastHours = [2, 5, 8, 11, 14, 17, 20, 23]

export function kmaBaseTime(timestamp) {
  const local = new Date(timestamp + kstOffset).toISOString()
  return {
    base_date: local.slice(0, 10).replaceAll('-', ''),
    base_time: local.slice(11, 13) + '00',
  }
}

export function getKmaTimes(now) {
  // Public Data Portal availability is HH:40 for observations and HH:10 for scheduled forecasts.
  const latestObservation = now - 40 * minute
  const localForecastTime = new Date(now + kstOffset - 10 * minute)
  const forecastHour = forecastHours.findLast((value) => value <= localForecastTime.getUTCHours()) ?? -1
  const latestForecast = localForecastTime.setUTCHours(forecastHour, 0, 0, 0) - kstOffset
  const todayStart = Math.floor((now + kstOffset) / (24 * hour)) * 24 * hour - kstOffset
  const dailyForecasts = [kmaBaseTime(todayStart - hour)]
  if (now >= todayStart + 2 * hour + 10 * minute) {
    dailyForecasts.unshift(kmaBaseTime(todayStart + 2 * hour))
  }

  return {
    observations: [kmaBaseTime(latestObservation), kmaBaseTime(latestObservation - hour)],
    forecasts: [kmaBaseTime(latestForecast), kmaBaseTime(latestForecast - 3 * hour)],
    dailyForecasts,
    today: kmaBaseTime(todayStart).base_date,
    todayStart,
    nextHour: (Math.floor(now / hour) + 1) * hour,
  }
}

export function kmaTimestamp(date, time) {
  if (typeof date !== 'string' || typeof time !== 'string' || !/^\d{8}$/.test(date) || !/^\d{4}$/.test(time)) return null
  const result = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}T${time.slice(0, 2)}:${time.slice(2)}:00+09:00`
  const timestamp = Date.parse(result)
  return Number.isFinite(timestamp) ? new Date(timestamp + kstOffset).toISOString().slice(0, 19) + '+09:00' : null
}

export function reading(value, minimum, maximum) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= minimum && number <= maximum ? number : null
}

function getFeelsLike(temperature, windSpeed, humidity, month) {
  if (temperature === null) return null

  if (month >= 5 && month <= 9) {
    if (humidity === null) return null
    const wetBulb = temperature * Math.atan(0.151977 * Math.sqrt(humidity + 8.313659))
      + Math.atan(temperature + humidity) - Math.atan(humidity - 1.67633)
      + 0.00391838 * humidity ** 1.5 * Math.atan(0.023101 * humidity) - 4.686035
    return -0.2442 + 0.55399 * wetBulb + 0.45535 * temperature - 0.0022 * wetBulb ** 2
      + 0.00278 * wetBulb * temperature + 3
  }

  if (windSpeed === null) return null
  const windFactor = (windSpeed * 3.6) ** 0.16
  const windChill = 13.12 + 0.6215 * temperature - 11.37 * windFactor + 0.3965 * windFactor * temperature
  return Math.min(temperature, windChill)
}

// PTY uses the observation codes, including drizzle (5), mixed precipitation (6), and flurries (7).
const precipitationSkies = { 1: 'rain', 2: 'snow', 3: 'snow', 5: 'rain', 6: 'snow', 7: 'snow' }
const forecastSkies = { 1: 'sunny', 3: 'partlyCloudy', 4: 'cloudy' }

export function toDailyTemperatures(forecasts, date) {
  const readTemperature = (category) => reading(
    forecasts.find((item) => item.category === category && item.fcstDate === date)?.fcstValue,
    -90, 65,
  )
  return { low: readTemperature('TMN'), high: readTemperature('TMX') }
}

export function toCurrentWeather(observations, forecasts, nextHour) {
  const { baseDate, baseTime } = observations[0]
  const observedAt = kmaTimestamp(baseDate, baseTime)
  if (!observedAt) throw new Error('Invalid KMA observation timestamp')

  const observed = new Map(observations.map(({ category, obsrValue }) => [category, obsrValue]))
  const temperature = reading(observed.get('T1H'), -90, 65)
  const windSpeed = reading(observed.get('WSD'), 0, 150)
  const windDirection = reading(observed.get('VEC'), 0, 360)
  const humidity = reading(observed.get('REH'), 0, 100)
  const precipitation = reading(observed.get('PTY'), 0, 7)
  const forecast = new Map()
  let forecastAt = null

  for (const { category, fcstDate, fcstTime, fcstValue } of forecasts) {
    if (category !== 'POP' && category !== 'SKY') continue
    const validAt = kmaTimestamp(fcstDate, fcstTime)
    if (!validAt || Date.parse(validAt) !== nextHour) continue
    forecast.set(category, fcstValue)
    forecastAt = validAt
  }

  const sky = precipitationSkies[precipitation] ?? forecastSkies[reading(forecast.get('SKY'), 1, 4)] ?? null
  return {
    temperature,
    feelsLike: getFeelsLike(temperature, windSpeed, humidity, Number(baseDate.slice(4, 6))),
    windSpeed,
    windDirection,
    humidity,
    rainChance: reading(forecast.get('POP'), 0, 100),
    sky,
    observedAt,
    forecastAt,
  }
}
