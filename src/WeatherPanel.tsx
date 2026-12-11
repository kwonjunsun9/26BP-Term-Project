import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentProps, Dispatch, SetStateAction } from 'react'
import { ChevronLeft, ChevronRight, Info, Navigation2, Umbrella, X } from 'lucide-react'
import RetryButton from './RetryButton'
import { fetchCurrentWeather, fetchWeatherForecast, isDaylight } from './weather'
import type { CurrentWeather, DustReading, HourlyForecastPoint, WeatherForecast, WeatherPosition, WeatherSky } from './weather'
import WeatherScene from './WeatherScene'
import type { PointerEvent as ReactPointerEvent } from 'react'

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

function WeatherIcon({ sky, className, decorative = false }: {
  sky: WeatherSky | null
  className: string
  decorative?: boolean
}) {
  if (!sky) return <span className={className} role="img" aria-label="날씨 미제공">—</span>
  const { label, shape } = weatherIcons[sky]
  const accessibility = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label }

  return (
    <svg className={className} data-sky={sky} viewBox="0 0 44 44" focusable="false" {...accessibility}>
      {shape}
    </svg>
  )
}

function WeatherInfoButton(props: Pick<
  ComponentProps<'button'>, 'ref' | 'aria-label' | 'aria-expanded' | 'aria-controls' | 'onClick'
>) {
  return (
    <button {...props} type="button" className="weather-info-button">
      <Info size={17} aria-hidden="true" />
    </button>
  )
}

// 마우스를 올리면 안내를 열고, 내리면 닫습니다(마우스일 때만). 터치·키보드는 눌러서 엽니다.
// 아이콘과 안내 사이 작은 틈을 지나가는 동안 닫히지 않도록 잠깐 기다렸다가 닫습니다.
function useHoverOpen(setIsOpen: Dispatch<SetStateAction<boolean>>) {
  const timer = useRef<number | undefined>(undefined)
  const hovered = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return {
    hovered,
    handlers: {
      onPointerEnter(event: ReactPointerEvent) {
        if (event.pointerType !== 'mouse') return
        window.clearTimeout(timer.current)
        hovered.current = true
        setIsOpen(true)
      },
      onPointerLeave(event: ReactPointerEvent) {
        if (event.pointerType !== 'mouse' || !hovered.current) return
        timer.current = window.setTimeout(() => {
          hovered.current = false
          setIsOpen(false)
        }, 120)
      },
    },
    // 마우스로 열린 상태에서 누르면 닫지 않고 고정합니다(마우스를 내려도 열려 있음).
    toggle() {
      if (hovered.current) {
        hovered.current = false
        return
      }
      setIsOpen((open) => !open)
    },
  }
}

