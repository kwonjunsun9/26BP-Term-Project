import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Info, Navigation2, Umbrella, X } from 'lucide-react'
import { sampleHourlyWeather, sampleSunEvents, sampleWeeklyWeather } from './sampleData'
import { isDaylight } from './weather'
import type { CurrentWeather, WeatherPosition, WeatherSky } from './weather'
import WeatherScene from './WeatherScene'

const sunColor = 'var(--weather-sun-icon, #c98218)'
const sunShape = (
  <>
    <circle r={7.4} fill={sunColor} />
    <path
      d="M0 -13.2v2.6 M0 10.6v2.6 M-13.2 0h2.6 M10.6 0h2.6 M-9.3 -9.3l1.8 1.8 M7.5 7.5l1.8 1.8 M9.3 -9.3l-1.8 1.8 M-7.5 7.5l-1.8 1.8"
      fill="none" stroke={sunColor} strokeWidth={2.75} strokeLinecap="round"
    />
  </>
)
const cloudShape = 'M7 22C3.1 22 0 19 0 15.4C0 12.4 2.2 9.7 5.5 9.2C6.1 4.6 9.9 1.5 14.5 1.5C19 1.5 22.6 4.5 23.5 8.2C27 8.1 30 11 30 14.8C30 18.8 26.9 22 22.9 22Z'
const rainDrop = 'M1.1 0C1.5 2 2.2 3.7 2.2 5.1C2.2 6.6 1.1 7.6 -.2 7.6C-1.7 7.6 -2.7 6.5 -2.7 5.2C-2.7 3.7 -.9 1.9 1.1 0Z'

const weatherIcons = {
  sunny: {
    label: '낮 맑음',
    shape: <g transform="translate(22 22) scale(1.12)">{sunShape}</g>,
  },
  clearNight: {
    label: '밤 맑음',
    shape: (
      <>
        <path fill="var(--weather-moon-icon, #416a9f)" d="M27 6C17 4 7.5 11.2 7.5 21.7C7.5 30.3 14.4 36.7 22.8 36.7C29.7 36.7 35.3 32.4 37.3 26.3C33.6 27.6 29.1 26.7 26 23.9C20.7 19.1 20.4 12 27 6Z" />
        <path fill={sunColor} d="M33 6Q33.7 11.4 38 12Q33.7 12.6 33 18Q32.3 12.6 28 12Q32.3 11.4 33 6Z" />
      </>
    ),
  },
  partlyCloudy: {
    label: '구름 많음',
    shape: (
      <>
        <g transform="translate(27.7 16) scale(.78)">{sunShape}</g>
        <path d={cloudShape} fill="var(--weather-cloud-icon, #7994b2)" transform="translate(5 15)" />
      </>
    ),
  },
  cloudy: {
    label: '흐림',
    shape: <path d={cloudShape} fill="var(--weather-cloud-icon, #6684a7)" transform="translate(5.5 8) scale(1.1)" />,
  },
  rain: {
    label: '비',
    shape: (
      <>
        <path d={cloudShape} fill="var(--weather-cloud-icon, #6684a7)" transform="translate(7 3)" />
        <g fill="var(--weather-rain-icon, #317bc2)">
          <path d={rainDrop} transform="translate(13.5 28)" />
          <path d={rainDrop} transform="translate(22 29.5)" />
          <path d={rainDrop} transform="translate(30.5 28)" />
        </g>
      </>
    ),
  },
  snow: {
    label: '눈',
    shape: (
      <path
        d="M22 6v32M8 14l28 16M8 30l28-16m-18-4 4 4 4-4m-8 24 4-4 4 4"
        fill="none" stroke="var(--weather-snow-icon, #3c7099)" strokeWidth={2.6} strokeLinecap="round"
      />
    ),
  },
}

function WeatherIcon({ sky, className, decorative = false }: { sky: WeatherSky; className: string; decorative?: boolean }) {
  const { label, shape } = weatherIcons[sky]
  const accessibility = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label }

  return (
    <svg className={className} data-sky={sky} viewBox="0 0 44 44" focusable="false" {...accessibility}>
      {shape}
    </svg>
  )
}

