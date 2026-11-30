export type WeatherSky = 'sunny' | 'clearNight' | 'partlyCloudy' | 'cloudy' | 'rain' | 'snow'
export type WeatherGrid = { nx: number; ny: number }
export type WeatherPosition = { latitude: number; longitude: number; grid: WeatherGrid }

export type CurrentWeather = {
  temperature: number | null
  feelsLike: number | null
  windSpeed: number | null
  humidity: number | null
  rainChance: number | null
  sky: Exclude<WeatherSky, 'clearNight'> | null
  observedAt: string
  forecastAt: string | null
}

// KMA DFS Lambert conformal conic projection with a 5 km mesh.
const radians = Math.PI / 180
const firstParallel = 30 * radians
const secondParallel = 60 * radians
const projectionTangent = (latitude: number) => Math.tan(Math.PI / 4 + latitude / 2)
const projectionExponent = Math.log(Math.cos(firstParallel) / Math.cos(secondParallel))
  / Math.log(projectionTangent(secondParallel) / projectionTangent(firstParallel))
const gridScale = (6371.00877 / 5) * Math.cos(firstParallel) * projectionTangent(firstParallel) ** projectionExponent
  / projectionExponent
const originRadius = gridScale / projectionTangent(38 * radians) ** projectionExponent

export function toWeatherPosition(latitude: number, longitude: number): WeatherPosition | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < 31.651814 || latitude > 43.393490 || longitude < 123.310165 || longitude > 132.774963) {
    return null
  }

  const radius = gridScale / projectionTangent(latitude * radians) ** projectionExponent
  const angle = (longitude - 126) * radians * projectionExponent
  const nx = Math.round(radius * Math.sin(angle) + 43)
  const ny = Math.round(originRadius - radius * Math.cos(angle) + 136)

  if (nx < 1 || nx > 149 || ny < 1 || ny > 253) return null

  return { latitude, longitude, grid: { nx, ny } }
}

function regionPosition(latitude: number, longitude: number): WeatherPosition {
  const position = toWeatherPosition(latitude, longitude)
  if (!position) throw new Error('A listed region is outside the KMA forecast grid')
  return position
}

// Representative city and provincial offices in the KMA village forecast grid.
export const weatherRegions = {
  서울: regionPosition(37.5666, 126.9784),
  인천: regionPosition(37.4563, 126.7052),
  수원: regionPosition(37.2636, 127.0286),
  대전: regionPosition(36.3504, 127.3845),
  전주: regionPosition(35.8242, 127.1480),
  광주: regionPosition(35.1595, 126.8526),
  대구: regionPosition(35.8714, 128.6014),
  울산: regionPosition(35.5389, 129.3114),
  부산: regionPosition(35.1796, 129.0756),
  제주: regionPosition(33.4996, 126.5312),
}

export type WeatherRegion = keyof typeof weatherRegions

export function isWeatherRegion(value: string | null): value is WeatherRegion {
  return value !== null && Object.hasOwn(weatherRegions, value)
}

export function isDaylight(time: Date, { latitude, longitude }: WeatherPosition) {
  // NOAA solar position approximation. A solar elevation of -0.833° marks apparent sunrise/sunset.
  const year = time.getUTCFullYear()
  const dayOfYear = (Date.UTC(year, time.getUTCMonth(), time.getUTCDate()) - Date.UTC(year, 0, 1)) / 86_400_000
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000
  const utcHour = time.getUTCHours() + time.getUTCMinutes() / 60
  const yearAngle = (2 * Math.PI / daysInYear) * (dayOfYear + (utcHour - 12) / 24)
  const equationOfTime = 229.18 * (0.000075 + 0.001868 * Math.cos(yearAngle) - 0.032077 * Math.sin(yearAngle)
    - 0.014615 * Math.cos(2 * yearAngle) - 0.040849 * Math.sin(2 * yearAngle))
  const declination = 0.006918 - 0.399912 * Math.cos(yearAngle) + 0.070257 * Math.sin(yearAngle)
    - 0.006758 * Math.cos(2 * yearAngle) + 0.000907 * Math.sin(2 * yearAngle)
    - 0.002697 * Math.cos(3 * yearAngle) + 0.00148 * Math.sin(3 * yearAngle)
  const hourAngle = ((utcHour * 60 + equationOfTime + 4 * longitude) / 4 - 180) * radians
  const latitudeRadians = latitude * radians
  const sineOfElevation = Math.sin(latitudeRadians) * Math.sin(declination)
    + Math.cos(latitudeRadians) * Math.cos(declination) * Math.cos(hourAngle)
  return sineOfElevation >= Math.sin(-0.833 * radians)
}