function ForecastInfo({ kind, sources, currentTime }: {
  kind: 'hourly' | 'weekly'
  sources: WeatherForecast['sources']
  currentTime: Date
}) {
  const [isOpen, setIsOpen] = useState(false)
  const hover = useHoverOpen(setIsOpen)
  const guideId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const guideRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (isOpen && !hover.hovered.current) guideRef.current?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, hover.hovered])

  function closeGuide() {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div className="forecast-info" {...hover.handlers} onKeyDown={(event) => {
      if (isOpen && event.key === 'Escape') {
        event.preventDefault()
        closeGuide()
      }
    }}>
      <WeatherInfoButton
        ref={buttonRef}
        aria-label="날씨 아이콘과 출처 안내"
        aria-expanded={isOpen}
        aria-controls={guideId}
        onClick={hover.toggle}
      />
      <section id={guideId} className="forecast-icon-guide info-fade" ref={guideRef} aria-labelledby={`${guideId}-title`} data-open={isOpen || undefined}>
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
        <div className="forecast-icon-guide-source">
          <p>
            <a href="https://www.weather.go.kr/">기상청 단기예보</a>
            {sources.short && <> · <WeatherSourceTime timestamp={sources.short} today={currentTime} /> 발표</>}
          </p>
          {kind === 'hourly' ? (
            <p>일출·일몰은 위치를 기준으로 계산한 시각입니다.</p>
          ) : (
            <>
              <p><a href="https://www.weather.go.kr/">기상청 중기예보</a></p>
              {sources.land && (
                <p>날씨 {sources.land.name} · <WeatherSourceTime timestamp={sources.land.issuedAt} today={currentTime} /> 발표</p>
              )}
              {sources.temperature && (
                <p>기온 {sources.temperature.name} · <WeatherSourceTime timestamp={sources.temperature.issuedAt} today={currentTime} /> 발표</p>
              )}
              <p>단기예보의 오전·오후 강수확률은 각 시간대의 최댓값입니다.</p>
            </>
          )}
        </div>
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

const windDirections = ['북', '북동', '동', '남동', '남', '남서', '서', '북서']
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

function WeeklyForecast({ forecast, currentTime, onRetry }: {
  forecast: WeatherForecast
  currentTime: Date
  onRetry: () => void
}) {
  const { scrollRef, canScrollLeft, canScrollRight } = useForecastScroll()

  function moveForecast(direction: number) {
    const scroller = scrollRef.current
    if (scroller) scroller.scrollBy({ left: direction * scroller.clientWidth })
  }

  const today = isoDate.format(currentTime)
  const tomorrow = isoDate.format(currentTime.getTime() + 24 * millisecondsPerHour)
  const days = forecast.weekly.map(({ date: dateKey, low, high, periods }) => {
    const date = new Date(`${dateKey}T00:00:00+09:00`)
    const label = dateKey === today ? '오늘' : dateKey === tomorrow ? '내일' : weeklyWeekday.format(date)

    return (
      <li className="weekly-forecast-day" key={dateKey}>
        <div className="weekly-day-date">
          <h3 data-weekday={label}>{label}</h3>
          <time dateTime={dateKey}>{dateKey.slice(5).replace('-', '.')}</time>
        </div>
        <div className="weekly-day-periods" data-daily={periods.length === 1}>
          {periods.map(({ label, sky, rainChance }) => (
            <div className="weekly-day-period" role="group" aria-label={label} key={label}>
              <WeatherIcon sky={sky} className="weekly-sky-icon" />
              <span className="weekly-period-label" aria-hidden="true">{label}</span>
              <span className="weekly-rain-chance">{formatReading(rainChance, '%')}</span>
            </div>
          ))}
        </div>
        <div className="weekly-day-temperatures" role="group" aria-label="최저 및 최고 기온">
          <span aria-hidden="true">최저 / 최고</span>
          <p><strong className="weekly-low">{formatTemperature(low)}</strong> / <strong className="weekly-high">{formatTemperature(high)}</strong></p>
        </div>
      </li>
    )
  })

  return (
    <section className="weekly-forecast" aria-labelledby="weekly-weather-title">
      <div className="weekly-forecast-heading">
        <h2 id="weekly-weather-title">주간 예보</h2>
        <ForecastInfo kind="weekly" sources={forecast.sources} currentTime={currentTime} />
      </div>
      {(!forecast.sources.land || !forecast.sources.temperature) && (
        <div className="forecast-notice">
          <p>주간 예보를 불러오지 못했습니다.</p>
          <RetryButton label="주간 예보 다시 시도" onRetry={onRetry} />
        </div>
      )}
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

type WeatherState =
  | { status: 'loading' }
  | { status: 'success'; weather: CurrentWeather }
  | { status: 'error' }

const weatherNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const temperatureNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })

function formatWindDirection(degrees: number) {
  return windDirections[Math.round(degrees / 45) % windDirections.length]
}

function formatReading(value: number | null, unit: string) {
  return value === null ? '미제공' : `${weatherNumber.format(value)}${unit}`
}

function formatTemperature(value: number | null, unit = '°') {
  if (value === null) return '미제공'
  return `${temperatureNumber.format(Math.abs(value) < .5 ? 0 : value)}${unit}`
}

function formatRainfall(rainfall: string | null) {
  return rainfall?.replace(/^(\d+(?:\.\d+)?)\s*mm$/, '$1') ?? '미제공'
}

function formatUvIndex(index: number | null) {
  if (index === null) return '미제공'
  const grade = index < 3 ? '낮음' : index < 6 ? '보통' : index < 8 ? '높음' : index < 11 ? '매우 높음' : '위험'
  return `${formatReading(index, '')} ${grade}`
}

function WeatherDustReading({ label, reading }: { label: string; reading: DustReading | null }) {
  return (
    <span className="weather-dust-reading" role="group" aria-label={label}>
      {reading?.grade && <span className="weather-dust-grade" data-grade={reading.grade}>{reading.grade}{' '}</span>}
      {formatReading(reading?.concentration ?? null, '')}
    </span>
  )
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

function WeatherSourceInfo({ observedAt, forecastAt, airQuality, currentTime }: Pick<
  CurrentWeather, 'observedAt' | 'forecastAt' | 'airQuality'
> & { currentTime: Date }) {
  const [isOpen, setIsOpen] = useState(false)
  const hover = useHoverOpen(setIsOpen)
  const popupId = useId()
  const sourceRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !sourceRef.current?.contains(event.target)) setIsOpen(false)
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      if (sourceRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
    }

    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [isOpen])

  return (
    <div className="weather-source-info" ref={sourceRef} {...hover.handlers}>
      <WeatherInfoButton
        ref={buttonRef}
        aria-label="데이터 출처"
        aria-controls={popupId}
        aria-expanded={isOpen}
        onClick={hover.toggle}
      />
      <section
        id={popupId}
        className="weather-source-popup info-fade"
        aria-labelledby={`${popupId}-title`}
        data-open={isOpen || undefined}
      >
        <h3 id={`${popupId}-title`}>데이터 출처</h3>
        <dl>
          <div>
            <dt>
              <a href="https://www.weather.go.kr/" target="_blank" rel="noopener noreferrer">날씨 정보 - 기상청</a>
            </dt>
            <dd>
              <WeatherSourceTime timestamp={observedAt} today={currentTime} /> 관측
              {forecastAt && <> · <WeatherSourceTime timestamp={forecastAt} today={currentTime} /> 예보</>}
            </dd>
          </div>
          {airQuality && (
            <div>
              <dt>
                <a href="https://www.airkorea.or.kr/" target="_blank" rel="noopener noreferrer">미세먼지 측정 - 에어코리아</a>
              </dt>
              <dd>
                {airQuality.station} 측정소
                {airQuality.measuredAt && <> · <WeatherSourceTime timestamp={airQuality.measuredAt} today={currentTime} /> 측정</>}
              </dd>
            </div>
          )}
          {/* 행정동 경계 출처(원래 화면 맨 아래에 있던 줄) */}
          <div>
            <dt>
              행정동 경계 <a href="https://sgis.kostat.go.kr/" target="_blank" rel="noopener noreferrer">SGIS</a> (공공누리 제1유형)
            </dt>
            <dd>
              <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noopener noreferrer">vuski/admdongkor</a>
              {' · '}
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  )
}