function ForecastInfo() {
  const [isOpen, setIsOpen] = useState(false)
  const guideId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const guideRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (isOpen) guideRef.current?.scrollIntoView({ block: 'nearest' })
  }, [isOpen])

  function closeGuide() {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div className="forecast-info" onKeyDown={(event) => {
      if (isOpen && event.key === 'Escape') {
        event.preventDefault()
        closeGuide()
      }
    }}>
      <button
        type="button"
        className="forecast-info-button"
        ref={buttonRef}
        aria-label="날씨 아이콘과 출처 안내"
        aria-expanded={isOpen}
        aria-controls={guideId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Info size={17} aria-hidden="true" />
      </button>
      <section id={guideId} className="forecast-icon-guide" ref={guideRef} aria-labelledby={`${guideId}-title`} hidden={!isOpen}>
        <div className="forecast-icon-guide-heading">
          <h3 id={`${guideId}-title`}>날씨 아이콘</h3>
          <span>기온 단위 (°C)</span>
          <button type="button" className="forecast-icon-guide-close" onClick={closeGuide} aria-label="날씨 안내 닫기">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="forecast-icon-list">
          {(Object.keys(weatherIcons) as WeatherSky[]).map((sky) => (
            <li key={sky}>
              <WeatherIcon sky={sky} className="forecast-guide-sky-icon" decorative />
              {weatherIcons[sky].label}
            </li>
          ))}
        </ul>
        <p className="forecast-icon-guide-source">
          시간별·주간 예보는 예시 데이터입니다.
        </p>
      </section>
    </div>
  )
}

function useForecastScroll() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  useEffect(() => {
    const scroller = scrollRef.current
    if (!scroller) return

    const updateButtons = () => {
      const { scrollLeft, scrollWidth, clientWidth } = scroller
      const hasPrevious = scrollLeft > 1
      const hasNext = scrollLeft + clientWidth < scrollWidth - 1
      const focused = document.activeElement
      if (focused?.getAttribute('aria-controls') === scroller.id && (
        (!hasPrevious && focused.classList.contains('forecast-scroll-previous')) ||
        (!hasNext && focused.classList.contains('forecast-scroll-next'))
      )) {
        scroller.focus({ preventScroll: true })
      }
      setCanScrollLeft(hasPrevious)
      setCanScrollRight(hasNext)
    }

    updateButtons()
    scroller.addEventListener('scroll', updateButtons, { passive: true })
    const resizeObserver = new ResizeObserver(updateButtons)
    resizeObserver.observe(scroller)

    return () => {
      scroller.removeEventListener('scroll', updateButtons)
      resizeObserver.disconnect()
    }
  }, [])

  return { scrollRef, canScrollLeft, canScrollRight }
}

function ForecastScrollControls({ scrollerId, unit, canScrollLeft, canScrollRight, onMove }: {
  scrollerId: string
  unit: string
  canScrollLeft: boolean
  canScrollRight: boolean
  onMove: (direction: number) => void
}) {
  return (
    <div className="forecast-scroll-controls" data-can-scroll-left={canScrollLeft} data-can-scroll-right={canScrollRight}>
      <button className="forecast-scroll-previous" type="button" aria-label={`이전 ${unit} 보기`} aria-controls={scrollerId} disabled={!canScrollLeft} onClick={() => onMove(-1)}>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <button className="forecast-scroll-next" type="button" aria-label={`다음 ${unit} 보기`} aria-controls={scrollerId} disabled={!canScrollRight} onClick={() => onMove(1)}>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  )
}

// A named wind comes from this bearing. Its arrow points towards where it blows.
const windBearings = { 북: 0, 북동: 45, 동: 90, 남동: 135, 남: 180, 남서: 225, 서: 270, 북서: 315 }
const seoulTimeZone = 'Asia/Seoul'
const millisecondsPerMinute = 60_000
const millisecondsPerHour = 60 * millisecondsPerMinute
const graphHeight = 36
const graphColumnWidth = 100
const graphTop = 5
const graphBottom = 23
const koreanTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: seoulTimeZone,
})
const koreanDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: seoulTimeZone,
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})
const isoDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: seoulTimeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const weeklyWeekday = new Intl.DateTimeFormat('ko-KR', { timeZone: seoulTimeZone, weekday: 'short' })

