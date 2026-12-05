import { useEffect, useState } from 'react'
import { MapPin, ShieldPlus, Umbrella, Wind } from 'lucide-react'
import { fetchCurrentWeather, fetchWeatherForecast, getWeatherComment } from '../weather'
import type { CurrentWeather, WeatherPosition } from '../weather'
import type { OutingTip } from './recommendation'

type WeatherView = {
  key: string
  current: CurrentWeather | null
  rainfall: string | null
  status: 'loading' | 'ready' | 'error'
}

const loading: WeatherView = { key: '', current: null, rainfall: null, status: 'loading' }
const refreshInterval = 5 * 60_000

export function useOutfitWeather(position: WeatherPosition | null, fallbackAttempt: number) {
  const nx = position?.grid.nx
  const ny = position?.grid.ny
  const areaNo = position?.areaNo
  const key = `${nx},${ny}:${areaNo ?? ''}:${fallbackAttempt}`
  const [view, setView] = useState(loading)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (nx === undefined || ny === undefined) return
    const position = { grid: { nx, ny }, areaNo }
    let controller: AbortController | undefined
    function refresh() {
      controller?.abort()
      const request = new AbortController()
      controller = request
      const update = (patch: Partial<WeatherView>) => {
        if (!request.signal.aborted) {
          setView((previous) => ({ ...(previous.key === key ? previous : loading), ...patch, key }))
        }
      }
      void fetchCurrentWeather(position, request.signal).then(
        (current) => update({ current, status: 'ready' }),
        () => update({ current: null, status: 'error' }),
      )
      void fetchWeatherForecast(position, request.signal).then(
        (forecast) => update({ rainfall: forecast.hourly[0]?.rainfall ?? null }),
        () => update({ rainfall: null }),
      )
    }
    refresh()
    const timer = window.setInterval(refresh, refreshInterval)
    return () => {
      window.clearInterval(timer)
      controller?.abort()
    }
  }, [nx, ny, areaNo, key, attempt])

  return {
    ...(view.key === key ? view : loading),
    retry: () => {
      setView(loading)
      setAttempt((previous) => previous + 1)
    },
  }
}

const integer = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const tipIcons = { rain: Umbrella, wind: Wind, dust: ShieldPlus }

function reading(value: number | null | undefined, unit: string) {
  if (value == null || !Number.isFinite(value)) return '미제공'
  return integer.format(Math.abs(value) < .5 ? 0 : value) + unit
}

export default function OutfitWeather({ district, current, status, tips, retry }: {
  district: string
  current: CurrentWeather | null
  status: WeatherView['status']
  tips: OutingTip[]
  retry: () => void
}) {
  const comment = current && getWeatherComment(current)
  return (
    <section className="outfit-weather" aria-label="옷차림 기준 날씨">
      <div className="outfit-weather-main">
        <div className="outfit-district">
          <MapPin size={22} aria-hidden="true" />
          <strong>{district}</strong>
        </div>
        <dl className="outfit-weather-metrics">
          <div><dt>현재 온도</dt><dd>{reading(current?.temperature, '°C')}</dd></div>
          <div><dt>체감온도</dt><dd>{reading(current?.feelsLike, '°C')}</dd></div>
          <div><dt>강수확률</dt><dd>{reading(current?.rainChance, '%')}</dd></div>
          <div><dt>바람</dt><dd>{reading(current?.windSpeed, ' m/s')}</dd></div>
        </dl>
      </div>
      <div className="outfit-weather-tips">
        <strong>외출 Tip</strong>
        <div className="outfit-tips-content" role="group" aria-label="외출 안내" tabIndex={0} data-outfit-scroll>
          {comment && <p>{comment.summary} {comment.tip}</p>}
          {status === 'loading' && <p role="status">날씨를 불러오는 중이에요.</p>}
          {status === 'error' && (
            <>
              <p role="status">현재 날씨를 불러오지 못했어요.</p>
              <button type="button" className="weather-retry" onClick={retry}>다시 시도</button>
            </>
          )}
          {tips.length > 0 && (
            <ul className="outfit-weather-chips" aria-label="날씨에 따른 추가 팁">
              {tips.map(({ kind, text }) => {
                const Icon = tipIcons[kind]
                return <li key={kind}><Icon size={16} aria-hidden="true" />{text}</li>
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