function CurrentWeatherCard({ position, currentTime }: { position: WeatherPosition | null; currentTime: Date }) {
  const [state, setState] = useState<WeatherState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const grid = position?.grid
  const areaNo = position?.areaNo

  useEffect(() => {
    if (!grid) return
    const controller = new AbortController()
    const query = { grid, areaNo }
    async function loadWeather() {
      try {
        const weather = await fetchCurrentWeather(query, controller.signal)
        if (!controller.signal.aborted) setState({ status: 'success', weather })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' })
      }
    }

    void loadWeather()
    return () => controller.abort()
  }, [grid, areaNo, attempt])

  function retryWeather() {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  if (state.status === 'loading') {
    // 불러오는 동안 실제 카드 모양의 회색 막대(스켈레톤)를 보여 줍니다.
    return (
      <div className="weather-overview" aria-busy="true">
        <p className="sr-only" role="status">날씨를 불러오는 중이에요.</p>
        <div className="weather-summary weather-skeleton" aria-hidden="true">
          <i className="skeleton-bar" /><i className="skeleton-bar" /><i className="skeleton-bar" /><i className="skeleton-bar" />
        </div>
        <div className="weather-metrics-card weather-skeleton-metrics" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((row) => <span key={row}><i className="skeleton-bar" /><i className="skeleton-bar" /></span>)}
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="weather-summary error-state">
        <p role="alert">현재 날씨를 불러오지 못했습니다.</p>
        <RetryButton label="현재 날씨 다시 시도" onRetry={retryWeather} />
      </div>
    )
  }

  const { weather } = state
  const {
    temperature, feelsLike, windSpeed, humidity, rainChance, sky, observedAt, forecastAt,
    low = null, high = null, windDirection = null, uvIndex = null, airQuality = null,
  } = weather
  const windDirectionName = windSpeed && windDirection !== null
    ? formatWindDirection(windDirection)
    : null
  const currentSky = sky === 'sunny' && position && !isDaylight(currentTime, position) ? 'clearNight' : sky
  const weatherLabel = currentSky === 'sunny' || currentSky === 'clearNight'
    ? '맑음'
    : currentSky ? weatherIcons[currentSky].label : '날씨 상태 미제공'

  return (
    <>
      <div className="weather-overview">
        <div className="weather-summary" data-sky={currentSky ?? undefined}>
          {currentSky && <WeatherScene key={currentSky} sky={currentSky} />}
          <time className="weather-date" dateTime={isoDate.format(currentTime)}>{koreanDate.format(currentTime)}</time>
          <div className="weather-reading">
            {currentSky && <WeatherIcon sky={currentSky} className="weather-sky-icon" decorative />}
            {temperature === null
              ? <span>기온 미제공</span>
              : <strong aria-label={`기온 ${formatTemperature(temperature, '°C')}`}>{formatTemperature(temperature, '')}<span>°</span></strong>}
          </div>
          <p className="weather-details">
            <strong>{weatherLabel}</strong>
            <span className="weather-rain-chance">
              <Umbrella size={16} strokeWidth={1.75} role="img" aria-label="강수확률" />
              {formatReading(rainChance, '%')}
            </span>
          </p>
          <p className="weather-range">최저 {formatTemperature(low)} · 최고 {formatTemperature(high)}</p>
        </div>

        <section className="weather-metrics-card" aria-label="상세정보">
          <WeatherSourceInfo observedAt={observedAt} forecastAt={forecastAt} airQuality={airQuality} currentTime={currentTime} />
          <dl className="weather-metrics">
            <div>
              <dt>체감온도</dt>
              <dd>{formatTemperature(feelsLike)}</dd>
            </div>
            <div>
              <dt>바람</dt>
              <dd>{windDirectionName && `${windDirectionName} `}{formatReading(windSpeed, ' m/s')}</dd>
            </div>
            <div>
              <dt>습도</dt>
              <dd>{formatReading(humidity, '%')}</dd>
            </div>
            <div>
              <dt title="기상청 3시간 예보">자외선 지수</dt>
              <dd>{formatUvIndex(uvIndex)}</dd>
            </div>
            <div className="weather-dust">
              <dt>미세 · 초미세 <span className="weather-dust-unit">㎍/㎥</span></dt>
              <dd className="weather-dust-values">
                {airQuality ? (
                  <>
                    <WeatherDustReading label="미세먼지" reading={airQuality.pm10} />
                    <WeatherDustReading label="초미세먼지" reading={airQuality.pm25} />
                  </>
                ) : '미제공'}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  )
}