function WeeklyForecast({ currentTime }: { currentTime: Date }) {
  const { scrollRef, canScrollLeft, canScrollRight } = useForecastScroll()

  function moveForecast(direction: number) {
    const scroller = scrollRef.current
    if (scroller) scroller.scrollBy({ left: direction * scroller.clientWidth })
  }

  const days = sampleWeeklyWeather.map(({ morning, afternoon, low, high }, index) => {
    const date = new Date(currentTime.getTime() + index * 24 * millisecondsPerHour)
    const dateKey = isoDate.format(date)
    const label = index === 0 ? '오늘' : index === 1 ? '내일' : weeklyWeekday.format(date)
    const periods = [['오전', morning], ['오후', afternoon]] as const

    return (
      <li className="weekly-forecast-day" key={dateKey}>
        <div className="weekly-day-date">
          <h3 data-weekday={label}>{label}</h3>
          <time dateTime={dateKey}>{dateKey.slice(5).replace('-', '.')}</time>
        </div>
        <div className="weekly-day-periods">
          {periods.map(([label, { sky, rainChance }]) => (
            <div className="weekly-day-period" role="group" aria-label={label} key={label}>
              <WeatherIcon sky={sky} className="weekly-sky-icon" />
              <span className="weekly-period-label" aria-hidden="true">{label}</span>
              <span className="weekly-rain-chance">{rainChance}%</span>
            </div>
          ))}
        </div>
        <div className="weekly-day-temperatures" role="group" aria-label="최저 및 최고 기온">
          <span aria-hidden="true">최저 / 최고</span>
          <p><strong className="weekly-low">{low}°</strong> / <strong className="weekly-high">{high}°</strong></p>
        </div>
      </li>
    )
  })

  return (
    <section className="weekly-forecast" aria-labelledby="weekly-weather-title">
      <div className="weekly-forecast-heading">
        <h2 id="weekly-weather-title">주간 예보</h2>
        <span className="sample-label">예시 예보</span>
        <ForecastInfo />
      </div>
      <div className="weekly-forecast-column-headings" aria-hidden="true">
        <div className="weekly-period-headings"><span>오전</span><span>오후</span></div>
        <span>최저 / 최고</span>
      </div>
      <ul className="weekly-forecast-featured">{days.slice(0, 2)}</ul>
      <div className="weekly-forecast-strip">
        <ForecastScrollControls scrollerId="weekly-weather-scroll" unit="날짜" canScrollLeft={canScrollLeft} canScrollRight={canScrollRight} onMove={moveForecast} />
        <div className="weekly-forecast-scroll" id="weekly-weather-scroll" ref={scrollRef} role="region" aria-label="이후 6일 예보" tabIndex={canScrollLeft || canScrollRight ? 0 : -1}>
          <ul className="weekly-forecast-days">{days.slice(2)}</ul>
        </div>
      </div>
    </section>
  )
}

function readElapsedMinutes() {
  return Math.floor(Date.now() / millisecondsPerMinute)
}

