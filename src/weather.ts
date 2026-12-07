import { toKmaGrid } from '../shared/kmaGrid.mjs'

export type WeatherSky = 'sunny' | 'clearNight' | 'partlyCloudy' | 'cloudy' | 'rain' | 'snow'
export type WeatherGrid = { nx: number; ny: number }
export type WeatherPosition = { latitude: number; longitude: number; grid: WeatherGrid; areaNo?: string }

export type DustReading = {
  concentration: number
  grade: '좋음' | '보통' | '나쁨' | '매우 나쁨' | null
}

export type CurrentWeather = {
  temperature: number | null
  feelsLike: number | null
  low: number | null
  high: number | null
  windSpeed: number | null
  windDirection: number | null
  humidity: number | null
  rainChance: number | null
  uvIndex: number | null
  airQuality: {
    station: string
    measuredAt: string | null
    pm10: DustReading | null
    pm25: DustReading | null
  } | null
  sky: Exclude<WeatherSky, 'clearNight'> | null
  observedAt: string
  forecastAt: string | null
}

type ForecastSky = Exclude<WeatherSky, 'clearNight'> | null

export type HourlyForecastPoint = {
  time: string
  sky: ForecastSky
  temperature: number | null
  rainChance: number | null
  rainfall: string | null
  humidity: number | null
  windSpeed: number | null
  windDirection: number | null
}

export type WeeklyForecastDay = {
  date: string
  low: number | null
  high: number | null
  periods: { label: '오전' | '오후' | '종일'; sky: ForecastSky; rainChance: number | null }[]
}

type MidForecastSource = { name: string; issuedAt: string }

export type WeatherForecast = {
  hourly: HourlyForecastPoint[]
  weekly: WeeklyForecastDay[]
  sources: {
    short: string | null
    land: MidForecastSource | null
    temperature: MidForecastSource | null
  }
}

const radians = Math.PI / 180

export function toWeatherPosition(latitude: number, longitude: number): WeatherPosition | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < 31.651814 || latitude > 43.393490 || longitude < 123.310165 || longitude > 132.774963) {
    return null
  }

  const grid = toKmaGrid(latitude, longitude)
  const { nx, ny } = grid

  if (nx < 1 || nx > 149 || ny < 1 || ny > 253) return null

  return { latitude, longitude, grid }
}

function regionPosition(latitude: number, longitude: number, areaNo: string, district: string) {
  const position = toWeatherPosition(latitude, longitude)
  if (!position) throw new Error('A listed region is outside the KMA forecast grid')
  return { ...position, areaNo, district }
}

// Presets show the city and district of their representative office.
export const weatherRegions = {
  서울: regionPosition(37.5666, 126.9784, '1114055000', '서울특별시 중구'),
  인천: regionPosition(37.4563, 126.7052, '2820051000', '인천광역시 남동구'),
  수원: regionPosition(37.2636, 127.0286, '4111573000', '수원시 팔달구'),
  대전: regionPosition(36.3504, 127.3845, '3017063000', '대전광역시 서구'),
  전주: regionPosition(35.8242, 127.1480, '5211160500', '전주시 완산구'),
  광주: regionPosition(35.1595, 126.8526, '1224074500', '전남광주통합특별시 서구'),
  대구: regionPosition(35.8714, 128.6014, '2711051700', '대구광역시 중구'),
  울산: regionPosition(35.5389, 129.3114, '3114051000', '울산광역시 남구'),
  부산: regionPosition(35.1796, 129.0756, '2647069000', '부산광역시 연제구'),
  제주: regionPosition(33.4996, 126.5312, '5011054000', '제주시'),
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

type WeatherQuery = Pick<WeatherPosition, 'grid' | 'areaNo'>

async function fetchWeather<T>(endpoint: 'current' | 'forecast', { grid, areaNo }: WeatherQuery, signal: AbortSignal): Promise<T> {
  const params = new URLSearchParams({ nx: String(grid.nx), ny: String(grid.ny) })
  if (areaNo) params.set('areaNo', areaNo)
  const response = await fetch(`/api/weather/${endpoint}?${params}`, { signal })
  if (!response.ok) throw new Error('Weather request failed')
  return response.json() as Promise<T>
}

export function fetchCurrentWeather(position: WeatherQuery, signal: AbortSignal) {
  return fetchWeather<CurrentWeather>('current', position, signal)
}

export function fetchWeatherForecast(position: WeatherQuery, signal: AbortSignal) {
  return fetchWeather<WeatherForecast>('forecast', position, signal)
}