function getSunEvents(date: string, position: WeatherPosition) {
  const midnight = Date.parse(`${date}T00:00:00+09:00`)
  const noon = 12 * 60

  function transition(start: number, end: number, daylight: boolean) {
    while (end - start > 1) {
      const middle = Math.floor((start + end) / 2)
      const time = new Date(midnight + middle * millisecondsPerMinute)
      if (isDaylight(time, position) === daylight) end = middle
      else start = middle
    }
    return new Date(midnight + end * millisecondsPerMinute)
  }

  return [
    { label: '일출', time: transition(0, noon, true) },
    { label: '일몰', time: transition(noon, 24 * 60, false) },
  ]
}

function temperatureAreas(hourly: HourlyForecastPoint[]) {
  const temperatures = hourly.flatMap(({ temperature }) => temperature === null ? [] : [temperature])
  if (!temperatures.length) return []

  const minimum = Math.min(...temperatures)
  const range = Math.max(1, Math.max(...temperatures) - minimum)
  const runs: { x: number; y: number }[][] = []
  let run: { x: number; y: number }[] | undefined

  for (const [index, { temperature }] of hourly.entries()) {
    if (temperature === null) {
      run = undefined
      continue
    }
    if (!run) {
      run = []
      runs.push(run)
    }
    run.push({
      x: (index + .5) * graphColumnWidth,
      y: graphBottom - (temperature - minimum) / range * (graphBottom - graphTop),
    })
  }

  return runs.map((points) => {
    const first = points[0]
    const last = points[points.length - 1]
    const left = first.x - graphColumnWidth / 2
    const right = last.x + graphColumnWidth / 2
    const curve = points.slice(1).map((point, index) => {
      const previous = points[index]
      const midpoint = (previous.x + point.x) / 2
      return `C ${midpoint},${previous.y} ${midpoint},${point.y} ${point.x},${point.y}`
    }).join(' ')
    return `M ${left},${first.y} H ${first.x} ${curve} H ${right} V ${graphHeight} H ${left} Z`
  })
}