function getWeatherComment({ temperature, windSpeed }: CurrentWeather) {
  const breezy = windSpeed !== null && windSpeed >= 3

  if (temperature === null) {
    return {
      summary: '기온을 확인할 수 없어요.',
      tip: breezy ? '바람을 막아 줄 외투를 챙겨보세요.' : '외출 전 현지 날씨를 확인해 주세요.',
    }
  }

  if (temperature < 0) {
    return {
      summary: breezy ? '영하의 기온에 바람까지 불어 더 춥게 느껴져요.' : '지금은 영하의 기온이라 추워요.',
      tip: '따뜻한 외투를 입고 목도리를 챙겨보세요.',
    }
  }

  if (temperature < 10) {
    return {
      summary: breezy ? '기온이 낮고 바람이 불어 쌀쌀해요.' : '지금은 기온이 낮아 쌀쌀해요.',
      tip: breezy ? '니트 위에 바람을 막아 줄 외투를 걸쳐보세요.' : '니트에 따뜻한 재킷을 걸쳐보세요.',
    }
  }

  if (temperature < 18) {
    return {
      summary: breezy ? '선선한 기온에 바람도 불어요.' : '지금은 선선해요.',
      tip: breezy ? '바람을 막아 줄 가벼운 재킷을 챙겨보세요.' : '가벼운 재킷을 챙겨보세요.',
    }
  }

  const hot = temperature >= 25
  const summary = hot ? '지금은 더운 편이에요.' : '지금은 포근해요.'
  return {
    summary: breezy ? `${summary} 바람도 불어요.` : summary,
    tip: hot ? '통기성 좋은 반소매를 입어보세요.' : '가벼운 긴팔 상의를 입어보세요.',
  }
}

type WeatherState =
  | { status: 'loading' }
  | { status: 'success'; weather: CurrentWeather }
  | { status: 'error' }

const weatherNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })

function formatReading(value: number | null, unit: string) {
  return value === null ? '미제공' : `${weatherNumber.format(value)}${unit}`
}

function WeatherSourceTime({ timestamp, today }: { timestamp: string; today: Date }) {
  const time = new Date(timestamp)
  return (
    <time dateTime={timestamp}>
      {isoDate.format(time) !== isoDate.format(today) && `${koreanDate.format(time)} `}
      {koreanTime.format(time)}
    </time>
  )
}

