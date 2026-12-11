import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ShieldPlus, Umbrella, Wind } from 'lucide-react'
import RetryButton from '../RetryButton'
import { fetchCurrentWeather, fetchWeatherForecast } from '../weather'
import type { CurrentWeather, WeatherPosition } from '../weather'
import { getWeatherOutingTip } from './recommendation'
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

/**
 * 아래가 열린 둥근 게이지(240도 호). 회색 바탕 호 위에 값만큼 검은 호를 그립니다.
 * min~max 범위로 값을 0~1 비율로 바꾸고, 값이 없으면 회색 호만 보입니다.
 */
const gaugeArc = 240 / 360 * 100
function Gauge({ value, min, max }: { value: number | null | undefined; min: number; max: number }) {
  const ratio = value == null || !Number.isFinite(value) ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)))
  return (
    <svg className="outfit-gauge" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" pathLength="100" transform="rotate(150 50 50)" strokeDasharray={gaugeArc + ' 100'} />
      {ratio > 0 && <circle className="outfit-gauge-value" cx="50" cy="50" r="44" pathLength="100" transform="rotate(150 50 50)"
        strokeDasharray={Math.max(.5, gaugeArc * ratio) + ' 100'} />}
    </svg>
  )
}

/** 외출 팁의 첫 문장은 굵게, 나머지는 다음 줄에 보여 주기 위해 나눕니다. */
function splitTip(tip: string) {
  const end = tip.indexOf('. ')
  return end < 0 ? [tip, ''] : [tip.slice(0, end + 1), tip.slice(end + 2)]
}

/** 첫째·둘째 말풍선에서 "입력 중" 점 세 개를 보여 주는 시간입니다. */
const firstTypingTime = 700
const secondTypingTime = 550

function TypingDots() {
  return <span className="outfit-bubble outfit-typing" aria-hidden="true"><i /><i /><i /></span>
}

/**
 * 메시지 앱처럼 말풍선에 "입력 중" 점 세 개를 보여 준 뒤 문장을 띄웁니다(첫째 줄 → 둘째 줄).
 * 날씨를 불러오는 동안(lines 없음)에도 같은 점 말풍선을 보여 주고, 화면 읽기 프로그램에는 전체 문장을 바로 알려 줍니다.
 */
function TypingTip({ lines }: { lines: string[] | null }) {
  const [first = '', second = ''] = lines ?? []
  // 0: 첫째 줄 입력 중, 1: 첫째 줄 표시·둘째 줄 입력 중, 2: 모두 표시
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    if (!first) {
      setPhase(0)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase(2)
      return
    }
    setPhase(0)
    const timers = [
      window.setTimeout(() => setPhase(second ? 1 : 2), firstTypingTime),
      ...(second ? [window.setTimeout(() => setPhase(2), firstTypingTime + secondTypingTime)] : []),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [first, second])

  if (!first) {
    return (
      <>
        <span className="outfit-sr-only" role="status">날씨를 불러오는 중입니다.</span>
        <TypingDots />
      </>
    )
  }
  return (
    <>
      <span className="outfit-comment-full">{first} {second}</span>
      {phase === 0 ? <TypingDots /> : <strong className="outfit-bubble" aria-hidden="true">{first}</strong>}
      {second && (phase === 0
        // 첫째 줄을 입력하는 동안 둘째 말풍선 자리만 잡아 두어 아래 내용이 밀리지 않게 합니다.
        ? <span className="outfit-bubble" aria-hidden="true" data-pending>{second}</span>
        : phase === 1 ? <TypingDots /> : <span className="outfit-bubble" aria-hidden="true">{second}</span>)}
    </>
  )
}

export default function OutfitWeather({ current, status, tips, retry, headingMeta }: {
  headingMeta?: ReactNode
  current: CurrentWeather | null
  status: WeatherView['status']
  tips: OutingTip[]
  retry: () => void
}) {
  const outingTip = current && splitTip(getWeatherOutingTip(current))
  // 불러오는 중에는 '미제공' 대신 – 를 보여 줍니다.
  const show = (value: number | null | undefined, unit: string) => status === 'loading' && !current ? '–' : reading(value, unit)
  return (
    // 제목 옆 해 캐릭터가 하는 말풍선(왼쪽), 비·바람·미세먼지 팁과 날씨 수치 4개(오른쪽)를 한 줄에 놓습니다.
    <div className="outfit-weather-row">
      <div className="outfit-speaker">
        <div className="weather-comment outfit-comment" aria-busy={status === 'loading' && !outingTip}>
          {!outingTip && status === 'error'
            ? (
              <span className="outfit-comment-error outfit-bubble">
                <span role="status">현재 날씨를 불러오지 못했습니다.</span>
                <RetryButton label="현재 날씨 다시 시도" onRetry={retry} />
              </span>
            )
            // 불러오는 동안에도 같은 말풍선이 "입력 중"을 보여 주다가, 날씨가 오면 그대로 문장을 띄웁니다.
            : <TypingTip lines={outingTip || null} />}
        </div>
      </div>
      {headingMeta && <div className="outfit-meta-mobile">{headingMeta}</div>}
      <div className="outfit-weather-side">
        {tips.length > 0 && (
          <ul className="outfit-weather-chips" aria-label="날씨에 따른 추가 팁">
            {tips.map(({ kind, text }) => {
              const Icon = tipIcons[kind]
              return <li key={kind}><Icon size={15} aria-hidden="true" />{text}</li>
            })}
          </ul>
        )}
        <dl className="outfit-weather-metrics" aria-label="옷차림 기준 날씨">
          {/* 게이지 범위: 기온 -15~35°C, 강수확률 0~100%, 바람 0~14m/s */}
          <div><Gauge value={current?.temperature} min={-15} max={35} /><dt>현재 온도</dt><dd>{show(current?.temperature, '°C')}</dd></div>
          <div><Gauge value={current?.feelsLike} min={-15} max={35} /><dt>체감온도</dt><dd>{show(current?.feelsLike, '°C')}</dd></div>
          <div><Gauge value={current?.rainChance} min={0} max={100} /><dt>강수확률</dt><dd>{show(current?.rainChance, '%')}</dd></div>
          <div><Gauge value={current?.windSpeed} min={0} max={14} /><dt>바람</dt><dd>{show(current?.windSpeed, ' m/s')}</dd></div>
        </dl>
      </div>
    </div>
  )
}