function HourlyForecast({ forecast, position, currentTime }: {
  forecast: WeatherForecast
  position: WeatherPosition
  currentTime: Date
}) {
  const { scrollRef, canScrollLeft, canScrollRight } = useForecastScroll()
  const drag = useRef<{ pointerId: number; startX: number; startY: number; startScroll: number } | null>(null)

  function startDrag(event: ReactPointerEvent<HTMLElement>) {
    const scroller = scrollRef.current
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth || !event.isPrimary || event.button !== 0) return
    if (!(event.target instanceof Element) || event.target.closest('button, a, .forecast-icon-guide')) return

    // 손가락은 브라우저가 직접 스크롤한다(관성 포함). 마우스로 끌 때만 여기서 움직인다.
    if (event.pointerType !== 'mouse' || !scroller.contains(event.target)) return
    event.preventDefault()
    scroller.focus({ preventScroll: true })
    scroller.dataset.dragging = ''

    const { pointerId, clientX, clientY } = event
    drag.current = { pointerId, startX: clientX, startY: clientY, startScroll: scroller.scrollLeft }
    event.currentTarget.setPointerCapture(pointerId)
  }

  function dragForecast(event: ReactPointerEvent<HTMLElement>) {
    const scroller = scrollRef.current
    const active = drag.current
    if (!scroller || !active || active.pointerId !== event.pointerId) return

    const dx = active.startX - event.clientX
    const dy = active.startY - event.clientY
    if (!scroller.hasAttribute('data-dragging')) {
      if (Math.abs(dx) < Math.max(8, 1.3 * Math.abs(dy))) return
      scroller.dataset.dragging = ''
    }
    scroller.scrollLeft = active.startScroll + dx
  }

  function finishDrag(event: ReactPointerEvent<HTMLElement>) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    const scroller = scrollRef.current
    if (!scroller?.hasAttribute('data-dragging')) return
    const left = scroller.scrollLeft
    delete scroller.dataset.dragging
    scroller.scrollTo({ left })
  }

  function moveForecast(direction: number) {
    const scroller = scrollRef.current
    if (!scroller) return
    const pinnedColumnWidth = scroller.querySelector('th')?.offsetWidth ?? 0
    const hourWidth = scroller.querySelector<HTMLElement>('thead th:nth-child(2)')?.offsetWidth ?? 0
    const pageWidth = scroller.clientWidth - pinnedColumnWidth
    const maxLeft = scroller.scrollWidth - scroller.clientWidth
    if (!hourWidth || pageWidth <= 0) return
    // 남은 거리를 '한 화면을 넘지 않는 같은 간격'으로 나눠 넘긴다. 건너뛰는 시간 없이,
    // 가장 적은 횟수로 끝(또는 처음)에 닿고, 마지막에 반쯤 걸린 칸이 남지 않는다.
    const start = scroller.scrollLeft
    const remaining = direction > 0 ? maxLeft - start : start
    if (remaining <= 1) return
    const moves = Math.ceil((remaining - 1) / pageWidth)
    let left = direction > 0 ? maxLeft : 0
    if (moves > 1) {
      const target = start + direction * (remaining / moves)
      // 칸 경계에 맞추되, 한 화면보다 많이 넘어가지 않게 한다.
      let snapped = Math.round(target / hourWidth) * hourWidth
      if (Math.abs(snapped - start) > pageWidth) snapped -= direction * hourWidth
      left = snapped
    }
    // 처음과 끝을 넘어서 움직이지 않게 한다(Safari에서 넘긴 채 멈추는 것을 막음).
    scroller.scrollTo({ left: Math.min(maxLeft, Math.max(0, left)) })
  }

  const today = isoDate.format(currentTime)
  const tomorrow = isoDate.format(currentTime.getTime() + 24 * millisecondsPerHour)
  const hourly = forecast.hourly.map((entry) => {
    const time = new Date(entry.time)
    const date = isoDate.format(time)
    const hour = koreanTime.format(time).slice(0, 2)
    const sky: WeatherSky | null = entry.sky === 'sunny' && !isDaylight(time, position) ? 'clearNight' : entry.sky
    return { ...entry, sky, date, hour }
  })
  const dayBoundary = hourly.findIndex(({ date }, index) => index > 0 && date !== hourly[index - 1].date)
  const sunEvents = new Map([...new Set(hourly.map(({ date }) => date))].map((date) => [date, getSunEvents(date, position)]))
  const areas = temperatureAreas(forecast.hourly)

  return (
    <section
      className="weather-forecast"
      aria-labelledby="hourly-weather-title"
      onPointerDown={startDrag}
      onPointerMove={dragForecast}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
    >
      <div className="forecast-heading">
        <h2 id="hourly-weather-title">시간별 예보</h2>
        <ForecastInfo kind="hourly" sources={forecast.sources} currentTime={currentTime} />
      </div>
      <ForecastScrollControls scrollerId="hourly-weather-scroll" unit="시간대" canScrollLeft={canScrollLeft} canScrollRight={canScrollRight} onMove={moveForecast} />
      <div
        className="weather-hourly-scroll"
        id="hourly-weather-scroll"
        ref={scrollRef}
        role="region"
        aria-labelledby="hourly-weather-title"
        tabIndex={0}
      >
        {/* 표와 날짜 구분선을 표 너비에 맞춘 상자에 담는다. */}
        <div className="weather-hourly-track">
          <table
            className="weather-hourly"
            aria-labelledby="hourly-weather-title"
            style={{ width: `calc(var(--forecast-label-width) + ${hourly.length} * var(--forecast-hour-width))` }}
          >
            <colgroup>
              <col className="forecast-label-column" />
              <col className="forecast-hour-column" span={hourly.length} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">시각</th>
                {hourly.map(({ time, hour, date }, index) => {
                  const sunEvent = sunEvents.get(date)?.find(({ time }) => koreanTime.format(time).startsWith(hour + ':'))
                  const dayLabel = date === today ? '오늘' : date === tomorrow ? '내일' : date.slice(5).replace('-', '.')
                  const timeLabel = `${hour}시`
                  const columnLabel = `${dayLabel} ${timeLabel}`
                  return (
                    <th
                      id={`forecast-hour-${index}`}
                      scope="col"
                      className={date !== today ? 'hourly-next-day' : undefined}
                      aria-label={sunEvent ? `${columnLabel}, ${sunEvent.label} ${koreanTime.format(sunEvent.time)}` : columnLabel}
                      key={time}
                    >
                      {date !== today && (index === 0 || index === dayBoundary) && <span className="hourly-day-label">{dayLabel}</span>}
                      {sunEvent && (
                        <span className="hourly-sun-event">
                          {sunEvent.label}{' '}<time dateTime={sunEvent.time.toISOString()}>{koreanTime.format(sunEvent.time)}</time>
                        </span>
                      )}
                      <time dateTime={time}>{timeLabel}</time>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              <tr className="hourly-sky-row">
                <th scope="row" aria-label="날씨" />
                {hourly.map(({ time, sky }) => (
                  <td key={time}><WeatherIcon sky={sky} className="hourly-sky-icon" /></td>
                ))}
              </tr>
              <tr>
                <th id="hourly-temperature-label" scope="row" rowSpan={2} aria-label="기온" />
                <td className="hourly-temperature-plot" colSpan={hourly.length}>
                  <svg viewBox={`0 0 ${hourly.length * graphColumnWidth} ${graphHeight}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <defs>
                      <linearGradient id="hourly-temperature-fill" x2="0" y2={graphHeight} gradientUnits="userSpaceOnUse">
                        {/* 시간별 기온 그래프 면: 포인트 색(Serenity) 계열 */}
                        <stop offset="45%" stopColor="#cdd8ec" />
                        <stop offset="100%" stopColor="#eef2f9" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {areas.map((area) => <path key={area} d={area} fill="url(#hourly-temperature-fill)" />)}
                  </svg>
                </td>
              </tr>
              <tr className="hourly-temperature">
                {hourly.map(({ time, temperature }, index) => (
                  <td key={time} headers={`hourly-temperature-label forecast-hour-${index}`}>{formatTemperature(temperature)}</td>
                ))}
              </tr>
              <tr className="hourly-rain-chance">
                <th scope="row">강수확률</th>
                {hourly.map(({ time, rainChance }) => <td key={time}>{formatReading(rainChance, '%')}</td>)}
              </tr>
              <tr className="hourly-rainfall">
                <th scope="row">강수량 <span className="hourly-unit">mm</span></th>
                {hourly.map(({ time, rainfall }) => <td key={time}>{formatRainfall(rainfall)}</td>)}
              </tr>
              <tr className="hourly-humidity">
                <th scope="row">습도 <span className="hourly-unit">%</span></th>
                {hourly.map(({ time, humidity }) => <td key={time}>{formatReading(humidity, '')}</td>)}
              </tr>
              <tr className="hourly-wind">
                <th scope="row">바람 <span className="hourly-unit">m/s</span></th>
                {hourly.map(({ time, windSpeed, windDirection }) => (
                  <td key={time}>
                    <span className="hourly-wind-reading">
                      {windDirection !== null && windSpeed !== null && windSpeed > 0 && (
                        <Navigation2
                          size={15}
                          fill="currentColor"
                          strokeWidth={1.4}
                          role="img"
                          aria-label={`${formatWindDirection(windDirection)}풍`}
                          style={{ transform: `rotate(${windDirection + 180}deg)` }}
                        />
                      )}
                      <span>{formatReading(windSpeed, '')}</span>
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          {dayBoundary >= 0 && (
            <span
              className="hourly-day-divider"
              style={{ insetInlineStart: `calc(var(--forecast-label-width) + ${dayBoundary} * var(--forecast-hour-width))` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
    </section>
  )
}

type ForecastState =
  | { status: 'loading' }
  | { status: 'success'; forecast: WeatherForecast }
  | { status: 'error' }

function ForecastSections({ position, currentTime }: { position: WeatherPosition | null; currentTime: Date }) {
  const [state, setState] = useState<ForecastState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const forecastHour = Math.floor(currentTime.getTime() / millisecondsPerHour)
  const grid = position?.grid
  const areaNo = position?.areaNo

  useEffect(() => {
    if (!grid) return
    const controller = new AbortController()
    const query = { grid, areaNo }
    async function loadForecast() {
      try {
        const forecast = await fetchWeatherForecast(query, controller.signal)
        if (!controller.signal.aborted) setState({ status: 'success', forecast })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' })
      }
    }

    void loadForecast()
    return () => controller.abort()
  }, [grid, areaNo, forecastHour, attempt])

  function retryForecast() {
    setAttempt((previous) => previous + 1)
  }

  if (state.status === 'success' && position) {
    return (
      <>
        <HourlyForecast forecast={state.forecast} position={position} currentTime={currentTime} />
        <WeeklyForecast forecast={state.forecast} currentTime={currentTime} onRetry={retryForecast} />
      </>
    )
  }

  return (
    <section className="weather-forecast" aria-labelledby="forecast-status-title">
      <h2 id="forecast-status-title" className={state.status === 'error' ? undefined : 'sr-only'}>시간별·주간 예보</h2>
      {state.status === 'error' ? (
        <div className="error-state">
          <p role="alert">예보를 불러오지 못했습니다.</p>
          <RetryButton label="예보 다시 시도" onRetry={() => {
            setState({ status: 'loading' })
            retryForecast()
          }} />
        </div>
      ) : (
        <>
          <p className="sr-only" role="status">예보를 불러오고 있어요.</p>
          <div className="forecast-skeleton" aria-hidden="true">
            <i className="skeleton-bar" />
            <div className="forecast-skeleton-hours">
              {Array.from({ length: 8 }, (_, hour) => (
                <span key={hour}><i className="skeleton-bar" /><i className="skeleton-bar" /><i className="skeleton-bar" /></span>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default function WeatherPanel({ position, fallbackAttempt }: {
  position: WeatherPosition | null
  fallbackAttempt: number
}) {
  const [elapsedMinutes, setElapsedMinutes] = useState(readElapsedMinutes)

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedMinutes(readElapsedMinutes()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const currentTime = new Date(elapsedMinutes * millisecondsPerMinute)
  const gridKey = position
    ? `${position.grid.nx},${position.grid.ny}:${position.areaNo ?? ''}:${fallbackAttempt}`
    : 'waiting-for-location'

  return (
    <section className="weather-card" aria-label="오늘 날씨 상세">
      <CurrentWeatherCard key={`current:${gridKey}`} position={position} currentTime={currentTime} />
      <ForecastSections key={`forecast:${gridKey}`} position={position} currentTime={currentTime} />
    </section>
  )
}