function CurrentWeatherCard({ position, currentTime }: { position: WeatherPosition | null; currentTime: Date }) {
  const [state, setState] = useState<WeatherState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const grid = position?.grid

  useEffect(() => {
    if (!grid) return
    const controller = new AbortController()
    const params = new URLSearchParams({ nx: String(grid.nx), ny: String(grid.ny) })

    async function loadWeather() {
      try {
        const response = await fetch(`/api/weather/current?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Weather request failed')
        const weather: CurrentWeather = await response.json()
        if (!controller.signal.aborted) setState({ status: 'success', weather })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' })
      }
    }

    void loadWeather()
    return () => controller.abort()
  }, [grid, attempt])

  function retryWeather() {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  if (state.status === 'loading') {
    return <p className="weather-summary weather-status" role="status">날씨를 불러오는 중이에요.</p>
  }

  if (state.status === 'error') {
    return (
      <div className="weather-summary weather-status">
        <p role="alert">현재 날씨를 불러오지 못했어요.</p>
        <button className="weather-retry" type="button" onClick={retryWeather}>다시 시도</button>
      </div>
    )
  }

  const { weather } = state
  const { temperature, feelsLike, windSpeed, humidity, rainChance, sky, observedAt, forecastAt } = weather
  const currentSky = sky === 'sunny' && position && !isDaylight(currentTime, position) ? 'clearNight' : sky
  const weatherLabel = currentSky === 'sunny' || currentSky === 'clearNight'
    ? '맑음'
    : currentSky ? weatherIcons[currentSky].label : '날씨 상태 미제공'
  const weatherComment = getWeatherComment(weather)

  return (
    <>
      <p className="weather-comment">
        <strong>{weatherComment.summary}</strong>
        <span>{weatherComment.tip}</span>
      </p>
      <div className="weather-overview">
        <div className="weather-summary" data-sky={currentSky ?? undefined}>
          {currentSky && <WeatherScene key={currentSky} sky={currentSky} />}
          <time className="weather-date" dateTime={isoDate.format(currentTime)}>{koreanDate.format(currentTime)}</time>
          <div className="weather-reading">
            {currentSky && <WeatherIcon sky={currentSky} className="weather-sky-icon" decorative />}
            {temperature === null
              ? <span>기온 미제공</span>
              : <strong aria-label={`기온 ${formatReading(temperature, '°C')}`}>{weatherNumber.format(temperature)}<span>°</span></strong>}
          </div>
          <p className="weather-details">
            <strong>{weatherLabel}</strong>
            <span className="weather-rain-chance">
              <Umbrella size={16} strokeWidth={1.75} aria-hidden="true" />
              강수확률 {formatReading(rainChance, '%')}
            </span>
          </p>
          <p className="weather-source">
            <a href="https://www.data.go.kr/data/15084084/openapi.do">기상청</a>
            <span><WeatherSourceTime timestamp={observedAt} today={currentTime} /> 관측</span>
            {forecastAt && <span><WeatherSourceTime timestamp={forecastAt} today={currentTime} /> 예보</span>}
          </p>
        </div>

        <dl className="weather-metrics">
          <div>
            <dt>체감온도{feelsLike !== null && ' (추정)'}</dt>
            <dd>{formatReading(feelsLike, '°')}</dd>
          </div>
          <div>
            <dt>풍속</dt>
            <dd>{formatReading(windSpeed, ' m/s')}</dd>
          </div>
          <div>
            <dt>습도</dt>
            <dd>{formatReading(humidity, '%')}</dd>
          </div>
        </dl>
      </div>
    </>
  )
}

export default function WeatherPanel({ position, fallbackAttempt }: {
  position: WeatherPosition | null
  fallbackAttempt: number
}) {
  const [elapsedMinutes, setElapsedMinutes] = useState(readElapsedMinutes)
  const { scrollRef: forecastScroll, canScrollLeft, canScrollRight } = useForecastScroll()

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedMinutes(readElapsedMinutes()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  function moveForecast(direction: number) {
    const scroller = forecastScroll.current
    if (!scroller) return
    const pinnedColumnWidth = scroller.querySelector('th')?.offsetWidth ?? 0
    scroller.scrollBy({ left: direction * (scroller.clientWidth - pinnedColumnWidth) })
  }

  const currentTime = new Date(elapsedMinutes * millisecondsPerMinute)
  const currentHour = Number(koreanTime.format(currentTime).slice(0, 2))
  const gridKey = position ? `${position.grid.nx},${position.grid.ny}:${fallbackAttempt}` : 'waiting-for-location'
  const forecast = [
    ...sampleHourlyWeather.slice(currentHour),
    ...sampleHourlyWeather.slice(0, currentHour),
  ].map((entry, index) => ({
    ...entry,
    timeLabel: `${String(entry.hour).padStart(2, '0')}시`,
    nextDay: currentHour + index >= 24,
  }))
  const nextDayIndex = forecast.findIndex(({ nextDay }) => nextDay)
  const temperatures = forecast.map(({ temperature }) => temperature)
  const minimumTemperature = Math.min(...temperatures)
  const temperatureRange = Math.max(1, Math.max(...temperatures) - minimumTemperature)
  const graphWidth = forecast.length * graphColumnWidth
  const temperaturePoints = temperatures.map((temperature, index) => ({
    x: (index + .5) * graphColumnWidth,
    y: graphBottom - (temperature - minimumTemperature) / temperatureRange * (graphBottom - graphTop),
  }))
  const firstPoint = temperaturePoints[0]
  const temperatureCurve = temperaturePoints.slice(1).map((point, index) => {
    const previous = temperaturePoints[index]
    const midpoint = (previous.x + point.x) / 2
    return `C ${midpoint},${previous.y} ${midpoint},${point.y} ${point.x},${point.y}`
  }).join(' ')
  const temperatureArea = `M 0,${firstPoint.y} H ${firstPoint.x} ${temperatureCurve} H ${graphWidth} V ${graphHeight} H 0 Z`

  return (
    <section className="weather-card" aria-label="오늘 날씨 상세">
      <CurrentWeatherCard key={gridKey} position={position} currentTime={currentTime} />

      <div className="weather-forecast">
        <div className="forecast-heading">
          <h2 id="hourly-weather-title">시간별 예보</h2>
          <span className="sample-label">예시 예보</span>
          <ForecastInfo />
        </div>
        <ForecastScrollControls scrollerId="hourly-weather-scroll" unit="시간대" canScrollLeft={canScrollLeft} canScrollRight={canScrollRight} onMove={moveForecast} />
        <div className="weather-hourly-scroll" id="hourly-weather-scroll" ref={forecastScroll} role="region" aria-labelledby="hourly-weather-title" tabIndex={0}>
          <table
            className="weather-hourly"
            aria-labelledby="hourly-weather-title"
            style={{ width: `calc(var(--forecast-label-width) + ${forecast.length} * var(--forecast-hour-width))` }}
          >
            <colgroup>
              <col className="forecast-label-column" />
              <col className="forecast-hour-column" span={forecast.length} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">시각</th>
                {forecast.map(({ hour, timeLabel, nextDay }) => {
                  const sunEvent = sampleSunEvents.find(({ time }) => Number(time.slice(0, 2)) === hour)
                  const columnLabel = `${nextDay ? '내일' : '오늘'} ${timeLabel}`
                  return (
                    <th
                      id={`forecast-hour-${hour}`}
                      scope="col"
                      className={nextDay ? 'hourly-next-day' : undefined}
                      aria-label={sunEvent ? `${columnLabel}, ${sunEvent.label} ${sunEvent.time}` : columnLabel}
                      key={hour}
                    >
                      {nextDay && hour === 0 && <span className="hourly-day-label">내일</span>}
                      {sunEvent && (
                        <span className="hourly-sun-event">
                          {sunEvent.label}{' '}<time dateTime={sunEvent.time}>{sunEvent.time}</time>
                        </span>
                      )}
                      {timeLabel}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              <tr className="hourly-sky-row">
                <th scope="row" aria-label="날씨" />
                {forecast.map(({ hour, sky, rainfall }) => (
                  <td key={hour}>
                    <WeatherIcon sky={rainfall > 0 ? 'rain' : sky} className="hourly-sky-icon" />
                  </td>
                ))}
              </tr>
              <tr>
                <th id="hourly-temperature-label" scope="row" rowSpan={2} aria-label="기온" />
                <td className="hourly-temperature-plot" colSpan={forecast.length}>
                  <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <defs>
                      <linearGradient id="hourly-temperature-fill" x2="0" y2={graphHeight} gradientUnits="userSpaceOnUse">
                        <stop offset="45%" stopColor="#c4e4fa" />
                        <stop offset="100%" stopColor="#e9f6ff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={temperatureArea} fill="url(#hourly-temperature-fill)" />
                  </svg>
                </td>
              </tr>
              <tr className="hourly-temperature">
                {forecast.map(({ hour, temperature }) => (
                  <td key={hour} headers={`hourly-temperature-label forecast-hour-${hour}`}>{temperature}°</td>
                ))}
              </tr>
              <tr className="hourly-rain-chance">
                <th scope="row">강수확률</th>
                {forecast.map(({ hour, rainChance }) => <td key={hour}>{rainChance}%</td>)}
              </tr>
              <tr>
                <th scope="row">강수량 <span className="hourly-unit">mm</span></th>
                {forecast.map(({ hour, rainfall }) => <td key={hour}>{rainfall}</td>)}
              </tr>
              <tr className="hourly-humidity">
                <th scope="row">습도 <span className="hourly-unit">%</span></th>
                {forecast.map(({ hour, humidity }) => <td key={hour}>{humidity}</td>)}
              </tr>
              <tr className="hourly-wind">
                <th scope="row">바람 <span className="hourly-unit">m/s</span></th>
                {forecast.map(({ hour, wind, windDirection }) => (
                  <td key={hour}>
                    <span className="hourly-wind-reading">
                      <Navigation2
                        size={15}
                        fill="currentColor"
                        strokeWidth={1.4}
                        role="img"
                        aria-label={`${windDirection}풍`}
                        style={{ transform: `rotate(${windBearings[windDirection] + 180}deg)` }}
                      >
                        <title>{windDirection}풍</title>
                      </Navigation2>
                      <span>{wind}</span>
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          {nextDayIndex >= 0 && (
            <span
              className="hourly-day-divider"
              style={{ insetInlineStart: `calc(var(--forecast-label-width) + ${nextDayIndex} * var(--forecast-hour-width))` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <WeeklyForecast currentTime={currentTime} />
    </section>
  )
}
